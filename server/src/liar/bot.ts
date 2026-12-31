// =============================================================================
// ★★★ R183 — 도담이 라이어 한 게임을 하는 동안의 손발(게임마다 하나 — run.bot)
//   머리(bot/brain.ts · setBotBrain(…, 'liar'))를 언제 부를지 · 머리가 낸 행동을 규칙에 맞게 옮기기. 규칙 자체(차례 · 자격 · 키워드 거부 · 집계)는 engine.ts 가 본다.
//
//   ★ 볼 것은 botLook.ts 하나 — 그 자리의 사람 화면과 같다.
//   ★ 늦은 답은 버린다: 부른 때의 문제(시도)와 단계 번호(serial)를 들고 있다가 하나라도 다르면 행동 · 실패 모두 없던 일이다.
//   ★ 제때 안 냄 · 틀린 꼴 = 사람이 안 낸 것과 같다(엔진의 시간 끝). 연달아 FAILS 번 실패하거나 BotStop 이면 멎는다 → engine liarBotGone(무효 · 사람끼리).
//   ★ 방에 접속한 사람이 하나도 없으면 부르지 않는다. 시간 · 횟수는 LIAR_BOT 한 곳(돈이 새지 않게 막는 끝이지 행동을 정하는 규칙이 아니다).
// =============================================================================
import { BOT_ID, BOT_NAME, RULES } from '@quiz/shared';
import { botBrain, type BotAct, type BotLine, type BotMind } from '../bot/brain.js';
import { think, type ThinkEnd, type ThinkJob } from '../bot/think.js';
import { trace } from '../bot/trace.js';
import { chatContext, noteBotChat } from '../chatlog/log.js';
import { insertBotLiarRound } from '../db/liar.js';
import { trackPersist, withDbRetry } from '../db/retry.js';
import type { PlayingBot } from '../rooms/botInGame.js';
import { postChat } from '../rooms/post.js';
import { getRoom } from '../rooms/registry.js';
import type { Room } from '../rooms/types.js';
import { logErr, logLine } from '../log.js';
import { freeze, sceneOf, type LiarAsk, type LiarLook, type LiarMemory } from './botLook.js';
import { liarAppeal, liarAppealVote, liarBotGone, liarDefenseIn, liarDiscussEnd, liarFinal, liarGuessIn, liarSayIn, liarTalkGate, liarView, liarVote, type ChatGate, type LiarRound, type LiarView } from './engine.js';

/** 검사 서버에서만 줄여 쓴다(실 서버에는 두지 않는다) */
const ms = (name: string, base: number): number => Number(process.env[name] ?? base);
export const LIAR_BOT = {
  /** 한 번 부르는 시간의 끝(가장 짧은 투표 단계 안에 "답이 없음"을 알 수 있게) */
  THINK_MS: ms('BOT_LIAR_THINK_MS', 15_000),
  GAP_MS: ms('BOT_GAP_MS', 1_200),
  RETRY_MS: ms('BOT_RETRY_MS', 2_000),
  /** 토론이 조용할 때 스스로 나서는 간격 */
  IDLE_MS: ms('BOT_IDLE_MS', 12_000),
  /** 한 단계에서 같은 결정을 다시 묻는 끝 · 한 문제에 부르는 끝 · 한 번에 내는 채팅 */
  ASKS: 3,
  CALLS: 60,
  TALK: 3,
  TALK_MS: 900,
  /** 연달아 실패 */
  FAILS: 3,
  CHAT_KEEP: 200,
} as const;

const tidy = (v: unknown, max: number): string => (typeof v === 'string' ? [...v.normalize('NFC').replace(/\s+/g, ' ').trim()].slice(0, max).join('') : '');

/** 게임을 시작할 때 — 도담이 앉아 있고 라이어의 머리가 있을 때만 */
export function openLiarBot(room: Room): LiarBot | null {
  const brain = botBrain('liar');
  if (!room.bot || !brain) return null;
  try {
    return new LiarBot(room, brain.open({ roomId: room.id, gameId: room.game?.gameId ?? null, mode: 'liar', people: [...room.players.values()].map((p) => p.nickname), order: room.game?.botOrder ?? null }));
  } catch (err) {
    logErr('[bot] ★ 라이어 머리를 못 열었다:', err);
    return null;
  }
}

