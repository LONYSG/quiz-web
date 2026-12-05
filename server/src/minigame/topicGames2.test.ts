// R081 — 순서대로 · 빙고 (순수 부분) + 세트 거름 · usedTopics 공유
import { describe, expect, it } from 'vitest';
import { orderPairs } from '@quiz/shared';
import { makeTopicSet, orderTopics } from '../db/topics.js';
import { order, pickOrderCards } from './topicGames2.js';
import { topicsFor } from './topicGames.js';

const set = (topic: string, n: number, years: (i: number) => number | null) =>
  makeTopicSet({ topic, nameKo: topic, kind: 'closed' }, Array.from({ length: n }, (_, i) => ({ id: `${topic}-${i}`, name: `${topic}항목${i}`, year: years(i) })));

describe('세트 거름', () => {
  const store = { sets: [set('yr', 10, (i) => 1900 + i), set('few', 30, (i) => (i < 7 ? 1900 + i : null)), set('element', 50, (i) => 1700 + i), set('big', 45, () => null)], loadedAt: 0 };
  it('순서대로 = 서로 다른 연도 6 이상(R082) · element 제외', () => expect(orderTopics(store).map((s) => s.topic)).toEqual(['yr', 'few']));
  it('usedTopics 는 게임끼리 같이 쓴다', () => {
    const used = new Set(['element']);
    const q = { data: {} as never, experienced: new Map(), topics: store, usedTopics: used };
    // ★★★ R141 — 빙고를 지워 순서대로로(연도 있는 세트 yr · few 중 쓴 것은 빠진다)
    used.add('yr');
    expect(topicsFor(1, 1, { participants: ['a'], quiz: q, now: 0 }, 'order')!.map((s) => s.topic)).toEqual(['few']);
    expect(used.has('few')).toBe(true);
    expect(topicsFor(1, 1, { participants: ['a'], quiz: q, now: 0 }, 'order')).toBeNull();
  });
});

describe('순서대로', () => {
  it('쌍 점수 — 정답 10 · 뒤집음 0 · 하나 바꿈 9', () => {
    const y = (id: string) => Number(id);
    expect(orderPairs(['1', '2', '3', '4', '5'], y)).toBe(10);
    expect(orderPairs(['5', '4', '3', '2', '1'], y)).toBe(0);
    expect(orderPairs(['2', '1', '3', '4', '5'], y)).toBe(9);
  });
  it('카드 5 — 연도 서로 다름 · 모자라면 null', () => {
    const c = pickOrderCards(set('t', 12, (i) => 1950 + (i % 6)), 5, () => 0.3)!;
    expect(new Set(c.map((x) => x.year)).size).toBe(5);
    expect(pickOrderCards(set('t', 12, (i) => 1950 + (i % 4)), 5, () => 0.3)).toBeNull();
  });
  it('판 · 입력 — 5장 다 눌러야 값 · 잘못된 id 거름', () => {
    const sets = ['o1', 'o2', 'o3'].map((t) => set(t, 8, (i) => 1950 + i * 5));
    const rs = order.buildRounds(3, { participants: ['a'], quiz: { data: {} as never, experienced: new Map(), topics: { sets, loadedAt: 0 } }, now: 0 })!;
    expect(rs).toHaveLength(3);
    const s = rs[0]!;
    const ans = (s.reveal!.answer as { id: string }[]).map((x) => x.id);
    expect((s.params.cards as unknown[]).length).toBe(5);
    expect(order.parseInput({ order: ans }, s, { serverElapsedMs: 1 })!.value).toBe(10);
    expect(order.parseInput({ order: [...ans].reverse() }, s, { serverElapsedMs: 1 })!.value).toBe(0);
    expect(order.parseInput({ order: ans.slice(0, 3) }, s, { serverElapsedMs: 1 })!.value).toBeNull();
    expect(order.parseInput({ order: ['x'] }, s, { serverElapsedMs: 1 })).toBeNull();
    expect(order.parseInput({ order: [ans[0], ans[0]] }, s, { serverElapsedMs: 1 })).toBeNull();
  });
});
