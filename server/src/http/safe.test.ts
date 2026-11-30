// ★★ R131 A-5 — 요청 한 번에 서버가 꺼지는 길: 깨진 쿠키 · 넘치는 id · DB 가 던지는 경우 → 그 요청만 4xx/5xx · 프로세스는 산다
//   · 처리되지 않은 거부가 하나라도 나면 vitest 가 실행을 실패로 끝낸다(=고치기 전 코드의 FAIL 모양)
//   · "감싸지 않은 async 라우트 0" 을 기계로 센다 — 라우터 stack + server/src 원문 훑기
import { readFileSync, readdirSync, statSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

let dbThrows = false;
vi.mock('../db/pool.js', () => ({
  query: vi.fn(async (_sql: string, params: unknown[] = []) => {
    if (dbThrows) throw new Error('connection terminated unexpectedly (가짜)');
    // 진짜 pg 처럼: bigint 를 넘는 숫자 문자열은 던진다
    for (const p of params) if (typeof p === 'string' && /^\d{19,}$/.test(p)) throw new Error(`value "${p}" is out of range for type bigint`);
    return { rows: [], rowCount: 0 };
  }),
  withTransaction: vi.fn(async () => {
    throw new Error('가짜 풀');
  }),
  getDbActiveMs: () => 0,
  getPool: () => { throw new Error('가짜 풀'); },
  closePool: async () => {},
}));

const { SESSION_COOKIE, readSessionToken } = await import('../auth/session.js');
const { safe, safeRouter, unsafeHandlers } = await import('./safe.js');
const { errorHandler } = await import('../security/http.js');
const routers = {
  auth: (await import('./authRoutes.js')).authRouter,
  avatar: (await import('./avatarRoutes.js')).avatarRouter,
  emoji: (await import('./emojiRoutes.js')).emojiRouter,
  feedback: (await import('./feedbackRoutes.js')).feedbackRouter,
  me: (await import('./meRoutes.js')).meRouter,
  profile: (await import('./meRoutes.js')).profileRouter,
  minigame: (await import('./minigameRoutes.js')).minigameRouter,
  people: (await import('./peopleRoutes.js')).peopleRouter,
  reports: (await import('./reportRoutes.js')).reportRouter,
  shop: (await import('./shopRoutes.js')).shopRouter,
  solo: (await import('./soloRoutes.js')).soloRouter,
  gongbang: (await import('../gongbang/http.js')).gongbangRouter,
};

const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = path.join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : p.endsWith('.ts') && !p.endsWith('.test.ts') ? [p] : [];
  });
}

describe('R131 A-1 깨진 쿠키', () => {
  it('해석 못 하는 쿠키는 없음(null) — 던지지 않는다', () => {
    expect(readSessionToken(`${SESSION_COOKIE}=%`)).toBeNull();
    expect(readSessionToken(`a=1; ${SESSION_COOKIE}=%E0%A4%A`)).toBeNull();
    expect(readSessionToken(`${SESSION_COOKIE}=`)).toBeNull();
    expect(readSessionToken(`${SESSION_COOKIE}=${'x'.repeat(500)}`)).toBeNull();
    expect(readSessionToken(`${SESSION_COOKIE}=abc_DEF-1`)).toBe('abc_DEF-1');
  });
});

