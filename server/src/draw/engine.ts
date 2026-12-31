// =============================================================================
// ★★★ 캐치마인드 진행 (R083 · D-330 ⑵ ⑷ · D-340) — 방 상태 DRAW · tick
//
// 라운드 = 그림 하나: 출제자(정해진 순서 · 접속자) → 출제자에게만 키워드 · 모두에게 주제 → 90초 그리기
//   · 선 = 점 배열([x, y, …] 0~1000) · 조각(draw.stroke)으로 오면 서버가 쌓고 그대로 전원에게(draw.stroke) · 지우기(draw.clear)
//   · 출제자는 처음 10초 안 "다른 제시어" 1회(draw.reroll — 선이 없을 때)
//   · 나머지는 채팅에 그대로 친다 → drawChatGate: 맞으면 그 글은 안 보이고 시스템 줄 "○○ 정답!" · 틀리면 보통 채팅
//     출제자 채팅: 키워드(변형 포함) · 글자 수 힌트 거부 · 맞힌 사람 채팅: 키워드 거부(스포)
//   · ★ R101: **먼저 맞힌 한 명이 나오면 바로 끝**(선착순 · 서버가 먼저 받은 한 명) · 120초 · 출제자 [포기](draw.giveUp) → 공개 5초 → 다음 라운드 / 판 끝
// 점수(★★★ R139 2-C): 맞힌 사람만 +1 · 그린 사람 점수 없음 → player.score(포인트 아님)
// ★★★ R139 2-C: 차례 = ★★★ R173 시작할 때 한 번 섞고 끝까지 그 순서(drawTurn · 중간에 온 사람은 맨 끝 · 이번 바퀴부터) ·
//   다른 제시어 = 그리는 동안 언제나(무료 1 → 3P · 4P …) · 바꾸면 그림 · 힌트 지움 · 시간 그대로 · 정답 알림에 다음 차례 ·
//   판 끝 = 그림왕 투표(20초 · 자기 그림 못 고름 · 건너뛰기 · 점수 없음) → 결과
// 기록: draw_rounds(0033) · 경험 minigame_item_experiences('draw', 항목 id) — fire-and-forget
// ★★ R087 (D-344 · 찬종 테스트 1): 출제자 힌트 버튼 셋(draw.hint — 글자 수 · 초성 · 주제 · 각 1회 · 패널티 없음) · 주제는 기본 숨김(버튼으로 공개)
//   · 힌트는 전원 화면 힌트 띠 + 시스템 줄 · draw_rounds 에는 칸이 없어 서버 로그에만(기록 칸은 0034 — R088)
//   ★ R095 (D-352 · #116): 초성 힌트 = 제시어 전체 초성(drawInitials — 퀴즈 초성 함수를 낱말마다 · 띄어쓰기 유지) · 시스템 줄 "출제자가 초성을 공개했어요"
// =============================================================================

import { randomInt } from 'node:crypto';
import {
  BOT_CALL,
  BOT_ID,
  BOT_NAME,
  DRAW,
  drawDiffPlan,
  drawKingPick,
  drawRerollCost,
  drawRerollMax,
  drawThumb,
  type DrawThumbOp,
  drawLengthHint,
  drawLengthPattern,
  drawPointsOk,
  drawSolverScore,
  drawInitials,
  isDrawColor,
  matchTopic,
  flexCanon,
  normalizeAnswer,
  type DrawColor,
  type DrawHintKind,
  wordHintTags,
  type HintTags,
  SHORT_HANDED_NOTE,
} from '@quiz/shared';
import { emitRoom, emitRoomPerPlayer } from '../rooms/emit.js';
import type { Player, Room } from '../rooms/types.js';
import { broadcastPlayers, finishGame } from '../game/question.js';
import { ambiguousHint, drawTopics, type TopicSet, type TopicStore } from '../db/topics.js';
import { insertDrawRound, recordDrawExperience, recordDrawKing } from '../db/draw.js';
import { freshSets, weightedPick } from '../liar/engine.js';
import { broadcastSystem } from '../rooms/systemChat.js';
import { logErr } from '../log.js';
import { config } from '../config.js';
import { openDrawBot, type DrawBot } from './bot.js';

/**
 * ★★ R089 (D-346) — 그림 = op 목록(순서 그대로 · 모든 화면이 공용 1000×1000 격자에 같은 순서로 그린다)
 *   stroke = 선(색 · 굵기 · 점 — 조각으로 이어 붙음 · 'erase' = 흰색 선) · fill = 페인트통(x · y · 색 — 각 화면이 격자에서 영역 채우기)
 *   ★ 이름은 옛 그대로 DrawStroke · 칸 strokes(스냅샷 · 늦게 온 사람) — 옛 선(kind 없음)은 stroke.
 */
export interface DrawStroke {
  id: string;
  kind?: 'stroke' | 'fill';
  color: DrawColor;
  width: number;
  pts: number[];
  /** fill 의 점(격자 좌표) */
  x?: number;
  y?: number;
}

export interface DrawRound {
  no: number;
  drawer: string;
  topic: string;
  nameKo: string;
  itemId: string;
  keyword: string;
  set: TopicSet;
  keys: string[];
  participants: string[];
  strokes: DrawStroke[];
  /** ★★★ R171 — 이번 차례에 받은 점 수(지운 것까지 — DRAW.MAX_POINTS_ROUND) */
  pointsIn: number;
  solved: { accountId: string; ms: number }[];
  phase: 'draw' | 'reveal';
  phaseStartedAt: number;
  phaseEndsAt: number;
  rerolled: boolean;
  /** ★ R123 — 이번 차례에 바꾼 횟수(0 = 아직 · 1 = 무료 씀 · 2 = 5P 씀 · 3 = 다 씀 — 값 drawRerollCost) */
  rerolls: number;
  /** ★★★ R139 2-C — 정답 알림(reveal)에 작게 보일 다음 차례(판의 마지막 그림이면 null) */
  nextDrawer: string | null;
  /** ★ R089 — 되돌린 op id(늦게 온 조각이 같은 id 로 다시 생기지 않게 · 다시 실행돼도 남김 — 조각은 더 안 받는다) */
  undone: Set<string>;
  /** ★ R090 (D-347) — 되돌리기 스택(op 하나 · 전체 지우기 = 그때 목록 통째) · 다시 실행 스택 — 서버에만(늦게 온 사람은 보이는 op 만) */
  hist: DrawHistEntry[];
  redo: DrawRedoEntry[];
  /** ★ R087 — 출제자가 연 힌트 */
  hints: DrawHints;
  scores: Record<string, number> | null;
  /** ★ R101 — 출제자가 [포기] 를 눌러 끝났나 */
  gaveUp: boolean;
  /** ★★★ R179 — 판에서 몇 번째 차례(접은 차례도 셈) · 도담이 알아챈 때 · 도담이 맞혀 끝낸 때(ms — 사람의 solved · 점수와 따로) · 자취를 남겼나 */
  turn: number;
  botNoticed?: number;
  botSolvedMs?: number;
  /** ★ R180 — 도담 차례에 첫 획까지 */
  botFirstMs?: number;
  botSaved?: boolean;
}

/** ★ R090 — 되돌리기 칸: op(보이는 목록 끝의 id) · clear(지우기 전 목록) */
export type DrawHistEntry = { t: 'op'; id: string } | { t: 'clear'; ops: DrawStroke[] };
/** ★ R090 — 다시 실행 칸: op(되돌린 op 통째) · clear(다시 지우기) */
export type DrawRedoEntry = { t: 'op'; op: DrawStroke } | { t: 'clear' };

