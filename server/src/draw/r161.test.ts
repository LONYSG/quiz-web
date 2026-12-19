// ★★★ R161 2-3 — 그리기 순서: 앞 바퀴에서 일찍 그린 사람일수록 새 바퀴 앞자리 확률 ↑(강제 아님)
import { describe, expect, it } from 'vitest';
import { drawLapOrder, drawLapWeight } from '@quiz/shared';
import { drawTurn } from './engine.js';

/** 씨앗 고정 난수(mulberry32) → rnd(n) = 0 ~ n-1 */
function seeded(seed: number): (n: number) => number {
  let a = seed >>> 0;
  return (n: number) => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    const f = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    return Math.floor(f * n);
  };
}

describe('R161 2-3 그리기 순서 무게', () => {
  it('무게 = 앞 바퀴 첫 3 → 끝 1 · 안 그린 사람 3 · 첫 바퀴 1', () => {
    const prev = ['a', 'b', 'c', 'd', 'e'];
    expect(drawLapWeight('a', prev)).toBe(3);
    expect(drawLapWeight('c', prev)).toBe(2);
    expect(drawLapWeight('e', prev)).toBe(1);
    expect(drawLapWeight('z', prev)).toBe(3);
    expect(drawLapWeight('a', null)).toBe(1);
    expect(drawLapWeight('a', ['a'])).toBe(3);
  });

  const table: string[] = ['| 인원 | 앞 바퀴 첫 사람 → 새 바퀴 앞 절반 | 앞 바퀴 끝 사람 → 앞 절반 | 고르게 섞을 때(견줌) |', '|---|---|---|---|'];
  for (const n of [4, 6, 10]) {
    it(`${n}명 — 10만 번: 첫 사람 쪽이 뚜렷이 높고(65~75%) 끝 사람도 0 아님 · 한 바퀴 한 번 · 연달아 0`, () => {
      const people = Array.from({ length: n }, (_, i) => `p${i}`);
      const rnd = seeded(161 + n);
      const T = 100_000;
      const half = Math.floor(n / 2);
      let first = 0;
      let last = 0;
      let uniFirst = 0;
      let prev = drawLapOrder(people, null, rnd);
      for (let t = 0; t < T; t += 1) {
        const o = drawLapOrder(people, prev.at(-1)!, rnd, prev);
        expect(o.length).toBe(n);
        expect(new Set(o).size).toBe(n);
        expect(o[0]).not.toBe(prev.at(-1));
        if (o.indexOf(prev[0]!) < half) first += 1;
        if (o.indexOf(prev.at(-1)!) < half) last += 1;
        const u = drawLapOrder(people, prev.at(-1)!, rnd);
        if (u.indexOf(prev[0]!) < half) uniFirst += 1;
        prev = o;
      }
      const pf = first / T;
      const pl = last / T;
      table.push(`| ${n} | ${(pf * 100).toFixed(1)}% | ${(pl * 100).toFixed(1)}% | ${((uniFirst / T) * 100).toFixed(1)}% |`);
      expect(pf).toBeGreaterThan(0.65);
      expect(pf).toBeLessThan(0.75);
      expect(pl).toBeGreaterThan(0.1);
      expect(pf - pl).toBeGreaterThan(0.3);
    });
  }
  it('표', () => {
    console.log(`[R161 2-3]\n${table.join('\n')}`);
  });

  it('엔진 길(drawTurn) — 2명 방 · 도중 나감/들어옴에서 죽지 않음 · 중간에 온 사람은 다음 바퀴부터 · 연달아 0', () => {
    const rnd = seeded(7);
    const run = { lap: [] as string[], lastDrawer: null as string | null, lapDrawn: [] as string[] };
    let parts = ['a', 'b'];
    const seq: string[] = [];
    for (let i = 0; i < 400; i += 1) {
      if (i === 50) parts = ['a', 'b', 'c']; // c 들어옴
      if (i === 120) parts = ['a', 'c']; // b 나감
      if (i === 200) parts = ['a', 'b', 'c', 'd'];
      if (i === 300) parts = ['d'];
      const peek = drawTurn(run, parts, false, rnd);
      const who = drawTurn(run, parts, true, rnd);
      expect(who).toBe(peek);
      expect(parts).toContain(who);
      if (parts.length > 1 && seq.length) expect(who).not.toBe(seq.at(-1));
      run.lastDrawer = who;
      seq.push(who!);
    }
    // 중간에 온 사람은 남은 바퀴에 끼지 않는다
    const r2 = { lap: ['b'], lastDrawer: 'a', lapDrawn: ['a'] };
    expect(drawTurn(r2, ['a', 'b', 'c'], true, rnd)).toBe('b');
    r2.lastDrawer = 'b';
    const nx = drawTurn(r2, ['a', 'b', 'c'], true, rnd);
    expect(nx).not.toBe('b');
    expect(drawTurn({ lap: [], lastDrawer: null }, [], true, rnd)).toBeNull();
  });
});
