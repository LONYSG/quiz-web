// =============================================================================
// ★★★ R178 — 봇 자리(도담) · 설정 · 값 셈 (ai-talk/149 "라")
//
//   도담은 방의 참가자 명단(room.players)에 없다 — 방에 따로 둔 자리(room.bot) 하나다.
//   여기는 서버 · 관리 페이지 · 화면이 같이 보는 순수한 것만: 이름 · 앉을 수 있는 방 방식 · 설정 꼴과 검사 · 값 계산.
//   ★ 라이어게임 봇도 같은 자리를 쓴다 → 방식을 늘릴 때는 BOT_MODES 에 한 줄.
// =============================================================================

import type { RoomMode } from './liar.js';

export const BOT_NAME = '도담';
/** 이름 옆에 늘 붙는 표시(닉네임이 "도담"인 사람과 가른다) */
export const BOT_TAG = 'AI';
/** 시스템 줄에서 부르는 말 */
export const BOT_CALL = `${BOT_TAG} ${BOT_NAME}`;

/** ★ R179 — 화면 · 채팅 · 그림 보기에서 봇을 가리키는 자리 이름(계정 번호는 숫자뿐이라 겹치지 않는다 · DB 의 계정 칸에는 넣지 않는다 = NULL) */
export const BOT_ID = 'bot';

/** 봇이 앉을 수 있는 방 방식 */
export const BOT_MODES: readonly RoomMode[] = ['draw'];
export const botModeOk = (mode: RoomMode | undefined): boolean => mode !== undefined && BOT_MODES.includes(mode);

/** 화면에 보내는 봇 자리 */
export interface BotSeatView {
  name: string;
  colorIndex: number;
  /** 사람 사이에서의 앉은 차례(사람의 joinOrder 와 같은 자) */
  joinOrder: number;
}
/** 방 상태의 봇 칸 — canAdd = 보는 사람이 넣고 뺄 수 있는 방장인가(아니면 단추를 그리지 않는다) */
export interface BotRoomView {
  seat: BotSeatView | null;
  canAdd: boolean;
}

// ─────────────────────────────────────────────────────────────────────────────
// 설정(game_settings 'bot') — 관리 페이지가 바꾸고 게임 서버가 읽는다
// ─────────────────────────────────────────────────────────────────────────────
export const BOT_OPEN = ['off', 'owner', 'friends'] as const;
export type BotOpen = (typeof BOT_OPEN)[number];
export const BOT_OPEN_LABEL: Record<BotOpen, string> = { off: '꺼짐', owner: '나만', friends: '지인' };

export const BOT_PRICE_UNITS = ['question', 'game'] as const;
export type BotPriceUnit = (typeof BOT_PRICE_UNITS)[number];
export const BOT_PRICE_UNIT_LABEL: Record<BotPriceUnit, string> = { question: '문제당', game: '게임당' };

export interface BotSettings {
  open: BotOpen;
  /** 'owner' 일 때 넣을 수 있는 방장의 계정 id(지인 · 회원 조건은 그대로 같이 본다) */
  ownerId: string | null;
  /** 부르기 값(포인트)과 단위 */
  price: number;
  priceUnit: BotPriceUnit;
  /** 특별 주문 추가 값(포인트 · 같은 단위) */
  orderPrice: number;
  /** 월 한도(달러) */
  monthlyUsd: number;
  /** 모델 이름 — 말 · 밑그림 · 듣기 */
  models: { talk: string; sketch: string; listen: string };
}

export const BOT_SETTINGS_KEY = 'bot';
export const DEFAULT_BOT_SETTINGS: BotSettings = {
  open: 'off',
  ownerId: null,
  price: 5,
  priceUnit: 'question',
  orderPrice: 0,
  monthlyUsd: 80,
  models: { talk: 'claude-opus-5-6', sketch: 'claude-sonnet-5-6', listen: 'claude-haiku-5-5' },
};
export const BOT_PRICE_MAX = 1000;
export const BOT_MONTHLY_MAX = 1000;

const MODEL_RE = /^[A-Za-z0-9][A-Za-z0-9._:-]{1,79}$/;
const isPoint = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= BOT_PRICE_MAX;

