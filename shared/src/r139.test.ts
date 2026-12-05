// ★★★ R139 1부 — 모드 왕복(1-C)
import { describe, expect, it } from 'vitest';
import { settingsForMode, teamActive, startBlockOf, validateRoomSettings } from './index.js';
import { NO_TRIM, TRIM } from './trim.js';

describe('R139 1-C 퀴즈 ↔ 노래 ↔ 캐치 ↔ 라이어 왕복 — 퀴즈 · 노래 설정이 남는다', () => {
  const quiz = {
    questionCount: 25,
    level: 'advanced',
    topics: ['korea', 'science', 'media'],
    minigames: true,
    minigameKeys: ['reaction', 'cake', 'blackjack'],
    teamMode: true,
    mode: 'quiz' as const,
    minigameOnly: false,
    minigameRounds: 5,
  };
  /** 서버가 하는 것과 같게: 지금 설정 + 보낸 값 → 검사 → 저장 */
  const apply = (cur: Record<string, unknown>, next: Record<string, unknown>, trim = TRIM) => {
    const v = validateRoomSettings({ ...cur, ...next } as never, { trim });
    if (!v.ok) throw new Error(v.message);
    return v.settings as unknown as Record<string, unknown>;
  };
  const QUIZ_KEYS = ['questionCount', 'level', 'topics', 'minigames', 'minigameKeys', 'teamMode'] as const;
  const SONG_KEYS = ['songCount', 'songCategories'] as const;
  const pick = (s: Record<string, unknown>, keys: readonly string[]) => Object.fromEntries(keys.map((k) => [k, s[k]]));

  for (const [name, trim] of [['실 규칙(TRIM)', TRIM], ['검사 서버(NO_TRIM)', NO_TRIM]] as const) {
    it(`${name}: 퀴즈 바꿈 → 노래(노래 설정도 바꿈) → 캐치 → 라이어 → 퀴즈 = 처음 퀴즈 설정 · 노래로 가면 노래 설정 그대로`, () => {
      let s = apply({}, quiz, trim);
      const quizBefore = pick(s, QUIZ_KEYS);
      expect(quizBefore.teamMode).toBe(true);
      s = apply(s, settingsForMode(s as never, 'song'), trim);
      s = apply(s, { songCount: 15, songCategories: ['kr', 'pop'] }, trim);
      const songBefore = pick(s, SONG_KEYS);
      s = apply(s, settingsForMode(s as never, 'draw', { drawRounds: () => 10 }), trim);
      expect(teamActive(s as never)).toBe(false); // 캐치에서는 팀전 꺼진 것으로 읽는다
      expect(startBlockOf(s as never, 3)).not.toBe(startBlockOf({ teamMode: true, mode: 'quiz' }, 3)); // 홀수 인원 팀전 막힘이 캐치에 걸리지 않음
      s = apply(s, settingsForMode(s as never, 'liar', { liarRounds: () => 3 }), trim);
      expect(teamActive(s as never)).toBe(false);
      s = apply(s, settingsForMode(s as never, 'quiz'), trim);
      expect(pick(s, QUIZ_KEYS)).toEqual(quizBefore);
      expect(teamActive(s as never)).toBe(true);
      s = apply(s, settingsForMode(s as never, 'song'), trim);
      expect(pick(s, SONG_KEYS)).toEqual(songBefore);
      expect(pick(s, QUIZ_KEYS)).toEqual(quizBefore);
    });
  }

  it('라이어 · 캐치에 팀전 값이 있어도 검사가 거절하지 않는다(옛: "팀전과 같이 켤 수 없어요")', () => {
    expect(validateRoomSettings({ ...quiz, mode: 'liar', minigameRounds: 3 } as never).ok).toBe(true);
    expect(validateRoomSettings({ ...quiz, mode: 'draw', minigameRounds: 10 } as never).ok).toBe(true);
  });
});