/** 보관 op 합(지우기 보관분 + 다시 실행 대기 op) — 넘으면 가장 오래된 되돌리기 칸부터 버린다 */
function trimHistory(r: Pick<DrawRound, 'hist' | 'redo'>): void {
  const kept = () => r.hist.reduce((n, e) => n + (e.t === 'clear' ? e.ops.length : 0), 0) + r.redo.filter((e) => e.t === 'op').length;
  while (r.hist.length && kept() > DRAW.HISTORY_MAX_OPS) r.hist.shift();
}
/** 새 op(선 · 채우기 · 지우기)가 들어오면 다시 실행 스택을 비운다 */
function pushHistory(room: Room, r: DrawRound, e: DrawHistEntry): void {
  r.hist.push(e);
  r.redo = [];
  trimHistory(r);
  emitHist(room, r);
}
function emitHist(room: Room, r: DrawRound): void {
  emitRoom(room, 'draw.hist', { round: r.no, undo: r.hist.length, redo: r.redo.length });
}

/** ★ R087 — 공개된 힌트(없으면 칸 없음) */
export interface DrawHints {
  length?: string;
  initial?: string;
  /** ★★★ R138 L — 초성 속 "_" 가 가린 영문 · 숫자 수(꼬리표) */
  initialTags?: HintTags | null;
  topic?: string;
}

/** ★★★ R139 2-C — 판이 끝날 때까지 쥐고 있는 그림(그림왕 투표 · 결과) — 차례가 끝날 때 작은 그림(drawThumb)으로 줄여 그것만 쥔다(원본 선은 버림 · 메모리) */
export interface DrawGalleryItem {
  no: number;
  drawer: string;
  keyword: string;
  solvedMs: number | null;
  ops: DrawThumbOp[];
}
export interface DrawKing {
  startedAt: number;
  endsAt: number;
  /** 투표할 사람(투표 시작 때 접속한 참가자) */
  voters: string[];
  /** 고른 그림 번호 · null = 건너뛰기 */
  votes: Map<string, number | null>;
  thumbs: { no: number; drawer: string; keyword: string; ops: DrawThumbOp[] }[];
  done: boolean;
}
export interface DrawKingResult {
  accountId: string;
  nickname: string;
  round: number;
  keyword: string;
  votes: number;
  ops: DrawThumbOp[];
}

export interface DrawRun {
  roundsTotal: number;
  /** ★★★ R173 — 그리는 순서(시작할 때 한 번 섞음 · 끝까지 그대로 · 나가면 빠지고 새로 오면 맨 끝) · join = 들어온 번호(다르면 나갔다 다시 온 것) */
  order: { id: string; join: number }[];
  /** 이번 바퀴에 이미 그린 계정 — 나갔다 다시 들어와도 남는다(한 바퀴에 두 번 그리지 않게) */
  lapDone: Set<string>;
  /** 이번 바퀴에 차례가 왔을 때 끊겨 있어 건너뛴 계정(다음 바퀴에 제자리) */
  lapMissed: Set<string>;
  /** 검사용(draw.testNextDrawer) — 다음 차례를 이 사람으로 한 번만 */
  testNext?: string | null;
  gallery: DrawGalleryItem[];
  king: DrawKing | null;
  kingResult: DrawKingResult | null;
  /** ★ R088 — 라운드별 난이도 계획(1 · 2 · 3) */
  diffPlan: number[];
  store: TopicStore;
  experienced: Map<string, Set<string>>;
  lastTopic: string | null;
  usedItems: Set<string>;
  cur: DrawRound | null;
  done: number;
  /** ★★★ R179 — 지금까지의 차례 수 · 도담이 접은 수 · 도담의 손발(없는 판 null) */
  turns: number;
  folds: number;
  bot: DrawBot | null;
}

/** ★ R179 — 차례를 도는 자리: 사람 + 움직일 수 있는 도담(없으면 사람만 — 전과 같다) */
function seats(room: Room, bot: DrawBot | null | undefined): DrawMember[] {
  const list: DrawMember[] = [...room.players.values()];
  if (bot?.alive && room.bot) list.push({ accountId: BOT_ID, joinOrder: room.bot.joinOrder, connected: true });
  return list;
}
/** 사람이 이만큼은 있어야 판이 간다 */
const needPeople = (run: DrawRun): number => (run.bot?.alive ? 1 : DRAW.MIN_PLAYERS);

/** ★ 검사(봇 draw)는 짧게 — 값만 다르고 경로는 같다 */
const ROUND_MS = Number(process.env.DRAW_ROUND_MS ?? DRAW.ROUND_MS);
/** ★★ R134 — 화면 검사가 정답 공개를 크기 13 으로 잴 틈(검사용 · 실 서버에 두지 않는다) */
const REVEAL_MS = Number(process.env.DRAW_REVEAL_MS ?? DRAW.REVEAL_MS);
/** ★★★ R139 2-C — 그림왕 투표 시간(검사는 짧게 · 실 서버에 두지 않는다) */
const KING_MS = Number(process.env.DRAW_KING_MS ?? DRAW.KING_MS);

function shuffle<T>(arr: T[], rnd: (n: number) => number = randomInt): T[] {
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = rnd(i + 1);
    [arr[i], arr[j]] = [arr[j]!, arr[i]!];
  }
  return arr;
}

/** ★ 세트(바로 앞 세트 피함) → draw 항목(이 판에서 안 쓴 것 · 본 사람 적은 것) */
export function pickDrawWord(
  store: TopicStore,
  participants: readonly string[],
  experienced: ReadonlyMap<string, ReadonlySet<string>>,
  lastTopic: string | null,
  usedItems: ReadonlySet<string>,
  wantDiff: number | null = null,
): { set: TopicSet; item: TopicSet['items'][number] } | null {
  // ★ R088 (D-345) — 난이도 섞기: 원하는 diff(없으면 2 로 봄)의 항목이 있는 세트만 · 세트 = 남은 항목 수 가중 · 바로 앞 세트 피함
  const diffOf = (x: TopicSet['items'][number]) => x.diff ?? 2;
  const free = (x: TopicSet['items'][number]) => x.draw && !usedItems.has(x.id);
  const fit = (x: TopicSet['items'][number]) => free(x) && (wantDiff === null || diffOf(x) === wantDiff);
  let ok = fit;
  let sets = drawTopics(store).filter((s) => s.items.some(ok));
  if (!sets.length && wantDiff !== null) {
    ok = free;
    sets = drawTopics(store).filter((s) => s.items.some(ok));
  }
  if (!sets.length) return null;
  const seen = (id: string) => participants.filter((a) => experienced.get(a)?.has(`draw|${id}`)).length;
  // ★★★ R176 — 모두 안 본 제시어가 남은 세트만(freshSets) · 난이도 섞기가 먼저
  const set = weightedPick(freshSets(sets, ok, seen, lastTopic), (s) => s.items.filter(ok).length);
  const items = shuffle(set.items.filter(ok)).sort((a, b) => seen(a.id) - seen(b.id));
  return { set, item: items[0]! };
}

