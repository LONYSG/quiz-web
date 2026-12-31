// =============================================================================
// ★★★ R147 2부 2-1 — 관리 프로그램 뼈대(express) — docs/32
//   ① Host 가 관리 주소가 아니면 404 ② 모든 응답 머리(no-store · noindex · CSP · frame-ancestors none · no-referrer)
//   ③ /api 는 세션 없으면 401 · 바꾸는 요청(POST · PUT · DELETE)은 세션 + Origin(관리 주소) + CSRF 머리 — 하나라도 없으면 403
//   ④ 바꾸는 일 = 확인 창(화면) → 6시간 안 백업 없으면 먼저 백업 → 실행 → 운영 기록 → 결과 한 줄
// =============================================================================
import express, { type NextFunction, type Request, type Response } from 'express';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import type { AdminConfig } from './config.js';
import type { Db } from './db.js';
import type { GameBridge } from './game.js';
import type { Runner } from './commands.js';
import { audit, ipOf, uaOf } from './audit.js';
import {
  type AdminSession,
  changePassword,
  checkSetupToken,
  createSession,
  destroyAllSessions,
  destroySession,
  login,
  authRow,
  passwordProblem,
  resolveSession,
  useSetupToken,
} from './auth.js';
import { dataRoutes } from './routes/data.js';
import { opsRoutes } from './routes/ops.js';
import { botRoutes } from './routes/bot.js';
import { drawSoloRoutes } from './routes/drawsolo.js';
import { workRoutes } from './routes/work.js';

export interface Deps {
  cfg: AdminConfig;
  db: Db;
  game: GameBridge;
  run: Runner;
}

declare module 'express-serve-static-core' {
  interface Request {
    adminSession?: AdminSession;
  }
}

