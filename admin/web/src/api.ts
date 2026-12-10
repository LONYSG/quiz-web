// ★★★ R147 2부 — 관리 화면 API 부르기(같은 주소 · 쿠키 · 바꾸는 요청은 CSRF 머리)
let csrf: string | null = null;
export const setCsrf = (v: string | null): void => {
  csrf = v;
};

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function call<T>(method: string, url: string, body?: unknown): Promise<T> {
  const r = await fetch(url, {
    method,
    credentials: 'same-origin',
    headers: { ...(body !== undefined ? { 'content-type': 'application/json' } : {}), ...(method !== 'GET' && csrf ? { 'x-csrf': csrf } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const j = (await r.json().catch(() => ({}))) as { error?: string };
  if (r.status === 401 && !url.startsWith('/api/auth/')) {
    window.dispatchEvent(new Event('qa:logout'));
  }
  if (!r.ok) throw new ApiError(j.error ?? `오류 ${r.status}`, r.status);
  return j as T;
}
export const get = <T>(url: string): Promise<T> => call<T>('GET', url);
export const post = <T>(url: string, body: unknown = {}): Promise<T> => call<T>('POST', url, body);

/** 날짜 · 시각(서울) */
export function when(v: unknown, withTime = true): string {
  if (!v) return '-';
  const d = new Date(String(v));
  if (Number.isNaN(d.getTime())) return '-';
  const k = new Date(d.getTime() + 9 * 3600_000);
  const p = (n: number) => String(n).padStart(2, '0');
  const day = `${k.getUTCFullYear()}-${p(k.getUTCMonth() + 1)}-${p(k.getUTCDate())}`;
  return withTime ? `${day} ${p(k.getUTCHours())}:${p(k.getUTCMinutes())}` : day;
}
export function ago(v: unknown): string {
  if (!v) return '-';
  const s = Math.round((Date.now() - new Date(String(v)).getTime()) / 1000);
  if (s < 60) return `${s}초 전`;
  if (s < 3600) return `${Math.round(s / 60)}분 전`;
  if (s < 86400) return `${Math.round(s / 3600)}시간 전`;
  return `${Math.round(s / 86400)}일 전`;
}
export const n = (v: unknown): string => Number(v ?? 0).toLocaleString('ko-KR');
export const bytes = (v: number): string => (v > 1e9 ? `${(v / 1e9).toFixed(1)}GB` : v > 1e6 ? `${(v / 1e6).toFixed(1)}MB` : `${Math.round(v / 1e3)}KB`);
