// ★★★ R142 D7 — 블랙잭 한 게임 = 3판(판마다 새 덱 · 1장 시작) · 정보 rounds 3
import { describe, expect, it } from 'vitest';
import { BJ_ROUNDS, minigameInfo } from '@quiz/shared';
import { MINIGAME_DEFS } from './defs.js';

const bj = MINIGAME_DEFS.blackjack;
describe('R142 블랙잭 3판', () => {
  it('판 셋 · 판마다 다른 덱 · 모두 1장 시작 · itemKey 1~3', () => {
    expect(BJ_ROUNDS).toBe(3);
    expect(minigameInfo('blackjack').rounds).toBe(3);
    const specs = bj.buildRounds(42, { participants: ['a', 'b'], quiz: null, now: 0 })!;
    expect(specs.map((s) => s.itemKey)).toEqual(['blackjack-1', 'blackjack-2', 'blackjack-3']);
    const decks = specs.map((s) => (s.secret as { deck: string[] }).deck.join(','));
    expect(new Set(decks).size).toBe(3);
    for (const s of specs) expect(Object.values((s.secret as { hands: Record<string, string[]> }).hands).map((h) => h.length)).toEqual([1, 1]);
  });
});
