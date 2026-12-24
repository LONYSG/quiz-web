// =============================================================================
// ★★★ R147 2부 — 운영 규칙 한 곳(관리 페이지 admin/ 와 서버 PC 예비 스크립트 scripts/points-grant · reports-handle · friend-set · stat-exclude 가 같이 쓴다)
//   docs/32 "거절 규칙은 기존 스크립트의 것을 그대로 · 규칙을 두 군데 적지 않는다"
// =============================================================================

/** 포인트 주기 까닭(채택 지급 feedback_adopted 는 여기가 아니라 제보 처리에서 — reportAdopt.ts) */
export const GRANT_REASONS = ['admin', 'feedback_monthly_top'] as const;
export type GrantReason = (typeof GRANT_REASONS)[number];
export const GRANT_REASON_LABEL: Record<GrantReason, string> = { admin: '운영자 지급', feedback_monthly_top: '이달의 제보왕' };
export const GRANT_MIN = 1;
export const GRANT_MAX = 1000;
/** 메모 · 까닭 글 한도(지급 메모 · 제보 처리 메모 · 예외 딱지 메모 · 정지 까닭) */
export const ADMIN_NOTE_MAX = 200;

const chars = (s: string): number => [...s].length;

/** 포인트 주기 거절 까닭(없으면 null) — 옛 points-grant.mjs 규칙 그대로 */
export function grantProblem(points: unknown, reason: unknown, note: unknown): string | null {
  if (!GRANT_REASONS.includes(reason as GrantReason)) return `까닭은 ${GRANT_REASONS.join(' · ')} 중 하나`;
  if (typeof points !== 'number' || !Number.isInteger(points) || points < GRANT_MIN || points > GRANT_MAX) return `포인트는 ${GRANT_MIN}~${GRANT_MAX} 정수`;
  if (note != null && (typeof note !== 'string' || chars(note) > ADMIN_NOTE_MAX)) return `메모는 ${ADMIN_NOTE_MAX}자까지`;
  return null;
}

/** 꼭 적어야 하는 메모(제보 처리 · 예외 딱지 · 정지 까닭) 거절 까닭 */
export function requiredNoteProblem(note: unknown): string | null {
  if (typeof note !== 'string' || !note.trim()) return '메모를 적어 주세요';
  if (chars(note) > ADMIN_NOTE_MAX) return `메모는 ${ADMIN_NOTE_MAX}자까지`;
  return null;
}

/** 봇 · 검사 계정 = 봇 딱지 하나(아이디 모양으로 가르지 않는다 — R137) — 포인트 주기 · 채택 거절 */
export const isBotRow = (row: { stat_exclude?: string | null } | null | undefined): boolean => row?.stat_exclude === 'bot';

/** "a1,b2 c3" → 아이디 목록(쉼표 · 띄어쓰기 · 같은 것은 한 번 · 소문자) */
export function parseLoginList(s: string): string[] {
  return [...new Set(String(s ?? '').split(/[\s,]+/).map((x) => x.trim().toLowerCase()).filter(Boolean))];
}

/**
 * 잔액 SQL 조각(alias = accounts 별칭) — 서버 POINTS_SQL 과 같은 셈: 맞힘 + 유튜브 기출 덤 + 미니게임 보상 + 지급(혼자 하기 포함) − 씀.
 * 목록에서는 줄마다 따로 묻지 않고 한 번에 모아 묻는다(admin 은 BALANCE_JOIN 을 쓴다 — 같은 셈).
 */
export const balanceSql = (alias: string): string => `(
  (SELECT count(*) FROM answer_events WHERE account_id = ${alias}.id AND accepted)::int
  + (SELECT count(*) FROM answer_events WHERE account_id = ${alias}.id AND accepted AND video_id IS NOT NULL)::int
  + (SELECT coalesce(sum(amount),0) FROM minigame_rewards WHERE account_id = ${alias}.id)::int
  + (SELECT coalesce(sum(amount),0) FROM point_grants WHERE account_id = ${alias}.id)::int
  - (SELECT coalesce(sum(amount),0) FROM point_spends WHERE account_id = ${alias}.id)::int)`;

/** 정지 기간(관리 화면 고르기) — 일 수 · forever = 끝없이 */
export const SUSPEND_CHOICES = [1, 7, 30] as const;

