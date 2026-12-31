// =============================================================================
// 문제 진행 (Phase 3) — [문제 시작 공통 절차] / 문제 종료 / 다음 문제
//
// 담당 전이 (docs/04-PROTOCOL.md 3장)
//   [문제 시작 공통 절차]  T02 / T04 / T15 가 공통으로 수행
//   T06  정답자 발생        → QUESTION_RESOLVED
//   T07  시간 종료          → QUESTION_RESOLVED
//   T08  스킵 투표 통과     → QUESTION_RESOLVED
//   T09  방장 강제 스킵     → QUESTION_RESOLVED
//   T10  ★ 마지막 문제면 5초 경과 후 → GAME_RESULT
//        ★★ R034 (Q-17 개정 / D-152) — 옛 규칙은 "5초 대기 없이 곧바로" 였다. 지금은 다른 문제와 똑같이
//          정답 공개 화면을 5초 보여 준 뒤 결과로 간다.
//   T15  5초 경과           → 다음 문제
//   T16  다음 문제 없음     → GAME_RESULT (no_questions)
//
// ★★★ 이 파일에서 절대 지켜야 할 것
//
//   (1) resolveQuestionSync 안에 **await 를 넣지 않는다.**
//       ★ 그 함수의 첫 두 줄이 장치 A 다 —
//           if (q.resolved) return false;
//           q.resolved = true;
//         ★ 두 줄 사이에 await 가 없으므로 두 번째 요청이 끼어들 수 없다.
//         ★ await 한 줄을 넣는 순간 두 명이 동시에 정답자가 될 수 있다.
//           에러가 나지 않고, 평소에는 정상 동작하고, 재현이 매우 어렵다.
//
//   (2) beginQuestion 도 동기다.
//       ★ tick 이 부른다. tick 에서 await 하면 "정확히 30초" 가 깨진다.
//       ★ 그래서 문제 풀과 경험 기록을 게임 시작 때 메모리로 올려 둔다.
//
//   (3) DB 쓰기는 전부 void 로 띄운다. 실패해도 게임은 진행된다.
// =============================================================================

import { checkAchievements } from '../achievements.js';
import { NEAR_MISS_PER_QUESTION, RULES, computeRanking, buildTeamResult, flexAnswerSet, looseAnswerSet, generateHint, hintTags, levelScores, nearestAnswer, normalizeAnswer, rankFinal, roomKindOf, skipThreshold, teamLabel, teamActive } from '@quiz/shared';
import type { GameEndReason, QuestionResolution } from '@quiz/shared';
import { endGame, grantTeamWin } from '../db/games.js';
import { insertNearMiss } from '../db/nearMisses.js';
import { trackPersist, withDbRetry } from '../db/retry.js';
import { noteMyAnswer } from './myAnswers.js';
import { insertPlayEvents, type PlayEventRow } from '../db/playEvents.js';
import { createHash } from 'node:crypto';
import { config } from '../config.js';
import { runBeforeNextQuestion } from './hooks.js';
import {
  finalizeScores,
  insertAnswerEvent,
  insertGameQuestion,
  recordExperiences,
  resolveGameQuestion,
} from '../db/gameQuestions.js';
import { emitRoom, emitRoomPerPlayer } from '../rooms/emit.js';
import { activeCount, deviceOf } from '../rooms/registry.js';
import { botInGame } from '../rooms/botInGame.js';
import { lateAnswersView, toPlayerView } from '../rooms/snapshot.js';
import { selectNextQuestion } from './select.js';
import { poolQuestionById, type PoolQuestion } from '../db/questionPool.js';
import { winnerAnswerOf } from './answer.js';
import type { CurrentQuestion, GameResultData, Player, Room } from '../rooms/types.js';
import { SONG_MODE } from '@quiz/shared';
import { closeSongRun, pickNextSong, recordSongResolved, songAnswerSets, songRevealOf, songResolvedView, type SongRun } from '../song/mode.js';
import { airedVideoOf, videoRevealView } from '../db/videos.js';
import { VIDEO_SCORE_MULT } from '@quiz/shared';
import { logErr } from '../log.js';
import { makeAlias } from '../security/aliases.js';

/** ★★★ R128 — 이 문제를 맞힌 사람이 받는 판 점수(보통 1 · 유튜브 기출 2 — 찬종 2026-11-29 "같이하기에서 점수도 2배로") */
export function questionGain(current: Pick<CurrentQuestion, 'video'>): number {
  return current.video ? VIDEO_SCORE_MULT : 1;
}

/** ★ R096 — 노래 맞히기 곡 길이(검사 봇은 짧게 — 값만 다르고 경로는 같다) */
const SONG_PLAY_MS = Number(process.env.SONG_MODE_PLAY_MS ?? SONG_MODE.PLAY_MS);

/** DB 쓰기 실패를 조용히 삼키지 않는다 */
/** ★★★ R168 — 함수로 주면 DB 가 잠깐 끊겼을 때 다시 쓴다(두 번 써도 한 번과 같은 쓰기만 — 포인트 · 점수 · 판 끝) · 서버가 꺼질 때는 끝나기를 기다린다 */
function fireAndForget(label: string, p: Promise<unknown> | (() => Promise<unknown>)): void {
  void trackPersist((typeof p === 'function' ? withDbRetry(p) : p).catch((err) => logErr(`[game] ★ ${label} 기록 실패:`, err)));
}

/** 현재 참가자의 계정 id. ★ 접속 여부와 무관하다 (슬롯을 가진 사람 전원) */
export function participantIdsOf(room: Room): string[] {
  return [...room.players.keys()];
}

// ─────────────────────────────────────────────────────────────────────────────
// [문제 시작 공통 절차]
// ─────────────────────────────────────────────────────────────────────────────

/**
 * ★★ 다음 문제를 시작한다. **동기 함수다.**
 *
 * 순서 (04-PROTOCOL 3장. 순서가 중요하다)
 *   1. 문제 선정 (3단계 알고리즘, 이미 출제한 문제 제외, 이미 쓴 정답 제외)
 *   2. 정답 집합 로드 + ★ usedAnswerNorms 에 이 문제의 정답 전부 합치기 (Q-76)
 *   3. 마스킹용 원문 표기 적재
 *   4. 힌트 미리 계산
 *   5. 경험자 집합 계산
 *   6. ★ epoch += 1, resolved=false, skipVotes 초기화, hintPushed=false
 *   7. startedAt = now, endsAt = startedAt + 30000
 *   8. game_questions INSERT (★ 비동기로 띄운다)
 *   9. question.started 브로드캐스트 (개인별 selfExperienced 포함)
 *
 * ★ 1~5 는 메모리 연산이다. 풀과 경험 기록이 이미 로드되어 있다.
 *
 * @returns 시작했으면 true. 출제할 문제가 없으면 false (호출자가 T16 으로 간다)
 */
