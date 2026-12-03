// =============================================================================
// ★★★ 미니게임 엔진 (R050 · D-234) — 진행 · 판 순위 · 보상 · 기록. 미니게임 이름은 모른다(defs.ts 의 플러그인을 부른다)
//
// 흐름 (상태 MINIGAME — 04 R050 표)
//   intro(깜짝 이벤트 연출 3초 · 징글 · BGM 바뀜) → rules(규칙 안내 5초) →
//   [ ready(1.5초) → play(판 길이 + 지연 여유) → roundResult(4초) ] × 판 수 → final(6초 · 보상) → outro(2초 · BGM 원래대로) →
//   퀴즈: 다음 문제(없으면 결과) / 연습: 로비
// ★ 등장: 퀴즈 판에서 "미니게임 포함" 이 켜져 있으면 정해진 자리(shared minigameSlots — 정답 공개 8초가 끝난 뒤)에.
//   켜진 미니게임 중 무작위 · 한 바퀴 다 나오기 전에는 겹치지 않음(bag).
// ★ 참가: 시작 때 방에 있던 사람만 · 중간 입장은 구경 · 끊긴 사람은 그 판 제출 없음(꼴찌).
// ★ 일시정지: 미니게임 중에는 걸지 않는다(pause.ts 의 pausableFrom 에 MINIGAME 이 없다) — 끝나고 다음 문제에서 걸린다(모두 끊겼으면 그때 바로).
// ★★ 보상은 돈이다 — final 에 들어갈 때 **한 번만**(run.rewarded) 메모리 점수에 더하고, DB 는 (run_id, account_id) UNIQUE.
//   연습 판은 판 점수 · 포인트 · 경험 · 보상에 넣지 않는다(기록만 practice=true).
// ★ tick 안에서 await 하지 않는다 — DB 는 전부 fire-and-forget(실패는 로그).
// ★★★ R057 미니게임만(D-249): 문제 없이 미니게임 N개를 잇는다 — 깜짝 연출(intro)은 첫 미니게임만 · 끝나면 바로 다음(minigame.ended 없이) ·
//   미니게임마다 순위 점수(참가자 수 − 최종 순위 + 1)를 게임 점수에 더한다(보너스는 포인트로만 — minigame_rewards) · N개가 끝나면 결과.
// =============================================================================

import { randomInt } from 'node:crypto';
import { config } from '../config.js';
import {
  MINIGAME_TIMING,
  decimalsFor,
  minigameReward,
  MINIGAME_REWARD_MAX,
  minigameSlots,
  rankMinigameFinal,
  rankRound,
  type MinigameKey,
  type MinigamePhase,
  quizMinigamesOn,
} from '@quiz/shared';
import {
  finishRun,
  insertResults,
  insertRewards,
  insertRound,
  insertRun,
  insertRunPlayers,
  recordItemExperiences,
} from '../db/minigames.js';
import { emitRoom, emitRoomPerPlayer } from '../rooms/emit.js';
import { deviceOf } from '../rooms/registry.js';
import type { Player, Room } from '../rooms/types.js';
import { beginQuestion, broadcastPlayers, finishGame } from '../game/question.js';
import { setBeforeNextQuestion } from '../game/hooks.js';
import { MINIGAME_DEFS, type ParsedInput, type RoundSpec } from './defs.js';
import { TOPIC_KEYS, TOPIC_NEED } from './topicGames.js';
import { topicsForKey } from '../db/topics.js';
import { checkAchievements } from '../achievements.js';
import { logErr } from '../log.js';
import { makeAlias } from '../security/aliases.js';

/** ★ R074 (§A) — params 안의 그림 id(imageId · a.imageId · b.imageId)마다 [폭, 높이] 를 params.imageDims 로 */
export function attachImageDims(params: Record<string, unknown>, dims: ReadonlyMap<string, readonly [number, number]>): void {
  const ids = [params.imageId, (params.a as { imageId?: unknown } | undefined)?.imageId, (params.b as { imageId?: unknown } | undefined)?.imageId].filter((x): x is string => typeof x === 'string');
  const out: Record<string, [number, number]> = {};
  for (const id of ids) {
    const d = dims.get(id);
    if (d) out[id] = [d[0], d[1]];
  }
  if (Object.keys(out).length) params.imageDims = out;
}

/**
 * ★★ R136 B-6 — 판 하나의 내부 번호를 겉 번호로: 항목 번호(publicItemId — 정답 공개 전까지 화면에 이것만) ·
 *   그림 번호(params.imageId · a/b.imageId · imageDims 열쇠 — 그림 길이 겉 번호를 받아 되돌린다).
 *   진짜 번호는 spec.itemId 그대로(DB 기록 · 경험 · 정답 공개 뒤 화면 · 제보).
 */