/** 차례를 정할 때 보는 방 사람 — 끊겨서 돌아오기를 기다리는 사람도 든다(connected false) */
export type DrawMember = Pick<Player, 'accountId' | 'joinOrder' | 'connected'>;
export type DrawTurnState = Pick<DrawRun, 'order' | 'lapDone' | 'lapMissed' | 'testNext'>;

/** ★★★ R173 — 판을 시작할 때 한 번: 방 사람을 고르게 섞는다(검사 서버의 DRAW_TURN_ORDER=join 이면 입장순) */
export function drawFirstOrder(members: Iterable<DrawMember>, rnd: (n: number) => number = randomInt): DrawRun['order'] {
  const order = [...members].sort((a, b) => a.joinOrder - b.joinOrder).map((p) => ({ id: p.accountId, join: p.joinOrder }));
  return config.tuning.drawJoinOrder ? order : shuffle(order, rnd);
}

/**
 * ★★★ R173(찬종 12-23 "첫번째 턴 순서대로 유지해서 모두가 동일한 간격을 갖도록") — 다음 차례: 정해진 순서에서 이번 바퀴에 아직 안 그린 첫 사람 · 없으면 같은 순서로 새 바퀴.
 *   나간 사람은 순서에서 빠진다 · 새로 온 사람(나갔다 다시 온 사람도)은 들어온 차례대로 맨 끝 → 이번 바퀴 끝에 그린다. 이번 바퀴에 이미 그린 계정은 다음 바퀴부터.
 *   끊겨 있는 사람은 건너뛰되 자리는 남는다(돌아오면 다음 바퀴에 제자리).
 *   take = false 면 보기만(정답 알림의 "다음 차례") — 바퀴가 바뀔 차례면 그때 바뀌므로, 알림이 뜬 사이에 온 사람은 새 바퀴의 맨 끝이고 알린 사람은 그대로다.
 */
export function drawTurn(run: DrawTurnState, members: Iterable<DrawMember>, take: boolean): string | null {
  const here = new Map([...members].map((p) => [p.accountId, p]));
  const stays = (o: DrawRun['order'][number]) => here.get(o.id)?.joinOrder === o.join;
  for (const o of run.order) if (!stays(o)) run.lapMissed.delete(o.id);
  run.order = run.order.filter(stays);
  const known = new Set(run.order.map((o) => o.id));
  for (const p of [...here.values()].filter((x) => !known.has(x.accountId)).sort((a, b) => a.joinOrder - b.joinOrder)) run.order.push({ id: p.accountId, join: p.joinOrder });

  const pick = (who: string): string => {
    if (take) {
      run.lapDone.add(who);
      run.testNext = null;
    }
    return who;
  };
  if (run.testNext && here.get(run.testNext)?.connected) return pick(run.testNext);
  if (!run.order.some((o) => here.get(o.id)!.connected)) return null;
  for (;;) {
    for (const o of run.order) {
      if (run.lapDone.has(o.id) || run.lapMissed.has(o.id)) continue;
      if (here.get(o.id)!.connected) return pick(o.id);
      run.lapMissed.add(o.id);
    }
    run.lapDone.clear();
    run.lapMissed.clear();
  }
}

// ★ R090 — 원꼴 · 지운 꼴(flexCanon — 기호 전부) 둘 다
const keysOf = (item: TopicSet['items'][number]) => [...new Set([item.name, item.label, ...item.variants].flatMap((x) => [normalizeAnswer(x), flexCanon(String(x ?? ''))]).filter((x) => x.length >= 2))];

export function drawMentions(text: string, r: Pick<DrawRound, 'set' | 'itemId' | 'keys'>): boolean {
  if (matchTopic(r.set.matcher, text) === r.itemId) return true;
  const n = normalizeAnswer(text);
  const f = flexCanon(text);
  return r.keys.some((k) => n.includes(k) || f.includes(k));
}

// ─────────────────────────────────────────────────────────────────────────────
// 보기
// ─────────────────────────────────────────────────────────────────────────────
export interface DrawView {
  round: number;
  rounds: number;
  /** ★★★ R139 2-C — king = 판 끝 그림왕 투표 */
  phase: 'draw' | 'reveal' | 'king';
  phaseStartedAt: number;
  phaseEndsAt: number;
  /** ★ R087 — 주제는 기본 숨김: 출제자 · [주제] 힌트 뒤 · 공개 뒤에만(그 밖은 null) */
  topic: string | null;
  nameKo: string | null;
  /** 출제자 · 공개 뒤에만 */
  keyword: string | null;
  /** ★ R087 — 공개된 힌트 · 출제자가 아직 쓸 수 있는 힌트 */
  hints: DrawHints;
  /** ★ R088 — 공개 때 난이도 1~3(없으면 null) */
  diff: number | null;
  hintsLeft: DrawHintKind[];
  drawer: string;
  amDrawer: boolean;
  spectating: boolean;
  participants: string[];
  solved: { accountId: string; ms: number }[];
  mySolved: boolean;
  canReroll: boolean;
  /** ★ R123 — 지금 바꾸면 드는 포인트(0 = 무료) */
  rerollCost: number;
  /** ★★★ R170 — 이번 차례에 남은 횟수 · 최대 횟수(회원 3 · 손님 1) — 그리는 사람이 아니면 0 · 0 */
  rerollLeft: number;
  rerollMax: number;
  strokes: DrawStroke[];
  hist: { undo: number; redo: number };
  scores: Record<string, number> | null;
  /** ★ R101 — 공개 때: 출제자가 포기했나 */
  gaveUp: boolean;
  /** ★★★ R139 2-C — 정답 알림 때 다음 차례(마지막 그림이면 null) */
  nextDrawer: string | null;
  /** ★★★ R139 2-D — 이번 차례에 제시어를 바꾼 횟수(맞히는 사람 화면의 "○○ 제시어 바꿈" 알림) */
  rerolls: number;
  /** ★★★ R139 2-C — 그림왕 투표(phase king 일 때만) — 작은 그림 · 내 표 · 낸 사람 수 */
  king: { startedAt: number; endsAt: number; drawings: { no: number; drawer: string; keyword: string; ops: DrawThumbOp[] }[]; voters: string[]; voted: number; myVote: number | null | undefined; canVote: boolean } | null;
  /** ★★★ R179 — 도담이 있는 판만: 알아챘나 · 도담이 맞혀 끝났나 · 접은 차례 수(문제 번호가 그대로라 화면이 새 차례임을 안다) */
  botNoticed?: boolean;
  botSolved?: boolean;
  folds?: number;
  /** ★ R180 — 도담이 아직 첫 획을 안 그었다(시계는 첫 획부터 — 화면은 처음 초에 멈춰 둔다) */
  botHold?: boolean;
}

const isGuestIn = (room: Room, accountId: string): boolean => room.players.get(accountId)?.isGuest === true;

