// ★★★ R177 — 제보 채택 규칙(DB 없이) · DB 가 막는 것 · 잔액 · 권한은 scripts/r177-check.mjs
import { describe, expect, it } from 'vitest';
import { adoptReports, adoptState, adoptSummary, planAdopt, planUndo, type ReportDb, type ReportRow, undoReports, undoShortText } from './reportAdopt.js';

const row = (id: string, o: Partial<ReportRow> = {}): ReportRow => ({
  id, kind: 'question', text: '', handled_at: null, adopted_at: null, adopted_grant_id: null, account_id: '1', login_id: 'kim', nickname: '김', stat_exclude: null, own_amount: null, ...o,
});
/** 부른 SQL 을 적는 가짜 DB */
const fake = (rows: ReportRow[], balances: Record<string, number> = {}) => {
  const calls: { sql: string; params: unknown[] }[] = [];
  const db: ReportDb = {
    async query(sql, params = []) {
      calls.push({ sql, params });
      if (sql.includes('own_amount')) return { rows };
      if (sql.includes('AS balance')) return { rows: (params[0] as string[]).map((id) => ({ id, balance: balances[id] ?? 0 })) };
      return { rows: [] };
    },
  };
  return { db, calls, wrote: () => calls.filter((c) => /INSERT|UPDATE app_reports|report_adopt_revoke/.test(c.sql)) };
};
const mixed = [
  row('1'), row('2'),
  row('3', { account_id: null, login_id: null, nickname: null }),
  row('4', { account_id: '9', stat_exclude: 'bot' }),
  row('5', { adopted_at: new Date(), adopted_grant_id: '7' }),
  row('6', { account_id: '2', login_id: null, nickname: '손', stat_exclude: 'exception' }),
];

describe('채택 갈래', () => {
  it('줌 · 비로그인 · 봇 · 이미 채택 · 예외 딱지는 줌', () => {
    expect(mixed.map((r) => adoptState(r))).toEqual(['grant', 'grant', 'anon', 'bot', 'already', 'grant']);
    expect(adoptState(mixed[3]!, true)).toBe('grant');
  });
  it('★ R182 — 그림왕 판정 제보는 채택해도 처리만(포인트 0)', async () => {
    const rows = [row('1'), row('7', { kind: 'draw_judge' })];
    expect(adoptState(rows[1]!)).toBe('judge');
    expect(planAdopt(rows).points).toBe(5);
    expect(adoptSummary(planAdopt(rows))).toContain('처리만 1건(그림왕 판정 — 포인트 없음)');
    const f = fake(rows);
    await adoptReports(f.db, ['1', '7'], '메모');
    expect(f.wrote().map((c) => c.params[0])).toEqual([['7'], ['1']]);
  });
  it('계정별 건수 · 합계(섞인 목록)', () => {
    const p = planAdopt(mixed);
    expect(p.points).toBe(15);
    expect(p.byAccount.map((x) => [x.who, x.n, x.points])).toEqual([['김(kim)', 2, 10], ['손(손님)', 1, 5]]);
    expect(adoptSummary(p)).toBe('채택 3건 +15P · 김(kim) 2건 10P, 손(손님) 1건 5P · 처리만 1건(로그인 없음 — 포인트 없음) · 거부 1건(봇 딱지) · 거부 1건(이미 채택)');
  });
  it('쓰기 — 지급은 줄 것만 · 처리만은 비로그인만 · 봇과 이미 채택은 안 건드림', async () => {
    const f = fake(mixed);
    await adoptReports(f.db, mixed.map((r) => r.id), '메모');
    expect(f.calls[0]!.sql).toContain('FOR UPDATE');
    expect(f.wrote().map((c) => c.params[0])).toEqual([['3'], ['1', '2', '6']]);
  });
});

describe('되돌리기', () => {
  const own = row('1', { adopted_at: new Date(), adopted_grant_id: '70', own_amount: 5 });
  it('잔액이 모자라면 아무것도 쓰지 않는다', async () => {
    const f = fake([own, row('2')], { 1: 4 });
    const p = await undoReports(f.db, ['1', '2']);
    expect(f.wrote()).toHaveLength(0);
    expect(undoShortText(p)).toContain('김(kim) 잔액 4P < 5P');
  });
  it('딱 맞으면 되돌린다', async () => {
    const f = fake([own], { 1: 5 });
    expect((await undoReports(f.db, ['1'])).points).toBe(5);
    expect(f.wrote()).toHaveLength(3);
  });
  it('묶음 지급(#543)에 묶인 제보는 포인트를 빼지 않는다', async () => {
    const p = await planUndo(fake([]).db, [row('131', { adopted_at: new Date(), adopted_grant_id: '543' })]);
    expect([p.points, p.bundled, p.short]).toEqual([0, ['131'], []]);
  });
});
