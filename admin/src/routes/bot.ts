// =============================================================================
// ★★★ R178 — 도담 설정(game_settings 'bot'): 여는 범위 · 값 · 월 한도 · 모델 이름
//   검사는 게임 서버와 같은 함수(shared checkBotSettings) · 저장한 뒤 게임 서버에 "다시 읽어"라고 알린다(값은 안 보낸다 — DB 가 정본).
//   알림이 못 가도 저장은 된다 — 게임 서버는 봇을 넣을 때마다 DB 를 새로 읽는다.
// =============================================================================
import type express from 'express';
import { BOT_OPEN_LABEL, BOT_PRICE_UNIT_LABEL, BOT_SETTINGS_KEY, DEFAULT_BOT_SETTINGS, botCycleStart, checkBotSettings, type BotSettings } from '@quiz/shared';
import { BOT_SHUT_TEXT, type BotState } from '../alerts.js';
import { type Act, type Deps, UserError } from '../app.js';
import type { Db } from '../db.js';

const summaryOf = (s: BotSettings): string =>
  `캐치마인드 ${BOT_OPEN_LABEL[s.open]} · ${BOT_PRICE_UNIT_LABEL[s.priceUnit]} ${s.price}P · 주문 +${s.orderPrice}P · 라이어 ${BOT_OPEN_LABEL[s.liar.open]} · ${BOT_PRICE_UNIT_LABEL[s.liar.priceUnit]} ${s.liar.price}P · 주문 +${s.liar.orderPrice}P · 글 ${s.liar.voice} · 월 ${s.monthlyUsd}달러(${s.cycleDay}일부터) · 주문 칸 ${s.orders ? '켬' : '끔'} · ${s.models.talk} / ${s.models.sketch} / ${s.models.listen} · 말 따로 ${Object.entries(s.talkBy).filter(([, v]) => v).map(([k, v]) => `${k}=${v}`).join(' ') || '없음'} · 아껴 부르기 ${s.lean ? '켬' : '끔'}`;

/** ★ R180 — 게임 서버가 적어 둔 막힘 상태 */
export async function readBotState(db: Db): Promise<BotState | null> {
  const v = (await db.query<{ value: BotState }>(`SELECT value FROM game_settings WHERE key = 'bot_state'`)).rows[0]?.value;
  return v && typeof v === 'object' ? { why: typeof v.why === 'string' ? v.why : null, since: Number(v.since) || 0 } : null;
}

/** '나만'의 계정 — 아이디로 찾는다(회원 · 지인만). 빈칸 = 없음 */
export async function friendByLogin(db: Db, raw: unknown): Promise<string | null> {
  const login = String(raw ?? '').trim().toLowerCase();
  if (!login) return null;
  const a = (await db.query<{ id: string; is_friend: boolean }>(`SELECT id::text, is_friend FROM accounts WHERE login_id = $1`, [login])).rows[0];
  if (!a) throw new UserError('그 아이디의 계정이 없어요');
  if (!a.is_friend) throw new UserError('지인 계정만 정할 수 있어요');
  return a.id;
}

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

  // ★★★ R180 — 이번 달(크레딧이 새로 들어오는 날부터) 쓴 돈 · 게임 · 문제당 · 갈래별
  app.get('/api/bot/money', async (_req, res) => {
    const { settings } = await read();
    const from = botCycleStart(settings.cycleDay);
    const [kinds, games, state] = await Promise.all([
      db.query<{ kind: string; n: number; usd: number; prompt: string; cached: string }>(
        `SELECT kind, count(*)::int AS n, sum(usd)::float AS usd, sum(input + cache_write + cache_read)::text AS prompt, sum(cache_read)::text AS cached FROM bot_usage WHERE at >= to_timestamp($1 / 1000.0) GROUP BY kind ORDER BY sum(usd) DESC`,
        [from],
      ),
      db.query<{ games: number; played: number; usd: number; points: number }>(
        `SELECT count(*)::int AS games, coalesce(sum(g.played), 0)::int AS played, coalesce(sum(u.usd), 0)::float AS usd, coalesce(sum(g.charged), 0)::int AS points
           FROM bot_games g LEFT JOIN (SELECT game_id, sum(usd) AS usd FROM bot_usage WHERE game_id IS NOT NULL GROUP BY 1) u ON u.game_id = g.game_id
          WHERE g.at >= to_timestamp($1 / 1000.0)`,
        [from],
      ),
      readBotState(db),
    ]);
    const g = games.rows[0]!;
    res.json({
      from,
      cap: settings.monthlyUsd,
      usd: kinds.rows.reduce((n, k) => n + k.usd, 0),
      games: g.games,
      played: g.played,
      perQuestion: g.played > 0 ? g.usd / g.played : null,
      points: g.points,
      kinds: kinds.rows.map((k) => ({ kind: k.kind, n: k.n, usd: k.usd, cached: Number(k.prompt) > 0 ? Number(k.cached) / Number(k.prompt) : 0 })),
      shut: state?.why ? (BOT_SHUT_TEXT[state.why] ?? state.why) : null,
    });
  });

  app.post('/api/bot', async (req, res) => {
    const b = (req.body ?? {}) as Record<string, unknown>;
    const r = await act(req, '도담 설정', '도담', async () => {
      // 계정은 아이디로 받아 여기서 찾는다(회원 · 지인만 — 지인이 아니면 켜도 못 부른다)
      const ownerId = await friendByLogin(db, b.ownerLogin);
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
