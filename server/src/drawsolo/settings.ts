// =============================================================================
// ★★★ R181 — 솔로 그림왕 설정(game_settings 'drawsolo')의 메모리 사본 — 도담 설정(bot/settings.ts)과 같은 규칙:
//   켤 때 한 번 · 관리 페이지가 바꾸면 안쪽 API 로 다시 · 새 판을 열 때는 늘 DB 를 새로 읽는다. 줄이 없거나 못 읽거나 꼴이 틀리면 꺼짐.
//   판은 시작할 때의 숫자를 들고 간다 → 하는 중인 판에는 영향이 없다.
// =============================================================================

import { DEFAULT_DRAW_SOLO, DRAW_SOLO_SETTINGS_KEY, checkDrawSolo, type DrawSoloSettings } from '@quiz/shared';
import { query } from '../db/pool.js';
import { logError } from '../log.js';

const OFF: DrawSoloSettings = { ...DEFAULT_DRAW_SOLO, open: 'off' };
let current: DrawSoloSettings = OFF;
let asked = 0;
let answered = 0;
export const drawSoloSettings = (): DrawSoloSettings => current;

/** DB 에서 다시 읽는다 — 던지지 않는다 */
export async function reloadDrawSolo(): Promise<DrawSoloSettings> {
  const n = (asked += 1);
  let next = OFF;
  try {
    const raw = (await query<{ value: unknown }>(`SELECT value FROM game_settings WHERE key = $1`, [DRAW_SOLO_SETTINGS_KEY])).rows[0]?.value;
    if (raw !== undefined) {
      const c = checkDrawSolo(raw);
      if (c.ok) next = c.value;
      else logError('drawsolo', '설정 꼴이 틀려 꺼짐으로 본다', new Error(c.message));
    }
  } catch (err) {
    logError('drawsolo', '설정을 못 읽어 꺼짐으로 본다', err);
  }
  if (n < answered) return current; // 먼저 보낸 읽기의 답이 늦게 왔다
  answered = n;
  return (current = next);
}
