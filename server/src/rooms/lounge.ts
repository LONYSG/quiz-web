// =============================================================================
// ★★★ R185 — 게임 밖(로비 · 카운트다운 · 결과 화면)의 도담: 불린 직후 인사하고 · 게임 중과 같은 성격으로 낀다
//   찬종 12-31 "초대된 직후부터 떠들면 좋을듯. 문제 시작하기 전까진 말을 아예 안하더라고"
//   머리 = bot/loungeMind.ts · 귀 = bot/ear.ts(게임과 같은 것) · 여기는 언제 부르나 · 무엇을 보이나 · 값의 뚜껑.
//   ★ 방에 보인 것만 준다: 있는 사람 · 방장 · 고른 게임 · 채팅 · 결과 화면의 점수. 방장의 주문 글은 게임 때처럼 규칙 안에만.
//   ★ 스스로 말을 걸려고 부르지 않는다(조용한 로비는 0원) — 사람이 말했을 때 · 막 불렸을 때 한 번뿐.
//   ★ 값의 뚜껑(LOUNGE.USD): 방장 계정마다 지갑 하나 — 다 쓰면 로비에서만 조용해진다. 한 시간에 걸쳐 다시 차고 · 게임을 하나 끝내면 바로 가득 찬다.
//     방을 새로 만들거나 도담을 뺐다 다시 불러도 같은 지갑이다. 월 한도 · 크레딧 막힘은 게임과 같은 길(bot/claude.ts)이 따로 막는다. 장부의 갈래 = 로비 말 · 로비 듣기 · 로비 인사 · 로비 말수.
// =============================================================================
import { BOT_ID } from '@quiz/shared';
import { botBrain, type BotAct, type BotLine, type BotMind } from '../bot/brain.js';
import { safe, safeName } from '../bot/card.js';
import { answeredAll, Ear } from '../bot/ear.js';
import type { LoungeLook } from '../bot/loungeMind.js';
import { botSettings } from '../bot/settings.js';
import { think, type ThinkEnd, type ThinkJob } from '../bot/think.js';
import { trace } from '../bot/trace.js';
import { chatContext, noteBotChat } from '../chatlog/log.js';
import { logErr, logLine } from '../log.js';
import type { LiarCall } from '../liar/botLook.js';
import { botOrderOf } from './bot.js';
import { postChat } from './post.js';
import { getRoom } from './registry.js';
import type { Room } from './types.js';

export const LOUNGE = {
  /** 게임을 시작하지 않고 로비에서 쓸 수 있는 달러(방장 계정마다) · 이만큼 다시 차는 시간 */
  USD: Number(process.env.BOT_LOUNGE_USD ?? 0.2),
  REFILL_MS: 60 * 60_000,
  WAKE: 0.2,
  THINK_MS: 15_000,
  RETRY_MS: 3_000,
  /** 연달아 실패 · 막힘이면 이만큼 쉰다 */
  FAILS: 3,
  REST_MS: 60_000,
  HOLD_MS: 3_500,
  STALL_MS: 4_500,
  TYPE_MS: 900,
  TYPE_CHAR_MS: 70,
  TALK: 3,
  TEXT_MAX: 120,
  /** 앞 얘기로 건네는 줄(처음 들어올 때 · 게임 중에 쌓인 것 · 게임에 넘기는 것) */
  PAST: 30,
};
const OUTSIDE = ['LOBBY', 'COUNTDOWN', 'GAME_RESULT'];
const NO_CALL: LiarCall = { mail: [], room: [], play: [], heart: null };

// ── 지갑
const purse = new Map<string, { usd: number; at: number }>();
export function purseLeft(account: string, now = Date.now()): number {
  const p = purse.get(account);
  if (!p) return LOUNGE.USD;
  const usd = p.usd + (LOUNGE.USD * (now - p.at)) / LOUNGE.REFILL_MS;
  if (usd < LOUNGE.USD) return usd;
  purse.delete(account);
  return LOUNGE.USD;
}
function pay(account: string, usd: number): void {
  const now = Date.now();
  purse.set(account, { usd: purseLeft(account, now) - usd, at: now });
  if (purse.size > 500) for (const k of [...purse.keys()]) purseLeft(k, now);
}
export const refillPurse = (account: string): void => void purse.delete(account);