export function aliasRound(spec: RoundSpec): void {
  if (spec.itemId) spec.publicItemId = makeAlias('item', spec.itemId);
  const seen = new Map<string, string>();
  const swap = (id: unknown): unknown => {
    if (typeof id !== 'string' || !id) return id;
    let a = seen.get(id);
    if (!a) seen.set(id, (a = makeAlias('image', id)));
    return a;
  };
  const p = spec.params;
  if ('imageId' in p) p.imageId = swap(p.imageId);
  for (const side of ['a', 'b'] as const) {
    const o = p[side] as { imageId?: unknown } | undefined;
    if (o && typeof o === 'object' && 'imageId' in o) p[side] = { ...o, imageId: swap(o.imageId) };
  }
  const dims = p.imageDims as Record<string, [number, number]> | undefined;
  if (dims) p.imageDims = Object.fromEntries(Object.entries(dims).map(([k, v]) => [swap(k) as string, v]));
}

export interface MinigameParticipant {
  accountId: string;
  nickname: string;
  colorIndex: number;
  device: 'pc' | 'mobile' | null;
}

export interface RoundResultRow {
  accountId: string;
  submitted: boolean;
  value: number | null;
  error: number | null;
  rank: number;
  points: number;
  extra: Record<string, unknown> | null;
}

export interface MinigameRun {
  /** 화면이 판을 구별하는 표 (시드 문자열) */
  token: string;
  key: MinigameKey;
  practice: boolean;
  seed: number;
  afterQuestionIndex: number | null;
  /** ★ R057 — 미니게임만 판의 몇 번째(1부터) / 몇 개 — 퀴즈 판 · 연습은 null */
  series: { index: number; total: number } | null;
  /** DB id — 넣는 중이면 Promise */
  dbId: Promise<string | null>;
  participants: MinigameParticipant[];
  phase: MinigamePhase;
  phaseStartedAt: number;
  phaseEndsAt: number;
  roundIndex: number;
  rounds: RoundSpec[];
  /** ★ R063 — 판 진행 중 다시 알린 시각들(roundIndex:ms) */
  liveSent?: Set<string>;
  /** 판마다 계정 → 받은 입력 (provisional 이면 아직 확정 아님 — 마감 때 마지막 값을 쓴다) */
  submissions: Map<string, ParsedInput & { provisional: boolean }>[];
  roundResults: { roundIndex: number; decimals: number; rows: RoundResultRow[] }[];
  totals: Map<string, number>;
  final: { accountId: string; rank: number; total: number; reward: number }[] | null;
  rewarded: boolean;
  endReason: 'completed' | 'force_ended' | 'abandoned' | null;
}

function fire(label: string, p: Promise<unknown>): void {
  void p.catch((err) => logErr(`[minigame] ★ ${label} 기록 실패:`, err));
}

/** ★ 판 진행(play) 밖의 단계 길이 — 검사용 배율(config.tuning.minigamePhaseScale)을 곱한다 */
function T(ms: number): number {
  return Math.max(50, Math.round(ms * config.tuning.minigamePhaseScale));
}

function setPhase(run: MinigameRun, phase: MinigamePhase, now: number, ms: number): void {
  run.phase = phase;
  run.phaseStartedAt = now;
  run.phaseEndsAt = now + ms;
}

// ─────────────────────────────────────────────────────────────────────────────
// 화면용 보기 (스냅샷 · minigame.state 같은 꼴)
// ─────────────────────────────────────────────────────────────────────────────
export interface MinigameView {
  token: string;
  key: MinigameKey;
  practice: boolean;
  phase: MinigamePhase;
  phaseStartedAt: number;
  phaseEndsAt: number;
  roundIndex: number;
  roundCount: number;
  /** ★ R063 — 미리 받아 둘 그림 주소 */
  preload: string[] | null;
  round: {
    params: Record<string, unknown>;
    playMs: number;
    private: Record<string, unknown> | null;
    reveal?: Record<string, unknown> | null;
    itemId?: string | null;
    /** ★ R067 (D-299) — 수집 기준 날짜(준비 · 판 · 정답 공개 내내) · 빅맥은 환율 기준도 */
    asOf?: string | null;
    fxAsOf?: string | null;
  } | null;
  participants: MinigameParticipant[];
  submittedCount: number;
  selfSubmitted: boolean;
  spectating: boolean;
  roundResults: MinigameRun['roundResults'];
  totals: { accountId: string; total: number }[];
  final: MinigameRun['final'];
  afterQuestionIndex: number | null;
  series: MinigameRun['series'];
}

