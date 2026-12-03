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