interface Work {
  kind: LoungeLook['kind'];
  call: LiarCall;
  job: ThinkJob | null;
  t0: number;
  out: { a: BotAct; at: number }[];
  typedAt: number;
  ended: boolean;
  none: boolean;
  told: Set<string>;
  did: string[];
  /** ★ R186 — 얘기가 넘어가 한 번 거두고 다시 생각한 것 */
  second: boolean;
}

export class Lounge {
  private mind: BotMind | null = null;
  private ear: Ear | null = null;
  private key = '';
  /** 머리에 아직 안 건넨 줄(ear = 귀에도 — 지금 막 온 말) */
  private feed: { l: BotLine; ear: boolean }[] = [];
  /** 방에 보인 최근 말(게임에 넘길 앞 얘기 · 머리를 새로 열 때) */
  private recent: BotLine[] = [];
  private people: Map<string, string>;
  private outside = true;
  private work: Work | null = null;
  private nextAt = 0;
  private fails = 0;
  private greeted = false;
  private dry = false;
  private games = 0;
  private closed = false;
  private relook = false;

  constructor(
    private room: Room,
    readonly seat: NonNullable<Room['bot']>,
  ) {
    this.people = this.now();
    // 들어온 사람에게 보이는 만큼의 앞 채팅
    this.recent = room.chat.filter((c) => !c.system && c.rawNfc).slice(-10).map((c) => (c.accountId === BOT_ID ? { who: seat.name, x: c.rawNfc, own: true as const } : { who: c.nickname, x: c.maskedText ?? c.rawNfc }));
  }
  private now = (): Map<string, string> => new Map([...this.room.players].map(([id, p]) => [id, p.nickname]));

  /** 방에 보인 말 한 줄(rooms/post.ts — 도담의 말도) */
  heard(who: { accountId: string; nickname: string }, x: string): void {
    const own = who.accountId === BOT_ID;
    this.put(own ? { who: who.nickname, x, own: true } : { who: who.nickname, x, at: Date.now() }, OUTSIDE.includes(this.room.state));
  }
  private put(l: BotLine, ear: boolean): void {
    this.recent.push(l);
    if (this.recent.length > LOUNGE.PAST) this.recent.shift();
    this.feed.push({ l, ear });
    if (this.feed.length > LOUNGE.PAST) this.feed.shift();
  }
  /** 게임이 시작됐다 — 하던 것을 거두고 앞 얘기와 아직 답을 못 들은 말을 넘긴다 */
  leave(): { lines: BotLine[]; mail: BotLine[] } {
    if (this.work) this.withdraw(this.work);
    const mail = this.ear?.takeMail() ?? [], said = this.recent.filter((l) => l.who);
    const news = (x: string): BotLine => ({ who: '', x });
    return { lines: said.length ? [news('게임을 시작하기 전에 방에서 나눈 말'), ...said, news('이제 게임이 시작됐다')] : [], mail };
  }
  /** 게임이 끝날 때까지 답을 못 들은 말 */
  back(mail: BotLine[]): void {
    this.left.push(...mail);
  }
  private left: BotLine[] = [];
  close(): void {
    if (this.closed) return;
    if (this.work) this.withdraw(this.work);
    this.closed = true;
    this.shut();
  }
  private shut(): void {
    this.ear?.close();
    try {
      this.mind?.close();
    } catch (err) {
      logErr('[bot] ★ 로비의 머리를 닫다 오류:', err);
    }
    this.mind = this.ear = null;
  }

