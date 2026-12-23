// =============================================================================
// ★★★ R118 (docs/24 4절) — 혼자 하기(솔로) 판: 방을 쓰지 않는 가벼운 판 · 계정 하나에 판 하나(메모리)
//
//   흐름(4-2): solo.start → solo.question { n, … } → solo.answer { n, text }(시간 안에 여러 번) →
//              맞음 solo.result(ok) → 0.8초 뒤 다음 · 시간 끝 solo.result(틀림 · 정답 보여 줌) → 1.5초 뒤 다음 · 목숨 0 → solo.end
//   ★ 판정은 동기(await 없음) — 방 판정과 같은 함수(normalizeAnswer · flexMatch · 문항의 정규화 정답).
//   ★ n 이 지금 문제와 다르면 버린다(방의 epoch 와 같은 구실 — 앞 문제에 친 답이 늦게 와서 다음 문제에 맞는 일을 막는다).
//   ★ 마감은 서버 시계 — 도착이 마감 + 0.3초를 넘으면 무효. 틀린 답에는 아무 반응도 보내지 않는다(지금 퀴즈와 같다).
//   ★ 시계는 문제마다 setTimeout 하나(마감 + 0.3초 · 다음 문제) — 방의 100ms tick 에 넣지 않았다(사람 하나 · 판정 블록이 따로 · 더 작다).
//   ★ 끊김(4-7): 문제 시계는 간다(지금 문제는 시간이 끝나면 틀림). 다음 문제는 다시 붙을 때까지 내지 않는다 —
//     30초 안에 돌아오면 이어서 · 넘으면 그때까지 기록으로 끝. 새 탭은 옛 탭을 끊고(지금 그대로) 같은 판을 이어받는다.
//   ★★★ R168 — 서버가 꺼질 때(SIGTERM) 도는 판은 전부 멈춘 판(why 'restart')으로 저장하고, 켜진 뒤 풀던 그 문제부터 이어 한다.
//     갑자기 죽었으면 켜질 때 solo/recover.ts 가 solo_answers 로 같은 꼴을 되살린다.
// =============================================================================

import { createHash, randomBytes } from 'node:crypto';
import type { Socket } from 'socket.io';
import {
  SOLO,
  SOLO_ITEMS,
  SOLO_POINTS_PER_CORRECT,
  VIDEO_POINTS,
  NO_SOLO_ITEMS,
  generateHint,
  soloExplainMs,
  soloItemsCost,
  soloRoyalFor,
  SOLO_ROYAL_LABEL,
  SOLO_ROYAL_MIN_COLOR,
  BELT_NAMES,
  type SoloItemCounts,
  type SoloItemKind,
  beltIsBare,
  beltNextNeed,
  soloRunBare,
  flexAnswerSet,
  looseAnswerSet,
  flexMatch,
  answerTags,
  makeSoloSure,
  sureHit,
  type SoloSure,
  normalizeAnswer,
  soloGradeFor,
  soloTimeMs,
  type SoloEndReason,
  type SoloEndView,
  type SoloQuestionEnd,
  type SoloQuestionView,
  type SoloResultView,
  type SoloWrongView,
  hintTags,
  type HintTags,
  GUEST_GATE,
  nextBeltStep,
} from '@quiz/shared';
import { config } from '../config.js';
import { loadSoloPool, type PoolQuestion } from '../db/questionPool.js';
import { ioServer } from '../rooms/emit.js';
import { deviceOf } from '../rooms/registry.js';
import { WindowCounter } from '../security/limits.js';
import { finishSoloRun, insertSoloAnswer, insertSoloRun, readSoloMe, recentSoloQuestionIds, type SoloAnswerRow } from './db.js';
import { buildSoloPool, pickSoloQuestion } from './select.js';
import { setBelt } from './belts.js';
import { setSpendAmount, setSpendRef, spendPoints } from '../db/points.js';
import { savePausedRun, clearPausedRun, readPausedRun } from './db.js';
import { airedVideoOf, videoRevealView, type VideoRef } from '../db/videos.js';
import { noteMyAnswer } from '../game/myAnswers.js';
import { logErr } from '../log.js';
import { isDbOutage, settlePersists, trackPersist, withDbRetry } from '../db/retry.js';

interface SoloQ {
  n: number;
  q: PoolQuestion;
  grade: number;
  shownAt: number;
  endsAt: number;
  limitMs: number;
  norms: Set<string>;
  flex: Set<string>;
  textHash: string;
  firstMs: number | null;
  wrongCount: number;
  wrongTexts: string[];
  resolved: boolean;
  /** ★ R123 — 이 문제에 쓴 아이템 · 연 힌트 · 초성 */
  usedHere: SoloItemKind[];
  hint: string | null;
  initial: string | null;
  /** ★★★ R138 L — 초성 꼬리표 재료(초성을 연 뒤만) */
  initialTags?: HintTags | null;
  /** ★★★ R125 — 정답 지문 · 잠근 정답 상자(화면이 맞음 · 틀림을 곧바로 안다 · R124 probe 를 갈음) */
  sure: SoloSure;
  /** ★★★ R128 — 유튜브 기출이면 그 영상(낸 때 정함) */
  video: VideoRef | null;
}

interface SoloRun {
  runId: string;
  accountId: string;
  socketId: string;
  lives: number;
  correct: number;
  n: number;
  cur: SoloQ | null;
  last: SoloResultView | null;
  byGrade: ReadonlyMap<number, readonly PoolQuestion[]>;
  usedIds: Set<string>;
  usedAnswerNorms: Set<string>;
  recent: Set<string>;
  shownNorm: string;
  wrongs: SoloWrongView[];
  flags: { fast: number; away: number; awayBetween: number; repeats: number; gradeFallback: number; reconnects: number; pauses: number; pausedMs: number; restored: number; giveups?: number; /** ★★★ R168 — 갑자기 죽은 뒤 답 줄로 되살린 판 */ crashed?: number };
  /** ★★★ R128 — 맞힌 그때 기출이었던 문제 수(판 끝 포인트 덤) */
  videoCorrect: number;
  /** ★★★ R128 D — 해설 때 멈춤(멈춘 때 · 까닭) · null = 안 멈춤 */
  paused: { at: number; why: PauseWhy } | null;
  timer: ReturnType<typeof setTimeout> | null;
  dropTimer: ReturnType<typeof setTimeout> | null;
  disconnectedAt: number | null;
  waitingNext: boolean;
  nextAt: number | null;
  /** ★ R123 — 해설이 끝나고 점 카운트가 시작되는 때(해설 중 Enter 면 그때) */
  countAt: number | null;
  /**
   * ★ R123 — 아이템: 산 것 · 남은 것 · 쓴 것 · 값 한 줄(point_spends id)
   * ★★ R129 — royal = "왕도는 있다"를 산 판(건너뛴 문제 수 from · 값) · 없으면 null/undefined(옛 멈춘 판) — 멈춘 판 상태(pause_state)에 같이 남는다
   */
  items: { bought: SoloItemCounts; left: SoloItemCounts; used: SoloItemCounts; spendId: string | null; spent: number; royal?: { from: number; price: number } | null };
  /** ★★ R124 — 시작 카운트다운이 끝나는 때(서버 시계 · 첫 문제가 나가면 null) */
  firstAt: number | null;
  /** ★★★ R168 — 서버가 꺼질 때 풀던 문제(이어 하면 같은 번호로 그 문제를 다시 · 시간은 새로) */
  held: HeldQuestion | null;
  /** ★★★ R168 — 이 판의 DB 쓰기 줄(답 · 멈춤 · 풀기가 보낸 차례대로 들어간다) */
  io: Promise<unknown>;
}

