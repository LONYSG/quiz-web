// =============================================================================
// 게임 시작과 카운트다운 (guide 8·9절 / docs/04-PROTOCOL.md T01~T04)
//
// 이 파일이 담당하는 전이
//   T01  LOBBY → COUNTDOWN         방장 game.start (★ R033 부터 항상 5초 카운트다운)
//   (T02  즉시 시작 — ★ R034 에서 코드 경로를 지웠다. Q-11 개정으로 즉시 시작이 없어졌다 / D-153)
//   T03  COUNTDOWN → LOBBY         방장 game.cancelCountdown
//   T04  COUNTDOWN → QUESTION_ACTIVE  now >= countdownEndsAt (전역 tick 이 호출)
//
// ★★ 지켜야 할 순서 두 가지
//
//   (1) 검증(await 포함) → 동기 상태 전이 → DB 기록(await)
//       상태 전이 자체는 반드시 동기 블록 하나로 끝낸다.
//       중간에 await 가 있으면 그 사이 tick 이나 다른 이벤트가 끼어들어
//       같은 게임이 두 번 시작되거나, 취소된 카운트다운이 시작되어 버린다.
//
//   (2) ★ await 뒤에는 상태를 다시 확인한다.
//       조회를 기다리는 동안 방장이 취소했거나, 사람이 다 나갔거나,
//       다른 경로로 이미 게임이 시작되었을 수 있다.
//       "검증했으니 지금도 유효하다"는 가정이 이 프로젝트에서 가장 위험한 가정이다.
//
// ★★ Phase 3 에서 바뀐 것 (R014)
//   · 임시 코드 01 제거 — beginGame 끝에 [문제 시작 공통 절차]가 붙었다
//   · 임시 코드 03 제거 — ★ 게임 레코드 생성이 실패하면 게임을 시작하지 않는다.
//     ★ 근거: game_questions / answer_events / question_experiences 가 붙을 곳이 없다.
//       Phase 2 에서는 진행할 문제가 없어 무해했지만, Phase 3 에서는 치명적이다 —
//       ★ 경험 기록이 남지 않으면 그 게임이 장기 자산(guide 26절)에 반영되지 않는다.
//   · ★ 출제 풀과 경험 기록을 게임 시작 때 메모리로 올린다 (D-054 성능 항목)
// =============================================================================

import { MINIGAMES, NICKNAME_LIMIT_HINT, isEmojiQuestion, levelInfo, nicknameFits, planEmojiSlots, planGrades, quizMinigamesOn, teamStartBlock, validateRoomSettings, teamActive } from '@quiz/shared';
import { config } from '../config.js';
import { countAvailableQuestions } from '../db/questions.js';
import { loadExperienced, loadQuestionPool } from '../db/questionPool.js';
import { loadAllItemExperiences, loadQuizData } from '../db/minigameItems.js';
import { drawTopics, liarTopics, loadTopicStore, restrictTopics } from '../db/topics.js';
/** ★ R090 — 제시어 주제를 하나도 안 골랐을 때 */
const TOPIC_PICK_EMPTY = '제시어 주제를 하나 이상 골라 주세요.';
import { startDrawGame } from '../draw/engine.js';
import { botBrain } from '../bot/brain.js';
import { botShut } from '../bot/money.js';
import { charge, settleLater, shortOf, type BotDue } from '../bot/pay.js';
import { botSettings, botSettingsOf } from '../bot/settings.js';
import { botOrderOf, dropBotQuietly } from '../rooms/bot.js';
import { botInGame } from '../rooms/botInGame.js';
import { startLiarGame } from '../liar/engine.js';
import { BOT_REFUSE_TEXT, botModeOk, DRAW, DRAW_START_BLOCK, LIAR, startBlockOf } from '@quiz/shared';
import { TOPIC_KEYS } from '../minigame/topicGames.js';
import { isQuizMinigameKey } from '../minigame/defs.js';
import { endGame, insertGame, insertGamePlayers, setGameSite } from '../db/games.js';
import { hiddenFor, quizDataFor } from '../site.js';
import { setGamePlayerDevices } from '../db/minigames.js';
import { deviceOf } from '../rooms/registry.js';
import { emitRoom, emitToPlayer } from '../rooms/emit.js';
import { activeCount } from '../rooms/registry.js';
import { participantIds } from '../lobby/info.js';
import { beginQuestion, finishGame } from './question.js';
import { startSeriesMinigame } from '../minigame/engine.js';
import { loadSongPool, openSongRun, type SongEntry } from '../song/mode.js';
import { songNotEnoughMessage } from '@quiz/shared';
import type { Room } from '../rooms/types.js';
import { logErr } from '../log.js';