  private open(): boolean {
    const { room } = this, mode = room.settings.mode, brain = botBrain(mode), order = botOrderOf(room), voice = mode === 'liar' ? botSettings().liar.voice : null;
    const key = JSON.stringify([mode, voice, order]);
    if (this.mind && key === this.key) return true;
    if (this.work) this.withdraw(this.work);
    const mail = this.ear?.takeMail() ?? [];
    this.shut();
    this.key = key;
    if (!brain?.lounge) return false;
    const mind = brain.lounge({ roomId: room.id, people: [...this.people.values()], order, voice, onSpend: (usd) => pay(room.hostAccountId, usd) });
    this.mind = mind;
    this.ear = new Ear(room.id, mind, () => this.rest('막힘'), () => [...this.people.values()]);
    this.ear.mail.push(...mail);
    // 앞 얘기 — 아직 안 건넨 줄은 아래에서 차례대로
    const wait = new Set(this.feed.map((f) => f.l));
    for (const l of this.recent) if (!wait.has(l)) mind.note?.(l);
    return true;
  }
  private rest(why: string): void {
    this.nextAt = Date.now() + LOUNGE.REST_MS;
    this.fails = 0;
    logLine('bot', '로비에서 쉼', { room: this.room.id, why });
  }
  private alive = (): boolean => !this.closed && this.room.lounge === this && this.room.bot === this.seat && OUTSIDE.includes(this.room.state) && getRoom(this.room.id) === this.room && [...this.room.players.values()].some((p) => p.connected);