export function drawView(room: Room, viewer: string): DrawView | null {
  const run = room.game?.draw;
  const r = run?.cur;
  if (!run || !r || room.state !== 'DRAW') return null;
  const amDrawer = r.drawer === viewer;
  const now = Date.now();
  const k = run.king;
  return {
    round: r.no,
    rounds: run.roundsTotal,
    phase: k ? 'king' : r.phase,
    phaseStartedAt: r.phaseStartedAt,
    phaseEndsAt: r.phaseEndsAt,
    topic: amDrawer || r.phase === 'reveal' || r.hints.topic ? r.topic : null,
    nameKo: amDrawer || r.phase === 'reveal' || r.hints.topic ? r.nameKo : null,
    keyword: amDrawer || r.phase === 'reveal' ? r.keyword : null,
    hints: r.hints,
    // ★ R088 — 공개 때 난이도(작게)
    diff: r.phase === 'reveal' ? (r.set.items.find((x) => x.id === r.itemId)?.diff ?? null) : null,
    hintsLeft: amDrawer && r.phase === 'draw' ? (['length', 'initial', 'topic'] as const).filter((k) => !r.hints[k] && !(k === 'length' && r.hints.initial)) : [],
    drawer: r.drawer,
    amDrawer,
    spectating: !r.participants.includes(viewer),
    participants: r.participants,
    solved: r.solved,
    mySolved: r.solved.some((s) => s.accountId === viewer),
    canReroll: amDrawer && rerollCostNow(room, viewer, now) !== null,
    rerollCost: rerollCostNow(room, viewer, now) ?? 0,
    rerollLeft: amDrawer ? Math.max(0, drawRerollMax(isGuestIn(room, viewer)) - r.rerolls) : 0,
    rerollMax: amDrawer ? drawRerollMax(isGuestIn(room, viewer)) : 0,
    // ★ R090 — 되돌리기 · 다시 실행 할 것 수(출제자 버튼 흐리게)
    hist: { undo: r.hist.length, redo: r.redo.length },
    strokes: r.strokes,
    scores: r.phase === 'reveal' ? r.scores : null,
    gaveUp: r.phase === 'reveal' && r.gaveUp,
    nextDrawer: r.phase === 'reveal' && !k ? r.nextDrawer : null,
    rerolls: r.rerolls,
    king: k
      ? {
          startedAt: k.startedAt,
          endsAt: k.endsAt,
          drawings: k.thumbs,
          voters: k.voters,
          voted: k.votes.size - (k.votes.has(BOT_ID) ? 1 : 0),
          myVote: k.votes.has(viewer) ? k.votes.get(viewer)! : undefined,
          canVote: !k.done && k.voters.includes(viewer),
        }
      : null,
    ...(run.bot ? { botNoticed: r.botNoticed !== undefined, botSolved: r.botSolvedMs !== undefined, folds: run.folds, botHold: r.phase === 'draw' && r.drawer === BOT_ID && r.botFirstMs === undefined } : {}),
  };
}

function broadcast(room: Room): void {
  emitRoomPerPlayer(room, 'draw.state', { state: room.state } as Record<string, unknown>, (p: Player) => ({ draw: drawView(room, p.accountId) }));
}

// ─────────────────────────────────────────────────────────────────────────────
// 시작 · 라운드
// ─────────────────────────────────────────────────────────────────────────────
export function startDrawGame(room: Room, store: TopicStore, experienced: Map<string, Set<string>>): boolean {
  const game = room.game;
  if (!game) return false;
  const bot = openDrawBot(room);
  game.draw = { turns: 0, folds: 0, bot, roundsTotal: room.settings.minigameRounds, order: drawFirstOrder(seats(room, bot)), lapDone: new Set(), lapMissed: new Set(), gallery: [], king: null, kingResult: null, diffPlan: drawDiffPlan(room.settings.minigameRounds), store, experienced, lastTopic: null, usedItems: new Set(), cur: null, done: 0 };
  room.state = 'DRAW';
  return startRound(room, Date.now());
}

function setWord(r: DrawRound, word: { set: TopicSet; item: TopicSet['items'][number] }): void {
  r.topic = word.set.topic;
  r.nameKo = word.set.nameKo;
  r.itemId = word.item.id;
  r.keyword = word.item.label;
  r.set = word.set;
  r.keys = keysOf(word.item);
}

function startRound(room: Room, now: number): boolean {
  const run = room.game?.draw;
  if (!run) return false;
  const participants = connectedParticipants(room);
  if (participants.length < needPeople(run)) {
    finishGame(room, run.done > 0 ? 'completed' : 'no_questions', run.bot ? SHORT_HANDED_NOTE : `접속한 사람이 ${DRAW.MIN_PLAYERS}명보다 적어 캐치마인드를 끝냈습니다.`);
    return false;
  }
  const word = pickDrawWord(run.store, participants, run.experienced, run.lastTopic, run.usedItems, run.diffPlan[run.done] ?? null);
  if (!word) {
    finishGame(room, run.done > 0 ? 'completed' : 'no_questions', '제시어가 모자라 캐치마인드를 끝냈습니다.');
    return false;
  }
  const drawer = drawTurn(run, seats(room, run.bot), true)!;
  run.turns += 1;
  run.lastTopic = word.set.topic;
  run.usedItems.add(word.item.id);
  const r: DrawRound = {
    no: run.done + 1,
    drawer,
    topic: '',
    nameKo: '',
    itemId: '',
    keyword: '',
    set: word.set,
    keys: [],
    participants,
    strokes: [],
    pointsIn: 0,
    solved: [],
    phase: 'draw',
    phaseStartedAt: now,
    phaseEndsAt: now + ROUND_MS,
    rerolled: false,
    rerolls: 0,
    nextDrawer: null,
    undone: new Set(),
    hist: [],
    redo: [],
    hints: {},
    scores: null,
    gaveUp: false,
    turn: run.turns,
  };
  setWord(r, word);
  run.cur = r;
  console.log(`[draw] ${room.id} 라운드 ${r.no}/${run.roundsTotal} — 출제 ${room.players.get(drawer)?.nickname ?? drawer} · ${word.set.nameKo}`);
  broadcast(room);
  // ★ R179 — 도담 차례면 바꿀 수 있는 제시어 하나를 같이 준다(사람의 무료 바꾸기 한 번과 같다 · 안 쓰면 다시 나올 수 있다)
  if (run.bot?.alive) run.bot.begin(r, drawer === BOT_ID ? pickDrawWord(run.store, participants, run.experienced, r.topic, run.usedItems, run.diffPlan[run.done] ?? null) : null);
  return true;
}

/** ★ R179 — 도담이 두 번째 제시어를 골랐다(첫 모양 전에만 부른다) */
export function botPickWord(room: Room, r: DrawRound, word: { set: TopicSet; item: TopicSet['items'][number] } | null): void {
  const run = room.game?.draw;
  if (!run || !word || run.cur !== r || r.phase !== 'draw' || r.strokes.length > 0) return;
  run.usedItems.add(word.item.id);
  run.lastTopic = word.set.topic;
  setWord(r, word);
  r.rerolled = true;
}

/** ★ R179 — 도담이 첫 획을 못 냈다: 그 차례를 접고 다음 사람으로 — 문제 수 · 기록 · 그림 목록에 세지 않는다 */
export function botFold(room: Room, r: DrawRound): void {
  const run = room.game?.draw;
  if (!run || run.cur !== r || r.phase !== 'draw' || room.state !== 'DRAW') return;
  r.phase = 'reveal';
  run.folds += 1;
  console.log(`[draw] ${room.id} 라운드 ${r.no} 접음 — 도담이 못 그림`);
  if (run.bot?.alive || room.players.size >= DRAW.MIN_PLAYERS) broadcastSystem(room, `${BOT_NAME}이 그림을 못 떠올려 다음 차례로 넘어가요`);
  startRound(room, Date.now());
}

