// =============================================================================
// ★★★ R181 — 솔로 그림왕 판: 혼자 그리고 AI 가 맞힌다 (계정 하나에 판 하나 · 메모리 + drawsolo_runs.state)
//
//   흐름: 시작 → 그림(draw) → [제출] 또는 시간 끝 → 판정(judge) → 결과(result) → [다음] → 그림 … 목숨이 다하면 끝(end)
//   ★ 판정은 서버가 받은 획으로만 한다 — 그 획이 결과 화면과 끝 화면에 그대로 나온다(제출한 그림 = 보이는 그림 = AI 가 본 그림).
//     시간이 끝나면 화면이 긋던 선을 끊어 보내고, 서버는 GRACE_MS 만큼만 기다린다(같이 하기의 2초 꼬리는 쓰지 않는다).
//   ★ 규칙 숫자는 판이 시작할 때의 설정(rules)을 끝까지 쓴다.
//   ★ 끊김: 시계는 간다. 결과에서 멈춰 기다리므로(다음은 사람이 누른다) 돌아올 때까지 판은 그대로다. 판정 중에 끊겼으면 돌아와서 그 결과를 본다.
//   ★ 서버가 꺼짐: 판을 state 로 저장하고(그리는 중이면 남은 시간까지) 켜진 뒤 붙으면 되살린다 — 그리던 판은 held 로 두고 [이어 하기]를 누르면 시계가 다시 간다.
//     갑자기 죽으면 마지막 저장(SAVE_MS)부터.
//   ★ R182 — 요청마다 판 · 장 · 변경 횟수(At)가 붙는다: 하나라도 다르면 버린다(앞 낱말의 요청이 새 낱말에 안 들어간다 · 늦게 온 것 · 다시 보낸 것).
//   ★ R182 — 두 번 세지 않기: 아이템은 값과 한 거래로(buying 동안 다른 저장 · 제출은 기다린다) · 판정은 그림 줄과 점수가 한 문장으로 · 저장에는 번호(seq)가 있어 옛 것이 새 것을 못 덮는다.
//     AI 에게 묻기 전에 몇 번째 물음인지(tries) 먼저 적는다 → 판정 중에 죽어도 한 그림에 두 번까지다.
//   ★ 돈: 다음 그림을 내기 전 · AI 를 부르기 전에 한 장 값이 남았나 본다. 안 남았으면 그 자리에서 기록을 지키고 끝낸다(목숨을 깎지 않는다).
// =============================================================================

import type { Socket } from 'socket.io';
import {
  DRAW,
  DRAW_SOLO_CLOSED,
  DRAW_SOLO_STAGES,
  drawSoloAllowed,
  drawSoloBonusMs,
  drawThumb,
  type DrawSoloEnd,
  type DrawSoloItem,
  type DrawSoloPhase,
  type DrawSoloPic,
  type DrawSoloResult,
  type DrawSoloRules,
  type DrawSoloView,
  type DrawThumbOp,
} from '@quiz/shared';
import { BotStop } from '../bot/brain.js';
import { loadMoney, onPromised, shutFor, spentOut } from '../bot/money.js';
import { setSpendAmount, spendPoints } from '../db/points.js';
import { settlePersists, trackPersist, withDbRetry } from '../db/retry.js';
import { newSheet, sheetClear, sheetFill, sheetFresh, sheetRedo, sheetStroke, sheetUndo, type DrawStroke, type Sheet, type SheetSend } from '../draw/board.js';
import { sheetPicture } from '../draw/picture.js';
import { logErr, logLine } from '../log.js';
import { ioServer } from '../rooms/emit.js';
import { deviceOf } from '../rooms/registry.js';
import { WindowCounter } from '../security/limits.js';
import { finishRun, insertPic, insertRun, readOpenRun, readPics, reportPic, saveState, saveStateIn, seenWords, whoIs, type PicRow } from './db.js';
import { drawJudge, noCost, type Cost, type Look } from './judge.js';
import { hasLetters, tells } from './letters.js';
import { reloadDrawSolo } from './settings.js';
import { isAnswer, pickWord, wordById, type Word } from './words.js';

/** 규칙이 아닌 값(서버 사정) */
export const TUNE = {
  /** 시간이 끝난 뒤 화면이 보낸 마지막 선을 기다리는 틈 */
  GRACE_MS: 500,
  /** AI 에게 보내는 사진 한 변 */
  PIC: 480,
  /** 못 받은 판정을 다시 묻기까지 */
  AGAIN_MS: 1_200,
  /** 그리는 동안 저장하는 간격 */
  SAVE_MS: 3_000,
  /** 다음 그림을 내는 데 남아 있어야 하는 값(달러) — 실제는 한 장 0.2~0.6센트지만, 부를 때 잡는 어림(claude.ts HOLD_OUT)이 두 물음 다 들어갈 만큼 있어야 그리고 나서 막히지 않는다 */
  NEXT_USD: 0.02,
  /** 그림 하나에 묻는 횟수(서버가 죽었다 켜져도 이어 센다) */
  TRIES: 2,
  /** 묻기 전에 저장을 기다리는 끝(DB 가 끊겨도 판정은 간다) */
  SAVED_MS: 1_000,
  /** 한 시간에 여는 판 수 · 내는 그림 수(사람이 그리는 빠르기로는 닿지 않는다 — 자동으로 돌리는 것을 막는다) */
  RUNS_PER_HOUR: 40,
  PICS_PER_HOUR: 300,
  /** 연달아 이만큼 판정을 못 받으면 기록을 지키고 끝낸다 · 그 뒤 새 판을 쉬는 시간 */
  VOIDS: 3,
  COOL_MS: 5 * 60_000,
  /** 결과 화면에 둔 채 떠난 판은 이만큼 뒤 "도는 판"으로 치지 않는다(배포를 끝없이 막지 않게 — 서버가 꺼져도 이어진다) */
  IDLE_MS: 10 * 60_000,
  /** 남기는 그림의 끝(JSON 글자 수) */
  SAVE_MAX: 200_000,
};

