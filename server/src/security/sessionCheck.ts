// =============================================================================
// ★★ R136 B-1 — 세션이 사라진 소켓을 끊는다
//   소켓은 붙을 때 읽은 세션을 메모리에 들고 있어서(socket.data.session), 세션을 지워도 열린 소켓은 그 계정으로 계속 움직였다(gpt 점검 1 ①).
//   · 로그아웃: authRoutes 가 그 세션의 소켓을 바로 끊는다(revokeSessionSockets)
//   · 관리자 비밀번호 초기화(scripts/reset-password.mjs — 서버와 다른 프로세스 · DB 세션만 지운다):
//     서버가 알아채는 길 = 몇 초마다 한 번, **붙어 있는 로그인 소켓의 세션 id 를 한 질의로** DB 에 다시 묻는다.
//     ★ 이벤트마다 DB 를 치지 않는다 — 판정 길(R038 도착 시각)에는 아무것도 더하지 않는다. 로그인 소켓이 없으면 질의도 없다.
//     (docs/02 3장 "주기적으로 DB 를 건드리지 않는다" 는 클라우드 잠들기 때문이었다 — 서버 노트북은 늘 켜져 있다 · 붙은 사람이 있을 때만 돈다)
//   끊을 때 'session.revoked' 를 먼저 보낸다 → 화면이 처음 화면(로그인)으로 간다.
// =============================================================================

import type { Server, Socket } from 'socket.io';
import { config } from '../config.js';
import { query } from '../db/pool.js';
import { logErr } from '../log.js';

interface Data {
  session?: { accountId: string; sessionId: string };
}

/** 잰 값(봇 attack · 보고) */
export const sessionCheckStats = { sweeps: 0, revoked: 0, lastMs: 0 };

function revoke(s: Socket, reason: 'logout' | 'revoked'): void {
  sessionCheckStats.revoked += 1;
  s.emit('session.revoked', { reason });
  s.disconnect(true);
}

/** 그 세션으로 붙은 소켓을 끊는다(로그아웃 — 같은 세션 = 같은 브라우저의 다른 탭 포함). 끊은 수 */
export function revokeSessionSockets(io: Server | null, sessionId: string): number {
  if (!io) return 0;
  let n = 0;
  for (const s of io.sockets.sockets.values()) {
    if ((s.data as Data).session?.sessionId === sessionId) {
      revoke(s, 'logout');
      n += 1;
    }
  }
  return n;
}

/** 한 번 훑기 — 붙은 로그인 소켓의 세션이 DB 에 아직 있나(만료 포함). 끊은 수 */
export async function sweepSessions(io: Server): Promise<number> {
  const live: [Socket, string][] = [];
  for (const s of io.sockets.sockets.values()) {
    const sid = (s.data as Data).session?.sessionId;
    if (sid) live.push([s, sid]);
  }
  if (live.length === 0) return 0;
  const t0 = Date.now();
  const ids = [...new Set(live.map(([, sid]) => sid))];
  const r = await query<{ id: string }>(`SELECT id::text AS id FROM sessions WHERE id = ANY($1::uuid[]) AND expires_at > now()`, [ids]);
  sessionCheckStats.sweeps += 1;
  sessionCheckStats.lastMs = Date.now() - t0;
  const alive = new Set(r.rows.map((x) => x.id));
  let n = 0;
  for (const [s, sid] of live) {
    // ★★★ R162 — 묻는 사이 소켓이 새 세션으로 옮겨졌으면(손님 → 가입) 지금 id 로 본다 · 새 id 는 다음 훑기가 묻는다
    if ((s.data as Data).session?.sessionId !== sid) continue;
    if (!alive.has(sid) && s.connected) {
      console.warn(`[sec] 세션이 없어진 소켓을 끊음 #${(s.data as Data).session?.accountId ?? '?'}`);
      revoke(s, 'revoked');
      n += 1;
    }
  }
  return n;
}

let timer: NodeJS.Timeout | null = null;
let running = false;

/** 서버가 켜질 때 한 번(registerSocketHandlers) */
export function startSessionCheck(io: Server): void {
  if (timer) return;
  timer = setInterval(() => {
    if (running) return;
    running = true;
    sweepSessions(io)
      .catch((err) => logErr('[sec] 세션 다시 확인 실패:', err))
      .finally(() => {
        running = false;
      });
  }, config.security.sessionRecheckMs);
  timer.unref();
}
