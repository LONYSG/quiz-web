// =============================================================================
// ★★★ 미니게임 플러그인 (R050 · D-234) — 미니게임 하나 = 안내(shared MINIGAMES) · 판 만들기 · 입력 검사 · 판 채점 · 화면 컴포넌트(client)
//
// ★ 새 미니게임을 더할 때: shared/minigame.ts 에 키 · 정보 → 여기 MinigameDef 하나 → client/src/minigame/ 에 화면 하나.
//   엔진(engine.ts)은 미니게임 이름을 모른다 — 진행 · 순위 · 보상 · 기록은 공통이다.
// ★ 판정 값(value)은 서버가 계산한다. 클라이언트가 보낸 것은 "입력 원값" 뿐이다(케이크 = 누른 순간까지 걸린 ms · 균형 = 점 두 개).
// ★ 퀴즈류(🧠 — R052~)는 kind 'quiz' 와 items(경험 시스템)를 쓴다. R050 두 게임 · R051 네 게임(번개손 · 타자 · 완벽한 원 · 각도)은 피지컬 · 감각류(🤸 — 반복 허용)라 쓰지 않는다.
// =============================================================================

import {
  generateHint,
  isExampleItem,
  ANGLE_PLAY_MS,
  BALANCE_PLAY_MS,
  CIRCLE_PLAY_MS,
  TYPING_MIN_MS_PER_CHAR,
  TYPING_PLAY_MS,
  TYPING_READY_MS,
  TYPING_UNFINISHED_BASE,
  angleError,
  angleStart,
  angleTargets,
  circlePointsProblem,
  circleScore,
  circleThumb,
  clampAngle,
  reactionJudge,
  reactionPlayMs,
  reactionRounds,
  typingComplete,
  typingLength,
  typingNorm,
  typingProgress,
  typingRounds,
  CAKE_LATE_MS,
  CAKE_ROUNDS,
  balanceItem,
  balanceRoundKinds,
  balanceSplit,
  balanceStart,
  cakePlayMs,
  cakeTargetMs,
  clampCutX,
  minigameInfo,
  type MinigameInfo,
  type MinigameKey,
  type ReactionFake,
  QUIZ_DUMMY,
  QUIZ_MINIGAME_KEYS,
  QUIZ_PRACTICE_ITEMS,
  PHOTOYEAR_MIN,
  photoyearError,
  photoyearMax,
  QUIZ_SPEC,
  PHOTO_REVEAL_MS,
  countryLabel,
  flexCanon,
  normalizeAnswer,
  pctOff,
  pickQuizItems,
  PHOTO_CATEGORY_KO,
  PHOTO_HINT_CHOSUNG_MS,
  PHOTO_HINT_GENERAL_MS,
  priceFresh,
  ratioError,
  type QuizMinigameKey,
  MINORITY_PLAY_MS,
  ODDONE_PENALTY_MS,
  ODDONE_PLAY_MS,
  GAUGE_HIDE_PCT,
  GAUGE_PLAY_MS,
  gaugeOffPct,
  gaugePos,
  gaugeRounds,
  minorityChoices,
  minorityResult,
  oddoneRounds,
  TAP_MAX_PER_SEC,
  BJ_PLAY_MS,
  BJ_RESULT_MS,
  BJ_RULE_LINE,
  bjDealerPlay,
  bjDeck,
  bjIsBlackjack,
  bjOutcome,
  bjTotals,
  type BjCard,
  type BjOutcome,
  type BjStatus,
  TAP_PLAY_MS,
} from '@quiz/shared';
import type { QuizData, QuizItem } from '../db/minigameItems.js';
import type { TopicStore } from '../db/topics.js';
import type { PoolQuestion } from '../db/questionPool.js';
import { choice, many, unique } from './topicGames.js';
import { bingo, order } from './topicGames2.js';
import { song, songyear } from './songGames.js';
import { ox } from './oxGame.js';

export interface RoundSpec {
  /** 항목 · 패턴 키 (기록 · 퀴즈류의 경험 기록에 쓴다 — 퀴즈류는 문항 id) */
  itemKey: string;
  /** ★ R052 — 퀴즈류 문항 id (minigame_rounds.item_id) */
  itemId?: string;
  /** ★★ R136 B-6 — 정답 공개 전 화면에 보내는 겉 번호(판마다 바뀜 · engine aliasRound) */
  publicItemId?: string;
  /** 모두에게 공개하는 판 설정 (화면이 그린다) */
  params: Record<string, unknown>;
  /** ★ R052 — 정답 공개(roundResult) 때만 화면에 보내는 것 (가격 · 정답 · 값 · 표) */
  reveal?: Record<string, unknown>;
  /** ★ R052 — 서버만 아는 것(정답). 화면에 보내지 않는다 */
  secret?: Record<string, unknown>;
  /** ★ R052 — 이 문항을 이미 본 참가자(점수 0 · "이미 본 문항") */
  experiencedBy?: string[];
  /** ★ R052 — 준비 · 결과 단계 길이(없으면 공통 1.5초 · 4초) */
  readyMs?: number;
  resultMs?: number;
  /** 판 길이(ms) — 이 시간이 지나면(+ 지연 여유) 마감 */
  playMs: number;
  /**
   * ★ R067 (D-299 · 찬종 "가격·최신 정보가 중요한 건 수집 기준 날짜도 같이 표기") — 수집 기준 날짜('YYYY-MM-DD').
   *   문제가 나온 때부터(준비 · 판 · 정답 공개) 화면에 보낸다(정답이 아니다). 얼마게요 · 얼마나 · 어느 쪽 = 항목 · 빅맥 = 상품 가격 + 환율(fxAsOf)
   */
  asOf?: string | null;
  fxAsOf?: string | null;
  /** 이 판의 시드 */
  seed: number;
}

export interface ParsedInput {
  /** 기록에 남길 입력 원값 */
  input: Record<string, unknown>;
  /** ★ 순위 값 (info.better 방향). null = 그 판 실격 · 값 없음(번개손 "성급") — 꼴찌 · 0점 */
  value: number | null;
  /** 기록의 submitted 칸 (없으면 true). 타자 미완은 false — 진행률로 순위만 매긴다 */
  submitted?: boolean;
  /** 표시 · 기록용 부가 값 (케이크 = 부호 있는 오차 초 · 균형 = 한쪽 %) */
  error: number | null;
  /** 걸린 ms (있으면) */
  elapsedMs: number | null;
  /** 화면에 보여 줄 덧붙임 (균형 = 자른 선). ★ extra.unfinished = true 면 표 소수 자리 계산에서 뺀다(타자 미완) */
  extra?: Record<string, unknown>;
  /** ★ R052 — 입력한 사람에게만 바로 알려 줄 것(사진 — 맞음/틀림) */
  feedback?: Record<string, unknown>;
}

/** ★ R052 — 판 만들기에 필요한 것 (퀴즈류는 문항 · 경험이 있어야 한다) */
export interface BuildCtx {
  practice: boolean;
  /** 참가자 계정 */
  participants: string[];
  /** 게임에 올려 둔 퀴즈류 문항 · 경험(연습 · 미니게임 포함이 꺼진 게임이면 null) */
  quiz: { data: QuizData; experienced: Map<string, Set<string>>; used?: Set<string>; /** ★ R080 — 주제 세트 · 이 게임에서 쓴 주제 */ topics?: TopicStore | null; usedTopics?: Set<string> } | null;
  /** ★ R080 — 객관식(R090 5연속): 이 판의 출제 풀 · 쓴 문항 · 쓴 정답(연습 · 게임 밖이면 없음) */
  game?: { pool: PoolQuestion[]; usedQuestionIds: Set<string>; usedAnswerNorms: Set<string>; /** ★ R090 — 객관식 저장 보기(문항 id → 오답 셋) */ choiceOptions?: ReadonlyMap<string, readonly string[]> | null } | null;
  now: number;
  /** ★ R066 (D-282) — 고른 미니게임이 모두 소재가 떨어졌을 때 한 번 더(모두 본 문항도) */
  ignoreSeen?: boolean;
}