/** 그 요청이 어느 판 · 몇 번째 그림 · 몇 번 바꾼 제시어를 보고 나온 것인가 */
export interface At {
  run: string | null;
  n: number | null;
  rr: number | null;
}
interface Used {
  kind: DrawSoloItem;
  at: number;
  /** 바꾸기 전 낱말 */
  from?: string;
  spendId: string | null;
}
interface Run extends Sheet {
  id: string;
  accountId: string;
  socketId: string | null;
  rules: DrawSoloRules;
  model: string;
  phase: DrawSoloPhase;
  n: number;
  word: Word;
  rerolls: number;
  used: string[];
  seen: Map<string, number>;
  stage: number;
  win: number;
  lives: number;
  score: number;
  passed: number;
  count: Record<DrawSoloItem, number>;
  /** 이 그림에 쓴 아이템 */
  here: Used[];
  startedAt: number;
  endsAt: number;
  /** 이 그림의 처음 시간 · 더한 시간 */
  baseMs: number;
  addMs: number;
  /** held 일 때 — 그린 시간 */
  spentMs: number;
  how: 'button' | 'time';
  drawMs: number;
  again: boolean;
  result: DrawSoloResult | null;
  over: boolean;
  pics: DrawSoloPic[];
  end: DrawSoloEnd | null;
  ending: Promise<void> | null;
  /** 아이템 값을 치르는 중(다 치르면 풀리는 약속) · 그 사이 [제출]이 왔다 */
  buying: Promise<void> | null;
  handed: boolean;
  /** 이 그림에 물은 횟수 · 연달아 못 받은 판정 · 저장 번호 */
  tries: number;
  voids: number;
  seq: number;
  timer: ReturnType<typeof setTimeout> | null;
  saveTimer: ReturnType<typeof setTimeout> | null;
  io: Promise<unknown>;
  /** 마지막으로 무엇이 있던 때(쉬는 판 가리기) */
  touched: number;
}

const runs = new Map<string, Run>();
const busy = new Set<string>();
const restoring = new Map<string, Promise<Run | null>>();
let starts = new WindowCounter(60 * 60_000, TUNE.RUNS_PER_HOUR);
let paces = new WindowCounter(60 * 60_000, TUNE.PICS_PER_HOUR);
/** 판정을 연달아 못 받은 사람 → 쉬는 끝 */
const cooling = new Map<string, number>();
let draining = false;

const live = (run: Run): boolean => runs.get(run.accountId) === run;
const same = (run: Run, at: At): boolean => at.run === run.id && at.n === run.n && at.rr === run.rerolls;
/** 지금 그리거나 판정 중인가(방에 못 들어간다 · 퀴즈 혼자 하기를 못 연다) */
export function drawSoloRunning(accountId: string): boolean {
  const r = runs.get(accountId);
  return busy.has(accountId) || r?.phase === 'draw' || r?.phase === 'judge';
}
/** 배포를 미룰 판 수(/healthz solo 에 더한다) */
export function drawSoloActive(now = Date.now()): number {
  let n = busy.size;
  for (const r of runs.values()) if (r.phase === 'draw' || r.phase === 'judge' || (r.phase === 'result' && !r.over && r.socketId !== null && now - r.touched < TUNE.IDLE_MS)) n += 1;
  return n;
}
/** 이어 할 판이 있나(메모리 · DB) */
export async function drawSoloOpenRun(accountId: string): Promise<boolean> {
  const r = runs.get(accountId);
  if (r) return r.phase !== 'end' && !r.over;
  return (await readOpenRun(accountId)) !== null;
}
// 도는 판마다 한 장 값을 잡아 둔다 — 도담 게임이 그 돈까지 쓰겠다고 시작하지 않게
onPromised(() => [...runs.values()].filter((r) => r.phase !== 'end' && r.phase !== 'held' && !r.over).length * TUNE.NEXT_USD);

// ─────────────────────────────────────────────────────────────────────────────
// 보내기 · 저장
// ─────────────────────────────────────────────────────────────────────────────
function emit(run: Run, event: string, payload: unknown): void {
  if (run.socketId) ioServer().to(run.socketId).emit(event, payload);
}
/** 그림판 부품(client DrawStage)은 같이 하기와 같은 이름의 이벤트를 듣는다 */
const send = (run: Run): SheetSend => (event, p) => {
  if (event !== 'draw.stroke') emit(run, event, { round: run.n, ...p }); // 내가 그은 선은 내 화면에 이미 있다
};
const tell = (run: Run): void => emit(run, 'drawsolo.state', drawSoloView(run));

