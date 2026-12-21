// ★★★ R166 2-2 — 캐치 최근 색 = 서로 다른 색만 · 같은 색은 맨 앞으로
import { describe, expect, it } from 'vitest';
import { DRAW_PALETTE } from '@quiz/shared';
import { normHex, pushRecent, sameColor } from './drawRecent.js';

const P = DRAW_PALETTE;
const run = (cs: string[]) => cs.reduce<string[]>((l, c) => pushRecent(l, c, P), []);

describe('R166 draw recent colors', () => {
  it('꼴 맞춤', () => {
    expect(normHex('#ABC')).toBe('#aabbcc');
    expect(normHex('AABBCC')).toBe('#aabbcc');
    expect(normHex('#aAbBcC')).toBe('#aabbcc');
    expect(normHex('red')).toBeNull();
  });
  it('같은 색을 거듭 골라도 하나 · 맨 앞', () => {
    expect(run(['#123456', '#123456', '#123456', '#123456'])).toEqual(['#123456']);
    expect(run(['#123456', '#abcdef', '#123456'])).toEqual(['#123456', '#abcdef']);
  });
  it('대소문자 · #rgb 꼴 차이도 같은 색', () => {
    expect(run(['#aabbcc', '#ABC', '#AABBCC'])).toEqual(['#aabbcc']);
  });
  it('눈으로 못 가르는 차이(±6)는 같은 색 · 넘으면 다른 색', () => {
    expect(sameColor('#3a7bd5', '#3a7bd6')).toBe(true);
    expect(sameColor('#3a7bd5', '#407bd5')).toBe(true);
    expect(sameColor('#3a7bd5', '#417bd5')).toBe(false);
    expect(run(['#3a7bd5', '#3a7bd6', '#3b7cd7', '#3c7dd8'])).toHaveLength(1);
  });
  it('팔레트 12색은 안 넣음 · 대문자 팔레트도', () => {
    expect(run(['#E5383B', '#111111'])).toEqual([]);
  });
  it('최대 4 · 서로 다름', () => {
    const l = run(['#100000', '#200000', '#300000', '#400000', '#500000', '#300000']);
    expect(l).toEqual(['#300000', '#500000', '#400000', '#200000']);
    expect(new Set(l).size).toBe(l.length);
  });
});