export interface MinigameDef {
  key: MinigameKey;
  info: MinigameInfo;
  /** 판 구성 (시드로 — 같은 시드면 같은 판). ★ R052: null = 이 미니게임을 지금 낼 수 없다(퀴즈류 문항 모자람) → 엔진이 다른 것을 고른다 */
  buildRounds(seed: number, ctx: BuildCtx): RoundSpec[] | null;
  /** 사람마다 다른 공개 값 (균형 = 시작 점). 없으면 null */
  privateFor?(spec: RoundSpec, accountId: string, roundIndex: number): Record<string, unknown> | null;
  /**
   * ★ R063 (D-261 · 찬종 #19) — 판 진행 중 시간이 지나야 보이는 것(사진 d3 초성 힌트). 그 시각 전에는 클라에 보내지 않는다.
   *   times: 바뀌는 시각들(엔진이 그때 다시 알린다) · at: 흐른 ms 에 맞는 덧붙일 params
   */
  liveParams?: { times(spec: RoundSpec): number[]; at(spec: RoundSpec, elapsedMs: number): Record<string, unknown> };
  /** ★ R063 (D-261 · 찬종 #18) — 규칙 · 준비 단계에 미리 받아 둘 그림 주소(답이 드러나지 않는 것만) */
  preloadAll?(rounds: readonly RoundSpec[]): string[];
  /**
   * ★ R053 — 판 끝 정산(모두의 입력을 봐야 값이 정해질 때 — 소수파 · 평균의 2/3). 계정 → 값 · 덧붙임, 공개 값.
   */
  finalizeRound?(spec: RoundSpec, subs: ReadonlyMap<string, ParsedInput & { provisional: boolean }>): {
    values: Map<string, { value: number | null; error?: number | null; extra?: Record<string, unknown> }>;
    reveal?: Record<string, unknown>;
  };
  /**
   * ★ R066 (D-276 · 찬종 #35 "제출한 사람 명수가 안 올라가서 다들 미제출인 줄") — 끝까지 바꿀 수 있는 입력(소수파 고르기 · 연타 횟수)은
   *   임시(provisional) 값이 하나라도 오면 "냈다" 로 센다. 그렇지 않으면 놀이 내내 0명으로 보인다.
   */
  countProvisional?: boolean;
  /** ★ R080 — 퀴즈류지만 문항 경험을 남기지 않는다(객관식 5연속 — 보기로 본 것은 푼 게 아니다) */
  noItemExperience?: boolean;
  /** ★ R081 — 판 결과 뒤 미니게임을 여기서 끝낼까(빙고 — 한 명 빼고 전원 빙고). 없으면 판을 다 돈다 */
  isOver?(spec: RoundSpec): boolean;
  /**
   * ★ R084 — 입력(임시 포함)이 들어올 때마다 "이 판을 지금 끝낼까"(노래 — 전원이 하나라도 맞힘 · 접속자 과반 재생 실패).
   *   connected = 접속 중인 참가자. true 면 엔진이 바로 판을 끝낸다(정산은 finalizeRound)
   */
  earlyEnd?(spec: RoundSpec, subs: ReadonlyMap<string, ParsedInput & { provisional: boolean }>, connected: readonly string[]): boolean;
  /** ★ R081 — 판을 일찍 끝낼 때 기다리지 않을 사람(빙고 — 이미 빙고한 사람은 호명하지 않는다) */
  skipWait?(spec: RoundSpec, accountId: string): boolean;
  /**
   * ★ 입력 검사 · 판정 값 계산 (서버). 이상한 값이면 null(받지 않음).
   *   provisional = true 면 "아직 확정 아님"(균형 — 움직이는 동안 보내는 값 · 마감 때 마지막 것을 쓴다)
   */
  parseInput(raw: unknown, spec: RoundSpec, ctx: { serverElapsedMs: number; prev?: ParsedInput & { provisional: boolean }; /** ★ R063 — 풍선 바람 순서(계정마다) */ accountId?: string }): (ParsedInput & { provisional: boolean }) | null;
}

/** ★ 케이크 — 기기 시간이 서버에서 흐른 시간보다 이만큼까지는 길어도 받는다 (시계 잡음) */
export const CAKE_EARLY_TOLERANCE_MS = 250;

/**
 * ★★ R136 B-5 — 기기 시간의 **하한**: 서버가 본 경과(판 시작 → 입력 도착) − 이 값.
 *   기기 ms 를 쓰는 까닭(받는 · 보내는 지연을 빼서 사람마다 공평하게)은 지킨다 — 정직한 기기의 ms 는 "서버 경과 − 왕복 지연" 쯤이다.
 *   실측 왕복(작업 PC → quizdojang.com · 12-02): 0.24~0.37초 · 기존 공정성 봇(cakelag · 번개손 · 각도)은 받기 400 + 보내기 400 = 왕복 800ms 기기를 "정상"으로 본다 → 1000ms(800 + 처리 여유 200). 600 으로 했다가 그 봇이 걸려 올림(R136 끝 점검).
 *   그보다 짧게 신고한 값(조작 — 0.1초 반응 · 케이크 딱 맞춤을 미리 계산해 보내기)은 이 하한으로 올린다 = 조작으로 얻는 이득이 1초 안으로 묶인다.
 */
export const DEVICE_LAG_ALLOW_MS = 1000;