/** ★★★ R168 — 서버가 꺼질 때 풀던 문제 */
export interface HeldQuestion {
  id: string;
  usedHere: SoloItemKind[];
  wrongCount: number;
  wrongTexts: string[];
  firstMs: number | null;
}

/** ★★★ R168 — 서버가 꺼지는 중(새 판 · 새 문제를 내지 않는다) */
let draining = false;

const runs = new Map<string, SoloRun>();
/** 판 시작 · 끝(DB)을 기다리는 동안 — 같은 계정의 새 판을 막는다 */
const busy = new Set<string>();
/**
 * ★★ R130 — 멈춘 판을 DB 에서 찾는 동안(소켓이 붙을 때마다 · restorePausedRun). busy 와 따로 둔다:
 *   옛날엔 busy 를 같이 써서, 연결 직후 방 만들기 · 링크로 방 들어가기가 그 짧은 사이에 "혼자 하기를 하는 중이에요"로 거절됐다
 *   (멈춘 판은 방을 막지 않는다 — soloRunning 은 이것을 안 본다 · 새 판 시작만 기다리게 한다)
 */
const restoring = new Map<string, Promise<SoloRun | null>>();
const startsPerAccount = new WindowCounter(60 * 60_000, SOLO.RUNS_PER_HOUR);

/** 도는 판이 있나(방에 못 들어감) — ★★★ R128 해설 때 멈춘 판은 세지 않는다(시간 제한 없이 기다리는 판 · 방은 갈 수 있다) */
export function soloRunning(accountId: string): boolean {
  const r = runs.get(accountId);
  return (r !== undefined && r.paused === null) || busy.has(accountId);
}
/** ★★★ R168 — 지금 도는 판 수(멈춘 판은 뺌 · 끝 기록을 쓰는 중인 판은 넣음) — /healthz solo · 배포 막는 장치가 본다 */
export function soloActiveCount(): number {
  let n = 0;
  for (const r of runs.values()) if (r.paused === null) n += 1;
  for (const id of busy) if (!runs.has(id)) n += 1;
  return n;
}
/** 검사 · 기동 로그용 */
export function soloRunCount(): number {
  return runs.size;
}

function timeParams() {
  return config.soloTime;
}
/** ★ R123 — 해설 시간 · 점 카운트(검사 서버 SOLO_TEST_NEXT_MS 면 해설 0 · 카운트 = 그 값 — 봇이 빨리 돈다) */
const explainMsOf = (c: SoloQ) => (config.soloTest.nextMs ? 0 : soloExplainMs(c.q.displayAnswer, c.q.explanation));
const countMs = () => config.soloTest.nextMs || SOLO.COUNT_MS;
const PRICE = Object.fromEntries(SOLO_ITEMS.map((i) => [i.kind, i.price])) as Record<SoloItemKind, number>;
/** ★★ R124 — 시작 카운트다운(검사 서버 SOLO_TEST_NEXT_MS 면 그 값 — 봇이 빨리 돈다) */
const startCountMs = () => config.soloTest.nextMs || SOLO.START_COUNT_MS;
const reconnectMs = () => config.soloTest.reconnectMs || SOLO.RECONNECT_MS;

function emit(run: SoloRun, event: string, payload: unknown): void {
  // ★★★ R125 — 검사 서버의 바깥 길 흉내(SOLO_TEST_LAG_MS · 실 서버에는 없다): 판정 답만 늦게
  const lag = config.soloTest.lagMs;
  if (lag && (event === 'solo.result' || event === 'solo.wrong')) {
    const to = run.socketId;
    setTimeout(() => ioServer().to(to).emit(event, payload), lag);
    return;
  }
  ioServer().to(run.socketId).emit(event, payload);
}

function fire(label: string, p: Promise<unknown>): void {
  void trackPersist(p.catch((err) => logErr(`[solo] ★ ${label} 실패:`, err)));
}

/** ★★★ R168 — 판의 DB 쓰기: 한 줄로(멈춤 → 풀기가 뒤바뀌지 않게) · DB 가 잠깐 끊기면 다시 */
function persist(run: SoloRun, label: string, job: () => Promise<unknown>): void {
  run.io = run.io.then(() => withDbRetry(job)).catch((err) => logErr(`[solo] ★ ${label} 실패:`, err));
  void trackPersist(run.io);
}