export function minigameView(room: Room, viewerAccountId: string): MinigameView | null {
  const run = room.minigame;
  if (!run || room.state !== 'MINIGAME') return null;
  const def = MINIGAME_DEFS[run.key];
  const spec = run.roundIndex >= 0 ? run.rounds[run.roundIndex] : undefined;
  const inRound = spec && (run.phase === 'ready' || run.phase === 'play' || run.phase === 'roundResult');
  const subs = run.roundIndex >= 0 ? run.submissions[run.roundIndex] : undefined;
  const participating = run.participants.some((p) => p.accountId === viewerAccountId);
  const mine = subs?.get(viewerAccountId);
  return {
    token: run.token,
    key: run.key,
    practice: run.practice,
    phase: run.phase,
    phaseStartedAt: run.phaseStartedAt,
    phaseEndsAt: run.phaseEndsAt,
    roundIndex: run.roundIndex,
    roundCount: run.rounds.length,
    // ★ R063 — 미리 받아 둘 그림(규칙 · 준비 단계)
    preload: def.preloadAll && (run.phase === 'intro' || run.phase === 'rules' || run.phase === 'ready') ? def.preloadAll(run.rounds) : null,
    round:
      inRound && spec
        ? {
            // ★ R063 — 시간이 지나야 보이는 것(사진 d3 초성)은 그 시각 뒤에만 덧붙인다
            params: def.liveParams && run.phase === 'play' ? { ...spec.params, ...def.liveParams.at(spec, Date.now() - run.phaseStartedAt) } : spec.params,
            playMs: spec.playMs,
            private: privateOf(def, spec, viewerAccountId, run.roundIndex, participating),
            // ★ R052 — 정답 · 값은 정답 공개 때만 (판 진행 중에는 보내지 않는다)
            reveal: run.phase === 'roundResult' ? (spec.reveal ?? null) : null,
            // ★★ R136 B-6 — 정답 공개 전에는 겉 번호(판마다 바뀜) · 공개 때 진짜 번호(제보 · 복사)
            itemId: run.phase === 'roundResult' ? (spec.itemId ?? null) : (spec.publicItemId ?? spec.itemId ?? null),
            asOf: spec.asOf ?? null,
            fxAsOf: spec.fxAsOf ?? null,
          }
        : null,
    participants: run.participants,
    // ★ R066 (D-276) — 끝까지 바꿀 수 있는 게임(소수파 · 연타)은 임시 값도 "냈다" 로 센다
    submittedCount: subs ? [...subs.values()].filter((s) => !s.provisional || def.countProvisional === true).length : 0,
    selfSubmitted: Boolean(mine && !mine.provisional),
    spectating: !participating,
    roundResults: run.roundResults,
    totals: [...run.totals.entries()].map(([accountId, total]) => ({ accountId, total })),
    final: run.final,
    afterQuestionIndex: run.afterQuestionIndex,
    series: run.series,
  };
}

/** 사람마다 다른 공개 값 + ★ R052 퀴즈류 "이미 본 문항" */
function privateOf(def: (typeof MINIGAME_DEFS)[MinigameKey], spec: RoundSpec, accountId: string, roundIndex: number, participating: boolean): Record<string, unknown> | null {
  if (!participating) return null;
  const base = def.privateFor ? def.privateFor(spec, accountId, roundIndex) : null;
  if (spec.experiencedBy?.includes(accountId)) return { ...(base ?? {}), experienced: true };
  return base;
}

function broadcast(room: Room): void {
  if (!room.minigame) return;
  emitRoomPerPlayer(room, 'minigame.state', { state: room.state } as Record<string, unknown>, (p: Player) => ({ minigame: minigameView(room, p.accountId) }));
}

// ─────────────────────────────────────────────────────────────────────────────
// 시작
// ─────────────────────────────────────────────────────────────────────────────

/** 이번 판에서 켜진 미니게임 중 하나 — 한 바퀴 다 나오기 전에는 겹치지 않는다 */
export function pickMinigameKey(room: Room): MinigameKey | null {
  const game = room.game;
  // ★ R080 (D-337) — 적재된 주제 세트가 없으면 많이 말하기 · 겹치면 무효는 뽑지 않는다(안내 없이 다른 게임 · 객관식은 데이터 0 이라 늘 된다)
  const keys = room.settings.minigameKeys.filter((k) => MINIGAME_DEFS[k] && topicReady(room, k));
  if (keys.length === 0) return null;
  if (!game) return keys[randomInt(keys.length)]!;
  game.minigameBag = game.minigameBag.filter((k) => keys.includes(k));
  if (game.minigameBag.length === 0) {
    const bag = [...keys];
    // 섞기 · 바로 앞에 나온 것은 맨 앞에 오지 않게
    for (let i = bag.length - 1; i > 0; i -= 1) {
      const j = randomInt(i + 1);
      [bag[i], bag[j]] = [bag[j]!, bag[i]!];
    }
    if (bag.length > 1 && bag[0] === game.lastMinigameKey) bag.push(bag.shift()!);
    game.minigameBag = bag;
  }
  const key = game.minigameBag.shift()!;
  game.lastMinigameKey = key;
  return key;
}

/** ★ R080 — 주제 세트 게임을 낼 수 있나(게임 밖 · 연습은 더미라 늘 된다) */
function topicReady(room: Room, k: MinigameKey): boolean {
  if (!TOPIC_KEYS.has(k) || !room.game) return true;
  const q = room.game.minigameQuiz;
  // ★ R081 — 게임별 쓸 수 있는 세트(순서대로 = 연도 · 빙고 = 40 이상) · 필요한 수(순서대로 · 겹치면 무효 3 · 나머지 1)
  return topicsForKey(k, q?.topics).filter((s) => !q?.usedTopics?.has(s.topic)).length >= (TOPIC_NEED[k] ?? 1);
}