export class LiarBot implements PlayingBot {
  alive = true;
  /** 값을 받을 문제 수 = 도담이 참가해 유효하게 끝난 문제 */
  played = 0;
  private ended = false;
  private gameId: string | null;
  private r: LiarRound | null = null;
  private serial = -1;
  private job: ThinkJob | null = null;
  private lines: BotLine[] = [];
  private past: LiarMemory[] = [];
  private mem: LiarMemory | null = null;
  private names = new Map<string, string>();
  private inRoom = new Map<string, string>();
  private asks = 0;
  private calls = 0;
  private answered = 0;
  private bad = 0;
  private fails = 0;
  private nextAt = 0;
  private quietAt = 0;
  private out: { x: string; at: number }[] = [];
  private outAt = 0;

  constructor(
    private room: Room,
    private mind: BotMind,
  ) {
    this.gameId = room.game?.gameId ?? null;
    this.inRoom = this.people();
  }

  private people = (): Map<string, string> => new Map([...this.room.players].map(([id, p]) => [id, p.nickname]));
  /** 나간 사람도 그 문제 동안은 이름으로 부른다 */
  private name = (id: string): string => this.names.get(id) ?? '나간 사람';
  private same(r: LiarRound, serial: number): boolean {
    const run = this.room.game?.liar;
    return this.alive && !this.ended && run?.bot === this && run.cur === r && r.serial === serial && this.room.state === 'LIAR' && getRoom(this.room.id) === this.room && this.watched();
  }
  private watched = (): boolean => [...this.room.players.values()].some((p) => p.connected);

  // ── 게임이 알려 주는 것 ────────────────────────────────────────────────────
  hear(who: string, x: string): void {
    if (!this.alive || !this.mem || !this.r) return;
    this.lines.push({ who, x });
    if (this.lines.length > 60) this.lines.shift();
    this.quietAt = Date.now();
    this.remember({ name: who, x });
  }
  news(x: string): void {
    if (this.alive) this.lines.push({ who: '', x });
  }
  private remember(l: { name: string; x: string; own?: true }): void {
    if (this.mem && this.r && this.mem.chat.length < LIAR_BOT.CHAT_KEEP) this.mem.chat.push({ ...l, phase: this.r.phase });
  }

