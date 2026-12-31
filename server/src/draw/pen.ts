// =============================================================================
// ★★★ R179 — 도담의 손: 모양(중요한 점 몇 개)을 사람이 긋는 획으로 바꿔 시각에 맞춰 흘려 보낸다
//   긋는 모양 · 빠르기 · 쉬는 틈 = bot/hand.ts(시험판 그대로) · 순서(끼워 그리기 · 먼저 그리기 · 안 그리기 · 지우기)와 "잘못 긋고 되돌리기"도 시험판 화면(index.html)의 규칙 그대로.
//   게임을 모른다 — 살아 있는지(alive)와 긋는 길(Board)만 받는다. 방마다 하나 · 차례마다 새로 · 차례가 끝나면 다음 걸음에서 멈춘다.
// =============================================================================

import { COLORS, gap, newHand, skill, stroke } from '../bot/hand.js';
import type { Warp } from './raster.js';

/** 모양 하나(cleanShape 를 지난 것) */
export interface Shape {
  n: string;
  k: 'curve' | 'corner' | 'oval';
  p?: [number, number][];
  o?: [number, number, number, number];
  z?: 1;
  c: string;
  w: number;
  f?: string;
  /** 처음 그림을 다 낸 뒤에 덧그린 것 */
  live?: 1;
}
export interface Board {
  /** 획의 점 조각(격자 정수 [x, y, …]) */
  stroke(id: string, color: string, width: number, pts: number[]): boolean;
  undo(): void;
  clear(): void;
  /** 닫힌 모양을 칠할 자리(없으면 []) */
  seeds(outline: [number, number][]): Promise<[number, number][]>;
  fill(id: string, x: number, y: number, color: string): void;
}

const COL = COLORS as Record<string, string>;
const WIDTHS = [2, 4, 8, 14, 24];
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const cl = (v: number) => Math.max(0, Math.min(1000, v));
/** 머리가 낸 모양 검사 — 쓸 수 없으면 null */
export function cleanShape(s: Record<string, unknown>): Shape | null {
  const base = { n: String(typeof s.n === 'string' && s.n ? s.n : '선').slice(0, 20), c: typeof s.c === 'string' && Object.hasOwn(COL, s.c) ? s.c : '검정', w: WIDTHS.includes(s.w as number) ? (s.w as number) : 4 };
  let out: Shape;
  if (Array.isArray(s.o) && s.o.length === 4 && s.o.every(num)) {
    const [x, y, a, b] = s.o as number[];
    const r = (v: number) => Math.max(5, Math.min(700, Math.abs(v)));
    out = { ...base, k: 'oval', o: [cl(x!), cl(y!), r(a!), r(b!)], z: 1 };
  } else {
    if (!Array.isArray(s.p)) return null;
    const p = s.p.filter((q): q is number[] => Array.isArray(q) && num(q[0]) && num(q[1])).slice(0, 40).map((q): [number, number] => [cl(q[0]!), cl(q[1]!)]);
    if (p.length < 2) return null;
    out = { ...base, k: s.k === 'corner' ? 'corner' : 'curve', p, ...(s.z && p.length > 2 ? { z: 1 as const } : {}) };
  }
  if (out.z && typeof s.f === 'string' && Object.hasOwn(COL, s.f)) out.f = s.f;
  return out;
}

type Item = { t: 'draw'; s: Shape } | { t: 'clear' };
interface Piece { pts: [number, number][]; ms: number[]; wait?: number }

