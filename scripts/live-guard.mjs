// =============================================================================
// ★★ R131 D-2 — 작업 PC 에서 실 서버(3000 · 터널)를 켜지 않는다
//
//   2026-11-30 16:19 부터 실 서버는 서버 노트북(우분투 · systemd · cloudflared)이다(docs/25 12절).
//   작업 PC 에서 옛 방식(play.mjs · ops.bat 1~3 · dev-tunnel)으로 켜면 같은 주소(quizdojang.com)를 두 곳이 잡거나,
//   11-30 16:05 에 멈춘 옛 DB 사본으로 실 사용자를 받게 된다 → 켜지 않고 안내만 하고 끝낸다.
//   ★ 일부러 되돌릴 때만(노트북이 죽었을 때 — 서버PC-운영.md 5절): `--i-am-fallback` 을 붙이거나 환경 QUIZ_FALLBACK=1.
//   ★ 개발 서버(3001 · npm run dev) · 검사용 켜기(PORT=3100 … play.mjs --no-tunnel)는 그대로 된다.
// =============================================================================

export const LIVE_MOVED_MESSAGE = '실 서버는 서버 노트북에 있습니다 — 설계 창에 말씀하세요(docs/25 12절). 작업 PC 에서는 켜지 않습니다.';
export const FALLBACK_FLAG = '--i-am-fallback';

/** 되돌리기 스위치가 켜졌나 */
export function isFallback(argv = process.argv.slice(2), env = process.env) {
  return argv.includes(FALLBACK_FLAG) || env.QUIZ_FALLBACK === '1';
}

/**
 * 실 서버 켜기를 막을까 — 막으면 안내 글, 아니면 null.
 * @param {{ port: string, argv?: string[], env?: Record<string,string|undefined>, named?: boolean }} o
 *   port = 켜려는 포트 · named = 고정 주소(이름 붙인 터널)로 여는가
 */
export function liveStartRefusal({ port, argv = process.argv.slice(2), env = process.env, named = false }) {
  if (isFallback(argv, env)) return null;
  if (String(port) === '3000' || named) return LIVE_MOVED_MESSAGE;
  return null;
}

/** 막았을 때 창에 보이는 글(되돌리는 법 한 줄 포함) */
export function refusalText(msg) {
  return [
    '',
    `  ★ ${msg}`,
    `    (노트북이 죽어 작업 PC 로 되돌릴 때만: node scripts/play.mjs ${FALLBACK_FLAG} — 서버PC-운영.md 5절)`,
    '',
  ].join('\n');
}