export type StartFailure =
  | { reason: 'busy' }
  | { reason: 'invalid_state' }
  | { reason: 'settings'; message: string }
  /** ★ R180 — 도담 값이 모자람: 누른 방장에게만 알린다(잔액이 들어 있다) */
  | { reason: 'points'; message: string }
  | { reason: 'no_active' }
  /** ★★ R040 — 한도(R041 10칸)를 넘는 옛 닉네임이 있다. 바꾸기 전까지 시작에 참여할 수 없다 (건우 확정) */
  | { reason: 'nickname'; nicknames: string[] }
  | { reason: 'not_enough'; available: number; wanted: number }
  /** ★ Phase 3 신설 — 게임 레코드를 만들지 못했다 (옛 임시 코드 03 을 교체한 것) */
  | { reason: 'record_failed' };

export type StartResult = { ok: true } | ({ ok: false } & StartFailure);

/**
 * ★★ R040 — 닉네임을 바꿔야 하는 사람 (한도가 12자 → 8칸으로 줄기 전에 만든 긴 닉네임).
 *   ★ 방의 참가자 전원이 판에 들어가므로(participantIds) 전원을 본다.
 */
export function nicknamesToChange(room: Room): string[] {
  return [...room.players.values()].filter((p) => !nicknameFits(p.nickname)).map((p) => p.nickname);
}

/** 닉네임 때문에 시작하지 못할 때의 안내 */
export function nicknameBlockMessage(names: string[]): string {
  return `닉네임을 바꿔야 시작할 수 있어요: ${names.join(', ')} (${NICKNAME_LIMIT_HINT})`;
}

/** 부족 안내 문구. 서버와 봇 테스트가 같은 문구를 본다 */
export function notEnoughMessage(available: number, wanted: number): string {
  return `출제할 수 있는 문제가 ${available}개뿐입니다. 문제 수를 ${available}개 이하로 줄여 주세요. (요청 ${wanted}개)`;
}

/**
 * ★★★ R057 — 미니게임만: 지금 인원으로 할 수 있는 미니게임이 하나도 없으면 시작하지 않는다(소수파 3명부터 — R053).
 *   @returns 막는 이유(없으면 null)
 */
export function minigameOnlyBlock(room: Room): string | null {
  const n = room.players.size;
  const keys = room.settings.minigameKeys;
  if (keys.some((k) => (MINIGAMES.find((m) => m.key === k)?.minPlayers ?? 1) <= n)) return null;
  const need = Math.min(...keys.map((k) => MINIGAMES.find((m) => m.key === k)?.minPlayers ?? 1));
  return `고른 미니게임은 ${need}명부터 할 수 있어요. 다른 미니게임도 골라 주세요.`;
}

/**
 * 게임 시작 요청 (T01). 방장의 game.start 가 호출한다.
 *
 * ★ 항상 5초 카운트다운을 건다 (Q-11 개정). 실제 시작은 tick 의 startFromCountdown(T04) 이다.
 */
