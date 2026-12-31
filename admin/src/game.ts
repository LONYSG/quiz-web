// =============================================================================
// ★★★ R147 2부 — 게임 서버 안쪽 API 다리(/internal/admin/* — 루프백 · 터널 머리 없음 · 비밀값 머리 · 틀리면 404)
// =============================================================================
export interface LiveRoom {
  code: string;
  kind: string;
  state: string;
  questionIndex: number | null;
  players: number;
  maxPlayers: number;
  /** ★ R178 — 도담이 앉아 있다(players 는 사람만) */
  bot?: boolean;
  host: string | null;
  createdAt: number;
  locked: boolean;
  people: { accountId: string; nickname: string; connected: boolean }[];
}
export interface LiveState {
  online: number;
  rooms: LiveRoom[];
  soloActive: number;
  onlineIds: string[];
}

export interface GameBridge {
  live(): Promise<LiveState | null>;
  closeRoom(code: string): Promise<{ ok: boolean; people: number }>;
  kick(accountId: string): Promise<{ ok: boolean; sockets: number }>;
  notice(): Promise<{ ok: boolean }>;
  /** ★ R178 — 도담 설정을 다시 읽으라고 알린다 */
  botSettings(): Promise<{ ok: boolean }>;
  /** ★ R181 — 솔로 그림왕 설정을 다시 읽어라 */
  drawSoloSettings(): Promise<{ ok: boolean }>;
  health(): Promise<boolean>;
}

export function makeGame(baseUrl: string, secret: string): GameBridge {
  const call = async (p: string, body?: unknown): Promise<Response | null> => {
    try {
      return await fetch(`${baseUrl}/internal/admin${p}`, {
        method: body === undefined ? 'GET' : 'POST',
        headers: { 'x-admin-internal': secret, 'content-type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(5000),
      });
    } catch {
      return null;
    }
  };
  return {
    async live() {
      const r = await call('/live');
      return r?.ok ? ((await r.json()) as LiveState) : null;
    },
    async closeRoom(code) {
      const r = await call('/close-room', { code });
      return r?.ok ? ((await r.json()) as { ok: boolean; people: number }) : { ok: false, people: 0 };
    },
    async kick(accountId) {
      const r = await call('/kick', { accountId });
      return r?.ok ? ((await r.json()) as { ok: boolean; sockets: number }) : { ok: false, sockets: 0 };
    },
    async notice() {
      const r = await call('/notice', {});
      return { ok: !!r?.ok };
    },
    async botSettings() {
      const r = await call('/bot-settings', {});
      return { ok: !!r?.ok };
    },
    async drawSoloSettings() {
      const r = await call('/drawsolo-settings', {});
      return { ok: !!r?.ok };
    },
    async health() {
      try {
        const r = await fetch(`${baseUrl}/healthz`, { signal: AbortSignal.timeout(3000) });
        return r.ok;
      } catch {
        return false;
      }
    },
  };
}
