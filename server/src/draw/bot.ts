// =============================================================================
// ★★★ R179 — 도담이 캐치마인드 한 판을 하는 동안의 손발 (판마다 하나 — run.bot)
//   머리(bot/brain.ts)를 언제 부를지 · 머리가 낸 행동을 규칙에 맞게 옮기기. 규칙 자체(정답 · 막힌 글 · 단계)는 engine.ts 가 본다.
//
//   ★ 판정 · tick 은 여기서 기다리지 않는다: 머리는 think.ts(뒤에서) · 손은 pen.ts(뒤에서) · 둘 다 "그 차례가 아직 맞나"(same)를 걸음마다 본다.
//   ★ 정답을 말하는 길은 막혀 있다: 제시어가 든 말은 알아챔이 될 뿐 어디에도 나가지 않는다(say · guess 둘 다).
//   ★ 시간 · 횟수는 전부 BOT_PLAY 한 곳.
// =============================================================================

import { BOT_ID, BOT_NAME, DRAW, drawInitials, drawLengthHint, drawThumb, isDrawHintKind, normalizeAnswer } from '@quiz/shared';
import type { BotAct, BotLine, BotMind } from '../bot/brain.js';
import { botBrain } from '../bot/brain.js';
import { answeredAll, answeredBy, Ear } from '../bot/ear.js';
import { trace } from '../bot/trace.js';
import { think, type ThinkEnd, type ThinkJob } from '../bot/think.js';
import { chatContext, noteBotChat, type ChatKind } from '../chatlog/log.js';
import { insertBotRound } from '../db/draw.js';
import { emitRoom } from '../rooms/emit.js';
import { postChat } from '../rooms/post.js';
import { getRoom } from '../rooms/registry.js';
import { broadcastSystem } from '../rooms/systemChat.js';
import type { Room } from '../rooms/types.js';
import { logErr, logLine } from '../log.js';
import { freshLook, guessLook, moreLook, rateLook, startLook, tableLook, type BotCall } from './botLook.js';
import { drawLeak } from './botLeak.js';
import { botCanAloneSolve, botFirstStroke, botFold, botNotice, botPickWord, drawChatGate, drawClear, drawFill, drawHint, drawMentions, drawStroke, drawUndo, type DrawRound, type DrawRun } from './engine.js';
import { cleanShape, Pen } from './pen.js';
import { paintSeeds } from './picture.js';

/** 검사 서버에서만 줄여 쓴다(실 서버에는 두지 않는다) */
const ms = (name: string, base: number): number => Number(process.env[name] ?? base);
export const BOT_PLAY = {
  /** 차례가 온 뒤 이 안에 첫 모양이 안 오면 그 차례를 접는다 */
  FIRST_MS: ms('BOT_FIRST_MS', 25_000),
  /** 한 번 부르는 시간의 끝 · ★ R185 말(밑그림이 아닌 것)은 더 짧게 — 실제 게임에서 가장 긴 것이 8.8초였다 */
  THINK_MS: ms('BOT_THINK_MS', 45_000),
  TALK_THINK_MS: ms('BOT_THINK_MS', 20_000),
  /** ★ R185 — 혼잣말을 내보내기 전에 못 들은 말을 기다리는 끝 */
  HOLD_MS: 3_500,
  /** ★ R185 온 말의 답이 이만큼 아무것도 안 오면(그림 사진과 함께라 보통 3.6초 · 백에 하나가 7초) 끊고 한 번 다시 */
  STALL_MS: 7_000,
  /** 한 번 끝난 뒤 다음까지 · 실패한 뒤 다음까지 */
  GAP_MS: ms('BOT_GAP_MS', 1_200),
  RETRY_MS: ms('BOT_RETRY_MS', 3_000),
  /** 새 말이 없어도 바뀐 그림을 다시 보는 간격 · 손이 비고 조용할 때 스스로 나서는 간격 */
  LOOK_MS: ms('BOT_LOOK_MS', 5_000),
  IDLE_MS: ms('BOT_IDLE_MS', 12_000),
  /** 그림 하나에 부르는 횟수 · 한 번에 내는 말 수 · 말과 말 사이 */
  CALLS: 40,
  TALK: 4,
  TALK_MS: 900,
  TEXT_MAX: 120,
  /** 연달아 실패 · 연달아 접기 — 넘으면 그 판에서는 더 부르지 않는다 */
  FAILS: 3,
  FOLDS: 2,
  /** 아무도 없는 방에서 도담 혼자 그리는 시간 · 알아챈 뒤 맞힐 사람이 모두 사라진 채 기다리는 시간 */
  EMPTY_MS: 10_000,
  ALONE_MS: 5_000,
  /** 혼자 하기 결과의 한마디를 기다리는 시간 */
  PICK_MS: ms('BOT_PICK_MS', 15_000),
  /** ★ R180 — 듣는 머리(진짜)일 때만. 추측과 추측 사이 4.2~6초 · 그리며 손이 비고 조용할 때 6~15초 · 맞히며 방이 조용할 때 9~18초 */
  GUESS_MS: 4_200,
  GUESS_MORE_MS: 1_800,
  QUIET_MINE_MS: [6_000, 15_000],
  QUIET_MS: [9_000, 18_000],
  /** 그림만 바뀌어 불렀을 때 방금 말했으면 말은 삼킨다 */
  MUTE_MS: 4_000,
  /** 새 눈: 두 번 틀린 뒤 · 그림이 달라졌을 때 · 15초 간격 · 그림 하나에 네 번 */
  FRESH: { MISS: 2, GAP_MS: 15_000, MAX: 4 },
  /** ★ R188 아껴 부르기: 눈이 그림이 바뀔 때마다(5초 간격) 본다 · 그림 하나에 이만큼 · 아무도 안 받은 혼잣말 뒤에는 이 배로 더 기다린다 */
  LEAN: { GAP_MS: 5_000, MAX: 20, IDLE_GROW: 1.6, QUIET_MS: [5_000, 9_000], /** 선이 이만큼(지금까지의 비율) 늘어야 다시 본다 · 펜이 이만큼 멎으면 조금 바뀐 것도 본다 · 말 머리가 지금 그림을 보러 가면 눈은 이만큼 미룬다 */ INK: 0.2, /** 첫 획만 보고 찍지 않게 */ FIRST_MS: 2_500, REST_MS: 2_500, YIELD_MS: 2_500, /** 다 그려 멎은 그림도 못 맞혔으면 이만큼마다 다시(틀린 답을 뺀 새 눈으로) */ AGAIN_MS: 8_000, AGAIN: 4 },
  /** 답이 비쳐 막힌 말을 다시 받아칠 기회(그림 하나에) */
  REDO: 6,
  /** 저장하는 그림의 끝(JSON 글자 수) */
  SAVE_MAX: 200_000,
} as const;