export function drawSoloView(run: Run): DrawSoloView<DrawStroke> {
  const { rules: k } = run;
  const drawing = run.phase === 'draw' || run.phase === 'held';
  return {
    phase: run.phase,
    run: run.id,
    n: run.n,
    word: run.word.word,
    rerolls: run.rerolls,
    stage: run.stage,
    win: run.win,
    need: run.stage < DRAW_SOLO_STAGES ? k.need : null,
    lives: run.lives,
    maxLives: k.lives,
    score: run.score,
    startedAt: run.startedAt,
    endsAt: run.endsAt,
    bonusUntil: drawing && k.bonus > 0 && run.addMs === 0 ? run.startedAt + drawSoloBonusMs(run.baseMs / 1000, k.bonusPct) : null,
    bonus: k.bonus,
    items: { change: { left: k.changeMax - run.count.change, price: k.changePrice }, time: { left: k.timeMax - run.count.time, price: k.timePrice } },
    timeSec: k.timeSec,
    strokes: run.phase === 'end' ? [] : run.strokes,
    hist: { undo: run.hist.length, redo: run.redo.length },
    again: run.again,
    result: run.result,
    over: run.over,
    end: run.phase === 'end' ? run.end : null,
  };
}

/** DB 쓰기는 판마다 한 줄로(보낸 차례대로 · 끊기면 다시) */
function persist(run: Run, label: string, job: () => Promise<unknown>): Promise<unknown> {
  run.io = run.io.then(() => withDbRetry(job)).catch((err) => logErr(`[drawsolo] ★ ${label} 실패:`, err));
  return trackPersist(run.io);
}
const sumOf = (run: Pick<Run, 'score' | 'passed' | 'stage'>) => ({ score: run.score, passed: run.passed, stage: run.stage });
interface State {
  v: 1;
  seq: number;
  tries: number;
  voids: number;
  model: string;
  phase: DrawSoloPhase;
  n: number;
  wordId: string;
  rerolls: number;
  used: string[];
  stage: number;
  win: number;
  lives: number;
  score: number;
  passed: number;
  rules: DrawSoloRules;
  count: Run['count'];
  here: Used[];
  strokes: DrawStroke[];
  pointsIn: number;
  baseMs: number;
  addMs: number;
  spentMs: number;
  how: Run['how'];
  drawMs: number;
  result: DrawSoloResult | null;
}
function stateOf(run: Run, now = Date.now()): State {
  return {
    v: 1,
    seq: run.seq,
    tries: run.tries,
    voids: run.voids,
    model: run.model,
    phase: run.phase,
    n: run.n,
    wordId: run.word.id,
    rerolls: run.rerolls,
    used: run.used,
    stage: run.stage,
    win: run.win,
    lives: run.lives,
    score: run.score,
    passed: run.passed,
    rules: run.rules,
    count: run.count,
    here: run.here,
    strokes: run.strokes,
    pointsIn: run.pointsIn,
    baseMs: run.baseMs,
    addMs: run.addMs,
    spentMs: run.phase === 'held' ? run.spentMs : Math.max(0, Math.min(now, run.endsAt) - run.startedAt),
    how: run.how,
    drawMs: run.drawMs,
    result: run.result,
  };
}
/** 지금 모습(또는 곧 될 모습 next)을 굳힌다 — 번호가 하나 커진다 */
function snap(run: Run, next: Partial<Run> = {}): { state: State; score: number; passed: number; stage: number } {
  run.seq += 1;
  return { state: JSON.parse(JSON.stringify(stateOf({ ...run, ...next }))) as State, ...sumOf(run) };
}
function save(run: Run): void {
  if (run.saveTimer) clearTimeout(run.saveTimer);
  run.saveTimer = null;
  // 값을 치르는 중이면 그 거래가 적는다(여기서 적으면 아이템이 빠진 모습이 뒤에 남는다) — 끝나면 다시 적는다
  if (run.over || run.phase === 'end' || run.buying) return;
  const s = snap(run); // 쓰기는 줄을 선다
  void persist(run, '판 저장', () => saveState(run.id, s));
}
/** 그림이 바뀌었다 — 몇 초에 한 번만 쓴다 */
function saveSoon(run: Run): void {
  run.touched = Date.now();
  run.saveTimer ??= setTimeout(() => {
    run.saveTimer = null;
    if (live(run) && run.phase === 'draw') save(run);
  }, TUNE.SAVE_MS);
}

// ─────────────────────────────────────────────────────────────────────────────
// 시작 · 다음 그림
// ─────────────────────────────────────────────────────────────────────────────
/** 한 장 값이 없나 — 아직 못 셌으면(달이 바뀜 · 방금 켬) 세고 다시 본다 */
async function shutNow(fresh: boolean): Promise<boolean> {
  const look = () => (fresh ? shutFor(TUNE.NEXT_USD) : spentOut(Date.now(), TUNE.NEXT_USD));
  if (fresh && look() === 'wait') await loadMoney();
  return look() !== null;
}

