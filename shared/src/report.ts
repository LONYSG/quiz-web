// =============================================================================
// ★★ 앱 제보 (R061 · D-255) — 찬종 "어떤 화면이라도 문제점을 제보할 수 있는 창 … 문제전용 피드백, 전반적인 피드백 2가지"
//
// ★ ⓐ 문제 전용(📝) = kind 'question' + 사유 칩(R056 FEEDBACK_REASONS 코드) + 글(선택) — 문항은 서버가 붙인다.
// ★ ⓑ 전반적(🐞) = kind bug · awkward · idea · other + 글(필수). 글의 "#2271" · "photo-0303" 은 서버가 문항에 붙인다.
// ★ 검사(서버 · 단위 테스트 같은 함수): kind ⊂ 상수 · 글 trim ≤500 · 사유 ⊂ 상수 · screen ≤60.
// =============================================================================

import { FEEDBACK_REASONS } from './feedback.js';

export const REPORT_KINDS = [
  { code: 'bug', label: '버그' },
  { code: 'awkward', label: '어색함' },
  { code: 'idea', label: '제안' },
  { code: 'other', label: '기타' },
  { code: 'question', label: '이 문제' },
] as const;

export type ReportKind = (typeof REPORT_KINDS)[number]['code'];

/** 제보 글 최대 글자 수 (DB CHECK 와 같다) */
export const REPORT_TEXT_MAX = 500;

/** ★★★ R172 — "내 답도 정답 같아요"(사유 코드) · 낸 답 한 개의 글자 수 · 창에 보이는 낸 답 수 · 제보 하나에 담는 답 수(보이는 것 + 직접 적은 것 하나) */
export const MY_ANSWER_REASON = 'my_answer';
export const REPORT_ANSWER_MAX = 40;
export const REPORT_ANSWERS_SHOWN = 6;
export const REPORT_ANSWERS_MAX = REPORT_ANSWERS_SHOWN + 1;

/** 속도 제한 — 한 계정 10초에 5번 */
export const REPORT_RATE = { windowMs: 10_000, max: 5 } as const;

export interface ReportInput {
  kind: ReportKind;
  text: string;
  reasons: string[];
  screen: string;
  questionIndex: number | null;
  minigameKey: string | null;
  /** 클라가 보고 있는 문항 번호(결과 목록 · 로비 목록의 📝) — 서버가 그 판에 있었는지 보지 않고 존재만 확인한다 */
  questionId: string | null;
  /** 클라가 보고 있는 미니게임 문항(photo-0303) */
  minigameItem: string | null;
  device: Record<string, unknown>;
  recent: { e: string; t: number }[] | null;
  /** ★ R063 — 로그인 전 제보: 로그인 칸에 쳐 둔 아이디(비밀번호는 절대 아님) */
  loginHint: string | null;
  /** ★ R065 (D-270) — 제보 메뉴의 최근 목록에서 고른 대상의 시각(ISO) — 있으면 서버가 "제보자가 참가한 그 판" 을 찾는다 */
  at: string | null;
  /** ★★★ R172 — 제보한 사람이 고르거나 적은 "내가 낸 답"(문제 제보만) */
  answers: string[];
  /** ★★★ R172 — 혼자 하기에서 본 문제(판 번호를 붙이지 않는다 · 낸 답을 혼자 하기 기록에서 찾는다) */
  solo: boolean;
}

const KINDS = new Set<string>(REPORT_KINDS.map((k) => k.code));
const REASONS = new Set<string>(FEEDBACK_REASONS.map((r) => r.code));
const ITEM = /^[a-z]{2,16}-\d{2,6}$/;