  /** 판이 바뀔 때마다(engine broadcast) — 새 문제 · 새 단계를 알아채고 방에 보인 일을 적는다 */
  sync(): void {
    const r = this.room.game?.liar?.cur;
    if (this.ended || !r || !r.bot) return;
    const v = liarView(this.room, BOT_ID);
    if (!v) return;
    if (r !== this.r) this.begin(r, v);
    if (r.serial === this.serial) return;
    this.serial = r.serial;
    this.job?.cancel();
    this.asks = 0;
    this.out = [];
    this.nextAt = this.quietAt = Date.now();
    this.note(v);
    if (r.phase === 'reveal') this.close(r, v);
  }
  private begin(r: LiarRound, v: LiarView): void {
    this.r = r;
    this.serial = -1;
    this.calls = this.answered = this.bad = 0;
    this.lines = [];
    this.names = new Map(v.participants.map((a) => [a, a === BOT_ID ? (this.room.bot?.name ?? BOT_NAME) : (this.room.players.get(a)?.nickname ?? '나간 사람')]));
    this.mem = { round: r.no, attempt: r.attempt, mode: v.mode, topic: v.nameKo, word: v.keyword, seats: v.participants.map(this.name), says: [], defenses: [], chat: [], events: [], mine: [] };
    trace(this.room.id, 'round', { no: r.no, attempt: r.attempt, word: v.keyword, amLiar: v.amLiar });
  }
  private note(v: LiarView): void {
    const e = this.mem?.events;
    if (!e) return;
    if (v.phase === 'tie' && v.tie) e.push({ t: 'tie', votes: v.tie.top.map((a) => ({ name: this.name(a), n: v.tie!.counts[a] ?? 0 })) });
    else if (v.phase === 'defense' && v.accused) e.push({ t: 'accused', name: this.name(v.accused), bout: v.bout });
    else if (v.phase === 'verdict' && v.verdict) {
      const { kind, who, from } = v.verdict;
      if (from === 'final' && who && v.lastFinal) e.push({ t: 'final', name: this.name(who), kill: v.lastFinal.yes, save: v.lastFinal.no, killed: v.lastFinal.passed });
      e.push({ t: 'verdict', kind, name: who && this.name(who) });
    } else if (v.phase === 'appealVote' && v.guess) e.push({ t: 'appeal', guess: v.guess });
    else if (v.phase === 'reveal' && v.liar && v.keyword && v.outcome)
      e.push({ t: 'reveal', liar: this.name(v.liar), keyword: v.keyword, foolWord: v.foolWord, outcome: v.outcome, guess: v.guess, guessOk: v.guessOk, appeal: v.appeal && { yes: v.appeal.yes, no: v.appeal.no, passed: v.appeal.passed }, scores: v.participants.map((a) => ({ name: this.name(a), got: v.scores?.[a] ?? 0 })) });
  }
  /** 결과가 났다 — 유효하게 끝난 문제(결과 뒤의 고장은 이것을 되돌리지 않는다) */
  private close(r: LiarRound, v: LiarView): void {
    const m = this.mem;
    if (!m) return;
    // 부르기만 하면 실패하던 문제는 값을 안 받는다(그림과 같은 잣대)
    const played = this.answered > 0 || this.bad === 0;
    if (played) this.played += 1;
    this.keepSays(m, v);
    // 공개 동안의 채팅까지 담으려고 기억은 다음 문제가 열릴 때까지 열어 둔다 — DB 에는 지금까지의 것
    this.past.push(m);
    this.save(r, played, played ? null : '도담이 답하지 못함');
  }
  private keepSays(m: LiarMemory, v: LiarView): void {
    const s = sceneOf(v, this.name, 0);
    const name = (no: number): string => m.seats[no - 1] ?? '나간 사람';
    m.says = s.says.map(({ no, ...x }) => ({ name: name(no), ...x }));
    m.defenses = s.defenses.map(({ no, ...x }) => ({ name: name(no), ...x }));
  }
  /** 무효(engine liarBotGone) */
  voided(why: string): void {
    this.unfinished(why);
  }
  private unfinished(why: string): void {
    const r = this.r, m = this.mem;
    if (!r || !m || r.phase === 'reveal') return;
    const v = this.room.state === 'LIAR' && this.room.game?.liar?.cur === r ? liarView(this.room, BOT_ID) : null;
    if (v) this.keepSays(m, v);
    this.save(r, false, why);
    this.mem = null;
  }
  end(why = '게임 끝'): void {
    if (this.ended) return;
    this.unfinished(why);
    this.ended = true;
    this.alive = false;
    this.job?.cancel();
    this.shut();
    const pay = this.room.game?.botEnd;
    if (this.room.game) this.room.game.botEnd = undefined;
    pay?.(this.played);
  }
  private shut(): void {
    try {
      this.mind.close();
    } catch (err) {
      logErr('[bot] ★ 머리를 닫다 오류:', err);
    }
  }
  /** 이 게임에서는 더 못 움직인다 */
  private die(why: string): void {
    if (!this.alive) return;
    this.alive = false;
    logLine('bot', '이 판에서 멈춤', { room: this.room.id, why });
    this.job?.cancel();
    liarBotGone(this.room, why);
  }
  private save(r: LiarRound, played: boolean, why: string | null): void {
    if (!this.gameId || !this.mem) return;
    const row = { gameId: this.gameId, attempt: r.attempt, round: r.no, mode: r.mode, liar: r.liar === BOT_ID, played, why, answers: this.answered, memory: structuredClone(this.mem) };
    void trackPersist(withDbRetry(() => insertBotLiarRound(row))).catch((err) => logErr('[liar] ★ 도담 문제 기록 실패:', err));
  }