describe('R131 A-2 감싸지 않은 라우트 0', () => {
  it('모든 라우터의 모든 처리기가 싸였다', () => {
    const bad = Object.entries(routers).flatMap(([name, r]) => unsafeHandlers(r as unknown as { stack: unknown[] }, `/${name}`));
    expect(bad).toEqual([]);
    const total = Object.values(routers).reduce(
      (n, r) => n + (r as unknown as { stack: Array<{ route?: unknown }> }).stack.filter((l) => l.route).length,
      0,
    );
    expect(total).toBeGreaterThan(30); // 라우트가 실제로 붙어 있는지(0 이면 검사가 헛돈다)
  });

  it('server/src 에서 express Router() 를 직접 만드는 곳 · safe() 없이 app 에 붙인 async 처리기가 없다', () => {
    const offenders: string[] = [];
    for (const f of walk(SRC)) {
      const rel = path.relative(SRC, f).replace(/\\/g, '/');
      const text = readFileSync(f, 'utf8');
      text.split('\n').forEach((line, i) => {
        if (rel !== 'http/safe.ts' && /(^|[^A-Za-z.])Router\(\)/.test(line)) offenders.push(`${rel}:${i + 1} Router()`);
        if (/\bapp\.(get|post|put|patch|delete|all|use)\(/.test(line) && /\basync\b/.test(line) && !/\bsafe\(/.test(line)) offenders.push(`${rel}:${i + 1} app async`);
      });
    }
    expect(offenders).toEqual([]);
  });
});

describe('R131 A-5 던져도 그 요청만 실패 · 프로세스는 산다', () => {
  let base = '';
  let server: ReturnType<express.Express['listen']>;
  const rejections: unknown[] = [];
  const onRej = (r: unknown) => rejections.push(r);
  const pid = process.pid;

  beforeAll(async () => {
    process.on('unhandledRejection', onRej);
    const app = express();
    app.use(express.json());
    for (const [name, r] of Object.entries(routers)) app.use(`/api/${name}`, r);
    const extra = safeRouter();
    extra.get('/boom', async () => {
      throw new Error('일부러');
    });
    extra.get('/sync-boom', () => {
      throw new Error('일부러 동기');
    });
    app.use('/api/x', extra);
    app.get('/api/y', safe(async () => Promise.reject(new Error('일부러 거부'))));
    app.use(errorHandler);
    await new Promise<void>((ok) => {
      server = app.listen(0, '127.0.0.1', () => ok());
    });
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(async () => {
    process.off('unhandledRejection', onRej);
    await new Promise<void>((ok) => server.close(() => ok()));
  });

  const get = (p: string, cookie?: string) => fetch(`${base}${p}`, { headers: cookie ? { cookie } : {} });

  it('깨진 쿠키 — 로그인 필요한 GET 전부 4xx/5xx · 서버 산다', async () => {
    const paths = ['/api/me/points', '/api/feedback/last-game', '/api/shop', '/api/minigame/image/abc', '/api/solo/me', '/api/gongbang/lists', '/api/people/blocks'];
    for (const p of paths) {
      const r = await get(p, `${SESSION_COOKIE}=%`);
      expect(r.status, p).toBeGreaterThanOrEqual(400);
    }
    expect(rejections).toEqual([]);
    expect(process.pid).toBe(pid);
  });

  it('넘치는 id — 4xx(DB 까지 가지 않는다)', async () => {
    for (const p of ['/api/avatar/9999999999999999999', '/api/profile/9999999999999999999/achievements', '/api/emoji/99999999999/image']) {
      const r = await get(p);
      expect(r.status >= 400 && r.status < 500, `${p} ${r.status}`).toBe(true);
    }
    expect(rejections).toEqual([]);
  });

  it('DB 가 던지면 500 JSON {ok:false} · 스택은 응답에 없다 · 서버 산다', async () => {
    dbThrows = true;
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const r = await get('/api/avatar/1');
      expect(r.status).toBe(500);
      const body = (await r.json()) as { ok: boolean; message: string };
      expect(body.ok).toBe(false);
      expect(JSON.stringify(body)).not.toMatch(/at |pool|connection/);
      const r2 = await get('/api/me/points', `${SESSION_COOKIE}=tok`);
      expect(r2.status).toBe(500);
      // 오류 줄에 스택이 붙는다
      expect(spy.mock.calls.some((c) => String(c[0]).includes('[http] ★ 처리 중 오류') && String(c[0]).includes('    at '))).toBe(true);
    } finally {
      dbThrows = false;
      spy.mockRestore();
    }
    expect(rejections).toEqual([]);
  });

  it('safeRouter · safe() — async 던짐 · 동기 던짐 · 거부 모두 500', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      for (const p of ['/api/x/boom', '/api/x/sync-boom', '/api/y']) expect((await get(p)).status, p).toBe(500);
    } finally {
      spy.mockRestore();
    }
    expect(rejections).toEqual([]);
    expect(process.pid).toBe(pid);
  });
});
