// =============================================================================
// ★★★ R147 2부 2-1 — 관리자 로그인(암호 하나 · 찬종이 직접 정함 · 서버에는 해시만 — 12-09 "암호를 왜 니가 정하냐")
//   처음 설정 / 잊었을 때 = 한 번 쓰면 죽는 설정 주소(무작위 32바이트 · 30분 · sha256 만 저장) — 설정하면 옛 암호 · 세션 전부 죽음
//   잠금 = IP 와 상관없이(암호가 하나) — 5번 틀리면 5분 · 그 뒤 틀릴 때마다 두 배(최대 1시간) · 잠긴 동안 맞는 암호도 거절
//   세션 = 토큰의 HMAC 만 · 쓰지 않으면 12시간 · 길어도 14일 · 세션에 묶인 CSRF 값
// =============================================================================
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { hash, verify, Algorithm } from '@node-rs/argon2';
import type { Db } from './db.js';

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 200;
export const SETUP_TTL_MS = 30 * 60_000;
export const IDLE_MS = 12 * 3600_000;
export const MAX_AGE_MS = 14 * 24 * 3600_000;
export const FAILS_BEFORE_LOCK = 5;
export const LOCK_BASE_MS = 5 * 60_000;
export const LOCK_MAX_MS = 60 * 60_000;

const sha256 = (s: string): string => createHash('sha256').update(s).digest('hex');
export const safeEq = (a: string, b: string): boolean => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

export interface AuthRow {
  password_hash: string | null;
  setup_hash: string | null;
  setup_expires_at: Date | null;
  fail_count: number;
  lock_level: number;
  locked_until: Date | null;
}

export async function authRow(db: Db): Promise<AuthRow> {
  const r = await db.query<AuthRow>(`SELECT password_hash, setup_hash, setup_expires_at, fail_count, lock_level, locked_until FROM admin_auth WHERE id = 1`);
  if (!r.rows[0]) {
    await db.query(`INSERT INTO admin_auth (id) VALUES (1) ON CONFLICT DO NOTHING`);
    return authRow(db);
  }
  return r.rows[0];
}

export function passwordProblem(pw: unknown): string | null {
  if (typeof pw !== 'string') return '암호를 넣어 주세요';
  if ([...pw].length < PASSWORD_MIN) return `관리 암호는 ${PASSWORD_MIN}자 이상이에요`;
  if ([...pw].length > PASSWORD_MAX) return '암호가 너무 길어요';
  return null;
}

/** 설정 주소 만들기(서버 터미널에서만 — setupLink.ts) — 토큰은 돌려주기만 하고 해시만 남긴다 */
export async function makeSetupToken(db: Db): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  await authRow(db);
  await db.query(`UPDATE admin_auth SET setup_hash = $1, setup_expires_at = now() + ($2 || ' milliseconds')::interval WHERE id = 1`, [sha256(token), String(SETUP_TTL_MS)]);
  return token;
}

export type SetupCheck = 'ok' | 'none' | 'expired';
export async function checkSetupToken(db: Db, token: string): Promise<SetupCheck> {
  const a = await authRow(db);
  if (!a.setup_hash || typeof token !== 'string' || !token) return 'none';
  if (!safeEq(a.setup_hash, sha256(token))) return 'none';
  if (!a.setup_expires_at || a.setup_expires_at.getTime() < Date.now()) return 'expired';
  return 'ok';
}

/** 설정 주소로 암호 정하기 — 한 번 쓰면 죽고 옛 세션 전부 지움 · 잠금 풂 */
export async function useSetupToken(db: Db, token: string, password: string): Promise<SetupCheck> {
  const h = await hash(password, { algorithm: Algorithm.Argon2id });
  return db.tx(async (c) => {
    const a = (await c.query<AuthRow>(`SELECT setup_hash, setup_expires_at FROM admin_auth WHERE id = 1 FOR UPDATE`)).rows[0];
    if (!a?.setup_hash || !safeEq(a.setup_hash, sha256(token))) return 'none';
    if (!a.setup_expires_at || a.setup_expires_at.getTime() < Date.now()) return 'expired';
    await c.query(`UPDATE admin_auth SET password_hash = $1, password_at = now(), setup_hash = NULL, setup_expires_at = NULL, fail_count = 0, lock_level = 0, locked_until = NULL WHERE id = 1`, [h]);
    await c.query(`DELETE FROM admin_sessions`);
    return 'ok';
  });
}

export type LoginResult = { ok: true } | { ok: false; why: 'locked'; until: Date } | { ok: false; why: 'wrong' } | { ok: false; why: 'unset' };