export function startMinigame(
  room: Room,
  key: MinigameKey,
  opts: { practice: boolean; afterQuestionIndex: number | null; series?: { index: number; total: number } | null; ignoreSeen?: boolean },
): boolean {
  const def = MINIGAME_DEFS[key];
  if (!def || room.players.size === 0) return false;
  // ★ R053 — 최소 인원(소수파 3명) — 퀴즈 판 자리에서는 뽑지 않는다(골라 하기 연습은 된다)
  if (!opts.practice && room.players.size < (def.info.minPlayers ?? 1)) {
    console.log(`[minigame] ${room.id} ${def.info.name} 건너뜀 — ${def.info.minPlayers}명부터`);
    return false;
  }
  const now = Date.now();
  const seed = randomInt(1, 2 ** 31 - 1);
  const participants: MinigameParticipant[] = [...room.players.values()]
    .sort((a, b) => a.joinOrder - b.joinOrder)
    .map((p) => ({ accountId: p.accountId, nickname: p.nickname, colorIndex: p.colorIndex, device: deviceOf(p.accountId) }));
  // ★ R052 — 퀴즈류는 문항 · 경험이 필요하다(게임 시작 때 올려 둔 것). 모자라면 null → 시작하지 않는다(부르는 쪽이 다른 것을 고른다)
  const built = def.buildRounds(seed, {
    practice: opts.practice,
    participants: participants.map((p) => p.accountId),
    quiz: opts.practice ? null : (room.game?.minigameQuiz ?? null),
    game: opts.practice ? null : room.game,
    now,
    ignoreSeen: opts.ignoreSeen,
  });
  // ★★ R134 B-0 — 검사용 판 수 자르기(MINIGAME_MAX_ROUNDS · 기본 0 = 그대로)
  const maxR = config.tuning.minigameMaxRounds;
  const rounds = built && maxR > 0 ? built.slice(0, maxR) : built;
  // ★ R074 (§A) — 그림 크기를 판 params 에 싣는다(화면이 받기 전에 칸을 잡는다 · 공개 때 칸이 바뀌지 않게)
  const dimsMap = room.game?.minigameQuiz?.data.imageDims;
  if (rounds && dimsMap && !opts.practice) for (const r of rounds) attachImageDims(r.params, dimsMap);
  // ★★ R136 B-6 — 마감 전에 가는 항목 번호 · 그림 번호를 판마다 바뀌는 겉 번호로(그림 크기 칸을 붙인 뒤 — 열쇠도 겉 번호로 바꾼다)
  if (rounds && !opts.practice) for (const r of rounds) aliasRound(r);
  if (!rounds || rounds.length === 0) {
    console.log(`[minigame] ${room.id} ${def.info.name} 건너뜀 — 낼 수 있는 문항이 모자라다`);
    return false;
  }
  const gameId = room.game?.gameId ?? null;
  const dbId = insertRun({ gameId: opts.practice ? null : gameId, roomId: room.id, key, practice: opts.practice, afterQuestionIndex: opts.afterQuestionIndex, seed })
    .then(async (id) => {
      await insertRunPlayers(
        id,
        participants.map((p) => ({ accountId: p.accountId, device: p.device, colorIndex: p.colorIndex })),
      );
      return id;
    })
    .catch((err) => {
      logErr(`[minigame] ★ 판 기록 실패 — 결과 기록 없이 진행:`, err);
      return null;
    });
  // ★ R057 — 미니게임만의 둘째부터는 깜짝 연출 없이 규칙 안내부터(매번 연출하면 지루하다)
  const skipIntro = (opts.series?.index ?? 1) > 1;
  const run: MinigameRun = {
    token: String(seed),
    key,
    practice: opts.practice,
    seed,
    afterQuestionIndex: opts.afterQuestionIndex,
    series: opts.series ?? null,
    dbId,
    participants,
    phase: skipIntro ? 'rules' : 'intro',
    phaseStartedAt: now,
    phaseEndsAt: now + T(skipIntro ? MINIGAME_TIMING.RULES_MS : MINIGAME_TIMING.INTRO_MS),
    roundIndex: -1,
    rounds,
    submissions: rounds.map(() => new Map()),
    roundResults: [],
    totals: new Map(participants.map((p) => [p.accountId, 0])),
    final: null,
    rewarded: false,
    endReason: null,
  };
  room.minigame = run;
  room.state = 'MINIGAME';
  if (opts.practice) room.settingsLocked = true;
  console.log(
    `[minigame] ${room.id} ★ ${opts.practice ? '연습 ' : ''}${def.info.name} 시작 (참가 ${participants.length}명 · 판 ${rounds.length} · 시드 ${seed}` +
      `${opts.afterQuestionIndex !== null ? ` · ${opts.afterQuestionIndex}번째 문제 뒤` : ''}${opts.series ? ` · 미니게임만 ${opts.series.index}/${opts.series.total}` : ''})`,
  );
  broadcast(room);
  return true;
}

/**
 * ★ 퀴즈 판의 자리 — 정답 공개 8초가 끝나 다음 문제로 가기 직전에 question.ts 가 부른다.
 *   @returns 미니게임을 시작했으면 true (다음 문제는 미니게임이 끝난 뒤)
 */