/** ★ R180 — 도담의 첫 획: 걸린 시간을 적고 · 사람이 맞힐 120초는 이제부터 센다(진짜 AI 의 첫 획이 가운데값 5초를 넘어서 — ai-out/R180.txt) */
export function botFirstStroke(room: Room, r: DrawRound): void {
  const now = Date.now();
  if (room.game?.draw?.cur !== r || r.phase !== 'draw') return;
  r.botFirstMs = now - r.phaseStartedAt;
  r.phaseEndsAt = now + ROUND_MS;
  broadcast(room);
}

/** ★ R179 — 도담 말고 맞힐 수 있는 사람이 지금 하나도 없나 */
export function botCanAloneSolve(room: Room, r: DrawRound): boolean {
  return !r.participants.some((a) => a !== r.drawer && room.players.get(a)?.connected);
}

/**
 * ★★★ R179 (찬종 12-31) — 도담이 맞는 답을 떠올렸다. 답은 어디에도 싣지 않는다.
 *   맞힐 사람이 있으면 알아챔 한 줄뿐(그림 하나에 한 번 · solved · 점수 · 첫 정답 시간에 안 들어감) · 아무도 없으면 도담 정답으로 끝.
 */
export function botNotice(room: Room, r: DrawRound): void {
  const run = room.game?.draw;
  if (!run || run.cur !== r || r.phase !== 'draw' || room.state !== 'DRAW' || r.drawer === BOT_ID) return;
  const now = Date.now();
  const alone = botCanAloneSolve(room, r);
  if (r.botNoticed !== undefined && !alone) return;
  r.botNoticed ??= now - r.phaseStartedAt;
  if (!alone) {
    broadcastSystem(room, `${BOT_NAME}이 정답을 알아챘다!`);
    broadcast(room);
    return;
  }
  r.botSolvedMs = now - r.phaseStartedAt;
  if (run.bot) run.bot.solved += 1;
  broadcastSystem(room, `${BOT_CALL} 님 정답!`);
  endRound(room, r, now);
}

/**
 * ★★★ R174 (찬종 12-23 "도중 참가한 사람은 얼마든지 중도참여가 가능해야해") — 그리는 중에 들어온 사람(다시 붙은 사람도)은 지금 그림부터 맞힌다.
 *   입장 스냅샷을 만들기 **전에** 부른다. 정답 알림 · 그림왕 투표 중이면 아무것도 안 한다(답을 이미 봤다 → 다음 그림부터 저절로).
 */
export function drawJoin(room: Room, accountId: string): boolean {
  const r = room.game?.draw?.cur;
  if (!r || room.state !== 'DRAW' || r.phase !== 'draw' || !room.players.has(accountId) || r.participants.includes(accountId)) return false;
  r.participants.push(accountId);
  return true;
}

// ─────────────────────────────────────────────────────────────────────────────
// 입력
// ─────────────────────────────────────────────────────────────────────────────
export type DrawResult = 'ok' | 'not_now' | 'bad';

/**
 * ★ 선 조각 — 같은 id 면 이어 붙이고 새 id 면 새 선 · 서버가 그대로 전원에게
 * ★★★ R171 — round = 그 선을 그은 차례 · t0 = 그 선을 긋기 시작한 때(서버 시각 · 없어도 됨 — 옛 화면 · 봇) · rr = 그때까지 제시어를 바꾼 횟수(다르면 옛 제시어의 선 — 새 그림에 섞지 않는다).
 *   차례가 막 끝난 그림(정답 알림 · DRAW.TAIL_MS 안)에는 **끝나기 전에 긋기 시작한 선**의 조각만 받는다: 이미 있는 마지막 선에 잇거나, 첫 조각이 아직 안 왔던 선.
 *   받으면 그림왕 투표에 쓸 작은 그림도 다시 만든다. 그 밖(다른 차례 · 늦음 · 끝난 뒤 시작 · 되돌린 선)은 거절.
 */
export function drawStroke(room: Room, accountId: string, p: { id: string; color: unknown; width: unknown; pts: unknown; round?: number | null; t0?: number | null; rr?: number | null }): DrawResult {
  const run = room.game?.draw;
  const r = run?.cur;
  if (!run || !r || room.state !== 'DRAW') return 'not_now';
  const tail = r.phase !== 'draw';
  if (typeof p.round === 'number' && p.round !== r.no) return 'not_now';
  if (tail && (run.king || typeof p.round !== 'number' || typeof p.t0 !== 'number' || p.t0 > r.phaseStartedAt + DRAW.TAIL_SLACK_MS || Date.now() - r.phaseStartedAt > DRAW.TAIL_MS)) return 'not_now';
  if (accountId !== r.drawer) return 'bad';
  if (!drawPointsOk(p.pts) || !isDrawColor(p.color) || typeof p.width !== 'number' || p.width < 1 || p.width > 60) return 'bad';
  if (r.undone.has(p.id) || (typeof p.rr === 'number' && p.rr !== r.rerolls)) return 'bad';
  let s = r.strokes.find((x) => x.id === p.id);
  if (s && s.kind === 'fill') return 'bad';
  if (s && tail && s !== r.strokes[r.strokes.length - 1]) return 'bad';
  if (r.pointsIn + p.pts.length / 2 > DRAW.MAX_POINTS_ROUND) return 'bad';
  if (!s) {
    if (r.strokes.length >= DRAW.MAX_STROKES) return 'bad';
    s = { id: p.id, color: p.color, width: Math.round(p.width), pts: [] };
    r.strokes.push(s);
    if (!tail) pushHistory(room, r, { t: 'op', id: s.id });
  }
  r.pointsIn += p.pts.length / 2;
  s.pts.push(...p.pts);
  if (tail) {
    const g = run.gallery.find((x) => x.no === r.no);
    if (g) g.ops = drawThumb(r.strokes, DRAW.KING_GRID);
  }
  emitRoom(room, 'draw.stroke', { round: r.no, id: s.id, color: s.color, width: s.width, pts: p.pts });
  return 'ok';
}

/** ★ R089 (D-346) — 페인트통: op 하나(x · y · 색) → 전원에게(각 화면이 격자에서 채운다) */
export function drawFill(room: Room, accountId: string, p: { id: string; x: unknown; y: unknown; color: unknown }): DrawResult {
  const r = room.game?.draw?.cur;
  if (!r || room.state !== 'DRAW' || r.phase !== 'draw') return 'not_now';
  if (accountId !== r.drawer) return 'bad';
  const okXY = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < DRAW.SIZE;
  if (!okXY(p.x) || !okXY(p.y) || !isDrawColor(p.color) || r.undone.has(p.id) || r.strokes.some((x) => x.id === p.id)) return 'bad';
  if (r.strokes.length >= DRAW.MAX_STROKES) return 'bad';
  r.strokes.push({ id: p.id, kind: 'fill', color: p.color, width: 0, pts: [], x: p.x, y: p.y });
  emitRoom(room, 'draw.fill', { round: r.no, id: p.id, x: p.x, y: p.y, color: p.color });
  pushHistory(room, r, { t: 'op', id: p.id });
  return 'ok';
}

/**
 * ★ R089 (D-346 · 찬종 "한붓그리기 단위로 · 여러 번") → ★ R090 (D-347 · 찬종 "모든 작업에 대해 redo") — 되돌리기: 마지막 작업 하나
 *   op(선 · 채우기) = 목록 끝에서 뺌(draw.undo) · 전체 지우기 = 지우기 전 목록을 되살림(draw.ops — 목록 통째)
 */