  // ── 언제 부르나 ────────────────────────────────────────────────────────────
  /** 0.1초마다(engine checkLiar — 단계의 시간이 남아 있을 때만) */
  tick(now: number): void {
    const r = this.r;
    if (!r || !this.same(r, this.serial)) return;
    for (const [id, nick] of this.people()) if (!this.inRoom.has(id)) this.news(`${nick} 님이 들어왔다`);
    for (const [id, nick] of this.inRoom) if (!this.room.players.has(id)) this.news(`${nick} 님이 나갔다`);
    this.inRoom = this.people();
    while (this.out.length && this.out[0]!.at <= now) this.talk(this.out.shift()!.x, r);
    if ((this.job && !this.job.over) || now < this.nextAt || this.calls >= LIAR_BOT.CALLS) return;
    const v = liarView(this.room, BOT_ID)!;
    const ask = this.wants(v);
    if (ask && this.asks < (ask === 'liar.appeal' ? 1 : LIAR_BOT.ASKS)) {
      this.asks += 1;
      return this.call(ask, v, r, now);
    }
    const heard = this.lines.some((l) => l.who && !l.own);
    const open = v.phase === 'discuss' && (this.asks === 0 || now - this.quietAt >= LIAR_BOT.IDLE_MS);
    if (!heard && !open) return;
    if (v.phase === 'discuss') this.asks += 1;
    this.quietAt = now;
    this.call('liar.talk', v, r, now);
  }
  /** 내 화면에 "지금 네가 할 것"이 있나 — 화면(view)만 보고 안다 */
  private wants(v: LiarView): LiarAsk | null {
    switch (v.phase) {
      case 'describe':
        return v.turn === BOT_ID ? 'liar.say' : null;
      case 'vote':
      case 'revote':
        return v.myVote === null ? 'liar.vote' : null;
      case 'defense':
        return v.accused === BOT_ID && !v.says.some((s) => s.kind === 'defense' && s.accountId === BOT_ID && s.bout === v.bout) ? 'liar.defense' : null;
      case 'final':
        return v.accused !== BOT_ID && v.myFinal === null ? 'liar.final' : null;
      case 'guess':
        return v.amLiar ? 'liar.guess' : null;
      case 'appeal':
        return v.amLiar ? 'liar.appeal' : null;
      case 'appealVote':
        return !v.amLiar && v.myAppealVote === null ? 'liar.appealVote' : null;
      default:
        return null;
    }
  }
  private call(kind: LiarAsk, v: LiarView, r: LiarRound, now: number): void {
    const serial = r.serial, given = this.lines.splice(0);
    const look: LiarLook = freeze(structuredClone({ kind, now: sceneOf(v, this.name, now), lines: given, past: this.past.filter((m) => m !== this.mem) }));
    this.calls += 1;
    trace(this.room.id, 'call', { why: kind });
    let says = 0;
    this.job = think(this.mind, look, {
      valid: () => this.same(r, serial),
      timeoutMs: LIAR_BOT.THINK_MS,
      onAct: (a) => {
        if (a.t !== 'chat') return this.act(a, r);
        const x = tidy(a.x, RULES.CHAT_MAX_LENGTH);
        if (!x || (says += 1) > LIAR_BOT.TALK) return;
        this.outAt = Math.max(Date.now(), this.outAt + LIAR_BOT.TALK_MS);
        this.out.push({ x, at: this.outAt });
      },
      onEnd: (why) => this.after(why, r, given),
    });
  }
  private after(why: ThinkEnd, r: LiarRound, given: BotLine[]): void {
    // 못 쓴 소식은 다음에 다시 건넨다(문제가 바뀌었으면 기억에 이미 있다)
    if (why !== 'ok' && this.r === r) this.lines.unshift(...given);
    if (why === 'stale') return;
    if (why === 'stop') return this.die('막힘');
    this.nextAt = Date.now() + (why === 'ok' ? LIAR_BOT.GAP_MS : LIAR_BOT.RETRY_MS);
    if (why === 'ok') {
      this.fails = 0;
      this.answered += 1;
      return;
    }
    this.bad += 1;
    logLine('bot', '머리가 답하지 못함', { room: this.room.id, why });
    if ((this.fails += 1) >= LIAR_BOT.FAILS) this.die('연달아 실패');
  }

