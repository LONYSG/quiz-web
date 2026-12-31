// =============================================================================
// ★★★ R178 — 도담 설정(game_settings 'bot'): 여는 범위 · 값 · 월 한도 · 모델 이름
//   검사는 게임 서버와 같은 함수(shared checkBotSettings) · 저장한 뒤 게임 서버에 "다시 읽어"라고 알린다(값은 안 보낸다 — DB 가 정본).
//   알림이 못 가도 저장은 된다 — 게임 서버는 봇을 넣을 때마다 DB 를 새로 읽는다.
// =============================================================================
import type express from 'express';
import { BOT_OPEN_LABEL, BOT_PRICE_UNIT_LABEL, BOT_SETTINGS_KEY, DEFAULT_BOT_SETTINGS, checkBotSettings, type BotSettings } from '@quiz/shared';
import { type Act, type Deps, UserError } from '../app.js';

const summaryOf = (s: BotSettings): string =>
  `${BOT_OPEN_LABEL[s.open]} · ${BOT_PRICE_UNIT_LABEL[s.priceUnit]} ${s.price}P · 주문 +${s.orderPrice}P · 월 ${s.monthlyUsd}달러 · ${s.models.talk} / ${s.models.sketch} / ${s.models.listen}`;

export function botRoutes(app: express.Express, d: Deps, act: Act): void {
  const { db, game } = d;
  const read = async (): Promise<{ settings: BotSettings; broken: boolean }> => {
    const raw = (await db.query<{ value: unknown }>(`SELECT value FROM game_settings WHERE key = $1`, [BOT_SETTINGS_KEY])).rows[0]?.value;
    if (raw === undefined) return { settings: DEFAULT_BOT_SETTINGS, broken: false };
    const c = checkBotSettings(raw);
    return c.ok ? { settings: c.value, broken: false } : { settings: DEFAULT_BOT_SETTINGS, broken: true };
  };

  app.get('/api/bot', async (_req, res) => {
    const r = await read();
    const owner = r.settings.ownerId ? (await db.query<{ login_id: string; nickname: string }>(`SELECT login_id, nickname FROM accounts WHERE id = $1`, [r.settings.ownerId])).rows[0] : undefined;
    res.json({ ...r, ownerLogin: owner?.login_id ?? '', ownerNickname: owner?.nickname ?? null });
  });

  app.post('/api/bot', async (req, res) => {
    const b = (req.body ?? {}) as Record<string, unknown>;
    const r = await act(req, '도담 설정', '도담', async () => {
      // 계정은 아이디로 받아 여기서 찾는다(회원 · 지인만 — 지인이 아니면 켜도 못 부른다)
      const login = String(b.ownerLogin ?? '').trim().toLowerCase();
      let ownerId: string | null = null;
      if (login) {
        const a = (await db.query<{ id: string; is_friend: boolean }>(`SELECT id::text, is_friend FROM accounts WHERE login_id = $1`, [login])).rows[0];
        if (!a) throw new UserError('그 아이디의 계정이 없어요');
        if (!a.is_friend) throw new UserError('지인 계정만 정할 수 있어요');
        ownerId = a.id;
      }
      const c = checkBotSettings({ ...b, ownerId });
      if (!c.ok) throw new UserError(c.message);
      const before = await read();
      await db.query(
        `INSERT INTO game_settings (key, value) VALUES ($1, $2::jsonb) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
        [BOT_SETTINGS_KEY, JSON.stringify(c.value)],
      );
      const told = await game.botSettings();
      return {
        summary: `${summaryOf(before.settings)} → ${summaryOf(c.value)}${told.ok ? '' : ' · 게임 서버에 못 알림'}`,
        result: { ok: true, message: told.ok ? '저장했어요' : '저장했어요. 게임 서버가 답하지 않아 화면에는 늦게 바뀌어요' },
      };
    });
    res.json(r);
  });
}
