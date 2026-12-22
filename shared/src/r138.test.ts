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

import { pickSongWeighted, songWeightDecade, SONG_PICK_WEIGHTS } from './songMode.js';
import { SONG_VOLUME_DEFAULT } from './minigame/song.js';
describe('R138 I — 노래 볼륨 · 뽑기 무게', () => {
  it('I-1 기본 볼륨 45%', () => expect(SONG_VOLUME_DEFAULT).toBe(0.45));
  /** 칸마다 곡이 넉넉한 풀(나라 셋 × 연대 넷 × 20곡) */
  const pool = (cats: string[]) =>
    cats.flatMap((category) => [1995, 2005, 2015, 2022].flatMap((year) => Array.from({ length: 20 }, (_, i) => ({ category, year, id: `${category}-${year}-${i}` }))));
  let seed = 12345;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  const share = (picks: { category: string; year: number }[]) => {
    const n = picks.length;
    const d = { '2010': 0, '2020': 0, '2000': 0, old: 0 } as Record<string, number>;
    let kr = 0;
    for (const p of picks) {
      d[songWeightDecade(p.year)]! += 1;
      if (p.category === 'kr') kr += 1;
    }
    return { d: Object.fromEntries(Object.entries(d).map(([k, v]) => [k, (v / n) * 100])), kr: (kr / n) * 100 };
  };
  it('I-3 전체 분류 1만 번 — 한국 연대 45 · 30 · 18 · 7(±3%p) · 한국 85(±3%p)', () => {
    const p = pool(['kr', 'pop', 'jpop']);
    const picks = Array.from({ length: 10_000 }, () => pickSongWeighted(p, rnd)!);
    const s = share(picks);
    const kr = share(picks.filter((c) => c.category === 'kr'));
    for (const [k, w] of Object.entries(SONG_PICK_WEIGHTS.decade)) expect(Math.abs(kr.d[k]! - w)).toBeLessThanOrEqual(3);
    expect(Math.abs(s.kr - 85)).toBeLessThanOrEqual(3);
  });
  it('I-3 외국만 고르면 그 안에서 외국 연대 무게만(R167 — 51 · 34 · 7 · 8)', () => {
    const p = pool(['pop', 'jpop']);
    const s = share(Array.from({ length: 10_000 }, () => pickSongWeighted(p, rnd)!));
    for (const [k, w] of Object.entries(SONG_PICK_WEIGHTS.decadeForeign)) expect(Math.abs(s.d[k]! - w)).toBeLessThanOrEqual(3);
    expect(s.kr).toBe(0);
  });
  it('I-3 모자란 칸은 다른 칸이 채운다(20세기 곡이 없으면 나머지 셋 무게로)', () => {
    const p = pool(['kr']).filter((c) => c.year !== 1995);
    const s = share(Array.from({ length: 10_000 }, () => pickSongWeighted(p, rnd)!));
    expect(s.d.old).toBe(0);
    expect(Math.abs(s.d['2010']! - (45 / 93) * 100)).toBeLessThanOrEqual(3);
    expect(pickSongWeighted([], rnd)).toBeNull();
  });
});

import { planEmojiSlots } from './emojiQuestion.js';
import { isEmojiQuestion } from './solo.js';
describe('R138 K — 이모지 문항 20문항에 1개 꼴', () => {
  let seed = 777;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  it('20문항 판 1만 번 — 평균 1.0 ± 0.1 · 10문항 판 평균 0.5 ± 0.1 · 첫 문제 없음 · 연달아 없음', () => {
    for (const [n, want] of [[20, 1], [10, 0.5], [50, 2.5], [5, 0.25]] as const) {
      let sum = 0;
      for (let i = 0; i < 10_000; i += 1) {
        const s = planEmojiSlots(n, rnd);
        sum += s.size;
        expect(s.has(1)).toBe(false);
        for (const k of s) {
          expect(k >= 2 && k <= n).toBe(true);
          expect(s.has(k + 1)).toBe(false);
        }
      }
      expect(Math.abs(sum / 10_000 - want)).toBeLessThanOrEqual(0.1);
    }
    expect(planEmojiSlots(1, rnd).size).toBe(0);
  });
  it('가르는 함수 하나(isEmojiQuestion — R124 그대로)', () => {
    expect(isEmojiQuestion('🏝️🐦🦐🌊 — 이모지가 나타내는 나라·도시·명소는?')).toBe(true);
    expect(isEmojiQuestion('대한민국의 수도는?')).toBe(false);
  });
});