  // ── 행동 옮기기(종류가 분명한 꼴만 — 모르는 것 · 이상한 값은 버린다) ─────────
  private act(a: BotAct, r: LiarRound): void {
    const room = this.room, phase = r.phase;
    /** 한 일을 적고 한다(그 행동으로 문제가 끝나면 바로 기록되므로 먼저 적는다) — 안 됐으면 지운다 */
    const mine = (did: () => boolean, act: string, o: { x?: string; name?: string; yes?: boolean } = {}): boolean => {
      const list = this.mem?.mine, row = { phase, act, ...o };
      list?.push(row);
      const ok = did();
      if (ok) trace(room.id, act, o);
      else list?.splice(list.indexOf(row), 1);
      return ok;
    };
    const seat = (): string | null => (Number.isInteger(a.who) ? (r.participants[(a.who as number) - 1] ?? null) : null);
    const x = tidy(a.x, RULES.CHAT_MAX_LENGTH);
    if (a.t === 'say') {
      mine(() => this.put(x, 'say', (t) => liarSayIn(room, r, BOT_ID, t)), 'say', { x });
    } else if (a.t === 'defense') {
      // 사람의 변론처럼 변론 창과 채팅에 같이 남는다
      if (mine(() => this.put(x, 'defense', (t) => liarDefenseIn(room, r, BOT_ID, t)), 'defense', { x })) this.post(x);
    } else if (a.t === 'guess') {
      mine(() => this.put(x, 'guess', (t) => liarGuessIn(room, r, BOT_ID, t)), 'guess', { x });
    } else if (a.t === 'done') {
      mine(() => liarDiscussEnd(room, BOT_ID, a.on !== false) === 'ok', 'done', { yes: a.on !== false });
    } else if (a.t === 'vote') {
      const who = seat();
      if (who) mine(() => liarVote(room, BOT_ID, who) === 'ok', 'vote', { name: this.name(who) });
    } else if (a.t === 'final') {
      const { kill } = a;
      if (typeof kill === 'boolean') mine(() => liarFinal(room, BOT_ID, kill) === 'ok', 'final', { yes: kill });
    } else if (a.t === 'appeal') {
      mine(() => liarAppeal(room, BOT_ID) === 'ok', 'appeal');
    } else if (a.t === 'appealVote') {
      const { yes } = a;
      if (typeof yes === 'boolean') mine(() => liarAppealVote(room, BOT_ID, yes) === 'ok', 'appealVote', { yes });
    }
  }
  /** 글 하나를 규칙에 대 보고 기록한다(기록의 자리는 판이 바뀌기 전에 찍는다) — 막히면 사람과 같은 안내만 돌려준다 */
  private put(x: string, kind: 'say' | 'defense' | 'guess' | 'chat', gate: (t: string) => ChatGate): boolean {
    if (!x) return false;
    const at = chatContext(this.room), g = gate(x);
    if (!g.ok && g.reason !== 'keyword') return false;
    noteBotChat(at, x, g.ok ? kind : 'reject');
    if (!g.ok) this.lines.push({ who: '', x, blocked: true });
    return g.ok;
  }
  private talk(x: string, r: LiarRound): void {
    if (this.put(x, 'chat', (t) => liarTalkGate(r, t))) this.post(x);
  }
  private post(x: string): void {
    const b = this.room.bot;
    if (!b) return;
    postChat(this.room, { accountId: BOT_ID, nickname: b.name, colorIndex: b.colorIndex }, x);
    this.lines.push({ who: b.name, x, own: true });
    this.remember({ name: b.name, x, own: true });
    this.quietAt = Date.now();
  }
}