/** 다음 잠금 길이 — 단계 1 = 5분 · 2 = 10분 · 3 = 20분 … 최대 1시간 */
export const lockMs = (level: number): number => Math.min(LOCK_MAX_MS, LOCK_BASE_MS * 2 ** Math.max(0, level - 1));

export async function login(db: Db, password: string): Promise<LoginResult> {
  const a = await authRow(db);
  if (!a.password_hash) return { ok: false, why: 'unset' };
  if (a.locked_until && a.locked_until.getTime() > Date.now()) return { ok: false, why: 'locked', until: a.locked_until };
  const good = typeof password === 'string' && password.length <= PASSWORD_MAX && (await verify(a.password_hash, password).catch(() => false));
  if (good) {
    await db.query(`UPDATE admin_auth SET fail_count = 0, lock_level = 0, locked_until = NULL WHERE id = 1`);
    return { ok: true };
  }
  // 한 번 잠긴 뒤(성공 전)는 틀릴 때마다 두 배로 다시 잠근다
  const r = await db.query<{ locked_until: Date | null }>(
    `UPDATE admin_auth SET
       fail_count = CASE WHEN lock_level > 0 THEN 0 WHEN fail_count + 1 >= $1 THEN 0 ELSE fail_count + 1 END,
       lock_level = CASE WHEN lock_level > 0 OR fail_count + 1 >= $1 THEN lock_level + 1 ELSE lock_level END,
       locked_until = CASE WHEN lock_level > 0 OR fail_count + 1 >= $1
                           THEN now() + (LEAST($3::bigint, $2::bigint * (2 ^ GREATEST(0, lock_level))::bigint) || ' milliseconds')::interval
                           ELSE locked_until END
     WHERE id = 1 RETURNING locked_until`,
    [FAILS_BEFORE_LOCK, LOCK_BASE_MS, LOCK_MAX_MS],
  );
  const until = r.rows[0]?.locked_until;
  if (until && until.getTime() > Date.now()) return { ok: false, why: 'locked', until };
  return { ok: false, why: 'wrong' };
}

export async function changePassword(db: Db, current: string, next: string, keepSessionId: string): Promise<'ok' | 'wrong'> {
  const a = await authRow(db);
  if (!a.password_hash || !(await verify(a.password_hash, current).catch(() => false))) return 'wrong';
  const h = await hash(next, { algorithm: Algorithm.Argon2id });
  await db.query(`UPDATE admin_auth SET password_hash = $1, password_at = now() WHERE id = 1`, [h]);
  await db.query(`DELETE FROM admin_sessions WHERE id <> $1`, [keepSessionId]);
  return 'ok';
}

// ── 세션
export interface AdminSession {
  id: string;
  csrf: string;
}
export const tokenHmac = (secret: string, token: string): string => createHmac('sha256', secret).update(token).digest('hex');

export async function createSession(db: Db, secret: string, ip: string, ua: string): Promise<{ token: string; csrf: string }> {
  const token = randomBytes(32).toString('base64url');
  const csrf = randomBytes(24).toString('base64url');
  await db.query(`INSERT INTO admin_sessions (token_hmac, csrf, ip, user_agent) VALUES ($1, $2, $3, $4)`, [tokenHmac(secret, token), csrf, ip.slice(0, 80), ua.slice(0, 300)]);
  return { token, csrf };
}

export async function resolveSession(db: Db, secret: string, token: string | null): Promise<AdminSession | null> {
  if (!token || token.length > 100) return null;
  const r = await db.query<{ id: string; csrf: string; created_at: Date; last_seen_at: Date }>(
    `SELECT id::text, csrf, created_at, last_seen_at FROM admin_sessions WHERE token_hmac = $1`,
    [tokenHmac(secret, token)],
  );
  const s = r.rows[0];
  if (!s) return null;
  const now = Date.now();
  if (now - s.last_seen_at.getTime() > IDLE_MS || now - s.created_at.getTime() > MAX_AGE_MS) {
    await db.query(`DELETE FROM admin_sessions WHERE id = $1`, [s.id]);
    return null;
  }
  if (now - s.last_seen_at.getTime() > 60_000) await db.query(`UPDATE admin_sessions SET last_seen_at = now() WHERE id = $1`, [s.id]);
  return { id: s.id, csrf: s.csrf };
}

export async function destroySession(db: Db, id: string): Promise<void> {
  await db.query(`DELETE FROM admin_sessions WHERE id = $1`, [id]);
}
export async function destroyAllSessions(db: Db): Promise<number> {
  return (await db.query(`DELETE FROM admin_sessions`)).rowCount ?? 0;
}