const tidy = (v: unknown): string => {
  const x = (typeof v === 'string' ? v : '').normalize('NFC').replace(/\s+/g, ' ').trim();
  if (x.length <= BOT_PLAY.TEXT_MAX) return x;
  const c = x.slice(0, BOT_PLAY.TEXT_MAX), i = Math.max(...['.', '!', '?', '~', '…'].map((p) => c.lastIndexOf(p)), c.lastIndexOf(' '));
  return `${c.slice(0, i > 50 ? i + 1 : BOT_PLAY.TEXT_MAX - 1).trim()}…`;
};
const some = ([a, b]: readonly number[]): number => a! + Math.random() * (b! - a!);
const between = (v: unknown, a: number, b: number, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d);

/** 판을 시작할 때 — 도담이 앉아 있고 머리가 있을 때만 */
export function openDrawBot(room: Room): DrawBot | null {
  const brain = botBrain();
  if (!room.bot || !brain) return null;
  try {
    return new DrawBot(room, brain.open({ roomId: room.id, gameId: room.game?.gameId ?? null, mode: 'draw', people: [...room.players.values()].map((p) => p.nickname), order: room.game?.botOrder ?? null }));
  } catch (err) {
    logErr('[bot] ★ 머리를 못 열었다:', err);
    return null;
  }
}


export class DrawBot {
  /** 이 판에서 움직일 수 있나(거짓이면 차례 · 셈에서 빠진다) */
  alive = true;
  /** 도담이 맞혀 끝낸 그림 수(혼자 하기 결과) */
  solved = 0;
  /** ★ R180 — 값을 받을 문제 수: 끝까지 간 그림 가운데 도담이 움직일 수 있었던 것 */
  played = 0;
  /** 이 판에서 머리가 제대로 답한 횟수(0 이면 한 문제도 안 받는다) */
  worked = 0;
  private ended = false;
  private turn = 0;
  private lines: BotLine[] = [];
  private job: ThinkJob | null = null;
  /** ★ R180 — 듣는 머리: 밑그림은 말과 겹쳐 돈다 · 새 눈도 따로 */
  private sketch: ThinkJob | null = null;
  private eye: ThinkJob | null = null;
  private ear: Ear | null = null;
  private word: string | null = null;
  private clue: string[] = [];
  private said = '';
  private bad = 0;
  private redo = 0;
  private cheer = false;
  private guessAt: number | null = null;
  private held: { a: BotAct; at: number } | null = null;
  private quietFor = 0;
  /** ★ R188 — 말 모델이 마지막으로 말한 때(눈이 찍은 것은 안 센다) · 이 그림에서 아무도 안 받은 혼잣말 수 */
  private chatAt = 0;
  private alone = 0;
  /** ★ R188 — 이 그림에서 친구들이 친 말(눈에게) */
  private talked: BotLine[] = [];
  /** ★ R188 — 눈이 마지막으로 본 선의 길이 · 그림이 마지막으로 바뀐 때 */
  private ink = 0;
  private moved = { sig: '', at: 0 };
  /** ★ R188 — 첫 획이 온 때 · 멎은 그림을 다시 본 횟수 */
  private firstInk: number | null = null;
  private still = 0;
  private eyes = { n: 0, at: 0, sig: '' };
  private people = new Map<string, string>();
  private pen: Pen | null = null;
  private r: DrawRound | null = null;
  private second: Parameters<typeof botPickWord>[2] = null;
  /** 이번 그림: 부른 횟수 · 답한 횟수 · 모양을 받았나 · 다음에 불러도 되는 때 · 마지막으로 본 그림 · 본 때 · 틀린 추측 */
  private calls = 0;
  private answered = 0;
  private got = false;
  private nextAt = 0;
  private seen = '';
  private seenAt = 0;
  private quietAt = 0;
  private misses: string[] = [];
  private out: { a: BotAct; at: number; mail?: BotLine[] }[] = [];
  /** ★ R185 — 지금 부르고 있는 말: 왜 불렀나 · 답을 들은 사람 · 무엇이든 냈나 */
  private now: { call: BotCall; told: Set<string>; did: boolean; t0: number; table: boolean } | null = null;
  private outAt = 0;
  private fails = 0;
  private folds = 0;
  private emptyAt: number | null = null;
  private aloneAt: number | null = null;
  private vote: { no: number | null } | null = null;

  private gameId: string | null;

  constructor(
    private room: Room,
    private mind: BotMind,
  ) {
    this.gameId = room.game?.gameId ?? null;
    if (mind.listen) this.ear = new Ear(room.id, mind, () => this.die('막힘'), () => [...room.players.values()].map((p) => p.nickname));
    for (const p of room.players.values()) this.people.set(p.accountId, p.nickname);
    // ★ R185 — 로비에서 나눈 말과 아직 답을 못 들은 말을 이어받는다
    const lobby = this.ear && room.lounge?.leave();
    if (lobby) {
      this.lines.push(...lobby.lines);
      this.ear!.mail.push(...lobby.mail);
    }
  }

  private get run(): DrawRun | null {
    return this.room.game?.draw ?? null;
  }
  /** 그 차례가 아직 그대로인가 — 판 · 그림 · 제시어 · 단계 · 방 */
  private same(turn: number, rerolls: number): boolean {
    return this.alive && this.here(turn, rerolls);
  }
  /** 머리가 멎어도 손은 받아 둔 데까지 긋는다 */
  private here(turn: number, rerolls: number): boolean {
    return !this.ended && this.turn === turn && this.room.state === 'DRAW' && this.run?.bot === this && this.run.cur === this.r && this.r?.phase === 'draw' && this.r.rerolls === rerolls && getRoom(this.room.id) === this.room;
  }

