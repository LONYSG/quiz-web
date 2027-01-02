// =============================================================================
// ★★★ R183 — 도담이 라이어 한 게임을 하는 동안의 손발(게임마다 하나 — run.bot)
//   머리(bot/brain.ts · setBotBrain(…, 'liar'))를 언제 부를지 · 머리가 낸 행동을 규칙에 맞게 옮기기. 규칙 자체(차례 · 자격 · 키워드 거부 · 집계)는 engine.ts 가 본다.
//
//   ★ 볼 것은 botLook.ts 하나 — 그 자리의 사람 화면과 같다.
//   ★ 늦은 답은 버린다: 부른 때의 문제(시도)와 단계 번호(serial)를 들고 있다가 하나라도 다르면 행동 · 실패 모두 없던 일이다.
//   ★ 제때 안 냄 · 틀린 꼴 = 사람이 안 낸 것과 같다(엔진의 시간 끝). 연달아 FAILS 번 실패하거나 BotStop 이면 멎는다 → engine liarBotGone(무효 · 사람끼리).
//   ★ R184 — 듣는 머리(진짜 도담 · mind.listen)는 아래 "듣는 머리" 길로: 귀(bot/ear.ts)가 시킬 때만 큰 머리를 부르고 · 뜸을 들이고 · 때가 지난 것은 거둔다(대본 시험 sim.mjs 와 같은 때).
//   ★ R185 — 화면이 바뀌어도 공개된 것(제시어 · 정체)이 그대로면 온 말에 하던 답은 산다. 공개가 갈리면 거두고 그 말은 새 화면에서 바로 다시 받는다.
//     혼잣말(먼저 꺼낸 말 · 결과 한마디)은 아직 못 들은 말이 있으면 나가기 전에 잠깐 기다리고, 그것이 도담에게 온 말이면 그 답부터.
//     한 번에 여러 사람 말을 받았으면 답을 못 들은 사람의 말만 다시 챙긴다.
//   ★★★ R186 — 몰아 말하지 않게: 온 말의 답이 아닌 말(농담 · 방에 던진 말에 끼기 · 혼잣말)은 내보내기 직전에, 그 말을 쓰기 시작한 뒤로 친구가 말했는지 본다.
//     말했으면 거두고 새 말까지 듣고 한 번만 다시 생각하게 한다(그 사이 할 말이 없어졌으면 머리가 none) · 두 번째에도 그러면 지나간 얘기다. 온 말의 답은 이 길을 안 탄다.
//     부를 때 건네지 않은 사람에게 먼저 답했으면 그 사람의 앞선 물음도 답한 것이다(ear.addressed). 결과가 떴다고 따로 부르지 않는다 — 귀가 듣고 정한다(ear.stir).
//     듣지 않는 머리(가짜 머리)는 R183 의 길 그대로다. 행동을 규칙에 대 보는 곳(act · put)은 둘이 같다.
//   ★ 기록(trace)에 제시어 · 정체 · 표 · 답 · 막힌 글을 적지 않는다.
//   ★ 방에 접속한 사람이 하나도 없으면 부르지 않는다. 시간 · 횟수는 LIAR_BOT 한 곳(돈이 새지 않게 막는 끝이지 행동을 정하는 규칙이 아니다).
// =============================================================================
import { BOT_ID, BOT_NAME, LIAR, RULES } from '@quiz/shared';
import { botBrain, type BotAct, type BotLine, type BotMind } from '../bot/brain.js';
import { safeName } from '../bot/card.js';
import { answeredAll, Ear } from '../bot/ear.js';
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
import { freeze, sceneOf, type LiarAsk, type LiarCall, type LiarLook, type LiarMemory, type LiarScene } from './botLook.js';
import { liarAppeal, liarAppealVote, liarBotGone, liarDefenseIn, liarDiscussEnd, liarFinal, liarGuessIn, liarSayIn, liarTalkGate, liarVerdictText, liarView, liarVote, type ChatGate, type LiarRound, type LiarView } from './engine.js';
import { newsOf, sceneFor } from './news.js';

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
  /** ★ R184 듣는 머리(대본 시험의 값) — 설명 · 표를 내기 전의 뜸 · 한 답의 채팅이 여러 줄이면 앞줄 뒤 기본 + 글자마다 · 조용한 토론(말이 없은 지 · 내가 말한 지) */
  SAY_WAIT_MS: [3_500, 9_000],
  VOTE_WAIT_MS: [2_500, 6_500],
  TYPE_MS: 900,
  TYPE_CHAR_MS: 70,
  QUIET_MS: 6_500,
  SPOKE_MS: 9_000,
  /** 뜸이 단계를 넘기지 않게 끝에서 이만큼 앞 */
  EDGE_MS: 1_500,
  /** ★ R185 혼잣말을 내보내기 전에 못 들은 말을 기다리는 끝 */
  HOLD_MS: 3_500,
  /** ★ R185 온 말의 답이 이만큼 첫 줄도 안 오면(보통 1.7초) 끊고 그사이 온 말까지 묶어 한 번 다시 부른다 */
  STALL_MS: 4_500,
} as const;