function maybeStartQuizMinigame(room: Room): boolean {
  const game = room.game;
  const current = room.currentQuestion;
  // ★★★ R138 E — 퀴즈 방식이 아니면 절대 시작하지 않는다(12-02 노래 판 game 2271 에 반응속도가 끼어 돌았다 — 방식 검사가 없었다)
  if (!game || !current || !quizMinigamesOn(room.settings) || game.mgSeries) return false;
  const idx = current.index;
  if (idx >= game.totalQuestions) return false; // ★ 마지막 문제 뒤에는 없다
  if (!minigameSlots(game.totalQuestions).includes(idx)) return false;
  if (game.minigameDoneAt.includes(idx)) return false;
  game.minigameDoneAt.push(idx);
  return startPicked(room, { practice: false, afterQuestionIndex: idx });
}

/** 켜진 것 중 하나를 골라 시작 — ★ R052 고른 것이 문항 모자람 · 인원으로 안 되면 다른 것을(퀴즈류가 다 안 되면 피지컬만 남는다) */
function startPicked(room: Room, opts: Parameters<typeof startMinigame>[2]): boolean {
  const tried = new Set<MinigameKey>();
  for (let i = 0; i < room.settings.minigameKeys.length + 1; i += 1) {
    const key = pickMinigameKey(room);
    if (!key || tried.has(key)) {
      const rest = room.settings.minigameKeys.filter((k) => !tried.has(k) && MINIGAME_DEFS[k]);
      if (rest.length === 0) return false;
      if (startMinigame(room, rest[0]!, opts)) return true;
      tried.add(rest[0]!);
      continue;
    }
    tried.add(key);
    if (startMinigame(room, key, opts)) return true;
  }
  return false;
}

/**
 * ★★★ R057 — 미니게임만 판의 다음 미니게임(첫 것은 start.ts 가 부른다).
 *   @returns 시작했으면 true (못 하면 부르는 쪽이 게임을 끝낸다)
 */
export function startSeriesMinigame(room: Room): boolean {
  const s = room.game?.mgSeries;
  if (!s || s.done >= s.total) return false;
  const opts = { practice: false, afterQuestionIndex: null, series: { index: s.done + 1, total: s.total } };
  // ★★ R066 (D-282 · 찬종 #36 "퀴즈류 미니게임의 소재가 다 떨어졌다면 그 미니게임은 제외하고 나머지 … 최초 설정한 미니게임 수를 수행") —
  //   startPicked 가 소재 모자란 게임을 건너뛰고 다른 것을 고른다. 고른 게임이 **모두** 떨어졌으면 본 문항도 받아 계속(멈추지 않음)
  return startPicked(room, opts) || startPicked(room, { ...opts, ignoreSeen: true });
}

setBeforeNextQuestion(maybeStartQuizMinigame);

// ─────────────────────────────────────────────────────────────────────────────
// 입력
// ─────────────────────────────────────────────────────────────────────────────
export type SubmitResult = 'ok' | 'not_now' | 'not_participant' | 'already' | 'bad_input' | 'stale';

export function submitMinigame(
  room: Room,
  accountId: string,
  payload: { token: string; roundIndex: number; input: unknown },
  onFeedback?: (f: Record<string, unknown>) => void,
): SubmitResult {
  const run = room.minigame;
  if (!run || room.state !== 'MINIGAME') return 'not_now';
  if (payload.token !== run.token || payload.roundIndex !== run.roundIndex) return 'stale';
  if (run.phase !== 'play') return 'not_now';
  if (!run.participants.some((p) => p.accountId === accountId)) return 'not_participant';
  const subs = run.submissions[run.roundIndex]!;
  const prev = subs.get(accountId);
  if (prev && !prev.provisional) return 'already';
  const spec = run.rounds[run.roundIndex]!;
  const parsed = MINIGAME_DEFS[run.key].parseInput(payload.input, spec, { serverElapsedMs: Date.now() - run.phaseStartedAt, prev, accountId });
  if (!parsed) return 'bad_input';
  subs.set(accountId, parsed);
  if (parsed.feedback) onFeedback?.(parsed.feedback);
  // ★ R084 — 임시 입력으로도 판이 끝날 수 있는 게임(노래 — 전원이 하나라도 맞힘 · 접속자 과반 재생 실패)
  const early = MINIGAME_DEFS[run.key].earlyEnd;
  if (early) {
    const connected = run.participants.filter((p) => room.players.get(p.accountId)?.connected).map((p) => p.accountId);
    if (early(spec, subs, connected)) {
      endRound(room, run, Date.now());
      return 'ok';
    }
  }
  // ★ R066 (D-276) — 소수파 · 연타는 첫 임시 값에서 제출 수를 알린다(명수가 오르게)
  if (parsed.provisional && !prev && MINIGAME_DEFS[run.key].countProvisional) broadcast(room);
  if (!parsed.provisional) {
    // 제출 수만 알린다 (값은 판이 끝나야 공개)
    broadcast(room);
    maybeEndPlayEarly(room, run, Date.now());
  }
  return 'ok';
}

