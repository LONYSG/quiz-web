// =============================================================================
// ★★★ R147 2부 — 관리 프로그램 DB 연결(제 역할 quiz_admin · 연결 3개로 묶음 — 게임 서버의 DB 자리를 뺏지 않는다)
// =============================================================================
import pg from 'pg';

export type Db = {
  query<T extends pg.QueryResultRow = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<pg.QueryResult<T>>;
  tx<T>(fn: (c: pg.PoolClient) => Promise<T>): Promise<T>;
  end(): Promise<void>;
};

export function makeDb(url: string, max = 3): Db {
  const pool = new pg.Pool({ connectionString: url, max, idleTimeoutMillis: 30_000, statement_timeout: 10_000, application_name: 'quizdojang-admin' });
  return {
    query: (sql, params) => pool.query(sql, params as unknown[]),
    async tx(fn) {
      const c = await pool.connect();
      try {
        await c.query('BEGIN');
        const r = await fn(c);
        await c.query('COMMIT');
        return r;
      } catch (e) {
        await c.query('ROLLBACK').catch(() => {});
        throw e;
      } finally {
        c.release();
      }
    },
    end: () => pool.end(),
  };
}
