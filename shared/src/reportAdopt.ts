// =============================================================================
// ★★★ R177 (찬종 12-24) — 앱 제보 처리 · 채택 한 길 (scripts/reports-handle.mjs 와 관리 페이지 /api/reports/handle 이 같이 쓴다)
//   채택 = 처리 표시 + 제보마다 FEEDBACK_ADOPT_POINTS 지급 + 채택 칸 — 한 트랜잭션(BEGIN · COMMIT 은 부르는 쪽)
//   ★ 섞인 목록: 줄 수 있는 것만 준다 · 로그인 없이 온 것은 처리만 · 봇 딱지와 이미 채택된 것은 손대지 않는다
//   ★ 되돌리기: 잔액이 모자라는 사람이 하나라도 있으면 전부 멈춘다(음수 없음) · 손으로 준 묶음 지급(#543)은 처리 표시만 지운다
// =============================================================================
import { balanceSql, isBotRow } from './adminRules.js';
import { FEEDBACK_ADOPT_POINTS } from './feedback.js';

export interface ReportDb {
  query(sql: string, params?: unknown[]): Promise<{ rows: unknown[] }>;
}
export interface ReportRow {
  id: string;
  kind: string;
  text: string;
  handled_at: Date | string | null;
  adopted_at: Date | string | null;
  adopted_grant_id: string | null;
  account_id: string | null;
  login_id: string | null;
  nickname: string | null;
  stat_exclude: string | null;
  /** 이 제보 하나에 준 지급의 금액(묶음 지급이면 null) */
  own_amount: number | null;
}
export type AdoptState = 'grant' | 'anon' | 'judge' | 'bot' | 'already';
export const ADOPT_STATE_LABEL: Record<AdoptState, string> = {
  grant: `채택 +${FEEDBACK_ADOPT_POINTS}P`,
  anon: '처리만 — 로그인 없이 온 제보라 포인트 없음',
  judge: '처리만 — 그림왕 판정 제보는 포인트 없음',
  bot: '거부 — 봇 딱지 계정',
  already: '거부 — 이미 채택',
};

/** ★ R182 — 그림왕 판정 제보(draw_judge)는 채택해도 처리만 된다: 그 보상은 찬종이 정한 적이 없다(정하면 이 한 줄만 뺀다) */
export function adoptState(r: Pick<ReportRow, 'kind' | 'adopted_at' | 'account_id' | 'stat_exclude'>, allowBot = false): AdoptState {
  if (r.adopted_at) return 'already';
  if (r.kind === 'draw_judge') return 'judge';
  if (!r.account_id) return 'anon';
  if (isBotRow(r) && !allowBot) return 'bot';
  return 'grant';
}

const who = (r: ReportRow): string => `${r.nickname ?? '?'}(${r.login_id ?? '손님'})`;

/** 계정별 건수 · 합계 */
export function sumByAccount(rows: readonly ReportRow[], amountOf: (r: ReportRow) => number): { accountId: string; who: string; n: number; points: number }[] {
  const m = new Map<string, { accountId: string; who: string; n: number; points: number }>();
  for (const r of rows) {
    if (!r.account_id) continue;
    const x = m.get(r.account_id) ?? { accountId: r.account_id, who: who(r), n: 0, points: 0 };
    x.n += 1;
    x.points += amountOf(r);
    m.set(r.account_id, x);
  }
  return [...m.values()];
}

/** 고른 제보 읽기(번호순 · 같은 번호는 한 번) — lock 이면 줄을 잠근다(트랜잭션 안에서만) */
export async function readReports(db: ReportDb, ids: readonly string[], lock = false): Promise<{ rows: ReportRow[]; missing: string[] }> {
  if (lock) await db.query(`SELECT id FROM app_reports WHERE id = ANY($1::bigint[]) ORDER BY id FOR UPDATE`, [ids]);
  const rows = (
    await db.query(
      `SELECT r.id::text, r.kind, r.text, r.handled_at, r.adopted_at, r.adopted_grant_id::text, r.account_id::text, a.login_id, a.nickname, a.stat_exclude,
              (SELECT g.amount FROM point_grants g WHERE g.reason = 'feedback_adopted' AND g.ref_type = 'app_report' AND g.ref_id = r.id) AS own_amount
         FROM app_reports r LEFT JOIN accounts a ON a.id = r.account_id WHERE r.id = ANY($1::bigint[]) ORDER BY r.id`,
      [ids],
    )
  ).rows as ReportRow[];
  const found = new Set(rows.map((r) => r.id));
  return { rows, missing: ids.map((x) => BigInt(x).toString()).filter((x) => !found.has(x)) };
}

export interface AdoptPlan {
  items: { row: ReportRow; state: AdoptState }[];
  byAccount: ReturnType<typeof sumByAccount>;
  points: number;
}
export function planAdopt(rows: readonly ReportRow[], allowBot = false): AdoptPlan {
  const items = rows.map((row) => ({ row, state: adoptState(row, allowBot) }));
  const byAccount = sumByAccount(items.filter((x) => x.state === 'grant').map((x) => x.row), () => FEEDBACK_ADOPT_POINTS);
  return { items, byAccount, points: byAccount.reduce((s, x) => s + x.points, 0) };
}