/** 듣는 머리에게 부른 일 하나 — 답이 다 오고(ended) 나온 것을 다 내보내면(out 이 빔) 끝난다 */
interface Work {
  kind: LiarAsk;
  r: LiarRound;
  serial: number;
  call: LiarCall;
  job: ThinkJob | null;
  t0: number;
  wait: number;
  out: { a: BotAct; at: number }[];
  typedAt: number;
  ended: boolean;
  none: boolean;
  /** 내보낸 채팅 수 · 답을 들은 사람 · 대화를 되돌릴 때 알릴 "그래도 한 일" */
  said: number;
  told: Set<string>;
  did: string[];
  /** 단계의 행동을 받았다(한 번에 하나) */
  got: boolean;
  /** ★ R186 — 얘기가 넘어가 한 번 거두고 다시 생각한 것 */
  second: boolean;
}
/** 지금까지 공개된 것 — 이것이 달라지면 앞에서 쓴 말은 어색하다(0 아무것도 · 1 라이어가 누구인지 · 2 제시어까지) */
const shown = (r: LiarRound): number => (['appeal', 'appealVote', 'reveal'].includes(r.phase) ? 2 : r.phase === 'guess' || (r.phase === 'verdict' && r.verdict?.kind !== 'alive') ? 1 : 0);
const NO_CALL: LiarCall = { mail: [], room: [], play: [], heart: null };
const between = ([a, b]: readonly [number, number] | readonly number[]): number => a! + Math.random() * (b! - a!);
/** 40자(엔진이 자르는 수)를 넘으면 마지막 문장부호 · 띄어쓰기에서 — 말이 잘린 채 나가지 않게 */
export function fitSay(x: string): string {
  if ([...x].length <= LIAR.SAY_MAX_CHARS) return x;
  const head = [...x].slice(0, LIAR.SAY_MAX_CHARS).join('');
  const mark = Math.max(...['.', '?', '!', '…', '~', ','].map((c) => head.lastIndexOf(c))), gap = head.lastIndexOf(' ');
  return mark >= 12 ? head.slice(0, mark + 1).replace(/,$/, '') : gap >= 12 ? head.slice(0, gap) : head;
}
/** 도담에게 보이는 이름 — 씻은 꼴이 "도담"이나 다른 사람과 겹치면 번호를 붙인다(이름으로 찍으므로 한 이름 = 한 사람) */
class Names {
  private by = new Map<string, string>();
  of(nick: string): string {
    let x = this.by.get(nick);
    if (x) return x;
    const base = safeName(nick), used = new Set([BOT_NAME, ...this.by.values()]);
    x = base;
    for (let i = 2; used.has(x); i += 1) x = `${base} ${i}`;
    this.by.set(nick, x);
    return x;
  }
}

const tidy = (v: unknown, max: number): string => (typeof v === 'string' ? [...v.normalize('NFC').replace(/\s+/g, ' ').trim()].slice(0, max).join('') : '');

