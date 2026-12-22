// =============================================================================
// ★★★ R168 — DB 가 잠깐 끊겼을 때 사람의 기록 · 포인트 쓰기를 버리지 않고 다시 한다
//   · 다시 하는 것은 연결 탓 오류뿐(끊김 · 시간 초과 · DB 다시 켜는 중) — 제약 위반 같은 것은 다시 해도 같으니 곧바로 던진다
//   · 부르는 쓰기는 두 번 해도 한 번과 같아야 한다(ON CONFLICT · 덮어쓰기)
//   · 서버가 꺼질 때는 settlePersists 가 아직 안 끝난 쓰기를 기다린다(기다리지 않으면 풀이 닫히며 사라진다)
// =============================================================================

export const RETRY_DELAYS_MS: readonly number[] = [500, 2_000, 5_000, 10_000, 20_000, 30_000, 60_000];

/** 연결 탓 오류인가 — SQLSTATE 08(연결) · 57P(관리자가 끔) · 53(자원) · 상태 코드가 없는 것(ECONNREFUSED · 풀 시간 초과) */
export function isDbOutage(err: unknown): boolean {
  const code = (err as { code?: unknown } | null)?.code;
  if (typeof code === 'string' && /^[0-9A-Z]{5}$/.test(code)) return /^(08|57P|53)/.test(code);
  if (typeof code === 'string') return /^(ECONN|ETIMEDOUT|EPIPE|EHOST|ENET|ENOTFOUND|EAI_)/.test(code);
  return /connection|timeout|terminat/i.test(String((err as Error | null)?.message ?? ''));
}

export async function withDbRetry<T>(job: () => Promise<T>, delays: readonly number[] = RETRY_DELAYS_MS): Promise<T> {
  for (let i = 0; ; i += 1) {
    try {
      return await job();
    } catch (err) {
      if (i >= delays.length || !isDbOutage(err)) throw err;
      await new Promise((r) => setTimeout(r, delays[i]));
    }
  }
}

const pending = new Set<Promise<unknown>>();

/** 끝날 때까지 기억해 둔다(서버가 꺼질 때 기다릴 것) — 오류는 부르는 쪽이 이미 다룬 약속이어야 한다 */
export function trackPersist<T>(p: Promise<T>): Promise<T> {
  pending.add(p);
  const done = () => void pending.delete(p);
  p.then(done, done);
  return p;
}

/** 아직 안 끝난 쓰기를 기다린다 — 남은 수(0 = 다 끝남) */
export async function settlePersists(maxMs: number): Promise<number> {
  const until = Date.now() + maxMs;
  while (pending.size > 0) {
    const left = until - Date.now();
    if (left <= 0) break;
    let t: ReturnType<typeof setTimeout> | undefined;
    await Promise.race([Promise.allSettled([...pending]), new Promise((r) => (t = setTimeout(r, left)))]);
    clearTimeout(t);
  }
  return pending.size;
}