export function beginQuestion(room: Room): boolean {
  const game = room.game;
  if (!game) return false;

  const participantIds = participantIdsOf(room);

  // ── ★★★ R096 — 노래 맞히기 방식: 문항 = 곡(같은 절차 · 다른 재료)
  if (game.song) return beginSongQuestion(room, game.song, participantIds);

  // ── 1. 선정
  //   ★★★ R138 K — 이모지 자리면 이모지 문항 중 목표 등급 그대로(등급 비율 지킴) · 없으면 보통 문항 / 그 밖 자리는 보통 문항만(다 떨어지면 전체)
  const targetGrade = game.gradePlan.length > 0 ? game.gradePlan[game.questionIndex % game.gradePlan.length] : undefined;
  const wantEmoji = game.emojiSlots?.has(game.questionIndex + 1) ?? false;
  const pick = (pool: readonly PoolQuestion[]) => selectNextQuestion({
    pool,
    usedQuestionIds: game.usedQuestionIds,
    usedAnswerNorms: game.usedAnswerNorms,
    participantIds,
    experienced: game.experienced,
    shownNorm: game.shownNorm,
    // ★★★ R116 (docs/24 6-2 가) — 공방 스위치가 켜져 있으면 2 · 3단계를 "가장 많은 사람이 안 본 묶음"에서만
    strictUnseen: config.gongbang,
    // ★★★ R069 — 이 문항의 목표 등급(계획) · 가장 어려운 칸 · 단계가 읽는 등급
    ...(targetGrade !== undefined ? { targetGrade, hardestGrade: game.hardestGrade, levelScores: levelScores(room.settings.level) } : {}),
  });
  let picked: ReturnType<typeof selectNextQuestion> = null;
  // ★★★ R141 D — 검사 길(운영 아님): 정해 둔 id 가 있으면 그 문항을 먼저(한 벌에서 찾음 — 난이도 · 분야 거르기와 상관없이)
  while (!picked && room.testNextQuestionIds?.length) {
    const tq = poolQuestionById(room.testNextQuestionIds.shift()!);
    if (tq && !game.usedQuestionIds.has(tq.id)) picked = { question: tq, stage: 1, experiencedAccountIds: new Set(participantIds.filter((a) => game.experienced.get(a)?.has(tq.id))), unexperiencedCount: participantIds.length, targetGrade: null, gradeFallback: false, worthFallback: false };
  }
  if (!picked && wantEmoji && game.poolEmoji && game.poolEmoji.length > 0) {
    picked = pick(targetGrade !== undefined ? game.poolEmoji.filter((q) => q.grade === targetGrade) : game.poolEmoji);
  }
  if (!picked) picked = pick(game.poolPlain ?? game.pool);
  if (!picked && game.poolPlain) picked = pick(game.pool);
  if (!picked) return false;

  const q = picked.question;

  // ── 6. 세대 번호와 진행 번호를 올린다. ★ 여기가 epoch 가 증가하는 유일한 자리다
  game.epoch += 1;
  game.questionIndex += 1;
  game.usedQuestionIds.add(q.id);
  // ── 2. ★ 이 문제의 정답 전부를 "이미 쓴 정답" 에 합친다 (Q-76 / D-054).
  //   ★ 대표 정답만 넣지 않는다. 판정이 answer_norm 전체로 이루어지므로 기준을 같게 한다.
  for (const norm of q.answersNorm) game.usedAnswerNorms.add(norm);
  // ★★ R050 — 이 문제가 보여 줄 글(질문 · 일반 힌트 · 해설)을 쌓는다. 다음 선정의 "정답 흘림" 검사에 쓴다 (C66)
  //   ★ 힌트 · 해설은 아직 안 보였지만 이 문제가 끝나기 전에 보인다 — 미리 넣어도 다음 선정 때는 이미 보인 뒤다
  game.shownNorm += `
${normalizeAnswer(q.text)}
${normalizeAnswer(q.generalHint ?? '')}
${normalizeAnswer(q.explanation ?? '')}`;
  if (picked.stage === 3) game.stage3Count += 1;
  if (picked.gradeFallback) game.gradeFallbackCount += 1;
  if (picked.worthFallback) game.worthFallbackCount += 1;

  const now = Date.now();
  const norms = new Set(q.answersNorm);
  const flex = flexAnswerSet(q.answersRaw, norms);
  const current: CurrentQuestion = {
    epoch: game.epoch,
    index: game.questionIndex,
    questionId: q.id,
    publicId: makeAlias('question', q.id),
    text: q.text,
    categoryName: q.categoryName,
    grade: Number.isInteger(q.grade) && q.grade >= 1 && q.grade <= 5 ? q.grade : null,
    // ── 2. 판정용 정답 집합
    answersNorm: norms,
    // ★★★ R057 — 복수정답 유연화(안전한 변환) 표준형
    answersFlex: flex,
    // ★★★ R168 — 같은 이름의 다른 표기(판정에만)
    answersLoose: looseAnswerSet(q.answersRaw, norms, flex),
    displayAnswer: q.displayAnswer,
    // ── 3. 마스킹용 원문 표기 (Phase 6)
    answersRaw: [...q.answersRaw],
    // ── 4. ★ 힌트를 미리 계산해 둔다. 보내지는 않는다
    hint: generateHint(q.hintAnswer ?? q.displayAnswer),
    hintTags: hintTags(q.hintAnswer ?? q.displayAnswer),
    hintPushed: false,
    // ── 4-2. ★★ 일반 힌트 (R028). 있으면 남은 20초에 보낸다. 보내지는 않는다
    generalHint: q.generalHint,
    generalHintPushed: false,
    explanation: q.explanation,
    // ── 5. 경험자 집합
    experiencedAccountIds: picked.experiencedAccountIds,
    // ── 7. 시각
    startedAt: now,
    endsAt: now + RULES.QUESTION_DURATION_MS,
    resolved: false,
    skipVotes: new Set(),
    selectionStage: picked.stage,
    winnerArrivedNs: null,
    lateAnswers: [],
    // ★ R103 (D-360) — 그 뒤 들어온 사람 = joined_mid
    startParticipants: new Set(participantIds),
    // ★★★ R128 — 유튜브 기출(낸 때 공개된 영상만 · 메모리 조회 · 동기)
    video: airedVideoOf(q.id, now),
  };

  room.currentQuestion = current;
  room.state = 'QUESTION_ACTIVE';
  game.resolution = null;

  console.log(
    `[game] ${room.id} 문제 ${current.index}/${game.totalQuestions} epoch=${current.epoch} ` +
      `#${q.id} (선정 ${picked.stage}단계 / 미경험 ${picked.unexperiencedCount}명 / ` +
      `경험자 ${current.experiencedAccountIds.size}명)` +
      // ★ R069 — "등급 g→실제 s · 알가치 w · 폴백" (★ R071 — game_questions.target_grade · grade · worth 에도 남긴다 · 0028)
      (picked.targetGrade !== null
        ? ` 등급 ${picked.targetGrade}→${q.grade} · 알가치 ${q.worth ?? '-'}${picked.gradeFallback ? ' · 등급 폴백' : ''}${picked.worthFallback ? ' · 알가치 폴백' : ''}`
        : ''),
  );

  // ── 8. DB 기록. ★ 기다리지 않는다
  if (game.gameId) {
    fireAndForget(
      'game_questions',
      insertGameQuestion({
        gameId: game.gameId,
        questionIndex: current.index,
        questionId: q.id,
        epoch: current.epoch,
        startedAt: current.startedAt,
        selectionStage: current.selectionStage,
        // ★★ R071 (0028 · D-308) — 계획 등급(없으면 null) · 그때의 등급 · 알가치
        targetGrade: picked.targetGrade,
        grade: q.grade,
        worth: q.worth,
      }),
    );
  }

  // ── 9. 브로드캐스트.
  //   ★★ 정답·힌트·해설을 담지 않는다. QUESTION_ACTIVE 중에 정답을 보내지 않는다.
  //   ★ selfExperienced 는 수신자마다 다르므로 개별 emit 한다.
  broadcastQuestionStarted(room, current);
  // ★★ R034 — 스킵 투표 현황(0표 / 기준 인원)을 **문제 시작 때 함께 보낸다.**
  //   ★ 이것이 빠져 있어서 화면이 기준 인원을 몰랐고, 투표 버튼·Alt+S 가 늘 꺼져 있었다 (R034 1장).
  broadcastSkipVotes(room);
  return true;
}