/** 정지 중인가(지금 시각 기준) */
export function isSuspended(row: { suspended_until?: string | Date | null; suspended_forever?: boolean | null }, now = Date.now()): boolean {
  if (row.suspended_forever) return true;
  if (!row.suspended_until) return false;
  return new Date(row.suspended_until).getTime() > now;
}

/** 로그인 거절 문구 — 까닭 메모는 사용자에게 보이지 않는다 */
export function suspendedMessage(row: { suspended_until?: string | Date | null; suspended_forever?: boolean | null }): string {
  if (row.suspended_forever || !row.suspended_until) return '이용이 정지된 계정이에요';
  const d = new Date(new Date(row.suspended_until).getTime() + 9 * 3600_000);
  const p = (n: number) => String(n).padStart(2, '0');
  return `이용이 정지된 계정이에요 (${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}까지)`;
}

/** 점검 공지 글 한도 */
export const NOTICE_MAX = 80;

/** 관리자 초기화 임시 비밀번호(D-387 — 무작위 6자 · 헷갈리는 글자 뺌 · 다음 로그인 때 바꾸게) — scripts/reset-password.mjs 와 같은 글자판 */
export const TEMP_PASSWORD_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
export function makeTempPassword(len = 6): string {
  const b = new Uint8Array(len);
  globalThis.crypto.getRandomValues(b);
  return [...b].map((x) => TEMP_PASSWORD_ALPHABET[x % TEMP_PASSWORD_ALPHABET.length]).join('');
}

// ── ★★★ R175 (찬종 12-23) — 새벽 자동 배포 공지: 서버 → 화면 'site.update' (접속할 때마다 · 바뀌는 순간)
export interface SiteUpdate {
  /** 업데이트 시각(ms) · 없으면 null */
  at: number | null;
  /** 공지하던 것을 취소했다 — "업데이트가 미뤄졌어요" 한 번 */
  postponed?: boolean;
}
/** 공지를 받는 폭 — 예약(ops/server/deploy-plan.mjs)은 1시간 전부터 알린다 */
const SITE_UPDATE_MAX_AHEAD = 3 * 3600_000;
/** 시각이 지나고도 서버가 그대로면(배포 장치가 멈춤) 띠를 거짓으로 남기지 않는다 */
export const SITE_UPDATE_STALE_MS = 5 * 60_000;
export const siteUpdateAt = (at: unknown, now: number): number | null =>
  typeof at === 'number' && Number.isFinite(at) && at > now - SITE_UPDATE_STALE_MS && at <= now + SITE_UPDATE_MAX_AHEAD ? at : null;

/** "오전 5시" · "오전 5시 20분" — 한국 시각 */
export function updateClock(at: number): string {
  const d = new Date(at + 9 * 3600_000);
  const h = d.getUTCHours();
  const m = d.getUTCMinutes();
  return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}시${m ? ` ${m}분` : ''}`;
}
export type UpdatePlace = 'room' | 'solo' | 'home';
/** 화면 위 띠 한 줄 — 휴대폰(360) 한 줄에 들어가는 길이 */
export function updateBand(at: number, where: UpdatePlace): string {
  const t = updateClock(at);
  if (where === 'room') return `${t}에 방이 닫히고 진행 중인 게임도 끝나요.`;
  if (where === 'solo') return `${t}에 잠깐 끊겨요. 다시 접속하면 이어져요.`;
  return `${t}에 업데이트해요. 1분 정도 끊길 수 있어요.`;
}
/** 알림(토스트) — left = 남은 분(10분 · 1분 전) · 없으면 게임을 시작하거나 진행 중인 방에 들어온 때 */
export function updateToast(at: number, where: UpdatePlace, left: number | null): string {
  const t = left === null ? `${updateClock(at)}에` : `${left}분 뒤`;
  if (where === 'room') return `${t} 업데이트해요. 방이 닫히고 진행 중인 게임도 끝나요.`;
  if (where === 'solo') return `${t} 업데이트해요. 다시 접속하면 하던 판을 이어갈 수 있어요.`;
  return `${t} 업데이트해요. 접속이 1분 정도 끊길 수 있어요.`;
}
export const UPDATE_POSTPONED = '업데이트가 미뤄졌어요.';