/** 접속 중인 참가자 전원이 확정했으면 판을 일찍 끝낸다 */
function maybeEndPlayEarly(room: Room, run: MinigameRun, now: number): void {
  if (run.phase !== 'play') return;
  const subs = run.submissions[run.roundIndex]!;
  const spec = run.rounds[run.roundIndex]!;
  const skip = MINIGAME_DEFS[run.key].skipWait;
  const waiting = run.participants.filter((p) => {
    const pl = room.players.get(p.accountId);
    if (!pl || !pl.connected) return false;
    if (skip?.(spec, p.accountId)) return false;
    const s = subs.get(p.accountId);
    return !s || s.provisional;
  });
  if (waiting.length === 0) endRound(room, run, now);
}

// ─────────────────────────────────────────────────────────────────────────────
// 진행 (tick)
// ─────────────────────────────────────────────────────────────────────────────
/** ★★ R134 B-0 — 검사용(MINIGAME_TEST_STEP=1 일 때만 소켓이 부른다): 지금 단계를 바로 끝낸다 — 화면 검사가 단계를 붙잡아 두고 다 잰 뒤 넘긴다 */
export function testStepMinigame(room: Room): boolean {
  const run = room.minigame;
  if (!config.tuning.minigameTestStep || !run || room.state !== 'MINIGAME') return false;
  const now = Date.now();
  run.phaseEndsAt = now;
  checkMinigame(room, now);
  return true;
}

export function checkMinigame(room: Room, now: number): void {
  const run = room.minigame;
  if (!run || room.state !== 'MINIGAME') return;
  // ★ R063 — 판 진행 중 덧붙일 것(사진 d3 초성)의 시각이 지나면 한 번 다시 알린다
  if (run.phase === 'play' && now < run.phaseEndsAt) {
    const def = MINIGAME_DEFS[run.key];
    const spec = run.rounds[run.roundIndex];
    if (def.liveParams && spec) {
      const el = now - run.phaseStartedAt;
      const sent = (run.liveSent ??= new Set<string>());
      for (const t of def.liveParams.times(spec)) {
        const k = `${run.roundIndex}:${t}`;
        if (el >= t && !sent.has(k)) {
          sent.add(k);
          broadcast(room);
        }
      }
    }
  }
  if (now < run.phaseEndsAt) return;
  switch (run.phase) {
    case 'intro':
      setPhase(run, 'rules', now, T(MINIGAME_TIMING.RULES_MS));
      break;
    case 'rules':
    case 'roundResult':
      // ★ R081 — 빙고처럼 판을 다 돌기 전에 끝나는 게임(isOver)
      const overSpec = run.phase === 'roundResult' ? run.rounds[run.roundIndex] : undefined;
      if (run.roundIndex + 1 >= run.rounds.length || (overSpec && MINIGAME_DEFS[run.key].isOver?.(overSpec))) {
        enterFinal(room, run, now);
        break;
      }
      run.roundIndex += 1;
      setPhase(run, 'ready', now, T(run.rounds[run.roundIndex]!.readyMs ?? MINIGAME_TIMING.READY_MS));
      break;
    case 'ready': {
      const spec = run.rounds[run.roundIndex]!;
      setPhase(run, 'play', now, Math.round(spec.playMs * config.tuning.minigamePlayScale) + MINIGAME_TIMING.LATENCY_GRACE_MS); // ★★ R134 — 배율은 검사용(기본 1)
      const idx = run.roundIndex;
      fire('라운드', run.dbId.then((id) => (id ? insertRound(id, idx, spec.itemKey, spec.params, spec.seed, spec.itemId ?? null) : undefined)));
      break;
    }
    case 'play':
      endRound(room, run, now);
      return; // endRound 가 알린다
    case 'final':
      setPhase(run, 'outro', now, T(MINIGAME_TIMING.OUTRO_MS));
      break;
    case 'outro':
      exitMinigame(room, run, 'completed');
      return;
  }
  broadcast(room);
}

