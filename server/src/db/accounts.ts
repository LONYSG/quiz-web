// =============================================================================
// 계정 조회·생성
//
// 규칙 (docs/01-GAME-RULES.md 2장)
//   · login_id  대소문자를 구분하지 않고 유일. 소문자로 정규화해 저장한다
//   · nickname  전역 유일이며 대소문자를 구분한다 (Player ≠ player)
//               PostgreSQL의 text UNIQUE 가 기본적으로 대소문자를 구분하므로
//               별도 처리가 필요 없다. citext나 lower() 인덱스를 쓰면 규칙을 깨뜨린다
// =============================================================================

import { SIGNUP_GIFT_POINTS, isTestBotLogin } from '@quiz/shared';
import { query } from './pool.js';

export interface AccountRow {
  id: string; // bigint 는 pg 가 문자열로 준다
  /** ★★★ R162 — 손님은 아이디 · 비밀번호가 없다(로그인 길은 login_id 로 찾으니 손님 줄은 나오지 않는다) */
  login_id: string;
  password_hash: string;
  nickname: string;
  created_at: Date;
  /** ★ R043 — 관리자가 초기화했다 (로그인 뒤 새 비밀번호를 반드시 정해야 한다) */
  must_change_password: boolean;
  /** ★ R109 — 베타(지인) 자리 계정(0039) */
  is_friend?: boolean;
  /** ★★★ R147 2부 — 정지(0049 · 관리 페이지) — 지난 시각이면 정지 아님 · 끝없이 */
  suspended_until?: Date | null;
  suspended_forever?: boolean;
}

/** 아이디 정규화. 저장과 조회에 항상 같은 함수를 써야 한다. */
export function normalizeLoginId(loginId: string): string {
  return loginId.trim().toLowerCase();
}

export async function findAccountByLoginId(loginId: string): Promise<AccountRow | null> {
  const result = await query<AccountRow>(
    `SELECT id, login_id, password_hash, nickname, created_at, must_change_password, is_friend, suspended_until, suspended_forever
       FROM accounts WHERE login_id = $1`,
    [normalizeLoginId(loginId)],
  );
  return result.rows[0] ?? null;
}

export async function findAccountById(id: string): Promise<AccountRow | null> {
  const result = await query<AccountRow>(
    `SELECT id, login_id, password_hash, nickname, created_at, must_change_password
       FROM accounts WHERE id = $1`,
    [id],
  );
  return result.rows[0] ?? null;
}

/** ★★★ R178 — 지금 지인인가(관리 페이지가 바꿨을 수 있어 세션 값 대신 새로 읽는다 · 손님은 지인이 아니다) */
export async function readIsFriend(id: string): Promise<boolean> {
  const r = await query<{ f: boolean }>(`SELECT is_friend AND NOT is_guest AS f FROM accounts WHERE id = $1`, [id]);
  return r.rows[0]?.f === true;
}

export type CreateAccountResult =
  | { ok: true; account: AccountRow }
  | { ok: false; conflict: 'login_id' | 'nickname' };

/**
 * 계정 생성.
 *
 * ★ 중복 검사를 "먼저 SELECT 해서 확인" 하지 않고 INSERT 를 시도한 뒤
 *   UNIQUE 위반을 잡는다. 확인과 삽입 사이에 다른 요청이 끼어드는 race를 피하기 위함이다.
 *   DB 제약이 유일한 진실이다.
 */
export async function createAccount(
  loginId: string,
  passwordHash: string,
  nickname: string,
): Promise<CreateAccountResult> {
  try {
    // ★ R063 (D-260) — 가입 선물 50P 를 **같은 한 문장**에서(계정이 생기면 선물도)
    // ★★ R137 — 실 서버(production)는 아이디 모양을 보지 않는다: 모두에게 선물 · 딱지 없음.
    //   검사 · 개발 서버만 봇 아이디 모양(shared TEST_BOT_LOGIN)이면 'bot' 딱지를 붙이고 선물을 주지 않는다(지금까지처럼).
    const login = normalizeLoginId(loginId);
    const autoBot = process.env.NODE_ENV !== 'production' && isTestBotLogin(login);
    const result = await query<AccountRow>(
      `WITH a AS (
         INSERT INTO accounts (login_id, password_hash, nickname, signed_up_at, stat_exclude, stat_exclude_note, stat_exclude_at)
         VALUES ($1, $2, $3, now(), CASE WHEN $5::boolean THEN 'bot' END, CASE WHEN $5::boolean THEN '검사 서버 가입(아이디 모양)' END, CASE WHEN $5::boolean THEN now() END)
         RETURNING id, login_id, password_hash, nickname, created_at
       ), g AS (
         INSERT INTO point_grants (account_id, amount, reason, note)
         SELECT id, $4, 'signup', '가입 선물' FROM a WHERE NOT $5::boolean
       )
       SELECT * FROM a`,
      [login, passwordHash, nickname, SIGNUP_GIFT_POINTS, autoBot],
    );
    return { ok: true, account: result.rows[0]! };
  } catch (err) {
    const e = err as { code?: string; constraint?: string };
    if (e.code === '23505') {
      // 23505 = unique_violation
      if (e.constraint?.includes('nickname')) return { ok: false, conflict: 'nickname' };
      return { ok: false, conflict: 'login_id' };
    }
    throw err;
  }
}