/** 기기 ms 를 서버 하한으로 올린다(올렸으면 floored) */
export function floorDeviceMs(elapsed: number, serverElapsedMs: number): { ms: number; floored: boolean } {
  const floor = serverElapsedMs - DEVICE_LAG_ALLOW_MS;
  return elapsed < floor ? { ms: floor, floored: true } : { ms: elapsed, floored: false };
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

// ─────────────────────────────────────────────────────────────────────────────
// 케이크 기다리기 — 각자 기기에서 "판 시작 신호를 받은 때부터 누른 때까지" 를 잰다(performance.now).
//   ★ 네트워크 지연은 받는 순간 · 보내는 순간에만 끼고 잰 시간에는 끼지 않는다(타이밍 공정성 — 봇 cakelag).
//   서버는 이상값(음수 · 판 길이 넘음)만 거른다.
// ─────────────────────────────────────────────────────────────────────────────
const cake: MinigameDef = {
  key: 'cake',
  info: minigameInfo('cake'),
  buildRounds(seed, _ctx) {
    return CAKE_ROUNDS.map((r, i) => ({
      itemKey: `cake-${r.durationSec}s-x${r.speed}`,
      params: { durationSec: r.durationSec, speed: r.speed, hideAfterSec: r.hideAfterSec, targetMs: cakeTargetMs(r), lateMs: CAKE_LATE_MS, rhythmSeed: (seed + i * 101) % 1000 },
      playMs: cakePlayMs(r),
      seed: seed + i,
    }));
  },
  parseInput(raw, spec, ctx) {
    const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
    let elapsed = num(obj?.elapsedMs);
    if (elapsed === null || elapsed < 0 || elapsed > spec.playMs + 200) return null;
    // ★★ 실제로 흐른 것보다 긴 시간은 받지 않는다 (미리 계산해 보내기 막기).
    //   네트워크 지연은 기기 쪽 시간을 **짧게**만 만든다(늦게 받고 · 늦게 도착) — 정직한 느린 기기는 걸리지 않는다. 시계 잡음 여유 250ms
    if (elapsed > ctx.serverElapsedMs + CAKE_EARLY_TOLERANCE_MS) return null;
    // ★★ R136 B-5 — 서버가 본 도착 시각으로 하한(조작한 "딱 맞춤"을 미리 보내기 막기)
    elapsed = Math.min(floorDeviceMs(elapsed, ctx.serverElapsedMs).ms, Math.max(elapsed, spec.playMs));
    const target = Number(spec.params.targetMs);
    const err = (elapsed - target) / 1000;
    return { input: { elapsedMs: Math.round(elapsed * 10) / 10 }, value: Math.abs(err), error: err, elapsedMs: elapsed, provisional: false };
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// 균형의 수호자 — 판마다 같은 물건(시드) · 사람마다 다른 시작 점 · 마감 때 마지막 위치로 서버가 넓이를 계산
// ─────────────────────────────────────────────────────────────────────────────
const balance: MinigameDef = {
  key: 'balance',
  info: minigameInfo('balance'),
  buildRounds(seed, _ctx) {
    const kinds = balanceRoundKinds(seed);
    return kinds.map((kind, i) => {
      const s = (seed * 31 + i * 7919) >>> 0;
      const item = balanceItem(kind, s);
      return { itemKey: `${kind}-${s}`, params: { kind, itemSeed: s, label: item.label }, playMs: BALANCE_PLAY_MS, seed: s };
    });
  },
  privateFor(spec, accountId, roundIndex) {
    return { start: balanceStart(spec.seed, accountId, roundIndex) };
  },
  parseInput(raw, spec) {
    const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
    const top = num(obj?.top);
    const bottom = num(obj?.bottom);
    if (top === null || bottom === null || top < 0 || top > 100 || bottom < 0 || bottom > 100) return null;
    const cut = { top: clampCutX(top), bottom: clampCutX(bottom) };
    const item = balanceItem(String(spec.params.kind) as Parameters<typeof balanceItem>[0], spec.seed);
    const s = balanceSplit(item, cut);
    const elapsed = num(obj?.elapsedMs);
    return {
      input: { top: cut.top, bottom: cut.bottom },
      value: s.smallPct,
      error: s.aPct,
      elapsedMs: elapsed,
      extra: { top: cut.top, bottom: cut.bottom, aPct: s.aPct, bPct: s.bPct },
      provisional: obj?.final !== true,
    };
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// ★★★ R051 — 미니게임 2차 (피지컬류 넷 · 측정은 모두 기기 시간 · 서버는 "흐른 시간 + 250ms" 상한)
// ─────────────────────────────────────────────────────────────────────────────

/** 기기 시간 공통 검사 — 음수 · 판 길이 넘음 · 실제로 흐른 것보다 긴 값(미리 계산해 보내기) 거부 */
export function deviceElapsed(obj: Record<string, unknown> | null, spec: RoundSpec, ctx: { serverElapsedMs: number }, capLate = false): number | null {
  const elapsed = num(obj?.elapsedMs);
  if (elapsed === null || elapsed < 0) return null;
  // ★★ R064 (D-265 · 찬종 #29 사진 중 BAD_REQUEST) — "빨리 낼수록 이김" 게임(사진 · 타자 · 둘 중 · 다른 하나)은
  //   길게 온 시간이 이득이 없다(조작이면 짧게 보낸다) → 거절하지 않고 서버가 잰 흐른 시간으로 자른다.
  //   기기 시계 추정이 어긋난(재접속 · 터널 지연) 사람의 오답 · 정답이 통째로 버려지던 것.
  // ★★ R136 B-5 — 짧게 온 시간은 서버가 본 도착 시각으로 하한(floorDeviceMs) — 길게 온 것을 자르는 것과 짝
  //   (하한이 판 길이를 넘지는 않게 — 마감 여유 안에 늦게 온 입력)
  if (capLate) return Math.min(floorDeviceMs(Math.min(elapsed, ctx.serverElapsedMs, spec.playMs), ctx.serverElapsedMs).ms, spec.playMs);
  if (elapsed > spec.playMs + 200) return null;
  if (elapsed > ctx.serverElapsedMs + CAKE_EARLY_TOLERANCE_MS) return null;
  return Math.min(floorDeviceMs(elapsed, ctx.serverElapsedMs).ms, Math.max(elapsed, spec.playMs));
}

// 번개손 — 누른 순간(판 시작부터 기기 ms) 하나만 받는다. 판정(성급 · 속음 · 반응 ms)은 서버가 판 구성으로 한다
const reaction: MinigameDef = {
  key: 'reaction',
  info: minigameInfo('reaction'),
  buildRounds(seed, _ctx) {
    return reactionRounds(seed).map((r, i) => ({
      itemKey: `reaction-${r.quickdraw ? 'qd' : 'pure'}-${i + 1}`,
      params: { quickdraw: r.quickdraw, signalMs: r.signalMs, fakes: r.fakes, windowMs: reactionPlayMs(r) - r.signalMs },
      playMs: reactionPlayMs(r),
      seed: seed + i,
    }));
  },
  parseInput(raw, spec, ctx) {
    const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
    const elapsed = deviceElapsed(obj, spec, ctx);
    if (elapsed === null) return null;
    const j = reactionJudge({ signalMs: Number(spec.params.signalMs), fakes: spec.params.fakes as ReactionFake[] }, elapsed);
    return {
      input: { elapsedMs: Math.round(elapsed * 10) / 10 },
      value: j.reactMs,
      error: j.reactMs,
      elapsedMs: elapsed,
      extra: { reactMs: j.reactMs, foul: j.foul, fakeKind: j.fakeKind },
      provisional: false,
    };
  },
};

// 타자 — 완성(final) 때 친 글 + 걸린 ms · 치는 동안은 진행 글(임시 — 못 끝내면 마감 때 진행률로)
const typing: MinigameDef = {
  key: 'typing',
  info: minigameInfo('typing'),
  buildRounds(seed, _ctx) {
    return typingRounds(seed).map((r, i) => ({
      itemKey: `typing-${r.lang}-${r.size}-${r.index}`,
      params: { lang: r.lang, size: r.size, text: r.text },
      playMs: TYPING_PLAY_MS,
      readyMs: TYPING_READY_MS, // ★ R067 — 연습 입력칸(+3초)
      seed: seed + i,
    }));
  },
  parseInput(raw, spec, ctx) {
    const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
    const text = typeof obj?.text === 'string' ? obj.text.slice(0, 200) : null;
    if (text === null) return null;
    const target = String(spec.params.text);
    if (obj?.final === true) {
      if (!typingComplete(target, text)) return null;
      const elapsed = deviceElapsed(obj, spec, ctx, true);
      if (elapsed === null) return null;
      // ★ 사람 손으로 불가능한 속도 = 붙여넣기 · 조작
      if (elapsed < typingLength(target) * TYPING_MIN_MS_PER_CHAR) return null;
      const sec = elapsed / 1000;
      return { input: { text: typingNorm(text), elapsedMs: Math.round(elapsed) }, value: sec, error: sec, elapsedMs: elapsed, extra: { timeSec: sec, pct: 100 }, provisional: false };
    }
    // ★ 진행 글(임시) — 0% (빈칸 · 첫 글자부터 틀림)도 받는다(거부하면 화면에 오류 알림이 뜬다 · R051 그림에서 찾음). 0% 는 값 없음 = 미제출과 같은 꼴찌
    const pct = typingProgress(target, text) * 100;
    return {
      input: { text: typingNorm(text) },
      value: pct > 0 ? TYPING_UNFINISHED_BASE + (100 - pct) : null,
      error: null,
      elapsedMs: null,
      submitted: false,
      extra: { unfinished: true, pct: Math.round(pct * 10) / 10 },
      provisional: true,
    };
  },
};

// 완벽한 원 — 점 배열 [x, y, t] 만 받는다 · 점수는 서버가 다시 계산(클라이언트가 보낸 점수 칸은 보지 않는다)
const circle: MinigameDef = {
  key: 'circle',
  info: minigameInfo('circle'),
  buildRounds(seed, _ctx) {
    return [0, 1, 2].map((i) => ({ itemKey: `circle-${i + 1}`, params: { playMs: CIRCLE_PLAY_MS }, playMs: CIRCLE_PLAY_MS, seed: seed + i }));
  },
  parseInput(raw, spec, ctx) {
    const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
    const pts = obj?.points;
    if (circlePointsProblem(pts, spec.playMs) !== null) return null;
    const arr = pts as [number, number, number][];
    const lastT = arr[arr.length - 1]![2];
    if (lastT > ctx.serverElapsedMs + CAKE_EARLY_TOLERANCE_MS) return null;
    const xy = arr.map(([x, y]) => ({ x, y }));
    const fit = circleScore(xy);
    const r4 = (v: number) => Math.round(v * 10_000) / 10_000;
    return {
      input: { points: arr.map(([x, y, t]) => [r4(x), r4(y), Math.round(t)]) },
      value: fit.score,
      error: fit.dev,
      elapsedMs: lastT,
      extra: { stroke: circleThumb(xy), cx: r4(fit.cx), cy: r4(fit.cy), r: r4(fit.r), coverageDeg: Math.round(fit.coverageDeg), flaw: fit.flaw },
      provisional: false,
    };
  },
};

// 각도 맞추기 — 지금 각(임시) · 확정 · 마감 때 마지막 각
const angle: MinigameDef = {
  key: 'angle',
  info: minigameInfo('angle'),
  buildRounds(seed, _ctx) {
    return angleTargets(seed).map((t, i) => ({ itemKey: `angle-${t}`, params: { target: t }, playMs: ANGLE_PLAY_MS, seed: seed + i }));
  },
  privateFor(spec, accountId, roundIndex) {
    return { start: angleStart(spec.seed, accountId, roundIndex, Number(spec.params.target)) };
  },
  parseInput(raw, spec) {
    const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
    const deg = num(obj?.deg);
    if (deg === null || deg < 0 || deg > 180) return null;
    const target = Number(spec.params.target);
    const d = Math.round(clampAngle(deg) * 1000) / 1000;
    return {
      input: { deg: d },
      value: angleError(d, target),
      error: d - target,
      elapsedMs: num(obj?.elapsedMs),
      extra: { deg: d, target },
      provisional: obj?.final !== true,
    };
  },
};

export const MINIGAME_DEFS_PHYSICAL = { cake, balance, reaction, typing, circle, angle };

// ─────────────────────────────────────────────────────────────────────────────
// ★★★ R052 — 퀴즈류 다섯 (얼마게요 · 빅맥지수 · 사진 이름 맞히기 · 얼마나 될까 · 어느 쪽?)
//   문항 = 판 하나. 선정은 pickQuizItems(01 12장 3단계 · 모두 본 문항 제외 · 모자라면 null → 건너뜀).
//   정답은 secret(서버만) · 공개 때 reveal. 연습은 더미(QUIZ_DUMMY — DB 를 보지 않는다).
// ─────────────────────────────────────────────────────────────────────────────
export function isQuizMinigameKey(k: string): k is QuizMinigameKey {
  return (QUIZ_MINIGAME_KEYS as readonly string[]).includes(k);
}

/** ★ R068 (찬종 10-26 "사진이 없는 미니게임 항목이 나온다") — 사진이 있어야 하는 게임과 필요한 장 수(어느 쪽? = 양쪽 둘).
 *  빅맥(worldprice)은 숫자 게임이라 사진 없음이 정상. 로더(minigame-load.mjs)도 같은 규칙으로 적재하지 않는다 */
export const NEEDS_IMAGE: Partial<Record<QuizMinigameKey, number>> = { price: 1, photo: 1, estimate: 1, which: 2, photoyear: 1 };
export const hasNeededImages = (key: QuizMinigameKey, imageIds: readonly string[]) => imageIds.filter(Boolean).length >= (NEEDS_IMAGE[key] ?? 0);

/** 문항 고르기 — 적재본에서 3단계 선정 */
function pickFor(key: QuizMinigameKey, seed: number, ctx: BuildCtx, filter: (it: QuizItem) => boolean = () => true) {
  if (!ctx.quiz) return null;
  const exp = ctx.quiz.experienced;
  // ★ R063 (D-258) — 고르기 창의 예시와 겹치는 문항은 뽑지 않는다 · ★ R068 사진이 모자란 항목도
  const pool = ctx.quiz.data.items[key].filter((it) => filter(it) && !isExampleItem(key, it.payload) && hasNeededImages(key, it.imageIds));
  // ★ R066 (D-282) — 소재(빅맥 = 물품) 겹침 피하기 · 이번 게임에서 쓴 소재 먼저 피하기 · 다 떨어졌으면 본 것도
  const used = (ctx.quiz.used ??= new Set<string>());
  const materialOf = (it: QuizItem) => `${key}|${key === 'worldprice' ? `p:${String(it.payload.productId)}` : it.id}`;
  const pick = pickQuizItems(pool, ctx.participants, (a, id) => exp.get(a)?.has(`${key}|${id}`) ?? false, QUIZ_SPEC[key].items, seed, { materialOf, avoid: used, ignoreSeen: ctx.ignoreSeen });
  if (pick) for (const it of pick.items) used.add(materialOf(it));
  return pick;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const dayOf = (v: unknown): string | null => (typeof v === 'string' && DAY.test(v) ? v : null);
/** ★ R067 — 항목의 기준 날짜: DB 칸(as_of) → 없으면 payload 의 날짜 칸 */
function itemAsOf(it: QuizItem, field: string): string | null {
  return dayOf(it.asOf) ?? dayOf(it.payload[field]);
}

function quizSpec(key: QuizMinigameKey, i: number, seed: number, base: Omit<RoundSpec, 'playMs' | 'seed' | 'readyMs' | 'resultMs'>): RoundSpec {
  const q = QUIZ_SPEC[key];
  return { ...base, playMs: q.playMs, seed: seed + i, readyMs: q.readyMs, resultMs: q.revealMs };
}

/** 숫자 맞히기(얼마게요 · 빅맥 · 얼마나) 입력 — { value, elapsedMs } · 한 번만 */
function parseNumber(raw: unknown, spec: RoundSpec): (ParsedInput & { provisional: boolean }) | null {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
  const v = num(obj?.value);
  if (v === null || !(v > 0) || v > 1e15) return null;
  const answer = Number(spec.secret?.answer);
  const err = ratioError(v, answer);
  if (!Number.isFinite(err)) return null;
  return {
    input: { value: v, elapsedMs: num(obj?.elapsedMs) },
    value: err,
    error: pctOff(v, answer),
    elapsedMs: num(obj?.elapsedMs),
    extra: { guess: v, pct: Math.round(pctOff(v, answer) * 100) / 100 },
    provisional: false,
  };
}

const price: MinigameDef = {
  key: 'price',
  info: minigameInfo('price'),
  buildRounds(seed, ctx) {
    if (ctx.practice) {
      return QUIZ_DUMMY.price.slice(0, QUIZ_PRACTICE_ITEMS).map((d, i) =>
        quizSpec('price', i, seed, { itemKey: d.id, params: { name: d.name, brand: d.brand, category: d.category, imageId: null, dummy: true }, reveal: { priceKrw: d.priceKrw, note: d.note }, secret: { answer: d.priceKrw } }),
      );
    }
    const pick = pickFor('price', seed, ctx, (it) => priceFresh(String(it.payload.priceAsOf), ctx.now));
    if (!pick) return null;
    return pick.items.map((it, i) => {
      const p = it.payload;
      return quizSpec('price', i, seed, {
        itemKey: it.id,
        itemId: it.id,
        params: { name: p.name, brand: p.brand, category: p.category, imageId: it.imageIds[0] ?? null },
        reveal: { priceKrw: p.priceKrw, note: p.note, priceAsOf: p.priceAsOf, attribution: it.attribution },
        secret: { answer: p.priceKrw },
        asOf: itemAsOf(it, 'priceAsOf'),
        experiencedBy: pick.experiencedBy.get(it.id),
      });
    });
  },
  parseInput: (raw, spec) => parseNumber(raw, spec),
};

type WpRow = { cc: string; countryKo: string; localPrice: number; currency: string; krw: number };
const worldprice: MinigameDef = {
  key: 'worldprice',
  info: minigameInfo('worldprice'),
  buildRounds(seed, ctx) {
    const make = (
      i: number,
      id: string,
      prod: { nameKo?: unknown; unit?: unknown; rows: readonly WpRow[]; fxAsOf?: unknown; asOf?: unknown },
      imageId: string | null,
      targetCc: string,
      shownCc: readonly string[],
      real: boolean,
      dates: { asOf: string | null; fxAsOf: string | null } = { asOf: null, fxAsOf: null },
    ): RoundSpec => {
      const rows = prod.rows.map((r) => ({ cc: r.cc, countryKo: countryLabel(r.cc, r.countryKo), localPrice: r.localPrice, currency: r.currency, krw: r.krw }));
      const target = rows.find((r) => r.cc === targetCc)!;
      const shown = shownCc.map((c) => rows.find((r) => r.cc === c)).filter(Boolean);
      const sorted = [...rows].sort((a, b) => a.krw - b.krw);
      return quizSpec('worldprice', i, seed, {
        itemKey: id,
        itemId: real ? id : undefined,
        params: { nameKo: prod.nameKo, unit: prod.unit, imageId, target: { cc: target.cc, countryKo: target.countryKo }, shown, fxAsOf: prod.fxAsOf, dummy: !real },
        reveal: { targetKrw: target.krw, targetLocal: target.localPrice, currency: target.currency, rows: sorted, fxAsOf: prod.fxAsOf, asOf: prod.asOf ?? null },
        secret: { answer: target.krw },
        ...(real ? dates : {}),
      });
    };
    if (ctx.practice) {
      const d = QUIZ_DUMMY.worldprice[0]!;
      const plan: [string, string[]][] = [
        [d.targetCc, [...d.shownCc]],
        ['XD', ['KR', 'XA', 'XB']],
        ['XC', ['KR', 'XA', 'XD']],
      ];
      return plan.slice(0, QUIZ_PRACTICE_ITEMS).map(([t, shownCc], i) => make(i, `${d.id}-${i + 1}`, d, null, t, shownCc, false));
    }
    const prods = ctx.quiz?.data.products;
    if (!prods) return null;
    const pick = pickFor('worldprice', seed, ctx, (it) => prods.has(String(it.payload.productId)) && it.payload.targetCc !== 'EU');
    if (!pick) return null;
    return pick.items.map((it, i) => {
      const pr = prods.get(String(it.payload.productId))!;
      const sp = make(i, it.id, pr.payload, pr.imageId, String(it.payload.targetCc), it.payload.shownCc as string[], true, {
        asOf: dayOf(pr.asOf) ?? dayOf(pr.payload.asOf),
        fxAsOf: dayOf(pr.fxAsOf) ?? dayOf(pr.payload.fxAsOf),
      });
      return { ...sp, experiencedBy: pick.experiencedBy.get(it.id) };
    });
  },
  parseInput: (raw, spec) => parseNumber(raw, spec),
};

const DUMMY_SHAPE: Record<string, string> = { 'dummy-photo-1': 'circle', 'dummy-photo-2': 'triangle', 'dummy-photo-3': 'square' };
// ★ R090 — 원꼴 · 지운 꼴(flexCanon) 둘 다 · 제출도 둘 다로 본다
const answersOf = (a: string, alt: readonly string[]) => [...new Set([a, ...alt].flatMap((x) => [normalizeAnswer(x), flexCanon(x)]).filter(Boolean))];
/** ★ R063 — 사진 난이도 3 의 시간 배수 */
const PHOTO_HARD_TIME_X = 1.5;

const photo: MinigameDef = {
  key: 'photo',
  info: minigameInfo('photo'),
  buildRounds(seed, ctx) {
    if (ctx.practice) {
      return QUIZ_DUMMY.photo.slice(0, QUIZ_PRACTICE_ITEMS).map((d, i) =>
        quizSpec('photo', i, seed, {
          itemKey: d.id,
          params: { imageId: null, dummyShape: DUMMY_SHAPE[d.id], revealMode: d.revealMode, revealMs: PHOTO_REVEAL_MS, dummy: true },
          reveal: { answer: d.answer, explanation: d.explanation, attribution: null },
          secret: { answers: answersOf(d.answer, d.altAnswers) },
        }),
      );
    }
    const pick = pickFor('photo', seed, ctx);
    if (!pick) return null;
    return pick.items.map((it, i) => {
      const p = it.payload;
      // ★★ R063 (D-261 · 찬종 #19 "잘 모를만한 문제는 … 처음부터 보여주자 … 시간 조금만 더 넉넉하게 … 초성 힌트") —
      //   난이도 3 은 처음부터 전부 · 시간 1.5배 · 2/3 지나면 초성(정답에서 자동). 일반 힌트 칸은 사진 항목에 없다 → 건너뜀.
      const hard = Number(p.difficulty) === 3;
      const spec = quizSpec('photo', i, seed, {
        itemKey: it.id,
        itemId: it.id,
        params: { imageId: it.imageIds[0] ?? null, revealMode: hard ? 'plain' : p.revealMode, category: p.category, revealMs: PHOTO_REVEAL_MS, ...(hard ? { hard: true } : {}) },
        reveal: { answer: p.answer, explanation: p.explanation, attribution: it.attribution },
        // ★ R066 (D-283) — 초성은 모든 문항(10초) · 일반 힌트(분류)는 난이도 3 만(6초)
        secret: {
          answers: answersOf(String(p.answer), (p.altAnswers as string[]) ?? []),
          chosung: generateHint(String(p.answer)),
          ...(hard && PHOTO_CATEGORY_KO[String(p.category)] ? { general: PHOTO_CATEGORY_KO[String(p.category)] } : {}),
        },
        experiencedBy: pick.experiencedBy.get(it.id),
      });
      return hard ? { ...spec, playMs: Math.round(spec.playMs * PHOTO_HARD_TIME_X) } : spec;
    });
  },
  liveParams: {
    times(spec) {
      return [spec.secret?.general ? PHOTO_HINT_GENERAL_MS : null, spec.secret?.chosung ? PHOTO_HINT_CHOSUNG_MS : null].filter((t): t is number => t !== null);
    },
    at(spec, elapsedMs) {
      return {
        ...(spec.secret?.general && elapsedMs >= PHOTO_HINT_GENERAL_MS ? { generalHint: spec.secret.general } : {}),
        ...(spec.secret?.chosung && elapsedMs >= PHOTO_HINT_CHOSUNG_MS ? { chosung: spec.secret.chosung } : {}),
      };
    },
  },
  parseInput(raw, spec, ctx) {
    const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
    const text = typeof obj?.text === 'string' ? obj.text.slice(0, 60) : null;
    if (text === null || !text.trim()) return null;
    const elapsed = deviceElapsed(obj, spec, ctx, true);
    if (elapsed === null) return null;
    const tries = Number(ctx.prev?.extra?.tries ?? 0) + 1;
    const ans = (spec.secret?.answers as string[]) ?? [];
    const ok = ans.includes(normalizeAnswer(text)) || ans.includes(flexCanon(text));
    if (ok) {
      return {
        input: { text, elapsedMs: Math.round(elapsed), tries },
        value: Math.round(elapsed),
        error: null,
        elapsedMs: elapsed,
        extra: { timeSec: Math.round(elapsed / 100) / 10, tries },
        provisional: false,
        feedback: { correct: true, timeMs: Math.round(elapsed) },
      };
    }
    // 틀림 — 다시 칠 수 있다(임시 기록 · 시도 수만 쌓는다)
    return { input: { lastWrong: text, tries }, value: null, error: null, elapsedMs: null, submitted: false, extra: { tries }, provisional: true, feedback: { correct: false, text } };
  },
};

const estimate: MinigameDef = {
  key: 'estimate',
  info: minigameInfo('estimate'),
  buildRounds(seed, ctx) {
    if (ctx.practice) {
      return QUIZ_DUMMY.estimate.slice(0, QUIZ_PRACTICE_ITEMS).map((d, i) =>
        quizSpec('estimate', i, seed, {
          itemKey: d.id,
          params: { question: d.question, unit: d.unit, kind: 'other', imageId: null, displayDecimals: d.displayDecimals, dummy: true },
          reveal: { value: d.value, unit: d.unit, displayDecimals: d.displayDecimals, note: d.note, explanation: d.explanation, attribution: null },
          secret: { answer: d.value },
        }),
      );
    }
    const pick = pickFor('estimate', seed, ctx);
    if (!pick) return null;
    return pick.items.map((it, i) => {
      const p = it.payload;
      return quizSpec('estimate', i, seed, {
        itemKey: it.id,
        itemId: it.id,
        params: { question: p.question, unit: p.unit, kind: p.kind, imageId: it.imageIds[0] ?? null, displayDecimals: p.displayDecimals },
        reveal: { value: p.value, unit: p.unit, displayDecimals: p.displayDecimals, note: p.note ?? null, explanation: p.explanation, attribution: it.attribution },
        secret: { answer: p.value },
        asOf: itemAsOf(it, 'asOf'),
        experiencedBy: pick.experiencedBy.get(it.id),
      });
    });
  },
  parseInput: (raw, spec) => parseNumber(raw, spec),
};

const which: MinigameDef = {
  key: 'which',
  info: minigameInfo('which'),
  buildRounds(seed, ctx) {
    if (ctx.practice) {
      return QUIZ_DUMMY.which.slice(0, QUIZ_PRACTICE_ITEMS).map((d, i) =>
        quizSpec('which', i, seed, {
          itemKey: d.id,
          params: { stem: d.stem, kind: d.kind, unit: d.unit, a: { label: d.a.label, imageId: null }, b: { label: d.b.label, imageId: null }, dummy: true },
          reveal: { answer: d.answer, a: d.a.value, b: d.b.value, unit: d.unit, margin: null },
          secret: { answer: d.answer },
        }),
      );
    }
    const pick = pickFor('which', seed, ctx);
    if (!pick) return null;
    return pick.items.map((it, i) => {
      const p = it.payload as Record<string, unknown> & { a: { label: string; value: number }; b: { label: string; value: number } };
      const imgA = it.imageIds.find((x) => x.endsWith('-a')) ?? null;
      const imgB = it.imageIds.find((x) => x.endsWith('-b')) ?? null;
      return quizSpec('which', i, seed, {
        itemKey: it.id,
        itemId: it.id,
        params: { stem: p.stem, kind: p.kind, unit: p.unit, a: { label: p.a.label, imageId: imgA }, b: { label: p.b.label, imageId: imgB } },
        reveal: { answer: p.answer, a: p.a.value, b: p.b.value, unit: p.unit, margin: p.margin, note: p.note ?? null, attribution: it.attribution },
        secret: { answer: p.answer },
        asOf: itemAsOf(it, 'asOf'),
        experiencedBy: pick.experiencedBy.get(it.id),
      });
    });
  },
  parseInput(raw, spec, ctx) {
    const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
    const choice = obj?.choice;
    if (choice !== 'a' && choice !== 'b') return null;
    const elapsed = deviceElapsed(obj, spec, ctx, true);
    if (elapsed === null) return null;
    const correct = choice === spec.secret?.answer;
    return { input: { choice, elapsedMs: Math.round(elapsed) }, value: correct ? Math.round(elapsed) : null, error: null, elapsedMs: elapsed, extra: { choice, correct }, provisional: false };
  },
};


// ─────────────────────────────────────────────────────────────────────────────
// ★★★ R068 — 이 사진 몇 년도? (docs/18 §8 · C82 ③) — 사진 한 장 → 연도 4자리(1800 ~ 올해) · 한 번만 낸다.
//   점수 = 오차(년) 작은 순(같으면 빠른 사람) · 대략(circa)은 yearRange 안이면 0 · 공개 = 정답 연도 · 제목 · 장소 · 각자 오차 · 출처.
//   기준 날짜(as_of) 없음 — year 는 정답이지 수집 날짜가 아니다.
// ─────────────────────────────────────────────────────────────────────────────
const photoyear: MinigameDef = {
  key: 'photoyear',
  info: minigameInfo('photoyear'),
  buildRounds(seed, ctx) {
    if (ctx.practice) {
      return QUIZ_DUMMY.photoyear.slice(0, QUIZ_PRACTICE_ITEMS).map((d, i) =>
        quizSpec('photoyear', i, seed, {
          itemKey: d.id,
          params: { imageId: null, dummyShape: d.shape, min: PHOTOYEAR_MIN, max: photoyearMax(ctx.now), dummy: true },
          reveal: { year: d.year, yearRange: d.yearRange, title: d.title, place: d.place, attribution: null },
          secret: { year: d.year, range: d.yearRange },
        }),
      );
    }
    const pick = pickFor('photoyear', seed, ctx);
    if (!pick) return null;
    return pick.items.map((it, i) => {
      const p = it.payload;
      const range = p.yearKind === 'circa' && Array.isArray(p.yearRange) ? (p.yearRange as [number, number]) : null;
      return quizSpec('photoyear', i, seed, {
        itemKey: it.id,
        itemId: it.id,
        params: { imageId: it.imageIds[0] ?? null, min: PHOTOYEAR_MIN, max: photoyearMax(ctx.now) },
        reveal: { year: p.year, yearRange: range, title: p.title, place: p.place, attribution: it.attribution },
        secret: { year: p.year, range },
        experiencedBy: pick.experiencedBy.get(it.id),
      });
    });
  },
  parseInput(raw, spec, ctx) {
    const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
    const v = num(obj?.value);
    const max = Number(spec.params.max ?? photoyearMax());
    if (v === null || !Number.isInteger(v) || v < PHOTOYEAR_MIN || v > max) return null;
    const elapsed = deviceElapsed(obj, spec, ctx, true);
    const year = Number(spec.secret?.year);
    const range = (spec.secret?.range as [number, number] | null) ?? null;
    const off = photoyearError(v, year, range);
    return {
      input: { value: v, elapsedMs: elapsed === null ? null : Math.round(elapsed) },
      value: off,
      error: v - year,
      elapsedMs: elapsed,
      extra: { guess: v, off },
      provisional: false,
    };
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// ★★★ R053 — 미니게임 3차 (소수파 · 평균의 2/3 · 다른 하나 찾기 · 게이지)
// ─────────────────────────────────────────────────────────────────────────────

// 소수파 — 1~n · 8초 동안 바꿀 수 있다(임시) · 마감 때 마지막 선택 · 판 끝 정산: 가장 적게 고른 수(0명 제외)를 고른 사람 = 1(이김)
//   ★ R077 (D-327 · 찬종) — n = clamp(참가자 수 − 1, 2, 5) · 참가자 = 판 시작 때 방 사람(room.players — minPlayers 3 판정과 같은 집합 · 봇도 사람으로 셈)
//     다섯 판 모두 같은 n(중간에 나가도 그대로)
const minority: MinigameDef = {
  key: 'minority',
  info: minigameInfo('minority'),
  buildRounds(seed, ctx) {
    const choices = minorityChoices(ctx.participants.length);
    return [0, 1, 2, 3, 4].map((i) => ({ itemKey: `minority-${i + 1}`, params: { choices }, playMs: MINORITY_PLAY_MS, seed: seed + i }));
  },
  countProvisional: true,
  parseInput(raw, spec) {
    const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
    const pick = num(obj?.pick);
    const n = Array.isArray(spec.params.choices) ? spec.params.choices.length : 5;
    if (pick === null || !Number.isInteger(pick) || pick < 1 || pick > n) return null;
    return { input: { pick }, value: null, error: null, elapsedMs: num(obj?.elapsedMs), extra: { pick }, provisional: true };
  },
  finalizeRound(spec, subs) {
    const picks = [...subs.entries()].map(([a, s]) => [a, Number(s.extra?.pick)] as const);
    const r = minorityResult(picks.map(([, p]) => p), Array.isArray(spec.params.choices) ? spec.params.choices.length : 5);
    const values = new Map(picks.map(([a, p]) => [a, { value: r.minority.includes(p) ? 1 : null, extra: { pick: p, win: r.minority.includes(p) } }]));
    return { values, reveal: { counts: r.counts, minority: r.minority } };
  },
};

// 다른 하나 찾기 — 격자는 서버 시드 · 누른 칸 + 기기 ms · 틀리면 +2초 벌점(임시 · 계속) · 맞으면 확정(값 = ms + 벌점)
const oddone: MinigameDef = {
  key: 'oddone',
  info: minigameInfo('oddone'),
  buildRounds(seed) {
    return oddoneRounds(seed).map((r, i) => ({
      itemKey: `oddone-${r.size}-${r.pair.base}-${r.pair.odd}`,
      // ★★ R136 B-4 — 정답 칸(oddIndex)은 params 에 넣지 않는다(준비 단계부터 가던 것 — gpt 점검 1b). 판 진행(play)에 들어선 뒤에만
      //   liveParams 로 붙는다(격자를 그리려면 어차피 화면이 알아야 한다) · 정답 공개 때 reveal · 판정은 secret
      params: { size: r.size, base: r.pair.base, odd: r.pair.odd, penaltyMs: ODDONE_PENALTY_MS },
      reveal: { oddIndex: r.oddIndex },
      secret: { oddIndex: r.oddIndex },
      playMs: ODDONE_PLAY_MS,
      seed: seed + i,
    }));
  },
  liveParams: {
    times: () => [],
    at: (spec) => ({ oddIndex: spec.secret?.oddIndex }),
  },
  // 판 그림 둘씩(같은 것 · 다른 것) — 자리(oddIndex)는 보내지 않는다
  preloadAll(rounds) {
    return [...new Set(rounds.flatMap((r) => [String(r.params.base), String(r.params.odd)]))].map((c) => `/emoji/${c}.svg`);
  },
  parseInput(raw, spec, ctx) {
    const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
    const index = num(obj?.index);
    const size = Number(spec.params.size);
    if (index === null || !Number.isInteger(index) || index < 0 || index >= size * size) return null;
    const elapsed = deviceElapsed(obj, spec, ctx, true);
    if (elapsed === null) return null;
    const wrong = Number(ctx.prev?.extra?.wrong ?? 0);
    if (index === Number(spec.secret?.oddIndex)) {
      const ms = Math.round(elapsed + wrong * ODDONE_PENALTY_MS);
      return { input: { index, elapsedMs: Math.round(elapsed), wrong }, value: ms, error: null, elapsedMs: elapsed, extra: { wrong, timeMs: ms }, provisional: false, feedback: { correct: true, timeMs: ms } };
    }
    return { input: { lastWrong: index, wrong: wrong + 1 }, value: null, error: null, elapsedMs: null, submitted: false, extra: { wrong: wrong + 1 }, provisional: true, feedback: { correct: false, index, wrong: wrong + 1 } };
  },
};

// 게이지 — 누른 순간(판 시작부터 기기 ms) 하나 · 서버가 위치를 다시 계산(클라이언트 위치 값은 보지 않는다)
const gauge: MinigameDef = {
  key: 'gauge',
  info: minigameInfo('gauge'),
  buildRounds(seed) {
    return gaugeRounds(seed).map((r, i) => ({
      itemKey: `gauge-${r.periodMs}${r.hidden ? '-hidden' : ''}`,
      params: { periodMs: r.periodMs, phase0: r.phase0, hidden: r.hidden, hidePct: GAUGE_HIDE_PCT },
      playMs: GAUGE_PLAY_MS,
      seed: seed + i,
    }));
  },
  parseInput(raw, spec, ctx) {
    const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
    const elapsed = deviceElapsed(obj, spec, ctx);
    if (elapsed === null) return null;
    const pos = gaugePos({ periodMs: Number(spec.params.periodMs), phase0: Number(spec.params.phase0) }, elapsed);
    const off = gaugeOffPct(pos);
    return { input: { elapsedMs: Math.round(elapsed * 10) / 10 }, value: off, error: (pos - 0.5) * 200, elapsedMs: elapsed, extra: { pos: Math.round(pos * 10000) / 10000 }, provisional: false };
  },
};


// ─────────────────────────────────────────────────────────────────────────────
// ★★★ R054 — 풍선 불기 · 연타 10초
// ─────────────────────────────────────────────────────────────────────────────

// ★★★ R138 M — 블랙잭(풍선 불기 자리 · shared minigame/blackjack.ts 규칙)
//   판 하나 · 52장 한 벌을 시드로 섞어 판을 만들 때 나눈다(딜러 두 장 · 참가자마다 두 장 · 참가 순서) — 나머지 덱 · 딜러 숨긴 카드 · 남의 손은
//   secret 에만(뒤집기 전까지 화면에 안 보낸다) · 공개 = 딜러 보이는 한 장 + 사람마다 상태(뽑는 중 · 멈춤 · 버스트 · 블랙잭).
//   입력 { act: 'hit' | 'stand', n: 지금 손 장수 } — 한 장 더는 같은 덱에서(먼저 온 순서) · 21 넘으면 버스트(확정) · 21 이면 저절로 멈춤 ·
//   시간 끝 = 지금 손으로 멈춤(엔진 마감 규칙 · 안 낸 사람도 finalizeRound 가 두 장으로 계산). 판 점수 = 블랙잭 · 이김 2 · 비김 1 · 짐 0.
type BjSecret = { deck: BjCard[]; ptr: number; dealer: BjCard[]; hands: Record<string, BjCard[]> };
const bjSecretOf = (spec: RoundSpec) => spec.secret as BjSecret;
const bjStatusOf = (spec: RoundSpec) => spec.params.status as Record<string, BjStatus>;
const blackjack: MinigameDef = {
  key: 'blackjack',
  info: minigameInfo('blackjack'),
  buildRounds(seed, ctx) {
    const deck = bjDeck(seed);
    let ptr = 0;
    const take = () => deck[ptr++]!;
    const dealer = [take(), take()];
    const hands: Record<string, BjCard[]> = {};
    const status: Record<string, BjStatus> = {};
    for (const a of ctx.participants) {
      hands[a] = [take(), take()];
      status[a] = bjIsBlackjack(hands[a]!) ? 'blackjack' : 'playing';
    }
    return [{ itemKey: 'blackjack-1', params: { dealerUp: dealer[0], status, rule: BJ_RULE_LINE }, secret: { deck, ptr, dealer, hands } satisfies BjSecret, playMs: BJ_PLAY_MS, resultMs: BJ_RESULT_MS, seed }];
  },
  privateFor(spec, accountId) {
    const hand = bjSecretOf(spec).hands[accountId];
    return hand ? { hand } : null;
  },
  skipWait(spec, accountId) {
    return bjStatusOf(spec)[accountId] === 'blackjack';
  },
  parseInput(raw, spec, ctx) {
    const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
    const who = ctx.accountId ?? '';
    const sec = bjSecretOf(spec);
    const hand = sec.hands[who];
    const status = bjStatusOf(spec);
    if (!hand || status[who] !== 'playing') return null;
    const act = obj?.act;
    // 지금 손 장수와 맞아야 받는다(같은 단추 두 번 · 늦게 온 것 — 한 장씩만)
    if ((act !== 'hit' && act !== 'stand') || num(obj?.n) !== hand.length) return null;
    if (act === 'hit') {
      if (ctx.serverElapsedMs > spec.playMs + 1500) return null;
      const c = sec.deck[sec.ptr];
      if (!c) return null;
      sec.ptr += 1;
      hand.push(c);
    }
    const t = bjTotals(hand);
    const bust = t.hard > 21;
    const final = act === 'stand' || bust || t.best === 21;
    if (final) status[who] = bust ? 'bust' : 'stand';
    return {
      input: { act, cards: [...hand] },
      value: null, // 판 끝(finalizeRound)에 딜러와 견줘 정한다
      error: null,
      elapsedMs: ctx.serverElapsedMs,
      extra: { total: t.best, bust },
      provisional: !final,
      feedback: { hand: [...hand], status: status[who] },
    };
  },
  finalizeRound(spec) {
    const sec = bjSecretOf(spec);
    const status = bjStatusOf(spec);
    // 딜러 — 숨긴 카드를 뒤집고 16 이하면 뽑고 17 이상이면 멈춤(모두 버스트여도 규칙대로 뒤집는다 — 화면이 보여 준다)
    const dealer = bjDealerPlay(sec.dealer, () => sec.deck[sec.ptr++]);
    const values = new Map<string, { value: number | null; extra?: Record<string, unknown> }>();
    const outcomes: Record<string, BjOutcome> = {};
    for (const [a, hand] of Object.entries(sec.hands)) {
      if (status[a] === 'playing') status[a] = 'stand'; // 시간 끝 = 지금 손으로 멈춤
      const o = bjOutcome(hand, dealer);
      outcomes[a] = o.outcome;
      values.set(a, { value: o.points, extra: { outcome: o.outcome, total: bjTotals(hand).best, cards: [...hand] } });
    }
    return { values, reveal: { dealer, dealerTotal: bjTotals(dealer).best, hands: sec.hands, outcomes } };
  },
};

/** ★★ R136 B-5 — 연타 한 번 보낼 때 늘 수 있는 여유(화면은 0.25초마다 보낸다 — 그 사이 5번 + 시계 잡음) */
export const TAP_STEP_SLACK = 3;

// 연타 — 지금 횟수(임시 0.25초마다) · 마감 때 마지막 · 초당 20 넘으면 거부(기기 시간 무관 — 서버에서 흐른 시간으로)
const tap: MinigameDef = {
  key: 'tap',
  info: minigameInfo('tap'),
  buildRounds(seed) {
    return [0, 1, 2].map((i) => ({ itemKey: `tap-${i + 1}`, params: { maxPerSec: TAP_MAX_PER_SEC }, playMs: TAP_PLAY_MS, seed: seed + i }));
  },
  countProvisional: true,
  parseInput(raw, _spec, ctx) {
    const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
    const c = num(obj?.count);
    if (c === null || !Number.isInteger(c) || c < 0) return null;
    const srv = Math.min(ctx.serverElapsedMs, TAP_PLAY_MS + 1500);
    const limit = Math.ceil((srv / 1000) * TAP_MAX_PER_SEC) + 2;
    if (c > limit) return null;
    // ★★ R136 B-5 — 서버가 받은 만큼만 센다: 앞 입력에서 늘어난 수는 "그 사이 서버에서 흐른 시간 × 초당 한도"까지만(+ 여유 3).
    //   예전에는 끝에 한 번에 큰 수를 보내도(앞에서 안 보내다가) 전체 한도 안이면 그대로 셌다. 줄어드는 값은 앞 값 그대로.
    const prevCount = Number(ctx.prev?.extra?.count ?? 0);
    const prevAt = Number(ctx.prev?.extra?.srvMs ?? 0);
    const room = Math.ceil(((srv - prevAt) / 1000) * TAP_MAX_PER_SEC) + TAP_STEP_SLACK;
    const counted = Math.max(prevCount, Math.min(c, prevCount + Math.max(0, room)));
    return { input: { count: counted, ...(counted !== c ? { sent: c } : {}) }, value: counted, error: null, elapsedMs: num(obj?.elapsedMs), extra: { count: counted, srvMs: srv }, provisional: obj?.final !== true };
  },
};

export const MINIGAME_DEFS: Record<MinigameKey, MinigameDef> = { ...MINIGAME_DEFS_PHYSICAL, ox, song, songyear, bingo, order, many, unique, choice, price, worldprice, photo, estimate, which, photoyear, minority, oddone, gauge, blackjack, tap };