  // ── 게임이 알려 주는 것 ────────────────────────────────────────────────────
  /** 사람의 말(막힌 글은 오지 않는다) */
  hear(who: string, x: string): void {
    this.add({ who, x, ...(who ? { at: Date.now() } : {}) });
    if (who) {
      this.said += ` ${x}`;
      this.alone = 0;
      this.talked.push({ who, x });
    }
    this.quietAt = Date.now();
  }
  private add(l: BotLine): void {
    this.lines.push(l);
    if (this.lines.length > 60) this.lines.shift();
    if (!l.blocked && !l.dropped) this.ear?.note(l);
  }
  /** 들어오고 나간 사람을 소식으로(듣는 머리만 — 규칙 글의 명단은 시작할 때 그대로 둔다) */
  private news(): void {
    const now = this.room.players;
    for (const [id, p] of now) if (!this.people.has(id)) this.add({ who: '', x: `${p.nickname} 님이 들어왔다` });
    for (const [id, nick] of this.people) if (!now.has(id)) this.add({ who: '', x: `${nick} 님이 나갔다` });
    this.people = new Map([...now].map(([id, p]) => [id, p.nickname]));
  }
  /** 그림 하나에 매인 기억을 비운다(새 차례 · 제시어 변경이 같이 쓴다) — ★ R182 부른 횟수(calls · eyes.n)는 차례의 것이라 여기서 안 지운다 */
  private blank(r: DrawRound, now: number): void {
    this.nextAt = now;
    this.seen = '';
    this.seenAt = this.quietAt = now;
    this.misses = [];
    this.dropOut();
    this.outAt = 0;
    this.emptyAt = this.aloneAt = null;
    this.said = '';
    this.redo = 0;
    this.cheer = false;
    this.guessAt = null;
    this.held = null;
    this.eyes = { n: this.eyes.n, at: this.mind.lean ? 0 : now, sig: '' };
    this.chatAt = 0;
    this.alone = 0;
    this.talked = [];
    this.ink = 0;
    this.firstInk = null;
    this.still = 0;
    this.moved = { sig: '', at: now };
    this.quietFor = some(r.drawer === BOT_ID ? BOT_PLAY.QUIET_MINE_MS : this.mind.lean ? BOT_PLAY.LEAN.QUIET_MS : BOT_PLAY.QUIET_MS);
  }
  /** ★ R181 — 그리는 사람이 제시어를 바꿨다: 앞 제시어의 오답 · 기다리던 추측 · 알아챔은 새 그림과 상관없다 */
  reworded(r: DrawRound): void {
    if (!this.alive || this.r !== r) return;
    this.stopJobs();
    this.blank(r, Date.now());
    this.nextAt = Date.now() + BOT_PLAY.GAP_MS; // 아직 빈 그림판이다
    this.add({ who: '', x: '그리는 사람이 제시어를 바꿔서 그림을 새로 그린다. 앞에서 찍은 답은 잊는다' });
  }
  /** 새 그림이 시작됐다(방에 알린 뒤) · second = 도담 차례일 때 바꿀 수 있는 다른 제시어 */
  begin(r: DrawRound, second: Parameters<typeof botPickWord>[2]): void {
    const now = Date.now();
    // ★ R185 — 공개 중에 온 말의 답은 다음 그림이 열려도 산다(이미 모두가 아는 답 얘기다 · 거두면 처음부터 다시 기다린다)
    this.stopJobs(this.now?.table === true && this.now.call.mail.length > 0);
    this.turn += 1;
    this.r = r;
    this.second = second;
    this.answered = 0;
    this.got = false;
    this.calls = 0;
    this.eyes.n = 0;
    this.blank(r, now);
    this.pen = null;
    this.word = null;
    this.clue = [];
    this.bad = 0;
    this.wipe = false;
    trace(this.room.id, 'round', { no: r.no, total: this.run?.roundsTotal, drawer: r.drawer === BOT_ID ? BOT_NAME : this.room.players.get(r.drawer)?.nickname, word: r.keyword, topic: r.nameKo });
    if (r.drawer !== BOT_ID) return;
    const turn = this.turn, room = this.room;
    this.pen = new Pen(`b${turn}`, () => this.here(turn, r.rerolls), {
      stroke: (id, color, width, pts) => {
        if (r.botFirstMs === undefined) botFirstStroke(room, r);
        return drawStroke(room, BOT_ID, { id, color, width, pts, round: r.no }) === 'ok';
      },
      undo: () => drawUndo(room, BOT_ID),
      clear: () => drawClear(room, BOT_ID),
      seeds: (outline) => paintSeeds(r.strokes, outline),
      fill: (id, x, y, color) => drawFill(room, BOT_ID, { id, x, y, color }),
    });
    const words = [{ word: r.keyword, topic: r.nameKo }, ...(second ? [{ word: second.item.label, topic: second.set.nameKo }] : [])];
    const look = startLook(room, this.take(), words);
    if (this.ear) this.sketch = this.run1(look, () => (this.wipe = false));
    else this.call(look);
  }
  /** 그림이 끝났다(공개) */
  close(r: DrawRound): void {
    const solver = r.solved[0]?.accountId;
    const who = r.botSolvedMs !== undefined ? BOT_NAME : solver ? (this.room.players.get(solver)?.nickname ?? '') : '';
    this.hear('', `${who ? `${who} 정답` : r.gaveUp ? '포기' : '시간 끝'}. 답은 "${r.keyword}"`);
    this.stopJobs();
    this.dropOut();
    this.outAt = 0;
    this.nextAt = Date.now();
    // 도담이 멎은 뒤의 그림 · 부르기만 하면 실패하던 그림은 "진행됨"이 아니다(값을 안 받는다)
    const played = this.alive && (this.answered > 0 || this.got || this.bad === 0);
    if (played) this.played += 1;
    // 끝나기 전에 긋던 선의 남은 점(DRAW.TAIL_MS)까지 받은 뒤에 남긴다
    const answered = this.answered;
    const why = played ? null : '도담이 멎음';
    setTimeout(() => this.save(r, played, why, answered), DRAW.TAIL_MS + 200).unref?.();
  }
  /** 판이 끝났다 · 방이 닫혔다 — 하던 일을 거둔다(혼자 하기의 한마디는 결과가 떠 있는 동안 따로 간다) */
  end(why = '판 끝'): void {
    if (this.ended) return;
    if (this.r?.phase === 'draw') this.save(this.r, false, why, this.answered);
    this.ended = true;
    this.alive = false;
    this.stopJobs();
    this.dropOut();
    if (this.ear) this.room.lounge?.back(this.ear.mail); // ★ R185
    if (!this.picking) this.shut();
    // 값 정산(game/start.ts 가 걸어 둔다 · 한 번만)
    const pay = this.room.game?.botEnd;
    if (this.room.game) this.room.game.botEnd = undefined;
    pay?.(this.worked > 0 ? this.played : 0);
  }
  /** 줄 서 있던 말을 버린다 — 그 말이 답하려던 물음은 돌려놓는다 */
  private dropOut(): void {
    for (const o of this.out.splice(0)) if (o.mail) this.ear?.back(o.mail);
  }
  private stopJobs(keepTalk = false): void {
    if (!keepTalk) this.job?.cancel();
    this.sketch?.cancel();
    this.eye?.cancel();
  }
  private shut(): void {
    this.ear?.close();
    try {
      this.mind.close();
    } catch (err) {
      logErr('[bot] ★ 머리를 닫다 오류:', err);
    }
  }
  /** 0.1초마다(engine checkDraw — 그리는 중) */
  tick(now: number): void {
    const r = this.r, room = this.room;
    if (r && !this.alive && !this.got && r.drawer === BOT_ID && this.here(this.turn, r.rerolls)) return this.fold(r, '머리가 멎음');
    if (!this.alive || !r || !this.same(this.turn, r.rerolls)) return;
    if (this.ear) this.news();
    this.flush(r, now);
    if (r.phase !== 'draw') return;
    const mine = r.drawer === BOT_ID;
    if (mine) {
      const first = this.sketch ?? this.job;
      if (!this.got && (now >= r.phaseStartedAt + BOT_PLAY.FIRST_MS || first?.over)) return this.fold(r, first?.over ? '그림을 못 받음' : '첫 획이 늦음');
      // 아무도 안 보는 방에서 계속 그리지 않는다(새로고침 몇 초는 기다린다)
      const someone = [...room.players.values()].some((p) => p.connected);
      this.emptyAt = someone ? null : (this.emptyAt ?? now);
      if (this.emptyAt !== null && now - this.emptyAt >= BOT_PLAY.EMPTY_MS) {
        r.phaseEndsAt = now;
        return;
      }
    } else if (r.botNoticed) {
      this.aloneAt = botCanAloneSolve(room, r) ? (this.aloneAt ?? now) : null;
      if (this.aloneAt !== null && now - this.aloneAt >= BOT_PLAY.ALONE_MS) return void botNotice(room, r);
    }
    if (this.ear) return this.tickEar(this.ear, r, now, mine);
    if ((this.job && !this.job.over) || now < this.nextAt || this.calls >= BOT_PLAY.CALLS) return;
    if (mine) {
      const idle = this.pen?.idleSince;
      if (this.lines.length || (idle && now - Math.max(idle, this.quietAt) >= BOT_PLAY.IDLE_MS)) {
        this.quietAt = now;
        this.call(moreLook(room, this.take(), this.pen!));
      }
      return;
    }
    const sig = `${r.pointsIn}:${r.strokes.length}:${r.undone.size}:${Object.keys(r.hints).length}`;
    if (this.lines.length || (!r.botNoticed && sig !== this.seen && r.strokes.length > 0 && now - this.seenAt >= BOT_PLAY.LOOK_MS)) {
      this.seen = sig;
      this.seenAt = now;
      this.call(guessLook(room, this.take(), this.misses));
    }
  }