  tick(now: number): void {
    const { room } = this, out = OUTSIDE.includes(room.state);
    if (!out) {
      if (this.work) this.withdraw(this.work);
      this.outside = false;
      return;
    }
    if (!this.alive()) return;
    if (!this.outside) {
      this.outside = true;
      this.games += 1;
      if (room.result && room.result.endReason === 'completed') refillPurse(room.hostAccountId);
      this.put({ who: '', x: '게임이 끝났다' }, true);
    }
    const people = this.now();
    for (const [id, nick] of people) if (!this.people.has(id)) this.put({ who: '', x: `${nick} 님이 들어왔다` }, true);
    for (const [id, nick] of this.people) if (!people.has(id)) this.put({ who: '', x: `${nick} 님이 나갔다` }, true);
    this.people = people;
    // 할 일이 없으면 머리를 열지도 않는다 · 지갑이 비면 새로 부르지 않는다(하던 말은 마저)
    const todo = !this.greeted || this.left.length > 0 || this.feed.some((f) => f.l.who && !f.l.own) || !!this.ear;
    if (!todo || (!this.work && now < this.nextAt)) return;
    // 지갑이 비면 새로 부르지 않는다(하던 말은 마저) · 조금씩 찰 때마다 띄엄띄엄 답하지 않게 WAKE 만큼 찬 뒤에 — 그사이 묵은 말은 지나간 말이다
    const left = purseLeft(room.hostAccountId, now);
    if (left <= 0 && !this.dry) {
      this.dry = true;
      logLine('bot', '로비 값의 뚜껑에 닿음', { room: room.id });
    }
    if (this.dry) {
      if (this.work) this.step(now);
      if (left < LOUNGE.USD * LOUNGE.WAKE) return;
      this.dry = false;
      this.left = [];
      if (this.ear) this.ear.mail = [];
      for (const f of this.feed) f.ear = false;
    }
    if (!this.open()) return;
    const mind = this.mind!, ear = this.ear!;
    for (const f of this.feed.splice(0)) {
      mind.note?.(f.l);
      if (f.ear) ear.note(f.l);
    }
    ear.mail.push(...this.left.splice(0));
    ear.tick(now, { word: null, drawer: '', scene: `[${this.scene()}]`, answering: this.work && !this.work.none ? this.unanswered(this.work) : [] });
    if (!this.step(now) || now < this.nextAt) return;
    if (!this.greeted) {
      if (this.relook && ear.unheard !== null && now - ear.unheard < LOUNGE.HOLD_MS) return;
      this.greeted = true;
      return this.start('lounge.greet', { ...NO_CALL, mail: ear.takeMail() }, now);
    }
    if (this.relook && !ear.mail.length && ear.unheard !== null && now - ear.unheard < LOUNGE.HOLD_MS) return;
    if (ear.wants(now)) {
      const { again: _again, ...call } = ear.take(now);
      this.start('lounge.talk', call, now);
    }
  }
  /** 하던 말을 내보낸다 — 손이 비었으면 true */
  private step(now: number): boolean {
    const w = this.work, ear = this.ear;
    if (!w || !ear) return true;
    const own = !w.call.mail.length;
    if (own && w.kind === 'lounge.talk' && !w.did.length && ear.mail.length) {
      this.withdraw(w);
      ear.release(w.call.room);
      return true;
    }
    if (!w.ended && !w.did.length && !w.out.length && now - w.t0 >= LOUNGE.STALL_MS && ear.stalled(w.call.mail)) {
      this.withdraw(w);
      return true;
    }
    // ★ R186 — 인사를 쓰는 사이 누가 말했다(대개 반기는 말) → 그 말까지 보고 한 번에 인사한다(한 번만)
    if (w.kind === 'lounge.greet' && !w.second && !w.did.length && w.out.length && ear.movedOn(w.t0)) {
      this.withdraw(w);
      this.greeted = false;
      this.relook = true;
      return true;
    }
    while (w.out.length && w.out[0]!.at <= now) {
      // ★ R186 — 온 말의 답이 아닌 말은 지금도 할 말인지 다시 본다(라이어의 손발과 같은 길)
      if (w.kind === 'lounge.talk' && !answeredAll(w.out[0]!.a.to, w.call.mail, safeName).length && ear.movedOn(w.t0)) {
        if (own && !w.did.length) {
          this.withdraw(w);
          if (!w.second) {
            ear.release(w.call.room);
            if (w.call.heart !== null) ear.heart ??= w.call.heart;
            this.relook = w.call.room.length > 0 || w.call.heart !== null;
          }
          return true;
        }
        this.mind?.note?.({ who: '', x: String(w.out.shift()!.a.x), dropped: true });
        trace(this.room.id, 'skip', { why: w.kind });
        continue;
      }
      // 혼잣말은 방금 온 말을 듣고 나서
      if (own && w.kind === 'lounge.talk' && !w.did.length && ear.unheard !== null && now - ear.unheard < LOUNGE.HOLD_MS) return false;
      this.say(w, w.out.shift()!.a, now);
    }
    if (!w.ended || w.out.length) return false;
    this.work = null;
    if (!w.none) ear.again(this.unanswered(w));
    return true;
  }
  private unanswered = (w: Work): BotLine[] => w.call.mail.filter((l) => !w.told.has(safeName(l.who)));
  private withdraw(w: Work): void {
    this.work = null;
    w.job?.cancel();
    this.mind?.undo?.(w.did);
    if (!w.none) this.ear?.back(this.unanswered(w));
    trace(this.room.id, 'drop', { why: w.kind });
  }
  private start(kind: LoungeLook['kind'], call: LiarCall, now: number): void {
    const w: Work = { kind, call, job: null, t0: now, out: [], typedAt: 0, ended: false, none: false, told: new Set(), did: [], second: this.relook };
    this.relook = false;
    this.work = w;
    const show = (l: BotLine[]) => l.map((x) => `${x.who}: ${x.x}`);
    trace(this.room.id, 'call', { why: kind, mail: show(call.mail), room: show(call.room), play: show(call.play), heart: call.heart !== null });
    const look: LoungeLook = { kind, scene: this.scene(), no: this.games, call };
    w.job = think(this.mind!, look, {
      valid: () => this.work === w && this.alive(),
      timeoutMs: LOUNGE.THINK_MS,
      onAct: (a) => {
        if (a.t === 'none') return void (w.none = true);
        const x = typeof a.x === 'string' ? a.x.trim() : '';
        if (a.t !== 'chat' || !x || w.out.length + w.did.length >= LOUNGE.TALK) return;
        const t = Date.now();
        w.typedAt = w.typedAt ? Math.max(t, w.typedAt + LOUNGE.TYPE_MS + LOUNGE.TYPE_CHAR_MS * [...x].length) : t;
        w.out.push({ a: { ...a, x }, at: w.typedAt });
        if (w.typedAt <= t) this.step(t);
      },
      onEnd: (why) => this.over(w, why),
    });
  }
  private say(w: Work, a: BotAct, now: number): void {
    const b = this.room.bot, x = [...String(a.x).normalize('NFC').replace(/\s+/g, ' ')].slice(0, LOUNGE.TEXT_MAX).join('');
    if (!b) return;
    noteBotChat(chatContext(this.room), x, 'chat');
    postChat(this.room, { accountId: BOT_ID, nickname: b.name, colorIndex: b.colorIndex }, x);
    if (this.ear) this.ear.spokeAt = now;
    w.did.push(`너는 방금 이렇게 말했다: ${x}`);
    trace(this.room.id, 'said', { why: w.kind, ms: now - w.t0, to: a.to });
    if (w.kind === 'lounge.greet') this.ear?.greeted(w.t0);
    const all = answeredAll(a.to, w.call.mail, safeName);
    if (!all.length && typeof a.to === 'string' && ![...w.call.room, ...w.call.play].some((l) => safeName(l.who) === safeName(a.to as string))) this.ear?.addressed(safeName(a.to), w.t0, safeName);
    for (const who of all) {
      if (w.told.has(who)) continue;
      w.told.add(who);
      const mine = w.call.mail.filter((l) => safeName(l.who) === who);
      this.ear?.answered(mine, w.t0);
      trace(this.room.id, 'replied', { to: who, x: mine.map((l) => l.x), ms: now - (mine.at(-1)!.at ?? now) });
    }
  }
  private over(w: Work, why: ThinkEnd): void {
    if (this.work !== w) return;
    if (why === 'ok') {
      w.ended = true;
      this.fails = 0;
      return;
    }
    this.withdraw(w);
    if (w.kind === 'lounge.greet' && !w.did.length) this.greeted = false; // 못 한 인사는 다시
    if (why === 'stale') return;
    if (why === 'stop' || (this.fails += 1) >= LOUNGE.FAILS) return this.rest(why === 'stop' ? '막힘' : '연달아 실패');
    this.nextAt = Date.now() + LOUNGE.RETRY_MS;
  }