export const cookieName = (cfg: AdminConfig): string => (cfg.cookieSecure ? '__Host-qa' : 'qa');
export function cookieHeader(cfg: AdminConfig, token: string): string {
  return `${cookieName(cfg)}=${token}; Path=/; HttpOnly; SameSite=Strict${cfg.cookieSecure ? '; Secure' : ''}; Max-Age=${14 * 24 * 3600}`;
}
const readCookie = (req: Request, name: string): string | null => {
  for (const part of String(req.headers.cookie ?? '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
};

export const CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'";

/** 바꾸는 일 하나 — 운영 기록을 성공 · 실패 모두 남긴다 */
export type Act = (req: Request, action: string, target: string | null, fn: () => Promise<{ summary: string; result?: unknown }>) => Promise<unknown>;

export function makeApp(d: Deps): express.Express {
  const { cfg, db } = d;
  const app = express();
  // express 4 는 async 핸들러의 오류를 받지 못한다 → 길 등록 때 감싸 next 로 넘긴다(설정 읽기 app.get('이름') 은 그대로)
  for (const m of ['get', 'post', 'put', 'delete'] as const) {
    const orig = app[m].bind(app) as (...a: unknown[]) => unknown;
    (app as unknown as Record<string, unknown>)[m] = (p: unknown, ...fns: unknown[]) =>
      fns.length === 0
        ? orig(p)
        : orig(
            p,
            ...fns.map((f) =>
              typeof f === 'function' && f.length < 4
                ? (req: Request, res: Response, next: NextFunction) => {
                    try {
                      const r = (f as (a: Request, b: Response, c: NextFunction) => unknown)(req, res, next);
                      if (r && typeof (r as Promise<unknown>).then === 'function') (r as Promise<unknown>).catch(next);
                    } catch (e) {
                      next(e);
                    }
                  }
                : f,
            ),
          );
  }
  app.disable('x-powered-by');
  app.set('trust proxy', 'loopback');
  app.set('etag', false);

  // ① Host — 관리 주소(+ 시험 localhost)만
  app.use((req, res, next) => {
    const h = String(req.hostname ?? '').toLowerCase();
    if (!cfg.hosts.includes(h)) {
      res.status(404).type('text/plain').send('Not Found');
      return;
    }
    next();
  });
  // ② 머리
  app.use((_req, res, next) => {
    res.set({
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
      'Content-Security-Policy': CSP,
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Cross-Origin-Opener-Policy': 'same-origin',
    });
    next();
  });
  app.get('/robots.txt', (_req, res) => res.type('text/plain').send('User-agent: *\nDisallow: /\n'));
  app.use(express.json({ limit: '64kb' }));

  // 세션 읽기(있으면)
  app.use(async (req, _res, next) => {
    try {
      const s = await resolveSession(db, cfg.sessionSecret, readCookie(req, cookieName(cfg)));
      if (s) req.adminSession = s;
      next();
    } catch (e) {
      next(e);
    }
  });

  const originOk = (req: Request): boolean => {
    const o = req.get('origin');
    if (!o) return false;
    try {
      const u = new URL(o);
      return cfg.hosts.includes(u.hostname.toLowerCase()) && u.hostname.toLowerCase() === String(req.hostname).toLowerCase();
    } catch {
      return false;
    }
  };
  const mutating = (req: Request): boolean => req.method !== 'GET' && req.method !== 'HEAD';
  /** 로그인 없이 되는 길(로그인 · 처음 설정) — 바꾸는 요청은 Origin 만 본다(세션이 아직 없다) */
  const OPEN = new Set(['/api/auth/login', '/api/auth/setup', '/api/auth/state']);

  // ③ /api 문지기
  app.use('/api', (req, res, next) => {
    const p = `/api${req.path}`;
    if (OPEN.has(p)) {
      if (mutating(req) && !originOk(req)) {
        res.status(403).json({ error: '허락되지 않은 요청이에요' });
        return;
      }
      next();
      return;
    }
    if (!req.adminSession) {
      res.status(401).json({ error: '로그인이 필요해요' });
      return;
    }
    if (mutating(req)) {
      const t = req.get('x-csrf');
      if (!originOk(req) || !t || t !== req.adminSession.csrf) {
        res.status(403).json({ error: '허락되지 않은 요청이에요' });
        return;
      }
    }
    next();
  });

  // ── 로그인 · 설정
  app.get('/api/auth/state', async (req, res) => {
    const a = await authRow(db);
    const tok = typeof req.query.setup === 'string' ? req.query.setup : '';
    res.json({
      hasPassword: !!a.password_hash,
      loggedIn: !!req.adminSession,
      csrf: req.adminSession?.csrf ?? null,
      setup: tok ? await checkSetupToken(db, tok) : null,
    });
  });
  app.post('/api/auth/setup', async (req, res) => {
    const { token, password, password2 } = req.body ?? {};
    const prob = passwordProblem(password) ?? (password !== password2 ? '두 번 넣은 암호가 달라요' : null);
    if (prob) {
      res.status(400).json({ error: prob });
      return;
    }
    const r = await useSetupToken(db, String(token ?? ''), password);
    await audit(db, req, '암호 정하기(설정 주소)', null, r === 'ok' ? '설정 주소로 새 암호 · 모든 세션 지움' : `거절: ${r}`, r === 'ok');
    if (r !== 'ok') {
      res.status(410).json({
        error: r === 'expired' ? '설정 주소가 만료됐어요(30분) — 새로 받아 주세요' : '이미 썼거나 틀린 설정 주소예요',
      });
      return;
    }
    res.json({ ok: true });
  });
  app.post('/api/auth/login', async (req, res) => {
    const r = await login(db, String(req.body?.password ?? ''));
    if (!r.ok) {
      if (r.why === 'wrong' || r.why === 'locked') await new Promise((ok) => setTimeout(ok, cfg.failDelayMs));
      await audit(db, req, r.why === 'locked' ? '로그인 잠김' : '로그인 실패', null, r.why === 'locked' ? `잠김 ~${r.until.toISOString()}` : r.why, false);
      if (r.why === 'unset')
        res.status(409).json({
          error: '아직 암호가 없어요 — 서버에서 설정 주소를 받아 주세요',
        });
      else if (r.why === 'locked')
        res.status(423).json({
          error: `여러 번 틀려 잠겼어요 — ${Math.max(1, Math.ceil((r.until.getTime() - Date.now()) / 60000))}분 뒤에 다시`,
          until: r.until.toISOString(),
        });
      else res.status(401).json({ error: '암호가 맞지 않아요' });
      return;
    }
    const s = await createSession(db, cfg.sessionSecret, ipOf(req), uaOf(req));
    await audit(db, req, '로그인', null, '성공', true);
    res.set('Set-Cookie', cookieHeader(cfg, s.token)).json({ ok: true, csrf: s.csrf });
  });

  // 운영 기록과 함께 바꾸는 일 하나
  const act: Act = async (req, action, target, fn) => {
    try {
      const r = await fn();
      await audit(db, req, action, target, r.summary, true);
      return r.result ?? { ok: true, message: r.summary };
    } catch (e) {
      const msg = e instanceof UserError ? e.message : `실패: ${String((e as Error)?.message ?? e).slice(0, 200)}`;
      await audit(db, req, action, target, msg, false).catch(() => {});
      throw e;
    }
  };

  app.post('/api/auth/logout', async (req, res) => {
    await destroySession(db, req.adminSession!.id);
    await audit(db, req, '로그아웃', null, '이 기기', true);
    res.set('Set-Cookie', `${cookieName(cfg)}=; Path=/; HttpOnly; SameSite=Strict${cfg.cookieSecure ? '; Secure' : ''}; Max-Age=0`).json({ ok: true });
  });
  app.post('/api/auth/logout-all', async (req, res) => {
    const n = await destroyAllSessions(db);
    await audit(db, req, '모든 기기 로그아웃', null, `세션 ${n}개 지움`, true);
    res.set('Set-Cookie', `${cookieName(cfg)}=; Path=/; HttpOnly; SameSite=Strict${cfg.cookieSecure ? '; Secure' : ''}; Max-Age=0`).json({ ok: true });
  });
  app.post('/api/auth/password', async (req, res) => {
    const { current, password, password2 } = req.body ?? {};
    const prob = passwordProblem(password) ?? (password !== password2 ? '두 번 넣은 새 암호가 달라요' : null);
    if (prob) {
      res.status(400).json({ error: prob });
      return;
    }
    const r = await changePassword(db, String(current ?? ''), password, req.adminSession!.id);
    await audit(db, req, '암호 바꾸기', null, r === 'ok' ? '새 암호 · 다른 기기 세션 지움' : '지금 암호 틀림', r === 'ok');
    if (r !== 'ok') {
      await new Promise((ok) => setTimeout(ok, cfg.failDelayMs));
      res.status(400).json({ error: '지금 암호가 맞지 않아요' });
      return;
    }
    res.json({ ok: true });
  });

  dataRoutes(app, d, act);
  opsRoutes(app, d, act);
  botRoutes(app, d, act);
  drawSoloRoutes(app, d, act);
  workRoutes(app, d, act);

  // 없는 API
  app.use('/api', (_req, res) => res.status(404).json({ error: '없는 길이에요' }));

  // 화면(SPA) — 파일이 있으면 그 파일 · 그 밖은 index.html(화면이 로그인 상태를 묻는다)
  const web = cfg.webDir;
  app.use(
    express.static(web, {
      index: false,
      maxAge: 0,
      setHeaders: (res, file) => {
        res.set('Cache-Control', 'no-store');
        // R148 — 알림만 하는 서비스 워커(화면을 캐시하지 않는다) · 홈 화면에 추가(manifest)
        if (file.endsWith('sw.js')) res.set('Service-Worker-Allowed', '/');
        if (file.endsWith('.webmanifest')) res.type('application/manifest+json');
      },
    }),
  );
  app.get(/^\/(?!api\/).*/, (_req, res) => {
    const f = path.join(web, 'index.html');
    if (!existsSync(f)) {
      res.status(503).type('text/plain').send('화면 빌드가 없어요(admin web)');
      return;
    }
    res.type('html').send(readFileSync(f, 'utf8'));
  });

  app.use((e: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (e instanceof UserError) {
      res.status(e.status).json({ error: e.message });
      return;
    }
    console.error('[admin] 오류', e);
    res.status(500).json({ error: '서버 오류 — 운영 기록과 로그를 봐 주세요' });
  });
  return app;
}

/** 사람에게 보일 한 줄 오류(400 등) */
export class UserError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}

/** express 4 — async 핸들러 오류를 next 로 */
export const h =
  (fn: (req: Request, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction): void => {
    fn(req, res).catch(next);
  };