/**
 * ★★★ R096 (D-353) — 노래 맞히기의 [문제 시작 공통 절차] — 퀴즈와 같은 순서 · 같은 칸(판정 · 마스킹 · 힌트 · 경험자 · 스킵 · 시각) · 동기다.
 *   다른 것: 곡 고르기(pickNextSong — 경험 없는 곡 먼저 · 이 판 중복 0) · 30초 · 일반 힌트 없음 · 초성 = titleKo · DB = minigame_rounds(공개 때)
 */
function beginSongQuestion(room: Room, run: SongRun, participantIds: string[]): boolean {
  const game = room.game!;
  const picked = pickNextSong(run, participantIds, game.experienced);
  if (!picked) return false;
  const e = picked.entry;
  game.epoch += 1;
  game.questionIndex += 1;
  run.used.add(e.id);
  run.rounds.set(game.questionIndex, e.id);
  const sets = songAnswerSets(e);
  const now = Date.now();
  const current: CurrentQuestion = {
    epoch: game.epoch,
    index: game.questionIndex,
    questionId: e.id,
    publicId: makeAlias('question', e.id),
    text: '',
    categoryName: '노래',
    answersNorm: sets.answersNorm,
    answersFlex: sets.answersFlex,
    displayAnswer: e.title,
    answersRaw: sets.answersRaw,
    hint: sets.hint,
    hintTags: sets.hintTags,
    hintPushed: false,
    generalHint: null,
    generalHintPushed: false,
    explanation: null,
    experiencedAccountIds: picked.experiencedBy,
    startedAt: now,
    endsAt: now + SONG_PLAY_MS,
    resolved: false,
    skipVotes: new Set(),
    selectionStage: 1,
    winnerArrivedNs: null,
    lateAnswers: [],
    song: { entry: e, matcher: sets.matcher, durationMs: SONG_PLAY_MS },
  };
  room.currentQuestion = current;
  room.state = 'QUESTION_ACTIVE';
  game.resolution = null;
  console.log(`[song] ${room.id} 곡 ${current.index}/${game.totalQuestions} epoch=${current.epoch} ${e.id} (${e.category}${e.genre ? ` ${e.genre}` : ''} · ${e.year}) · 들은 사람 ${picked.experiencedBy.size}명 · 남은 곡 ${run.pool.length - run.used.size}`);
  broadcastQuestionStarted(room, current);
  broadcastSkipVotes(room);
  return true;
}

/**
 * 경험자 목록. ★ guide 28절 폐기 후 **전원 공개**다 (D-011).
 *
 * ★★ R016 — 닉네임만 보내던 것을 **색까지** 보낸다 (Q-25 화면 규칙).
 *   ★ 근거: 이 게임은 닉네임 자체를 플레이어 색으로 칠한다(guide 47절). 참가자 목록·점수판·채팅이 모두 그렇다.
 *     ★ 경험자 목록만 검은 글씨면 "누구인가" 를 다시 찾아 읽어야 한다.
 *   ★ 닉네임으로 색을 역추적하지 않는다 — 닉네임이 겹칠 수 있고, 그러면 엉뚱한 색이 붙는다.
 */
function experiencedPlayers(
  room: Room,
  current: CurrentQuestion,
): { accountId: string; nickname: string; colorIndex: number }[] {
  const out: { accountId: string; nickname: string; colorIndex: number }[] = [];
  for (const id of current.experiencedAccountIds) {
    const p = room.players.get(id);
    if (p) out.push({ accountId: p.accountId, nickname: p.nickname, colorIndex: p.colorIndex });
  }
  return out;
}

function broadcastQuestionStarted(room: Room, current: CurrentQuestion): void {
  const base = {
    epoch: current.epoch,
    index: current.index,
    total: room.game?.totalQuestions ?? 0,
    text: current.text,
    categoryName: current.categoryName,
    grade: current.grade ?? null,
    startedAt: current.startedAt,
    endsAt: current.endsAt,
    experiencedPlayers: experiencedPlayers(room, current),
    selfExperienced: false,
    // ★★ R040 — 일반 힌트 **있음/없음 여부만** 처음부터 보낸다 (건우: "없으면 처음부터 없다고, 있으면 있다고").
    //   ★ 내용은 지금처럼 남은 30초에 question.generalHint 로 (R015 누출 방어 그대로). 여부는 힌트가 아니다.
    hasGeneralHint: current.generalHint !== null,
    // ★ R061 — 문항 번호(questions.id) — 제보 · 복사용.
    // ★★ R136 B-6 — 번호는 공개 저장소의 문제 자료와 이어진다(노래 = song-0012 꼴) → 판정 전에는 겉 번호. 진짜 번호는 question.resolved 부터
    questionId: current.publicId,
    // ★★★ R096 — 노래 맞히기: 미리듣기 · 앨범 표지(시계 공개 힌트 — C-3 · 표지 자체가 설계상 힌트다) · 곡 길이. 제목 · 가수는 공개 뒤에만
    song: current.song && room.site === 'friend' ? { previewUrl: current.song.entry.previewUrl, cover: current.song.entry.cover, durationMs: current.song.durationMs } : null,
    // ★★★ R128 — 유튜브 기출 딱지만(영상 번호 · 제목은 정답 공개 때 — 제목이 정답을 흘릴 수 있다)
    video: current.video ? { badge: true } : null,
    state: room.state,
  };
  emitRoomPerPlayer(room, 'question.started', base, (player) =>
    current.experiencedAccountIds.has(player.accountId) ? { selfExperienced: true } : null,
  );
}

