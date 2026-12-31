// =============================================================================
// ★★★ R162 — 손님(게스트) 계정 (docs/27 §12 · ai-out/briefs/main-R162.md)
//
//   손님 = accounts 의 진짜 한 줄(is_guest · 아이디 · 비밀번호 없음) + 로그인과 같은 접속 쿠키(qw_session) 하나.
//   방 · 소켓 · 기록은 전부 accountId 로 돈다 — 손님용 딴 길이 없다. 막을 것만 is_guest 로 따로 막는다(서버).
//   가입 = 그 줄에 아이디 · 비밀번호 · 닉네임을 붙이고 is_guest 를 끈다(accountId 그대로 → 기록 · 포인트 · 혼자 하기가 그대로 이어짐).
//
//   · 만들기 한도: 같은 IP 에서 1시간 10개 · 하루 30개(상수 — 시험은 setGuestLimits 로 바꾼다 · 이 PC 자신은 다른 한도처럼 뺀다)
//   · 이름 뽑기: shared guestName(꾸밈말 × 이름) — 살아 있는 계정(회원 + 손님)과 안 겹치는 것 · 못 찾으면 회원이 안 쓰는 이름을 주되
//     그 이름을 쓰는 다른 손님들과 다른 프로필 색(guest_color · 팔레트 --p0~p9 안)
//   · 30일 안 온 손님 지우기(하루 한 번): 본인 것은 지우고, 문항 통계 · 판 기록이 가리키는 줄만 남은 빈 줄로(이름 '지운손님')
//   · 서버 기록: `[guest] new` · `[guest] signup` · `[guest] sweep n` — 닉네임 · IP 는 남기지 않는다
// =============================================================================

import type { PoolClient } from 'pg';
import { randomInt } from 'node:crypto';
import { GUEST_ADJECTIVES, GUEST_GATE, GUEST_NOUNS, SIGNUP_GIFT_POINTS, beltPointsDue, guestNameOk, isTestBotLogin, nextBeltStep } from '@quiz/shared';
import { getPool, query } from '../db/pool.js';
import { POINTS_SQL, pointsFromRow, type PointsRow } from '../db/points.js';
import { WindowCounter } from '../security/limits.js';
import { logErr } from '../log.js';
import { config } from '../config.js';

// ─────────────────────────────────────────────────────────────────────────────
// 만들기 한도(IP)
// ─────────────────────────────────────────────────────────────────────────────
export const GUEST_LIMITS = { perIpHour: 10, perIpDay: 30 };
let guestHour = new WindowCounter(60 * 60_000, GUEST_LIMITS.perIpHour);
let guestDay = new WindowCounter(24 * 60 * 60_000, GUEST_LIMITS.perIpDay);

/** 시험 — 한도를 바꾸고 센 것을 비운다 */
export function setGuestLimits(perIpHour: number, perIpDay: number): void {
  GUEST_LIMITS.perIpHour = perIpHour;
  GUEST_LIMITS.perIpDay = perIpDay;
  guestHour = new WindowCounter(60 * 60_000, perIpHour);
  guestDay = new WindowCounter(24 * 60 * 60_000, perIpDay);
}

/** 한도에 닿았으면 다시 될 때까지 ms · 아니면 0 */
export function guestLimitWait(ip: string): number {
  if (!guestHour.full(ip) && !guestDay.full(ip)) return 0;
  return Math.max(guestHour.retryMs(ip), guestDay.retryMs(ip), 1000);
}
export function countGuestCreate(ip: string): void {
  guestHour.add(ip);
  guestDay.add(ip);
}

// ─────────────────────────────────────────────────────────────────────────────
// 이름 뽑기
// ─────────────────────────────────────────────────────────────────────────────
export const PALETTE_SIZE = 10;
/** 한 번에 보는 후보 수(겹침을 한 질의로) */
const CANDIDATES = 24;

type Q = <R extends Record<string, unknown>>(sql: string, params: unknown[]) => Promise<{ rows: R[] }>;
const dbq: Q = (sql, params) => query(sql, params) as never;

export interface GuestName {
  nickname: string;
  color: number;
  /** 다 쓰여 다른 손님과 같은 이름을 줬다 */
  shared: boolean;
}

function candidates(adjs: readonly string[], nouns: readonly string[], n: number): string[] {
  const out = new Set<string>();
  for (let i = 0; i < n * 4 && out.size < n; i += 1) {
    const name = `${adjs[randomInt(adjs.length)]}${nouns[randomInt(nouns.length)]}`;
    if (guestNameOk(name)) out.add(name);
  }
  return [...out];
}

