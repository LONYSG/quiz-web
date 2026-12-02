// ★★ R136 — 다른 하나 찾기 정답 칸(B-4) · 기기 시간 하한 · 연타(B-5) · 판마다 바뀌는 번호(B-6)
import { describe, expect, it } from 'vitest';
import { DEVICE_LAG_ALLOW_MS, MINIGAME_DEFS, TAP_STEP_SLACK, floorDeviceMs, type RoundSpec } from './defs.js';
import { aliasRound } from './engine.js';
import { makeAlias, resolveAlias } from '../security/aliases.js';
import { TAP_MAX_PER_SEC } from '@quiz/shared';

describe('R136 B-4 다른 하나 찾기 — 정답 칸은 params 에 없다', () => {
  const rounds = MINIGAME_DEFS.oddone.buildRounds(7, { practice: true, participants: ['a'], quiz: null, now: 0 })!;
  it('params 에 oddIndex 없음 · secret · reveal 에 같은 값', () => {
    for (const r of rounds) {
      expect('oddIndex' in r.params).toBe(false);
      expect(typeof r.secret?.oddIndex).toBe('number');
      expect(r.reveal?.oddIndex).toBe(r.secret?.oddIndex);
    }
  });
  it('판 진행(liveParams)에서만 붙는다', () => {
    const r = rounds[0]!;
    expect(MINIGAME_DEFS.oddone.liveParams!.at(r, 0)).toEqual({ oddIndex: r.secret!.oddIndex });
  });
});

describe('R136 B-5 기기 시간 하한', () => {
  it('서버 경과 − 600 보다 짧으면 올린다 · 그 안이면 그대로', () => {
    expect(floorDeviceMs(30, 2000)).toEqual({ ms: 2000 - DEVICE_LAG_ALLOW_MS, floored: true });
    expect(floorDeviceMs(1700, 2000)).toEqual({ ms: 1700, floored: false });
    expect(floorDeviceMs(1500, 2000)).toEqual({ ms: 1500, floored: false });
  });
  it('번개손 — 미리 계산한 짧은 반응은 서버 도착 시각으로 올라간다', () => {
    const r = MINIGAME_DEFS.reaction.buildRounds(3, { practice: true, participants: ['a'], quiz: null, now: 0 })!.find((x) => !x.params.quickdraw) ?? MINIGAME_DEFS.reaction.buildRounds(3, { practice: true, participants: ['a'], quiz: null, now: 0 })![0]!;
    const signal = Number(r.params.signalMs);
    const honest = MINIGAME_DEFS.reaction.parseInput({ elapsedMs: signal + 250 }, r, { serverElapsedMs: signal + 250 + 300 });
    expect(honest?.input.elapsedMs).toBe(signal + 250); // 왕복 300ms 기기 — 그대로
    const cheat = MINIGAME_DEFS.reaction.parseInput({ elapsedMs: signal + 30 }, r, { serverElapsedMs: signal + 1500 });
    expect(Number(cheat?.input.elapsedMs)).toBe(signal + 1500 - DEVICE_LAG_ALLOW_MS);
  });
  it('케이크 — 딱 맞춤을 미리 보내도 도착 시각 하한', () => {
    const r = MINIGAME_DEFS.cake.buildRounds(1, { practice: true, participants: ['a'], quiz: null, now: 0 })![0]!;
    const t = Number(r.params.targetMs);
    const out = MINIGAME_DEFS.cake.parseInput({ elapsedMs: t }, r, { serverElapsedMs: t + 2000 });
    expect(Number(out?.input.elapsedMs)).toBe(t + 2000 - DEVICE_LAG_ALLOW_MS);
  });
  it('연타 — 늘어난 수는 그 사이 서버 시간만큼만(몰아 보내기) · 꾸준히 보내면 그대로', () => {
    const r = MINIGAME_DEFS.tap.buildRounds(1, { practice: true, participants: ['a'], quiz: null, now: 0 })![0]!;
    const p0 = MINIGAME_DEFS.tap.parseInput({ count: 0 }, r, { serverElapsedMs: 200 })!;
    const burst = MINIGAME_DEFS.tap.parseInput({ count: 62, final: true }, r, { serverElapsedMs: 3000, prev: p0 })!;
    expect(burst.value).toBe(Math.ceil(2.8 * TAP_MAX_PER_SEC) + TAP_STEP_SLACK);
    // 0.25초마다 4씩(초당 16) — 전부 센다
    let prev = p0;
    for (let i = 1; i <= 12; i += 1) prev = MINIGAME_DEFS.tap.parseInput({ count: i * 4 }, r, { serverElapsedMs: 200 + i * 250, prev })!;
    expect(prev.value).toBe(48);
  });
});

describe('R136 B-6 판마다 바뀌는 번호', () => {
  it('겉 번호 → 진짜 번호 · 종류가 다르면 null · 부를 때마다 새것', () => {
    const a = makeAlias('item', 'photo-0001');
    const b = makeAlias('item', 'photo-0001');
    expect(a).not.toBe(b);
    expect(a).toMatch(/^run-\d{6}$/);
    expect(resolveAlias('item', a)).toBe('photo-0001');
    expect(resolveAlias('image', a)).toBeNull();
    const q = makeAlias('question', '123');
    expect(q).not.toMatch(/^\d+$/);
    expect(resolveAlias('question', q)).toBe('123');
  });
  it('aliasRound — 항목 · 그림(a/b 포함) · 그림 크기 열쇠를 겉 번호로', () => {
    const spec = { itemKey: 'which-0001', itemId: 'which-0001', params: { a: { label: 'A', imageId: 'which-0001-a' }, b: { label: 'B', imageId: 'which-0001-b' }, imageDims: { 'which-0001-a': [10, 20], 'which-0001-b': [30, 40] } }, playMs: 1000, seed: 1 } as unknown as RoundSpec;
    aliasRound(spec);
    expect(spec.itemId).toBe('which-0001');
    expect(resolveAlias('item', spec.publicItemId!)).toBe('which-0001');
    const a = (spec.params.a as { imageId: string }).imageId;
    const b = (spec.params.b as { imageId: string }).imageId;
    expect(resolveAlias('image', a)).toBe('which-0001-a');
    expect(resolveAlias('image', b)).toBe('which-0001-b');
    expect(spec.params.imageDims).toEqual({ [a]: [10, 20], [b]: [30, 40] });
    expect(JSON.stringify(spec.params)).not.toContain('which-0001');
  });
});
