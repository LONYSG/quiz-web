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

/** 봇이 앉을 수 있는 방 방식 — ★ R183 라이어(여는 범위 · 값은 방식마다 따로 — botSettingsFor) */
export type BotMode = 'draw' | 'liar';
export const BOT_MODES: readonly BotMode[] = ['draw', 'liar'];
export const BOT_MODE_LABEL: Record<BotMode, string> = { draw: '캐치마인드', liar: '라이어 게임' };
export const botModeOk = (mode: RoomMode | undefined): mode is BotMode => mode !== undefined && (BOT_MODES as readonly RoomMode[]).includes(mode);

/** 화면에 보내는 봇 자리 */
export interface BotSeatView {
  name: string;
  colorIndex: number;
  /** 사람 사이에서의 앉은 차례(사람의 joinOrder 와 같은 자) */
  joinOrder: number;
  /** ★ R183 — 이 게임에서 얻은 점수(라이어 — 점수판에 보이기만 · 순위 · 기록에는 없음). 점수가 없는 게임 · 로비에서는 칸이 없다 */
  score?: number;
}
/** 부르는 값의 셈 자(botCost 에 그대로 넣는다) */
export type BotPrice = Pick<BotSettings, 'price' | 'priceUnit' | 'orderPrice'>;
/** ★ R180 — 특별 주문(방장이 자유롭게 쓴 글) · on = 켬(끄면 글은 남고 기본 도담) */
export interface BotOrder {
  text: string;
  on: boolean;
}
export const BOT_ORDER_MAX = 200;
/** 흐린 보기 글(시험판에서 모두 돌려 보고 고른 여섯 — 둘씩 보인다) */
export const BOT_ORDER_EXAMPLES: readonly string[] = [
  '사투리 쓰는 동네 할머니. 다들 손주처럼 챙기고, 그림엔 꼭 꽃을 넣는다',
  '허세 부리는 천재 화가. 놀리면 발끈해서 그림에 뭔가를 더 그린다',
  '의심 많은 탐정. 모두를 범인으로 몰고, 그림 어딘가에 발자국을 남긴다',
  '축구 해설위원. 자기 그림도 남의 오답도 생중계한다',
  '관심 없는 척 부탁은 다 들어주는 츤데레 고양이. 동그라미로만 그린다',
  '다섯 살 꼬마. 칭찬하면 신나서 더 그리고, 크레파스로 삐뚤빼뚤 그린다',
];
/** 주문 글 다듬기(한 줄 · 200자) */
export const cleanBotOrder = (v: unknown): string => (typeof v === 'string' ? v.normalize('NFC').replace(/[\s\u0000-\u001f]+/g, ' ').trim().slice(0, BOT_ORDER_MAX) : '');
/** 방 상태의 봇 칸 — canAdd = 보는 사람이 넣고 뺄 수 있는 방장인가(아니면 단추를 그리지 않는다) */
export interface BotRoomView {
  seat: BotSeatView | null;
  canAdd: boolean;
  /** ★ R180 — 아래 둘은 canAdd 인 방장에게만: 값 · 내가 쓴 주문(null = 관리 설정이 주문 칸을 껐다) */
  price?: BotPrice;
  order?: BotOrder | null;
}
/** ★ R180 — 게임이 끝난 뒤 값을 낸 사람에게만(game.botPoints · 다시 붙을 때의 결과) */
export interface BotPointsView {
  charged: number;
  refunded: number;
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

/** ★ R184 — 라이어의 도담에게 주는 글(글은 server/src/bot/liarPrompts.ts) · ★ R187 S = B + 잘 논 장면(Sonnet 용) */
export const BOT_VOICES = ['A', 'B', 'S'] as const;
export type BotVoice = (typeof BOT_VOICES)[number];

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
  /** ★ R180 — 한 달이 시작하는 날(1~28 · 한국 날짜) = 크레딧이 새로 들어오는 날 */
  cycleDay: number;
  /** ★ R180 — 특별 주문 칸을 여나 */
  orders: boolean;
  /** 모델 이름 — 말 · 밑그림 · 듣기 */
  models: { talk: string; sketch: string; listen: string };
  /** ★ R188 — 말 모델을 곳마다 따로(빈칸 = 위의 말 모델) · eye = 아껴 부르기에서 그림을 먼저 보는 눈(밑그림 모델과 번갈아 본다 · 빈칸 = 밑그림 모델만) */
  talkBy: { draw: string; liar: string; lounge: string; eye: string };
  /** ★ R188 — 아껴 부르기: 대화를 일찍 접고 · 그림만 바뀐 것은 눈이 보고 · 이름 부른 말은 듣기를 안 기다린다 */
  lean: boolean;
  /** ★ R183 — 라이어 게임은 여는 범위 · 값이 따로(계정 · 월 한도 · 시작일 · 주문 칸 · 모델은 위의 것을 같이 쓴다) */
  liar: BotModeSettings & { /** ★ R184 — 어느 글로 노나(게임을 시작할 때 읽고 그 게임 내내) */ voice: BotVoice; /** ★ R187 — 설명 · 변론 · 마지막 추측만 한 단계 더 생각하나 */ deep: boolean };
}
export type BotModeSettings = Pick<BotSettings, 'open' | 'price' | 'priceUnit' | 'orderPrice'>;