export function drawUndo(room: Room, accountId: string): DrawResult {
  const r = room.game?.draw?.cur;
  if (!r || room.state !== 'DRAW' || r.phase !== 'draw') return 'not_now';
  if (accountId !== r.drawer) return 'bad';
  const e = r.hist.pop();
  if (!e) return 'bad';
  if (e.t === 'op') {
    const op = r.strokes[r.strokes.length - 1];
    if (!op || op.id !== e.id) {
      // 방어 — 목록과 스택이 어긋나면 스택을 버린다(되돌리기 못 함)
      r.hist = [];
      r.redo = [];
      emitHist(room, r);
      return 'bad';
    }
    r.strokes.pop();
    r.undone.add(op.id);
    r.redo.push({ t: 'op', op });
    emitRoom(room, 'draw.undo', { round: r.no, id: op.id });
  } else {
    r.strokes = e.ops;
    r.redo.push({ t: 'clear' });
    emitRoom(room, 'draw.ops', { round: r.no, ops: r.strokes });
  }
  trimHistory(r);
  emitHist(room, r);
  return 'ok';
}

/** ★ R090 — 다시 실행: 되돌린 작업 하나를 다시(op = 목록 끝에 다시 · 지우기 = 다시 지움) · 새 작업이 오면 비워진다 */
export function drawRedo(room: Room, accountId: string): DrawResult {
  const r = room.game?.draw?.cur;
  if (!r || room.state !== 'DRAW' || r.phase !== 'draw') return 'not_now';
  if (accountId !== r.drawer) return 'bad';
  const e = r.redo[r.redo.length - 1];
  if (!e) return 'bad';
  if (e.t === 'op') {
    if (r.strokes.length >= DRAW.MAX_STROKES) return 'bad';
    r.redo.pop();
    r.strokes.push(e.op);
    r.hist.push({ t: 'op', id: e.op.id });
    emitRoom(room, 'draw.redo', { round: r.no, op: e.op });
  } else {
    r.redo.pop();
    r.hist.push({ t: 'clear', ops: r.strokes });
    r.strokes = [];
    emitRoom(room, 'draw.clear', { round: r.no });
  }
  trimHistory(r);
  emitHist(room, r);
  return 'ok';
}

/** ★ R090 — 전체 지우기도 작업 하나(되돌리면 되살아남) · 빈 그림이면 아무것도 안 함 */
export function drawClear(room: Room, accountId: string): DrawResult {
  const r = room.game?.draw?.cur;
  if (!r || room.state !== 'DRAW' || r.phase !== 'draw') return 'not_now';
  if (accountId !== r.drawer) return 'bad';
  if (r.strokes.length === 0) return 'ok';
  const prev = r.strokes;
  r.strokes = [];
  emitRoom(room, 'draw.clear', { round: r.no });
  pushHistory(room, r, { t: 'clear', ops: prev });
  return 'ok';
}

/**
 * ★★★ R139 2-C — 지금 "다른 제시어"를 누르면 드는 포인트(0 = 무료 · null = 못 바꿈).
 *   출제자 · 그리는 중이면 언제나(그림이 있어도) · ★★★ R170 한 차례에 최대 3번(무료 · 5P · 10P) · 손님은 무료 한 번 · 값 = drawRerollCost(이번 차례에 바꾼 횟수).
 *   포인트가 모자라면 socket 이 spendPoints 에서 거부한다.
 */
export function rerollCostNow(room: Room, accountId: string, _now = Date.now()): number | null {
  const r = room.game?.draw?.cur;
  if (!r || room.state !== 'DRAW' || room.game?.draw?.king || r.phase !== 'draw' || accountId !== r.drawer) return null;
  return drawRerollCost(r.rerolls, isGuestIn(room, accountId));
}

/** ★★★ R170 — 지금 그리는 사람인데 횟수를 다 썼나(누르면 알리는 글을 고를 때) */
export function rerollUsedUp(room: Room, accountId: string): boolean {
  const r = room.game?.draw?.cur;
  return !!r && room.state === 'DRAW' && !room.game?.draw?.king && r.phase === 'draw' && accountId === r.drawer && drawRerollCost(r.rerolls, isGuestIn(room, accountId)) === null;
}

/** 바꿀 차례 표시(값을 낸 뒤 같은 차례 · 같은 횟수인지 확인할 때) */
export function rerollTicket(room: Room): string | null {
  const r = room.game?.draw?.cur;
  return r ? `${room.game?.gameId}:${r.no}:${r.rerolls}` : null;
}

export function drawReroll(room: Room, accountId: string): DrawResult {
  const run = room.game?.draw;
  const r = run?.cur;
  if (!run || !r || room.state !== 'DRAW' || r.phase !== 'draw') return 'not_now';
  if (rerollCostNow(room, accountId) === null) return 'bad';
  const word = pickDrawWord(run.store, r.participants, run.experienced, r.topic, run.usedItems, run.diffPlan[run.done] ?? null);
  if (!word) return 'bad';
  run.usedItems.add(word.item.id);
  run.lastTopic = word.set.topic;
  setWord(r, word);
  r.rerolled = true;
  r.rerolls += 1;
  r.hints = {};
  // ★★★ R139 2-C — 그림을 지운다(되돌리기로 살릴 수 없게 — 옛 선 id 는 undone 에 넣어 늦게 온 조각도 버림) · 남은 시간은 그대로(phaseEndsAt 안 건드림)
  for (const op of r.strokes) r.undone.add(op.id);
  r.strokes = [];
  // ★★★ R171 — fresh = 새 그림: 그리는 사람 화면은 누르고 있던 선을 거기서 놓는다
  emitRoom(room, 'draw.clear', { round: r.no, fresh: true });
  // ★ R090 — 다른 제시어면 옛 그림의 되돌리기 · 다시 실행도 버린다(지운 옛 그림이 새 제시어에 되살아나지 않게)
  r.hist = [];
  r.redo = [];
  // ★ R181 — 앞 제시어에 매인 도담의 알아챔 · 오답 · 추측도
  delete r.botNoticed;
  run.bot?.reworded(r);
  broadcast(room);
  return 'ok';
}

/** ★ R101 (찬종 "그리던 사람이 포기하는 버튼") — 출제자만 · 그리는 중 · 횟수 제한 없음 → 그 그림 끝(점수 0) */
export function drawGiveUp(room: Room, accountId: string): DrawResult {
  const r = room.game?.draw?.cur;
  if (!r || room.state !== 'DRAW' || r.phase !== 'draw') return 'not_now';
  if (accountId !== r.drawer) return 'bad';
  r.gaveUp = true;
  broadcastSystem(room, '출제자가 포기했어요');
  endRound(room, r, Date.now());
  return 'ok';
}