  private flush(r: DrawRound, now: number): void {
    while (this.out.length && this.out[0]!.at <= now) {
      // 혼잣말은 방금 온 말을 듣고 나서
      const wait = this.ear?.unheard ?? null;
      if (this.out[0]!.a.hold && wait !== null && now - wait < BOT_PLAY.HOLD_MS) return;
      const { a, mail } = this.out.shift()!;
      // ★ R186 — 뒤에 줄 섰던 혼잣말: 그사이 친구가 말했으면 이미 지나간 얘기다
      if (a.behind && a.hold && this.ear?.movedOn(a.seen as number)) {
        trace(this.room.id, 'skip');
        this.lines.push({ who: '', x: tidy(a.x), dropped: true });
        continue;
      }
      this.speak(a, r, mail);
      if (r !== this.run?.cur) return;
    }
  }
  /** 온 말이 왔는데 하던 것이 혼잣말이고 아직 아무것도 안 냈으면 거둔다 */
  private yield1(ear: Ear): void {
    const n = this.now;
    if (!this.job || this.job.over || !n || n.did || !this.mind.undo) return;
    if (n.call.mail.length) {
      if (Date.now() - n.t0 < BOT_PLAY.STALL_MS || !ear.stalled(n.call.mail)) return;
      trace(this.room.id, 'drop', { why: n.call.why, to: 'stall' });
      this.mind.undo([]);
      return this.job.cancel();
    }
    if (!ear.mail.length || n.call.cheer) return;
    this.mind.undo([]);
    this.job.cancel();
    ear.release(n.call.room);
    trace(this.room.id, 'drop', { why: n.call.why, to: 'mail' });
  }
  /**
   * ★★★ R185 — 답이 공개된 5초와 그림왕 투표 동안에도 듣고 말한다.
   *   전에는 여기서 통째로 멎어, 그때 온 말이 다음 그림까지 묵었다가 한꺼번에 나갔다(실제 게임 40줄에 도담의 말 0줄 · 부른 말의 답 9~11초).
   */
  table(now: number): void {
    const r = this.r, ear = this.ear, run = this.run;
    if (!this.alive || this.ended || !ear || !r || run?.cur !== r || r.phase !== 'reveal' || this.room.state !== 'DRAW' || ![...this.room.players.values()].some((p) => p.connected)) return;
    this.news();
    this.flush(r, now);
    ear.tick(now, { word: null, drawer: r.drawer === BOT_ID ? BOT_NAME : (this.room.players.get(r.drawer)?.nickname ?? ''), answering: this.answering() });
    this.yield1(ear);
    if ((this.job && !this.job.over) || this.calls >= BOT_PLAY.CALLS) return;
    const heard = ear.wants(now), want = heard === 'play' ? null : heard;
    if (!want || (want !== 'mail' && now < this.nextAt)) return;
    const { play: _play, ...got } = ear.take(now);
    const call: BotCall = { why: want, ...got, cheer: false, spokeAgo: ear.spokeAt === null ? null : now - ear.spokeAt, guessAgo: null };
    trace(this.room.id, 'call', { why: want, table: true, mail: got.mail.map((l) => `${l.who}: ${l.x}`), room: got.room.map((l) => `${l.who}: ${l.x}`), heart: got.heart });
    this.talk(tableLook(this.room, this.take(), !!run.king, call), call, r);
  }
  private answering = (): BotLine[] => (this.now && this.job && !this.job.over ? this.now.call.mail.filter((l) => !this.now!.told.has(l.who)) : []);
  /** ★ R180 — 듣는 머리: 귀가 시키거나 · 그림이 바뀌거나 · 조용할 때만 큰 머리를 부른다 */
  private tickEar(ear: Ear, r: DrawRound, now: number, mine: boolean): void {
    const room = this.room;
    if (this.held && this.held.at <= now && !r.botNoticed) {
      const { a } = this.held;
      this.held = null;
      this.guessAt = now;
      this.speak(a, r);
      if (r.phase !== 'draw') return;
    }
    // 그리는 낱말을 정하기 전에는 듣지도 말하지도 않는다(무엇을 숨길지 모른다)
    if (mine && this.word === null) return;
    ear.tick(now, { word: mine ? this.word : null, drawer: mine ? BOT_NAME : (room.players.get(r.drawer)?.nickname ?? ''), answering: this.answering(), ...(this.mind.lean && !mine && r.botNoticed ? { solved: true } : {}) });
    const sig = `${r.pointsIn}:${r.strokes.length}:${r.undone.size}:${Object.keys(r.hints).length}`;
    const lean = this.mind.lean === true, look = lean ? { MISS: 0, ...BOT_PLAY.LEAN } : BOT_PLAY.FRESH;
    if (!mine && !r.botNoticed && this.misses.length >= look.MISS && r.strokes.length > 0 && (sig !== this.eyes.sig || (lean && this.still < BOT_PLAY.LEAN.AGAIN && now - this.eyes.at >= BOT_PLAY.LEAN.AGAIN_MS)) && this.eyes.n < look.MAX && now - this.eyes.at >= look.GAP_MS && (!this.eye || this.eye.over) && (!lean || this.changed(r, sig, now, ear))) {
      this.eyes = { n: this.eyes.n + 1, at: now, sig };
      const turn = this.turn, rerolls = r.rerolls;
      this.eye = think(this.mind, freshLook(room, this.misses, lean ? this.talked : undefined), {
        valid: () => this.same(turn, rerolls) && !r.botNoticed,
        timeoutMs: BOT_PLAY.THINK_MS,
        onAct: (a) => {
          if (a.t !== 'guess') return;
          // 아껴 부르기에서는 눈이 찍는 것이 보통 일이라 말 대화에는 틀린 답 목록으로만 건넨다
          if (!lean) this.lines.push({ who: '', x: `너는 그림을 새로 보고 "${tidy(a.x).slice(0, 20)}"(이)라고 찍었다` });
          this.guess(lean ? { ...a, eye: true } : a, r);
        },
        onEnd: (why) => {
          if (why === 'stop') this.die('막힘');
          else if (lean && why === 'ok') {
            this.answered += 1;
            this.worked += 1;
          }
        },
      });
    }
    this.yield1(ear);
    if ((this.job && !this.job.over) || this.calls >= BOT_PLAY.CALLS) return;
    const heard = ear.wants(now), want = heard === 'play' ? null : heard, quiet = now - Math.max(this.quietAt, lean ? this.chatAt : (ear.spokeAt ?? 0));
    let why: BotCall['why'] | null = this.cheer ? 'cheer' : want;
    if (!why && now >= this.nextAt) {
      if (mine) {
        const idle = this.pen?.idleSince;
        if (idle && this.sketch?.over && Math.min(quiet, now - idle) >= this.quietFor) why = 'idle';
      } else if (!r.botNoticed && r.strokes.length > 0) {
        if (!lean && sig !== this.seen && now - this.seenAt >= BOT_PLAY.LOOK_MS) why = 'look';
        else if (quiet >= this.quietFor) why = 'idle';
      }
    }
    if (!why || (want !== 'mail' && now < this.nextAt)) return;
    // ★ R188 — 혼잣말은 방금 온 말을 듣고 나서 정한다(불러 놓고 거두는 일이 잦았다)
    if (lean && why === 'idle' && ear.unheard !== null) return;
    if (lean && !mine) this.eyes.at = Math.max(this.eyes.at, now - BOT_PLAY.LEAN.GAP_MS + BOT_PLAY.LEAN.YIELD_MS);
    const { play: _play, ...got } = ear.take(now), cheer = this.cheer;
    this.cheer = false;
    if (why === 'idle') {
      this.quietAt = now;
      this.quietFor = some(mine ? BOT_PLAY.QUIET_MINE_MS : BOT_PLAY.QUIET_MS) * (lean ? BOT_PLAY.LEAN.IDLE_GROW ** (this.alone += 1) : 1);
    }
    this.seen = sig;
    this.seenAt = now;
    const call: BotCall = { why, ...got, cheer, spokeAgo: ear.spokeAt === null ? null : now - ear.spokeAt, guessAgo: this.guessAt === null ? null : now - this.guessAt };
    trace(room.id, 'call', { why, mail: got.mail.map((l) => `${l.who}: ${l.x}`), room: got.room.map((l) => `${l.who}: ${l.x}`), heart: got.heart });
    const lines = this.take();
    this.talk(mine ? moreLook(room, lines, this.pen!, call) : guessLook(room, lines, this.misses, call), call, r);
  }
  /** ★ R188 — 눈으로 다시 볼 만큼 달라졌나: 처음 · 지우거나 칠함 · 힌트 · 선이 꽤 늘었음 · 펜이 멎었음(작은 글씨 하나가 결정적일 수 있어 멎은 그림은 꼭 본다) */
  private changed(r: DrawRound, sig: string, now: number, ear: Ear): boolean {
    if (this.moved.sig !== sig) this.moved = { sig, at: now };
    if (ear.mail.length && (!this.job || this.job.over) && this.calls < BOT_PLAY.CALLS) return false; // 곧바로 말 머리가 이 그림을 본다
    if (!this.eyes.sig && now - (this.firstInk ??= now) < BOT_PLAY.LEAN.FIRST_MS) return false;
    if (sig === this.eyes.sig) this.still += 1;
    let n = 0;
    for (const s of r.strokes) if (!r.undone.has(s.id)) for (let i = 2; i < s.pts.length; i += 2) n += Math.hypot(s.pts[i]! - s.pts[i - 2]!, s.pts[i + 1]! - s.pts[i - 1]!);
    const extra = (x: string) => x.split(':').slice(2).join(':');
    if (this.eyes.sig && extra(sig) === extra(this.eyes.sig) && n >= this.ink && n - this.ink < this.ink * BOT_PLAY.LEAN.INK && now - this.moved.at < BOT_PLAY.LEAN.REST_MS) return false;
    this.ink = n;
    return true;
  }
  private talk(look: Parameters<BotMind['think']>[0], call: BotCall, r: DrawRound): void {
    const names = new Set(call.mail.map((l) => l.who)), max = Math.min(3, Math.max(1, names.size + call.room.length));
    const work: NonNullable<DrawBot['now']> = { call, told: new Set<string>(), did: false, t0: Date.now(), table: look.kind === 'draw.table' }, knew = r.botNoticed !== undefined;
    const mute = call.why === 'look' && call.spokeAgo !== null && call.spokeAgo < BOT_PLAY.MUTE_MS;
    let says = 0;
    this.now = work;
    this.calls += 1;
    this.job = this.run1(
      look,
      (why) => {
        // 답이 나갔거나 나가려고 줄 선 사람은 빼고
        const left = call.mail.filter((l) => !work.told.has(l.who));
        if (why === 'ok') this.ear?.again(left);
        else if (why !== 'stop') this.ear?.back(left);
      },
      (a) => {
        const to = typeof a.to === 'string' ? a.to : names.size === 1 ? [...names][0]! : null, who = answeredBy(a.to, call.mail), all = this.mind.lean ? answeredAll(a.to, call.mail) : who ? [who] : [];
        if (a.t !== 'none') work.did = true;
        if (a.t === 'say') {
          if (mute || (says += 1) > max) return;
          // 맞힌 줄 모르고 이어서 낸 말(생김새 풀이가 많다)은 버린다
          if (!knew && r.botNoticed !== undefined && typeof a.to !== 'string') return;
          for (const n of all) work.told.add(n);
          const mail = call.mail.filter((l) => all.includes(l.who));
          this.ear?.answered(mail, work.t0);
          this.queue(call.mail.length || (to && call.room.some((l) => l.who === to)) ? a : { ...a, hold: true, seen: work.t0 }, r, mail);
        } else if (a.t === 'guess') this.guess(a, r);
        else if (a.t === 'none') trace(this.room.id, 'none');
        else if (r.drawer === BOT_ID) {
          if (to) work.told.add(to);
          // 밑그림을 아직 받는 중이면 지우지 않는다(뒤이어 오는 밑그림이 지워진다)
          if (a.t !== 'clear' || this.sketch?.over !== false) this.paint(a, r, false);
        }
      },
    );
  }
  private queue(a: BotAct, r: DrawRound, mail: BotLine[] = []): void {
    const now = Date.now(), at = Math.max(now, this.outAt);
    this.outAt = at + (this.ear ? BOT_PLAY.TALK_MS * (1 + Math.random()) : BOT_PLAY.TALK_MS);
    if (at > now || (a.hold && this.ear && (this.ear.unheard !== null || this.ear.mail.length))) this.out.push({ a: { ...a, wait: true, behind: at > now }, at, ...(mail.length ? { mail } : {}) });
    else this.speak(a, r, mail);
  }
  /** 추측은 띄엄띄엄 — 기다리는 사이 새 추측이 오면 그것으로 */
  private guess(a: BotAct, r: DrawRound): void {
    const now = Date.now(), at = (this.guessAt ?? 0) + BOT_PLAY.GUESS_MS + Math.random() * BOT_PLAY.GUESS_MORE_MS;
    if (r.drawer === BOT_ID || r.botNoticed !== undefined) return;
    if (now < at) {
      this.held = { a, at: this.held?.at ?? at };
      return;
    }
    this.guessAt = now;
    this.speak(a, r);
  }

