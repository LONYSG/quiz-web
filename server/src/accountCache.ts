// =============================================================================
// ★★ R136 B-8 — 계정별 메모리 캐시 지우기
//   기기 종류(rooms/registry) · 띠(solo/belts) · 공방 숨김 목록(gongbang/hides) · 이모지 보유(http/emojiRoutes)는
//   계정마다 메모리에 넣기만 하고 지우는 길이 없었다 → 오래 켠 서버에 지나간 사람 수만큼 쌓였다(gpt 점검 1b — 낮음).
//   · 소켓이 끊긴 뒤 IDLE(기본 30분) 동안 다시 안 붙고 방에도 없으면 그 계정의 칸을 전부 지운다.
//   · 다시 들어오면 되살아난다: 기기 = 접속 때 화면이 다시 알린다(client.device) · 띠 = 소켓 핸드셰이크가 읽는다 ·
//     숨김 = 목록을 볼 때(directory.watch · GET /api/gongbang/lists) 읽는다 · 이모지 = 쓸 때 DB 를 한 번 읽는다(60초 사본).
//   캐시마다 registerAccountCache 로 지우기 · 크기를 알린다(이 파일은 캐시를 모른다 — 서로 import 가 돌지 않게).
// =============================================================================

import { config } from './config.js';

interface CacheEntry {
  name: string;
  forget: (accountId: string) => void;
  size: () => number;
}

const caches: CacheEntry[] = [];
const timers = new Map<string, NodeJS.Timeout>();
let active: (accountId: string) => boolean = () => false;

/** 잰 값(봇 attack · /debug/sec) */
export const accountCacheStats = { forgot: 0 };

export function registerAccountCache(name: string, forget: (accountId: string) => void, size: () => number): void {
  caches.push({ name, forget, size });
}

/** 지금 쓰는 계정인가(소켓이 붙었거나 방에 있음) — socket/index 가 묶는다 */
export function bindAccountActive(fn: (accountId: string) => boolean): void {
  active = fn;
}

/** 소켓이 끊겼을 때(또는 소켓 없이 HTTP 로만 캐시를 채웠을 때) — IDLE 뒤 지운다 */
export function scheduleForget(accountId: string, ms = config.security.accountCacheIdleMs): void {
  cancelForget(accountId);
  const t = setTimeout(() => {
    timers.delete(accountId);
    // 그 사이 다시 붙었거나 아직 방에 있으면(끊긴 채 60초 · 일시정지) 한 번 더 기다린다
    if (active(accountId)) {
      scheduleForget(accountId, ms);
      return;
    }
    for (const c of caches) c.forget(accountId);
    accountCacheStats.forgot += 1;
  }, ms);
  t.unref();
  timers.set(accountId, t);
}

/** 다시 붙었을 때 */
export function cancelForget(accountId: string): void {
  const t = timers.get(accountId);
  if (t) {
    clearTimeout(t);
    timers.delete(accountId);
  }
}

/** 캐시마다 든 계정 수 + 기다리는 지우기 수 */
export function accountCacheSizes(): Record<string, number> {
  return { ...Object.fromEntries(caches.map((c) => [c.name, c.size()])), pendingForget: timers.size, forgot: accountCacheStats.forgot };
}
