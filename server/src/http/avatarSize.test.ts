// ★★ R136 B-7 — 아바타 크기 읽기: 브라우저(크롬 canvas.toDataURL · 화면과 같은 256×256)가 만든 진짜 그림은 통과 · 잘린 것 · 앞머리만 맞는 것은 null
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AVATAR_MAX_SIDE, imageInfo, sniffImage } from './avatarRoutes.js';

const samples = JSON.parse(readFileSync(new URL('./avatarSamples.json', import.meta.url), 'utf8')) as Record<'webp' | 'jpeg' | 'png', string>;
const buf = (k: 'webp' | 'jpeg' | 'png') => Buffer.from(samples[k], 'base64');

describe('아바타 크기 읽기(R136 B-7)', () => {
  for (const k of ['webp', 'jpeg', 'png'] as const) {
    it(`${k} — 크롬이 만든 256×256 은 통과`, () => {
      const b = buf(k);
      const mime = sniffImage(b)!;
      expect(mime).toBe(`image/${k}`);
      expect(imageInfo(b, mime)).toEqual({ w: 256, h: 256 });
    });
    it(`${k} — 뒤가 잘린 파일은 거절(null)`, () => {
      const b = buf(k);
      const cut = b.subarray(0, Math.floor(b.length * 0.6));
      expect(imageInfo(cut, sniffImage(cut)!)).toBeNull();
    });
  }
  it('앞머리만 맞고 나머지는 쓰레기 → null', () => {
    const fakePng = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(200, 7)]);
    expect(imageInfo(fakePng, 'image/png')).toBeNull();
    const fakeJpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(200, 7)]);
    expect(imageInfo(fakeJpg, 'image/jpeg')).toBeNull();
    const fakeWebp = Buffer.concat([Buffer.from('RIFF'), Buffer.from([0, 0, 0, 0]), Buffer.from('WEBP'), Buffer.alloc(200, 7)]);
    expect(imageInfo(fakeWebp, 'image/webp')).toBeNull();
  });
  it('가로세로 상한 1024 — 머리의 크기를 키운 png 는 읽히지만 상한을 넘는다', () => {
    const b = Buffer.from(buf('png'));
    b.writeUInt32BE(5000, 16);
    expect(imageInfo(b, 'image/png')!.w).toBeGreaterThan(AVATAR_MAX_SIDE);
  });
});
