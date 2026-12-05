// ★★★ R141 E — 블랙잭: 내 카드 1장 · 딜러 1장(+ 뒷면)으로 시작 · 둘째 장부터 내가 뽑는다(찬종 12-06 "처음부터 뽑아야 뽑는 맛")
import { describe, expect, it } from 'vitest';
import { BJ_START_CARDS, minigameInfo } from '@quiz/shared';
import { MINIGAME_DEFS, type RoundSpec } from './defs.js';

const bj = MINIGAME_DEFS.blackjack;
const ctx = (who: string, ms = 1000) => ({ serverElapsedMs: ms, prev: undefined, accountId: who });
const secretOf = (s: RoundSpec) => s.secret as unknown as { deck: string[]; ptr: number; dealer: string[]; hands: Record<string, string[]> };
const statusOf = (s: RoundSpec) => s.params.status as Record<string, string>;

describe('R141 블랙잭 시작 = 1장', () => {
  it('설명 글 한 줄 · 판 위 안내 줄(rule) 없음', () => {
    expect(minigameInfo('blackjack').oneLine).toBe('21에 가깝게! 넘으면 져요');
    const [spec] = bj.buildRounds(7, { participants: ['a', 'b'], quiz: null, now: 0 })!;
    expect(spec!.params.rule).toBeUndefined();
  });
  it('모두 1장 · 딜러 2장(1장 공개) · 모두 뽑는 중', () => {
    for (const seed of [1, 2, 3, 99, 12345]) {
      const [spec] = bj.buildRounds(seed, { participants: ['a', 'b', 'c'], quiz: null, now: 0 })!;
      const sec = secretOf(spec!);
      expect(BJ_START_CARDS).toBe(1);
      expect(Object.values(sec.hands).map((h) => h.length)).toEqual([1, 1, 1]);
      expect(sec.dealer).toHaveLength(2);
      expect(spec!.params.dealerUp).toBe(sec.dealer[0]);
      expect(Object.values(statusOf(spec!))).toEqual(['playing', 'playing', 'playing']);
      // 판 중 화면에 내 손만(1장)
      expect(bj.privateFor!(spec!, 'a', 0)).toEqual({ hand: sec.hands.a });
    }
  });
  it('첫 [한 장 더]로 두 장 21 = 블랙잭(상태 · 점수 2)', () => {
    const [spec] = bj.buildRounds(5, { participants: ['a'], quiz: null, now: 0 })!;
    const sec = secretOf(spec!);
    sec.hands.a = ['AS'];
    sec.deck[sec.ptr] = 'KH';
    const r = bj.parseInput({ act: 'hit', n: 1 }, spec!, ctx('a'))!;
    expect(r.provisional).toBe(false);
    expect(statusOf(spec!).a).toBe('blackjack');
    sec.dealer = ['10S', '9H'];
    const fin = bj.finalizeRound!(spec!, new Map([['a', { ...r, provisional: false }]]));
    expect(fin.values.get('a')).toMatchObject({ value: 2, extra: { outcome: 'blackjack' } });
  });
  it('1장만 들고 멈춰도 된다(막지 않음) · 장 수가 안 맞는 입력은 거름', () => {
    const [spec] = bj.buildRounds(9, { participants: ['a'], quiz: null, now: 0 })!;
    expect(bj.parseInput({ act: 'stand', n: 2 }, spec!, ctx('a'))).toBeNull();
    const r = bj.parseInput({ act: 'stand', n: 1 }, spec!, ctx('a'))!;
    expect(r.provisional).toBe(false);
    expect(statusOf(spec!).a).toBe('stand');
  });
  it('세 장 21 은 블랙잭이 아니다(멈춤 상태)', () => {
    const [spec] = bj.buildRounds(11, { participants: ['a'], quiz: null, now: 0 })!;
    const sec = secretOf(spec!);
    sec.hands.a = ['5S'];
    sec.deck[sec.ptr] = '6H';
    sec.deck[sec.ptr + 1] = 'KD';
    expect(bj.parseInput({ act: 'hit', n: 1 }, spec!, ctx('a'))!.provisional).toBe(true);
    expect(bj.parseInput({ act: 'hit', n: 2 }, spec!, ctx('a'))!.provisional).toBe(false);
    expect(statusOf(spec!).a).toBe('stand');
  });
});