  /** 지금 화면에 보이는 것 */
  private scene(): string {
    const { room } = this, s = room.settings, name = (id: string) => safeName(this.people.get(id) ?? '나간 사람');
    const game = s.mode === 'liar' ? `라이어 게임(${s.liarMode === 'fool' ? '바보형' : '기본형'})` : '캐치마인드', who = `방 이름 "${safe(room.title)}" · 방에 있는 사람 ${[...this.people.keys()].map(name).join(', ')} · 방장 ${name(room.hostAccountId)}`;
    if (room.state === 'GAME_RESULT' && room.result) {
      const r = room.result, solo = r.solo, king = r.drawKing;
      return `결과 화면 · 방금 ${game}이 끝났다 · 점수 ${r.ranking.map((x) => `${safeName(x.nickname)} ${x.score}`).join(', ')}${r.bot ? `, 도담 ${r.bot.score}` : ''}${solo ? `, 도담이 맞힌 그림 ${solo.bot}` : ''}${king ? ' · 그림왕도 뽑았다' : ''} · ${who}`;
    }
    return `${room.state === 'COUNTDOWN' ? '곧 게임이 시작된다' : '로비'} · 고른 게임 ${game} ${s.minigameRounds}문제 · ${who}`;
  }
}

/** 0.1초마다(tick.ts) — 도담이 앉으면 만들고 · 빠지면 닫는다 */
export function tickLounge(room: Room, now: number): void {
  if (!room.bot || (room.lounge && room.lounge.seat !== room.bot)) {
    room.lounge?.close();
    room.lounge = undefined;
  }
  if (!room.bot) return;
  if (!room.lounge) {
    // 게임 도중에는 만들지 않는다(그 게임의 도담이 말한다)
    if (!OUTSIDE.includes(room.state) || !botBrain(room.settings.mode)?.lounge) return;
    room.lounge = new Lounge(room, room.bot);
  }
  room.lounge.tick(now);
}