export const BOT_SETTINGS_KEY = 'bot';
export const DEFAULT_BOT_SETTINGS: BotSettings = {
  open: 'off',
  ownerId: null,
  price: 5,
  priceUnit: 'question',
  orderPrice: 0,
  monthlyUsd: 100,
  cycleDay: 1,
  orders: true,
  models: { talk: 'claude-opus-5-6', sketch: 'claude-sonnet-5-6', listen: 'claude-haiku-5-5' },
  talkBy: { draw: '', liar: '', lounge: '', eye: '' },
  lean: false,
  liar: { open: 'off', price: 5, priceUnit: 'question', orderPrice: 0, voice: 'A', deep: false },
};
/** ★ R188 — 이곳의 말 모델(eye = 그림을 맞히는 눈) */
export const botTalkModel = (s: Pick<BotSettings, 'models' | 'talkBy'>, at: keyof BotSettings['talkBy']): string => s.talkBy[at] || (at === 'eye' ? s.models.sketch : s.models.talk);
/** ★ R183 — 이 방식의 여는 범위 · 값(방식이 아니면 꺼짐) */
export function botSettingsFor(s: BotSettings, mode: RoomMode | undefined): BotModeSettings & Pick<BotSettings, 'ownerId'> {
  const own = mode === 'liar' ? s.liar : s;
  return { open: botModeOk(mode) ? own.open : 'off', ownerId: s.ownerId, price: own.price, priceUnit: own.priceUnit, orderPrice: own.orderPrice };
}
export const BOT_PRICE_MAX = 1000;
export const BOT_MONTHLY_MAX = 1000;

const MODEL_RE = /^[A-Za-z0-9][A-Za-z0-9._:-]{1,79}$/;
const isPoint = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= BOT_PRICE_MAX;

/** 설정 검사 — 빠진 칸 · 이상한 값은 고치지 않고 거절한다(저장할 때도 · 읽을 때도 같은 함수) · R180 의 두 칸 · R183 의 라이어 묶음만 없으면 기본값(전에 저장한 줄) */
export function checkBotSettings(raw: unknown): { ok: true; value: BotSettings } | { ok: false; message: string } {
  const bad = (message: string) => ({ ok: false as const, message });
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return bad('설정 꼴이 아니에요');
  const o = raw as Record<string, unknown>;
  if (!BOT_OPEN.includes(o.open as BotOpen)) return bad('여는 범위를 골라 주세요');
  const l = o.liar === undefined ? DEFAULT_BOT_SETTINGS.liar : (o.liar as Record<string, unknown> | null);
  if (!l || typeof l !== 'object' || Array.isArray(l)) return bad('라이어 설정 꼴이 아니에요');
  if (!BOT_OPEN.includes(l.open as BotOpen)) return bad('라이어 게임의 여는 범위를 골라 주세요');
  if (!isPoint(l.price)) return bad(`라이어 게임의 부르기 값은 0 ~ ${BOT_PRICE_MAX} 사이 정수예요`);
  if (!BOT_PRICE_UNITS.includes(l.priceUnit as BotPriceUnit)) return bad('라이어 게임의 값의 단위를 골라 주세요');
  if (!isPoint(l.orderPrice)) return bad(`라이어 게임의 특별 주문 값은 0 ~ ${BOT_PRICE_MAX} 사이 정수예요`);
  const voice = l.voice === undefined ? DEFAULT_BOT_SETTINGS.liar.voice : l.voice; // R184 전에 저장한 줄
  if (!BOT_VOICES.includes(voice as BotVoice)) return bad('라이어 게임의 도담 글을 골라 주세요');
  const deep = l.deep === undefined ? DEFAULT_BOT_SETTINGS.liar.deep : l.deep; // R187 전에 저장한 줄
  if (typeof deep !== 'boolean') return bad('라이어 게임에서 더 생각할지 골라 주세요');
  const ownerId = o.ownerId ?? null;
  if (ownerId !== null && !(typeof ownerId === 'string' && /^\d{1,19}$/.test(ownerId))) return bad('계정이 올바르지 않아요');
  if ((o.open === 'owner' || l.open === 'owner') && ownerId === null) return bad('"나만"은 계정을 정해야 해요');
  if (!isPoint(o.price)) return bad(`부르기 값은 0 ~ ${BOT_PRICE_MAX} 사이 정수예요`);
  if (!BOT_PRICE_UNITS.includes(o.priceUnit as BotPriceUnit)) return bad('값의 단위를 골라 주세요');
  if (!isPoint(o.orderPrice)) return bad(`특별 주문 값은 0 ~ ${BOT_PRICE_MAX} 사이 정수예요`);
  if (typeof o.monthlyUsd !== 'number' || !Number.isFinite(o.monthlyUsd) || o.monthlyUsd < 0 || o.monthlyUsd > BOT_MONTHLY_MAX) return bad(`월 한도는 0 ~ ${BOT_MONTHLY_MAX}달러예요`);
  const cycleDay = o.cycleDay === undefined ? DEFAULT_BOT_SETTINGS.cycleDay : o.cycleDay;
  if (typeof cycleDay !== 'number' || !Number.isInteger(cycleDay) || cycleDay < 1 || cycleDay > 28) return bad('한 달이 시작하는 날은 1 ~ 28 사이예요');
  const orders = o.orders === undefined ? DEFAULT_BOT_SETTINGS.orders : o.orders;
  if (typeof orders !== 'boolean') return bad('특별 주문을 켤지 골라 주세요');
  const m = (o.models && typeof o.models === 'object' ? o.models : {}) as Record<string, unknown>;
  const models = {} as BotSettings['models'];
  for (const [k, label] of [['talk', '말'], ['sketch', '밑그림'], ['listen', '듣기']] as const) {
    const v = m[k];
    if (typeof v !== 'string' || !MODEL_RE.test(v)) return bad(`${label} 모델 이름을 바르게 넣어 주세요`);
    models[k] = v;
  }
  // R188 전에 저장한 줄에는 없다 = 모두 빈칸 · 끔
  const by = (o.talkBy === undefined ? {} : o.talkBy) as Record<string, unknown> | null;
  if (!by || typeof by !== 'object' || Array.isArray(by)) return bad('곳마다의 말 모델 꼴이 아니에요');
  const talkBy = { ...DEFAULT_BOT_SETTINGS.talkBy };
  for (const [k, label] of [['draw', '캐치마인드 말'], ['liar', '라이어 말'], ['lounge', '로비 말'], ['eye', '그림 맞히는 눈']] as const) {
    const v = by[k] ?? '';
    if (typeof v !== 'string' || (v !== '' && !MODEL_RE.test(v))) return bad(`${label} 모델 이름을 바르게 넣거나 비워 주세요`);
    talkBy[k] = v;
  }
  const lean = o.lean === undefined ? DEFAULT_BOT_SETTINGS.lean : o.lean;
  if (typeof lean !== 'boolean') return bad('아껴 부르기를 켤지 골라 주세요');
  return {
    ok: true,
    value: {
      open: o.open as BotOpen,
      ownerId: ownerId as string | null,
      price: o.price,
      priceUnit: o.priceUnit as BotPriceUnit,
      orderPrice: o.orderPrice,
      monthlyUsd: o.monthlyUsd,
      cycleDay,
      orders,
      models,
      talkBy,
      lean,
      liar: { open: l.open as BotOpen, price: l.price, priceUnit: l.priceUnit as BotPriceUnit, orderPrice: l.orderPrice, voice: voice as BotVoice, deep },
    },
  };
}