/** 설정 검사 — 빠진 칸 · 이상한 값은 고치지 않고 거절한다(저장할 때도 · 읽을 때도 같은 함수) */
export function checkBotSettings(raw: unknown): { ok: true; value: BotSettings } | { ok: false; message: string } {
  const bad = (message: string) => ({ ok: false as const, message });
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return bad('설정 꼴이 아니에요');
  const o = raw as Record<string, unknown>;
  if (!BOT_OPEN.includes(o.open as BotOpen)) return bad('여는 범위를 골라 주세요');
  const ownerId = o.ownerId ?? null;
  if (ownerId !== null && !(typeof ownerId === 'string' && /^\d{1,19}$/.test(ownerId))) return bad('계정이 올바르지 않아요');
  if (o.open === 'owner' && ownerId === null) return bad('"나만"은 계정을 정해야 해요');
  if (!isPoint(o.price)) return bad(`부르기 값은 0 ~ ${BOT_PRICE_MAX} 사이 정수예요`);
  if (!BOT_PRICE_UNITS.includes(o.priceUnit as BotPriceUnit)) return bad('값의 단위를 골라 주세요');
  if (!isPoint(o.orderPrice)) return bad(`특별 주문 값은 0 ~ ${BOT_PRICE_MAX} 사이 정수예요`);
  if (typeof o.monthlyUsd !== 'number' || !Number.isFinite(o.monthlyUsd) || o.monthlyUsd < 0 || o.monthlyUsd > BOT_MONTHLY_MAX) return bad(`월 한도는 0 ~ ${BOT_MONTHLY_MAX}달러예요`);
  const m = (o.models && typeof o.models === 'object' ? o.models : {}) as Record<string, unknown>;
  const models = {} as BotSettings['models'];
  for (const [k, label] of [['talk', '말'], ['sketch', '밑그림'], ['listen', '듣기']] as const) {
    const v = m[k];
    if (typeof v !== 'string' || !MODEL_RE.test(v)) return bad(`${label} 모델 이름을 바르게 넣어 주세요`);
    models[k] = v;
  }
  return {
    ok: true,
    value: {
      open: o.open as BotOpen,
      ownerId: ownerId as string | null,
      price: o.price,
      priceUnit: o.priceUnit as BotPriceUnit,
      orderPrice: o.orderPrice,
      monthlyUsd: o.monthlyUsd,
      models,
    },
  };
}

/** 이 사람이 방장이면 봇을 넣을 수 있나(방 방식 · 자리 · 상태는 서버 rooms/bot.ts 가 따로 본다) */
export function botHostOk(s: Pick<BotSettings, 'open' | 'ownerId'>, host: { accountId: string; isFriend: boolean; isGuest: boolean }): boolean {
  if (s.open === 'off' || host.isGuest || !host.isFriend) return false;
  return s.open === 'friends' || host.accountId === s.ownerId;
}

/**
 * ★ 값 계산은 이 함수 한 곳 — 받기(R180) · 돌려주기 · 화면에 보일 값이 전부 이것을 부른다.
 *   questions = 셈할 문제 수(미리 받을 때 = 정한 문제 수 · 돌려줄 때 = 실제로 한 수) · order = 특별 주문을 썼나.
 *   ★ 나중에 "한 달 이용권"은 여기에 칸 하나(있으면 0)로 끼운다.
 */
export function botCost(s: Pick<BotSettings, 'price' | 'priceUnit' | 'orderPrice'>, use: { questions: number; order: boolean }): number {
  const each = s.price + (use.order ? s.orderPrice : 0);
  const times = s.priceUnit === 'question' ? Math.max(0, Math.floor(use.questions)) : use.questions > 0 ? 1 : 0;
  return each * times;
}

// ─────────────────────────────────────────────────────────────────────────────
// 넣기 거절 까닭(서버가 정하고 화면은 그대로 보인다)
// ─────────────────────────────────────────────────────────────────────────────
export type BotRefuse = 'not_host' | 'closed' | 'mode' | 'state' | 'full' | 'already';
export const BOT_REFUSE_TEXT: Record<BotRefuse, string> = {
  not_host: '방장만 할 수 있어요.',
  closed: `지금은 ${BOT_NAME}을 부를 수 없어요.`,
  mode: `${BOT_NAME}은 캐치마인드 방에만 들어와요.`,
  state: '방에서 기다리는 동안에만 할 수 있어요.',
  full: '방이 가득 찼어요.',
  already: `${BOT_NAME}이 이미 있어요.`,
};