export async function requestStart(room: Room): Promise<StartResult> {
  let due: BotDue | null = null;
  // ── 동기 게이트. await 앞에서 세운다.
  if (room.startingGame) return { ok: false, reason: 'busy' };
  if (room.state !== 'LOBBY' || room.settingsLocked || room.game !== null) {
    return { ok: false, reason: 'invalid_state' };
  }
  room.startingGame = true;

  try {
    // ── 1. 설정값 재검증 (guide 44절: 클라이언트 검증만 믿지 않는다)
    // ★ R109 — 공개 방은 지인 전용 방식 · 미니게임을 다시 막는다(숨김 목록은 서버가 센 값)
    const valid = validateRoomSettings(room.settings, { hidden: hiddenFor(room.site), trim: config.trim });
    if (!valid.ok) return { ok: false, reason: 'settings', message: valid.message };
    // ★ R033 — 검증 결과로 덮는다. 옛 설정(즉시 시작 등)이 남아 있어도 항상 5초 카운트다운이 된다
    room.settings = { ...valid.settings };

    if (activeCount(room) < 1) return { ok: false, reason: 'no_active' };
    // ★★★ R079 (D-335) — 팀전은 두 팀 모두 1명 이상(홀수는 합산 그대로 · 안내 없음 — 찬종)
    if (teamActive(room.settings)) {
      const teamBlock = teamStartBlock([...room.players.values()]);
      if (teamBlock) return { ok: false, reason: 'settings', message: teamBlock };
    }
    const longNames = nicknamesToChange(room);
    if (longNames.length > 0) return { ok: false, reason: 'nickname', nicknames: longNames };

    // ── ★★★ R057 — 미니게임만은 문제를 내지 않는다: 출제 가능 수를 보지 않고(0 개 요청) 인원만 본다
    const mgOnly = room.settings.minigameOnly;
    if (mgOnly) {
      const block = minigameOnlyBlock(room);
      if (block) return { ok: false, reason: 'settings', message: block };
    }
    // ── ★★★ R082 — 라이어: 3명부터 · 제시어가 있어야(주제 세트 적재 뒤)
    const liarMode = room.settings.mode === 'liar';
    if (liarMode) {
      if (room.players.size < LIAR.MIN_PLAYERS) return { ok: false, reason: 'settings', message: startBlockOf(room.settings, room.players.size, room.bot !== null)! };
      const store = await loadTopicStore();
      if (liarTopics(store).length === 0) return { ok: false, reason: 'settings', message: '제시어가 없어요(주제 세트 적재 전) — 다른 방식으로 해 주세요.' };
      // ★ R090 — 방장이 고른 주제가 0 이면 시작을 막는다
      if (liarTopics(restrictTopics(store, 'liar', room.settings.liarTopics)).length === 0) return { ok: false, reason: 'settings', message: TOPIC_PICK_EMPTY };
    }
    // ── ★★★ R083 — 캐치마인드: 2명부터 · 제시어(draw 항목)
    const drawMode = room.settings.mode === 'draw';
    if (drawMode) {
      // ★ R179 — 도담이 앉아 있으면 사람 한 명부터(부르기 때 머리가 있는지 본다)
      if (room.players.size + (room.bot && botBrain() ? 1 : 0) < DRAW.MIN_PLAYERS) return { ok: false, reason: 'settings', message: DRAW_START_BLOCK };
      const store = await loadTopicStore();
      if (drawTopics(store).length === 0) return { ok: false, reason: 'settings', message: '제시어가 없어요(주제 세트 적재 전) — 다른 방식으로 해 주세요.' };
      if (drawTopics(restrictTopics(store, 'draw', room.settings.drawTopics)).length === 0) return { ok: false, reason: 'settings', message: TOPIC_PICK_EMPTY };
    }
    // ★★★ R180 — 도담 값: 시작을 누른 방장이 낼 수 있나(얼마가 모자란지) · ★ R183 라이어도(값은 방식마다 따로)
    const botMode = room.settings.mode;
    if (room.bot && botModeOk(botMode) && botBrain(botMode)) {
      const { price, priceUnit, orderPrice } = botSettingsOf(botMode);
      due = { payer: room.hostAccountId, questions: room.settings.minigameRounds, price: { price, priceUnit, orderPrice }, order: botOrderOf(room), mode: botMode, voice: botMode === 'liar' ? botSettings().liar.voice : null };
      const short = await shortOf(due);
      if (short) return { ok: false, reason: 'points', message: short };
    }
    // ── ★★★ R096 — 노래 맞히기: 고른 범위 안 곡 수 ≥ 곡 수(시작 전 안내)
    const songMode = room.settings.mode === 'song';
    if (songMode) {
      const pool = await loadSongPool(room.settings);
      if (pool.length === 0) return { ok: false, reason: 'settings', message: '고른 범위에 노래가 없어요(노래 적재 전이거나 범위가 좁아요).' };
      if (pool.length < room.settings.songCount) return { ok: false, reason: 'settings', message: songNotEnoughMessage(pool.length, room.settings.songCount) };
    }
    const noQuiz = mgOnly || liarMode || drawMode || songMode;

    // ── 2. ★ 출제 가능 수 재검증 (Q-21). 캐시를 믿지 않고 지금 조회한다.
    const wanted = noQuiz ? 0 : room.settings.questionCount;
    const available = noQuiz ? 0 : await countAvailableQuestions(participantIds(room), room.settings);
    if (!noQuiz) room.availableQuestionCount = available;

    // ★ await 뒤 상태 재확인. 조회 중에 방이 바뀔 수 있다.
    if (room.state !== 'LOBBY' || room.game !== null) {
      return { ok: false, reason: 'invalid_state' };
    }
    if (available < wanted) {
      // 화면에 최신 상한을 알려 준다. 안내 없이 거부하면 이유를 알 수 없다.
      emitRoom(room, 'lobby.settingsUpdated', {
        settings: { ...room.settings },
        settingsLocked: room.settingsLocked,
        availableQuestionCount: available,
      });
      return { ok: false, reason: 'not_enough', available, wanted };
    }

    // ★★★ R180 — 돈이 이 게임을 끝까지 치를 만큼 남았나(두 방이 같이 눌러도 — 여기부터 전이까지 기다림이 없다). 아니면 도담을 내보내고 까닭 대신 정한 글만
    if (due && (due.payer !== room.hostAccountId || !room.bot || room.settings.mode !== due.mode)) return { ok: false, reason: 'invalid_state' };
    if (due && botShut(due.questions, room)) {
      dropBotQuietly(room);
      return { ok: false, reason: 'settings', message: BOT_REFUSE_TEXT.dev };
    }
    room.botDue = due;
    if (due) botBrain(due.mode)?.warm?.(due.order, due.voice); // ★ R183 — 그 방식의 머리만(라이어 머리가 없으면 아무 데도 안 부른다)

    // ── 3. 전이 (T01). 여기는 동기 블록이다.
    room.state = 'COUNTDOWN';
    room.settingsLocked = true;
    room.countdownEndsAt = Date.now() + room.settings.countdownSec * 1000;
    console.log(
      `[game] ${room.id} 카운트다운 시작 ${room.settings.countdownSec}초 ` +
        (songMode ? `(노래 맞히기 ${room.settings.songCount}곡)` : drawMode ? `(캐치마인드 ${room.settings.minigameRounds}라운드)` : liarMode ? `(라이어 ${room.settings.minigameRounds}라운드)` : mgOnly ? `(미니게임만 ${room.settings.minigameRounds}개)` : `(문제 ${wanted}개 / 가능 ${available}개)`),
    );
    emitRoom(room, 'game.countdownStarted', {
      endsAt: room.countdownEndsAt,
      state: room.state,
      settingsLocked: true,
      settings: { ...room.settings },
    });
    return { ok: true };
  } finally {
    room.startingGame = false;
  }
}