import { generateHint, hintTagLabels, hintTags, wordHintTags } from './hint.js';
describe('R138 L — 초성 꼬리표(A-3)', () => {
  const lab = (a: string) => hintTagLabels(hintTags(a)).map((x) => x.label).join(' + ');
  it('표 — 아이폰15 · BTS · MP3 · 2002 · K리그 · Let It Be · 4·19 혁명 · 한 글자', () => {
    expect([generateHint('아이폰15'), lab('아이폰15')]).toEqual(['ㅇㅇㅍ__', '_ 숫자 2']);
    expect([generateHint('BTS'), lab('BTS')]).toEqual(['B__', '_ 영문 2']);
    expect([generateHint('MP3'), lab('MP3')]).toEqual(['M__', '영문 1 + 숫자 1']);
    expect([generateHint('2002'), lab('2002')]).toEqual(['____', '_ 숫자 4']);
    expect([generateHint('K리그'), lab('K리그')]).toEqual(['Kㄹㄱ', '']);
    expect([generateHint('Let It Be'), lab('Let It Be')]).toEqual(['L__ I_ B_', '_ 영문 4']);
    expect([generateHint('4·19 혁명'), lab('4·19 혁명')]).toEqual(['_·__ㅎㅁ', '_ 숫자 3']);
    expect([generateHint('금'), lab('금')]).toEqual(['ㄱ', '']);
    expect([generateHint('A'), hintTags('A')]).toEqual([null, null]);
  });
  it('"_" 수 = 꼬리표 합(퀴즈 힌트)', () => {
    for (const a of ['아이폰15', 'BTS', 'MP3', '2002', 'Let It Be', '4·19 혁명', 'iPhone 15 Pro', 'G20 정상회의', 'X-Men 2']) {
      const h = generateHint(a)!;
      const t = hintTags(a)!;
      expect([...h].filter((c) => c === '_').length).toBe(t.letters + t.digits);
    }
  });
  it('낱말마다 힌트(노래 · 캐치) — 힌트 없는 한 글자 낱말 "_" 도 센다', () => {
    expect(wordHintTags('Love 2 Love')).toEqual({ letters: 6, digits: 1 });
    expect(wordHintTags('러브 다이브')).toBeNull();
    expect(wordHintTags('2002')).toEqual({ letters: 0, digits: 4 });
  });
});

import { bjDealerPlay, bjDeck, bjIsBlackjack, bjOutcome, bjTotalText, bjTotals } from './minigame/blackjack.js';
import { minigameName, MINIGAMES } from './minigame.js';
import { validateRoomSettings } from './settings.js';
describe('R138 M — 블랙잭', () => {
  it('덱 52장 · 겹침 없음 · 같은 시드 같은 순서', () => {
    const d = bjDeck(42);
    expect(d.length).toBe(52);
    expect(new Set(d).size).toBe(52);
    expect(bjDeck(42)).toEqual(d);
    expect(bjDeck(43)).not.toEqual(d);
  });
  it('A 두 가지 합계 — A+6 = 7/17 · A+6+9 = 16 · A+K = 블랙잭 21 · A+A+9 = 21', () => {
    expect(bjTotalText(['AS', '6H'])).toBe('7 / 17');
    expect(bjTotalText(['AS', '6H', '9D'])).toBe('16');
    expect(bjTotalText(['AS', 'KH'])).toBe('21');
    expect(bjIsBlackjack(['AS', 'KH'])).toBe(true);
    expect(bjTotalText(['AS', 'AH', '9D'])).toBe('21');
    expect(bjTotals(['AS', 'AH', '9D']).best).toBe(21);
    expect(bjTotalText(['KS', 'QH'])).toBe('20');
    expect(bjTotalText(['AS', '5H'])).toBe('6 / 16');
  });
  it('딜러 — 16 이하 뽑기 · 17 이상(soft 17 포함) 멈춤', () => {
    const q = ['5C', 'KD', '2H'];
    expect(bjDealerPlay(['10S', '6H'], () => q.shift())).toEqual(['10S', '6H', '5C']);
    expect(bjDealerPlay(['AS', '6H'], () => 'KD')).toEqual(['AS', '6H']); // soft 17 멈춤
    expect(bjDealerPlay(['10S', '7H'], () => 'KD')).toEqual(['10S', '7H']);
  });
  it('승패 · 점수(블랙잭 · 이김 2 · 비김 1 · 짐 0)', () => {
    expect(bjOutcome(['AS', 'KH'], ['10S', '9H'])).toEqual({ outcome: 'blackjack', points: 2 });
    expect(bjOutcome(['AS', 'KH'], ['AD', 'QH'])).toEqual({ outcome: 'push', points: 1 });
    expect(bjOutcome(['10S', '9H'], ['AD', 'QH'])).toEqual({ outcome: 'lose', points: 0 });
    expect(bjOutcome(['10S', '9H', '5D'], ['10D', '6H', 'KC'])).toEqual({ outcome: 'bust', points: 0 });
    expect(bjOutcome(['10S', '8H'], ['10D', '6H', 'KC'])).toEqual({ outcome: 'win', points: 2 });
    expect(bjOutcome(['10S', '8H'], ['10D', '8C'])).toEqual({ outcome: 'push', points: 1 });
    expect(bjOutcome(['10S', '7H'], ['10D', '8C'])).toEqual({ outcome: 'lose', points: 0 });
  });
  it('풍선 불기 → 블랙잭(목록 · 저장 설정 · 옛 기록 이름)', () => {
    expect(MINIGAMES.some((m) => (m.key as string) === 'balloon')).toBe(false);
    expect(minigameName('balloon')).toBe('풍선 불기(끝남)');
    expect(minigameName('blackjack')).toBe('블랙잭');
    const v = validateRoomSettings({ questionCount: 20, minigames: true, minigameKeys: ['balloon', 'tap'] });
    expect(v.ok && v.settings.minigameKeys.includes('blackjack') && !v.settings.minigameKeys.includes('balloon' as never)).toBe(true);
  });
});