/** 새 판(이미 있으면 그 판을 붙인다) — 거절이면 까닭 글 */
export async function startDrawSolo(socket: Socket, accountId: string, site: string | null): Promise<string | null> {
  if (draining) return '서버를 다시 켜는 중이에요. 잠시 뒤 다시 해 주세요.';
  const old = runs.get(accountId);
  if (old && (old.phase === 'end' || old.over)) {
    await old.ending; // 끝 기록이 들어간 뒤에 — 아니면 DB 에서 그 판이 되살아난다
    drop(old);
  }
  if (await attachDrawSolo(socket, accountId)) return null;
  if (busy.has(accountId)) return '잠시 뒤 다시 해 주세요.';
  if ((cooling.get(accountId) ?? 0) > Date.now()) return '지금은 그림을 볼 수 없어요. 몇 분 뒤 다시 해 주세요.';
  cooling.delete(accountId);
  busy.add(accountId);
  try {
    const [set, who] = await Promise.all([reloadDrawSolo(), whoIs(accountId)]);
    if (!who || !drawJudge() || !drawSoloAllowed(set, who) || (await shutNow(true))) return DRAW_SOLO_CLOSED;
    if (!starts.hit(accountId)) return `한 시간에 ${TUNE.RUNS_PER_HOUR}판까지예요. 잠시 뒤 다시 해 주세요.`;
    const { open: _o, ownerId: _i, model, ...rules } = set;
    const seen = await seenWords(accountId);
    const id = await insertRun({ accountId, rules, device: deviceOf(accountId), site });
    if (!id) return '잠시 뒤 다시 해 주세요.';
    const run: Run = {
      ...newSheet(),
      id, accountId, socketId: socket.connected ? socket.id : null, rules, model, phase: 'draw', n: 0, word: pickWord(1, [], seen), rerolls: 0, used: [], seen,
      stage: 1, win: 0, lives: rules.lives, score: 0, passed: 0, count: { change: 0, time: 0 }, here: [],
      startedAt: 0, endsAt: 0, baseMs: 0, addMs: 0, spentMs: 0, how: 'button', drawMs: 0, again: false, result: null, over: false, pics: [], end: null, ending: null,
      buying: null, handed: false, tries: 0, voids: 0, seq: 0, timer: null, saveTimer: null, io: Promise.resolve(), touched: Date.now(),
    };
    runs.set(accountId, run);
    paces.add(accountId);
    newPicture(run);
    return null;
  } catch (err) {
    logErr('[drawsolo] ★ 판 시작 실패:', err);
    return '지금은 시작할 수 없어요. 잠시 뒤 다시 해 주세요.';
  } finally {
    busy.delete(accountId);
  }
}

function deal(run: Run, word: Word): void {
  run.word = word;
  run.used.push(word.id);
  run.seen.set(word.id, (run.seen.get(word.id) ?? 0) + 1); // 보여 준 때 센다 — 바꿔 버린 것 · 그리다 그만둔 것도
  run.baseMs = run.rules.seconds[run.stage - 1]! * 1000;
  run.addMs = 0;
  run.startedAt = Date.now();
  run.endsAt = run.startedAt + run.baseMs;
  arm(run);
}
/** 시간 끝 시계(더하면 다시 건다) */
function arm(run: Run): void {
  if (run.timer) clearTimeout(run.timer);
  run.timer = setTimeout(() => timeUp(run), Math.max(0, run.endsAt - Date.now()) + TUNE.GRACE_MS);
}
function timeUp(run: Run): void {
  // 마감 전에 받은 구매가 아직 치러지는 중이다 — 그것부터(시간을 샀으면 새 시계가 걸려 있다)
  if (run.buying) return void run.buying.then(() => timeUp(run));
  if (Date.now() >= run.endsAt) finish(run, 'time');
}
function newPicture(run: Run): void {
  Object.assign(run, newSheet());
  run.n += 1;
  run.phase = 'draw';
  run.rerolls = 0;
  run.here = [];
  run.tries = 0;
  run.result = null;
  run.again = false;
  deal(run, pickWord(run.stage, run.used, run.seen));
  save(run);
  tell(run);
}

/** [다음] — 결과를 다 봤다. 목숨을 다 썼으면 끝 화면으로 */
export async function drawSoloNext(accountId: string, runId: string | null, n: number): Promise<void> {
  const run = runs.get(accountId);
  if (!run || run.id !== runId || run.phase !== 'result' || run.n !== n || draining) return;
  run.touched = Date.now();
  if (run.over) return endRun(run, 'lives');
  if (run.voids >= TUNE.VOIDS || paces.full(accountId) || (await shutNow(false))) return endRun(run, 'closed');
  if (!live(run) || run.phase !== 'result' || run.n !== n) return;
  paces.add(accountId);
  newPicture(run);
}

// ─────────────────────────────────────────────────────────────────────────────
// 그리기 · 아이템
// ─────────────────────────────────────────────────────────────────────────────
function drawing(accountId: string, at: At): Run | null {
  const run = runs.get(accountId);
  return run && run.phase === 'draw' && !run.handed && same(run, at) && Date.now() <= run.endsAt + TUNE.GRACE_MS ? run : null;
}
const did = (run: Run, ok: boolean): boolean => {
  if (ok) saveSoon(run);
  return ok;
};
/** at = 그 선을 긋기 시작한 그림(지난 그림 · 바꾸기 전 제시어의 선은 새 그림에 섞지 않는다) */
export function drawSoloStroke(accountId: string, at: At, p: { id: string; color: unknown; width: unknown; pts: unknown }): boolean {
  const run = drawing(accountId, at);
  return !!run && did(run, sheetStroke(run, send(run), p));
}
export function drawSoloSheet(accountId: string, at: At, what: 'undo' | 'redo' | 'clear' | { id: string; x: unknown; y: unknown; color: unknown }): boolean {
  const run = drawing(accountId, at);
  if (!run) return false;
  if (typeof what === 'object') return did(run, sheetFill(run, send(run), what));
  if (what === 'clear') {
    sheetClear(run, send(run));
    return did(run, true);
  }
  return did(run, what === 'undo' ? sheetUndo(run, send(run)) : sheetRedo(run, send(run)));
}

