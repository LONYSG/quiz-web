// ★★ R054 — 업적 정의 · 연타 단위 검사
import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS, RETIRED_ACHIEVEMENT_KEYS, achievementDef, achievementSeries } from '../achievements.js';
import { MINIGAMES } from '../minigame.js';
import { GAME_TOPICS } from '../settings.js';

describe('★★ 업적 정의', () => {
  it('키 겹침 없음 · 이름 · 조건 글', () => {
    expect(new Set(ACHIEVEMENTS.map((a) => a.key)).size).toBe(ACHIEVEMENTS.length);
    for (const a of ACHIEVEMENTS) {
      expect(a.name.length).toBeGreaterThan(0);
      expect(a.desc.length).toBeGreaterThan(0);
    }
  });
  it('★★★ R139 3-A 새 목록(docs/27 §11) — 묶음 순서 · 단계 · 지운 키 없음', () => {
    expect(ACHIEVEMENTS.filter((a) => a.series.startsWith('topic-')).length).toBe(GAME_TOPICS.length * 2);
    for (const k of ['streak-10', 'streak-20', 'total-500', 'total-2000', 'game-win-30', 'game-win-100', 'mg-win-50', 'mg-win-200', 'reaction-200', 'cake-20ms', 'circle-95', 'liar-win-5', 'draw-king-5', 'video-50', 'theme-chiikawa'])
      expect(ACHIEVEMENTS.some((a) => a.key === k), k).toBe(true);
    for (const k of RETIRED_ACHIEVEMENT_KEYS) expect(ACHIEVEMENTS.some((a) => a.key === k), k).toBe(false);
    const order = achievementSeries().map((x) => x.series);
    expect(order.slice(0, 1)).toEqual(['streak']);
    expect(order.slice(-8)).toEqual(['total', 'game-win', 'mg-win', 'reaction', 'cake', 'circle', 'liar', 'draw-king', 'video', 'collect'].slice(-8));
    for (const x of achievementSeries()) expect(x.steps.map((a) => a.target)).toEqual([...x.steps.map((a) => a.target)].sort((a, b) => (x.steps[0]!.lower ? b - a : a - b)));
    expect(achievementDef('cake-20ms')).toMatchObject({ target: 0.02, lower: true, unit: '초' });
  });
  it('모르는 테마 키도 이름이 나온다', () => expect(achievementDef('theme-new').name).toBe('테마 완성'));
});

// ★★★ R138 M — 풍선 불기는 지웠다(블랙잭 — r138.test.ts)
describe('★ 목록 — 연타', () => {
  it('3판 · 크게가 좋다', () => {
    const m = MINIGAMES.find((x) => x.key === 'tap')!;
    expect(m.rounds).toBe(3);
    expect(m.better).toBe('high');
  });
});
