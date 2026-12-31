// =============================================================================
// ★★★ R147 2부 2-2 · 2-3 — 대시보드 · 계정(자세히) · 제보 · 문항 현황 · 플레이 통계
//   읽기는 한 번에 모아 묻기(줄마다 따로 묻지 않음) · 바꾸는 일은 act(운영 기록) + 6시간 안 백업
//   통계는 '예외' · 'bot' 딱지 계정을 늘 뺀다(statIncludedSql) · 문항은 보기만(고치는 길 없음)
// =============================================================================
import type express from 'express';
import type { Request } from 'express';
import { hash, Algorithm } from '@node-rs/argon2';
import {
  ADMIN_NOTE_MAX,
  adoptReports,
  adoptSummary,
  GRANT_REASON_LABEL,
  type GrantReason,
  grantProblem,
  handleReports,
  hintCardsSql,
  hintVersionsSql,
  isHintStatSource,
  isBotRow,
  isSuspended,
  makeTempPassword,
  parseLoginList,
  readReports,
  requiredNoteProblem,
  undoReports,
  undoShortText,
} from '@quiz/shared';
import { type Act, type Deps, UserError } from '../app.js';
import { ensureRecentBackup } from './ops.js';

/** 한 번에 모아 묻는 잔액 · 판 수 · 마지막 활동(줄마다 따로 묻지 않는다 — 2-2 느리기) */
export const ACCOUNT_AGG = `
  WITH ae AS (SELECT account_id, count(*) FILTER (WHERE accepted) AS c, count(*) FILTER (WHERE accepted AND video_id IS NOT NULL) AS v FROM answer_events GROUP BY 1),
       mr AS (SELECT account_id, sum(amount) AS s FROM minigame_rewards GROUP BY 1),
       gr AS (SELECT account_id, sum(amount) AS s FROM point_grants GROUP BY 1),
       sp AS (SELECT account_id, sum(amount) AS s FROM point_spends GROUP BY 1),
       gp AS (SELECT gp.account_id, count(*) AS n, max(g.started_at) AS last FROM game_players gp JOIN games g ON g.id = gp.game_id GROUP BY 1),
       sr AS (SELECT account_id, count(*) AS n, max(started_at) AS last FROM solo_runs GROUP BY 1),
       la AS (SELECT account_id, max(at) AS last FROM auth_events WHERE kind = 'login' AND account_id IS NOT NULL GROUP BY 1),
       x AS (
         SELECT a.id, a.login_id, a.nickname, a.created_at, a.stat_exclude, a.is_friend, a.solo_best, a.belt_step, (a.belt_step IS NOT NULL AND a.belt_bare_step >= a.belt_step) IS TRUE AS belt_bare,
                a.suspended_until, a.suspended_forever, a.is_guest, a.guest_swept_at, a.last_seen_at,
                (coalesce(ae.c,0) + coalesce(ae.v,0) + coalesce(mr.s,0) + coalesce(gr.s,0) - coalesce(sp.s,0))::int AS balance,
                coalesce(gp.n,0)::int AS games, coalesce(sr.n,0)::int AS solos,
                greatest(gp.last, sr.last, la.last, CASE WHEN a.is_guest THEN a.last_seen_at END) AS last_active
           FROM accounts a
           LEFT JOIN ae ON ae.account_id = a.id LEFT JOIN mr ON mr.account_id = a.id LEFT JOIN gr ON gr.account_id = a.id
           LEFT JOIN sp ON sp.account_id = a.id LEFT JOIN gp ON gp.account_id = a.id LEFT JOIN sr ON sr.account_id = a.id
           LEFT JOIN la ON la.account_id = a.id)`;

