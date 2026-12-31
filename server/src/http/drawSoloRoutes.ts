// ★★★ R181 — GET /api/drawsolo/me → 열려 있나 · 내 최고 점수 · 통과한 낱말 수 · 이어 할 판(시작 화면 · 로비). 로그인만 · 혼자 하기(SOLO)가 꺼져 있으면 404
import { drawSoloAllowed, type DrawSoloMe } from '@quiz/shared';
import { readSessionToken, resolveSession } from '../auth/session.js';
import { config } from '../config.js';
import { readDrawSoloMe } from '../drawsolo/db.js';
import { drawSoloOpenRun } from '../drawsolo/engine.js';
import { drawJudge } from '../drawsolo/judge.js';
import { drawSoloSettings } from '../drawsolo/settings.js';
import { safeRouter } from './safe.js';

export const drawSoloRouter = safeRouter();

drawSoloRouter.get('/me', async (req, res) => {
  if (!config.solo) return void res.status(404).json({ ok: false });
  const session = await resolveSession(readSessionToken(req.headers.cookie));
  if (!session) return void res.status(401).json({ ok: false });
  const s = drawSoloSettings();
  const view: DrawSoloMe = {
    open: drawJudge() !== null && drawSoloAllowed(s, { accountId: session.accountId, isFriend: session.isFriend, isGuest: session.isGuest }),
    ...(await readDrawSoloMe(session.accountId)),
    running: await drawSoloOpenRun(session.accountId),
    rules: { lives: s.lives, bonus: s.bonus, bonusPct: s.bonusPct },
  };
  res.setHeader('Cache-Control', 'no-store');
  res.json({ ok: true, ...view });
});