/**
 * 아이템 — 성공이면 남은 포인트 · 아니면 까닭 글('' = 조용히). left = 누를 때 화면에 보이던 남은 횟수(다시 보낸 같은 구매를 거른다)
 *   ★ R182 — 값을 빼는 거래가 "아이템이 든 판"까지 같이 적는다: 직후에 서버가 죽어도 값만 나가는 일이 없다. 치르는 동안 저장 · 제출 · 시간 끝은 기다린다.
 */
export async function drawSoloItem(accountId: string, at: At, kind: DrawSoloItem, left: number | null = null): Promise<{ error: string } | { balance: number | null }> {
  const run = runs.get(accountId);
  const ok = () => !!run && live(run) && run.phase === 'draw' && same(run, at) && Date.now() < run.endsAt && !draining;
  if (!run || !ok() || run.buying || run.handed) return { error: '' };
  const { rules: k } = run, now = Date.now();
  const [max, price] = kind === 'change' ? [k.changeMax, k.changePrice] : [k.timeMax, k.timePrice];
  if (left !== null && left !== max - run.count[kind]) return { error: '' };
  if (run.count[kind] >= max) return { error: '이 판에서는 다 썼어요' };
  const used: Used = { kind, at: now - run.startedAt, ...(kind === 'change' ? { from: run.word.word } : {}), spendId: null };
  const word = kind === 'change' ? pickWord(run.stage, run.used, run.seen) : run.word;
  const base = { count: { ...run.count, [kind]: run.count[kind] + 1 }, here: [...run.here, used] };
  const next: Partial<Run> = kind === 'time'
    ? { ...base, addMs: run.addMs + k.timeSec * 1000, endsAt: run.endsAt + k.timeSec * 1000 }
    : { ...base, rerolls: run.rerolls + 1, word, used: [...run.used, word.id], addMs: 0, startedAt: now, endsAt: now + run.baseMs, strokes: [] };
  let free = () => undefined as void, balance: number | null = null, paid = false;
  run.buying = new Promise<void>((r) => (free = r));
  try {
    if (price > 0) {
      const r = await spendPoints(accountId, price, 'drawsolo-item', `drawsolo:${run.id}:${run.n}:${kind}:${base.count[kind]}`, ok, (client, spendId) => {
        used.spendId = spendId;
        return saveStateIn(client, run.id, snap(run, next)); // 그 사이 그은 선까지 든 지금 모습
      });
      if (!r.ok) return { error: r.reason === 'insufficient' ? '포인트가 모자라요' : r.reason === 'stale' ? '' : '지금은 쓸 수 없어요. 잠시 뒤 다시 해 주세요.' };
      balance = r.balance;
    }
    paid = true;
    Object.assign(run, base);
    if (kind === 'time') {
      Object.assign(run, { addMs: next.addMs, endsAt: next.endsAt });
      arm(run);
    } else {
      run.rerolls += 1;
      sheetFresh(run, send(run));
      deal(run, word);
    }
    return { balance };
  } finally {
    run.buying = null;
    save(run);
    if (paid) tell(run);
    free();
  }
}
/** 우리 탓으로 없던 일이 된 그림에 쓴 아이템은 돌려준다(값 · 횟수) → 지울 쓴 줄들 */
function refund(run: Run): string[] {
  for (const u of run.here) run.count[u.kind] = Math.max(0, run.count[u.kind] - 1);
  const ids = run.here.flatMap((u) => u.spendId ?? []);
  run.here = [];
  return ids;
}