/**
 * ★★ R136 B-2 — 가입 전에 겹침만 본다(비밀번호 계산 전 · 싼 질의 두 개). 겹치면 그 칸 · 없으면 null.
 *   이것으로 끝나는 가입은 argon2 를 돌리지 않는다. 동시에 같은 이름이 들어오는 경우는 그대로 createAccount 의 UNIQUE 가 잡는다.
 */
export async function signupConflict(loginId: string, nickname: string, selfId: string | null = null): Promise<'login_id' | 'nickname' | null> {
  // ★★★ R162 — 닉네임은 회원 · 손님 모두와 겹치면 안 된다(사칭 · 헷갈림) — 다만 가입하는 손님 자기 이름(selfId)은 그대로 가져갈 수 있다
  const r = await query<{ l: boolean; n: boolean }>(
    `SELECT EXISTS (SELECT 1 FROM accounts WHERE login_id = $1) AS l,
            EXISTS (SELECT 1 FROM accounts WHERE nickname = $2 AND guest_swept_at IS NULL AND ($3::bigint IS NULL OR id <> $3::bigint)) AS n`,
    [normalizeLoginId(loginId), nickname, selfId],
  );
  const row = r.rows[0];
  return row?.l ? 'login_id' : row?.n ? 'nickname' : null;
}

export type UpdateNicknameResult = { ok: true } | { ok: false; conflict: 'nickname' };

export async function updateNickname(
  accountId: string,
  nickname: string,
): Promise<UpdateNicknameResult> {
  try {
    // ★★★ R162 — 회원끼리는 DB 부분 고유 색인 · 손님이 쓰는 이름도 거절(같은 문장에서 — 손님 줄은 색인에 없다) · 손님 줄은 바꾸지 않는다
    const r = await query(
      `UPDATE accounts SET nickname = $2, updated_at = now()
        WHERE id = $1 AND NOT is_guest
          AND NOT EXISTS (SELECT 1 FROM accounts g WHERE g.nickname = $2 AND g.id <> $1 AND g.is_guest AND g.guest_swept_at IS NULL)`,
      [accountId, nickname],
    );
    if ((r.rowCount ?? 0) === 0) return { ok: false, conflict: 'nickname' };
    return { ok: true };
  } catch (err) {
    if ((err as { code?: string }).code === '23505') return { ok: false, conflict: 'nickname' };
    throw err;
  }
}

export async function updatePasswordHash(accountId: string, passwordHash: string): Promise<void> {
  await query(`UPDATE accounts SET password_hash = $2, updated_at = now() WHERE id = $1`, [
    accountId,
    passwordHash,
  ]);
}

/** ★ R043 — 초기화 뒤 새 비밀번호 저장: 비밀번호를 바꾸고 "바꿔야 함" 표시를 지운다 (한 문장) */
export async function completePasswordChange(accountId: string, passwordHash: string): Promise<void> {
  await query(
    `UPDATE accounts SET password_hash = $2, must_change_password = false, updated_at = now() WHERE id = $1`,
    [accountId, passwordHash],
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// ★ 화면·소리 설정 (R034 / 0010). 형식 검사는 http/authRoutes.ts sanitizePrefs 가 한다
// ─────────────────────────────────────────────────────────────────────────────

export async function getPrefs(accountId: string): Promise<Record<string, unknown> | null> {
  const r = await query<{ prefs: Record<string, unknown> | null }>(
    `SELECT prefs FROM accounts WHERE id = $1`,
    [accountId],
  );
  return r.rows[0]?.prefs ?? null;
}

export async function savePrefs(accountId: string, prefs: Record<string, unknown>): Promise<void> {
  await query(`UPDATE accounts SET prefs = $2::jsonb, updated_at = now() WHERE id = $1`, [
    accountId,
    JSON.stringify(prefs),
  ]);
}

/** ★★★ R162 — 손님 계정인가(친구 신청 대상 거르기 등 · 없는 계정은 false) */
export async function isGuestAccount(accountId: string): Promise<boolean> {
  const r = await query<{ g: boolean }>(`SELECT is_guest AS g FROM accounts WHERE id = $1`, [accountId]);
  return r.rows[0]?.g === true;
}
