// =============================================================================
// ★★★ R180 — 도담의 귀: 새 말이 오면 싼 머리(listen)가 누구에게 한 말인지 먼저 가리고, 큰 머리를 부를 까닭이 있는지만 남긴다(게임 공통)
//   온 말(mail) → 바로 · 방에 던진 말(room) → 4.5초 뒤에도 남아 있으면 줍기 · 그 밖 → 끼고 싶은 정도(itch)와 오늘의 문턱 · 말수 · 마지막으로 말한 때로 주사위
//   수와 식은 시험판 그대로(server.mjs peek). 사람을 가리지 않는다 — 방장 · 그리는 사람을 따로 대접하지 않는다(찬종 12-29).
// =============================================================================

import type { BotHeard, BotLine, BotMind } from './brain.js';
import { bareError, BotStop } from './brain.js';
import { trace } from './trace.js';
import { logLine } from '../log.js';

/** PLAY = 놀자는 말(글 B): 이만큼 뒤에 · 문턱은 이만큼 낮게 */
export const EAR = { WAIT_MS: 150, TOSS_MS: 4_500, FAIL_MS: 3_000, PLAY_MS: 1_200, PLAY_BAR: 1.5 };
/** 이름을 부른 말 — ★ R184 "도담 …"으로 시작하는 말도(대본 시험에서 듣기가 놓쳤다) */
const CALLED = /^도담(?![가-힣])|도담(아|이야)(?![가-힣])/;
/**
 * ★ R184 — 주문한 인물의 호칭으로 시작하는 말인가: 호칭 바로 뒤에 글자가 이어지면 아니다("선장님 뭐야"는 맞고 "선장님이 아까 그랬잖아"는 아니다)
 *   방 사람 이름과 겹치는 호칭은 여기서 정하지 않고 듣기에 맡긴다
 */
export const calledBy = (x: string, calls: readonly string[], people: readonly string[]): boolean =>
  calls.some((c) => c && x.startsWith(c) && !/^[가-힣A-Za-z0-9]/.test(x.slice(c.length)) && !people.some((p) => p && (p.includes(c) || c.includes(p))));

export class Ear {
  private pending: BotLine[] = [];
  private busy = false;
  private from = 0;
  private ctl = new AbortController();
  private bar = 4.6 + Math.random() * 2;
  private room: { l: BotLine; at: number; said: number }[] = [];
  /** 놀자는 말 — at 이 비면 끼고 싶은 정도를 아직 못 들었다 */
  private plays: { l: BotLine; at: number | null }[] = [];
  private saidAt = new WeakMap<BotLine, number>();
  private friendAt = 0;
  private asked = new Set<BotLine>();
  mail: BotLine[] = [];
  heart: string | null = null;
  /** 도담이 마지막으로 말한 때 */
  spokeAt: number | null = null;

  constructor(
    private id: string,
    private mind: BotMind,
    private onStop: () => void,
    /** 지금 방 사람 이름(호칭과 겹치는지) */
    private people: () => string[] = () => [],
    /** ★ R184 — 듣기를 시작한 자리. 끝날 때 달라졌으면 늦은 멈춤으로 보고 버린다 */
    private stamp: () => unknown = () => null,
  ) {}