  // ── 머리 부르기 ────────────────────────────────────────────────────────────
  private take(): BotLine[] {
    return this.lines.splice(0);
  }
  private run1(look: Parameters<BotMind['think']>[0], onEnd: (why: ThinkEnd) => void, onAct?: (a: BotAct) => void): ThinkJob {
    const turn = this.turn, r = this.r!, rerolls = r.rerolls;
    const table = look.kind === 'draw.table', valid = table ? () => this.alive && !this.ended && this.room.state === 'DRAW' && this.run?.bot === this && getRoom(this.room.id) === this.room : () => this.same(turn, rerolls);
    return think(this.mind, look, {
      valid,
      timeoutMs: look.kind === 'draw.start' ? BOT_PLAY.THINK_MS : BOT_PLAY.TALK_THINK_MS,
      onAct: onAct ?? ((a) => r.drawer === BOT_ID && this.paint(a, r, true)),
      onEnd: (why) => {
        onEnd(why);
        this.after(why);
      },
    });
  }
  private call(look: Parameters<BotMind['think']>[0]): void {
    const r = this.r!;
    let talk = 0;
    this.calls += 1;
    this.job = this.run1(look, () => undefined, (a) => {
      if (a.t === 'say' || a.t === 'guess') {
        if ((talk += 1) <= BOT_PLAY.TALK) this.queue(a, r);
      } else if (r.drawer === BOT_ID) this.paint(a, r, look.kind === 'draw.start');
    });
  }
  private after(why: ThinkEnd): void {
    if (why === 'stale') return; // 지난 차례의 것 — 새 차례를 늦추지 않는다
    if (why === 'stop') return this.die('막힘');
    this.nextAt = Date.now() + (why === 'ok' ? BOT_PLAY.GAP_MS : BOT_PLAY.RETRY_MS);
    if (why === 'ok') {
      this.fails = 0;
      this.answered += 1;
      this.worked += 1;
    } else {
      this.bad += 1;
      logLine('bot', '머리가 답하지 못함', { room: this.room.id, why });
      if ((this.fails += 1) >= BOT_PLAY.FAILS) this.die('연달아 실패');
    }
  }
  private fold(r: DrawRound, why: string): void {
    this.save(r, false, why, this.answered);
    this.stopJobs();
    this.add({ who: '', x: '너는 그림을 못 떠올려 그 차례는 그냥 넘어갔다' });
    this.folds += 1;
    if (this.folds >= BOT_PLAY.FOLDS) this.die(why);
    botFold(this.room, r);
  }
  /** 이 판에서는 더 못 움직인다 */
  private die(why: string): void {
    if (!this.alive) return;
    this.alive = false;
    logLine('bot', '이 판에서 멈춤', { room: this.room.id, why });
    this.stopJobs();
    this.ear?.close();
    if (this.room.players.size > 1) broadcastSystem(this.room, `${BOT_NAME}이 더 움직이지 못해요. 남은 그림은 사람끼리 이어 가요.`);
  }

