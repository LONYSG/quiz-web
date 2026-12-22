import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isDbOutage, settlePersists, trackPersist, withDbRetry } from './retry.js';

const err = (code?: string, message = 'x') => Object.assign(new Error(message), code ? { code } : {});
describe('R168 DB 다시 쓰기', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());
  it('연결 탓 오류만 다시 한다', () => {
    for (const e of [err('ECONNREFUSED'), err('57P01'), err('08006'), err('53300'), err(undefined, 'Connection terminated unexpectedly'), err(undefined, 'timeout exceeded when trying to connect')]) expect(isDbOutage(e)).toBe(true);
    for (const e of [err('23505'), err('23503'), err('42703'), err(undefined, 'boom'), null]) expect(isDbOutage(e)).toBe(false);
  });
  it('끊겼다 돌아오면 한 번만 써진다 · 제약 위반은 곧바로 던진다', async () => {
    let n = 0;
    const p = withDbRetry(async () => {
      n += 1;
      if (n < 3) throw err('ECONNREFUSED');
      return 'ok';
    });
    await vi.advanceTimersByTimeAsync(3000);
    expect(await p).toBe('ok');
    expect(n).toBe(3);
    await expect(withDbRetry(async () => Promise.reject(err('23505')))).rejects.toThrow();
  });
  it('꺼질 때 쓰는 중인 것을 기다린다 · 정한 시간까지만', async () => {
    let done = false;
    void trackPersist(new Promise<void>((r) => setTimeout(() => ((done = true), r()), 800)));
    const a = settlePersists(5000);
    await vi.advanceTimersByTimeAsync(900);
    expect(await a).toBe(0);
    expect(done).toBe(true);
    void trackPersist(new Promise(() => undefined));
    const b = settlePersists(1000);
    await vi.advanceTimersByTimeAsync(1100);
    expect(await b).toBe(1);
  });
});