/** ★ R087 — 출제자 힌트(각 1회 · 그리는 중) → 힌트 띠 + 시스템 줄 */
export function drawHint(room: Room, accountId: string, kind: DrawHintKind): DrawResult {
  const r = room.game?.draw?.cur;
  if (!r || room.state !== 'DRAW' || r.phase !== 'draw') return 'not_now';
  if (accountId !== r.drawer || r.hints[kind]) return 'bad';
  // ★★★ R142 E2 — 초성을 공개한 뒤에는 글자 수를 줄 수 없다(초성이 글자 수를 이미 알려 준다 · 글자 수 먼저면 초성은 그대로 된다)
  if (kind === 'length' && r.hints.initial) return 'bad';
  if (kind === 'length') r.hints.length = drawLengthPattern(r.keyword);
  else if (kind === 'initial') {
    r.hints.initial = drawInitials(r.keyword);
    r.hints.initialTags = wordHintTags(r.keyword);
  }
  else r.hints.topic = r.nameKo;
  // ★★★ R138 O — 힌트 공개 시스템 줄은 채팅에 쌓지 않는다(알약이 보여 준다 · 휴대폰은 채팅이 말풍선 두 줄뿐)
  console.log(`[draw] ${room.id} 라운드 ${r.no} 힌트 ${kind}`);
  broadcast(room);
  return 'ok';
}

export type DrawChatGate = { ok: true; consumed?: boolean } | { ok: false; reason: 'keyword' | 'length_hint' | 'ambiguous'; message: string };

/**
 * ★ 캐치마인드 판 채팅 — 맞히면 그 글은 안 보이고(consumed) 시스템 줄 · 출제자는 키워드 · 글자 수 힌트 거부 · 맞힌 사람은 키워드 거부
 */
export function drawChatGate(room: Room, accountId: string, text: string): DrawChatGate {
  const r = room.game?.draw?.cur;
  if (!r || room.state !== 'DRAW' || r.phase !== 'draw') return { ok: true };
  if (accountId === r.drawer) {
    if (drawMentions(text, r)) return { ok: false, reason: 'keyword', message: '정답이 들어간 말은 보낼 수 없어요' };
    if (drawLengthHint(text)) return { ok: false, reason: 'length_hint', message: '글자 수 힌트는 줄 수 없어요' };
    return { ok: true };
  }
  const already = r.solved.some((s) => s.accountId === accountId);
  if (already) return drawMentions(text, r) ? { ok: false, reason: 'keyword', message: '정답이 들어간 말은 보낼 수 없어요' } : { ok: true };
  if (!r.participants.includes(accountId)) return drawMentions(text, r) ? { ok: false, reason: 'keyword', message: '정답이 들어간 말은 보낼 수 없어요' } : { ok: true };
  if (matchTopic(r.set.matcher, text) !== r.itemId) {
    // ★ R088 — 겹치는 이름(서구 …)이면 본인에게 안내(채팅에는 안 나감 · 오답)
    const hint = ambiguousHint(r.set.ambiguous, text);
    return hint ? { ok: false, reason: 'ambiguous', message: hint } : { ok: true };
  }
  const now = Date.now();
  r.solved.push({ accountId, ms: now - r.phaseStartedAt });
  broadcastSystem(room, `${room.players.get(accountId)?.nickname ?? '?'} 님 정답!`);
  // ★ R101 — 선착순: 첫 정답에 그 그림은 바로 끝(같은 순간에 둘이 쳐도 서버가 먼저 받은 한 명 — 뒤의 글은 phase 가 reveal 이라 판정하지 않는다)
  endRound(room, r, now);
  return { ok: true, consumed: true };
}

// ─────────────────────────────────────────────────────────────────────────────
// 끝
// ─────────────────────────────────────────────────────────────────────────────
/** 본 제시어 표시(메모리 — 이 판의 다음 고르기) · 새로 본 것이면 true */
function markSeen(run: DrawRun, accountId: string, itemId: string): boolean {
  let s = run.experienced.get(accountId);
  if (!s) run.experienced.set(accountId, (s = new Set()));
  if (s.has(`draw|${itemId}`)) return false;
  s.add(`draw|${itemId}`);
  return true;
}

/** ★★★ R176 — 정답 알림 중에 들어온(돌아온) 사람도 제시어를 봤다(퀴즈 recordResolvedWitness 와 같은 규칙) */
export function drawWitness(room: Room, accountId: string): void {
  const run = room.game?.draw;
  const r = run?.cur;
  if (!run || !r || room.state !== 'DRAW' || r.phase !== 'reveal' || run.king || !markSeen(run, accountId, r.itemId)) return;
  void recordDrawExperience([accountId], r.itemId).catch((err) => logErr('[draw] ★ 경험 기록 실패:', err));
}

function endRound(room: Room, r: DrawRound, now: number): void {
  const run = room.game?.draw;
  if (!run || r.phase === 'reveal') return;
  const scores: Record<string, number> = {};
  if (!r.gaveUp) r.solved.forEach((s, i) => (scores[s.accountId] = drawSolverScore(i)));
  r.scores = scores;
  let any = false;
  for (const [a, n] of Object.entries(scores)) {
    const p = room.players.get(a);
    if (p && n > 0) {
      p.score += n;
      any = true;
    }
  }
  if (any) broadcastPlayers(room);
  r.phase = 'reveal';
  r.phaseStartedAt = now;
  r.phaseEndsAt = now + REVEAL_MS;
  run.done += 1;
  run.gallery.push({ no: r.no, drawer: r.drawer, keyword: r.keyword, solvedMs: r.solved[0]?.ms ?? null, ops: drawThumb(r.strokes, DRAW.KING_GRID) });
  r.nextDrawer = run.done < run.roundsTotal ? drawTurn(run, seats(room, run.bot), false) : null;
  for (const a of r.participants) markSeen(run, a, r.itemId);
  // ★ R101 — 선착순이라 맞힌 사람은 0 · 1명(포기는 'none' — 기록 칸을 늘리지 않음 · 서버 로그에 포기 표시)
  const guessers = r.participants.filter((a) => a !== r.drawer).length;
  const outcome = r.solved.length === 0 ? 'none' : r.solved.length >= guessers ? 'all' : 'some';
  void insertDrawRound({
    gameId: room.game?.gameId ?? null,
    round: r.no,
    drawer: r.drawer === BOT_ID ? null : r.drawer,
    topic: r.topic,
    itemId: r.itemId,
    keyword: r.keyword,
    rerolled: r.rerolled,
    strokes: r.strokes.length,
    participants: r.participants,
    solved: r.solved,
    outcome,
    scores,
    hints: r.hints as Record<string, string>,
  }).catch((err) => logErr('[draw] ★ 라운드 기록 실패:', err));
  void recordDrawExperience(r.participants, r.itemId).catch((err) => logErr('[draw] ★ 경험 기록 실패:', err));
  console.log(`[draw] ${room.id} 라운드 ${r.no} 끝 — ${r.gaveUp ? '출제자 포기' : `맞힘 ${r.solved.length}`}`);
  broadcast(room);
  run.bot?.close(r);
}