  // ── 행동 옮기기 ────────────────────────────────────────────────────────────
  private paint(a: BotAct, r: DrawRound, first: boolean): void {
    const pen = this.pen;
    if (!pen) return;
    if (a.t === 'word') {
      if (this.got) return;
      this.word ??= a.use === 2 && this.second ? this.second.item.label : r.keyword;
      trace(this.room.id, 'word', { word: this.word, clue: a.clue, shake: a.shake, speed: a.speed, skill: a.skill });
      this.clue = (Array.isArray(a.clue) ? a.clue : []).filter((x): x is string => typeof x === 'string').slice(0, 16);
      if (a.use === 2 && this.second) {
        botPickWord(this.room, r, this.second);
        this.second = null;
      }
      pen.tune({ shake: between(a.shake, 0.3, 3, 1), speed: between(a.speed, 0.5, 1.6, 1), skill: between(a.skill, 0, 10, 5) });
    } else if (a.t === 'draw') {
      const s = cleanShape(a);
      if (!s) return;
      if (this.wipe) {
        this.wipe = false;
        pen.clear();
      }
      if (!first) s.live = 1;
      this.got = true;
      this.folds = 0;
      pen.add(s);
    } else if (a.t === 'next' || a.t === 'skip') pen.move(String(a.n ?? '').slice(0, 20), a.t);
    else if (a.t === 'clear') this.wipe = this.got; // 새 모양이 하나라도 와야 지운다
    else if (a.t === 'hint' && isDrawHintKind(a.kind)) drawHint(this.room, BOT_ID, a.kind);
  }
  private wipe = false;
  /** 지금 내보내는 말이 답하는 물음(재기용) */
  private replying: BotLine[] = [];
  /** ★ R186 — 부르지 않은 사람에게 먼저 건네는 말(그 사람이 앞서 물은 것은 답을 들은 것) */
  private toward: { to: string; seen: number } | null = null;
  private lastSay = { x: '', at: 0 };