function endRound(room: Room, run: MinigameRun, now: number): void {
  if (run.phase !== 'play') return;
  const def = MINIGAME_DEFS[run.key];
  const subs = run.submissions[run.roundIndex]!;
  // ★ 미제출 = 그 판 꼴찌(0점). 균형은 움직이던 마지막 값(provisional)을 확정으로 쓴다
  // ★ R052 — 이 문항을 이미 본 사람은 순위 · 점수에서 뺀다(0점 · "이미 본 문항")
  const spec = run.rounds[run.roundIndex]!;
  const seen = new Set(spec.experiencedBy ?? []);
  // ★ R053 — 모두의 입력을 봐야 값이 정해지는 게임(소수파 · 평균의 2/3)은 판 끝에 정산한다 · 공개 값(reveal)도 여기서
  if (def.finalizeRound) {
    const fin = def.finalizeRound(spec, subs);
    for (const [a, v] of fin.values) {
      const prev = subs.get(a);
      if (prev) subs.set(a, { ...prev, value: v.value, error: v.error ?? prev.error, extra: { ...(prev.extra ?? {}), ...(v.extra ?? {}) } });
      // ★ R081 — 안 낸 사람에게도 값이 정해지는 게임(빙고 — 자동 호명 · 끝난 판의 순위 값)
      else subs.set(a, { input: {}, value: v.value, error: v.error ?? null, elapsedMs: null, extra: v.extra ?? {}, provisional: false, submitted: false });
    }
    if (fin.reveal) spec.reveal = fin.reveal;
  }
  const ranked = rankRound(
    run.participants.map((p) => ({ accountId: p.accountId, value: seen.has(p.accountId) ? null : (subs.get(p.accountId)?.value ?? null) })),
    def.info.better,
  );
  const correctMode = def.info.scoring === 'correct';
  // ★ R084 — 판 값이 곧 판 점수(노래 맞히기)
  const valueMode = def.info.scoring === 'value';
  const rows: RoundResultRow[] = ranked.map((r) => {
    const s = subs.get(r.accountId);
    const exp = seen.has(r.accountId);
    // 맞히기 방식(어느 쪽?) — 맞히면 1점 · 순위는 빠른 순 표시만
    const points = exp ? 0 : correctMode ? (r.value !== null ? 1 : 0) : valueMode ? Math.max(0, Math.round(r.value ?? 0)) : r.points;
    const value = exp ? (s?.value ?? null) : r.value;
    return {
      accountId: r.accountId,
      submitted: s ? (s.submitted ?? true) : false,
      value,
      error: s?.error ?? null,
      rank: r.rank,
      points,
      extra: exp ? { ...(s?.extra ?? {}), experienced: true } : (s?.extra ?? null),
    };
  });
  // ★ 소수 자리 — 게임이 정한 고정 자리(번개손 ms 정수) 또는 1·2위가 갈리는 자리. 타자 미완(진행률 순위 값)은 빼고 잰다
  const decimals = decimalsFor(def.info, rows.filter((r) => r.value !== null && r.extra?.unfinished !== true).map((r) => r.value as number));
  run.roundResults.push({ roundIndex: run.roundIndex, decimals, rows });
  for (const r of rows) run.totals.set(r.accountId, (run.totals.get(r.accountId) ?? 0) + r.points);
  const idx = run.roundIndex;
  fire(
    '라운드 결과',
    run.dbId.then((id) =>
      id
        ? insertResults(
            id,
            idx,
            rows.map((r) => {
              const s = subs.get(r.accountId);
              return { accountId: r.accountId, submitted: r.submitted, input: s?.input ?? null, value: r.value, error: r.error, elapsedMs: s?.elapsedMs ?? null, rank: r.rank, points: r.points };
            }),
          )
        : undefined,
    ),
  );
  // ★ 퀴즈류(R052) — 정답이 공개되는 순간 접속 중인 참가자에게 경험 기록(01 12장) · 이 게임 메모리에도(다음 미니게임 선정)
  if (def.info.kind === 'quiz' && !run.practice && !def.noItemExperience) {
    const witnesses = run.participants.filter((p) => room.players.get(p.accountId)?.connected).map((p) => p.accountId);
    const itemKey = run.rounds[idx]!.itemKey;
    const mq = room.game?.minigameQuiz;
    if (mq) for (const a of witnesses) {
      let set = mq.experienced.get(a);
      if (!set) mq.experienced.set(a, (set = new Set()));
      set.add(`${run.key}|${itemKey}`);
    }
    fire('미니게임 경험', run.dbId.then((id) => (id ? recordItemExperiences(witnesses, run.key, itemKey, id) : undefined)));
  }
  setPhase(run, 'roundResult', now, T(spec.resultMs ?? MINIGAME_TIMING.ROUND_RESULT_MS));
  broadcast(room);
}

function enterFinal(room: Room, run: MinigameRun, now: number): void {
  const info = MINIGAME_DEFS[run.key].info;
  // ★★ R060 (D-253) — 동점은 **공동 순위**(찬종 확정) · 맞히기 방식(어느 쪽?)만 맞힌 문항의 시간 합(작은 쪽)으로 가른다
  const tiebreak = info.tiebreak ?? (info.scoring === 'correct' ? 'timeSum' : 'none');
  const timeSum = (accountId: string): number =>
    run.roundResults.reduce((sum, rr) => {
      const r = rr.rows.find((x) => x.accountId === accountId);
      return sum + (r && r.points > 0 && r.value !== null ? r.value : 0);
    }, 0);
  const final = rankMinigameFinal(
    run.participants.map((p) => ({ accountId: p.accountId, total: run.totals.get(p.accountId) ?? 0, timeSum: tiebreak === 'timeSum' ? timeSum(p.accountId) : 0 })),
    tiebreak,
  );
  const n = run.participants.length;
  // ★★★ R138 M — 승패로 점수가 나는 게임(블랙잭 — 2 · 1 · 0)은 등수 보상 대신 판 점수 합(최대 MINIGAME_REWARD_MAX) · 혼자면 0(그대로)
  const byTotal = info.rewardFrom === 'total';
  run.final = final.map((f) => ({ accountId: f.accountId, rank: f.rank, total: f.total, reward: run.practice || n <= 1 ? 0 : byTotal ? Math.max(0, Math.min(MINIGAME_REWARD_MAX, f.total)) : minigameReward(f.rank, n) }));
  // ★★ 보상 — 한 번만. 연습은 없음
  //   ★ R057 미니게임만: 게임 점수에는 **순위 점수**(참가자 수 − 최종 순위 + 1)를 더하고 보너스는 포인트로만(minigame_rewards)
  const series = run.series ? (room.game?.mgSeries ?? null) : null;
  if (!run.practice && !run.rewarded) {
    run.rewarded = true;
    let any = false;
    for (const f of run.final) {
      const add = series ? n - f.rank + 1 : f.reward;
      if (series) {
        series.totals.set(f.accountId, (series.totals.get(f.accountId) ?? 0) + add);
        series.lastRank.set(f.accountId, f.rank);
      }
      if (add <= 0) continue;
      const p = room.players.get(f.accountId);
      if (p) {
        p.score += add;
        any = true;
      }
    }
    const finals = run.final;
    fire(
      '보상',
      run.dbId.then(async (id) => {
        if (!id) return;
        const inserted = await insertRewards(id, finals.map((f) => ({ accountId: f.accountId, amount: f.reward, rank: f.rank })));
        console.log(`[minigame] ${room.id} 보상 ${inserted}건 (판 ${id})`);
      }),
    );
    if (any) broadcastPlayers(room);
  }
  setPhase(run, 'final', now, T(MINIGAME_TIMING.FINAL_MS));
}