function questionView(run: SoloRun, c: SoloQ): SoloQuestionView {
  return {
    n: c.n,
    text: c.q.text,
    category: c.q.categoryName,
    grade: c.grade,
    endsAt: c.endsAt,
    limitMs: c.limitMs,
    lives: run.lives,
    correct: run.correct,
    hasHint: Boolean(c.q.generalHint),
    items: { ...run.items.left },
    usedHere: [...c.usedHere],
    hint: c.hint,
    initial: c.initial,
    initialTags: c.initialTags ?? null,
    sure: c.sure,
    video: c.video ? { badge: true } : null,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// 시작 · 이어받기
// ─────────────────────────────────────────────────────────────────────────────

export type StartFail = { code: 'BUSY' | 'RATE' | 'NO_QUESTIONS' | 'DB' | 'POINTS' | 'GUEST'; message: string };

/** ★★ R129 — 이 판에서 건너뛴 문제 수(왕도는 있다 · 없으면 0) */
const skippedOf = (run: SoloRun) => Math.max(0, run.items.royal?.from ?? 0);

/** 판을 시작한다(방에 있지 않음은 부르는 쪽이 본다) — 이미 도는 판이 있으면 그 판을 이 소켓에 다시 붙인다 */
/**
 * ★★ R129 — royal = 화면이 "왕도는 있다"를 켰다(값은 화면이 본 값 — 서버가 DB 의 지금 띠로 다시 정하고, 다르면 시작하지 않는다).
 *   true = 값 확인 없이(봇 · 옛 화면) · 숫자 = 화면이 본 값 · 없음/false = 안 삼.
 */
export async function startSolo(
  socket: Socket,
  accountId: string,
  site: string | null,
  items: SoloItemCounts = NO_SOLO_ITEMS,
  arrivedAt = Date.now(),
  royalWant: boolean | number = false,
): Promise<StartFail | null> {
  if (draining) return { code: 'BUSY', message: '서버를 다시 켜는 중이에요. 잠시 뒤 다시 해 주세요.' };
  const old = runs.get(accountId);
  if (old) {
    attachSolo(socket, accountId);
    return null;
  }
  // ★★★ R128 D — 멈춘 판(서버를 다시 켠 뒤 DB 에만 있음)이 있으면 새 판 대신 그 판을 보여 준다(이어 할지 · 그만두고 새로)
  if (await attachSoloOrPaused(socket, accountId)) return null;
  if (busy.has(accountId) || restoring.has(accountId)) return { code: 'BUSY', message: '잠시 뒤 다시 해 주세요.' };
  if (!startsPerAccount.hit(accountId)) return { code: 'RATE', message: '한 시간에 30판까지예요. 잠시 뒤 다시 해 주세요.' };
  busy.add(accountId);
  // ★★ R124 — 화면은 [시작]을 누른 순간 3 · 2 · 1 을 띄운다 · 준비(아래 DB 일)는 그 사이에 돌고 첫 문제는 카운트다운이 끝난 때 나간다
  const firstAt = arrivedAt + startCountMs();
  try {
    const wantRoyal = royalWant !== false;
    const [byGrade, recent, meRow] = await Promise.all([loadSoloPool(buildSoloPool), recentSoloQuestionIds(accountId), wantRoyal ? readSoloMe(accountId) : Promise.resolve(null)]);
    let total = 0;
    for (const l of byGrade.values()) total += l.length;
    if (total === 0) return { code: 'NO_QUESTIONS', message: '낼 문제가 없어요.' };
    // ★★ R129 — 왕도는 있다: 띠는 서버가 DB 에서 읽은 지금 띠(화면 값을 믿지 않는다) · BELT 가 꺼져 있으면 팔지 않는다
    //   못 사면 판을 아이템 없이 시작하지 않고 알린다(포인트가 모자랄 때와 같은 꼴)
    let royal: { from: number; price: number } | null = null;
    if (wantRoyal) {
      const r = config.belt ? soloRoyalFor(meRow?.belt ?? null) : null;
      if (!r) return { code: 'POINTS', message: `'${SOLO_ROYAL_LABEL}'는 ${BELT_NAMES[SOLO_ROYAL_MIN_COLOR]}부터 살 수 있어요.` };
      if (typeof royalWant === 'number' && royalWant !== r.price) return { code: 'POINTS', message: `띠가 바뀌어 '${SOLO_ROYAL_LABEL}' 값이 ${r.price}P예요. 다시 확인해 주세요.` };
      royal = { from: r.from, price: r.price };
    }
    // ★★ R123 — 아이템 값: 시작할 때 고른 만큼 한 트랜잭션으로(잔액 다시 세기 · 모자라면 시작하지 않음) · ★★ R129 왕도 값도 같은 한 줄에
    const cost = soloItemsCost(items) + (royal?.price ?? 0);
    let spendId: string | null = null;
    if (cost > 0) {
      const paid = await spendPoints(accountId, cost, 'solo-item', null);
      // ★★★ R162 — 손님은 아이템 · 왕도를 못 산다(포인트를 쓰는 일) → 화면이 가입 안내 창
      if (!paid.ok && paid.reason === 'guest') return { code: 'GUEST', message: GUEST_GATE.item };
      if (!paid.ok) return { code: 'POINTS', message: paid.reason === 'insufficient' ? `포인트가 모자라요 (지금 ${paid.balance}P)` : '지금은 시작할 수 없어요. 잠시 뒤 다시 해 주세요.' };
      spendId = paid.spendId;
    }
    let runId: string;
    try {
      runId = await insertSoloRun({ accountId, device: deviceOf(accountId), site, belt: config.belt, skipped: royal?.from ?? 0, items: spendId ? { bought: items, price: PRICE, spendId, spent: cost, open: true, ...(royal ? { royal } : {}) } : null });
    } catch (err) {
      if (spendId) await setSpendAmount(spendId, 0).catch(() => undefined);
      throw err;
    }
    // ★★★ R168 — 아이템 기록은 판 줄을 만드는 그 문장에(따로 쓰면 그 사이에 죽었을 때 돌려줄 근거가 없다)
    if (spendId) fire('아이템 값 표시', setSpendRef(spendId, `solo_run:${runId}`));
    const run: SoloRun = {
      runId,
      accountId,
      socketId: socket.id,
      lives: SOLO.LIVES,
      // ★★ R129 — 왕도는 있다면 자기 띠 색 시작 기록에서(건너뛴 문제는 맞힌 것으로 · 문제 차례 n 은 0 부터 — 나가지 않은 문제다)
      correct: royal?.from ?? 0,
      n: 0,
      cur: null,
      last: null,
      byGrade,
      usedIds: new Set(),
      usedAnswerNorms: new Set(),
      recent,
      shownNorm: '',
      wrongs: [],
      flags: { fast: 0, away: 0, awayBetween: 0, repeats: 0, gradeFallback: 0, reconnects: 0, pauses: 0, pausedMs: 0, restored: 0 },
      videoCorrect: 0,
      paused: null,
      timer: null,
      dropTimer: null,
      disconnectedAt: null,
      waitingNext: false,
      nextAt: null,
      countAt: null,
      items: { bought: { ...items }, left: { ...items }, used: { ...NO_SOLO_ITEMS }, spendId, spent: cost, royal },
      firstAt,
      held: null,
      io: Promise.resolve(),
    };
    runs.set(accountId, run);
    emit(run, 'solo.started', { lives: run.lives, firstAt, correct: run.correct, ...(royal ? { royal: { from: royal.from, price: royal.price } } : {}) });
    // 첫 문제 = 카운트다운이 끝난 때(준비가 더 걸렸으면 곧바로) · 문제 시간은 문제가 나간 때부터(shownAt)
    run.timer = setTimeout(() => {
      run.timer = null;
      if (runs.get(accountId) === run) nextQuestion(run);
    }, Math.max(0, firstAt - Date.now()));
    return null;
  } catch (err) {
    logErr('[solo] ★ 판 시작 실패:', err);
    return { code: 'DB', message: '지금은 시작할 수 없어요. 잠시 뒤 다시 해 주세요.' };
  } finally {
    busy.delete(accountId);
  }
}

/** 새 소켓(새 탭 · 다시 붙음)에 지금 판을 붙이고 지금 상태를 다시 보낸다 — 시계는 그대로 */
export function attachSolo(socket: Socket, accountId: string): boolean {
  const run = runs.get(accountId);
  if (!run) return false;
  if (run.socketId !== socket.id) run.flags.reconnects += run.disconnectedAt !== null ? 1 : 0;
  run.socketId = socket.id;
  run.disconnectedAt = null;
  if (run.dropTimer) clearTimeout(run.dropTimer);
  run.dropTimer = null;
  socket.emit('solo.state', stateView(run));
  if (run.paused) return true;
  if (run.waitingNext) {
    run.waitingNext = false;
    nextQuestion(run);
  }
  return true;
}

function stateView(run: SoloRun) {
  const c = run.cur;
  return {
    lives: run.lives,
    correct: run.correct,
    // ★★★ R128 — 해설 중 · 멈춘 판이면 끝난 문제 카드도(새 탭 · 서버를 다시 켠 뒤에도 그 카드 위에 정답 · 해설 · 영상 줄) · 이어 하기 카운트다운 중이면 없음
    question: c && run.firstAt === null ? questionView(run, c) : null,
    last: c && c.resolved && run.firstAt === null ? run.last : null,
    // ★★★ R128 — 이어 하기 카운트다운 중이면(c 는 해설이 끝난 문제) 그 끝 시각도
    firstAt: run.firstAt,
    // ★★★ R128 D — 멈춘 판이면 멈춘 때(화면은 정답 · 해설 · 영상 줄 + "일시정지됨 · [이어 하기]")
    pausedAt: run.paused?.at ?? null,
    // ★★★ R168 — 서버가 꺼져 멈춘 판(화면 글 "서버 점검으로 잠시 멈췄어요")
    pausedWhy: run.paused?.why ?? null,
    // ★★★ R168 — 해설 화면 없이 멈춘 판: 이어 하면 나올 문제 차례
    heldN: run.paused && !c ? run.n + 1 : null,
  };
}

/** 소켓이 끊겼다 — 이 판의 소켓일 때만 30초 시계 */
export function soloDisconnected(accountId: string, socketId: string): void {
  const run = runs.get(accountId);
  if (!run || run.socketId !== socketId) return;
  // ★★★ R128 D — 해설 때 끊겼으면(창을 닫음 · 다른 앱) 그 자리에서 멈춘다 — 30초 시계를 쓰지 않는다(언제든지 이어 하기)
  if (run.paused || pauseRun(run, 'disconnect') === 'ok') {
    run.disconnectedAt = Date.now();
    return;
  }
  run.disconnectedAt = Date.now();
  if (run.dropTimer) clearTimeout(run.dropTimer);
  run.dropTimer = setTimeout(() => {
    if (runs.get(accountId) === run && run.disconnectedAt !== null) void endSolo(run, 'disconnect');
  }, reconnectMs());
}

// ─────────────────────────────────────────────────────────────────────────────
// 문제 내기 · 판정
// ─────────────────────────────────────────────────────────────────────────────

/** ★★★ R146 A7 — 검사 길(index.ts /debug/solo-next · 운영 아님 · 이 PC 자신만): 계정마다 다음에 낼 문항 id 차례(가장 긴 문제 · 가장 긴 해설 — 무작위에 기대지 않음) */
export const soloTestNextIds = new Map<string, string[]>();

function nextQuestion(run: SoloRun): void {
  if (draining) return;
  run.nextAt = null;
  run.firstAt = null;
  if (run.disconnectedAt !== null) {
    run.waitingNext = true;
    return;
  }
  // ★★★ R168 — 서버가 꺼질 때 풀던 문제가 있으면 그 문제를 다시(시간은 새로 · 연 힌트 · 초성 그대로)
  const held = run.held;
  run.held = null;
  if (held) {
    for (const [g, list] of run.byGrade) {
      const q = list.find((x) => x.id === held.id);
      if (q) {
        issueQuestion(run, q, g, held);
        return;
      }
    }
    // 그 사이 꺼진 문제 — 쓴 아이템을 되돌리고 다른 문제로
    for (const k of held.usedHere) {
      run.items.left[k] += 1;
      run.items.used[k] = Math.max(0, run.items.used[k] - 1);
    }
  }
  const target = soloGradeFor(run.correct + config.soloTest.rampShift);
  let pick: ReturnType<typeof pickSoloQuestion> = null;
  const want = soloTestNextIds.get(run.accountId);
  if (want && want.length > 0) {
    const id = want.shift()!;
    for (const [g, list] of run.byGrade) {
      const hit = list.find((x) => x.id === id);
      if (hit) {
        pick = { question: hit, grade: g, repeated: false };
        break;
      }
    }
  }
  if (!pick) pick = pickSoloQuestion({ byGrade: run.byGrade, grade: target, usedIds: run.usedIds, usedAnswerNorms: run.usedAnswerNorms, recent: run.recent, shownNorm: run.shownNorm });
  if (!pick) {
    void endSolo(run, 'no_questions');
    return;
  }
  const q = pick.question;
  if (pick.repeated) run.flags.repeats += 1;
  if (pick.grade !== target) run.flags.gradeFallback += 1;
  run.usedIds.add(q.id);
  for (const a of q.answersNorm) run.usedAnswerNorms.add(a);
  run.shownNorm += `\n${normalizeAnswer(q.text)}\n${normalizeAnswer(q.explanation ?? '')}`;
  issueQuestion(run, q, pick.grade, null);
}

function issueQuestion(run: SoloRun, q: PoolQuestion, grade: number, held: HeldQuestion | null): void {
  run.n += 1;
  const now = Date.now();
  const limitMs = config.soloTest.timeMs || soloTimeMs(q.text, q.displayAnswer, timeParams());
  const norms = new Set(q.answersNorm);
  // ★★★ R168 — 같은 이름의 다른 표기까지 한 집합(지문 sure 도 이 집합으로 만든다 — 화면과 서버가 어긋나지 않게)
  const strict = flexAnswerSet(q.answersRaw, norms);
  const flex = new Set([...strict, ...looseAnswerSet(q.answersRaw, norms, strict)]);
  const c: SoloQ = {
    n: run.n,
    q,
    grade,
    shownAt: now,
    endsAt: now + limitMs,
    limitMs,
    norms,
    flex,
    textHash: createHash('md5')
      .update([q.text, q.displayAnswer, q.generalHint ?? '', q.explanation ?? ''].join('|'))
      .digest('hex')
      .slice(0, 12),
    firstMs: held?.firstMs ?? null,
    wrongCount: held?.wrongCount ?? 0,
    wrongTexts: [...(held?.wrongTexts ?? [])],
    resolved: false,
    usedHere: [...(held?.usedHere ?? [])],
    hint: held?.usedHere.includes('hint') ? q.generalHint : null,
    initial: held?.usedHere.includes('initial') ? generateHint(q.displayAnswer) : null,
    initialTags: held?.usedHere.includes('initial') ? hintTags(q.displayAnswer) : null,
    sure: makeSoloSure(answerTags(norms, flex), { answer: q.displayAnswer, explanation: q.explanation }, (k) => randomBytes(k)),
    video: airedVideoOf(q.id, now),
  };
  run.cur = c;
  run.last = null;
  emit(run, 'solo.question', questionView(run, c));
  if (run.timer) clearTimeout(run.timer);
  run.timer = setTimeout(() => {
    if (run.cur === c && !c.resolved) resolve(run, 'timeout');
  }, limitMs + SOLO.GRACE_MS);
}

/** 답 — 동기. 맞으면 바로 결과 · 틀리면 조용히(세기만) */
export function soloAnswer(accountId: string, n: number, text: string, now = Date.now()): void {
  const run = runs.get(accountId);
  const c = run?.cur;
  if (!run || !c || c.n !== n || c.resolved) return;
  if (now > c.endsAt + SOLO.GRACE_MS) return;
  if (c.firstMs === null) c.firstMs = now - c.shownAt;
  const norm = normalizeAnswer(text);
  if (norm && (c.norms.has(norm) || flexMatch(text, c.norms, c.flex))) {
    resolve(run, 'correct', now);
    return;
  }
  c.wrongCount += 1;
  // ★★★ R125 1-3 — 화면은 지문으로 맞다고 했는데 서버는 틀렸다(있으면 안 된다 · 화면은 서버를 따라 되돌린다) — 한 줄 남긴다
  if (sureHit(c.sure, text)) console.warn(`[solo] ★ 지문 어긋남 q=${c.q.id} n=${c.n} — 화면은 맞음 · 서버는 틀림`);
  if (norm && c.wrongTexts.length < SOLO.WRONG_KEEP) c.wrongTexts.push([...norm].slice(0, SOLO.WRONG_TEXT_MAX).join(''));
  noteMyAnswer(accountId, 'solo', c.q.id, text, now); // ★★★ R172 — 제보 창의 "내가 낸 답"
  // ★ R123 — 그 답이 틀렸다고 바로 돌려준다(화면이 입력칸을 흔든다 · 시간 안이면 다시 친다)
  emit(run, 'solo.wrong', { n: c.n });
}

/**
 * ★★ R123 — 아이템 쓰기(문제 푸는 중만 · 남은 개수 · 한 문제에 힌트 · 초성 각 1번 · 힌트는 카드에 있을 때만).
 *   넘기기 = 목숨 안 깎고 다음 문제(맞힌 수엔 안 셈 · 정답 + 해설은 보여 줌).
 */
export function soloItem(accountId: string, n: number, kind: SoloItemKind, now = Date.now()): 'ok' | 'bad' {
  const run = runs.get(accountId);
  const c = run?.cur;
  if (!run || !c || c.n !== n || c.resolved || now > c.endsAt) return 'bad';
  if (run.items.left[kind] <= 0) return 'bad';
  if (kind !== 'skip' && c.usedHere.includes(kind)) return 'bad';
  if (kind === 'hint' && !c.q.generalHint) return 'bad';
  if (kind === 'initial') {
    const ini = generateHint(c.q.displayAnswer);
    if (!ini) return 'bad';
    c.initial = ini;
    c.initialTags = hintTags(c.q.displayAnswer);
  }
  if (kind === 'hint') c.hint = c.q.generalHint;
  run.items.left[kind] -= 1;
  run.items.used[kind] += 1;
  c.usedHere.push(kind);
  if (kind === 'skip') {
    resolve(run, 'skip', now);
    return 'ok';
  }
  emit(run, 'solo.item', { n: c.n, kind, text: kind === 'hint' ? c.hint : c.initial, tags: kind === 'initial' ? (c.initialTags ?? null) : null, items: { ...run.items.left }, usedHere: [...c.usedHere] });
  return 'ok';
}

/**
 * ★★ R123 — 해설 중 모바일 탭 — 바로 점 카운트로.
 * ★★ R126 — skip = 버튼 · PC Enter: 남은 해설 + 점 카운트를 모두 건너뛰고 곧바로 다음 문제(카운트 중에 눌러도 · 두 번 눌러도 한 문제만 — nextQuestion 이 nextAt 을 지운다).
 *   새 문제 시간은 나간 때부터 센다(nextQuestion 이 shownAt · endsAt 을 새로 잡는다).
 */
export function soloNext(accountId: string, n: number, now = Date.now(), skip = false): void {
  const run = runs.get(accountId);
  const c = run?.cur;
  if (!run || !c || c.n !== n || !c.resolved || run.nextAt === null) return;
  // ★★★ R128 D-3 — 멈춘 판에서 [다음 문제] · Enter = 이어 하기(3 · 2 · 1 뒤 새 문제)
  if (run.paused) {
    resumeRun(run, now);
    return;
  }
  // 이어 하기 카운트다운 중에는 아무것도 안 함(돌아오자마자 문제가 튀어나오지 않게)
  if (run.firstAt !== null) return;
  if (skip) {
    if (run.timer) clearTimeout(run.timer);
    run.timer = null;
    nextQuestion(run);
    return;
  }
  if (run.countAt === null || now >= run.countAt) return;
  run.countAt = now;
  run.nextAt = now + countMs();
  if (run.timer) clearTimeout(run.timer);
  run.timer = setTimeout(() => {
    if (runs.get(run.accountId) === run) nextQuestion(run);
  }, countMs());
  if (run.last) run.last = { ...run.last, countAt: run.countAt, nextAt: run.nextAt };
  emit(run, 'solo.count', { n: c.n, countAt: run.countAt, nextAt: run.nextAt });
}

/** 화면이 가려짐 · 초점 잃음(4-5) — 지금 문제는 실패 · 문제 사이면 세기만 */
export function soloAway(accountId: string, n: number): void {
  const run = runs.get(accountId);
  if (!run) return;
  const c = run.cur;
  if (c && c.n === n && !c.resolved) {
    run.flags.away += 1;
    resolve(run, 'away');
  } else {
    run.flags.awayBetween += 1;
    // ★★★ R128 D-2 — 해설 때 화면 밖으로 나갔다(탭 가림 · 초점 잃음 · 유튜브 새 탭) → 저절로 멈춘다
    pauseRun(run, 'away');
  }
}

/**
 * ★★★ R139 1-A — 포기(찬종 12-04 "라이프 하나 깎고 다음문제 넘어가는 버튼") — 시간 초과 길을 그대로 쓴다(새 판정 갈래 없음).
 *   목숨 −1 · 틀린 문제 목록 · 해설 흐름 = 시간 초과와 같다. solo_answers.end 는 CHECK 로 묶여 있어 'timeout' 으로 적고
 *   판 기록 flags.giveups 로 가른다(1부는 마이그레이션 없음 — 보고에 한 줄). 화면 글만 "포기"(view.giveup).
 */
export function soloGiveup(accountId: string, n: number, now = Date.now()): 'ok' | 'bad' {
  const run = runs.get(accountId);
  const c = run?.cur;
  if (!run || !c || c.n !== n || c.resolved || now > c.endsAt + SOLO.GRACE_MS) return 'bad';
  run.flags.giveups = (run.flags.giveups ?? 0) + 1;
  resolve(run, 'timeout', now, true);
  return 'ok';
}

export function soloQuit(accountId: string): boolean {
  const run = runs.get(accountId);
  if (!run) return false;
  void endSolo(run, 'quit');
  return true;
}

function answerRow(run: SoloRun, c: SoloQ, end: SoloAnswerRow['end'], ms: number | null): SoloAnswerRow {
  return {
    runId: run.runId,
    n: c.n,
    questionId: c.q.id,
    grade: c.grade,
    textHash: c.textHash,
    shownAt: c.shownAt,
    limitMs: c.limitMs,
    correct: end === 'correct',
    end,
    ms,
    firstMs: c.firstMs,
    wrongCount: c.wrongCount,
    wrongTexts: c.wrongTexts,
    away: end === 'away',
    items: [...c.usedHere],
    videoId: end === 'correct' && c.video ? c.video.no : null,
    hintVersion: c.q.hintVersion ?? null,
    hintHash: c.q.hintHash ?? null,
  };
}

function resolve(run: SoloRun, end: SoloQuestionEnd, now = Date.now(), giveup = false): void {
  const c = run.cur;
  if (!c || c.resolved) return;
  c.resolved = true;
  if (run.timer) clearTimeout(run.timer);
  run.timer = null;
  const ok = end === 'correct';
  const ms = ok ? Math.max(0, now - c.shownAt) : null;
  if (ok) {
    run.correct += 1;
    if (c.video) run.videoCorrect += 1;
    if (ms !== null && ms < SOLO.FAST_MS) run.flags.fast += 1;
  } else if (end !== 'skip') {
    run.lives -= 1;
    run.wrongs.push({ n: c.n, questionId: c.q.id, text: c.q.text, answer: c.q.displayAnswer, explanation: c.q.explanation, end, video: c.video ? videoRevealView(c.video) : null });
  }
  const row = answerRow(run, c, end, ms);
  persist(run, 'solo_answers', () => insertSoloAnswer(row));
  const over = run.lives <= 0;
  // ★★ R123 — 정답 + 해설(글자 수로 4~12초) → 점 카운트 3초 → 다음 문제. 해설 동안엔 문제 시간이 흐르지 않는다(다음 문제가 아직 안 나옴)
  const t = Date.now();
  const explainUntil = t + explainMsOf(c);
  run.countAt = over ? null : explainUntil;
  run.nextAt = over ? null : explainUntil + countMs();
  const view: SoloResultView = {
    n: c.n,
    questionId: c.q.id,
    ok,
    end,
    answer: c.q.displayAnswer,
    explanation: c.q.explanation,
    lives: run.lives,
    correct: run.correct,
    nextAt: run.nextAt,
    ms,
    countAt: run.countAt,
    explainUntil,
    // ★★★ R128 — 유튜브 기출 영상 줄(정답 뒤) · 이 문제로 받은 포인트(맞힘 1 · 기출 맞힘 2)
    video: c.video ? videoRevealView(c.video) : null,
    points: ok ? (c.video ? VIDEO_POINTS : SOLO_POINTS_PER_CORRECT) : 0,
    ...(giveup ? { giveup: true } : {}),
  };
  run.last = view;
  emit(run, 'solo.result', view);
  if (over || run.nextAt === null) {
    void endSolo(run, 'lives');
    return;
  }
  run.timer = setTimeout(() => {
    if (runs.get(run.accountId) === run) nextQuestion(run);
  }, run.nextAt - t);
}

// ─────────────────────────────────────────────────────────────────────────────
// ★★★ R128 D — 해설 때 일시정지(찬종 "일시정지 해도 되고 화면 밖으로 나가면 자동으로 일시정지 돼서 언제든지 이어할 수 있다")
//   · 해설 단계에서만(문제가 끝나 정답 + 해설이 보이는 동안 · 점 카운트 포함 · 다음 문제가 나가기 전) — 문제 중에는 멈춤이 없다
//   · 멈추면 서버 시계(해설 넘어가기 · 점 카운트)를 세운다 · 멈춘 판은 DB 에 둔다(서버를 다시 켜도 이어 한다 — solo_runs.pause_state)
//   · 멈춘 동안 끊김 30초 · 자리 비움을 적용하지 않는다 · 이어 하면 시작 카운트다운과 같은 3초 뒤 새 문제(시간은 나간 때부터)
//   · 멈춘 횟수 · 멈춘 시간은 판 기록(flags.pauses · pausedMs · restored)에
// ─────────────────────────────────────────────────────────────────────────────

/** ★★★ R168 — restart = 서버가 꺼져서(서버만 정한다 — 화면이 보내는 값에는 없다) */
export type PauseWhy = 'button' | 'away' | 'disconnect' | 'link' | 'restart';
const PAUSE_WHYS: readonly PauseWhy[] = ['button', 'away', 'disconnect', 'link'];
export const isPauseWhy = (v: unknown): v is Exclude<PauseWhy, 'restart'> => typeof v === 'string' && (PAUSE_WHYS as readonly string[]).includes(v);

/** 멈출 수 있나 — 해설 단계(지금 문제가 끝났고 다음 문제가 남았고 이어 하기 카운트다운 중이 아님) */
function canPause(run: SoloRun): boolean {
  const c = run.cur;
  return run.paused === null && c !== null && c.resolved && run.nextAt !== null && run.firstAt === null && runs.get(run.accountId) === run;
}

export interface PauseState {
  v: 1;
  why: PauseWhy;
  lives: number;
  correct: number;
  n: number;
  videoCorrect: number;
  items: SoloRun['items'];
  flags: SoloRun['flags'];
  wrongs: SoloWrongView[];
  usedIds: string[];
  last: SoloResultView | null;
  cur: { id: string; grade: number; answer: string; explanation: string | null; text?: string; category?: string; video?: VideoRef | null } | null;
  /** ★★★ R168 — 서버가 꺼질 때 풀던 문제(n 은 그 앞 문제까지) */
  held?: HeldQuestion | null;
}

function pauseStateOf(run: SoloRun): PauseState {
  const c = run.cur;
  return {
    v: 1,
    why: run.paused!.why,
    lives: run.lives,
    correct: run.correct,
    n: run.n,
    videoCorrect: run.videoCorrect,
    items: run.items,
    flags: run.flags,
    wrongs: run.wrongs,
    usedIds: [...run.usedIds],
    last: run.last,
    cur: c ? { id: c.q.id, grade: c.grade, answer: c.q.displayAnswer, explanation: c.q.explanation, text: c.q.text, category: c.q.categoryName, video: c.video } : null,
    held: run.held,
  };
}

/** 멈춘다(해설 단계만) — 'ok' 면 멈췄다 */
export function pauseRun(run: SoloRun, why: PauseWhy, now = Date.now()): 'ok' | 'bad' {
  if (!canPause(run)) return 'bad';
  if (run.timer) clearTimeout(run.timer);
  run.timer = null;
  run.paused = { at: now, why };
  run.flags.pauses += 1;
  // 점 카운트를 지운다 — 이어 하면 남은 시간이 아니라 3 · 2 · 1 뒤 다음 문제
  run.countAt = null;
  if (run.last) run.last = { ...run.last, countAt: null, pausedAt: now };
  savePause(run, now);
  emit(run, 'solo.paused', { n: run.cur!.n, pausedAt: now, why });
  return 'ok';
}

function savePause(run: SoloRun, now: number): void {
  // 지금 모습을 굳혀서(쓰기는 줄을 서므로 나중에 읽으면 바뀌어 있을 수 있다)
  const state = JSON.parse(JSON.stringify(pauseStateOf(run))) as Record<string, unknown>;
  persist(run, '멈춘 판 저장', () => savePausedRun(run.runId, state, now));
}

/**
 * ★★★ R168 — 서버가 꺼진다: 도는 판을 어느 때든 멈춘 판으로(해설 중 = 그 해설 화면 그대로 · 문제 중 = 그 문제를 쥐고 · 카운트다운 중 = 다음 문제 앞).
 */
function pauseForRestart(run: SoloRun, now: number): void {
  if (run.paused) return;
  if (run.timer) clearTimeout(run.timer);
  if (run.dropTimer) clearTimeout(run.dropTimer);
  run.timer = run.dropTimer = null;
  const c = run.cur;
  const explaining = c !== null && c.resolved && run.nextAt !== null && run.firstAt === null;
  if (c && !c.resolved) {
    run.held = { id: c.q.id, usedHere: [...c.usedHere], wrongCount: c.wrongCount, wrongTexts: [...c.wrongTexts], firstMs: c.firstMs };
    run.n -= 1;
  }
  if (!explaining) {
    run.cur = null;
    run.last = null;
  }
  run.paused = { at: now, why: 'restart' };
  run.flags.pauses += 1;
  run.firstAt = null;
  run.countAt = null;
  run.waitingNext = false;
  run.nextAt = now;
  if (run.last) run.last = { ...run.last, countAt: null, nextAt: now, pausedAt: now };
  savePause(run, now);
  emit(run, 'solo.state', stateView(run));
}

/** ★★★ R168 — 서버가 꺼질 때(index.ts shutdown — 소켓 · DB 풀을 닫기 전에): 도는 판을 전부 멈춰 저장하고 쓰는 중인 것을 기다린다 */
export async function drainSolo(maxMs: number): Promise<{ held: number; left: number }> {
  draining = true;
  const until = Date.now() + maxMs;
  let held = 0;
  const sweep = () => {
    for (const r of runs.values()) {
      if (r.paused) continue;
      pauseForRestart(r, Date.now());
      held += 1;
    }
  };
  sweep();
  // 시작 · 끝 기록을 DB 에 쓰는 중인 판(busy) — 막 시작된 판은 다시 훑어 멈춘다
  while (busy.size > 0 && Date.now() < until) await new Promise((r) => setTimeout(r, 50));
  sweep();
  const left = await settlePersists(Math.max(0, until - Date.now()));
  return { held, left };
}

/** 이어 한다 — 3초(시작 카운트다운과 같음) 뒤 새 문제 */
function resumeRun(run: SoloRun, now = Date.now()): void {
  if (draining || !run.paused || runs.get(run.accountId) !== run) return;
  run.flags.pausedMs += Math.max(0, now - run.paused.at);
  run.paused = null;
  persist(run, '멈춘 판 풀기', () => clearPausedRun(run.runId));
  const firstAt = now + startCountMs();
  run.firstAt = firstAt;
  run.countAt = null;
  run.nextAt = firstAt;
  run.last = null;
  emit(run, 'solo.resumed', { firstAt, lives: run.lives, correct: run.correct });
  if (run.timer) clearTimeout(run.timer);
  run.timer = setTimeout(() => {
    run.timer = null;
    if (runs.get(run.accountId) === run) nextQuestion(run);
  }, Math.max(0, firstAt - Date.now()));
}

/** solo.pause { n, why } — 화면의 [일시정지] · Alt+P · 탭 가림 · 유튜브 링크 */
export function soloPause(accountId: string, n: number, why: PauseWhy, now = Date.now()): 'ok' | 'bad' {
  const run = runs.get(accountId);
  if (!run || run.cur?.n !== n) return 'bad';
  return pauseRun(run, why, now);
}

/** solo.resume {} — [이어 하기] */
export function soloResume(accountId: string, now = Date.now()): boolean {
  const run = runs.get(accountId);
  if (!run?.paused) return false;
  resumeRun(run, now);
  return true;
}

/**
 * 서버를 다시 켠 뒤 · 메모리에 없는 멈춘 판을 DB(pause_state)에서 되살린다(멈춘 채로) — 없으면 null.
 *   해설 중이던 문제는 결과 화면(last)만 되살리고, 본 문제 · 정답은 풀에서 다시 찾는다(꺼진 문제는 건너뜀).
 */
function restorePausedRun(accountId: string): Promise<SoloRun | null> {
  const doing = restoring.get(accountId);
  // ★★★ R168 — 이미 되살리는 중이면 같은 것을 기다린다(옛날엔 null 을 돌려줘, 연결 직후의 solo.sync 가 "판 없음"을 받았다)
  if (doing) return doing;
  if (draining || runs.has(accountId) || busy.has(accountId)) return Promise.resolve(runs.get(accountId) ?? null);
  const p = restoreFromDb(accountId).finally(() => restoring.delete(accountId));
  restoring.set(accountId, p);
  return p;
}

async function restoreFromDb(accountId: string): Promise<SoloRun | null> {
  try {
    const p = await readPausedRun(accountId);
    if (!p || runs.has(accountId)) return runs.get(accountId) ?? null;
    const st = p.state as unknown as PauseState;
    if (st?.v !== 1) return null;
    const [byGrade, recent] = await Promise.all([loadSoloPool(buildSoloPool), recentSoloQuestionIds(accountId)]);
    const byId = new Map<string, PoolQuestion>();
    for (const l of byGrade.values()) for (const q of l) byId.set(q.id, q);
    const usedIds = new Set(st.usedIds ?? []);
    const usedAnswerNorms = new Set<string>();
    let shownNorm = '';
    for (const id of usedIds) {
      const q = byId.get(id);
      if (!q) continue;
      for (const a of q.answersNorm) usedAnswerNorms.add(a);
      shownNorm += `\n${normalizeAnswer(q.text)}\n${normalizeAnswer(q.explanation ?? '')}`;
    }
    const sc = st.cur;
    const pq: PoolQuestion | null = sc && (byId.get(sc.id) ?? {
      id: sc.id,
      text: sc.text ?? '',
      categoryName: sc.category ?? '',
      displayAnswer: sc.answer,
      hintAnswer: null,
      generalHint: null,
      explanation: sc.explanation,
      answersNorm: [],
      answersRaw: [],
      grade: sc.grade,
      worth: null,
    });
    // 해설 중이던 문제(끝난 문제) — 판정에 다시 쓰지 않는다(차례 n · 끝남 표시만)
    const cur: SoloQ | null = sc && pq && {
      n: st.n,
      q: pq,
      grade: sc.grade,
      shownAt: p.pausedAt,
      endsAt: p.pausedAt,
      limitMs: 0,
      norms: new Set(),
      flex: new Set(),
      textHash: '',
      firstMs: null,
      wrongCount: 0,
      wrongTexts: [],
      resolved: true,
      usedHere: [],
      hint: null,
      initial: null,
      sure: makeSoloSure([], { answer: sc.answer, explanation: sc.explanation }, (k) => randomBytes(k)),
      video: sc.video ?? null,
    };
    const flags: SoloRun['flags'] = Object.assign({ fast: 0, away: 0, awayBetween: 0, repeats: 0, gradeFallback: 0, reconnects: 0, pauses: 0, pausedMs: 0, restored: 0 }, st.flags ?? {});
    flags.restored += 1;
    const run: SoloRun = {
      runId: p.runId,
      accountId,
      socketId: '',
      lives: st.lives,
      correct: st.correct,
      n: st.n,
      cur,
      last: st.last ? { ...st.last, countAt: null, pausedAt: p.pausedAt } : null,
      byGrade,
      usedIds,
      usedAnswerNorms,
      recent,
      shownNorm,
      wrongs: st.wrongs ?? [],
      flags,
      videoCorrect: st.videoCorrect ?? 0,
      paused: { at: p.pausedAt, why: st.why === 'restart' || isPauseWhy(st.why) ? st.why : 'away' },
      timer: null,
      dropTimer: null,
      disconnectedAt: Date.now(),
      waitingNext: false,
      nextAt: p.pausedAt,
      countAt: null,
      items: st.items ?? { bought: { ...NO_SOLO_ITEMS }, left: { ...NO_SOLO_ITEMS }, used: { ...NO_SOLO_ITEMS }, spendId: null, spent: 0 },
      firstAt: null,
      held: st.held ?? null,
      io: Promise.resolve(),
    };
    runs.set(accountId, run);
    console.log(`[solo] 멈춘 판 되살림 run=${run.runId} n=${run.n} 맞힘 ${run.correct} 목숨 ${run.lives}`);
    return run;
  } catch (err) {
    logErr('[solo] ★ 멈춘 판 되살리기 실패:', err);
    return null;
  }
}

/** 이 소켓에 판을 붙인다 — 메모리에 없으면 DB 의 멈춘 판을 되살려서(서버를 다시 켠 뒤 · 다른 기기) · 붙였으면 true */
export async function attachSoloOrPaused(socket: Socket, accountId: string): Promise<boolean> {
  if (attachSolo(socket, accountId)) return true;
  const run = await restorePausedRun(accountId);
  if (!run) return false;
  return attachSolo(socket, accountId);
}

/** 멈춘 판이 있나(메모리 · DB) — GET /api/solo/me */
export async function soloPausedExists(accountId: string): Promise<boolean> {
  const r = runs.get(accountId);
  if (r) return r.paused !== null;
  return (await readPausedRun(accountId)) !== null;
}

// ─────────────────────────────────────────────────────────────────────────────
// 끝
// ─────────────────────────────────────────────────────────────────────────────

async function endSolo(run: SoloRun, reason: SoloEndReason): Promise<void> {
  if (runs.get(run.accountId) !== run) return;
  // ★★★ R128 D — 멈춘 채 끝내면(그만두고 새로) 멈춘 시간까지 판 기록에 · 멈춘 판 칸은 판 끝 기록(finishSoloRun)이 비운다
  if (run.paused) {
    run.flags.pausedMs += Math.max(0, Date.now() - run.paused.at);
    run.paused = null;
  }
  runs.delete(run.accountId);
  busy.add(run.accountId);
  if (run.timer) clearTimeout(run.timer);
  if (run.dropTimer) clearTimeout(run.dropTimer);
  run.timer = run.dropTimer = null;
  const c = run.cur;
  // 풀던 문제(그만두기 · 끊김)는 기록만 — 목숨 · 틀린 문제 목록에는 넣지 않는다
  if (c && !c.resolved && (reason === 'quit' || reason === 'disconnect')) {
    c.resolved = true;
    const row = answerRow(run, c, reason, null);
    persist(run, 'solo_answers', () => insertSoloAnswer(row));
  }
  const asked = run.n;
  const flags = { ...run.flags, device: deviceOf(run.accountId) };
  // ★★ R123 — 안 쓰고 남은 아이템은 돌려준다(값 한 줄을 쓴 만큼으로 고친다 · 0 이면 줄을 지운다)
  // ★★ R129 — 왕도 값은 시작하자마자 쓴 것(돌려주지 않는다)
  const usedCost = soloItemsCost(run.items.used) + (run.items.royal?.price ?? 0);
  const refunded = Math.max(0, run.items.spent - usedCost);
  if (run.items.spendId && refunded > 0) {
    try {
      await setSpendAmount(run.items.spendId, usedCost);
    } catch (err) {
      logErr('[solo] ★ 아이템 돌려주기 실패:', err);
    }
  }
  const royal = run.items.royal ?? null;
  const itemsRec =
    run.items.spent > 0 ? { bought: run.items.bought, used: run.items.used, price: PRICE, spendId: run.items.spendId, spent: run.items.spent, refunded, ...(royal ? { royal } : {}) } : null;
  let view: SoloEndView;
  const fin = () => finishSoloRun({ runId: run.runId, accountId: run.accountId, correct: run.correct, asked, reason, flags, belt: config.belt, items: itemsRec, videoCorrect: run.videoCorrect, skipped: skippedOf(run), bare: soloRunBare(run.items.used, skippedOf(run)) });
  try {
    const f = await fin();
    if (config.belt) setBelt(run.accountId, f.beltAfter, f.bareStep);
    view = {
      correct: run.correct,
      asked,
      reason,
      best: f.best,
      newBest: run.correct > f.bestBefore,
      ...(config.belt
        ? {
            belt: {
              step: f.beltAfter,
              bare: beltIsBare(f.beltAfter, f.bareStep),
              next: beltNextNeed(f.beltAfter, f.best),
              change: f.beltAfter !== null && f.beltAfter !== f.beltBefore ? { before: f.beltBefore, after: f.beltAfter, points: f.points } : null,
            },
          }
        : {}),
      // ★★ R127 — 이 판에서 받은 포인트(맞힌 문제 + 띠)
      earned: { solo: f.soloPoints, belt: f.points, video: f.videoPoints },
      ...(royal ? { royal: { skipped: royal.from, price: royal.price } } : {}),
      wrongs: run.wrongs.slice(-SOLO.LIVES),
      ...(itemsRec ? { items: { bought: run.items.bought, used: run.items.used, spent: run.items.spent, refunded } } : {}),
      // ★★★ R162 — 손님: 띠는 주지 않고 "가입하면 ○○벨트"(이번 판까지의 최고로 계산)
      ...(config.belt && f.isGuest ? { guestBelt: nextBeltStep(null, f.best) } : {}),
    };
  } catch (err) {
    logErr('[solo] ★ 판 끝 기록 실패:', err);
    // ★★★ R168 — DB 가 잠깐 끊긴 것이면 뒤에서 다시 쓴다(기록 · 띠 · 포인트를 버리지 않는다 · 두 번 써도 한 번과 같다). 끝내 못 쓰면 줄이 열린 채 남아 다음에 켤 때 solo/recover.ts 가 이어받는다
    if (isDbOutage(err)) {
      fire(
        '판 끝 기록(다시)',
        withDbRetry(fin).then((f) => {
          if (config.belt) setBelt(run.accountId, f.beltAfter, f.bareStep);
          console.log(`[solo] 판 끝 기록을 뒤늦게 씀 run=${run.runId} 맞힘 ${run.correct}`);
        }),
      );
    }
    view = { correct: run.correct, asked, reason, best: run.correct, newBest: false, ...(royal ? { royal: { skipped: royal.from, price: royal.price } } : {}), wrongs: run.wrongs.slice(-SOLO.LIVES) };
  } finally {
    busy.delete(run.accountId);
  }
  emit(run, 'solo.end', view);
}

/** 검사 · 종료 — 모든 판의 시계를 멈춘다(DB 는 부팅 정리가 닫는다) */
export function stopAllSolo(): void {
  for (const r of runs.values()) {
    if (r.timer) clearTimeout(r.timer);
    if (r.dropTimer) clearTimeout(r.dropTimer);
  }
  runs.clear();
  draining = false;
}
