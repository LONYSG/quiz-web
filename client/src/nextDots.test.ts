// ★★★ R166 4 — 넘어감 점 = 셋 · 하나 1초(마지막 3초에 하나씩 꺼짐 · docs/27 §3 12-22)
import { describe, expect, it } from 'vitest';
import { NEXT_DOTS, NEXT_DOTS_WINDOW_MS, dotsLeft } from './NextDots.js';

describe('R166 next dots: one dot = one second', () => {
  it('셋 · 창 3초', () => {
    expect(NEXT_DOTS).toBe(3);
    expect(NEXT_DOTS_WINDOW_MS).toBe(3000);
  });
  it('3초 넘게 남으면 셋 다 켜짐 · 3→2→1→0 이 1초마다', () => {
    expect(dotsLeft(8000)).toBe(3);
    expect(dotsLeft(4000)).toBe(3);
    expect(dotsLeft(3000)).toBe(3);
    expect(dotsLeft(2001)).toBe(3);
    expect(dotsLeft(2000)).toBe(2);
    expect(dotsLeft(1001)).toBe(2);
    expect(dotsLeft(1000)).toBe(1);
    expect(dotsLeft(1)).toBe(1);
    expect(dotsLeft(0)).toBe(0);
    expect(dotsLeft(-50)).toBe(0);
  });
  it('켜진 점이 바뀌는 순간들 사이 = 1000ms', () => {
    const changes: number[] = [];
    let last = dotsLeft(3500);
    for (let ms = 3500; ms >= 0; ms -= 10) {
      const d = dotsLeft(ms);
      if (d !== last) changes.push(ms);
      last = d;
    }
    expect(changes).toEqual([2000, 1000, 0]);
  });
});