const SORTS: Record<string, string> = {
  joined: 'created_at DESC, id DESC',
  active: 'last_active DESC NULLS LAST, id DESC',
  balance: 'balance DESC, id DESC',
  games: '(games + solos) DESC, id DESC',
};
const PAGE = 50;
const num = (v: unknown, d: number, lo: number, hi: number): number => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, Math.trunc(n))) : d;
};
const str = (v: unknown, max = 100): string => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export function dataRoutes(app: express.Express, d: Deps, act: Act): void {
  const { db, game } = d;

  // ── 대시보드
  app.get('/api/dashboard', async (_req, res) => {
    const live = await game.live();
    const period = async (from: string, to: string) =>
      (
        await db.query<{ visits: number; signups: number; together: number; solo: number; kinds: Record<string, number> | null; guests: number; converted: number; swept: number }>(
          `SELECT
             (SELECT count(DISTINCT e.account_id) FROM auth_events e JOIN accounts a ON a.id = e.account_id WHERE e.kind = 'login' AND e.at >= ${from} AND e.at < ${to} AND a.stat_exclude IS NULL AND NOT a.is_guest)::int AS visits,
             (SELECT count(*) FROM accounts a WHERE a.signed_up_at >= ${from} AND a.signed_up_at < ${to} AND a.stat_exclude IS NULL AND NOT a.is_guest)::int AS signups,
             (SELECT count(*) FROM auth_events e WHERE e.kind = 'guest' AND e.at >= ${from} AND e.at < ${to})::int AS guests,
             (SELECT count(*) FROM auth_events e WHERE e.kind = 'guest_signup' AND e.at >= ${from} AND e.at < ${to})::int AS converted,
             (SELECT coalesce(sum(swept), 0) FROM guest_sweeps w WHERE w.at >= ${from} AND w.at < ${to})::int AS swept,
             (SELECT count(*) FROM games g WHERE g.ended_at >= ${from} AND g.ended_at < ${to} AND EXISTS (SELECT 1 FROM game_players gp JOIN accounts a ON a.id = gp.account_id WHERE gp.game_id = g.id AND a.stat_exclude IS NULL))::int AS together,
             (SELECT count(*) FROM solo_runs s JOIN accounts a ON a.id = s.account_id WHERE s.ended_at >= ${from} AND s.ended_at < ${to} AND a.stat_exclude IS NULL)::int AS solo,
             (SELECT jsonb_object_agg(mode, n) FROM (SELECT g.mode, count(*)::int AS n FROM games g WHERE g.ended_at >= ${from} AND g.ended_at < ${to} AND EXISTS (SELECT 1 FROM game_players gp JOIN accounts a ON a.id = gp.account_id WHERE gp.game_id = g.id AND a.stat_exclude IS NULL) GROUP BY 1) k) AS kinds`,
        )
      ).rows[0];
    const today = "date_trunc('day', now() AT TIME ZONE 'Asia/Seoul') AT TIME ZONE 'Asia/Seoul'";
    const [t, y, w] = await Promise.all([
      period(today, 'now()'),
      period(`${today} - interval '1 day'`, today),
      period(`${today} - interval '6 days'`, 'now()'),
    ]);
    const reports = (await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM app_reports WHERE handled_at IS NULL`)).rows[0]?.n ?? 0;
    const roomKinds: Record<string, number> = {};
    for (const r of live?.rooms ?? []) roomKinds[r.kind] = (roomKinds[r.kind] ?? 0) + 1;
    res.json({ live: live ? { online: live.online, rooms: live.rooms.length, roomKinds, soloActive: live.soloActive } : null, today: t, yesterday: y, week: w, reports });
  });

  // ── 계정 목록
  app.get('/api/accounts', async (req, res) => {
    const q = str(req.query.q);
    const sort = SORTS[str(req.query.sort)] ? str(req.query.sort) : 'joined';
    const tag = str(req.query.tag);
    const bots = req.query.bots === '1';
    const online = req.query.online === '1';
    const days = num(req.query.days, 0, 0, 3650);
    const page = num(req.query.page, 1, 1, 100000);
    const live = await game.live();
    const onlineIds = live?.onlineIds ?? [];
    const where: string[] = [];
    const params: unknown[] = [];
    const p = (v: unknown) => {
      params.push(v);
      return `$${params.length}`;
    };
    if (!bots && tag !== 'bot') where.push(`stat_exclude IS DISTINCT FROM 'bot'`);
    // ★★★ R162 — 손님은 기본에서 뺀다(거르기 "손님"에서만 · 지운 손님 빈 줄은 어디에도 안 보임)
    if (tag === 'guest') where.push('is_guest AND guest_swept_at IS NULL');
    else where.push('NOT is_guest');
    if (q) where.push(`(login_id ILIKE ${p(`%${q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`)} OR nickname ILIKE $${params.length})`);
    if (tag === 'friend') where.push('is_friend');
    else if (tag === 'exception') where.push(`stat_exclude = 'exception'`);
    else if (tag === 'bot') where.push(`stat_exclude = 'bot'`);
    else if (tag === 'suspended') where.push(`(suspended_forever OR suspended_until > now())`);
    else if (tag === 'none') where.push(`stat_exclude IS NULL AND NOT is_friend AND NOT (suspended_forever OR coalesce(suspended_until > now(), false))`);
    if (online) where.push(`id::text = ANY(${p(onlineIds)}::text[])`);
    if (days) where.push(`last_active >= now() - (${p(String(days))} || ' days')::interval`);
    const W = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const t0 = Date.now();
    const rows = (
      await db.query(
        `${ACCOUNT_AGG} SELECT id::text, login_id, nickname, created_at, stat_exclude, is_friend, solo_best, belt_step, belt_bare, suspended_until, suspended_forever, balance, games, solos, last_active, is_guest, last_seen_at, count(*) OVER ()::int AS total
           FROM x ${W} ORDER BY ${SORTS[sort]} LIMIT ${PAGE} OFFSET ${(page - 1) * PAGE}`,
        params,
      )
    ).rows as Record<string, unknown>[];
    const ms = Date.now() - t0;
    const on = new Set(onlineIds);
    res.json({
      ms,
      page,
      pageSize: PAGE,
      total: (rows[0]?.total as number) ?? 0,
      rows: rows.map(({ total: _t, ...r }) => ({ ...r, online: on.has(String(r.id)), suspended: isSuspended(r as { suspended_until: Date | null; suspended_forever: boolean }) })),
    });
  });

  const findAccount = async (id: string) => {
    if (!/^\d{1,19}$/.test(id)) throw new UserError('없는 계정이에요', 404);
    const a = (await db.query(`${ACCOUNT_AGG} SELECT x.*, x.id::text AS id, a.stat_exclude_note, a.suspended_note, a.suspended_at, a.must_change_password FROM x JOIN accounts a ON a.id = x.id WHERE x.id = $1`, [id])).rows[0] as Record<string, unknown> | undefined;
    if (!a) throw new UserError('없는 계정이에요', 404);
    return a;
  };

  // ── 계정 한 사람
  app.get('/api/accounts/:id', async (req, res) => {
    const id = String(req.params.id);
    const a = await findAccount(id);
    const [earned, grants, spends, games, solo, soloBest, logins, reportsBy, reportsAbout, auditRows] = await Promise.all([
      db.query(
        `SELECT (SELECT count(*) FROM answer_events WHERE account_id = $1 AND accepted)::int AS correct,
                (SELECT count(*) FROM answer_events WHERE account_id = $1 AND accepted AND video_id IS NOT NULL)::int AS video,
                (SELECT coalesce(sum(amount),0) FROM minigame_rewards WHERE account_id = $1)::int AS minigame,
                (SELECT coalesce(sum(amount),0) FROM point_grants WHERE account_id = $1 AND reason = 'solo')::int AS solo,
                (SELECT coalesce(sum(amount),0) FROM point_grants WHERE account_id = $1 AND reason <> 'solo')::int AS grants,
                (SELECT coalesce(sum(amount),0) FROM point_spends WHERE account_id = $1)::int AS spent`,
        [id],
      ),
      db.query(`SELECT id::text, created_at, amount, reason, note FROM point_grants WHERE account_id = $1 AND reason <> 'solo' ORDER BY created_at DESC LIMIT 50`, [id]),
      db.query(`SELECT id::text, created_at, amount, reason FROM point_spends WHERE account_id = $1 ORDER BY created_at DESC LIMIT 50`, [id]),
      db.query(
        `SELECT g.id::text, g.started_at, g.ended_at, g.mode, g.end_reason, gp.final_rank, gp.final_score, (SELECT count(*) FROM game_players x WHERE x.game_id = g.id)::int AS players
           FROM game_players gp JOIN games g ON g.id = gp.game_id WHERE gp.account_id = $1 ORDER BY g.started_at DESC LIMIT 20`,
        [id],
      ),
      db.query(`SELECT id::text, started_at, ended_at, correct, asked, end_reason FROM solo_runs WHERE account_id = $1 ORDER BY started_at DESC LIMIT 10`, [id]),
      db.query(`SELECT max(correct)::int AS best, count(*)::int AS n FROM solo_runs WHERE account_id = $1`, [id]),
      db.query(`SELECT at, kind, ip, user_agent FROM auth_events WHERE account_id = $1 ORDER BY at DESC LIMIT 30`, [id]),
      db.query(`SELECT id::text, created_at, kind, left(text, 200) AS text, handled_at FROM app_reports WHERE account_id = $1 ORDER BY created_at DESC LIMIT 30`, [id]),
      db.query(`SELECT id::text, created_at, kind, left(text, 200) AS text, handled_at FROM app_reports WHERE target_account_id = $1 ORDER BY created_at DESC LIMIT 30`, [id]),
      db.query(`SELECT at, action, summary, ok FROM admin_audit WHERE target = $1 ORDER BY at DESC LIMIT 30`, [`계정 ${id}`]),
    ]);
    const live = await game.live();
    const room = live?.rooms.find((r) => r.people.some((x) => x.accountId === id)) ?? null;
    res.json({
      account: { ...a, suspended: isSuspended(a as { suspended_until: Date | null; suspended_forever: boolean }), online: (live?.onlineIds ?? []).includes(id) },
      points: earned.rows[0],
      grants: grants.rows,
      spends: spends.rows,
      games: games.rows,
      solo: { recent: solo.rows, best: soloBest.rows[0]?.best ?? 0, runs: soloBest.rows[0]?.n ?? 0 },
      logins: logins.rows,
      reportsBy: reportsBy.rows,
      reportsAbout: reportsAbout.rows,
      room: room ? { code: room.code, kind: room.kind, state: room.state } : null,
      audit: auditRows.rows,
    });
  });

  const tgt = (id: string) => `계정 ${id}`;
  const label = (a: Record<string, unknown>) => `${a.nickname}(${a.login_id})`;

  // ── 포인트 주기(미리 보기 = 쓰기 0 · 확인 창 표) — 아이디 여러 개
  const grantPlan = async (body: Record<string, unknown>) => {
    const logins = parseLoginList(String(body.logins ?? ''));
    const points = Number(body.points);
    const reason = String(body.reason ?? '') as GrantReason;
    const note = body.note == null || body.note === '' ? null : String(body.note);
    const prob = grantProblem(points, reason, note);
    if (prob) throw new UserError(prob);
    if (!logins.length) throw new UserError('아이디를 넣어 주세요');
    if (logins.length > 200) throw new UserError('한 번에 200명까지');
    const rows = (await db.query(`${ACCOUNT_AGG} SELECT x.id::text, x.login_id, x.nickname, x.stat_exclude, x.balance FROM x WHERE x.login_id = ANY($1)`, [logins])).rows as Record<string, unknown>[];
    const by = new Map(rows.map((r) => [String(r.login_id), r]));
    const plan = logins.map((l) => {
      const r = by.get(l);
      if (!r) return { login: l, ok: false, why: '없는 아이디' };
      if (isBotRow(r as { stat_exclude: string | null })) return { login: l, ok: false, why: '봇 딱지 계정(지급 안 함)', nickname: r.nickname };
      return { login: l, ok: true, id: r.id, nickname: r.nickname, before: r.balance, after: Number(r.balance) + points };
    });
    return { plan, points, reason, note };
  };
  app.post('/api/accounts/grant/preview', async (req, res) => {
    res.json(await grantPlan(req.body ?? {}));
  });
  app.post('/api/accounts/grant', async (req, res) => {
    const { plan, points, reason, note } = await grantPlan(req.body ?? {});
    await ensureRecentBackup(d, req);
    const done: string[] = [];
    for (const x of plan) {
      if (!x.ok) {
        await act(req, '포인트 주기', x.login, async () => {
          throw new UserError(`${x.login} — ${x.why}`);
        }).catch(() => {});
        continue;
      }
      await act(req, '포인트 주기', tgt(String(x.id)), async () => {
        await db.query(`INSERT INTO point_grants (account_id, amount, reason, note) VALUES ($1, $2, $3, $4)`, [x.id, points, reason, note]);
        done.push(String(x.login));
        return { summary: `${x.nickname}(${x.login}) +${points}P · ${GRANT_REASON_LABEL[reason]} · ${x.before} → ${x.after}${note ? ` · 메모 ${note}` : ''}` };
      });
    }
    const fails = plan.filter((x) => !x.ok);
    res.json({ ok: fails.length === 0, message: `${done.length}명에게 +${points}P${fails.length ? ` · 실패 ${fails.length}(${fails.map((f) => f.login).join(', ')})` : ''}`, plan });
  });

  // ── 비밀번호 초기화(임시 비밀번호는 이 응답에서 한 번만 · 운영 기록에 남기지 않음)
  app.post('/api/accounts/:id/reset-password', async (req, res) => {
    const id = String(req.params.id);
    const a = await findAccount(id);
    // ★★★ R162 — 손님(아이디 없음)은 비밀번호가 없다 — 초기화하면 로그인도 못 하고 30일 지우기에서도 빠지는 줄이 된다
    if ((await db.query<{ g: boolean }>(`SELECT is_guest AS g FROM accounts WHERE id = $1`, [id])).rows[0]?.g) throw new UserError('손님 계정은 비밀번호가 없어요');
    await ensureRecentBackup(d, req);
    const temp = makeTempPassword(6);
    await act(req, '비밀번호 초기화', tgt(id), async () => {
      const h = await hash(temp, { algorithm: Algorithm.Argon2id });
      await db.query(`UPDATE accounts SET password_hash = $2, must_change_password = true, updated_at = now() WHERE id = $1`, [id, h]);
      const s = await db.query(`DELETE FROM sessions WHERE account_id = $1`, [id]);
      const k = await game.kick(id);
      return { summary: `${label(a)} 임시 비밀번호 발급 · 다음 로그인 때 바꾸게 · 세션 ${s.rowCount ?? 0}개 · 접속 ${k.sockets}개 끊음` };
    });
    res.json({ ok: true, temp, message: `${label(a)} 임시 비밀번호를 만들었어요` });
  });

  // ── 지인 켜기/끄기
  app.post('/api/accounts/:id/friend', async (req, res) => {
    const id = String(req.params.id);
    const a = await findAccount(id);
    const on = req.body?.on === true;
    await ensureRecentBackup(d, req);
    const r = await act(req, on ? '지인 켜기' : '지인 끄기', tgt(id), async () => {
      await db.query(`UPDATE accounts SET is_friend = $2 WHERE id = $1`, [id, on]);
      return { summary: `${label(a)} 지인 ${a.is_friend ? '켜짐' : '꺼짐'} → ${on ? '켜짐' : '꺼짐'}` };
    });
    res.json(r);
  });

  // ── 예외 · 봇 딱지(메모 필수) / 떼기
  app.post('/api/accounts/:id/tag', async (req, res) => {
    const id = String(req.params.id);
    const a = await findAccount(id);
    const kind = req.body?.kind === null ? null : String(req.body?.kind ?? '');
    if (kind !== null && kind !== 'exception' && kind !== 'bot') throw new UserError('딱지는 예외 · 봇 중 하나');
    const note = kind === null ? null : String(req.body?.note ?? '');
    if (kind !== null) {
      const prob = requiredNoteProblem(note);
      if (prob) throw new UserError(prob);
    }
    await ensureRecentBackup(d, req);
    const r = await act(req, kind ? '딱지 붙이기' : '딱지 떼기', tgt(id), async () => {
      if (kind) await db.query(`UPDATE accounts SET stat_exclude = $2, stat_exclude_note = $3, stat_exclude_at = now() WHERE id = $1`, [id, kind, note]);
      else await db.query(`UPDATE accounts SET stat_exclude = NULL, stat_exclude_note = NULL, stat_exclude_at = NULL WHERE id = $1`, [id]);
      return { summary: `${label(a)} 딱지 ${a.stat_exclude ?? '없음'} → ${kind ?? '없음'}${note ? ` · 메모 ${note}` : ''}` };
    });
    res.json(r);
  });

  // ── 정지 / 풀기(2-4) — 정지하는 순간 세션 지움 · 소켓 끊음(방은 나간 것으로 — 게임 서버 길 그대로)
  app.post('/api/accounts/:id/suspend', async (req, res) => {
    const id = String(req.params.id);
    const a = await findAccount(id);
    const days = req.body?.days === 'forever' ? 'forever' : num(req.body?.days, 0, 0, 3650);
    const until = req.body?.until ? new Date(String(req.body.until)) : null;
    const note = String(req.body?.note ?? '');
    const prob = requiredNoteProblem(note);
    if (prob) throw new UserError(prob);
    if (days !== 'forever' && !days && !(until && until.getTime() > Date.now())) throw new UserError('기간을 골라 주세요');
    await ensureRecentBackup(d, req);
    const r = await act(req, '계정 정지', tgt(id), async () => {
      if (days === 'forever') await db.query(`UPDATE accounts SET suspended_forever = true, suspended_until = NULL, suspended_note = $2, suspended_at = now() WHERE id = $1`, [id, note]);
      else if (days) await db.query(`UPDATE accounts SET suspended_forever = false, suspended_until = now() + ($2 || ' days')::interval, suspended_note = $3, suspended_at = now() WHERE id = $1`, [id, String(days), note]);
      else await db.query(`UPDATE accounts SET suspended_forever = false, suspended_until = $2, suspended_note = $3, suspended_at = now() WHERE id = $1`, [id, until, note]);
      const s = await db.query(`DELETE FROM sessions WHERE account_id = $1`, [id]);
      const k = await game.kick(id);
      return { summary: `${label(a)} 정지 ${days === 'forever' ? '끝없이' : days ? `${days}일` : `~${until?.toISOString()}`} · 까닭 ${note} · 세션 ${s.rowCount ?? 0} · 접속 ${k.sockets} 끊음` };
    });
    res.json(r);
  });
  app.post('/api/accounts/:id/unsuspend', async (req, res) => {
    const id = String(req.params.id);
    const a = await findAccount(id);
    await ensureRecentBackup(d, req);
    const r = await act(req, '정지 풀기', tgt(id), async () => {
      await db.query(`UPDATE accounts SET suspended_forever = false, suspended_until = NULL, suspended_note = NULL, suspended_at = NULL WHERE id = $1`, [id]);
      return { summary: `${label(a)} 정지 풂` };
    });
    res.json(r);
  });
  // ── 접속 끊기(세션 지우고 소켓 끊음 — 다시 로그인하면 됨)
  app.post('/api/accounts/:id/kick', async (req, res) => {
    const id = String(req.params.id);
    const a = await findAccount(id);
    const r = await act(req, '접속 끊기', tgt(id), async () => {
      const s = await db.query(`DELETE FROM sessions WHERE account_id = $1`, [id]);
      const k = await game.kick(id);
      return { summary: `${label(a)} 세션 ${s.rowCount ?? 0} · 접속 ${k.sockets} 끊음` };
    });
    res.json(r);
  });

  // ── 제보
  app.get('/api/reports', async (req, res) => {
    const all = req.query.all === '1';
    const kind = str(req.query.kind);
    const q = str(req.query.q);
    const where: string[] = [];
    const params: unknown[] = [];
    if (!all) where.push('r.handled_at IS NULL');
    if (kind === 'question') where.push(`r.kind = 'question'`);
    else if (kind === 'person') where.push('r.target_account_id IS NOT NULL');
    else if (kind === 'draw') where.push(`r.kind = 'draw_judge'`);
    else if (kind === 'general') where.push(`r.kind NOT IN ('question', 'draw_judge') AND r.target_account_id IS NULL`);
    if (q) {
      params.push(`%${q}%`);
      where.push(`(r.text ILIKE $${params.length} OR EXISTS (SELECT 1 FROM jsonb_array_elements(r.submitted_answers) x WHERE x ->> 't' ILIKE $${params.length}))`);
    }
    const rows = (
      await db.query(
        `SELECT r.id::text, r.created_at, r.kind, r.text, r.reasons, r.screen, r.handled_at, r.adopted_at, r.note, r.game_id::text, r.room_id,
                r.account_id::text, a.login_id, a.nickname, a.stat_exclude,
                r.target_account_id::text, t.login_id AS target_login, t.nickname AS target_nickname, r.chat_excerpt, r.submitted_answers,
                r.question_id::text, q.question_text, q.display_answer, q.difficulty_score AS grade, c.name_ko AS category,
                -- ★ R181 — 그림왕 판정: 그림 · 제시어 · AI 답 · 읽은 글자
                CASE WHEN dp.id IS NOT NULL THEN jsonb_build_object('word', dp.word, 'stage', dp.stage, 'why', dp.why, 'guesses', dp.guesses, 'letters', dp.letters, 'ops', dp.ops -> 'ops', 'grid', dp.ops -> 'grid') END AS drawing
           FROM app_reports r
           LEFT JOIN accounts a ON a.id = r.account_id LEFT JOIN accounts t ON t.id = r.target_account_id
           LEFT JOIN questions q ON q.id = r.question_id LEFT JOIN categories c ON c.id = q.category_id
           LEFT JOIN drawsolo_pics dp ON dp.id = r.drawsolo_pic_id
          ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY r.created_at DESC LIMIT 300`,
        params,
      )
    ).rows;
    const open = (await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM app_reports WHERE handled_at IS NULL`)).rows[0]?.n ?? 0;
    res.json({ rows, open });
  });
  app.post('/api/reports/handle', async (req, res) => {
    const ids = Array.isArray(req.body?.ids) ? (req.body.ids as unknown[]).map(String).filter((x) => /^\d{1,18}$/.test(x)) : [];
    const undo = req.body?.undo === true;
    const adopt = !undo && req.body?.adopt === true;
    const note = String(req.body?.note ?? '');
    if (!ids.length) throw new UserError('제보를 골라 주세요');
    if (!undo) {
      const prob = requiredNoteProblem(note);
      if (prob) throw new UserError(prob);
    }
    const { missing } = await readReports(db, ids);
    if (missing.length) throw new UserError(`없는 제보: ${missing.join(', ')}`);
    await ensureRecentBackup(d, req);
    const r = await act(req, undo ? '제보 처리 풀기' : adopt ? '제보 채택' : '제보 처리 표시', `제보 ${ids.join(',')}`.slice(0, 200), async () => {
      // ★★★ R177 — 스크립트 reports-handle 과 같은 길(shared/src/reportAdopt.ts) · 한 트랜잭션
      if (adopt) return { summary: `${adoptSummary(await db.tx((c) => adoptReports(c, ids, note)))} · 메모 ${note}` };
      if (undo) {
        const p = await db.tx((c) => undoReports(c, ids));
        if (p.short.length) throw new UserError(undoShortText(p));
        return { summary: `${ids.length}건 처리 풂${p.points ? ` · 채택 포인트 ${p.points}P 되돌림` : ''}${p.bundled.length ? ` · ${p.bundled.length}건은 묶음 지급이라 채택 그대로` : ''}` };
      }
      await handleReports(db, ids, note);
      return { summary: `${ids.length}건 처리 · 메모 ${note}` };
    });
    res.json(r);
  });

  // ── 문항 현황(보기만)
  app.get('/api/questions/summary', async (_req, res) => {
    const base = `q.status = 'approved' AND q.is_active`;
    const topic = `coalesce(c.game_topic, p.game_topic, pp.game_topic, '(없음)')`;
    const [grades, byTopic, worth, weekly, video, total] = await Promise.all([
      db.query(`SELECT difficulty_score AS grade, count(*)::int AS n FROM questions q WHERE ${base} GROUP BY 1 ORDER BY 1`),
      db.query(
        `SELECT ${topic} AS topic, q.difficulty_score AS grade, count(*)::int AS n FROM questions q
           LEFT JOIN categories c ON c.id = q.category_id LEFT JOIN categories p ON p.id = c.parent_id LEFT JOIN categories pp ON pp.id = p.parent_id
          WHERE ${base} GROUP BY 1, 2 ORDER BY 1, 2`,
      ),
      db.query(`SELECT worth, count(*)::int AS n FROM questions q WHERE ${base} GROUP BY 1 ORDER BY 1`),
      db.query(`SELECT date_trunc('week', coalesce(q.approved_at, q.created_at) AT TIME ZONE 'Asia/Seoul')::date AS week, count(*)::int AS n FROM questions q WHERE ${base} AND coalesce(q.approved_at, q.created_at) >= now() - interval '30 days' GROUP BY 1 ORDER BY 1`),
      db.query(`SELECT count(DISTINCT question_id)::int AS n FROM video_questions WHERE question_id IS NOT NULL`),
      db.query(`SELECT count(*)::int AS n FROM questions q WHERE ${base}`),
    ]);
    res.json({ grades: grades.rows, byTopic: byTopic.rows, worth: worth.rows, weekly: weekly.rows, video: video.rows[0]?.n ?? 0, total: total.rows[0]?.n ?? 0, target: { 3: 30, 2: 25, 4: 20, 1: 15, 5: 10 } });
  });
  app.get('/api/questions/search', async (req, res) => {
    const q = str(req.query.q, 200);
    if (!q) {
      res.json({ rows: [] });
      return;
    }
    const isId = /^\d{1,19}$/.test(q);
    const rows = (
      await db.query(
        `SELECT q.id::text, left(q.question_text, 120) AS text, q.display_answer, q.difficulty_score AS grade, q.status, q.is_active, c.name_ko AS category
           FROM questions q LEFT JOIN categories c ON c.id = q.category_id
          WHERE ${isId ? 'q.id = $1::bigint' : `(q.question_text ILIKE $1 OR q.display_answer ILIKE $1 OR EXISTS (SELECT 1 FROM question_answers a WHERE a.question_id = q.id AND a.answer_text ILIKE $1))`}
          ORDER BY q.id DESC LIMIT 100`,
        [isId ? q : `%${q}%`],
      )
    ).rows;
    res.json({ rows });
  });
  app.get('/api/questions/:id', async (req, res) => {
    const id = String(req.params.id);
    if (!/^\d{1,19}$/.test(id)) throw new UserError('없는 문항이에요', 404);
    const q = (
      await db.query(
        `SELECT q.id::text, q.question_text, q.display_answer, q.general_hint, q.hint_answer, q.explanation, q.difficulty_score AS grade, q.worth, q.status, q.is_active,
                q.approved_at, q.created_at, c.name_ko AS category, p.name_ko AS parent_category
           FROM questions q LEFT JOIN categories c ON c.id = q.category_id LEFT JOIN categories p ON p.id = c.parent_id WHERE q.id = $1`,
        [id],
      )
    ).rows[0];
    if (!q) throw new UserError('없는 문항이에요', 404);
    const [answers, stats, solo, reports, videos] = await Promise.all([
      db.query(`SELECT answer_text, is_primary FROM question_answers WHERE question_id = $1 ORDER BY is_primary DESC, id`, [id]),
      db.query(
        `SELECT count(*)::int AS shown, count(*) FILTER (WHERE gq.resolution = 'correct')::int AS correct,
                count(*) FILTER (WHERE gq.resolution IN ('skip_vote', 'host_skip'))::int AS skipped,
                (SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY ae.response_ms) FROM answer_events ae WHERE ae.question_id = $1 AND ae.accepted)::int AS median_ms
           FROM game_questions gq WHERE gq.question_id = $1 AND gq.resolution IS NOT NULL AND gq.resolution <> 'aborted'`,
        [id],
      ),
      db.query(`SELECT count(*)::int AS shown, count(*) FILTER (WHERE correct)::int AS correct, (percentile_cont(0.5) WITHIN GROUP (ORDER BY ms) FILTER (WHERE correct))::int AS median_ms FROM solo_answers WHERE question_id = $1`, [id]),
      db.query(`SELECT id::text, created_at, left(text, 200) AS text, handled_at FROM app_reports WHERE question_id = $1 ORDER BY created_at DESC LIMIT 30`, [id]),
      db.query(`SELECT video_id, position FROM video_questions WHERE question_id = $1`, [id]),
    ]);
    res.json({ question: q, answers: answers.rows, together: stats.rows[0], solo: solo.rows[0], reports: reports.rows, videos: videos.rows });
  });

  // ── 플레이 통계(기간 · 예외 / bot 늘 뺌)
  app.get('/api/stats', async (req, res) => {
    const days = req.query.days === 'custom' ? null : num(req.query.days, 30, 1, 366);
    const from = days === null ? new Date(String(req.query.from ?? '')) : new Date(Date.now() - days * 86400_000);
    const to = days === null ? new Date(String(req.query.to ?? '')) : new Date();
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || to <= from) throw new UserError('기간을 다시 골라 주세요');
    const P = [from, to];
    const t0 = Date.now();
    const inc = (al: string) => `${al}.stat_exclude IS NULL`;
    const realGame = `EXISTS (SELECT 1 FROM game_players gp JOIN accounts a ON a.id = gp.account_id WHERE gp.game_id = g.id AND ${inc('a')})`;
    const day = (col: string) => `(${col} AT TIME ZONE 'Asia/Seoul')::date`;
    const [daily, heat, sizes, endReasons, grades, solo, belts, points, n] = await Promise.all([
      db.query(
        `WITH d AS (SELECT generate_series(${day('$1::timestamptz')}, ${day('$2::timestamptz')}, interval '1 day')::date AS day)
         SELECT d.day,
           (SELECT count(DISTINCT e.account_id) FROM auth_events e JOIN accounts a ON a.id = e.account_id WHERE e.kind = 'login' AND ${day('e.at')} = d.day AND ${inc('a')} AND NOT a.is_guest)::int AS visits,
           (SELECT count(*) FROM accounts a WHERE a.signed_up_at IS NOT NULL AND ${day('a.signed_up_at')} = d.day AND ${inc('a')} AND NOT a.is_guest)::int AS signups,
           (SELECT jsonb_object_agg(mode, k) FROM (SELECT g.mode, count(*)::int AS k FROM games g WHERE g.ended_at IS NOT NULL AND ${day('g.ended_at')} = d.day AND ${realGame} GROUP BY 1) m) AS games,
           (SELECT count(*) FROM solo_runs s JOIN accounts a ON a.id = s.account_id WHERE s.ended_at IS NOT NULL AND ${day('s.ended_at')} = d.day AND ${inc('a')})::int AS solo
         FROM d ORDER BY d.day`,
        P,
      ),
      db.query(
        `SELECT extract(isodow FROM g.started_at AT TIME ZONE 'Asia/Seoul')::int AS dow, extract(hour FROM g.started_at AT TIME ZONE 'Asia/Seoul')::int AS hour, count(*)::int AS n
           FROM games g WHERE g.started_at >= $1 AND g.started_at < $2 AND ${realGame} GROUP BY 1, 2`,
        P,
      ),
      db.query(`SELECT k AS players, count(*)::int AS n FROM (SELECT g.id, count(gp.account_id)::int AS k FROM games g JOIN game_players gp ON gp.game_id = g.id WHERE g.started_at >= $1 AND g.started_at < $2 AND ${realGame} GROUP BY g.id) x GROUP BY 1 ORDER BY 1`, P),
      db.query(`SELECT coalesce(g.end_reason, '(진행 중)') AS reason, count(*)::int AS n FROM games g WHERE g.started_at >= $1 AND g.started_at < $2 AND ${realGame} GROUP BY 1 ORDER BY 2 DESC`, P),
      db.query(
        `SELECT gq.grade, count(*)::int AS shown, count(*) FILTER (WHERE gq.resolution = 'correct')::int AS correct,
                count(*) FILTER (WHERE gq.resolution IN ('skip_vote', 'host_skip'))::int AS skipped,
                (SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY ae.response_ms) FROM answer_events ae JOIN game_questions g2 ON g2.game_id = ae.game_id AND g2.question_index = ae.question_index JOIN accounts a ON a.id = ae.account_id
                  WHERE ae.accepted AND g2.grade = gq.grade AND g2.started_at >= $1 AND g2.started_at < $2 AND ${inc('a')})::int AS median_ms
           FROM game_questions gq JOIN games g ON g.id = gq.game_id
          WHERE gq.started_at >= $1 AND gq.started_at < $2 AND gq.grade IS NOT NULL AND gq.resolution IS NOT NULL AND gq.resolution <> 'aborted' AND ${realGame}
          GROUP BY 1 ORDER BY 1`,
        P,
      ),
      db.query(`SELECT count(*)::int AS runs, coalesce(avg(s.correct), 0)::float AS avg, coalesce(max(s.correct), 0)::int AS best, jsonb_agg(s.correct) FILTER (WHERE s.correct IS NOT NULL) AS dist FROM solo_runs s JOIN accounts a ON a.id = s.account_id WHERE s.started_at >= $1 AND s.started_at < $2 AND ${inc('a')}`, P),
      db.query(`SELECT belt_step, count(*)::int AS n FROM accounts a WHERE ${inc('a')} AND NOT a.is_guest AND belt_step IS NOT NULL GROUP BY 1 ORDER BY 1`),
      db.query(
        `SELECT (SELECT count(*) FROM answer_events e JOIN accounts a ON a.id = e.account_id WHERE e.accepted AND e.received_at >= $1 AND e.received_at < $2 AND ${inc('a')})::int AS correct,
                (SELECT coalesce(sum(m.amount),0) FROM minigame_rewards m JOIN accounts a ON a.id = m.account_id WHERE m.created_at >= $1 AND m.created_at < $2 AND ${inc('a')})::int AS minigame,
                (SELECT coalesce(sum(g.amount),0) FROM point_grants g JOIN accounts a ON a.id = g.account_id WHERE g.created_at >= $1 AND g.created_at < $2 AND ${inc('a')})::int AS grants,
                (SELECT coalesce(sum(s.amount),0) FROM point_spends s JOIN accounts a ON a.id = s.account_id WHERE s.created_at >= $1 AND s.created_at < $2 AND ${inc('a')})::int AS spent`,
        P,
      ),
      Promise.resolve(num(req.query.n, 5, 2, 1000)),
    ]);
    // 너무 쉬운 / 어려운 문항 — 나온 횟수 N 이상에서 등급 평균과 크게 벗어난 것
    const outliers = (
      await db.query(
        `WITH s AS (SELECT gq.question_id, max(gq.grade) AS grade, count(*)::int AS shown, avg((gq.resolution = 'correct')::int)::float AS rate
                      FROM game_questions gq JOIN games g ON g.id = gq.game_id
                     WHERE gq.started_at >= $1 AND gq.started_at < $2 AND gq.grade IS NOT NULL AND gq.resolution IS NOT NULL AND gq.resolution <> 'aborted' AND ${realGame}
                     GROUP BY 1 HAVING count(*) >= $3),
              m AS (SELECT grade, avg(rate) AS mean FROM s GROUP BY 1)
         SELECT s.question_id::text AS id, s.grade, s.shown, round(s.rate::numeric, 3)::float AS rate, round(m.mean::numeric, 3)::float AS mean, round((s.rate - m.mean)::numeric, 3)::float AS diff, left(q.question_text, 80) AS text
           FROM s JOIN m USING (grade) JOIN questions q ON q.id = s.question_id ORDER BY s.rate - m.mean`,
        [...P, n],
      )
    ).rows as { diff: number }[];
    res.json({
      ms: Date.now() - t0,
      from,
      to,
      n,
      daily: daily.rows,
      heat: heat.rows,
      sizes: sizes.rows,
      endReasons: endReasons.rows,
      grades: grades.rows,
      hard: outliers.slice(0, 30),
      easy: outliers.slice(-30).reverse(),
      solo: solo.rows[0],
      belts: belts.rows,
      points: points.rows[0],
    });
  });

  // ── ★★★ R172 — 약한 힌트(힌트를 본 뒤 초성까지 간 비율 · 식은 shared hintStats 하나 — npm run hint:weak 과 같다)
  app.get('/api/stats/hints', async (req, res) => {
    const src = isHintStatSource(req.query.src) ? req.query.src : 'solo';
    const min = num(req.query.min, 1, 1, 1000);
    const days = req.query.days === 'custom' ? null : num(req.query.days, 30, 1, 366);
    const from = days === null ? new Date(String(req.query.from ?? '')) : new Date(Date.now() - days * 86400_000);
    const to = days === null ? new Date(String(req.query.to ?? '')) : new Date();
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || to <= from) throw new UserError('기간을 다시 골라 주세요');
    const [cards, versions] = await Promise.all([db.query(hintCardsSql(src), [from, to, min, 50, false]), db.query(hintVersionsSql(src), [from, to])]);
    res.json({ src, min, cards: cards.rows, versions: versions.rows });
  });

  // ── 운영 기록
  app.get('/api/audit', async (req, res) => {
    const where: string[] = [];
    const params: unknown[] = [];
    const action = str(req.query.action);
    const target = str(req.query.target);
    const day = str(req.query.day);
    if (action) {
      params.push(action);
      where.push(`action = $${params.length}`);
    }
    if (target) {
      params.push(`%${target}%`);
      where.push(`target ILIKE $${params.length}`);
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(day)) {
      params.push(day);
      where.push(`(at AT TIME ZONE 'Asia/Seoul')::date = $${params.length}::date`);
    }
    const rows = (await db.query(`SELECT id::text, at, action, target, summary, ip, user_agent, ok FROM admin_audit ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY at DESC LIMIT 300`, params)).rows;
    const actions = (await db.query<{ action: string }>(`SELECT DISTINCT action FROM admin_audit ORDER BY 1`)).rows.map((r) => r.action);
    res.json({ rows, actions });
  });
  void ADMIN_NOTE_MAX;
  void (null as unknown as Request);
}