  private post(x: string, kind: ChatKind, tried?: BotLine['tried']): void {
    const b = this.room.bot;
    noteBotChat(chatContext(this.room), x, kind);
    trace(this.room.id, kind === 'chat' ? 'say' : 'blocked', { x });
    if (!b || kind !== 'chat') return;
    const mail = this.replying;
    if (mail.length) trace(this.room.id, 'replied', { to: mail[0]!.who, x: mail.map((l) => l.x), ms: Date.now() - (this.ear?.at(mail.at(-1)!) ?? Date.now()) });
    this.replying = [];
    postChat(this.room, { accountId: BOT_ID, nickname: b.name, colorIndex: b.colorIndex }, x);
    if (!this.ear) return;
    this.ear.spokeAt = Date.now();
    if (this.toward) this.ear.addressed(this.toward.to, this.toward.seen);
    this.toward = null;
    this.lastSay = { x, at: Date.now() };
    this.said += ` ${x}`;
    this.add({ who: BOT_NAME, x, own: true, ...(tried ? { tried } : {}) });
  }
  private speak(a: BotAct, r: DrawRound, mail: BotLine[] = []): void {
    const x = tidy(a.x);
    if (!x) return;
    // 공개 중에 부른 답이 다음 그림에서 닿았다 → 지금 그림의 규칙으로 본다
    if (r.phase !== 'draw' && this.r && this.r !== r) r = this.r;
    this.replying = mail;
    this.toward = a.hold && typeof a.to === 'string' ? { to: a.to, seen: a.seen as number } : null;
    // 초성을 그대로 읊는 것도 답이다(두 글자부터)
    const cho = drawInitials(r.keyword).replace(/\s/g, '');
    const spells = cho.length >= 2 && x.replace(/\s/g, '').includes(cho);
    const to = typeof a.to === 'string' ? a.to.slice(0, 20) : undefined;
    const block = () => {
      this.post(x, 'reject');
      this.lines.push({ who: '', x, blocked: true, ...(to ? { to } : {}) });
      // 막힌 말은 한 번 더 받아칠 틈을 준다
      if (this.ear && r.drawer === BOT_ID && (this.redo += 1) <= BOT_PLAY.REDO) this.ear.heart = '방금 말은 답이 바로 드러나서 안 나갔다. 더 멀리 돌려서 다시 받아친다';
    };
    // 누가 부른 뒤에 나가려던 혼잣말은 버린다(부른 말에 먼저 답한다)
    if (this.ear?.mail.length && a.t === 'say' && a.wait && (!to || a.hold)) return void this.lines.push({ who: '', x, dropped: true });
    const leaks = () => drawLeak(x, { word: r.keyword, topic: r.nameKo, said: this.said, clue: r.drawer === BOT_ID ? this.clue : [] });
    // 답이 공개된 뒤에는 숨길 것이 없다
    if (r.phase !== 'draw') return a.t === 'say' ? this.post(x, 'chat') : undefined;
    if (r.drawer === BOT_ID) {
      if (a.t !== 'say') return;
      if (spells || leaks() || !drawChatGate(this.room, BOT_ID, x).ok) block();
      else this.post(x, 'chat');
      return;
    }
    if (r.botNoticed) {
      if (a.t !== 'say') return;
      if (spells || leaks() || drawMentions(x, r) || drawLengthHint(x)) block();
      else this.post(x, 'chat');
      return;
    }
    if (drawMentions(x, r)) {
      noteBotChat(chatContext(this.room), x, 'answer');
      if (this.mind.lean) this.lines.push({ who: '', x: `네가 "${x.slice(0, 20)}"(이)라고 찍어서 맞혔다` });
      trace(this.room.id, 'noticed', { x });
      this.held = null;
      this.cheer = this.ear !== null;
      botNotice(this.room, r);
      return;
    }
    if (a.t === 'guess') {
      const n = normalizeAnswer(x);
      if (!n || this.misses.some((m) => normalizeAnswer(m) === n)) return;
      this.misses.push(x);
      // ★ R185 — 방금 한 말에 이미 든 답이면 또 치지 않는다(맞았으면 그 말에서 알아챘다)
      if (Date.now() - this.lastSay.at < 3_000 && normalizeAnswer(this.lastSay.x).includes(n)) return;
    }
    this.post(x, 'chat', a.t === 'guess' ? (a.eye === true ? 'eye' : 'mouth') : undefined);
    if (a.t === 'say') this.chatAt = Date.now();
  }

