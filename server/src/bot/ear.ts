// =============================================================================
// ★★★ R180 — 도담의 귀: 새 말이 오면 싼 머리(listen)가 누구에게 한 말인지 먼저 가리고, 큰 머리를 부를 까닭이 있는지만 남긴다(게임 공통)
//   온 말(mail) → 바로 · 방에 던진 말(room) → 4.5초 뒤에도 남아 있으면 줍기 · 그 밖 → 끼고 싶은 정도(itch)와 오늘의 문턱 · 말수 · 마지막으로 말한 때로 주사위
//   수와 식은 시험판 그대로(server.mjs peek). 사람을 가리지 않는다 — 방장 · 그리는 사람을 따로 대접하지 않는다(찬종 12-29).
//   ★★★ R185 — 묵지 않게:
//     · 한 사람이 이어 친 줄(JOIN_MS 안 · 사이에 다른 말이 없음)은 한 말이다. 첫 줄은 기다리지 않고 바로 듣고, 줄이 이어지면 앞줄과 함께 다시 가린다(앞의 판단을 고친다).
//     · 4.5초 틈은 말이 온 때부터 센다(듣기가 끝난 때부터가 아니다).
//     · 못 들은 줄은 한 번 더 듣는다 · 때가 지나 거둔 말(back)은 답을 못 받은 것이 아니라 아직 안 건넨 것이다(횟수로 버리지 않는다).
//   ★★★ R186 — 몰아 말하지 않게:
//     · 도담이 화면에서 먼저 보고 답한 말은 뒤늦게 가려져도 건네지 않는다(addressed — 부를 때 건네지 않았어도).
//     · 방에 던진 말은 그 뒤로 친구들 말이 몇 줄 지나갔는지 붙여 건넨다. 꺼내려던 말이 지금도 할 말인지는 손발이 내보내기 직전에 movedOn 으로 다시 본다.
//     · stir — 사람 말이 없어도 한 번 듣는다(결과가 떴을 때 낄지 말지도 평소의 길로).
// =============================================================================

import type { BotEar, BotHeard, BotLine, BotMind } from './brain.js';
import { bareError, BotStop } from './brain.js';
import { trace } from './trace.js';
import { logLine } from '../log.js';

/** PLAY = 놀자는 말(글 B): 이만큼 뒤에 · 문턱은 이만큼 낮게 */
export const EAR = { WAIT_MS: 150, TOSS_MS: 4_500, FAIL_MS: 3_000, PLAY_MS: 1_200, PLAY_BAR: 1.5, JOIN_MS: 4_000, LATE_MS: 300 };
/** 이름을 부른 말 — ★ R184 "도담 …"으로 시작하는 말도(대본 시험에서 듣기가 놓쳤다) */
const CALLED = /^도담(?![가-힣])|도담(아|이야)(?![가-힣])/;
/**
 * ★ R184 — 주문한 인물의 호칭으로 시작하는 말인가: 호칭 바로 뒤에 글자가 이어지면 아니다("선장님 뭐야"는 맞고 "선장님이 아까 그랬잖아"는 아니다)
 *   방 사람 이름과 겹치는 호칭은 여기서 정하지 않고 듣기에 맡긴다
 */
export const calledBy = (x: string, calls: readonly string[], people: readonly string[]): boolean =>
  calls.some((c) => c && x.startsWith(c) && !/^[가-힣A-Za-z0-9]/.test(x.slice(c.length)) && !people.some((p) => p && (p.includes(c) || c.includes(p))));

/** ★ R188 — 이름을 부르고 할 말까지 한 줄에 다 한 것("도담아" · "도담 넌" · "도담 네가"처럼 뒤가 더 올 말은 듣기에 맡긴다) */
const whole = (x: string): boolean => {
  const rest = x.replace(/도담(아|이야)?/, '').replace(/[^가-힣A-Za-z0-9]/g, '');
  return CALLED.test(x) && rest.length >= 2 && !/^(너|넌|너는|네가|니가|근데|그거|이거|그럼|그리고|나는|내가)$/.test(rest);
};