export function checkDraw(room: Room, now: number): void {
  const run = room.game?.draw;
  const r = run?.cur;
  if (!run || !r || room.state !== 'DRAW') return;
  // ★★★ R142 E6 — 게임 중 방을 나가 혼자가 되면 즉시 끝(그림왕 투표 건너뜀 · 지금까지 점수로 순위) — 끊긴 사람은 복귀 기다림이 끝나 방에서 빠질 때 센다
  //   ★ R179 — 도담이 움직일 수 있으면 사람 한 명과 이어 간다
  if (room.players.size < needPeople(run)) {
    finishGame(room, run.done > 0 ? 'completed' : 'no_questions', SHORT_HANDED_NOTE);
    return;
  }
  // 출제자가 끊겼으면 그 그림은 끝(맞힌 사람 점수만)
  if (r.phase === 'draw' && r.drawer !== BOT_ID && !room.players.get(r.drawer)?.connected) r.phaseEndsAt = Math.min(r.phaseEndsAt, now);
  if (run.bot) {
    if (r.phase === 'draw' && now < r.phaseEndsAt) run.bot.tick(now);
    else if (r.phase === 'reveal' && !run.king && run.done >= run.roundsTotal && now > r.phaseStartedAt + Math.min(DRAW.TAIL_MS, REVEAL_MS / 2)) run.bot.rate(run);
    if (run.cur !== r || room.state !== 'DRAW') return; // 접음 · 끝남
  }
  if (now < r.phaseEndsAt) return;
  if (r.phase === 'draw') {
    endRound(room, r, now);
    return;
  }
  if (run.king) {
    // 그림왕 투표 — 시간 끝 · 접속한 투표자가 다 냈으면 끝
    const k = run.king;
    const left = k.voters.filter((a) => room.players.get(a)?.connected && !k.votes.has(a));
    if (now >= k.endsAt || left.length === 0) endKing(room, run);
    return;
  }
  if (run.done >= run.roundsTotal) {
    if (!startKing(room, run, now)) finishGame(room, 'completed', null);
    return;
  }
  startRound(room, now);
}

function connectedParticipants(room: Room): string[] {
  return [...room.players.values()].filter((p) => p.connected).sort((a, b) => a.joinOrder - b.joinOrder).map((p) => p.accountId);
}

/**
 * ★★★ R139 2-C — 그림왕 투표 시작(결과 직전): 그림 한 장 이상 · 고를 수 있는 사람(남의 그림이 있는 접속자) 한 명 이상일 때만.
 *   그림은 작은 그림(drawThumb)으로 한 번 보낸다 — 표가 들어올 때는 낸 사람 수만(draw.kingVotes).
 */
function startKing(room: Room, run: DrawRun, now: number): boolean {
  const drawn = run.gallery;
  if (run.bot && room.players.size === 1) return false; // ★ R179 — 혼자 하기는 투표 대신 결과의 한마디
  if (!drawn.length) return false;
  const voters = connectedParticipants(room).filter((a) => drawn.some((d) => d.drawer !== a && d.drawer !== BOT_ID)); // ★ R179 — 도담 그림은 전시만
  if (!voters.length) return false;
  run.king = {
    startedAt: now,
    endsAt: now + KING_MS,
    voters,
    votes: new Map(),
    thumbs: drawn.map((d) => ({ no: d.no, drawer: d.drawer, keyword: d.keyword, ops: d.ops })),
    done: false,
  };
  console.log(`[draw] ${room.id} 그림왕 투표 — 그림 ${drawn.length} · 투표자 ${voters.length}`);
  broadcast(room);
  return true;
}

/** ★★★ R139 2-C — 그림왕 표: 그림 번호(남의 그림) 또는 null(건너뛰기) · 끝나기 전에는 바꿀 수 있다(최종본 F7 "다른 그림을 누르면 바뀜") · 모두 내면 바로 끝 */
export function drawKingVote(room: Room, accountId: string, no: number | null): DrawResult {
  const run = room.game?.draw;
  const k = run?.king;
  if (!run || !k || k.done || room.state !== 'DRAW') return 'not_now';
  if (!k.voters.includes(accountId)) return 'bad';
  if (no !== null) {
    const d = run.gallery.find((x) => x.no === no);
    if (!d || d.drawer === accountId || d.drawer === BOT_ID) return 'bad';
  }
  k.votes.set(accountId, no);
  // 작은 그림을 다시 보내지 않는다 — 모두에게 낸 사람 수만 · 낸 사람에게는 socket 이 draw.kingVoted(내 표)
  emitRoom(room, 'draw.kingVotes', { voted: k.votes.size, voters: k.voters.length });
  const left = k.voters.filter((a) => room.players.get(a)?.connected && !k.votes.has(a));
  if (left.length === 0) endKing(room, run);
  return 'ok';
}

function endKing(room: Room, run: DrawRun): void {
  const k = run.king;
  if (!k || k.done) return;
  k.done = true;
  // ★★★ R179 — 도담의 한 표(그때까지 왔으면 · 아니면 기권 — 기다리지 않는다)
  const botVote = run.bot?.voteNow() ?? null;
  if (botVote !== null) k.votes.set(BOT_ID, botVote);
  const pick = drawKingPick(run.gallery, k.votes.values());
  const perRound: Record<number, number> = {};
  for (const v of k.votes.values()) if (v !== null) perRound[v] = (perRound[v] ?? 0) + 1;
  if (pick) {
    const t = k.thumbs.find((x) => x.no === pick.no)!;
    run.kingResult = { accountId: pick.drawer, nickname: room.players.get(pick.drawer)?.nickname ?? '?', round: pick.no, keyword: t.keyword, votes: pick.votes, ops: t.ops };
  }
  console.log(`[draw] ${room.id} 그림왕 — ${pick ? `${run.kingResult!.nickname} (${pick.no}번째 · ${pick.votes}표)` : '없음'} · 표 ${k.votes.size}/${k.voters.length}`);
  const gameId = room.game?.gameId ?? null;
  if (gameId && Object.keys(perRound).length) void recordDrawKing(gameId, perRound, pick?.no ?? null).catch((err) => logErr('[draw] ★ 그림왕 기록 실패:', err));
  finishGame(room, 'completed', null);
}

// ─────────────────────────────────────────────────────────────────────────────
// ★★★ R139 2-D — 검사 길(MINIGAME_TEST_STEP=1 인 검사 서버 · 방장만 — socket 이 막는다)
// ─────────────────────────────────────────────────────────────────────────────
/** 다음 차례를 target 으로(한 번만 — 순서는 그대로) */
export function drawTestNextDrawer(room: Room, target: string): void {
  const run = room.game?.draw;
  if (!run) return;
  run.testNext = target;
}
/** 지금 단계를 바로 끝낸다(그리는 중 = 시간 끝 · 정답 알림 · 그림왕 = 다음 tick 이 넘긴다) */
export function drawTestStep(room: Room): void {
  const run = room.game?.draw;
  if (!run?.cur || room.state !== 'DRAW') return;
  if (run.king) run.king.endsAt = Date.now();
  else run.cur.phaseEndsAt = Date.now();
}
/** ★ R180 — 지금 그림의 제시어를 이 낱말로(시험 봇이 미리 가진 그림을 그린다) */
export function drawTestWord(room: Room, label: string): boolean {
  const run = room.game?.draw;
  const r = run?.cur;
  if (!run || !r || r.phase !== 'draw') return false;
  for (const set of drawTopics(run.store)) for (const item of set.items) if (item.draw && item.label === label) {
    setWord(r, { set, item });
    broadcast(room);
    return true;
  }
  return false;
}
/** 지금 그림의 제시어를 가장 긴 것으로(긴 힌트 · 머리 줄 넘침 검사) */
export function drawTestLongWord(room: Room): void {
  const run = room.game?.draw;
  const r = run?.cur;
  if (!run || !r || r.phase !== 'draw') return;
  let best: { set: TopicSet; item: TopicSet['items'][number] } | null = null;
  for (const set of drawTopics(run.store)) for (const item of set.items) if (item.draw && (!best || [...item.label].length > [...best.item.label].length)) best = { set, item };
  if (!best) return;
  setWord(r, best);
  r.hints = {};
  broadcast(room);
}