  // ── 판 끝 ──────────────────────────────────────────────────────────────────
  private rated = false;
  private picking = false;
  /** 마지막 그림이 공개된 동안(늦은 선까지 온 뒤) — 그림왕 한 표 / 혼자 하기의 한마디를 미리 묻는다. 사람의 투표를 늦추지 않는다 */
  rate(run: DrawRun): void {
    if (this.rated || !this.alive) return;
    this.rated = true;
    const solo = this.room.players.size === 1;
    const look = rateLook(solo ? 'draw.pick' : 'draw.king', run.gallery);
    if (!look.drawings.length) return;
    const game = this.room.game, ok = (no: unknown): no is number => look.drawings.some((d) => d.no === no);
    const inRoom = () => getRoom(this.room.id) === this.room && this.room.game === game;
    if (!solo) {
      think(this.mind, look, { valid: () => inRoom() && this.room.state === 'DRAW', timeoutMs: BOT_PLAY.THINK_MS, onAct: (a) => a.t === 'vote' && ok(a.no) && (this.vote = { no: a.no }) });
      return;
    }
    this.picking = true;
    let done = false;
    const give = (p: { no: number; keyword: string; ops: DrawRun['gallery'][number]['ops']; text: string } | null) => {
      if (done) return;
      done = true;
      this.pick = p;
      const res = this.room.result;
      if (res?.solo && res.gameId === game?.gameId) {
        res.solo.pick = p;
        emitRoom(this.room, 'game.botPick', { gameId: res.gameId, pick: p });
      }
    };
    think(this.mind, look, {
      valid: inRoom,
      timeoutMs: BOT_PLAY.PICK_MS,
      onAct: (a) => {
        const text = tidy(a.x).slice(0, 80);
        const g = a.t === 'pick' && text && ok(a.no) ? run.gallery.find((x) => x.no === a.no) : undefined;
        if (g) give({ no: g.no, keyword: g.keyword, ops: g.ops, text });
      },
      onEnd: () => {
        give(null);
        this.picking = false;
        if (this.ended) this.shut();
      },
    });
  }
  /** undefined = 아직 고르는 중 · null = 없음 */
  pick: import('../rooms/types.js').BotPick | null | undefined = undefined;
  /** 혼자 하기 결과에 담을 한마디 칸 — 'wait' 이면 뒤에 game.botPick 으로 온다 */
  pickNow(): import('../rooms/types.js').BotPick | 'wait' | null {
    return this.pick !== undefined ? this.pick : this.picking ? 'wait' : null;
  }
  /** 그림왕 도담의 표(아직이면 null = 기권) */
  voteNow(): number | null {
    return this.vote?.no ?? null;
  }

  /** 그림 하나의 자취 — 실제로 했나 · 마지막 그림(도담이 있는 판만 · 90일) */
  private save(r: DrawRound, played: boolean, why: string | null, answers: number): void {
    const gameId = this.gameId;
    if (!gameId || r.botSaved) return;
    r.botSaved = true;
    let ops: string | null = null;
    for (const grid of [DRAW.KING_GRID, DRAW.KING_GRID / 2]) {
      const s = JSON.stringify({ grid, ops: drawThumb(r.strokes, grid) });
      if (s.length <= BOT_PLAY.SAVE_MAX) {
        ops = r.strokes.length ? s : null;
        break;
      }
    }
    void insertBotRound({ gameId, turn: r.turn, round: r.no, drew: r.drawer === BOT_ID, played, why, keyword: r.keyword, noticedMs: r.botNoticed ?? null, solvedMs: r.botSolvedMs ?? null, answers, ops, firstMs: r.botFirstMs ?? null }).catch((err) => logErr('[draw] ★ 도담 그림 기록 실패:', err));
  }
}