/** [제출] · auto = 화면이 시간 끝을 먼저 알고 낸 것. 그린 시간은 서버가 받은 때까지다 */
export function drawSoloSubmit(accountId: string, at: At, auto: boolean): void {
  const run = drawing(accountId, at), now = Date.now();
  if (!run) return;
  const hand = (): void => {
    if (!live(run) || !same(run, at)) return; // 먼저 온 구매가 제시어를 바꿨다
    if (auto && now < run.endsAt - 1_000) return; // 화면의 시계가 어긋났다(또는 시간을 샀다) — 서버 시계까지 그린다
    finish(run, auto || now >= run.endsAt ? 'time' : 'button', now);
  };
  if (!run.buying) return hand();
  // 받은 차례대로 — 앞선 구매가 끝난 뒤에 낸다. 그 사이의 선은 받지 않는다
  run.handed = true;
  void run.buying.then(() => {
    run.handed = false;
    hand();
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 판정
// ─────────────────────────────────────────────────────────────────────────────
function finish(run: Run, how: 'button' | 'time', at = Date.now()): void {
  if (!live(run) || run.phase !== 'draw') return;
  if (run.timer) clearTimeout(run.timer);
  run.timer = null;
  run.phase = 'judge';
  run.how = how;
  run.drawMs = how === 'time' ? run.baseMs + run.addMs : Math.max(0, Math.min(at - run.startedAt, run.baseMs + run.addMs));
  run.hist = [];
  run.redo = [];
  tell(run);
  judging(run); // 저장은 여기서 — 묻기 전에
}
const judging = (run: Run): void => void judge(run).catch((err) => logErr('[drawsolo] ★ 판정 처리 중 오류:', err));

interface Verdict {
  why: DrawSoloResult['why'];
  guesses: DrawSoloResult['guesses'];
  letters: { read: string; kind: string; by: string; out: boolean; why?: string } | null;
}
async function ask(run: Run, png: Buffer, got: { look: Look | null }, cost: Cost): Promise<Verdict> {
  const j = drawJudge();
  if (!j) throw new BotStop('key');
  // 받아 둔 첫 답은 다시 묻지 않는다(둘째 물음만 실패했을 때)
  const a = (got.look ??= await j.look(png, run.model, cost));
  if (!a) throw new Error('답의 꼴이 다름');
  const w = run.word;
  const guesses = a.guess.map((text) => ({ text, ok: isAnswer(w, text) }));
  const hit = guesses.some((g) => g.ok);
  let letters: Verdict['letters'] = null;
  if (a.read) {
    letters = { read: a.read, kind: a.kind, by: '', out: false };
    if (tells(a.read, [w.word, ...w.ok], w.en)) Object.assign(letters, { by: '답을 씀', out: true });
    else if (!hasLetters(a.read, a.kind)) letters.by = '기호';
    else if (!hit) letters.by = '안 물음'; // 그림만으로 이미 탈락 — 물어도 결과가 같다
    else {
      const l = await j.letters(w.word, a.read, run.model, cost);
      if (!l) throw new Error('둘째 답의 꼴이 다름');
      Object.assign(letters, { by: 'AI', out: l.is === '꼼수', why: l.why });
    }
  }
  return { why: letters?.out ? 'letters' : hit ? null : 'miss', guesses, letters };
}

/** 앞의 쓰기가 끝나기를(오래는 아니고) 기다린다 */
async function saved(run: Run): Promise<void> {
  let t: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([run.io, new Promise((r) => (t = setTimeout(r, TUNE.SAVED_MS)))]);
  clearTimeout(t);
}
async function judge(run: Run): Promise<void> {
  const n = run.n, t0 = Date.now(), cost = noCost(), got: { look: Look | null } = { look: null };
  const here = () => live(run) && run.phase === 'judge' && run.n === n;
  let v: Verdict | null = null, png: Buffer | null = null;
  while (run.tries < TUNE.TRIES && !v) {
    // 낸 그림과 "몇 번째로 묻는다"를 먼저 적는다
    run.tries += 1;
    save(run);
    try {
      if (!png) {
        const p = await sheetPicture(run.strokes, TUNE.PIC);
        if (p.blank) {
          v = { why: 'blank', guesses: [], letters: null };
          break;
        }
        png = p.png;
      }
      await saved(run);
      if (!here()) return;
      if (await shutNow(false)) throw new BotStop('cap');
      v = await ask(run, png, got, cost);
    } catch (err) {
      if (!here()) return;
      if (err instanceof BotStop) {
        logLine('drawsolo', '더 부를 수 없어 판을 끝냄', { run: run.id, n, why: err.message });
        for (const id of refund(run)) void persist(run, '아이템 돌려주기', () => setSpendAmount(id, 0));
        return endRun(run, 'closed');
      }
      logLine('drawsolo', '판정을 못 받음', { run: run.id, n, turn: run.tries, why: (err as Error)?.message });
      if (run.tries < TUNE.TRIES) {
        run.again = true;
        tell(run);
        await new Promise((r) => setTimeout(r, TUNE.AGAIN_MS));
        if (!here()) return;
      }
    }
  }
  if (here()) settle(run, v ?? { why: 'void', guesses: [], letters: null }, cost, Date.now() - t0);
}

function settle(run: Run, v: Verdict, cost: Cost, ms: number): void {
  const { rules: k } = run, stage = run.stage;
  const pass = v.why === null;
  const bonus = pass && k.bonus > 0 && run.how === 'button' && run.addMs === 0 && run.drawMs < drawSoloBonusMs(run.baseMs / 1000, k.bonusPct);
  const points = pass ? k.pass + (bonus ? k.bonus : 0) : 0;
  const items = run.here.map(({ kind, at, from }) => ({ kind, at, ...(from ? { from } : {}) }));
  let up: number | null = null, back: string[] = [];
  if (pass) {
    run.passed += 1;
    run.score += points;
    run.win += 1;
    if (run.win >= k.need && run.stage < DRAW_SOLO_STAGES) {
      up = run.stage += 1;
      run.win = 0;
    }
  } else if (v.why === 'void') back = refund(run);
  else run.lives -= 1;
  run.voids = v.why === 'void' ? run.voids + 1 : 0;
  if (run.voids >= TUNE.VOIDS) cooling.set(run.accountId, Date.now() + TUNE.COOL_MS);
  run.over = run.lives <= 0;
  const result: DrawSoloResult = {
    pass,
    why: v.why,
    guesses: v.why === 'letters' ? v.guesses.map((g) => ({ ...g, ok: false })) : v.guesses,
    read: v.why === 'letters' ? (v.letters?.read ?? null) : null,
    bonus,
    points,
    up,
    reported: null,
  };
  run.result = result;
  run.again = false;
  run.phase = 'result';
  run.touched = Date.now();
  const thumb = drawThumb(run.strokes, DRAW.KING_GRID);
  if (v.why !== 'void') run.pics.push({ ...result, n: run.n, word: run.word.word, ops: thumb });
  const { usd, ...tokens } = cost;
  const row: PicRow = {
    runId: run.id, n: run.n, wordId: run.word.id, word: run.word.word, stage, limitMs: run.baseMs + run.addMs, drawMs: run.drawMs, how: run.how, strokes: run.strokes.length,
    ops: packed(run.strokes, thumb), pass, why: v.why, guesses: v.guesses, letters: v.letters, bonus, points,
    items, tokens: cost.calls ? tokens : null, usd, judgeMs: cost.calls ? ms : null,
  };
  if (run.saveTimer) clearTimeout(run.saveTimer);
  run.saveTimer = null;
  const s = snap(run);
  void persist(run, '그림 기록', () => insertPic(row, s, back));
  // 목숨을 다 썼으면 결과를 보는 동안 이미 기록은 들어간다(여기서 창을 닫아도 최고 점수가 남는다)
  if (run.over) void close(run, 'lives');
  tell(run);
}
/** 남길 그림 — 작은 그림이 그래도 크면 격자를 반으로 */
function packed(strokes: readonly DrawStroke[], thumb: DrawThumbOp[]): string | null {
  if (!strokes.length) return null;
  const s = JSON.stringify({ grid: DRAW.KING_GRID, ops: thumb });
  if (s.length <= TUNE.SAVE_MAX) return s;
  const half = JSON.stringify({ grid: DRAW.KING_GRID / 2, ops: drawThumb(strokes, DRAW.KING_GRID / 2) });
  return half.length <= TUNE.SAVE_MAX ? half : null;
}

// ─────────────────────────────────────────────────────────────────────────────
// 끝
// ─────────────────────────────────────────────────────────────────────────────
/** 판 끝 기록(한 번) → run.end */
function close(run: Run, reason: DrawSoloEnd['reason']): Promise<void> {
  return (run.ending ??= (async () => {
    if (run.saveTimer) clearTimeout(run.saveTimer);
    run.saveTimer = null;
    let r: { best: number; before: number } | null = null;
    await persist(run, '판 끝 기록', async () => (r = await finishRun(run.id, run.accountId, reason, sumOf(run))));
    const got = r as { best: number; before: number } | null;
    run.end = { ...sumOf(run), best: got?.best ?? run.score, record: got !== null && run.score > got.before, reason, pics: run.pics };
    logLine('drawsolo', '판 끝', { run: run.id, reason, score: run.score, passed: run.passed, stage: run.stage });
  })());
}
async function endRun(run: Run, reason: DrawSoloEnd['reason']): Promise<void> {
  if (!live(run) || run.phase === 'end') return;
  if (run.timer) clearTimeout(run.timer);
  run.timer = null;
  run.over = true;
  await close(run, reason);
  if (!live(run)) return;
  run.phase = 'end';
  run.touched = Date.now();
  tell(run);
}
/** 그만하기 — 지금 그림은 세지 않고 지금까지의 점수로 끝 */
export async function drawSoloQuit(accountId: string): Promise<boolean> {
  const run = runs.get(accountId);
  if (!run) return false;
  while (run.buying) await run.buying;
  await endRun(run, run.over ? 'lives' : 'quit');
  return true;
}
function drop(run: Run): void {
  if (run.timer) clearTimeout(run.timer);
  if (run.saveTimer) clearTimeout(run.saveTimer);
  run.timer = run.saveTimer = null;
  if (live(run)) runs.delete(run.accountId);
}
/** 끝 화면을 닫았다 */
export function drawSoloClose(accountId: string): void {
  const run = runs.get(accountId);
  if (run?.phase === 'end') drop(run);
}

/** 제보 — 결과 화면(지금 그림) · 끝 화면. 되면 null */
export async function drawSoloReport(accountId: string, runId: string | null, n: number, text: string, device: unknown): Promise<string | null> {
  const run = runs.get(accountId);
  const pic = run?.pics.find((p) => p.n === n);
  if (!run || run.id !== runId || !pic || pic.pass) return '제보할 그림이 없어요';
  // 그림 기록이 아직 쓰는 중이면 그 뒤에
  await run.io;
  if (!(await reportPic({ accountId, runId: run.id, n, text, device }))) return '제보를 못 보냈어요. 잠시 뒤 다시 해 주세요';
  pic.reported = text;
  if (run.result && run.n === n) run.result = { ...run.result, reported: text };
  if (run.phase !== 'draw') tell(run);
  return null;
}

// ─────────────────────────────────────────────────────────────────────────────
// 붙기 · 끊김 · 서버가 꺼지고 켜짐
// ─────────────────────────────────────────────────────────────────────────────
/** 이 소켓에 판을 붙이고 지금 모습을 보낸다 — 메모리에 없으면 DB 에서 되살린다. 판이 없으면 false */
export async function attachDrawSolo(socket: Socket, accountId: string): Promise<boolean> {
  const run = runs.get(accountId) ?? (await restore(accountId));
  if (!run || !live(run)) return false;
  if (!socket.connected) return true;
  run.socketId = socket.id;
  run.touched = Date.now();
  tell(run);
  return true;
}
export function drawSoloDisconnected(accountId: string, socketId: string): void {
  const run = runs.get(accountId);
  if (!run || run.socketId !== socketId) return;
  run.socketId = null;
  run.touched = Date.now();
  // 끝 화면을 보다 나갔다 — 새로고침이면 곧 돌아온다
  if (run.phase === 'end' || run.over) setTimeout(() => run.socketId === null && drop(run), TUNE.IDLE_MS).unref();
}
/** 멈춘 판(서버가 다시 켜짐)을 이어 그린다 */
export function drawSoloResume(accountId: string, runId: string | null): void {
  const run = runs.get(accountId);
  if (!run || run.id !== runId || run.phase !== 'held' || draining) return;
  run.phase = 'draw';
  run.startedAt = Date.now() - run.spentMs;
  run.endsAt = run.startedAt + run.baseMs + run.addMs;
  arm(run);
  save(run);
  tell(run);
}

function restore(accountId: string): Promise<Run | null> {
  const doing = restoring.get(accountId);
  if (doing) return doing;
  if (draining || busy.has(accountId)) return Promise.resolve(null);
  const p = restoreFromDb(accountId)
    .catch((err) => (logErr('[drawsolo] ★ 판 되살리기 실패:', err), null))
    .finally(() => restoring.delete(accountId));
  restoring.set(accountId, p);
  return p;
}
async function restoreFromDb(accountId: string): Promise<Run | null> {
  const row = await readOpenRun(accountId);
  if (!row) return runs.get(accountId) ?? null;
  const st = row.state as State | null;
  const word = st?.v === 1 ? wordById(st.wordId) : undefined;
  if (!st || !word) {
    // 첫 저장도 못 하고 죽은 판 · 낱말 자료가 바뀐 판 — 적힌 점수 그대로 닫는다
    await finishRun(row.id, accountId, 'quit', { score: st?.score ?? 0, passed: st?.passed ?? 0, stage: st?.stage ?? 1 });
    return null;
  }
  const [seen, pics] = await Promise.all([seenWords(accountId), readPics(row.id)]);
  if (runs.has(accountId)) return runs.get(accountId)!;
  const phase: DrawSoloPhase = st.phase === 'judge' || st.phase === 'result' ? st.phase : 'held';
  const startedAt = Date.now() - st.spentMs;
  const run: Run = {
    ...newSheet(),
    ...st,
    strokes: st.strokes,
    // 되돌리기는 남은 획마다 하나씩(지운 것 · 다시 실행은 잃는다)
    hist: phase === 'held' ? st.strokes.map((s) => ({ t: 'op' as const, id: s.id })) : [],
    id: row.id,
    accountId,
    socketId: null,
    phase,
    word,
    seen,
    startedAt,
    endsAt: startedAt + st.baseMs + st.addMs,
    // R182 앞의 저장에는 없던 칸
    seq: st.seq ?? 0,
    tries: st.tries ?? 0,
    voids: st.voids ?? 0,
    again: false,
    over: phase === 'result' && st.lives <= 0,
    pics: pics.filter((p) => p.why !== 'void').map((p) => ({ n: p.n, word: p.word, pass: p.pass, why: p.why, guesses: p.why === 'letters' ? p.guesses.map((g) => ({ ...g, ok: false })) : p.guesses, read: p.read, bonus: p.bonus, points: p.points, up: null, reported: p.reported, ops: (p.ops?.ops ?? []) as DrawThumbOp[] })),
    end: null,
    ending: null,
    buying: null,
    handed: false,
    timer: null,
    saveTimer: null,
    io: Promise.resolve(),
    touched: Date.now(),
  };
  runs.set(accountId, run);
  logLine('drawsolo', '판을 되살림', { run: run.id, n: run.n, phase, score: run.score });
  if (phase === 'judge') judging(run);
  if (run.over) void close(run, 'lives'); // 마지막 판정은 적혔는데 끝 기록을 못 한 판
  return run;
}

/** 서버가 꺼진다 — 그리는 판은 멈춰 저장하고(남은 시간까지) 판정 중인 것은 답이 오거나 시간이 될 때까지 기다린다(못 받으면 켜진 뒤 다시 묻는다) */
export async function drainDrawSolo(maxMs: number): Promise<{ held: number; left: number }> {
  draining = true;
  const until = Date.now() + maxMs;
  let held = 0;
  const freeze = () => {
    for (const run of runs.values()) {
      if (run.phase !== 'draw' || run.buying) continue;
      if (run.timer) clearTimeout(run.timer);
      run.timer = null;
      run.spentMs = Math.max(0, Math.min(Date.now(), run.endsAt) - run.startedAt);
      run.phase = 'held';
      held += 1;
      save(run);
      tell(run);
    }
  };
  freeze();
  while (Date.now() < until && (busy.size > 0 || [...runs.values()].some((r) => r.phase === 'judge' || r.buying))) await new Promise((r) => setTimeout(r, 50));
  freeze();
  return { held, left: await settlePersists(Math.max(0, until - Date.now())) };
}

/** 시험 전용 */
export function resetDrawSoloForTest(): void {
  for (const r of [...runs.values()]) drop(r);
  runs.clear();
  busy.clear();
  cooling.clear();
  starts = new WindowCounter(60 * 60_000, TUNE.RUNS_PER_HOUR);
  paces = new WindowCounter(60 * 60_000, TUNE.PICS_PER_HOUR);
  restoring.clear();
  draining = false;
}
export const drawSoloRunForTest = (accountId: string): Run | undefined => runs.get(accountId);