/** 한국 시각으로 이번 달이 시작한 때(cycleDay 일 0시) */
export function botCycleStart(cycleDay: number, now = Date.now()): number {
  const k = new Date(now + 9 * 3600_000);
  const month = k.getUTCDate() >= cycleDay ? k.getUTCMonth() : k.getUTCMonth() - 1;
  return Date.UTC(k.getUTCFullYear(), month, cycleDay) - 9 * 3600_000;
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
export function botCost(s: BotPrice, use: { questions: number; order: boolean }): number {
  const each = s.price + (use.order ? s.orderPrice : 0);
  const times = s.priceUnit === 'question' ? Math.max(0, Math.floor(use.questions)) : use.questions > 0 ? 1 : 0;
  return each * times;
}

// ─────────────────────────────────────────────────────────────────────────────
// 넣기 거절 까닭(서버가 정하고 화면은 그대로 보인다)
// ─────────────────────────────────────────────────────────────────────────────
export type BotRefuse = 'not_host' | 'closed' | 'dev' | 'mode' | 'state' | 'full' | 'already';
/** ★ R180 — 월 한도 · 크레딧 · 열쇠(찬종이 정한 글 · 진짜 까닭은 관리 페이지에) · R181 그림왕도 같은 글 */
export const BOT_CLOSED_TEXT = '현재 개발중인 모드입니다';
export const BOT_REFUSE_TEXT: Record<BotRefuse, string> = {
  not_host: '방장만 할 수 있어요.',
  closed: `지금은 ${BOT_NAME}을 부를 수 없어요.`,
  dev: BOT_CLOSED_TEXT,
  mode: `${BOT_NAME}은 캐치마인드 방에만 들어와요.`,
  state: '방에서 기다리는 동안에만 할 수 있어요.',
  full: '방이 가득 찼어요.',
  already: `${BOT_NAME}이 이미 있어요.`,
};
/** ★ R183 — 이 방식에는 못 들어온다: 지금 열려 있는 방식만 말한다(open 이 비면 closed 를 쓴다) */
export const botModeText = (open: readonly BotMode[]): string => `${BOT_NAME}은 ${open.map((m) => BOT_MODE_LABEL[m]).join('와 ')} 방에만 들어와요.`;
