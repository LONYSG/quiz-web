// =============================================================================
// ★★★ R180 — 도담의 귀: 새 말이 오면 싼 머리(listen)가 누구에게 한 말인지 먼저 가리고, 큰 머리를 부를 까닭이 있는지만 남긴다(게임 공통)
//   온 말(mail) → 바로 · 방에 던진 말(room) → 4.5초 뒤에도 남아 있으면 줍기 · 그 밖 → 끼고 싶은 정도(itch)와 오늘의 문턱 · 말수 · 마지막으로 말한 때로 주사위
//   수와 식은 시험판 그대로(server.mjs peek). 사람을 가리지 않는다 — 방장 · 그리는 사람을 따로 대접하지 않는다(찬종 12-29).
// =============================================================================

import type { BotHeard, BotLine, BotMind } from './brain.js';
import { BotStop } from './brain.js';
import { trace } from './trace.js';
import { logLine } from '../log.js';

export const EAR = { WAIT_MS: 150, TOSS_MS: 4_500, FAIL_MS: 3_000 };
const CALLED = /도담(아|이야)(?![가-힣])/;

export class Ear {
  private pending: BotLine[] = [];
  private busy = false;
  private from = 0;
  private ctl = new AbortController();
  private bar = 4.6 + Math.random() * 2;
  private room: { l: BotLine; at: number }[] = [];
  private asked = new Set<BotLine>();
  mail: BotLine[] = [];
  heart: string | null = null;
  /** 도담이 마지막으로 말한 때 */
  spokeAt: number | null = null;

  constructor(
    private id: string,
    private mind: BotMind,
    private onStop: () => void,
  ) {}

  /** 사람 말 · 소식 · 도담이 한 말 모두(앞뒤를 알아야 가린다) */
  note(l: BotLine): void {
    if (l.who && !l.own && !this.pending.some((x) => x.who && !x.own)) this.from = Math.max(this.from, Date.now() + EAR.WAIT_MS);
    this.pending.push(l);
    if (this.pending.length > 60) this.pending.shift();
  }
  close(): void {
    this.ctl.abort();
  }
  tick(now: number, scene: { word: string | null; drawer: string }): void {
    if (this.busy || now < this.from || !this.pending.some((l) => l.who && !l.own)) return;
    const lines = this.pending.splice(0), said = lines.filter((l) => l.who && !l.own);
    this.busy = true;
    let direct = 0;
    const first = (h: BotHeard) => {
      const got = said.filter((l, i) => h.me.includes(i + 1) || CALLED.test(l.x));
      direct = got.length;
      this.mail.push(...got);
      const all = said.filter((l, i) => h.all.includes(i + 1) && !got.includes(l));
      this.room.push(...all.map((l) => ({ l, at: Date.now() + EAR.TOSS_MS })));
      trace(this.id, 'heard', { ms: Date.now() - now, me: got.map((l) => `${l.who}: ${l.x}`), all: all.map((l) => `${l.who}: ${l.x}`), saw: said.length });
    };
    void this.mind.listen!({ ...scene, lines }, first, this.ctl.signal)
      .then((m) => {
        if (!m || direct) return;
        const t = Date.now(), gab = this.mind.chatty?.() ?? 5;
        const bar = this.bar + (5 - gab) * 0.9 + (gab > 7 ? 0.6 : 2.5) * Math.exp(-(t - (this.spokeAt ?? 0)) / 9_000);
        const go = Math.random() < 1 / (1 + Math.exp((bar - m.itch) / 0.8));
        trace(this.id, 'itch', { heart: m.heart, itch: m.itch, bar: Math.round(bar * 10) / 10, go });
        if (go) this.heart = m.heart;
      })
      .catch((err) => {
        if (this.ctl.signal.aborted) return;
        if (err instanceof BotStop) return this.onStop();
        // 못 들었으면 이름을 부른 말만 챙긴다
        logLine('bot', '듣기 실패', { why: (err as Error)?.message });
        if (!direct) this.mail.push(...said.filter((l) => /도담/.test(l.x) && !this.mail.includes(l)));
        this.from = Date.now() + EAR.FAIL_MS;
      })
      .finally(() => (this.busy = false));
  }
  /** 지금 큰 머리를 부를 까닭 */
  wants(now: number): 'mail' | 'heart' | 'room' | null {
    return this.mail.length ? 'mail' : this.heart !== null ? 'heart' : this.room.some((r) => r.at <= now) ? 'room' : null;
  }
  /** 가져간다(비운다) */
  take(now: number): { mail: BotLine[]; again: BotLine[]; room: BotLine[]; heart: string | null } {
    const mail = this.mail, due = this.room.filter((r) => r.at <= now).map((r) => r.l), heart = this.heart;
    this.room = this.room.filter((r) => r.at > now);
    this.mail = [];
    this.heart = null;
    return { mail, again: mail.filter((l) => this.asked.has(l)), room: due.filter((l) => !mail.includes(l)), heart };
  }
  /** 불렀는데 답을 못 받은 말 — 한 번만 다시 */
  again(l: BotLine[]): void {
    const left = l.filter((x) => !this.asked.has(x));
    for (const x of left) this.asked.add(x);
    this.mail.unshift(...left);
  }
}
