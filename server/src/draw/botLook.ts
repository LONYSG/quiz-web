// =============================================================================
// ★★★ R179 — 도담이 볼 수 있는 것을 만드는 **한 곳** (캐치마인드)
//   남이 그릴 때는 제시어를 절대 넣지 않는다 — 방의 값을 직접 읽지 않고 "맞히는 사람의 화면"(drawView(room, BOT_ID))만 읽는다.
//   그림왕 · 한마디에는 그림과 제시어만(그린 사람 · 맞혔는지 없음). 시험 = botPlay.test.ts "머리가 받는 것".
// =============================================================================

import { BOT_ID, type DrawHintKind } from '@quiz/shared';
import type { Room } from '../rooms/types.js';
import type { BotLine } from '../bot/brain.js';
import { drawView, type DrawGalleryItem, type DrawHints } from './engine.js';
import { drawPicture } from './picture.js';
import { thumbToOps, type Warp } from './raster.js';

/** 지난번 생각 뒤에 있었던 일 — bot/brain.ts BotLine */
export type { BotLine };
/** ★ R180 — 왜 불렀나(듣는 머리만) */
export interface BotCall {
  /** mail 온 말에 답 · heart 끼고 싶어서 · room 방에 던져진 말 · look 그림이 바뀜 · idle 조용함 · cheer 방금 맞힘 */
  why: 'mail' | 'heart' | 'room' | 'look' | 'idle' | 'cheer';
  mail: BotLine[];
  /** mail 가운데 한 번 불렀는데 답이 없던 것 */
  again: BotLine[];
  room: BotLine[];
  heart: string | null;
  cheer: boolean;
  spokeAgo: number | null;
  guessAgo: number | null;
}
/** 부를 때만 만든다(PNG) */
type Picture = (size?: number) => Promise<Buffer>;
interface Base {
  /** 몇 번째 그림 / 모두 */
  no: number;
  total: number;
  leftMs: number;
  /** 방 사람들 */
  people: string[];
  lines: BotLine[];
  call?: BotCall;
}
/** 도담 차례가 왔다 — 둘 가운데 하나를 고르고({t:'word',use:1|2,shake,speed,skill}) 모양을 낸다({t:'draw',…}) */
export interface StartLook extends Base {
  kind: 'draw.start';
  words: { word: string; topic: string }[];
}
/** 그리는 도중 — 덧그리기 · next · skip · clear · hint · say. 사진은 모양 좌표 그대로(손이 튼 만큼 도로 폈다) */
export interface MoreLook extends Base {
  kind: 'draw.more';
  word: string;
  topic: string;
  drawn: string[];
  waiting: string[];
  hintsLeft: DrawHintKind[];
  picture: Picture;
}
/** 남이 그린다 — guess · say. noticed = 이미 알아챘다(말만) */
export interface GuessLook extends Base {
  kind: 'draw.guess';
  drawer: string;
  hints: Pick<DrawHints, 'length' | 'initial' | 'topic'>;
  misses: string[];
  noticed: boolean;
  picture: Picture;
}
/** ★ R185 — 답이 공개된 동안(다음 그림 · 그림왕 투표를 기다리며) 나누는 말. 그림은 없다 */
export interface TableLook extends Base {
  kind: 'draw.table';
  /** 방금 끝난 그림의 답 */
  word: string;
  king: boolean;
  call: BotCall;
}
/** ★ R180 — 새 눈: 그림만 처음 보듯이 다시 본다(앞 대화 없이) */
export interface FreshLook {
  kind: 'draw.fresh';
  misses: string[];
  /** ★ R188 — 아껴 부르기에서만: 열린 게임 힌트 · 이 그림에서 친구들이 친 말(틀린 답이 들어 있다) */
  hints?: GuessLook['hints'];
  talk?: BotLine[];
  picture: Picture;
}
/** 그림왕 한 표({t:'vote',no}) · 혼자 하기의 한마디({t:'pick',no,x}) — ★ 앞에서 나눈 말을 섞지 말고 이것만 보고 고른다 */
export interface RateLook {
  kind: 'draw.king' | 'draw.pick';
  drawings: { no: number; keyword: string; picture: Picture }[];
}
export type DrawLook = StartLook | MoreLook | GuessLook | TableLook | FreshLook | RateLook;

function base(room: Room, lines: BotLine[]): Base {
  const v = drawView(room, BOT_ID)!;
  return { no: v.round, total: v.rounds, leftMs: Math.max(0, v.phaseEndsAt - Date.now()), people: [...room.players.values()].map((p) => p.nickname), lines };
}
const board = (room: Room, warp?: Warp): Picture => {
  const ops = drawView(room, BOT_ID)!.strokes;
  return (size = warp ? 336 : 480) => drawPicture(ops, size, warp);
};

export function startLook(room: Room, lines: BotLine[], words: StartLook['words']): StartLook {
  return { kind: 'draw.start', ...base(room, lines), words };
}
export function moreLook(room: Room, lines: BotLine[], pen: { drawn: string[]; waiting: string[]; warp: Warp }, call?: BotCall): MoreLook {
  const v = drawView(room, BOT_ID)!;
  return { kind: 'draw.more', ...base(room, lines), word: v.keyword ?? '', topic: v.nameKo ?? '', drawn: [...pen.drawn], waiting: pen.waiting, hintsLeft: v.hintsLeft, picture: board(room, pen.warp), ...(call ? { call } : {}) };
}
export function tableLook(room: Room, lines: BotLine[], king: boolean, call: BotCall): TableLook {
  return { kind: 'draw.table', ...base(room, lines), word: drawView(room, BOT_ID)!.keyword ?? '', king, call };
}
export function freshLook(room: Room, misses: string[], talk?: BotLine[]): FreshLook {
  const { length, initial, topic } = drawView(room, BOT_ID)!.hints;
  return { kind: 'draw.fresh', misses: [...misses], ...(talk ? { hints: { length, initial, topic }, talk: talk.slice(-12) } : {}), picture: board(room) };
}
export function guessLook(room: Room, lines: BotLine[], misses: string[], call?: BotCall): GuessLook {
  const v = drawView(room, BOT_ID)!;
  const { length, initial, topic } = v.hints;
  return { kind: 'draw.guess', ...base(room, lines), drawer: room.players.get(v.drawer)?.nickname ?? '', hints: { length, initial, topic }, misses: [...misses], noticed: v.botNoticed === true, picture: board(room), ...(call ? { call } : {}) };
}
export function rateLook(kind: RateLook['kind'], gallery: readonly DrawGalleryItem[]): RateLook {
  return { kind, drawings: gallery.filter((g) => g.drawer !== BOT_ID).map((g) => ({ no: g.no, keyword: g.keyword, picture: (size = 336) => drawPicture(thumbToOps(g.ops), size) })) };
}
