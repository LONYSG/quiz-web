// ★★★ R138 — 찬종 12-03 피드백 단위 테스트(E · H · I-3 · K · L · M …)
import { describe, expect, it } from 'vitest';
import { quizMinigamesOn } from './minigame.js';

describe('R138 E — 미니게임은 퀴즈 방식에서만', () => {
  it('퀴즈 + 켬 = 켬 · 다른 방식은 저장 값과 상관없이 꺼짐', () => {
    expect(quizMinigamesOn({ mode: 'quiz', minigames: true })).toBe(true);
    expect(quizMinigamesOn({ mode: 'quiz', minigames: false })).toBe(false);
    for (const mode of ['song', 'draw', 'liar', 'minigame']) expect(quizMinigamesOn({ mode, minigames: true })).toBe(false);
    // 옛 설정(mode 없음) = 퀴즈
    expect(quizMinigamesOn({ minigames: true })).toBe(true);
  });
});

import { minigameReward } from './minigame.js';
describe('R138 H — 미니게임 보상 최대 2', () => {
  it('2명: 1위 2 · 3명 이상: 1위 2 · 2위 1 · 혼자 0', () => {
    expect([1, 2].map((r) => minigameReward(r, 2))).toEqual([2, 0]);
    for (const n of [3, 4, 5, 8]) expect([1, 2, 3, 4].map((r) => minigameReward(r, n))).toEqual([2, 1, 0, 0]);
    expect(minigameReward(1, 1)).toBe(0);
    for (let n = 1; n <= 10; n += 1) for (let r = 1; r <= n; r += 1) expect(minigameReward(r, n)).toBeLessThanOrEqual(2);
  });
});