/**
 * 살아 있는 계정과 안 겹치는 이름 + 색. 겹치지 않는 것이 없으면(다 쓰임) 회원이 안 쓰는 이름 중 하나 + 그 이름 손님들이 안 쓰는 색.
 *   ★ 낱말 표를 바꿔 넣을 수 있다(시험이 작은 표로 "다 쓰임"을 재현).
 */
export async function pickGuestName(
  q: Q = dbq,
  adjs: readonly string[] = GUEST_ADJECTIVES,
  nouns: readonly string[] = GUEST_NOUNS,
): Promise<GuestName> {
  for (let round = 0; round < 3; round += 1) {
    const list = candidates(adjs, nouns, CANDIDATES);
    if (list.length === 0) break;
    const used = await q<{ nickname: string; member: boolean; colors: (number | null)[] }>(
      `SELECT nickname, bool_or(NOT is_guest) AS member, array_agg(guest_color) AS colors
         FROM accounts WHERE nickname = ANY($1) AND guest_swept_at IS NULL GROUP BY nickname`,
      [list],
    );
    const byName = new Map(used.rows.map((r) => [r.nickname, r]));
    const free = list.find((n) => !byName.has(n));
    if (free) return { nickname: free, color: randomInt(PALETTE_SIZE), shared: false };
    // 다 쓰임 — 회원 이름은 주지 않는다 · 같은 이름 손님이 가장 적은 것 · 그 손님들이 안 쓰는 색
    const guestOnly = list
      .map((n) => byName.get(n)!)
      .filter((r) => !r.member)
      .sort((a, b) => a.colors.length - b.colors.length);
    const pick = guestOnly[0];
    if (pick) {
      const taken = new Set(pick.colors.filter((c): c is number => c !== null));
      const freeColors = [...Array(PALETTE_SIZE).keys()].filter((c) => !taken.has(c));
      const color = freeColors.length > 0 ? freeColors[randomInt(freeColors.length)]! : randomInt(PALETTE_SIZE);
      return { nickname: pick.nickname, color, shared: true };
    }
  }
  // 낱말 표가 전부 회원 이름(시험 밖에서는 일어나지 않음) — 뒤에 숫자를 붙인 이름
  const base = candidates(adjs, nouns, 1)[0] ?? '손님';
  return { nickname: `${base.slice(0, 7)}${randomInt(100, 1000)}`, color: randomInt(PALETTE_SIZE), shared: true };
}

/** 손님 줄 만들기 — 새 accountId */
export async function insertGuest(name: GuestName): Promise<string> {
  const r = await query<{ id: string }>(
    `INSERT INTO accounts (login_id, password_hash, nickname, is_guest, guest_color, signed_up_at, last_seen_at)
     VALUES (NULL, NULL, $1, true, $2, NULL, now()) RETURNING id::text`,
    [name.nickname, name.color],
  );
  return r.rows[0]!.id;
}

// ─────────────────────────────────────────────────────────────────────────────
// 가입 붙이기 — 지금 손님 줄을 회원으로(한 트랜잭션)
// ─────────────────────────────────────────────────────────────────────────────
export type ConvertResult =
  | { ok: true; carry: number; gift: number; beltBefore: number | null; beltAfter: number | null; beltBareStep: number | null; beltPoints: number; games: number; soloRuns: number }
  | { ok: false; conflict: 'login_id' | 'nickname' | 'not_guest' };

/**
 * ★ 같은 줄에 두 번 붙을 수 없다: 손님 줄을 FOR UPDATE 로 잠그고 is_guest 를 본다 → 두 번째 요청은 'not_guest'.
 *   남의 손님 줄 · 회원 줄에 붙는 길 없음: accountId 는 부르는 쪽이 **지금 접속 쿠키의 세션**에서만 꺼낸다(authRoutes).
 */
