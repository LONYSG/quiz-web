// =============================================================================
// ★★ R131 A-2 — async 라우트가 던져도 서버는 산다(그 요청만 500 JSON)
//
//   Express 4 는 async 처리기가 거부(reject)되면 그것을 받지 않는다 → 처리되지 않은 거부 → Node 22 가 프로세스를 끝낸다.
//   R131 재현: 깨진 쿠키 `qw_session=%` · `GET /api/avatar/9999999999999999999` 한 번에 서버가 내려갔다(pid 끝남).
//   → 라우트마다 try/catch 를 더하지 않고, 라우터를 만드는 자리에서 한 번 감싼다:
//     safeRouter() 가 돌려주는 라우터는 get · post · put · patch · delete · all · use 로 받은 처리기를 전부 safe() 로 싼다.
//     safe() 는 처리기가 던지거나 거부되면 next(err) 로 넘긴다 → 마지막 errorHandler(security/http.ts)가 500 JSON + 스택 로그.
//   ★ 새 라우트도 safeRouter() 로 만든 라우터에 붙이면 저절로 싸인다. 검사 = server/src/http/safe.test.ts
//     (모든 라우터의 모든 처리기가 싸였는지 · server/src 에서 express Router() 를 직접 부르는 곳이 없는지 기계로 센다).
// =============================================================================

import { Router, type NextFunction, type Request, type RequestHandler, type Response } from 'express';

/** 싸인 처리기 표시(검사가 본다) */
export const SAFE_MARK = Symbol.for('quizdojang.safeHandler');

type Marked = { [SAFE_MARK]?: true };

/** 처리기 하나를 싼다 — 동기로 던지든 비동기로 거부되든 next(err). 오류 처리기(인자 4개)는 그대로 둔다 */
export function safe<T extends (...args: never[]) => unknown>(fn: T): T {
  if ((fn as Marked)[SAFE_MARK] || fn.length >= 4) return fn;
  const wrapped = function (this: unknown, req: Request, res: Response, next: NextFunction) {
    try {
      const out = (fn as unknown as RequestHandler).call(this, req, res, next) as unknown;
      if (out && typeof (out as Promise<unknown>).then === 'function') (out as Promise<unknown>).then(undefined, next);
    } catch (err) {
      next(err);
    }
  };
  (wrapped as Marked)[SAFE_MARK] = true;
  return wrapped as unknown as T;
}

const METHODS = ['get', 'post', 'put', 'patch', 'delete', 'all', 'use'] as const;

/** 처리기를 저절로 싸는 express 라우터(express.Router() 대신 이것을 쓴다) */
export function safeRouter(): Router {
  const router = Router();
  for (const m of METHODS) {
    const orig = (router[m] as (...a: unknown[]) => unknown).bind(router);
    (router as unknown as Record<string, unknown>)[m] = (...args: unknown[]) =>
      orig(...args.map((a) => (typeof a === 'function' && !isRouter(a) ? safe(a as RequestHandler) : Array.isArray(a) ? a.map((x) => (typeof x === 'function' && !isRouter(x) ? safe(x as RequestHandler) : x)) : a)));
  }
  return router;
}

/** 라우터를 다른 라우터에 붙일 때는 싸지 않는다(라우터 자체의 stack 을 검사가 따로 본다) */
function isRouter(f: unknown): boolean {
  return typeof f === 'function' && Array.isArray((f as { stack?: unknown }).stack);
}

/** 검사용: 라우터 stack 에서 싸이지 않은 처리기 목록(경로 · 방식) */
export function unsafeHandlers(router: { stack: unknown[] }, prefix = ''): string[] {
  const out: string[] = [];
  for (const layer of router.stack as Array<{ route?: { path: string; methods: Record<string, boolean>; stack: Array<{ handle: unknown; method?: string }> }; handle: unknown; name?: string }>) {
    if (layer.route) {
      for (const h of layer.route.stack) {
        if (!(h.handle as Marked)[SAFE_MARK]) out.push(`${(h.method ?? '?').toUpperCase()} ${prefix}${layer.route.path}`);
      }
    } else if (isRouter(layer.handle)) {
      out.push(...unsafeHandlers(layer.handle as { stack: unknown[] }, prefix));
    } else if (!(layer.handle as Marked)[SAFE_MARK] && (layer.handle as (...a: unknown[]) => unknown).length < 4) {
      out.push(`USE ${prefix}(${layer.name ?? 'anonymous'})`);
    }
  }
  return out;
}