export function parseReportInput(body: unknown): { ok: true; value: ReportInput } | { ok: false; error: string } {
  const b = (body ?? {}) as Record<string, unknown>;
  if (typeof b.kind !== 'string' || !KINDS.has(b.kind)) return { ok: false, error: '종류가 이상해요.' };
  const kind = b.kind as ReportKind;
  const rawReasons = b.reasons ?? [];
  if (!Array.isArray(rawReasons) || rawReasons.some((r) => typeof r !== 'string' || !REASONS.has(r))) return { ok: false, error: '없는 사유예요.' };
  const reasons = kind === 'question' ? FEEDBACK_REASONS.map((r) => r.code as string).filter((c) => rawReasons.includes(c)) : [];
  // ★★★ R172 — 낸 답(문제 제보만 · 겹치면 하나) · 답이 있으면 그 사유도 붙는다
  const answers: string[] = [];
  if (kind === 'question' && Array.isArray(b.answers)) {
    for (const x of b.answers) {
      const t = typeof x === 'string' ? [...x.normalize('NFC').replace(/\s+/g, ' ').trim()].slice(0, REPORT_ANSWER_MAX).join('').trim() : '';
      if (t && !answers.includes(t) && answers.length < REPORT_ANSWERS_MAX) answers.push(t);
    }
    if (answers.length && !reasons.includes(MY_ANSWER_REASON)) reasons.unshift(MY_ANSWER_REASON);
  }
  const text = typeof b.text === 'string' ? [...b.text.trim()].slice(0, REPORT_TEXT_MAX).join('') : '';
  // ★ 전반적 제보는 글이 있어야 한다 · 문항 제보는 사유나 글 하나는 있어야 한다
  if (!text && (kind !== 'question' || reasons.length === 0)) return { ok: false, error: '내용을 적어 주세요.' };
  const screen = typeof b.screen === 'string' && b.screen ? b.screen.slice(0, 60) : 'unknown';
  const qi = b.questionIndex;
  const questionIndex = typeof qi === 'number' && Number.isInteger(qi) && qi >= 0 && qi < 1000 ? qi : null;
  const minigameKey = typeof b.minigameKey === 'string' && /^[a-z0-9-]{1,32}$/.test(b.minigameKey) ? b.minigameKey : null;
  const qid = typeof b.questionId === 'number' ? String(b.questionId) : b.questionId;
  const questionId = typeof qid === 'string' && /^\d{1,9}$/.test(qid) ? qid : null;
  const minigameItem = typeof b.minigameItem === 'string' && ITEM.test(b.minigameItem) ? b.minigameItem : null;
  const device = b.device && typeof b.device === 'object' && !Array.isArray(b.device) ? cleanDevice(b.device as Record<string, unknown>) : {};
  const recent = Array.isArray(b.recent)
    ? b.recent
        .filter((x): x is { e: string; t: number } => !!x && typeof (x as { e?: unknown }).e === 'string' && typeof (x as { t?: unknown }).t === 'number')
        .slice(-20)
        .map((x) => ({ e: x.e.slice(0, 40), t: x.t }))
    : null;
  const loginHint = typeof b.loginHint === 'string' && b.loginHint.trim() ? b.loginHint.trim().slice(0, 40) : null;
  // ★ R065 — 최근 목록 대상의 시각: 지난 이틀 ~ 지금(+1시간 시계 어긋남)만
  const atMs = typeof b.at === 'string' && b.at.length <= 40 ? Date.parse(b.at) : NaN;
  const at = Number.isFinite(atMs) && atMs > Date.now() - 2 * 86_400_000 && atMs < Date.now() + 3_600_000 ? new Date(atMs).toISOString() : null;
  return { ok: true, value: { kind, text, reasons, screen, questionIndex, minigameKey, questionId, minigameItem, device, recent, loginHint, at, answers, solo: kind === 'question' && b.solo === true } };
}

/** 기기 정보는 아는 칸만 · 짧게 */
export function cleanDevice(d: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (typeof d.mobile === 'boolean') out.mobile = d.mobile;
  if (typeof d.viewport === 'string') out.viewport = d.viewport.slice(0, 20);
  if (typeof d.ua === 'string') out.ua = d.ua.slice(0, 120);
  if (typeof d.build === 'string') out.build = d.build.slice(0, 12);
  if (typeof d.emojiInsert === 'string' || typeof d.emojiInsert === 'boolean') out.emojiInsert = d.emojiInsert;
  // ★ R063 — 모니터 해상도(CSS px) · 배율(devicePixelRatio — Windows 125% = 1.25 · 브라우저 확대 곱) · 테마 · UI 모드
  if (typeof d.screen === 'string') out.screen = d.screen.slice(0, 20);
  if (typeof d.dpr === 'number' && Number.isFinite(d.dpr)) out.dpr = Math.round(d.dpr * 100) / 100;
  if (typeof d.theme === 'string') out.theme = d.theme.slice(0, 16);
  if (typeof d.ui === 'string') out.ui = d.ui.slice(0, 10);
  // ★ R064 (D-264) — 최근 예외 5개 · 가운데 화면 배치 한 줄
  if (Array.isArray(d.errors)) out.errors = d.errors.filter((x): x is string => typeof x === 'string').slice(-5).map((x) => x.slice(0, 200));
  if (typeof d.layout === 'string' && d.layout) out.layout = d.layout.slice(0, 200);
  return out;
}

/** 글에서 첫 "#번호"(1~6자리) · 첫 미니게임 문항(photo-0303) */
export function reportRefs(text: string): { questionId: string | null; minigameItem: string | null } {
  const q = /#(\d{1,6})(?!\d)/.exec(text);
  const m = /(?:^|[^a-z0-9-])([a-z]{2,16}-\d{2,6})(?![\d])/.exec(text);
  return { questionId: q ? q[1]! : null, minigameItem: m ? m[1]! : null };
}

export function reportKindLabel(code: string): string {
  if (code === 'draw_judge') return '그림왕 판정'; // ★ R181 — 판정 화면의 [제보]로만 온다
  return REPORT_KINDS.find((k) => k.code === code)?.label ?? code;
}