/** ★ 경험자 목록이 바뀌었을 때 다시 알린다 (중간 참가자가 들어온 경우) */
export function broadcastExperiencedUpdated(room: Room): void {
  const current = room.currentQuestion;
  if (!current) return;
  const base = {
    epoch: current.epoch,
    experiencedPlayers: experiencedPlayers(room, current),
    selfExperienced: false,
  };
  emitRoomPerPlayer(room, 'question.experiencedUpdated', base, (player) =>
    current.experiencedAccountIds.has(player.accountId) ? { selfExperienced: true } : null,
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 힌트 push (tick)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 남은 10초에 힌트를 보낸다 (guide 11절).
 *
 * ★ 문제와 함께 미리 보내지 않는다. 개발자 도구로 30초 시점에 볼 수 있기 때문이다.
 * ★ hintPushed 로 정확히 한 번만 보낸다.
 * ★ 힌트가 null 이어도 push 한다 — 클라이언트가 "이 문제는 힌트가 없습니다" 를 띄운다.
 */
export function pushHintIfDue(room: Room, now: number): void {
  const current = room.currentQuestion;
  if (!current || current.resolved) return;
  // ★ PAUSED 방은 tick 이 여기까지 오지 않는다. 그래도 상태로 한 번 더 막는다
  if (room.state !== 'QUESTION_ACTIVE') return;
  const remain = current.endsAt - now;

  // ── ★★ 일반 힌트 (R028) — 남은 20초. **있을 때만** 보낸다.
  //   ★ 없는 문제는 20초에 아무것도 나오지 않는다 (건우 확정: "힌트가 있으면 보여 준다").
  //   ★ 난이도로 가르지 않는다. 어느 문제에 힌트를 달지는 GEN 이 정한다.
  if (
    current.generalHint !== null &&
    !current.generalHintPushed &&
    remain <= RULES.GENERAL_HINT_REVEAL_AT_MS
  ) {
    current.generalHintPushed = true;
    emitRoom(room, 'question.generalHint', { epoch: current.epoch, hint: current.generalHint });
  }

  // ── 초성 힌트 — 남은 10초 (guide 11절)
  if (current.hintPushed) return;
  if (remain > RULES.HINT_REVEAL_AT_MS) return;
  current.hintPushed = true;
  emitRoom(room, 'question.hint', { epoch: current.epoch, hint: current.hint, tags: current.hintTags ?? null });
}

// ─────────────────────────────────────────────────────────────────────────────
// ★★ 문제 종료 — 장치 A
// ─────────────────────────────────────────────────────────────────────────────

/**
 * ★★★ 문제를 끝낸다. **동기 함수다. 이 안에 await 를 넣지 말 것.**
 *
 * 함수 이름에 Sync 를 박아 둔 이유가 그것이다 (04-PROTOCOL 1장 / D-001).
 *
 * ★ 첫 두 줄이 장치 A 다. 그 사이에 await 가 없으므로 문제당 정확히 한 번만 실행된다.
 *   정답 / 시간 종료 / 스킵 투표 / 강제 스킵 이 모두 이 함수를 부르고,
 *   ★ 먼저 도착한 하나만 성공한다.
 *
 * @returns 이 호출이 실제로 문제를 끝냈으면 true. 이미 끝나 있었으면 false
 */
export function resolveQuestionSync(
  room: Room,
  reason: QuestionResolution,
  winnerAccountId: string | null,
  /** ★ R105 — 정답자가 친 글(판정에 쓴 것) · 정답일 때만 */
  winnerInput?: string,
): boolean {
  const current = room.currentQuestion;
  const game = room.game;
  if (!current || !game) return false;

  // ★★ 장치 A. 이 두 줄 사이에 await 가 없다
  if (current.resolved) return false;
  current.resolved = true;

  const now = Date.now();
  const isLast = current.index >= game.totalQuestions;

  // ── 점수 (guide 14절: 정답자에게 +1 · ★★★ R128 유튜브 기출은 +2 — 찬종 "유튜브 프리미엄" · 다른 덤(팀전 보너스 · 미니게임)은 그대로)
  const gain = reason === 'correct' && winnerAccountId ? questionGain(current) : 0;
  if (gain > 0 && winnerAccountId) {
    const winner = room.players.get(winnerAccountId);
    if (winner) winner.score += gain;
  }
  // ★ R096 — 노래: 맞힌 시간(공개 줄 "n초 만에")
  if (current.song) current.song.winnerMs = reason === 'correct' ? now - current.startedAt : null;

  // ── ★★ 경험 기록 (Q-23/24/47): 정답이 공개되는 순간 **접속 중인** 사람 전원
  //   ★ "문제 진행 중에 연결이 끊긴 사람은 그 문제의 기록을 남기지 않는다" (01-GAME-RULES 12장)
  //   ★ 이 계산은 동기다. DB 쓰기만 뒤에서 한다
  const witnesses: string[] = [];
  for (const p of room.players.values()) {
    if (p.connected) witnesses.push(p.accountId);
  }
  // ★ 메모리의 경험 기록도 즉시 갱신한다.
  //   ★ 그러지 않으면 다음 문제 선정이 방금 본 문제를 미경험으로 취급한다
  for (const id of witnesses) {
    let set = game.experienced.get(id);
    if (!set) {
      set = new Set();
      game.experienced.set(id, set);
    }
    // ★ R096 — 노래는 미니게임 경험 키('song|<id>')로 메모리에 둔다(pickNextSong 이 이 키를 본다)
    set.add(current.song ? `song|${current.questionId}` : current.questionId);
  }

  game.endedQuestionCount += 1;

  // ── ★ 결과 화면용 기록 (Phase 4 / R016). 메모리 연산이다
  game.questionLog.push({
    index: current.index,
    text: current.text,
    categoryName: current.categoryName,
    // ★ 여기서는 정답이 공개된다. 그래서 담아도 된다
    displayAnswer: current.displayAnswer,
    reason,
    winnerAccountId,
    // ★ 응답 시간은 "문제 시작 → 정답 확정" 이다. answer_events.response_ms 와 같은 기준이다
    responseMs: reason === 'correct' ? now - current.startedAt : null,
    experiencedCount: current.experiencedAccountIds.size,
    ...(current.video ? { video: videoRevealView(current.video) } : {}),
  });

  // ── 상태 전이. ★★ R034 (Q-17 개정) — 마지막 문제도 5초를 기다린 뒤 결과로 간다 (T10).
  //   ★ 결과로 넘기는 일은 advanceAfterResolved 가 한다 (다음 문제 대신 finishGame)
  // ★ R050 — 검사용으로 줄일 수 있다(config.tuning.resolvedWaitMs — 기본은 RULES 8초)
  const nextAt = now + config.tuning.resolvedWaitMs;
  // ★★★ R099 — 평가 요청 문항(R071 rateAsk) 없앰(찬종 "평가는 나만 · 제보로")
  // ★★ R105 — 정답 인정어로 맞혔으면 그 표기(공개 정보에만 실린다) · ★★★ R125 C3 — 노래 공개에도(찬종 말은 정답 공개 화면 전체 · 대표 제목이 아닌 인정어로 맞혔을 때만)
  const winnerAnswer =
    reason === 'correct' && winnerAccountId && winnerInput !== undefined
      ? winnerAnswerOf(current, winnerInput)
      : null;
  game.resolution = {
    epoch: current.epoch,
    reason,
    winnerAccountId,
    displayAnswer: current.displayAnswer,
    winnerAnswer,
    explanation: current.explanation,
    nextAt,
    gain,
  };
  room.state = 'QUESTION_RESOLVED';

  console.log(
    `[game] ${room.id} 문제 ${current.index} 종료 (${reason}` +
      `${winnerAccountId ? ` / 정답자 ${room.players.get(winnerAccountId)?.nickname ?? winnerAccountId}` : ''})` +
      `${isLast ? ' ★ 마지막 문제 — 5초 뒤 결과로' : ''}`,
  );
  // ── 동기 구간 끝. 여기서부터 브로드캐스트와 DB 다.

  emitRoom(room, 'question.resolved', {
    epoch: current.epoch,
    // ★ R056 — 문항 번호(제보 📝 가 채운다 · R099 평가는 없앰). 정답 공개 뒤라 알려도 된다
    questionId: current.questionId,
    reason,
    winnerAccountId,
    displayAnswer: current.displayAnswer,
    winnerAnswer,
    explanation: current.explanation,
    scores: [...room.players.values()]
      .sort((a, b) => a.joinOrder - b.joinOrder)
      .map((p) => ({ accountId: p.accountId, score: p.score })),
    nextAt,
    // ★★★ R096 — 노래 공개(제목 · 가수 · 연도 · 칩 · 표지)
    song: current.song ? songResolvedView(current.song) : null,
    // ★★★ R128 — 유튜브 기출: 영상 번호 · 제목 · 날짜 · 그 문제 시각 링크(정답 공개 뒤에만) · 정답자가 받은 점수
    video: current.video ? videoRevealView(current.video) : null,
    gain,
    state: room.state,
  });

  // ── ★ R096 — 노래: 퀴즈 표(questions FK)는 쓰지 않고 minigame_rounds · results · 경험('song')만
  if (current.song) {
    if (game.song) recordSongResolved(game.song, current.index, current.song.entry, reason === 'correct' ? winnerAccountId : null, reason === 'correct' ? now - current.startedAt : null, witnesses, reason);
    return true;
  }

  // ── DB 기록. ★ 기다리지 않는다
  if (game.gameId) {
    fireAndForget(
      'game_questions 종료',
      resolveGameQuestion({
        gameId: game.gameId,
        questionIndex: current.index,
        resolution: reason,
        winnerAccountId,
        skipVotesAtEnd: current.skipVotes.size,
        activeAtEnd: activeCount(room),
      }),
    );
    fireAndForget(
      '경험 기록',
      recordExperiences({
        accountIds: witnesses,
        questionId: current.questionId,
        gameId: game.gameId,
      }),
    );
    // ★ R054 — 업적(첫 정답 · 연속 정답 · 분야) — 맞힌 사람만 · DB 기록이 들어간 뒤 판정
    if (reason === 'correct' && winnerAccountId) checkAchievements(room, [winnerAccountId]);
    // ★★ R103 (D-360) — 문항 × 사람 플레이 기록 · 정답자가 있으면 뒷북(3초)을 기다렸다가 한 번에
    schedulePlayEvents(room, current, reason, winnerAccountId, now);
  }

  return true;
}

/** ★ R103 — 지금 화면에 나온 힌트 단계(0 힌트 전 · 1 일반 힌트 뒤 · 2 초성 뒤) */
function hintStageOf(cur: CurrentQuestion): number {
  return cur.hintPushed ? 2 : cur.generalHintPushed ? 1 : 0;
}

/**
 * ★★ R103 (D-360) — 채팅 한 줄을 이 문항의 플레이 기록(메모리)에 더한다. **판정이 끝난 뒤** 부른다(동기 · DB 없음).
 *   ★ 문항이 열려 있고(공개 전 · 같은 epoch) 일반 퀴즈일 때만. 공개 뒤 뒷북은 lateAnswers 에서 읽는다.
 */
export function trackPlay(room: Room, player: Player, input: { matched: boolean; accepted: boolean; receivedAt: number; epoch: number | null; text?: string }): void {
  const cur = room.currentQuestion;
  if (!room.game?.gameId || !cur || cur.song || input.epoch !== cur.epoch) return;
  if (room.state !== 'QUESTION_ACTIVE' || cur.resolved) return;
  const ms = Math.max(0, input.receivedAt - cur.startedAt);
  const plays = (cur.plays ??= new Map());
  let t = plays.get(player.accountId);
  if (!t) {
    t = { firstMs: ms, wrong: 0, correctMs: null, hintStage: null, late: false };
    plays.set(player.accountId, t);
  }
  if (!input.matched) {
    t.wrong += 1;
    // ★★★ R172 — 제보 창이 보여 줄 "내가 낸 답"(메모리)
    if (input.text) noteMyAnswer(player.accountId, 'room', cur.questionId, input.text, input.receivedAt);
    return;
  }
  if (t.correctMs !== null) return;
  t.correctMs = ms;
  t.hintStage = hintStageOf(cur);
  t.late = !input.accepted;
}

/** ★ R103 — 정답 공개 순간의 사람 · 힌트 단계를 지금 잡고, 쓰기는 (정답이면) 뒷북 3초 뒤 */
function schedulePlayEvents(room: Room, cur: CurrentQuestion, reason: QuestionResolution, winnerAccountId: string | null, now: number): void {
  const game = room.game;
  if (!game?.gameId || cur.song) return;
  const gameId = game.gameId;
  const level = room.settings.level ?? null;
  const stageAtEnd = hintStageOf(cur);
  const winnerMs = reason === 'correct' ? now - cur.startedAt : null;
  const people = new Map<string, boolean>();
  for (const p of room.players.values()) people.set(p.accountId, p.connected);
  for (const id of cur.plays?.keys() ?? []) if (!people.has(id)) people.set(id, false); // 문항 중에 나간 사람
  const flush = (): void => {
    const plays = cur.plays ?? new Map();
    const lateMs = new Map<string, number>();
    if (winnerMs !== null) for (const l of cur.lateAnswers) lateMs.set(l.accountId, winnerMs + Number(l.diffNs / 1_000_000n));
    const rows: PlayEventRow[] = [];
    for (const [accountId, connected] of people) {
      const t = plays.get(accountId);
      const late = t?.correctMs == null ? lateMs.get(accountId) : undefined;
      rows.push({
        accountId,
        experienced: cur.experiencedAccountIds.has(accountId),
        connected,
        joinedMid: !(cur.startParticipants?.has(accountId) ?? true),
        won: accountId === winnerAccountId,
        correctMs: t?.correctMs ?? late ?? null,
        late: late !== undefined ? true : (t?.late ?? false),
        hintStage: t?.correctMs != null ? t.hintStage : late !== undefined ? stageAtEnd : null,
        wrongCount: t?.wrong ?? 0,
        firstMs: t?.firstMs ?? late ?? null,
        device: deviceOf(accountId),
      });
    }
    const textHash = createHash('md5')
      .update([cur.text, cur.displayAnswer, cur.generalHint ?? '', cur.explanation ?? ''].join('|'))
      .digest('hex')
      .slice(0, 12);
    const pooled = game.pool.find((pq) => pq.id === cur.questionId);
    fireAndForget(
      'play_events',
      insertPlayEvents({
        gameId,
        questionIndex: cur.index,
        questionId: cur.questionId,
        level,
        textHash,
        hintsShown: stageAtEnd,
        hasGeneralHint: cur.generalHint !== null,
        resolution: reason,
        rows,
        // ★ R116 (24 12-2) — 그때 등급 · 방 종류 · 그 문항 때 방 인원
        grade: pooled?.grade ?? null,
        hintVersion: pooled?.hintVersion ?? null,
        hintHash: pooled?.hintHash ?? null,
        roomKind: roomKindOf(room.settings.mode),
        roomSize: people.size,
      }),
    );
  };
  if (reason === 'correct') setTimeout(flush, RULES.LATE_ANSWER_WINDOW_MS + 300).unref?.();
  else flush();
}

/**
 * ★ 정답을 공개하지 않고 문제를 중단한다 (T11 / T13 / server_restart).
 *
 * ★★ 경험 기록을 남기지 않는다. 정답을 보지 않았기 때문이다 (Q-25 / Q-47).
 *   ★ 그것이 이 함수가 resolveQuestionSync 와 분리되어 있는 이유다.
 *     한 함수에 플래그로 합치면 언젠가 그 플래그가 잘못 전달된다.
 */
export function abortQuestionSync(room: Room): void {
  const current = room.currentQuestion;
  const game = room.game;
  if (!current || !game) return;
  if (current.resolved) return;
  current.resolved = true;
  game.endedQuestionCount += 1;

  // ★★ 중단된 문제도 결과 화면에 남긴다. 단 **정답은 담지 않는다.**
  //   ★ 근거: 아무도 정답을 보지 못했고 경험 기록도 남지 않았다.
  //     ★ 여기서 정답을 보여주면 "경험 기록 없이 정답만 아는" 상태가 만들어진다.
  game.questionLog.push({
    index: current.index,
    text: current.text,
    categoryName: current.categoryName,
    displayAnswer: null,
    reason: 'aborted',
    winnerAccountId: null,
    responseMs: null,
    experiencedCount: current.experiencedAccountIds.size,
  });

  if (game.gameId && !current.song) {
    fireAndForget(
      'game_questions 중단',
      resolveGameQuestion({
        gameId: game.gameId,
        questionIndex: current.index,
        resolution: 'aborted',
        winnerAccountId: null,
        skipVotesAtEnd: current.skipVotes.size,
        activeAtEnd: activeCount(room),
      }),
    );
  }
  console.log(`[game] ${room.id} 문제 ${current.index} 중단 (정답 미공개 / 경험 미기록)`);
}

// ─────────────────────────────────────────────────────────────────────────────
// 다음 문제 / 게임 종료
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 5초 경과 → 다음 문제 (T15) 또는 조기 종료 (T16). tick 이 부른다.
 *
 * ★ 동기다. beginQuestion 이 동기이기 때문에 가능하다.
 */
export function advanceAfterResolved(room: Room, now: number): void {
  const game = room.game;
  if (!game || room.state !== 'QUESTION_RESOLVED') return;
  const nextAt = game.resolution?.nextAt;
  if (nextAt === null || nextAt === undefined) return;
  if (now < nextAt) return;

  // ★★ T10 (R034 Q-17 개정) — 마지막 문제의 5초가 끝났다 → 결과
  const current = room.currentQuestion;
  if (current && current.index >= game.totalQuestions) {
    finishGame(room, 'completed', null);
    return;
  }

  // ★★ R050 — 미니게임 자리면 미니게임 먼저 (마지막 문제 뒤에는 없다 — 위에서 이미 결과로 갔다)
  if (runBeforeNextQuestion(room)) return;

  if (beginQuestion(room)) return;

  // ★ R096 — 노래: 범위 안 곡이 바닥남(시작 때 곡 수를 봤으니 드물다)
  if (game.song) {
    finishGame(room, 'no_questions', '고른 범위의 노래를 다 써서 끝냈습니다.');
    return;
  }

  // ★ T16 — 다음 문제를 선정할 수 없다 (Q-22)
  finishGame(
    room,
    'no_questions',
    '출제할 수 있는 문제가 모두 소진되어 조기 종료되었습니다. ' +
      '참가자 전원이 이미 경험한 문제만 남았습니다.',
  );
}

/** 시간 종료 (T07). tick 이 부른다 */
export function checkQuestionTimeout(room: Room, now: number): void {
  const current = room.currentQuestion;
  if (!current || room.state !== 'QUESTION_ACTIVE') return;
  if (current.resolved) return;
  if (now < current.endsAt) return;
  resolveQuestionSync(room, 'timeout', null);
}

/** 지금 점수로 매긴 순위(판 끝 · ★★★ R169 서버가 꺼질 때가 같이 쓴다) */
function standingsOf(room: Room) {
  const rows = [...room.players.values()].map((p) => ({ accountId: p.accountId, nickname: p.nickname, colorIndex: p.colorIndex, score: p.score, connected: p.connected }));
  // ★★★ R057 — 미니게임만: 점수(= 순위 점수 합)가 같으면 마지막 미니게임 순위로 가른다(미니게임 최종 순위와 같은 규칙 — rankFinal)
  const series = room.game?.mgSeries;
  const ranked = series
    ? rankFinal(rows.map((r) => ({ accountId: r.accountId, total: r.score, lastRoundRank: series.lastRank.get(r.accountId) ?? 99 }))).map((f) => ({
        ...rows.find((r) => r.accountId === f.accountId)!,
        rank: f.rank,
      }))
    : computeRanking(rows);
  return { rows, ranked };
}

/** ★★★ R179 — 도담과 둘이 한 판(사람이 하나 남음) — 1등 · 승리 · 업적 · 순위에 넣지 않는다(final_rank = NULL) */
const soloWithBot = (room: Room): boolean => !!room.game?.draw?.bot && room.players.size === 1;

/**
 * ★★★ R169 — 서버가 꺼질 때 도는 판의 그때까지 점수 · 순위를 남기고 server_restart 로 닫는다(전에는 판 줄만 닫혀 점수가 비었다).
 *   쓰기는 index.ts shutdown 이 기다린다(trackPersist → settlePersists). 갑자기 죽으면 점수가 메모리에만 있어 못 남긴다.
 * @returns 적은 판 수
 */
export function closeGamesForRestart(rooms: Iterable<Room>): number {
  let n = 0;
  for (const room of rooms) {
    const game = room.game;
    if (!game?.gameId || room.result) continue;
    const gameId = game.gameId;
    const { ranked } = standingsOf(room);
    const solo = soloWithBot(room);
    botInGame(game)?.end('서버 다시 켜기');
    fireAndForget('final_score(다시 켜기)', () => finalizeScores(gameId, ranked.map((r) => ({ ...r, rank: solo ? null : r.rank }))));
    fireAndForget('games 종료(다시 켜기)', () => endGame(gameId, 'server_restart', game.endedQuestionCount));
    n += 1;
  }
  return n;
}

/**
 * 게임을 끝낸다 (T10 / T11 / T16 …).
 *
 * ★ 결과 데이터를 만들어 room.result 에 넣고 GAME_RESULT 로 전이한다.
 * ★★ R016 (Phase 4) — 문제별 기록과 사람별 요약을 함께 담는다.
 */
export function finishGame(
  room: Room,
  endReason: GameEndReason,
  abortedNote: string | null,
): void {
  const game = room.game;
  if (!game) return;
  // ★ 두 번 끝내지 않는다. 강제 종료와 마지막 문제가 겹칠 수 있다
  if (room.result) return;

  const series = game.mgSeries;
  const { rows, ranked } = standingsOf(room);
  const bot = game.draw?.bot ?? null;
  const solo = soloWithBot(room);
  botInGame(game)?.end();

  const current = room.currentQuestion;
  // ★ 마지막 문제의 정답을 결과 화면에 담는다 (Q-17).
  //   ★ 정답을 공개한 경로에서만 담는다. 강제 종료는 공개하지 않았으므로 담지 않는다
  const revealed =
    current && current.resolved && game.resolution && game.resolution.reason !== 'aborted';

  // ★ 사람별 요약 (Phase 4). ★ 문제별 기록에서 계산한다. DB 를 읽지 않는다
  const statsById = new Map<string, { correct: number; total: number; fastest: number | null }>();
  for (const entry of game.questionLog) {
    if (entry.reason !== 'correct' || !entry.winnerAccountId) continue;
    const s = statsById.get(entry.winnerAccountId) ?? { correct: 0, total: 0, fastest: null };
    s.correct += 1;
    if (entry.responseMs !== null) {
      s.total += entry.responseMs;
      s.fastest = s.fastest === null ? entry.responseMs : Math.min(s.fastest, entry.responseMs);
    }
    statsById.set(entry.winnerAccountId, s);
  }

  const result: GameResultData = {
    gameId: game.gameId,
    endReason,
    ranking: ranked.map((r) => ({
      rank: r.rank,
      accountId: r.accountId,
      nickname: r.nickname,
      colorIndex: r.colorIndex,
      score: r.score,
      connected: r.connected,
    })),
    lastQuestionReveal: revealed
      ? {
          index: current.index,
          text: current.text,
          displayAnswer: current.displayAnswer,
          explanation: current.explanation,
          winnerAccountId: game.resolution?.winnerAccountId ?? null,
        }
      : null,
    questions: [...game.questionLog],
    playerStats: [...room.players.values()].map((p) => {
      const s = statsById.get(p.accountId);
      return {
        accountId: p.accountId,
        correct: s?.correct ?? 0,
        avgResponseMs: s && s.correct > 0 ? Math.round(s.total / s.correct) : null,
        fastestMs: s?.fastest ?? null,
      };
    }),
    // ★ 게임 중에는 설정이 잠겨 있으므로 지금 설정이 곧 이 판의 설정이다
    level: room.settings.level,
    topics: [...room.settings.topics],
    abortedNote,
    endedQuestionCount: game.endedQuestionCount,
    totalQuestions: game.totalQuestions,
    mode: game.song ? 'song' : game.draw ? 'draw' : game.liar ? 'liar' : series ? 'minigame' : 'quiz',
    minigameSeries: series ? { done: series.done, total: series.total } : null,
    // ★★★ R079 (D-335) — 팀전 판: 팀 점수 = 팀원 score 합(방에 남은 사람 — 끊긴 사람 포함 · 나간 사람 빠짐) · 보너스는 끝까지 간 판만
    drawKing: game.draw?.kingResult ?? null,
    ...(solo && bot ? { solo: { mine: rows[0]?.score ?? 0, bot: bot.solved, done: game.draw!.done, pick: endReason === 'completed' ? bot.pickNow() : null } } : {}),
    ...(game.liar?.bot && room.bot ? { bot: { name: room.bot.name, colorIndex: room.bot.colorIndex, score: game.liar.botScore } } : {}),
    teams: teamActive(room.settings) ? buildTeamResult(rows.map((r) => ({ accountId: r.accountId, team: room.players.get(r.accountId)?.team ?? null, score: r.score })), endReason === 'completed') : null,
  };

  room.state = 'GAME_RESULT';
  room.result = result;
  room.currentQuestion = null;
  game.resolution = null;

  console.log(
    `[game] ${room.id} 게임 종료 (${endReason}) — ${game.endedQuestionCount}/${game.totalQuestions}문제` +
      `${game.stage3Count > 0 ? ` / ★ 정답 중복 허용 출제 ${game.stage3Count}건` : ''}`,
  );

  emitRoom(room, 'game.result', result);
  // ★★★ R139 3-A — 판이 끝나면 참가자 업적(게임 1위 · 라이어 · 그림왕 — 판 끝 기록이 들어간 뒤 판정)
  if (endReason === 'completed' && !solo) checkAchievements(room, result.ranking.map((r) => r.accountId), 2500);
  // ★ R096 — 노래 판 기록 닫기(minigame_runs · players 최종 순위)
  if (game.song) closeSongRun(game.song, endReason === 'completed' || endReason === 'no_questions' ? 'completed' : 'force_ended', result.ranking.map((r) => ({ accountId: r.accountId, rank: r.rank, total: r.score })));

  // ── DB 기록
  if (game.gameId) {
    const gameId = game.gameId;
    fireAndForget(
      'final_score',
      () => finalizeScores(
        gameId,
        result.ranking.map((r) => ({
          accountId: r.accountId,
          score: r.score,
          rank: solo ? null : r.rank,
          connected: r.connected,
        })),
      ),
    );
    fireAndForget('games 종료', () => endGame(gameId, endReason, game.endedQuestionCount));
    // ★★★ R079 — 팀 승리 보너스(이긴 팀 전원 · 멱등 — 0030 부분 유일 인덱스)
    const teams = result.teams;
    if (teams && teams.winner && teams.bonus > 0) {
      const w = teams.winner;
      fireAndForget(
        'team_win',
        () => grantTeamWin({
          gameId,
          accountIds: teams[w].members,
          amount: teams.bonus,
          note: `팀전 승리 ${teamLabel(w)} ${teams[w].score}:${teams[w === 'blue' ? 'red' : 'blue'].score}`,
          seenIds: rows.filter((r) => r.connected && teams[w].members.includes(r.accountId)).map((r) => r.accountId),
        }),
      );
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// ★★ 뒷북 (R038 / D-174)
// ─────────────────────────────────────────────────────────────────────────────

const LATE_WINDOW_NS = BigInt(RULES.LATE_ANSWER_WINDOW_MS) * 1_000_000n;

/**
 * ★★ 정답을 맞혔지만 간발의 차로 늦은 사람을 뒷북 명단에 올린다.
 *
 * ★ 판정은 이미 끝났다 — 이 함수는 판정 결과(already_resolved)를 받아 **기록만** 한다. 판정 블록을 바꾸지 않는다.
 * ★ 조건 (건우 확정 + 설계 판단)
 *   · 정답자가 있는 문제(사유 correct)이고 지금 그 문제의 정답 공개 중이다 · epoch 가 그 문제다
 *   · 정답자 본인이 아니다 · ★ 이 문제의 경험자가 아니다 (명단에 뜨면 정답을 알고 있었다는 것이 드러난다)
 *   · 한 사람은 처음 한 번만 · ★ 정답자 도착 후 **3초 이내** (서버 도착 시각 기준 — 각자의 네트워크 지연이 섞인다)
 */
export function noteLateAnswer(room: Room, player: Player, epoch: number | null, arrivedNs: bigint): void {
  const q = room.currentQuestion;
  const res = room.game?.resolution;
  if (!q || !res || room.state !== 'QUESTION_RESOLVED') return;
  if (res.reason !== 'correct' || q.winnerArrivedNs === null) return;
  if (epoch !== q.epoch || res.epoch !== q.epoch) return;
  if (player.accountId === res.winnerAccountId) return;
  if (q.experiencedAccountIds.has(player.accountId)) return;
  if (q.lateAnswers.some((l) => l.accountId === player.accountId)) return;
  const diffNs = arrivedNs - q.winnerArrivedNs;
  if (diffNs < 0n || diffNs > LATE_WINDOW_NS) return;
  q.lateAnswers.push({ accountId: player.accountId, nickname: player.nickname, colorIndex: player.colorIndex, diffNs });
  emitRoom(room, 'question.lateAnswers', { epoch: q.epoch, late: lateAnswersView(q) });
}

// ─────────────────────────────────────────────────────────────────────────────
// 스킵 투표
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 스킵 투표 현황을 알린다.
 *
 * ★★ 투표자 명단을 보내지 않는다 (guide 22절).
 *   ★ 누가 투표했는지 알려주면 경험자 추정에 쓰일 수 있고, 규칙이 금지한다.
 * ★★ R034 — 받는 사람 **본인이** 투표했는지(selfVoted)만 사람마다 따로 보낸다.
 *   ★ 이것이 빠져 있어서 화면이 "내가 투표했는지" 를 몰라 취소가 되지 않았다.
 *   ★ 본인 것만 알려 주므로 명단 비공개 규칙과 부딪히지 않는다 (스냅샷도 같은 값을 준다).
 */
export function broadcastSkipVotes(room: Room): void {
  const current = room.currentQuestion;
  if (!current) return;
  const active = activeCount(room);
  emitRoomPerPlayer(
    room,
    'skip.voteUpdated',
    {
      epoch: current.epoch,
      votes: current.skipVotes.size,
      threshold: skipThreshold(active),
      activeCount: active,
      selfVoted: false,
    },
    (player) => (current.skipVotes.has(player.accountId) ? { selfVoted: true } : null),
  );
}

/**
 * ★★ 스킵 임계값을 재평가하고, 도달했으면 **그 자리에서** 스킵한다 (T08).
 *
 * ★ 인원 변동 이벤트 처리 블록 **안에서 동기적으로** 불러야 한다 (04-PROTOCOL 4장).
 *   ★ 다음 tick 으로 미루면 그 사이 도착한 정답과 순서가 불명확해진다.
 *
 * ★ 분모는 현재 활성 플레이어 전체다. 경험 여부와 무관하다.
 *   ★ 경험자를 분모에서 빼면 투표 수로 경험자 수가 역산되어 정보가 샌다.
 */
export function evaluateSkip(room: Room): void {
  const current = room.currentQuestion;
  if (!current || room.state !== 'QUESTION_ACTIVE' || current.resolved) return;

  // ★ 이미 나간 사람의 표는 세지 않는다. 활성 인원이 분모이므로 분자도 같아야 한다
  for (const id of [...current.skipVotes]) {
    const p = room.players.get(id);
    if (!p || !p.connected) current.skipVotes.delete(id);
  }

  const active = activeCount(room);
  const threshold = skipThreshold(active);
  if (threshold === null) return; // 활성 1명이면 투표 불가 (guide 23절)
  if (current.skipVotes.size < threshold) return;

  resolveQuestionSync(room, 'skip_vote', null);
}

// ─────────────────────────────────────────────────────────────────────────────
// 정답 판정에서 쓰는 보조
// ─────────────────────────────────────────────────────────────────────────────

/** answer_events 기록. ★ 정답 문자열과 일치한 메시지만 부른다 (Q-52) */
export function recordAnswerEvent(
  room: Room,
  player: Player,
  input: {
    seq: number;
    receivedAt: number;
    accepted: boolean;
    wasEligible: boolean;
    rejectReason: import('@quiz/shared').AnswerRejectReason | null;
    questionIndex: number;
    questionId: string;
    startedAt: number;
    videoNo?: number | null;
  },
): void {
  const game = room.game;
  if (!game?.gameId || room.currentQuestion?.song) return; // ★ R096 — 노래는 answer_events(questions FK)를 쓰지 않는다
  const gameId = game.gameId;
  const questionId = input.questionId;
  fireAndForget('answer_events', () =>
    insertAnswerEvent({
      gameId,
      questionIndex: input.questionIndex,
      questionId,
      accountId: player.accountId,
      submittedSeq: input.seq,
      responseMs: Math.max(0, input.receivedAt - input.startedAt),
      matched: true,
      wasEligible: input.wasEligible,
      accepted: input.accepted,
      rejectReason: input.rejectReason,
      // ★★★ R128 — 맞힌 그때 기출이었는지(포인트 덤 +1P · 뒤에 영상이 바뀌어도 지난 기록은 그대로)
      videoId: input.accepted ? (input.videoNo ?? null) : null,
    }),
  );
}

/**
 * ★★ R058 (A83 (나) · D-252) — 근접 오답 기록. **판정이 끝난 뒤** 부른다(동기 · DB 는 void — 판정 지연 0).
 *   ★ 문제가 열려 있고(공개 전 · 같은 epoch) 미경험자의 틀린 제출 가운데 정답에 가까운 것만 · 정규화 글만(원문 아님)
 *   ★ 한 판 한 문제 한 사람 최대 5행 · 봇 · 검사 계정은 SQL 에서 거른다
 */
export function recordNearMiss(room: Room, player: Player, text: string, epoch: number | null): void {
  const game = room.game;
  const cur = room.currentQuestion;
  if (!game?.gameId || !cur || room.state !== 'QUESTION_ACTIVE' || cur.resolved || epoch !== cur.epoch) return;
  if (cur.song) return; // ★ R096 — 노래는 near_misses(questions FK)를 쓰지 않는다
  if (cur.experiencedAccountIds.has(player.accountId)) return;
  const counts = (cur.nearMissCounts ??= new Map());
  const n = counts.get(player.accountId) ?? 0;
  if (n >= NEAR_MISS_PER_QUESTION) return;
  const norm = normalizeAnswer(text);
  const near = nearestAnswer(norm, cur.answersNorm);
  if (!near) return;
  counts.set(player.accountId, n + 1);
  fireAndForget(
    'near_misses',
    insertNearMiss({
      questionId: cur.questionId,
      accountId: player.accountId,
      gameId: game.gameId,
      normalized: norm,
      nearest: near.answer,
      distance: near.distance,
      kind: near.kind,
      skipLogin: config.tuning.nearMissSkipLogin,
    }),
  );
}

/** 점수판 갱신 브로드캐스트 */
export function broadcastPlayers(room: Room): void {
  const now = Date.now();
  emitRoom(room, 'room.playersUpdated', {
    players: [...room.players.values()]
      .sort((a, b) => a.joinOrder - b.joinOrder)
      .map((p) => toPlayerView(room, p, now)),
    activeCount: activeCount(room),
  });
}