export async function convertGuest(accountId: string, loginId: string, passwordHash: string, nickname: string): Promise<ConvertResult> {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const acc = await client.query<{ is_guest: boolean; solo_best: number; belt_step: number | null; belt_bare_step: number | null }>(
      `SELECT is_guest, solo_best, belt_step, belt_bare_step FROM accounts WHERE id = $1 AND guest_swept_at IS NULL FOR UPDATE`,
      [accountId],
    );
    if (acc.rows[0]?.is_guest !== true) {
      await client.query('ROLLBACK');
      return { ok: false, conflict: 'not_guest' };
    }
    const taken = await client.query<{ n: boolean }>(
      `SELECT EXISTS (SELECT 1 FROM accounts WHERE nickname = $2 AND id <> $1 AND guest_swept_at IS NULL) AS n`,
      [accountId, nickname],
    );
    if (taken.rows[0]?.n) {
      await client.query('ROLLBACK');
      return { ok: false, conflict: 'nickname' };
    }
    const bal = await client.query<PointsRow>(POINTS_SQL, [accountId]);
    const carry = Math.max(0, pointsFromRow(bal.rows[0]).balance);
    try {
      await client.query(
        `UPDATE accounts SET login_id = $2, password_hash = $3, nickname = $4, is_guest = false, guest_color = NULL,
                signed_up_at = now(), updated_at = now(), last_seen_at = now()
          WHERE id = $1 AND is_guest`,
        [accountId, loginId, passwordHash, nickname],
      );
    } catch (err) {
      const e = err as { code?: string; constraint?: string };
      await client.query('ROLLBACK');
      if (e.code === '23505') return { ok: false, conflict: e.constraint?.includes('nickname') ? 'nickname' : 'login_id' };
      throw err;
    }
    // 가입 선물 · 손님 때 모은 포인트 한 줄(금액 0 — 잔액은 원래 판 기록에서 이미 센다 · 두 번 더하지 않는다)
    const autoBot = process.env.NODE_ENV !== 'production' && isTestBotLogin(loginId);
    const gift = autoBot ? 0 : SIGNUP_GIFT_POINTS;
    if (gift > 0) await client.query(`INSERT INTO point_grants (account_id, amount, reason, note) VALUES ($1, $2, 'signup', '가입 선물')`, [accountId, gift]);
    if (carry > 0) await client.query(`INSERT INTO point_grants (account_id, amount, reason, note) VALUES ($1, 0, 'guest', $2)`, [accountId, `손님 때 모은 포인트 ${carry}P`]);
    if (autoBot) await client.query(`UPDATE accounts SET stat_exclude = 'bot', stat_exclude_note = '검사 서버 가입(아이디 모양)', stat_exclude_at = now() WHERE id = $1 AND stat_exclude IS NULL`, [accountId]);
    // 띠 — 손님 때 기록으로 한꺼번에(띠가 오를 때 주는 길과 같은 식 · 건너뛴 칸의 포인트도 다 — 차액 한 줄)
    //   혼자 하기를 한 번도 안 했으면 띠도 없다(회원도 첫 판을 끝내야 띠가 생긴다)
    const counts = await client.query<{ games: string; solos: string }>(
      `SELECT (SELECT count(*) FROM game_players WHERE account_id = $1)::text AS games, (SELECT count(*) FROM solo_runs WHERE account_id = $1 AND ended_at IS NOT NULL)::text AS solos`,
      [accountId],
    );
    const played = Number(counts.rows[0]?.solos ?? 0) > 0;
    const belt = config.belt && played ? await grantBeltNow(client, accountId, Number(acc.rows[0].solo_best ?? 0), acc.rows[0].belt_step ?? null) : { before: null, after: null, points: 0 };
    await client.query('COMMIT');
    return {
      ok: true,
      carry,
      gift,
      beltBefore: belt.before,
      beltAfter: belt.after,
      beltBareStep: acc.rows[0].belt_bare_step ?? null,
      beltPoints: belt.points,
      games: Number(counts.rows[0]?.games ?? 0),
      soloRuns: Number(counts.rows[0]?.solos ?? 0),
    };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

/**
 * 띠 칸을 최고 기록에 맞추고 오른 만큼 띠 포인트(받은 것 = point_grants 'belt' 합 · solo/db finishSoloRun 과 같은 식).
 *   혼자 하기 판 끝(회원)과 가입 순간(손님 때 기록)이 같이 쓴다. 띠는 내려가지 않는다.
 */
export async function grantBeltNow(
  client: PoolClient,
  accountId: string,
  best: number,
  beltBefore: number | null,
  ref: { type: 'solo_run'; id: string } | null = null,
): Promise<{ before: number | null; after: number | null; points: number }> {
  const after = nextBeltStep(beltBefore, best);
  let points = 0;
  if (beltBefore === null || after > beltBefore) {
    const g = await client.query<{ s: string }>(`SELECT coalesce(sum(amount), 0)::text AS s FROM point_grants WHERE account_id = $1 AND reason = 'belt'`, [accountId]);
    points = beltPointsDue(after, Number(g.rows[0]?.s ?? 0));
    if (points > 0) {
      await client.query(
        `INSERT INTO point_grants (account_id, amount, reason, ref_type, ref_id, note, seen_at) VALUES ($1, $2, 'belt', $3, $4, $5, $6)`,
        [accountId, points, ref?.type ?? null, ref?.id ?? null, `띠 칸 ${beltBefore ?? '-'} → ${after}${ref ? '' : ' (가입 — 손님 때 기록)'}`, ref ? new Date() : null],
      );
    }
  }
  await client.query(
    `UPDATE accounts SET belt_step = $2, belt_at = CASE WHEN $2::smallint IS DISTINCT FROM belt_step THEN now() ELSE belt_at END WHERE id = $1`,
    [accountId, after],
  );
  return { before: beltBefore, after, points };
}

// ─────────────────────────────────────────────────────────────────────────────
// 30일 안 온 손님 지우기
// ─────────────────────────────────────────────────────────────────────────────
export const GUEST_IDLE_DAYS = 30;

/**
 * 표마다 할 일(보고의 "지우기 표"와 같은 차례).
 *   · 지움(본인 것만): 접속 · 포인트 내역(받음 · 씀) · 혼자 하기 기록 · 이모티콘 · 사진 · 업적 · 본 문제 · 알림 · 친구 · 개인 차단 · 미니게임 아이템 본 것 · 채팅 기록(R178 — 하루 통계는 이미 셈)
 *   · 남김(문항 · 판 통계 — 빈 줄이 가리킴): answer_events · game_players · game_questions(맞힌 사람) · minigame_players · minigame_results ·
 *     minigame_rewards · near_misses · question_feedback · play_events · rooms(방장) · liar/draw 판 · 신고 **당한** 기록
 *   · 이름 없앰: 내가 쓴 신고 · 제보(app_reports.account_id → NULL = 익명 · 운영자가 볼 글은 남김) · 로그인 기록(auth_events → NULL)
 *   · 계정 줄: 통계가 가리키지 않으면 지움 · 가리키면 빈 줄(이름 '지운손님' · 설정 · 색 비움 · guest_swept_at) — 로그인할 길 없음
 */
const OWN_TABLES = [
  'sessions',
  'point_grants',
  'point_spends',
  'solo_runs',
  'account_emojis',
  'account_avatars',
  'achievements',
  'question_experiences',
  'notifications',
  'minigame_item_experiences',
  'chat_logs',
] as const;

/** 통계가 가리키는 줄이 있나(있으면 빈 줄로 남긴다) */
const REFERENCED_SQL = `
  EXISTS (SELECT 1 FROM answer_events x WHERE x.account_id = a.id)
  OR EXISTS (SELECT 1 FROM game_players x WHERE x.account_id = a.id)
  OR EXISTS (SELECT 1 FROM game_questions x WHERE x.winner_account_id = a.id)
  OR EXISTS (SELECT 1 FROM minigame_players x WHERE x.account_id = a.id)
  OR EXISTS (SELECT 1 FROM minigame_results x WHERE x.account_id = a.id)
  OR EXISTS (SELECT 1 FROM minigame_rewards x WHERE x.account_id = a.id)
  OR EXISTS (SELECT 1 FROM near_misses x WHERE x.account_id = a.id)
  OR EXISTS (SELECT 1 FROM question_feedback x WHERE x.account_id = a.id)
  OR EXISTS (SELECT 1 FROM play_events x WHERE x.account_id = a.id)
  OR EXISTS (SELECT 1 FROM rooms x WHERE x.host_account_id = a.id OR x.created_by = a.id)
  OR EXISTS (SELECT 1 FROM app_reports x WHERE x.target_account_id = a.id)
  OR EXISTS (SELECT 1 FROM liar_rounds x WHERE x.liar_account_id = a.id)
  OR EXISTS (SELECT 1 FROM draw_rounds x WHERE x.drawer_account_id = a.id)`;

export interface SweepResult {
  /** 지운 손님 수(빈 줄로 남김 + 줄째 지움) */
  swept: number;
  /** 그중 줄째 지운 수 */
  removed: number;
}

/**
 * 한 번 지우기. busy(accountId) = 지금 방 · 소켓 · 혼자 하기 중인 계정(건너뜀).
 *   ★★ 회원을 지우면 끝이다 → 고르는 질의와 지우는 질의 **둘 다** is_guest 조건(두 겹) + 지우는 질의는 고른 id 만.
 */
export async function sweepGuests(busy: (accountId: string) => boolean = () => false, idleDays = GUEST_IDLE_DAYS, limit = 500): Promise<SweepResult> {
  const pick = await query<{ id: string }>(
    `SELECT id::text FROM accounts
      WHERE is_guest AND guest_swept_at IS NULL AND login_id IS NULL AND password_hash IS NULL
        AND last_seen_at < now() - make_interval(days => $1)
      ORDER BY last_seen_at LIMIT $2`,
    [idleDays, limit],
  );
  const ids = pick.rows.map((r) => r.id).filter((id) => !busy(id));
  if (ids.length === 0) return { swept: 0, removed: 0 };
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    // 다시 한 번 손님만(두 번째 겹) — 그 사이 가입했으면 빠진다
    const lock = await client.query<{ id: string }>(
      `SELECT id::text FROM accounts WHERE id = ANY($1::bigint[]) AND is_guest AND guest_swept_at IS NULL AND login_id IS NULL
          AND last_seen_at < now() - make_interval(days => $2) FOR UPDATE`,
      [ids, idleDays],
    );
    const sure = lock.rows.map((r) => r.id);
    if (sure.length === 0) {
      await client.query('ROLLBACK');
      return { swept: 0, removed: 0 };
    }
    for (const t of OWN_TABLES) await client.query(`DELETE FROM ${t} WHERE account_id = ANY($1::bigint[])`, [sure]);
    await client.query(`DELETE FROM friendships WHERE requester_id = ANY($1::bigint[]) OR addressee_id = ANY($1::bigint[])`, [sure]);
    await client.query(`DELETE FROM notifications WHERE from_account_id = ANY($1::bigint[])`, [sure]);
    await client.query(`DELETE FROM account_blocks WHERE account_id = ANY($1::bigint[]) OR blocked_id = ANY($1::bigint[])`, [sure]);
    await client.query(`UPDATE app_reports SET account_id = NULL WHERE account_id = ANY($1::bigint[])`, [sure]);
    await client.query(`UPDATE auth_events SET account_id = NULL WHERE account_id = ANY($1::bigint[])`, [sure]);
    const gone = await client.query<{ id: string }>(
      `DELETE FROM accounts a WHERE a.id = ANY($1::bigint[]) AND a.is_guest AND a.login_id IS NULL AND NOT (${REFERENCED_SQL}) RETURNING id::text`,
      [sure],
    );
    const removed = new Set(gone.rows.map((r) => r.id));
    const keep = sure.filter((id) => !removed.has(id));
    if (keep.length > 0) {
      await client.query(
        `UPDATE accounts SET nickname = '지운손님', prefs = NULL, guest_color = NULL, guest_swept_at = now(), solo_best = 0, belt_step = NULL, belt_bare_step = NULL, belt_at = NULL
          WHERE id = ANY($1::bigint[]) AND is_guest AND login_id IS NULL`,
        [keep],
      );
    }
    await client.query(`INSERT INTO guest_sweeps (swept, removed) VALUES ($1, $2)`, [sure.length, removed.size]);
    await client.query('COMMIT');
    return { swept: sure.length, removed: removed.size };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

let sweepTimer: NodeJS.Timeout | null = null;
/** 서버가 켜질 때 한 번 — 켠 뒤 10분에 첫 번 · 그 뒤 하루 한 번(검사 서버는 GUEST_SWEEP=0 으로 끌 수 있다) */
export function startGuestSweep(busy: (accountId: string) => boolean): void {
  if (sweepTimer || process.env.GUEST_SWEEP === '0') return;
  const run = (): void => {
    void (async () => {
      // 한 번에 500 · 밀린 것이 있으면 이어서(최대 40 묶음 = 2만 · 남으면 다음 날)
      let swept = 0;
      let removed = 0;
      for (let i = 0; i < 40; i += 1) {
        const r = await sweepGuests(busy);
        swept += r.swept;
        removed += r.removed;
        if (r.swept < 500) break;
      }
      if (swept > 0) console.log(`[guest] sweep ${swept} (줄째 ${removed})`);
    })().catch((err) => logErr('[guest] ★ 지우기 실패:', err));
  };
  const first = setTimeout(() => {
    run();
    sweepTimer = setInterval(run, 24 * 60 * 60_000);
    sweepTimer.unref();
  }, 10 * 60_000);
  first.unref();
  sweepTimer = first;
}

/** ★ HTTP 막기 한 곳 — 손님이면 403 { code:'GUEST', what, message } 를 보내고 true */
export function refuseGuestHttp(res: import('express').Response, session: { isGuest: boolean } | null, what: import('@quiz/shared').GuestGate): boolean {
  if (!session?.isGuest) return false;
  res.status(403).json({ ok: false, code: 'GUEST', what, message: GUEST_GATE[what] });
  return true;
}
