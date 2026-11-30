// =============================================================================
// ★ R064 (D-264) — 브라우저에서 난 예외를 최근 5개만 기억한다(제보 device.errors 로 함께 간다).
//   "화면이 안 보여요" 같은 제보는 재현이 어렵다 — 그때 난 예외가 있으면 원인을 바로 본다.
// =============================================================================

const errors: string[] = [];

export function noteClientError(msg: string): void {
  errors.push(`${new Date().toISOString().slice(11, 19)} ${msg}`.slice(0, 200));
  if (errors.length > 5) errors.shift();
}

export function recentClientErrors(): string[] {
  return [...errors];
}

// -----------------------------------------------------------------------------
// ★★ R131 C-4 — 잡히지 않은 화면 오류는 서버로 한 줄 보낸다(서버 출력 `[client-error]` · journald 에 시각).
//   사람이 제보하지 않아도 찬종이 없는 사이의 화면 오류를 나중에 본다(scripts/activity-report 가 아니라 서버 로그).
//   한도: 이 화면(브라우저 탭)에서 분당 3번 · 같은 오류는 한 번만 · 본문 2KB 안(서버도 다시 막는다 · IP 한도).
// -----------------------------------------------------------------------------
declare const __BUILD__: string;
const sentKeys = new Set<string>();
const sentAt: number[] = [];
let screenName = 'unknown';

/** 지금 화면 이름(제보 맥락과 같은 값 — AppReport 가 알려 준다) */
export function setErrorScreen(name: string): void {
  screenName = name;
}

export function reportClientError(message: string, stack: string | undefined): void {
  try {
    const key = message.slice(0, 200);
    if (!key || sentKeys.has(key)) return;
    const now = Date.now();
    while (sentAt.length && now - sentAt[0]! > 60_000) sentAt.shift();
    if (sentAt.length >= 3) return;
    sentKeys.add(key);
    sentAt.push(now);
    const body = JSON.stringify({
      message: message.slice(0, 300),
      stack: (stack ?? '').split('\n').slice(0, 6).join('\n').slice(0, 1200),
      screen: screenName.slice(0, 40),
      build: typeof __BUILD__ === 'string' ? __BUILD__.slice(0, 40) : '',
      path: location.pathname.slice(0, 80),
    });
    void fetch('/api/reports/client-error', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
  } catch {
    /* 보고가 화면을 깨면 안 된다 */
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('error', (e) => {
    noteClientError(e.message || String(e.error));
    reportClientError(e.message || String(e.error), (e.error as Error | undefined)?.stack);
  });
  window.addEventListener('unhandledrejection', (e) => {
    const msg = `promise: ${String((e.reason as Error)?.message ?? e.reason)}`;
    noteClientError(msg);
    reportClientError(msg, (e.reason as Error | undefined)?.stack);
  });
}
