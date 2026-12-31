// =============================================================================
// ★★★ R181 — 솔로 그림왕(혼자 그리고 AI 가 맞히는 모드): 설정 꼴 · 규칙 셈 · 화면에 보내는 꼴
//   규칙의 숫자는 전부 관리 설정(game_settings 'drawsolo')에 있다 — 여기 DEFAULT 는 저장한 줄이 없을 때의 값.
//   판은 시작할 때의 설정을 끝까지 쓴다(하는 도중에 바뀌지 않는다).
//   ★ 퀴즈 혼자 하기(solo.ts)의 기록 · 띠와 섞지 않는다.
// =============================================================================

import { BOT_CLOSED_TEXT } from './bot.js';
import type { DrawThumbOp } from './draw.js';

export const DRAW_SOLO_NAME = '그림왕';
export const DRAW_SOLO_SETTINGS_KEY = 'drawsolo';
/** 열려 있지 않을 때 · 한도에 닿았을 때(찬종이 정한 글 — 도담과 같다) */
export const DRAW_SOLO_CLOSED = BOT_CLOSED_TEXT;

export const DRAW_SOLO_OPEN = ['off', 'owner', 'friends', 'all'] as const;
export type DrawSoloOpen = (typeof DRAW_SOLO_OPEN)[number];
export const DRAW_SOLO_OPEN_LABEL: Record<DrawSoloOpen, string> = { off: '꺼짐', owner: '나만', friends: '지인', all: '모두' };

export interface DrawSoloRules {
  lives: number;
  /** 다음 단계로 가는 데 드는 통과 수(마지막 단계는 끝없이) */
  need: number;
  /** 단계마다 한 장 시간(초) — 줄 수 = 단계 수 */
  seconds: number[];
  /** 통과 점수 · 보너스 점수 · 보너스 = 주어진 시간을 이 % 넘게 남기고 [제출] */
  pass: number;
  bonus: number;
  bonusPct: number;
  /** 제시어 변경: 값(P) · 판당 횟수 */
  changePrice: number;
  changeMax: number;
  /** 시간 추가: 값(P) · 판당 횟수 · 더하는 초 */
  timePrice: number;
  timeMax: number;
  timeSec: number;
}
export interface DrawSoloSettings extends DrawSoloRules {
  open: DrawSoloOpen;
  /** '나만'일 때의 계정 */
  ownerId: string | null;
  /** 판정하는 모델 */
  model: string;
}
export const DRAW_SOLO_STAGES = 5;
export const DEFAULT_DRAW_SOLO: DrawSoloSettings = {
  open: 'off',
  ownerId: null,
  model: 'claude-sonnet-5-6',
  lives: 3,
  need: 3,
  seconds: [45, 45, 60, 60, 75],
  pass: 1,
  bonus: 1,
  bonusPct: 50,
  changePrice: 10,
  changeMax: 3,
  timePrice: 5,
  timeMax: 3,
  timeSec: 20,
};
/** 숫자 칸 — 이름 · 바닥 · 천장(관리 페이지와 검사가 같이 쓴다) */
export const DRAW_SOLO_NUMBERS: readonly { key: Exclude<keyof DrawSoloRules, 'seconds'>; label: string; min: number; max: number }[] = [
  { key: 'lives', label: '목숨', min: 1, max: 5 },
  { key: 'need', label: '다음 단계까지 통과 수', min: 1, max: 5 },
  { key: 'pass', label: '통과 점수', min: 1, max: 100 },
  { key: 'bonus', label: '보너스 점수', min: 0, max: 100 },
  { key: 'bonusPct', label: '보너스: 시간을 이만큼(%) 넘게 남기면', min: 0, max: 99 },
  { key: 'changePrice', label: '제시어 변경 값(P)', min: 0, max: 1000 },
  { key: 'changeMax', label: '제시어 변경 판당 횟수', min: 0, max: 9 },
  { key: 'timePrice', label: '시간 추가 값(P)', min: 0, max: 1000 },
  { key: 'timeMax', label: '시간 추가 판당 횟수', min: 0, max: 9 },
  { key: 'timeSec', label: '시간 추가로 더하는 초', min: 5, max: 120 },
];
export const DRAW_SOLO_SEC = { min: 10, max: 300 };

const MODEL_RE = /^[A-Za-z0-9][A-Za-z0-9._:-]{1,79}$/;
/** 설정 검사 — 저장할 때도 읽을 때도 이 함수(이상하면 고치지 않고 거절) */
export function checkDrawSolo(raw: unknown): { ok: true; value: DrawSoloSettings } | { ok: false; message: string } {
  const bad = (message: string) => ({ ok: false as const, message });
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return bad('설정 꼴이 아니에요');
  const o = raw as Record<string, unknown>;
  if (!DRAW_SOLO_OPEN.includes(o.open as DrawSoloOpen)) return bad('여는 범위를 골라 주세요');
  const ownerId = o.ownerId ?? null;
  if (ownerId !== null && !(typeof ownerId === 'string' && /^\d{1,19}$/.test(ownerId))) return bad('계정이 올바르지 않아요');
  if (o.open === 'owner' && ownerId === null) return bad('"나만"은 계정을 정해야 해요');
  if (typeof o.model !== 'string' || !MODEL_RE.test(o.model)) return bad('모델 이름을 바르게 넣어 주세요');
  const int = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
  const out = { open: o.open, ownerId, model: o.model } as DrawSoloSettings;
  for (const { key, label, min, max } of DRAW_SOLO_NUMBERS) {
    const v = o[key];
    if (!int(v, min, max)) return bad(`${label}: ${min} ~ ${max} 사이 정수예요`);
    out[key] = v;
  }
  const s = o.seconds;
  if (!Array.isArray(s) || s.length !== DRAW_SOLO_STAGES || !s.every((v) => int(v, DRAW_SOLO_SEC.min, DRAW_SOLO_SEC.max))) return bad(`단계마다 시간은 ${DRAW_SOLO_SEC.min} ~ ${DRAW_SOLO_SEC.max}초예요`);
  out.seconds = [...(s as number[])];
  return { ok: true, value: out };
}