/**
 * 카운트다운 취소 (T03).
 *
 * ★ 게임 레코드는 아직 만들어지지 않았다. 카운트다운 중에는 games 행이 없다.
 *   T01에서 미리 만들었다면 취소마다 버려진 행이 남는다.
 */
export function cancelCountdown(room: Room): boolean {
  if (room.state !== 'COUNTDOWN') return false;
  room.state = 'LOBBY';
  room.settingsLocked = false;
  room.countdownEndsAt = null;
  console.log(`[game] ${room.id} 카운트다운 취소`);
  emitRoom(room, 'game.countdownCancelled', {
    state: room.state,
    settingsLocked: false,
    settings: { ...room.settings },
  });
  return true;
}

/**
 * 카운트다운 만료 (T04). 전역 tick 이 호출한다.
 *
 * ★ tick 은 await 하지 않는다. 이 함수는 동기적으로 상태를 전이시킨 뒤
 *   DB 기록만 비동기로 남긴다. 호출자는 결과를 기다리지 않아도 된다.
 */
export async function startFromCountdown(room: Room): Promise<StartResult> {
  if (room.startingGame) return { ok: false, reason: 'busy' };
  if (room.state !== 'COUNTDOWN' || room.game !== null) {
    return { ok: false, reason: 'invalid_state' };
  }
  room.startingGame = true;

  try {
    // ★ 카운트다운 중 신규 입장이 허용되므로(Q-11) 참가자 집합이 바뀌었을 수 있다.
    //   출제 가능 수를 다시 확인한다. 사람이 늘면 수가 늘고, 나가면 줄어든다.
    // ★★★ R057 — 미니게임만은 출제 가능 수를 보지 않는다(인원이 줄어 할 게 없으면 첫 미니게임에서 끝난다)
    const noQuiz = room.settings.minigameOnly || room.settings.mode === 'liar' || room.settings.mode === 'draw' || room.settings.mode === 'song';
    const wanted = noQuiz ? 0 : room.settings.questionCount;
    const available = noQuiz ? 0 : await countAvailableQuestions(participantIds(room), room.settings);
    if (!noQuiz) room.availableQuestionCount = available;

    // ★ await 뒤 재확인. 조회 중에 방장이 취소했을 수 있다.
    if (room.state !== 'COUNTDOWN' || room.game !== null) {
      return { ok: false, reason: 'invalid_state' };
    }
    if (activeCount(room) < 1) return { ok: false, reason: 'no_active' };
    // ★ R040 — 긴 닉네임은 여기서 다시 보지 않는다: requestStart 가 막았고, 그 뒤에는 LOBBY 가 아닌 방에 긴 닉네임이 들어올 수 없다(room.join)

    if (available < wanted) {
      // ★ 명세에 없는 경로다 (자체 판단, D-025).
      //   카운트다운 중 사람이 나가 출제 가능 수가 줄어든 경우다.
      //   게임을 빈 상태로 시작하는 것보다 로비로 되돌리고 이유를 알려주는 것이 낫다.
      room.state = 'LOBBY';
      room.settingsLocked = false;
      room.countdownEndsAt = null;
      emitRoom(room, 'game.countdownCancelled', {
        state: room.state,
        settingsLocked: false,
        settings: { ...room.settings },
        reason: 'not_enough_questions',
      });
      emitRoom(room, 'error', {
        code: 'NOT_ENOUGH_QUESTIONS',
        message: notEnoughMessage(available, wanted),
        detail: null,
      });
      return { ok: false, reason: 'not_enough', available, wanted };
    }

    const ok = await beginGame(room, available);
    return ok ? { ok: true } : { ok: false, reason: 'record_failed' };
  } finally {
    room.startingGame = false;
  }
}

