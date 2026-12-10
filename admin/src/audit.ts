// =============================================================================
// ★★★ R147 2부 — 운영 기록(admin_audit): 바꾸는 일은 하나도 빠짐없이 · 관리 DB 역할은 INSERT · SELECT 만
//   남기지 않는 것: 임시 비밀번호 · 토큰 · 암호(요약 글에서도 가린다 — redact)
// =============================================================================
import type { Request } from 'express';
import type { Db } from './db.js';

/** 로그 · 기록 글에 섞일 수 있는 비밀 꼴을 가린다(세션 토큰 · 긴 base64 · 암호=값 · Bearer) */
export function redact(s: string): string {
  return String(s ?? '')
    .replace(/(password|passwd|pw|암호|비밀번호|token|secret|csrf|cookie)(["'\s:=]+)([^\s"',;&]+)/gi, '$1$2[가림]')
    .replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/g, '$1 [가림]')
    .replace(/\b[A-Za-z0-9_-]{32,}\b/g, '[가림]');
}

export const ipOf = (req: Request): string => String(req.ip ?? req.socket.remoteAddress ?? '').slice(0, 80);
export const uaOf = (req: Request): string => String(req.get('user-agent') ?? '').slice(0, 300);

export async function audit(db: Db, req: Request | null, action: string, target: string | null, summary: string, ok: boolean): Promise<void> {
  await db.query(`INSERT INTO admin_audit (action, target, summary, ip, user_agent, ok) VALUES ($1, $2, $3, $4, $5, $6)`, [
    action,
    target ? String(target).slice(0, 200) : null,
    redact(summary).slice(0, 2000),
    req ? ipOf(req) : null,
    req ? uaOf(req) : null,
    ok,
  ]);
}
