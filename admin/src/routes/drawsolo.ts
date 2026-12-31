// =============================================================================
// ★★★ R181 — 솔로 그림왕 설정(game_settings 'drawsolo') · 이번 달 숫자. 돈은 도담과 한 장부 · 한 한도(routes/bot.ts — 갈래 "그림왕")
// =============================================================================
import type express from 'express';
import { DEFAULT_DRAW_SOLO, DRAW_SOLO_OPEN_LABEL, DRAW_SOLO_SETTINGS_KEY, checkDrawSolo, type DrawSoloSettings } from '@quiz/shared';
import { type Act, type Deps, UserError } from '../app.js';
import { friendByLogin } from './bot.js';

const summaryOf = (s: DrawSoloSettings): string =>
  `${DRAW_SOLO_OPEN_LABEL[s.open]} · 목숨 ${s.lives} · 단계마다 ${s.need}장 · ${s.seconds.join('/')}초 · 점수 ${s.pass}+${s.bonus}(${s.bonusPct}%) · 변경 ${s.changePrice}P×${s.changeMax} · 시간 ${s.timePrice}P×${s.timeMax}(+${s.timeSec}초) · ${s.model}`;

export function drawSoloRoutes(app: express.Express, d: Deps, act: Act): void {
  const { db, game } = d;
  const read = async (): Promise<{ settings: DrawSoloSettings; broken: boolean }> => {
    const raw = (await db.query<{ value: unknown }>(`SELECT value FROM game_settings WHERE key = $1`, [DRAW_SOLO_SETTINGS_KEY])).rows[0]?.value;
    if (raw === undefined) return { settings: DEFAULT_DRAW_SOLO, broken: false };
    const c = checkDrawSolo(raw);
    return c.ok ? { settings: c.value, broken: false } : { settings: DEFAULT_DRAW_SOLO, broken: true };
  };

  app.get('/api/drawsolo', async (_req, res) => {
    const r = await read();
    const [owner, week] = await Promise.all([
      r.settings.ownerId ? db.query<{ login_id: string }>(`SELECT login_id FROM accounts WHERE id = $1`, [r.settings.ownerId]) : null,
      db.query<{ runs: number; people: number; pics: number; passed: number; usd: number }>(
        `SELECT count(DISTINCT r.id)::int AS runs, count(DISTINCT r.account_id)::int AS people, count(p.id)::int AS pics, count(p.id) FILTER (WHERE p.pass)::int AS passed, coalesce(sum(p.usd), 0)::float AS usd
           FROM drawsolo_runs r LEFT JOIN drawsolo_pics p ON p.run_id = r.id AND p.why IS DISTINCT FROM 'void' WHERE r.started_at >= now() - interval '7 days'`,
      ),
    ]);
    res.json({ ...r, ownerLogin: owner?.rows[0]?.login_id ?? '', week: week.rows[0] });
  });

  app.post('/api/drawsolo', async (req, res) => {
    const b = (req.body ?? {}) as Record<string, unknown>;
    const r = await act(req, '그림왕 설정', '그림왕', async () => {
      const c = checkDrawSolo({ ...b, ownerId: await friendByLogin(db, b.ownerLogin) });
      if (!c.ok) throw new UserError(c.message);
      const before = await read();
      await db.query(`INSERT INTO game_settings (key, value) VALUES ($1, $2::jsonb) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`, [DRAW_SOLO_SETTINGS_KEY, JSON.stringify(c.value)]);
      const told = await game.drawSoloSettings();
      return {
        summary: `${summaryOf(before.settings)} → ${summaryOf(c.value)}${told.ok ? '' : ' · 게임 서버에 못 알림'}`,
        result: { ok: true, message: told.ok ? '저장했어요. 다음 판부터 먹어요' : '저장했어요. 게임 서버가 답하지 않아 화면에는 늦게 바뀌어요' },
      };
    });
    res.json(r);
  });
}