/** 이 사람이 새 판을 열 수 있나(돈 · 열쇠는 서버가 따로) — 손님은 늘 안 됨 */
export function drawSoloAllowed(s: Pick<DrawSoloSettings, 'open' | 'ownerId'>, who: { accountId: string; isFriend: boolean; isGuest: boolean }): boolean {
  if (s.open === 'off' || who.isGuest) return false;
  if (s.open === 'all') return true;
  return who.isFriend && (s.open === 'friends' || who.accountId === s.ownerId);
}

/** 보너스가 살아 있는 끝(그리기 시작부터 ms) — 이보다 먼저 내야 한다(딱 그때는 아님) */
export const drawSoloBonusMs = (sec: number, bonusPct: number): number => Math.round(sec * 10 * (100 - bonusPct));

// ─────────────────────────────────────────────────────────────────────────────
// 화면에 보내는 꼴
// ─────────────────────────────────────────────────────────────────────────────
export type DrawSoloItem = 'change' | 'time';
export const isDrawSoloItem = (v: unknown): v is DrawSoloItem => v === 'change' || v === 'time';
/** 왜 탈락했나 — void = AI 가 답하지 못해 없던 그림(목숨 그대로) */
export type DrawSoloWhy = 'blank' | 'letters' | 'miss' | 'void';

export interface DrawSoloResult {
  pass: boolean;
  why: DrawSoloWhy | null;
  /** AI 가 낸 답(많아야 셋) */
  guesses: { text: string; ok: boolean }[];
  /** 글자 때문에 탈락했을 때 AI 가 읽은 글자 */
  read: string | null;
  bonus: boolean;
  /** 이 그림으로 얻은 점수 */
  points: number;
  /** 이 그림으로 올라간 단계(안 올랐으면 null) */
  up: number | null;
  /** 제보한 글(빈 글도 제보다 · 안 했으면 null) */
  reported: string | null;
}
/** 끝 화면의 그림 하나 */
export interface DrawSoloPic extends DrawSoloResult {
  n: number;
  word: string;
  ops: DrawThumbOp[];
}
export interface DrawSoloEnd {
  score: number;
  passed: number;
  stage: number;
  best: number;
  record: boolean;
  /** lives 목숨을 다 씀 · quit 그만하기 · closed 한도 · 열쇠 */
  reason: 'lives' | 'quit' | 'closed';
  pics: DrawSoloPic[];
}
/** draw 그리는 중 · judge AI 가 보는 중 · result 판정 · held 서버가 다시 켜져 멈춤 · end 끝 화면 */
export type DrawSoloPhase = 'draw' | 'judge' | 'result' | 'held' | 'end';
export interface DrawSoloView<Op = unknown> {
  phase: DrawSoloPhase;
  /** ★ R182 — 판 번호. 화면이 보내는 요청에 판(run) · 장(n) · 변경 횟수(rr = rerolls)를 붙인다 */
  run: string;
  n: number;
  word: string;
  /** 제시어를 바꾼 횟수(이 그림) — 바뀌면 새 그림 */
  rerolls: number;
  stage: number;
  /** 이 단계에서 통과한 수 / 올라가는 데 드는 수(마지막 단계는 need = null) */
  win: number;
  need: number | null;
  lives: number;
  maxLives: number;
  score: number;
  /** 서버 시계 */
  startedAt: number;
  endsAt: number;
  /** 보너스가 사라지는 때(없으면 null) · 보너스 점수 */
  bonusUntil: number | null;
  bonus: number;
  items: Record<DrawSoloItem, { left: number; price: number }>;
  timeSec: number;
  strokes: Op[];
  hist: { undo: number; redo: number };
  /** 판정을 두 번째로 묻는 중 */
  again: boolean;
  result: DrawSoloResult | null;
  /** 목숨을 다 썼다(다음 = 끝 화면) */
  over: boolean;
  end: DrawSoloEnd | null;
}
/** GET /api/drawsolo/me */
export interface DrawSoloMe {
  open: boolean;
  best: number;
  runs: number;
  /** 통과해 본 낱말 수 */
  words: number;
  /** 이어 할 판이 있나 */
  running: boolean;
  /** 시작 화면의 규칙 글에 쓰는 값 */
  rules: Pick<DrawSoloRules, 'lives' | 'bonus' | 'bonusPct'>;
}
export const DRAW_SOLO_MEMO_MAX = 200;
