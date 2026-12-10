// ★★★ R147 2부 — 안쪽 관리 API 문지기(순수 — 단위 시험 admin/src/admin.test.ts) · docs/32
//   ① 루프백에서 온 요청만 ② 터널을 거친 머리가 없음 ③ 비밀값 머리(상수 시간 비교 · 서버 비밀값이 비었거나 32자 아래면 늘 거절)
import { timingSafeEqual } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import { isLoopback } from './limits.js';

export const TUNNEL_HEADERS = ['cf-connecting-ip', 'x-forwarded-for', 'forwarded', 'cf-ray', 'x-real-ip', 'true-client-ip'];

export function internalAllowed(remote: string | undefined | null, headers: IncomingMessage['headers'], secret: string): boolean {
  if (!secret || secret.length < 32) return false;
  if (!isLoopback(remote)) return false;
  for (const h of TUNNEL_HEADERS) if (headers[h] !== undefined) return false;
  const got = headers['x-admin-internal'];
  if (typeof got !== 'string') return false;
  const a = Buffer.from(got), b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