/** 게임을 시작할 때 — 도담이 앉아 있고 라이어의 머리가 있을 때만 */
export function openLiarBot(room: Room): LiarBot | null {
  const brain = botBrain('liar');
  if (!room.bot || !brain) return null;
  try {
    const names = new Names();
    return new LiarBot(room, brain.open({ roomId: room.id, gameId: room.game?.gameId ?? null, mode: 'liar', people: [...room.players.values()].map((p) => names.of(p.nickname)), order: room.game?.botOrder ?? null, voice: room.game?.botVoice ?? null }), names);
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
  // 듣는 머리
  private ear: Ear | null = null;
  private work: Work | null = null;
  /** 이 단계에서: 변론을 냈다 · 조용할 때 한 번 불렀다 · 막힌 설명 수 */
  private defended = false;
  private idled = false;
  /** ★ R186 — 거둔 혼잣말을 다시 생각하게 할 차례 */
  private relook = false;
  /** 이 단계에 들어서기 전의 공개 정도 */
  private open = 0;
  private blocked = 0;

  constructor(
    private room: Room,
    private mind: BotMind,
    private label: Names = new Names(),
  ) {
    this.gameId = room.game?.gameId ?? null;
    this.inRoom = this.people();
    if (mind.listen) this.ear = new Ear(room.id, mind, () => this.die('막힘'), () => [...this.inRoom.values()], () => this.r && `${this.r.attempt}:${this.r.serial}`);
    // ★ R185 — 로비에서 나눈 말과 아직 답을 못 들은 말을 이어받는다
    const lobby = this.ear && room.lounge?.leave();
    if (lobby) {
      for (const l of lobby.lines) mind.note?.({ ...l, ...(l.who ? { who: this.label.of(l.who) } : {}) });
      this.ear!.mail.push(...lobby.mail.map((l) => ({ ...l, who: this.label.of(l.who) })));
    }
  }

  private people = (): Map<string, string> => new Map([...this.room.players].map(([id, p]) => [id, this.label.of(p.nickname)]));
  /** 나간 사람도 그 문제 동안은 이름으로 부른다 */
  private name = (id: string): string => this.names.get(id) ?? '나간 사람';
  private same(r: LiarRound, serial: number): boolean {
    const run = this.room.game?.liar;
    return this.alive && !this.ended && run?.bot === this && run.cur === r && r.serial === serial && this.room.state === 'LIAR' && getRoom(this.room.id) === this.room && this.watched();
  }
  private watched = (): boolean => [...this.room.players.values()].some((p) => p.connected);

  // ── 게임이 알려 주는 것 ────────────────────────────────────────────────────
  hear(nick: string, x: string): void {
    if (!this.alive || !this.mem || !this.r) return;
    const who = this.label.of(nick), r = this.r;
    this.add({ who, x, at: Date.now(), ...(r.phase === 'defense' && r.accused !== null && this.name(r.accused) === who ? { fact: true as const } : {}) }, true);
    this.quietAt = Date.now();
    this.remember({ name: who, x });
  }
  news(x: string): void {
    if (this.alive) this.add({ who: '', x }, true);
  }
  /** 방에 보인 줄 하나 — 듣는 머리는 바로 받아 차례대로 지닌다(ear = 귀에도) · 아니면 다음에 부를 때까지 모은다 */
  private add(l: BotLine, ear: boolean): void {
    if (this.ear) {
      this.mind.note?.(l);
      if (ear) this.ear.note(l);
      return;
    }
    this.lines.push(l);
    if (this.lines.length > 60) this.lines.shift();
  }
  private remember(l: { name: string; x: string; own?: true; to?: string }): void {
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
    if (this.ear) this.moved(v);
    this.job?.cancel();
    this.asks = 0;
    this.out = [];
    this.nextAt = Date.now();
    if (!this.ear) this.quietAt = Date.now();
    this.note(v);
    if (r.phase === 'reveal') this.close(r, v);
  }
  private begin(r: LiarRound, v: LiarView): void {
    this.r = r;
    this.serial = -1;
    this.calls = this.answered = this.bad = 0;
    this.lines = [];
    this.names = new Map(v.participants.map((a) => [a, a === BOT_ID ? (this.room.bot?.name ?? BOT_NAME) : this.label.of(this.room.players.get(a)?.nickname ?? '나간 사람')]));
    this.mem = { round: r.no, attempt: r.attempt, mode: v.mode, topic: v.nameKo, word: v.keyword, seats: v.participants.map(this.name), says: [], defenses: [], chat: [], events: [], mine: [] };
    trace(this.room.id, 'round', { no: r.no, attempt: r.attempt });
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
    if (this.work) this.withdraw(this.work);
    this.shut();
    if (this.ear) this.room.lounge?.back(this.ear.mail); // ★ R185 — 마지막 물음은 결과 화면에서 답한다
    const pay = this.room.game?.botEnd;
    if (this.room.game) this.room.game.botEnd = undefined;
    pay?.(this.played);
  }
  private shut(): void {
    this.ear?.close();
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
    if (this.work) this.withdraw(this.work);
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
    if (this.ear) return this.tickEar(this.ear, r, now);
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
  private act(a: BotAct, r: LiarRound): boolean {
    const room = this.room, phase = r.phase;
    /** 한 일을 적고 한다(그 행동으로 문제가 끝나면 바로 기록되므로 먼저 적는다) — 안 됐으면 지운다 */
    const mine = (did: () => boolean, act: string, o: { x?: string; name?: string; yes?: boolean } = {}): boolean => {
      const list = this.mem?.mine, row = { phase, act, ...o };
      list?.push(row);
      const ok = did();
      if (ok) trace(room.id, 'act', { act });
      else list?.splice(list.indexOf(row), 1);
      return ok;
    };
    const seat = (): string | null => (Number.isInteger(a.who) ? (r.participants[(a.who as number) - 1] ?? null) : null);
    const x = tidy(a.x, RULES.CHAT_MAX_LENGTH);
    if (a.t === 'say') {
      return mine(() => this.put(x, 'say', (t) => liarSayIn(room, r, BOT_ID, t)), 'say', { x });
    } else if (a.t === 'defense') {
      // 사람의 변론처럼 변론 창과 채팅에 같이 남는다
      const ok = mine(() => this.put(x, 'defense', (t) => liarDefenseIn(room, r, BOT_ID, t)), 'defense', { x });
      if (ok) this.post(x, a.to, true);
      return ok;
    } else if (a.t === 'guess') {
      return mine(() => this.put(x, 'guess', (t) => liarGuessIn(room, r, BOT_ID, t)), 'guess', { x });
    } else if (a.t === 'done') {
      return mine(() => liarDiscussEnd(room, BOT_ID, a.on !== false) === 'ok', 'done', { yes: a.on !== false });
    } else if (a.t === 'vote') {
      const who = seat();
      if (who) return mine(() => liarVote(room, BOT_ID, who) === 'ok', 'vote', { name: this.name(who) });
    } else if (a.t === 'final') {
      const { kill } = a;
      if (typeof kill === 'boolean') return mine(() => liarFinal(room, BOT_ID, kill) === 'ok', 'final', { yes: kill });
    } else if (a.t === 'appeal') {
      return mine(() => liarAppeal(room, BOT_ID) === 'ok', 'appeal');
    } else if (a.t === 'appealVote') {
      const { yes } = a;
      if (typeof yes === 'boolean') return mine(() => liarAppealVote(room, BOT_ID, yes) === 'ok', 'appealVote', { yes });
    }
    return false;
  }
  /** 글 하나를 규칙에 대 보고 기록한다(기록의 자리는 판이 바뀌기 전에 찍는다) — 막히면 사람과 같은 안내만 돌려준다 */
  private put(x: string, kind: 'say' | 'defense' | 'guess' | 'chat', gate: (t: string) => ChatGate): boolean {
    if (!x) return false;
    const at = chatContext(this.room), g = gate(x);
    if (!g.ok && g.reason !== 'keyword') return false;
    noteBotChat(at, x, g.ok ? kind : 'reject');
    if (!g.ok) {
      trace(this.room.id, 'blocked', { kind });
      this.add({ who: '', x, blocked: true }, false);
    }
    return g.ok;
  }
  private talk(x: string, r: LiarRound, to?: unknown): boolean {
    const ok = this.put(x, 'chat', (t) => liarTalkGate(r, BOT_ID, t));
    if (ok) this.post(x, to);
    return ok;
  }
  private post(x: string, to?: unknown, fact = false): void {
    const b = this.room.bot;
    if (!b) return;
    postChat(this.room, { accountId: BOT_ID, nickname: b.name, colorIndex: b.colorIndex }, x);
    this.add({ who: b.name, x, own: true, ...(typeof to === 'string' && to ? { to } : {}), ...(fact ? { fact } : {}) }, true);
    this.remember({ name: b.name, x, own: true, ...(typeof to === 'string' && to ? { to } : {}) });
    this.quietAt = Date.now();
    if (this.ear) this.ear.spokeAt = this.quietAt;
  }

  // ── ★★★ R184 듣는 머리 ─────────────────────────────────────────────────────
  private scene = (v: LiarView, now: number): LiarScene => sceneOf(v, this.name, now);
  /** 단계가 바뀌었다 — 때가 지난 일을 거두고 · 이 단계의 소식을 머리에 건넨다 */
  private moved(v: LiarView): void {
    const w = this.work, r = this.r!, open = shown(r);
    // 이 단계에 내 할 일이 있으면 거둔다 — 그 할 일을 바로 부르며 온 말도 같이 건넨다(내 설명 · 변론 · 추측 자리의 채팅은 그 자리의 것이 되기도 한다)
    const seat = this.wants(v) !== null || v.phase === 'assign';
    if (w && !(w.kind === 'liar.talk' && w.r === r && open === this.open && !seat && !(this.mySay && v.phase === 'spotlight'))) this.withdraw(w);
    this.open = open;
    this.mySay = v.phase === 'describe' && v.turn === BOT_ID;
    this.defended = this.idled = this.relook = false;
    if (!(v.phase === 'describe' && v.turn === BOT_ID)) this.blocked = 0;
    const k = this.scene(v, Date.now()), l = newsOf(k);
    if (l) this.mind.note?.(l);
    // 결과는 귀도 듣는다 — 낄지 말지는 평소처럼 귀가 정한다. 도담이 믿던 것이 뒤집혔으면 그 까닭을 바로 머리에(할 말이 없으면 none)
    if (v.phase === 'reveal' && l) {
      this.ear!.note(l);
      const why = this.flipped(v);
      if (why) this.ear!.heart = why;
      else this.ear!.stir();
    }
    if (v.phase === 'verdict' && v.verdict) this.add({ who: '', x: liarVerdictText(v.verdict, this.name), fact: true }, true);
    // 듣기에도 설명 원문을 준다(R185 — 글 A 도: 누구의 설명을 두고 하는 말인지 알아야 한다)
    const s = k.says.at(-1);
    if (v.phase === 'spotlight' && s) this.ear!.note({ who: '', x: `${k.seats[s.no - 1]?.name}의 설명: "${s.text}"` });
  }
  /** ★ R186 — 결과가 도담이 믿던 것(변론까지 듣고 죽이자 · 살리자로 정한 것)을 뒤집었나. 지목 표가 빗나간 것은 흔한 일이라 까닭으로 치지 않는다(귀가 정한다) */
  private flipped(v: LiarView): string | null {
    if (!v.liar) return null;
    if (v.liar === BOT_ID) return v.mode === 'fool' ? '너는 네가 라이어인 줄 몰랐는데, 라이어는 너였다' : null;
    const m = this.mem?.mine.filter((x) => x.act === 'final').at(-1), liar = this.name(v.liar);
    if (!m || !v.accused || m.yes === (v.accused === v.liar)) return null;
    return m.yes ? `네가 죽이자고 한 ${this.name(v.accused)}은(는) 라이어가 아니었다. 라이어는 ${liar}` : `네가 살리자고 한 ${this.name(v.accused)}이(가) 라이어였다`;
  }
  private mySay = false;
  private tickEar(ear: Ear, r: LiarRound, now: number): void {
    this.deliver(r, now);
    if (!this.same(r, this.serial)) return;
    let v = liarView(this.room, BOT_ID)!;
    // [토론 끝] — 사람이 모두 눌렀으면 도담 몫은 서버가(취소하면 같이)
    if (v.phase === 'discuss') {
      const all = v.discussDone - (v.myDiscussDone ? 1 : 0) >= v.discussNeed - 1;
      if (all !== v.myDiscussDone) {
        liarDiscussEnd(this.room, BOT_ID, all);
        if (!this.same(r, this.serial)) return;
        v = liarView(this.room, BOT_ID)!;
        if (v.phase !== 'discuss') return;
      }
    }
    const w = this.work;
    ear.tick(now, { word: null, drawer: '', scene: sceneFor(this.scene(v, now), this.mind.playful === true), answering: w && !w.none ? this.left(w) : [] });
    if (w) {
      // 변론을 여러 줄 내보내는 중에 질문이 왔다 — 남은 줄을 거두고 질문부터
      if (w.kind === 'liar.defense' && w.ended && w.said > 0 && w.out.length && ear.mail.length) {
        this.withdraw(w);
        this.defended = true;
      } else if (w.ended && !w.out.length) this.finish(w);
      // 먼저 꺼내려던 말보다 온 말이 먼저다(아직 한 줄도 안 나갔으면 거둔다 — 받으려던 방의 말은 같이 다시)
      else if (this.idle(w) && !w.said && ear.mail.length) {
        this.withdraw(w);
        ear.release(w.call.room);
      } else if (w.kind === 'liar.talk' && !w.ended && !w.said && !w.out.length && now - w.t0 >= LIAR_BOT.STALL_MS && ear.stalled(w.call.mail)) this.withdraw(w);
      else return;
    }
    if (now < this.nextAt || this.calls >= LIAR_BOT.CALLS) return;
    const duty = v.phase === 'defense' && this.defended ? null : this.wants(v);
    if (duty && this.asks < (duty === 'liar.appeal' ? 1 : LIAR_BOT.ASKS) && this.blocked < 2) {
      this.asks += 1;
      return this.start(duty, v, r, now, { ...NO_CALL, mail: duty === 'liar.say' || duty === 'liar.guess' ? [] : ear.takeMail(), ...(this.blocked ? { blocked: true } : {}) });
    }
    // 내 설명 · 내 추측 자리에서는 채팅을 치지 않는다 · 2초짜리 알림(동점 · 결과)에서는 답이 늦으니 다음 단계에서
    if (duty === 'liar.say' || duty === 'liar.guess' || v.phase === 'assign' || v.phase === 'tie' || v.phase === 'verdict') return;
    // 거둔 말은 그사이 온 말을 듣고 나서 다시 생각한다
    if (this.relook && !ear.mail.length && ear.unheard !== null && now - ear.unheard < LIAR_BOT.HOLD_MS) return;
    if (ear.wants(now)) {
      const { mail, room, play, heart } = ear.take(now);
      return this.start('liar.talk', v, r, now, { mail, room, play, heart });
    }
    // ★ R188 — 혼잣말은 방금 온 말을 듣고 나서 정한다(R187 에서 여섯 번 불러 다섯 번을 거뒀다)
    if (this.mind.lean && ear.unheard !== null) return;
    if (v.phase === 'discuss' && !this.idled && now - Math.max(v.phaseStartedAt, this.quietAt) >= LIAR_BOT.QUIET_MS && now - (ear.spokeAt ?? 0) > LIAR_BOT.SPOKE_MS) {
      this.idled = true;
      this.start('liar.idle', v, r, now, NO_CALL);
    }
  }
  private start(kind: LiarAsk, v: LiarView, r: LiarRound, now: number, call: LiarCall): void {
    const end = v.phaseEndsAt - LIAR_BOT.EDGE_MS - now;
    const wait = kind === 'liar.say' ? between(LIAR_BOT.SAY_WAIT_MS) : kind === 'liar.vote' || kind === 'liar.final' || kind === 'liar.appealVote' ? between(LIAR_BOT.VOTE_WAIT_MS) : 0;
    const w: Work = { kind, r, serial: r.serial, call, job: null, t0: now, wait: Math.max(0, Math.min(wait, end)), out: [], typedAt: 0, ended: false, none: false, said: 0, told: new Set(), did: [], got: false, second: this.relook };
    this.relook = false;
    this.work = w;
    this.calls += 1;
    trace(this.room.id, 'call', { why: kind, phase: v.phase, round: r.no, mail: call.mail.map((l) => `${l.who}: ${l.x}`), toss: call.room.length, play: call.play.length, heart: call.heart !== null });
    // 채팅 줄은 머리가 note 로 받은 바로 그 줄이어야 "너에게 온 말"을 찾는다 → 화면만 복사해 얼린다
    const look: LiarLook = { kind, now: freeze(structuredClone(this.scene(v, now))), lines: [], past: [], call, talk: this.mem?.chat.slice() ?? [] };
    w.job = think(this.mind, look, {
      valid: () => this.work === w && this.same(r, this.serial),
      timeoutMs: LIAR_BOT.THINK_MS,
      onAct: (a) => this.take(w, a),
      onEnd: (why) => this.over(w, why, r),
    });
  }
  /** 머리가 낸 줄 하나 — 내보낼 때를 정해 둔다(첫 채팅은 바로 · 이어지는 채팅은 사람이 치는 만큼 · 단계의 행동은 뜸) */
  private take(w: Work, a: BotAct): void {
    const now = Date.now();
    if (a.t === 'none') {
      w.none = true;
      return;
    }
    let at = Math.max(now, w.t0 + w.wait);
    if (a.t === 'chat' || a.t === 'defense') {
      const n = typeof a.x === 'string' ? [...a.x.trim()].length : 0;
      if (!n) return;
      at = w.typedAt ? Math.max(now, w.typedAt + LIAR_BOT.TYPE_MS + LIAR_BOT.TYPE_CHAR_MS * n) : now;
      w.typedAt = at;
    } else if (w.got) return;
    else w.got = true;
    const i = w.out.findIndex((o) => o.at > at);
    w.out.splice(i < 0 ? w.out.length : i, 0, { a, at });
    if (at <= now) this.deliver(w.r, now);
  }
  /** 누가 불러서가 아니라 스스로 꺼내는 말인가 */
  private idle = (w: Work): boolean => !w.call.mail.length && (w.kind === 'liar.talk' || w.kind === 'liar.idle');
  /** 온 말의 답이 아닌 채팅인가 — 하면 좋고 안 해도 되는 말 */
  private optional = (w: Work, a: BotAct): boolean => a.t === 'chat' && (w.kind === 'liar.talk' || w.kind === 'liar.idle') && !answeredAll(a.to, w.call.mail, safeName).length;
  private deliver(r: LiarRound, now: number): void {
    for (let w = this.work; w && w === this.work && w.out.length && w.out[0]!.at <= now; ) {
      // 변론 중에 쓴 답이 변론이 끝난 뒤 닿으면 그냥 채팅으로(변론 자리로 내면 버려진다)
      const a: BotAct = w.out[0]!.a.t === 'defense' && r.phase !== 'defense' ? { ...w.out[0]!.a, t: 'chat' } : w.out[0]!.a;
      const chat = a.t === 'chat' || a.t === 'defense';
      // 혼잣말 — 방금 온 말을 아직 못 들었으면 듣고 나서(도담에게 온 말이면 tickEar 가 거두고 그 답부터)
      const ear = this.ear!;
      // ★ R186 — 꼭 안 해도 되는 말은 지금도 할 말인지 다시 본다
      if (this.optional(w, a) && ear.movedOn(w.t0)) {
        if (this.idle(w) && !w.said) {
          this.withdraw(w);
          if (w.second) return;
          ear.release(w.call.room);
          if (w.call.heart !== null) ear.heart ??= w.call.heart;
          this.relook = w.call.room.length > 0 || w.call.heart !== null;
          return;
        }
        w.out.shift();
        trace(this.room.id, 'skip', { why: w.kind, ms: now - w.t0 });
        this.add({ who: '', x: typeof a.x === 'string' ? a.x : '', dropped: true }, false);
        continue;
      }
      if (chat && !w.said && this.idle(w) && (ear.mail.length || (ear.unheard !== null && now - ear.unheard < LIAR_BOT.HOLD_MS))) return;
      // 단계의 행동은 답이 다 온 뒤에(그 행동으로 단계가 넘어가면 받던 답이 끊겨 대화에 안 남는다)
      if (!chat && !w.ended) return;
      w.out.shift();
      const x = typeof a.x === 'string' ? a.x.trim() : '', cut = a.t === 'say' || a.t === 'defense' ? fitSay(x) : x;
      if (chat) {
        w.said += 1;
        w.did.push(`너는 방금 이렇게 말했다: ${cut}`);
        if (a.t === 'defense' ? this.act({ ...a, x: cut }, r) : this.talk(tidy(x, RULES.CHAT_MAX_LENGTH), r, a.to)) {
          trace(this.room.id, 'said', { why: w.kind, ms: now - w.t0, to: a.to });
          this.replied(w, a.to, now);
        }
        else {
          w.said -= 1;
          w.did.pop();
        }
      } else {
        w.did.push(a.t === 'vote' ? `너는 방금 ${this.r && Number.isInteger(a.who) ? this.name(r.participants[(a.who as number) - 1] ?? '') : ''}을(를) 찍었다` : '너는 방금 할 일을 냈다');
        const ok = this.act({ ...a, x: cut }, r);
        if (ok) trace(this.room.id, 'done', { why: w.kind, ms: now - w.t0 });
        else {
          w.did.pop();
          if (a.t === 'say') this.blocked += 1;
          if (a.t === 'vote') this.add({ who: '', x: '네가 적은 이름은 지금 찍을 수 있는 사람이 아니라 표가 들어가지 않았다' }, false);
        }
      }
      if (cut !== x) this.add({ who: '', x: `네 말은 40자에서 잘려 "${cut}"까지만 나갔다` }, false);
    }
  }
  /** 이 말로 답을 들은 사람 */
  private replied(w: Work, to: unknown, now: number): void {
    const all = answeredAll(to, w.call.mail, safeName);
    // 건네지 않은 사람에게 먼저 답했다 — 화면에서 본 그 사람의 물음은 답을 들었다
    if (!all.length && typeof to === 'string' && ![...w.call.room, ...w.call.play].some((l) => safeName(l.who) === safeName(to)) && this.ear!.addressed(safeName(to), w.t0, safeName)) trace(this.room.id, 'addressed', { to });
    for (const who of all) {
      if (w.told.has(who)) continue;
      w.told.add(who);
      const mine = w.call.mail.filter((l) => safeName(l.who) === who);
      this.ear!.answered(mine, w.t0);
      trace(this.room.id, 'replied', { to: who, x: mine.map((l) => l.x), ms: now - (this.ear!.at(mine.at(-1)!) ?? now) });
    }
  }
  private left = (w: Work): BotLine[] => w.call.mail.filter((l) => !w.told.has(safeName(l.who)));
  /** 다 내보냈다 */
  private finish(w: Work): void {
    this.work = null;
    if (w.kind === 'liar.defense') this.defended = true;
    // 듣기로 했으면(none) 그대로 · 아니면 아직 답을 못 들은 사람의 말만 한 번 더
    if (!w.none) this.ear!.again(this.left(w));
    else if (!w.said && w.call.mail.length) trace(this.room.id, 'listened', { n: w.call.mail.length });
  }
  /** 때가 지났다 · 끊겼다 — 못 내보낸 것을 버리고 그 부르기를 없던 일로(이미 나간 것은 알린다) */
  private withdraw(w: Work): void {
    if (this.work !== w) return;
    if (w.ended && !w.out.length) return this.finish(w);
    this.work = null;
    trace(this.room.id, 'drop', { why: w.kind, left: w.out.length, waiting: !w.ended, ms: Date.now() - w.t0, to: this.r?.phase });
    w.job?.cancel();
    this.mind.undo?.(w.did);
    if (!w.none) this.ear!.back(this.left(w));
  }
  private over(w: Work, why: ThinkEnd, r: LiarRound): void {
    if (why === 'ok') {
      w.ended = true;
      this.fails = 0;
      this.answered += 1;
      return;
    }
    if (this.work !== w) return;
    // 늦은 실패는 실패가 아니다(살아남은 채팅이라도 부른 단계가 지났으면)
    const late = r.serial !== w.serial;
    this.withdraw(w);
    if (!late) this.after(why, r, []);
  }
}