  /** 사람 말 · 소식 · 도담이 한 말 모두(앞뒤를 알아야 가린다) */
  note(l: BotLine): void {
    if (l.who && !l.own && !this.pending.some((x) => x.who && !x.own)) this.from = Math.max(this.from, Date.now() + EAR.WAIT_MS);
    if (l.who && !l.own) this.saidAt.set(l, (this.friendAt = Date.now()));
    this.pending.push(l);
    if (this.pending.length > 60) this.pending.shift();
  }
  close(): void {
    this.ctl.abort();
  }
  tick(now: number, scene: { word: string | null; drawer: string; scene?: string }): void {
    if (this.busy || now < this.from || !this.pending.some((l) => l.who && !l.own)) return;
    const lines = this.pending.splice(0), said = lines.filter((l) => l.who && !l.own);
    const stamp = this.stamp(), calls = this.mind.calls?.() ?? [], people = this.people();
    this.busy = true;
    let direct = 0;
    const first = (h: BotHeard) => {
      const got = said.filter((l, i) => h.me.includes(i + 1) || CALLED.test(l.x) || calledBy(l.x, calls, people));
      direct = got.length;
      this.mail.push(...got);
      const play = said.filter((l, i) => (h.play?.includes(i + 1) || (this.mind.playful && l.x.includes('도담'))) && !got.includes(l));
      this.plays.push(...play.map((l) => ({ l, at: null })));
      const all = said.filter((l, i) => h.all.includes(i + 1) && !got.includes(l) && !play.includes(l));
      this.room.push(...all.map((l) => ({ l, at: Date.now() + EAR.TOSS_MS, said: this.saidAt.get(l) ?? 0 })));
      trace(this.id, 'heard', { ms: Date.now() - now, me: got.map((l) => `${l.who}: ${l.x}`), all: all.map((l) => `${l.who}: ${l.x}`), ...(play.length ? { play: play.map((l) => `${l.who}: ${l.x}`) } : {}), saw: said.length });
    };
    void this.mind.listen!({ ...scene, lines }, first, this.ctl.signal)
      .then((m) => {
        if (!m || direct) return;
        const t = Date.now(), gab = this.mind.chatty?.() ?? 5;
        const mine = this.plays.filter((p) => p.at === null);
        const bar = this.bar - (mine.length ? EAR.PLAY_BAR : 0) + (5 - gab) * 0.9 + (gab > 7 ? 0.6 : 2.5) * Math.exp(-(t - (this.spokeAt ?? 0)) / 9_000);
        const go = Math.random() < 1 / (1 + Math.exp((bar - m.itch) / 0.8));
        trace(this.id, 'itch', { heart: m.heart, itch: m.itch, bar: Math.round(bar * 10) / 10, go });
        if (!go) return;
        if (mine.length) for (const p of mine) p.at = t + EAR.PLAY_MS;
        else this.heart = m.heart;
      })
      .catch((err) => {
        if (this.ctl.signal.aborted) return;
        if (err instanceof BotStop) return this.stamp() === stamp ? this.onStop() : undefined;
        // 못 들었으면 이름을 부른 말만 챙긴다
        logLine('bot', '듣기 실패', { why: bareError(err).message });
        if (!direct) this.mail.push(...said.filter((l) => /도담/.test(l.x) && !this.mail.includes(l)));
        this.from = Date.now() + EAR.FAIL_MS;
      })
      .finally(() => {
        this.busy = false;
        this.plays = this.plays.filter((p) => p.at !== null);
      });
  }
  /** 지금 큰 머리를 부를 까닭 */
  wants(now: number): 'mail' | 'heart' | 'play' | 'room' | null {
    // ★ R184 — 글 B: 방에 던진 말은 그사이 친구가 이어 말했으면 지나간다
    if (this.mind.playful) this.room = this.room.filter((r) => r.at > now || this.friendAt <= r.said);
    return this.mail.length ? 'mail' : this.heart !== null ? 'heart' : this.plays.some((p) => p.at !== null && p.at <= now) ? 'play' : this.room.some((r) => r.at <= now) ? 'room' : null;
  }
  /** 가져간다(비운다) */
  take(now: number): { mail: BotLine[]; again: BotLine[]; room: BotLine[]; play: BotLine[]; heart: string | null } {
    const mail = this.mail, due = this.room.filter((r) => r.at <= now).map((r) => r.l), heart = this.heart;
    const play = this.plays.filter((p) => p.at !== null && p.at <= now).map((p) => p.l);
    this.plays = this.plays.filter((p) => p.at === null || p.at > now);
    this.room = this.room.filter((r) => r.at > now);
    this.mail = [];
    this.heart = null;
    return { mail, again: mail.filter((l) => this.asked.has(l)), room: due.filter((l) => !mail.includes(l)), play, heart };
  }
  /** ★ R184 — 온 말만 가져간다(할 일을 부를 때 같이 건넨다) */
  takeMail(): BotLine[] {
    return this.mail.splice(0);
  }
  /** 불렀는데 답을 못 받은 말 — 한 번만 다시 */
  again(l: BotLine[]): void {
    const left = l.filter((x) => !this.asked.has(x));
    for (const x of left) this.asked.add(x);
    this.mail.unshift(...left);
  }
}
