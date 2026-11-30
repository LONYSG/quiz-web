// =============================================================================
// ★★ R131 C-2 — 서버 출력 줄 꼴 하나: `[갈래] 무엇 key=value …`
//
//   실 서버(노트북)는 표준 출력을 journald 가 받아 시각을 붙인다(보관 1GB · 180일 · docs/25 12절).
//   grep 하기 쉽게: 갈래는 대괄호 · 값은 key=value(빈칸이 있으면 따옴표).
//   오류 줄은 스택을 붙인다(앞 12줄 · 들여쓰기). 같은 오류가 되풀이되면 1분에 한 번만 찍고 나머지는 센다
//   → 다음 줄(또는 1분 뒤 정리)에 "되풀이 n번" 으로.
//   ★ 기존 줄을 다 바꾸지 않는다 — 새 줄과 오류 줄만 이 꼴로(R131 지시 C-2).
// =============================================================================

type Kv = Record<string, string | number | boolean | null | undefined>;

const REPEAT_WINDOW_MS = 60_000;
const STACK_LINES = 12;

function fmtValue(v: string | number | boolean | null | undefined): string {
  if (v === null || v === undefined) return '-';
  const s = String(v).replace(/[\r\n]+/g, ' ');
  return /[\s"=]/.test(s) || s === '' ? JSON.stringify(s) : s;
}

export function kvText(kv: Kv | undefined): string {
  if (!kv) return '';
  const parts = Object.entries(kv).map(([k, v]) => `${k}=${fmtValue(v)}`);
  return parts.length ? ` ${parts.join(' ')}` : '';
}

/** 한 줄(정보) */
export function logLine(tag: string, what: string, kv?: Kv): void {
  console.log(`[${tag}] ${what}${kvText(kv)}`);
}

/** 한 줄(주의) */
export function logWarn(tag: string, what: string, kv?: Kv): void {
  console.warn(`[${tag}] ${what}${kvText(kv)}`);
}

/** 스택 앞부분(들여쓰기) — Error 가 아니면 빈 문자열 */
export function stackText(err: unknown, lines = STACK_LINES): string {
  const stack = err instanceof Error ? err.stack : undefined;
  if (!stack) return '';
  return stack
    .split('\n')
    .slice(1, 1 + lines)
    .map((l) => `    ${l.trim()}`)
    .join('\n');
}

export function errMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  return typeof err === 'string' ? err : JSON.stringify(err) ?? String(err);
}

interface Seen {
  at: number;
  suppressed: number;
  head: string;
}
const seen = new Map<string, Seen>();
let flushTimer: NodeJS.Timeout | null = null;

function scheduleFlush(): void {
  if (flushTimer) return;
  flushTimer = setInterval(flushRepeats, REPEAT_WINDOW_MS);
  flushTimer.unref();
}

/** 1분이 지난 되풀이 묶음을 "되풀이 n번" 한 줄로 정리한다(검사가 직접 부른다) */
export function flushRepeats(now = Date.now()): void {
  for (const [key, s] of seen) {
    if (now - s.at < REPEAT_WINDOW_MS) continue;
    if (s.suppressed > 0) console.error(`${s.head} 되풀이=${s.suppressed} (지난 1분 · 같은 줄은 숨김)`);
    seen.delete(key);
  }
  if (seen.size === 0 && flushTimer) {
    clearInterval(flushTimer);
    flushTimer = null;
  }
}

/**
 * 오류 한 줄 + 스택. 같은 (갈래 · 무엇 · 메시지)가 1분 안에 다시 오면 찍지 않고 센다.
 * @returns 찍었으면 true(검사용)
 */
export function logError(tag: string, what: string, err: unknown, kv?: Kv, now = Date.now()): boolean {
  const msg = errMessage(err);
  const head = `[${tag}] ★ ${what}`;
  const key = `${head}|${msg}`;
  const s = seen.get(key);
  if (s && now - s.at < REPEAT_WINDOW_MS) {
    s.suppressed += 1;
    return false;
  }
  const more = s && s.suppressed > 0 ? ` 되풀이=${s.suppressed}(지난 1분)` : '';
  seen.set(key, { at: now, suppressed: 0, head });
  scheduleFlush();
  const stack = stackText(err);
  console.error(`${head}${kvText({ ...kv, err: msg })}${more}${stack ? `\n${stack}` : ''}`);
  return true;
}

/** 검사용 — 되풀이 기억을 비운다 */
export function resetLogRepeats(): void {
  seen.clear();
}

/**
 * ★ R131 C-2 — 예전 오류 줄(`console.error('[갈래] 무엇:', err.message)`)을 그대로 두고 스택 · 되풀이 묶기만 더한다.
 *   head = 예전 앞머리 그대로('[game] ★ 판 기록 실패:') — 끝의 ':' 는 뗀다.
 */
export function logErr(head: string, err: unknown): void {
  const m = /^\[([^\]]+)\]\s*(.*?):?\s*$/.exec(head);
  if (m) logError(m[1]!, m[2]!.replace(/^★+\s*/, ''), err);
  else logError('server', head.replace(/:\s*$/, ''), err);
}