/** 채택 — 트랜잭션 안에서 부른다. 잠근 뒤 다시 읽으므로 둘이 같이 눌러도 한 번만 간다 */
export async function adoptReports(db: ReportDb, ids: readonly string[], note: string, allowBot = false): Promise<AdoptPlan> {
  const plan = planAdopt((await readReports(db, ids, true)).rows, allowBot);
  const of = (s: AdoptState) => plan.items.filter((x) => x.state === s).map((x) => x.row.id);
  await handleReports(db, [...of('anon'), ...of('judge')], note);
  await db.query(
    `WITH g AS (
       INSERT INTO point_grants (account_id, amount, reason, ref_type, ref_id, note)
       SELECT account_id, $2::int, 'feedback_adopted', 'app_report', id, $3 FROM app_reports WHERE id = ANY($1::bigint[]) ORDER BY id
       RETURNING id, ref_id)
     UPDATE app_reports r SET handled_at = now(), note = $3, adopted_at = now(), adopted_grant_id = g.id FROM g WHERE r.id = g.ref_id`,
    [of('grant'), FEEDBACK_ADOPT_POINTS, note],
  );
  return plan;
}

/** 처리 표시만(포인트 없음) */
export async function handleReports(db: ReportDb, ids: readonly string[], note: string): Promise<void> {
  await db.query(`UPDATE app_reports SET handled_at = now(), note = $2 WHERE id = ANY($1::bigint[])`, [ids, note]);
}

export interface UndoPlan {
  rows: ReportRow[];
  byAccount: ReturnType<typeof sumByAccount>;
  points: number;
  /** 손으로 준 묶음 지급에 묶인 제보 — 처리 표시만 지우고 채택 · 포인트는 그대로 */
  bundled: string[];
  /** 이미 써서 되돌릴 수 없는 사람(하나라도 있으면 전부 멈춤) */
  short: { who: string; balance: number; points: number }[];
}
export async function planUndo(db: ReportDb, rows: ReportRow[], lock = false): Promise<UndoPlan> {
  const own = rows.filter((r) => r.own_amount !== null);
  const byAccount = sumByAccount(own, (r) => r.own_amount ?? 0);
  const accounts = byAccount.map((x) => x.accountId);
  // 포인트 쓰기(points.ts spendPoints)와 같은 잠금 — 확인하는 사이에 써 버리지 못하게
  if (lock) await db.query(`SELECT id FROM accounts WHERE id = ANY($1::bigint[]) ORDER BY id FOR UPDATE`, [accounts]);
  const bal = new Map(
    ((await db.query(`SELECT a.id::text, ${balanceSql('a')} AS balance FROM accounts a WHERE a.id = ANY($1::bigint[])`, [accounts])).rows as { id: string; balance: number }[]).map((x) => [x.id, x.balance]),
  );
  return {
    rows,
    byAccount,
    points: byAccount.reduce((s, x) => s + x.points, 0),
    bundled: rows.filter((r) => r.adopted_at && r.own_amount === null).map((r) => r.id),
    short: byAccount.map((x) => ({ who: x.who, balance: bal.get(x.accountId) ?? 0, points: x.points })).filter((x) => x.balance < x.points),
  };
}

export const undoShortText = (p: UndoPlan): string => `이미 써서 되돌릴 수 없어요(바꾼 것 없음): ${p.short.map((x) => `${x.who} 잔액 ${x.balance}P < ${x.points}P`).join(', ')}`;

/** 처리 표시 · 채택 되돌리기 — 트랜잭션 안에서 부른다. short 가 있으면 아무것도 쓰지 않고 돌려준다 */
export async function undoReports(db: ReportDb, ids: readonly string[]): Promise<UndoPlan> {
  const plan = await planUndo(db, (await readReports(db, ids, true)).rows, true);
  if (plan.short.length) return plan;
  const own = plan.rows.filter((r) => r.own_amount !== null).map((r) => r.id);
  if (own.length) await db.query(`SELECT report_adopt_revoke($1::bigint[])`, [own]);
  await db.query(`UPDATE app_reports SET handled_at = NULL, note = NULL WHERE id = ANY($1::bigint[])`, [ids]);
  await db.query(`UPDATE app_reports SET adopted_at = NULL, adopted_grant_id = NULL WHERE id = ANY($1::bigint[])`, [own]);
  return plan;
}

/** 한 줄 요약(운영 기록 · 화면 알림) */
export function adoptSummary(p: AdoptPlan): string {
  const n = (s: AdoptState) => p.items.filter((x) => x.state === s).length;
  return [
    `채택 ${n('grant')}건 +${p.points}P`,
    p.byAccount.length ? p.byAccount.map((x) => `${x.who} ${x.n}건 ${x.points}P`).join(', ') : '',
    n('anon') ? `처리만 ${n('anon')}건(로그인 없음 — 포인트 없음)` : '',
    n('judge') ? `처리만 ${n('judge')}건(그림왕 판정 — 포인트 없음)` : '',
    n('bot') ? `거부 ${n('bot')}건(봇 딱지)` : '',
    n('already') ? `거부 ${n('already')}건(이미 채택)` : '',
  ]
    .filter(Boolean)
    .join(' · ');
}