/** 한 사람이 이어 친 말 한 덩어리 */
interface Said {
  who: string;
  lines: BotLine[];
  at: number;
}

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
  private group = new WeakMap<BotLine, Said>();
  /** 지금 이어지고 있는 말(다른 말이 끼면 끊긴다) */
  private open: Said | null = null;
  /** 큰 머리에 건넸다(앞줄과 함께 다시 가려도 또 건네지 않는다) · 한 번 못 들어 다시 듣는 줄 */
  private given = new WeakSet<BotLine>();
  private missed = new WeakSet<BotLine>();
  /** 다시 가려 보니 도담에게 한 말이 아니다 — 거두거나 답을 못 한 부르기가 돌려놓아도 받지 않는다 */
  private notMine = new WeakSet<BotLine>();
  /** 이 말에는 이때까지 보고 답했다(뒤늦게 가려진 같은 말의 앞줄에 또 답하지 않는다) */
  private met = new WeakMap<Said, number>();
  /** 듣는 중인 줄 가운데 가장 먼저 온 사람 말 */
  private hearing: number | null = null;
  private friendAt = 0;
  /** 요즘 온 말 덩어리(사람마다 · 차례대로) */
  private groups: Said[] = [];
  private nudge = false;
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
    const now = Date.now();
    if (l.who && !l.own) {
      if (!this.pending.some((x) => x.who && !x.own)) this.from = Math.max(this.from, now + EAR.WAIT_MS);
      this.saidAt.set(l, (this.friendAt = now));
      if (this.open?.who === l.who && now - this.open.at <= EAR.JOIN_MS) {
        this.open.lines.push(l);
        this.open.at = now;
      } else {
        this.groups.push((this.open = { who: l.who, lines: [l], at: now }));
        if (this.groups.length > 40) this.groups.shift();
      }
      this.group.set(l, this.open);
      // ★ R188 — 어차피 도담에게 온 말이다: 앞 말을 듣는 중이어도 줄 세우지 않는다(실측 3.4초를 기다렸다). 듣기는 그대로 하고, 건넨 말은 다시 안 건넨다
      if (this.mind.lean && whole(l.x)) this.mail.push(l);
    } else this.open = null;
    this.pending.push(l);
    if (this.pending.length > 60) this.pending.shift();
  }
  close(): void {
    this.ctl.abort();
  }
  /** ★ R186 — 새 소식을 사람 말이 없어도 한 번 듣는다 */
  stir(): void {
    this.nudge = true;
  }
  /** ★ R186 — 그때 뒤로 친구가 말했나 */
  movedOn(since: number): boolean {
    return this.friendAt > since;
  }
  /** 그 말이 온 때 */
  at(l: BotLine): number | null {
    return this.saidAt.get(l) ?? null;
  }
  /** 아직 누구에게 한 말인지 모르는 사람 말 가운데 가장 먼저 온 때(없으면 null) */
  get unheard(): number | null {
    const l = this.pending.find((x) => x.who && !x.own);
    return this.hearing ?? (l ? (this.saidAt.get(l) ?? null) : null);
  }
  tick(now: number, scene: Omit<BotEar, 'lines'>): void {
    if (this.busy || now < this.from || !(this.nudge || this.pending.some((l) => l.who && !l.own))) return;
    this.nudge = false;
    const lines = this.pending.splice(0);
    // 이어 친 줄은 한 말로 묶는다 — 앞서 들은 줄이 있으면 같이(들은 자리의 마지막 줄에 놓는다)
    const said: BotLine[][] = [], heard: BotLine[] = [];
    let last: Said | null = null;
    for (const l of lines) {
      const g = l.who && !l.own ? (this.group.get(l) ?? null) : null;
      if (!g) {
        heard.push(l);
        last = null;
      } else if (g !== last) {
        last = g;
        said.push(g.lines.slice(0, g.lines.indexOf(l) + 1));
        heard.push(l);
      } else said.at(-1)!.push(l);
    }
    let k = 0;
    const shown = heard.map((l) => (l.who && !l.own ? { who: l.who, x: said[k++]!.map((x) => x.x).join(' / ') } : l));
    const fresh = lines.filter((l) => l.who && !l.own), stamp = this.stamp(), calls = this.mind.calls?.() ?? [], people = this.people();
    this.busy = true;
    this.hearing = fresh.length ? (this.saidAt.get(fresh[0]!) ?? now) : null;
    let direct = 0, told = false;
    const first = (h: BotHeard) => {
      told = true;
      this.hearing = null;
      const got: BotLine[] = [], play: BotLine[] = [], all: BotLine[] = [];
      said.forEach((u, i) => {
        // 앞줄에 내린 판단은 이번 것으로 바꾼다
        const met = this.met.get(this.group.get(u[0]!)!) ?? 0, old = new Set(u);
        const left = u.filter((l) => !this.given.has(l) && (this.saidAt.get(l) ?? 0) > met);
        this.mail = this.mail.filter((l) => !old.has(l));
        this.room = this.room.filter((r) => !old.has(r.l));
        this.plays = this.plays.filter((p) => !old.has(p.l));
        if (h.me.includes(i + 1) || u.some((l) => CALLED.test(l.x) || calledBy(l.x, calls, people))) {
          got.push(...left);
          for (const l of u) this.notMine.delete(l);
          return;
        }
        for (const l of u) this.notMine.add(l);
        if (h.play?.includes(i + 1) || (this.mind.playful && u.some((l) => l.x.includes('도담')))) play.push(...left);
        else if (h.all.includes(i + 1)) all.push(...left);
      });
      direct = got.length;
      this.mail.push(...got);
      this.plays.push(...play.map((l) => ({ l, at: null })));
      const t = Date.now(), end = (l: BotLine) => this.saidAt.get(said.find((u) => u.includes(l))!.at(-1)!) ?? t;
      this.room.push(...all.map((l) => ({ l, at: Math.max(t, end(l) + EAR.TOSS_MS), said: end(l) })));
      const show = (x: BotLine[]) => x.map((l) => `${l.who}: ${l.x}`);
      trace(this.id, 'heard', { ms: t - now, me: show(got), all: show(all), ...(play.length ? { play: show(play) } : {}), saw: fresh.length, ...(said.some((u) => u.length > 1) ? { joined: said.filter((u) => u.length > 1).map((u) => u.length) } : {}) });
    };
    void this.mind.listen!({ ...scene, lines: shown }, first, this.ctl.signal)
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
        logLine('bot', '듣기 실패', { why: bareError(err).message });
        if (told) return;
        // 못 들었다 — 이름을 부른 말은 바로 챙기고 · 나머지는 한 번만 다시 듣는다
        const named = fresh.filter((l) => /도담/.test(l.x) && !this.given.has(l)), again = fresh.filter((l) => !/도담/.test(l.x) && !this.missed.has(l));
        this.mail.push(...named.filter((l) => !this.mail.includes(l)));
        for (const l of again) this.missed.add(l);
        this.pending.unshift(...again);
        // 답이 늦어서 끊은 것이면 바로 다시 · 못 부른 것이면 잠깐 쉬고
        this.from = Date.now() + (Date.now() - now >= EAR.FAIL_MS ? EAR.LATE_MS : EAR.FAIL_MS);
      })
      .finally(() => {
        this.busy = false;
        this.hearing = null;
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
    const due = this.room.filter((r) => r.at <= now).map((r) => r.l), heart = this.heart, mail = this.takeMail();
    const play = this.plays.filter((p) => p.at !== null && p.at <= now).map((p) => p.l);
    this.plays = this.plays.filter((p) => p.at === null || p.at > now);
    this.room = this.room.filter((r) => r.at > now);
    this.heart = null;
    for (const l of [...due, ...play]) this.given.add(l);
    for (const l of due) l.passed = this.groups.reduce((n, g) => n + (g === this.group.get(l) ? 0 : g.lines.filter((x) => (this.saidAt.get(x) ?? 0) > (this.saidAt.get(l) ?? 0)).length), 0);
    return { mail, again: mail.filter((l) => this.asked.has(l)), room: due.filter((l) => !mail.includes(l)), play, heart };
  }
  /** ★ R184 — 온 말만 가져간다(할 일을 부를 때 같이 건넨다) */
  takeMail(): BotLine[] {
    const mail = this.mail.splice(0);
    for (const l of mail) this.given.add(l);
    return mail;
  }
  /** 불렀는데 답을 못 받은 말 — 한 번만 다시 */
  again(l: BotLine[]): void {
    const left = l.filter((x) => !this.asked.has(x));
    for (const x of left) this.asked.add(x);
    this.back(left);
  }
  /** ★ R185 — 거둔 부르기가 가져갔던 온 말을 돌려놓는다(건넨 적 없는 것으로) */
  back(l: BotLine[]): void {
    for (const x of l) this.given.delete(x);
    this.mail.unshift(...l.filter((x) => !this.mail.includes(x) && !this.notMine.has(x)));
  }
  /** ★ R185 — 부르기가 유난히 안 와서 끊고 다시 부르는 말들(한 번만 — 두 번째는 끝까지 기다린다) */
  stalled(l: readonly BotLine[]): boolean {
    if (!l.length || l.some((x) => this.slow.has(x))) return false;
    for (const x of l) this.slow.add(x);
    return true;
  }
  private slow = new WeakSet<BotLine>();
  /** ★ R185 — 이 말들에 답이 나갔다. seen = 그 답을 부른 때(그때까지 온 줄은 머리가 보고 답한 것) */
  answered(l: readonly BotLine[], seen: number): void {
    for (const x of l) {
      const g = this.group.get(x);
      if (g) this.settle(g, seen);
    }
  }
  /** ★★ R186 — 건네지 않았는데 화면을 보고 먼저 답한 사람: 그때까지 그 사람이 한 말은 답을 들은 것이다(또 건네면 같은 물음에 두 번 답한다) */
  addressed(name: string, seen: number, nameOf: (x: string) => string = (x) => x): boolean {
    const before = this.mail.length;
    for (const g of this.groups) if (nameOf(g.who) === name) this.settle(g, seen);
    return this.mail.length < before;
  }
  /** ★ R186 — 인사가 나갔다: 그때까지 온 반기는 말(놀자는 말)은 인사로 받은 것이다 */
  greeted(seen: number): void {
    this.plays = this.plays.filter((p) => (this.saidAt.get(p.l) ?? 0) > seen);
  }
  private settle(g: Said, seen: number): void {
    this.met.set(g, Math.max(seen, this.met.get(g) ?? 0));
    const done = (l: BotLine): boolean => this.group.get(l) === g && (this.saidAt.get(l) ?? Infinity) <= seen;
    this.mail = this.mail.filter((l) => !done(l));
    this.room = this.room.filter((r) => !done(r.l));
  }
  /** ★ R185 — 혼잣말을 거두고 온 말에 먼저 답한다: 그 혼잣말이 받으려던 방의 말도 같이 다시(놀자는 말은 지나간다) */
  release(room: BotLine[]): void {
    const now = Date.now();
    for (const l of room) {
      this.given.delete(l);
      this.room.push({ l, at: now, said: this.saidAt.get(l) ?? now });
    }
  }
}
/** ★ R185 — 한 답이 누구의 말을 받았나: to 로 부른 사람 · to 가 없으면 물은 사람이 하나일 때 그 사람 */
export const answeredBy = (to: unknown, mail: readonly BotLine[], nameOf: (x: string) => string = (x) => x): string | null => {
  const who = new Set(mail.map((l) => nameOf(l.who)));
  return typeof to === 'string' && who.has(nameOf(to)) ? nameOf(to) : who.size === 1 && typeof to !== 'string' ? [...who][0]! : null;
};
/** ★ R186 — 한 줄로 여럿에게 답할 수 있다(to 에 이름을 쉼표로) */
export const answeredAll = (to: unknown, mail: readonly BotLine[], nameOf: (x: string) => string = (x) => x): string[] => {
  const one = answeredBy(to, mail, nameOf), named = typeof to === 'string' ? to.split(',').map((x) => nameOf(x.trim())) : [];
  return one ? [one] : [...new Set(mail.map((l) => nameOf(l.who)))].filter((n) => named.includes(n));
};