/** 미니게임을 닫는다. completed 면 퀴즈(다음 문제) 또는 로비로 */
function exitMinigame(room: Room, run: MinigameRun, reason: 'completed' | 'force_ended' | 'abandoned'): void {
  run.endReason = reason;
  const finals = run.final ?? [];
  const done = run.dbId.then((id) => (id ? finishRun(id, reason, finals) : undefined));
  fire('판 끝', done);
  // ★ R054 — 업적(미니게임 1위 · 기록) — 연습 아님 · 끝까지 간 판 · 최종 순위가 DB 에 들어간 뒤
  if (reason === 'completed' && !run.practice) void done.then(() => checkAchievements(room, run.participants.map((p) => p.accountId), 300)).catch(() => undefined);
  room.minigame = null;
  console.log(`[minigame] ${room.id} 끝 (${reason})`);
  if (reason === 'abandoned') return;
  // ★★★ R057 — 미니게임만: 다음 미니게임 또는 결과(사이에 minigame.ended 를 보내지 않는다 — 화면이 빈 칸으로 깜빡이지 않게)
  const series = run.series ? (room.game?.mgSeries ?? null) : null;
  if (series && reason === 'completed') {
    series.done += 1;
    if (series.done >= series.total) {
      finishGame(room, 'completed', null);
      return;
    }
    // ★ 모두 끊겼으면 더 하지 않는다(퀴즈 판은 다음 문제에서 일시정지 — 미니게임만은 걸 문제가 없다)
    if (![...room.players.values()].some((p) => p.connected)) {
      finishGame(room, 'abandoned', '모두 접속이 끊겨 미니게임만 판을 끝냈습니다.');
      return;
    }
    if (startSeriesMinigame(room)) return;
    finishGame(room, 'no_questions', '다음 미니게임을 지금 인원으로 할 수 없어 끝냈습니다.');
    return;
  }
  if (run.practice) {
    room.state = 'LOBBY';
    room.settingsLocked = false;
    emitRoom(room, 'minigame.ended', { state: room.state, practice: true, settingsLocked: false });
    return;
  }
  emitRoom(room, 'minigame.ended', { state: room.state, practice: false });
  if (reason === 'force_ended') return; // 호출자가 finishGame 을 부른다
  if (series) return; // 미니게임만 강제 종료 — 호출자가 끝낸다
  // ★ 다음 문제 — 미니게임 앞의 문제는 마지막이 아니었다(마지막 뒤에는 없다)
  if (beginQuestion(room)) return;
  finishGame(room, 'no_questions', '출제할 수 있는 문제가 모두 소진되어 조기 종료되었습니다. 참가자 전원이 이미 경험한 문제만 남았습니다.');
}

/** ★ 방장이 끝냄 (host.forceEnd) — 연습이면 로비로, 퀴즈 판이면 미니게임을 닫고(보상 없음 — final 전이면) 호출자가 게임을 끝낸다 */
export function stopMinigame(room: Room): 'practice' | 'game' | null {
  const run = room.minigame;
  if (!run) return null;
  exitMinigame(room, run, 'force_ended');
  return run.practice ? 'practice' : 'game';
}

/** 방이 사라질 때 (destroyRoom) */
export function abandonMinigame(room: Room): void {
  const run = room.minigame;
  if (!run) return;
  exitMinigame(room, run, 'abandoned');
}

/** 연습 판 (로비 "미니게임 골라 하기") */
export function startPractice(room: Room, key: MinigameKey): boolean {
  if (room.state !== 'LOBBY' || room.game !== null || room.minigame) return false;
  return startMinigame(room, key, { practice: true, afterQuestionIndex: null });
}
