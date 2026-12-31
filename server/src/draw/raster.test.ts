// ★ R179 — 서버가 만드는 그림(사람 화면과의 픽셀 견줌은 scripts/r179-shots.mjs 가 크롬으로 한다)
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { drawThumb } from '@quiz/shared';
import { drawPng, fillSeeds, rasterize, thumbToOps } from './raster.js';
import { cleanShape } from './pen.js';

const box = { color: '#111111', width: 8, pts: [200, 200, 800, 200, 800, 800, 200, 800, 200, 200] };
const at = (d: Uint8ClampedArray, x: number, y: number) => [...d.slice((y * 1000 + x) * 4, (y * 1000 + x) * 4 + 3)];
const ring = Array.from({ length: 61 }, (_, i): [number, number] => [Math.round(500 + 200 * Math.cos((i / 60) * 6.2832)), Math.round(500 + 200 * Math.sin((i / 60) * 6.2832))]);

describe('그림 → 사진', () => {
  it('선 · 지우개 · 채우기', () => {
    const d = rasterize([{ color: '#e5383b', width: 20, pts: [100, 100, 900, 100] }, { color: 'erase', width: 20, pts: [500, 50, 500, 150] }]);
    expect(at(d, 300, 100)).toEqual([229, 56, 59]);
    expect(at(d, 500, 100)).toEqual([255, 255, 255]);
    expect(at(d, 300, 130)).toEqual([255, 255, 255]);
    expect(at(rasterize([{ color: '#111111', width: 6, pts: ring.flat() }, { kind: 'fill', color: '#2563eb', width: 0, pts: [], x: 500, y: 500 }]), 500, 400)).toEqual([37, 99, 235]);
  });
  it('PNG 꼴 · 크기', () => {
    const b = drawPng([box], 336);
    expect(b.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    expect(b.readUInt32BE(16)).toBe(336);
    const n = b.readUInt32BE(33);
    expect(inflateSync(b.subarray(41, 41 + n)).length).toBe((336 * 3 + 1) * 336);
  });
  it('칠할 자리 — 닫힌 모양은 안쪽 · 벌어진 모양은 칠하지 않는다', () => {
    const line = { color: '#111111', width: 6, pts: ring.flat() };
    const s = fillSeeds([line], ring);
    expect(s.length).toBe(1);
    expect(Math.hypot(s[0]![0] - 500, s[0]![1] - 500)).toBeLessThan(200);
    expect(fillSeeds([{ ...line, pts: ring.slice(0, 50).flat() }], ring)).toEqual([]);
    expect(fillSeeds([line, { color: '#111111', width: 6, pts: [500, 290, 500, 710] }], ring).length).toBe(2);
  });
  it('투표용 작은 그림을 되돌려도 같은 자리', () => {
    const o = thumbToOps(drawThumb([{ kind: 'stroke', color: '#111111', width: 8, pts: [100, 100, 900, 900] }]));
    expect(o[0]!.pts).toEqual([100, 100, 900, 900]);
    expect(o[0]!.width).toBe(8);
  });
});
describe('모양 검사', () => {
  it.each([[null], [{}], [{ p: 3 }], [{ p: [['a', 1]] }], [{ o: [1, 2, 3] }], [{ o: [1, 2, 3, NaN] }]])('버림 %j', (s) => expect(cleanShape((s ?? {}) as any)).toBeNull());
  it('밖으로 나간 점 · 모르는 색 · 굵기를 고친다', () => {
    expect(cleanShape({ p: [[-5, 2000], [3, 4], [9, 9]], c: 'constructor', w: 99, z: 1, f: '없는색' })).toEqual({ n: '선', c: '검정', w: 4, k: 'curve', p: [[0, 1000], [3, 4], [9, 9]], z: 1 });
  });
});
describe('작은 그림', () => {
  const pts = Array.from({ length: 800 }, (_, i) => [Math.round(500 + 250 * Math.cos((i / 800) * 6.2832)), Math.round(500 + 250 * Math.sin((i / 800) * 6.2832))]).flat();
  it('도담이 있는 판 — 촘촘한 동그라미가 각지지 않는다', () => {
    const [o] = thumbToOps(drawThumb([{ kind: 'stroke', color: '#111111', width: 6, pts }], 500, true));
    let worst = 0;
    for (let i = 2; i < o!.pts.length; i += 2) worst = Math.max(worst, Math.abs(250 - Math.hypot((o!.pts[i]! + o!.pts[i - 2]!) / 2 - 500, (o!.pts[i + 1]! + o!.pts[i - 1]!) / 2 - 500)));
    expect(worst).toBeLessThan(3);
    expect(o!.pts.length).toBeLessThan(pts.length / 4);
  });
});