/**
 * 실제 게임 시작. T04 (카운트다운 만료) 가 부른다.
 *
 * ★★ 순서가 중요하다 (Phase 3 에서 바뀌었다)
 *   1. ★ DB 준비를 **먼저** 한다 — games INSERT + 출제 풀 + 경험 기록
 *      ★ 근거: 레코드 생성이 실패하면 게임을 시작하지 않아야 한다.
 *        시작한 뒤에 실패를 알면 되돌릴 수 없다.
 *   2. ★ await 뒤 상태 재확인. 조회 중에 방이 바뀔 수 있다
 *   3. 동기 전이 구간 — 여기에 await 를 넣지 않는다
 *   4. ★ [문제 시작 공통 절차] — 동기다 (beginQuestion)
 */
async function beginGame(room: Room, availableAtStart: number): Promise<boolean> {
  const settings = { ...room.settings };
  const mgOnly = settings.minigameOnly;
  // ★★★ R082 — 라이어 판: 문제 · 미니게임 없이 라이어 라운드(minigameRounds)
  const liarMode = settings.mode === 'liar';
  // ★★★ R083 — 캐치마인드 판(라이어와 같은 꼴 — 주제 세트 · 라운드)
  const drawMode = settings.mode === 'draw';
  const topicMode = liarMode || drawMode;
  // ★★★ R096 — 노래 맞히기 판(퀴즈 흐름 · 문항 = 곡 · 퀴즈 풀 없음)
  const songMode = settings.mode === 'song';
  const noQuiz = mgOnly || topicMode || songMode;
  const roster = [...room.players.values()].map((p) => ({
    accountId: p.accountId,
    colorIndex: p.colorIndex,
    // 시작 시점 참가자는 전원 중간 참가가 아니다 (guide 32절)
    isMidgameJoin: false,
    // ★ R079 — 팀전이면 팀(0030 game_players.team)
    team: teamActive(settings) ? p.team : null,
  }));

  // ── 1. ★ DB 준비. 실패하면 게임을 시작하지 않는다
  let gameId: string;
  try {
    gameId = await insertGame({
      roomId: room.id,
      settingQuestionCount: noQuiz ? 0 : settings.questionCount,
      settingStartMode: 'countdown',
      settingCountdownSec: settings.countdownSec,
      plannedQuestionCount: availableAtStart,
      // ★ R096 — games.mode CHECK 에 'song' 이 없다(마이그레이션 없음 — D-353) → 'minigame' + minigame_runs('song') 로 구분 · 라운드 = 곡 수
      mode: drawMode ? 'draw' : liarMode ? 'liar' : mgOnly || songMode ? 'minigame' : 'quiz',
      settingMinigameRounds: songMode ? settings.songCount : noQuiz ? settings.minigameRounds : null,
      teamMode: teamActive(settings),
    });
    setGameSite(gameId, room.site);
    await insertGamePlayers(gameId, roster);
    // ★ R050 — 참가자의 기기 종류 (🖥/📱 — 기록만)
    void setGamePlayerDevices(gameId, roster.map((r) => ({ accountId: r.accountId, device: deviceOf(r.accountId) }))).catch((err) =>
      logErr('[game] 기기 종류 기록 실패:', err),
    );
  } catch (err) {
    // ★★ Phase 2 에서는 기록만 남기고 게임을 시작했다 (옛 임시 코드 표식 03).
    //   ★ Phase 3 에서는 시작하지 않는다. 근거는 이 파일 헤더에 있다.
    logErr(`[game] ★★ ${room.id} 게임 레코드 생성 실패 — 게임을 시작하지 않는다:`, err);
    return false;
  }

  // ── ★ 출제 풀과 경험 기록을 메모리로 올린다 (D-054 성능 항목).
  //   ★ 이것이 정답 판정 블록에서 await 가 필요 없어지는 근거다.
  let pool;
  let experienced;
  let minigameQuiz;
  let liarData;
  let songPool: SongEntry[] = [];
  try {
    [pool, experienced, minigameQuiz, liarData, songPool] = await Promise.all([
      // ★ R057 — 미니게임만은 퀴즈 풀이 필요 없다(★★★ R141 — 객관식 5연속을 지워 보기 재료로 읽는 길도 없다)
      topicMode || songMode || mgOnly ? Promise.resolve([]) : loadQuestionPool(settings),
      // ★ R096 — 노래 판의 경험 = 미니게임 경험('song|<id>' — 메모리 game.experienced 에 그 키로)
      songMode ? loadAllItemExperiences(participantIds(room)) : loadExperienced(participantIds(room)),
      // ★ R052 — 퀴즈류 미니게임 문항 · 경험 (켜져 있고 퀴즈류를 골랐을 때만)
      //   ★ R080 — 주제 세트 게임(많이 말하기 · 겹치면 무효)도 같은 자리(경험 'topic:<slug>' · 주제 세트 저장소)
      !topicMode && !songMode && (quizMinigamesOn(settings) || mgOnly) && settings.minigameKeys.some((k) => isQuizMinigameKey(k) || TOPIC_KEYS.has(k))
        ? Promise.all([
            loadQuizData(),
            loadAllItemExperiences(participantIds(room)),
            settings.minigameKeys.some((k) => TOPIC_KEYS.has(k)) ? loadTopicStore() : Promise.resolve(null),
          ]).then(([data, exp, topics]) => ({ data: quizDataFor(room.site, data), experienced: exp, topics })) // ★ R109 — 공개 방은 지인 전용 항목을 뺀 사본
        : Promise.resolve(null),
      // ★★★ R082 — 라이어: 제시어(주제 세트 liar 항목) · 경험('liar|항목 id')
      topicMode ? Promise.all([loadTopicStore(), loadAllItemExperiences(participantIds(room))]).then(([store, exp]) => ({ store, exp })) : Promise.resolve(null),
      // ★★★ R096 — 노래 맞히기: 방 설정 범위 안 곡(적재본 활성)
      songMode ? loadSongPool(settings) : Promise.resolve([] as SongEntry[]),
    ]);
  } catch (err) {
    logErr(`[game] ★★ ${room.id} 출제 풀 로드 실패 — 게임을 시작하지 않는다:`, err);
    return false;
  }

  // ── ★★★ R180 — 도담 값을 받는다(마지막 기다림). 못 받으면 로비로 · 받은 뒤 못 시작하면 전부 돌려준다
  const due = room.bot && room.botDue && room.botDue.mode === settings.mode && botBrain(room.botDue.mode) ? room.botDue : null;
  room.botDue = null;
  if (due) {
    const paid = await charge(gameId, due, () => room.game === null && room.state === 'COUNTDOWN');
    if (!paid.ok) {
      void endGame(gameId, 'no_questions', 0).catch((err) => logErr('[game] 게임 줄 닫기 실패:', err));
      const p = room.players.get(due.payer);
      if (cancelCountdown(room) && p) emitToPlayer(p, 'error', { code: 'BAD_REQUEST', message: paid.message, detail: paid.message });
      return false;
    }
    if (room.game !== null || room.state !== 'COUNTDOWN' || activeCount(room) < 1) settleLater(gameId, 0);
    const p = room.players.get(due.payer);
    if (p && paid.balance !== null) emitToPlayer(p, 'points.changed', { balance: paid.balance });
  }

  // ── 2. ★ await 뒤 재확인. 조회 중에 방장이 취소했거나 사람이 다 나갔을 수 있다
  if (room.game !== null) {
    console.error(`[game] ★ ${room.id} 준비 중 다른 경로로 게임이 시작되었다. 중단한다.`);
    return false;
  }
  if (room.state !== 'COUNTDOWN') {
    return false;
  }
  if (activeCount(room) < 1) return false;

  // ── 3. 동기 전이 구간. ★ 여기에 await 를 넣지 않는다.
  const now = Date.now();
  // ★ R057 — 미니게임만은 바로 미니게임 상태(첫 미니게임이 아래에서 시작한다)
  room.state = drawMode ? 'DRAW' : liarMode ? 'LIAR' : mgOnly ? 'MINIGAME' : 'QUESTION_ACTIVE';
  room.settingsLocked = true;
  room.countdownEndsAt = null;
  room.result = null;
  room.currentQuestion = null;
  room.lastGameSettings = settings; // "다시 하기" 에서 복원한다 (Q-31)
  for (const player of room.players.values()) player.score = 0;
  room.chatTimestamps.clear();
  room.chatLocks?.clear();
  room.emojiTimestamps?.clear();
  room.emojiLocks?.clear();
  room.specialTimestamps?.clear();
  room.specialLocks?.clear();
  room.game = {
    gameId,
    // ★ R096 — 시작 검사 뒤 적재가 바뀌어 곡이 모자라면(드묾) 있는 만큼만
    totalQuestions: songMode ? Math.min(settings.songCount, songPool.length) : noQuiz ? 0 : settings.questionCount,
    availableAtStart,
    startedAt: now,
    questionIndex: 0,
    epoch: 0,
    pool,
    experienced,
    usedQuestionIds: new Set(),
    usedAnswerNorms: new Set(),
    shownNorm: '',
    minigameBag: [],
    lastMinigameKey: null,
    minigameDoneAt: [],
    minigameQuiz: minigameQuiz ?? null,
    mgSeries: mgOnly ? { total: settings.minigameRounds, done: 0, totals: new Map(), lastRank: new Map() } : null,
    liar: null,
    draw: null,
    // ★★★ R096 — 노래 판(기록 판 번호는 아래에서 비동기로 채운다)
    song: songMode ? { pool: songPool, used: new Set(), runId: null, rounds: new Map() } : null,
    resolution: null,
    endedQuestionCount: 0,
    stage3Count: 0,
    // ★★★ R069 — 등급 계획(다시 하기는 새로 섞는다 · docs/19 §5)
    gradePlan: noQuiz ? [] : planGrades(settings.questionCount, settings.level),
    // ★★★ R138 K — 이모지 문항 20문항에 1개 꼴(자리를 미리 정하고 풀을 둘로)
    emojiSlots: noQuiz ? new Set() : planEmojiSlots(settings.questionCount),
    poolEmoji: noQuiz ? [] : pool.filter((q) => isEmojiQuestion(q.text)),
    poolPlain: noQuiz ? [] : pool.filter((q) => !isEmojiQuestion(q.text)),
    hardestGrade: levelInfo(settings.level).hardest,
    gradeFallbackCount: 0,
    worthFallbackCount: 0,
    questionLog: [],
  };
  if (room.bot) delete room.bot.score;
  if (due) {
    room.game.botOrder = due.order;
    room.game.botVoice = due.voice;
    room.game.botEnd = (played) =>
      settleLater(gameId, played, (r) => {
        const p = room.players.get(due.payer);
        if (room.result?.gameId === gameId) room.result.botPoints = { accountId: due.payer, charged: r.charged, refunded: r.refunded };
        if (p) emitToPlayer(p, 'game.botPoints', { gameId, points: { charged: r.charged, refunded: r.refunded } });
      });
  }
  console.log(
    mgOnly
      ? `[game] ${room.id} 게임 시작 — ★ 미니게임만 ${settings.minigameRounds}개 / 참가자 ${roster.length}명 / games.id=${gameId}`
      : `[game] ${room.id} 게임 시작 — 문제 ${settings.questionCount}개 / 참가자 ${roster.length}명 / ` +
          `가능 ${availableAtStart}개 / 풀 ${pool.length}건 / games.id=${gameId}`,
  );

  emitRoom(room, 'game.started', {
    gameId,
    totalQuestions: room.game.totalQuestions,
    state: room.state,
    mode: songMode ? 'song' : drawMode ? 'draw' : liarMode ? 'liar' : mgOnly ? 'minigame' : 'quiz',
  });

  // ── ★★★ R096 — 노래 맞히기: 기록 판(minigame_runs 'song' — 기다리지 않는다 · 실패해도 판은 간다) → 첫 곡(퀴즈 [문제 시작 공통 절차])
  if (songMode && room.game.song) {
    const run = room.game.song;
    run.opened = openSongRun(gameId, room.id, roster.map((r) => ({ accountId: r.accountId, device: deviceOf(r.accountId), colorIndex: r.colorIndex }))).then((id) => (run.runId = id));
    console.log(`[song] ${room.id} 노래 맞히기 시작 — ${settings.songCount}곡 · 범위 ${songPool.length}곡 · 참가자 ${roster.length}명`);
    if (beginQuestion(room)) return true;
    finishGame(room, 'no_questions', '고른 범위의 노래가 없어 끝냈습니다.');
    return false;
  }

  // ── ★★★ R083 — 캐치마인드: 첫 그림
  // ★ R090 — 방장이 고른 주제만(restrictTopics)
  if (topicMode) {
    // ★★★ R082 — 라이어: 첫 라운드(못 하면 startLiarGame 이 판을 끝낸다)
    const ok = !liarData ? false : drawMode ? startDrawGame(room, restrictTopics(liarData.store, 'draw', settings.drawTopics), liarData.exp) : startLiarGame(room, restrictTopics(liarData.store, 'liar', settings.liarTopics), liarData.exp);
    // ★ R180 — 도담이 판에 못 꼈으면(머리를 못 엶) 전액
    if (!botInGame(room.game) && room.game?.botEnd) {
      room.game.botEnd(0);
      room.game.botEnd = undefined;
    }
    return ok;
  }

  // ── ★★★ R057 — 미니게임만: 문제 대신 첫 미니게임(깜짝 연출은 이것만)
  if (mgOnly) {
    if (startSeriesMinigame(room)) return true;
    finishGame(room, 'no_questions', '고른 미니게임을 지금 인원으로 할 수 없어 끝냈습니다.');
    return false;
  }

  // ── 4. ★★ [문제 시작 공통 절차] (04-PROTOCOL 3장). 동기다
  if (!beginQuestion(room)) {
    // ★ 시작 검증(Q-21)을 통과했는데 선정에 실패했다.
    //   ★ 조회와 선정 사이에 문제가 비활성화되었거나, 정답 없는 문제가 걸러진 경우다.
    //   ★ 조용히 빈 게임으로 두지 않는다. 조기 종료로 끝낸다 (T16).
    console.error(`[game] ★★ ${room.id} 첫 문제 선정 실패 — 조기 종료한다`);
    finishGame(
      room,
      'no_questions',
      '출제할 수 있는 문제를 찾지 못해 게임을 시작하지 못했습니다.',
    );
    return false;
  }
  return true;
}