const STEP_MS = 50;
/** 시험판 그림판의 붓(굵기 × 1.25) */
const PEN_K = 1.25;
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export class Pen {
  private q: Item[] = [];
  private h = newHand();
  private n = 0;
  private ids = 0;
  /** 손이 빈 때(그리는 중이면 null) */
  idleSince: number | null = Date.now();
  drawn: string[] = [];

  constructor(
    private tag: string,
    private alive: () => boolean,
    private board: Board,
  ) {
    void this.loop();
  }
  get warp(): Warp {
    return this.h as unknown as Warp;
  }
  /** 아직 못 그린 모양 이름 */
  get waiting(): string[] {
    return this.q.flatMap((e) => (e.t === 'draw' ? [e.s.n] : []));
  }
  /** 이번 차례의 손버릇(머리가 정함 — 없으면 보통) */
  tune(o: { shake: number; speed: number; skill: number }): void {
    this.h.wobble *= o.shake;
    this.h.speed *= o.speed;
    skill(this.h, o.skill);
  }
  add(s: Shape): void {
    if (s.live && !this.q.some((x) => x.t === 'clear')) {
      let i = 0;
      const last = this.q.findLastIndex((x) => x.t === 'draw' && x.s.live);
      i = last >= 0 ? last + 1 : Math.min(3, this.q.length);
      this.q.splice(i, 0, { t: 'draw', s });
    } else this.q.push({ t: 'draw', s });
  }
  clear(): void {
    this.q = [{ t: 'clear' }];
  }
  /** 이것부터 / 이것은 안 그린다 */
  move(name: string, how: 'next' | 'skip'): void {
    const i = this.q.findIndex((x) => x.t === 'draw' && x.s.n === name);
    if (i < 0) return;
    const [x] = this.q.splice(i, 1);
    if (how === 'next') this.q.unshift(x!);
  }

  private async rest(ms: number): Promise<void> {
    const until = Date.now() + ms;
    while (this.alive() && Date.now() < until) await sleep(Math.min(STEP_MS, Math.max(1, until - Date.now())));
  }
  private async loop(): Promise<void> {
    await sleep(0);
    while (this.alive()) {
      const e = this.q.shift();
      if (!e) {
        this.idleSince ??= Date.now();
        await sleep(STEP_MS);
        continue;
      }
      this.idleSince = null;
      if (e.t === 'clear') {
        await this.rest(500);
        if (this.alive()) this.board.clear();
        this.drawn = [];
      } else {
        await this.shape(e.s);
        this.drawn.push(e.s.n);
      }
    }
  }
  private async line(k: Piece, s: Shape, to = 1): Promise<void> {
    const n = Math.floor(k.pts.length * to), t0 = Date.now(), id = `${this.tag}-${(this.ids += 1)}`;
    for (let i = 0; i < n && this.alive(); ) {
      await sleep(STEP_MS);
      if (!this.alive()) return;
      const t = Date.now() - t0;
      let j = i;
      while (j < n && k.ms[j]! <= t) j += 1;
      if (j > i) {
        if (!this.board.stroke(id, COL[s.c]!, s.w * PEN_K, k.pts.slice(i, j).flatMap(([x, y]) => [Math.round(x), Math.round(y)]))) return;
        i = j;
      }
    }
    this.h.at = k.pts[Math.max(0, n - 1)]!;
  }
  private async shape(s: Shape): Promise<void> {
    const h = this.h;
    const k = stroke(s, h) as Piece & { size: number; parts?: Piece[]; touch?: boolean };
    if (k.pts.length < 2 || ![...k.pts.flat(), ...k.ms].every(Number.isFinite)) return;
    const ps = k.parts ?? [k];
    await this.rest(gap(s, ps[0]!.pts[0], h));
    await this.rest(25 + Math.random() * 90);
    if (!this.alive()) return;
    if (h.undoLeft && (!k.parts || k.touch) && !s.live && this.n > 1 && k.size > 120 && !s.f && Math.random() < 0.35) {
      h.undoLeft = 0;
      await this.line(stroke(s, h, 3), s, 0.3 + Math.random() * 0.35);
      await this.rest(250 + Math.random() * 350);
      if (!this.alive()) return;
      this.board.undo();
      await this.rest(350 + Math.random() * 400);
    }
    for (const p of ps) {
      if (p.wait) await this.rest(p.wait);
      if (!this.alive()) return;
      await this.line(p, s);
    }
    this.n += 1;
    if (!s.f || !this.alive()) return;
    const seeds = await this.board.seeds(k.pts).catch(() => []);
    if (!seeds.length) return;
    await this.rest(960 + Math.random() * 860);
    for (const [x, y] of seeds) if (this.alive()) this.board.fill(`${this.tag}-${(this.ids += 1)}`, x, y, COL[s.f]!);
    h.pen = { c: s.f, w: -1 };
  }
}
