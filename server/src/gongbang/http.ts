// =============================================================================
// ★★★ R125 B1 — 공방 목록 세 종류를 HTTP 로 한 번(앱이 켜질 때 계정과 같이 받는다 → PC 로비의 목록 칸 · 모바일 목록 화면이 첫 그림부터 다 그려짐).
//   소켓 directory.peek 과 같은 값(가린 사람 방 빼기 포함) · 그 뒤 바뀌는 것은 소켓 구독(directory.watch)이 그대로 보낸다.
// =============================================================================

import { safeRouter } from '../http/safe.js';
import { ROOM_KINDS } from '@quiz/shared';
import { config } from '../config.js';
import { readSessionToken, resolveSession } from '../auth/session.js';
import { siteOf } from '../site.js';
import { buildList } from './index.js';
import { loadHides } from './hides.js';
import { scheduleForget } from '../accountCache.js';

export const gongbangRouter = safeRouter();

gongbangRouter.get('/lists', async (req, res) => {
  if (!config.gongbang) return void res.status(404).json({ ok: false });
  const session = await resolveSession(readSessionToken(req.headers.cookie));
  if (!session) return void res.status(401).json({ ok: false });
  const site = siteOf(req);
  const hide = await loadHides(session.accountId);
  // ★★ R136 B-8 — 소켓 없이 목록만 부른 계정도 쌓이지 않게(붙어 있으면 지우기 때 건너뛴다)
  scheduleForget(session.accountId);
  const lists = Object.fromEntries(ROOM_KINDS.map((k) => [k, buildList(site, k, session.accountId, hide)]));
  res.setHeader('Cache-Control', 'no-store');
  res.json({ ok: true, lists });
});
