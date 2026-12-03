// ★ R073 (D-318 · D-319) — prefs 플래그 왕복: 새 플래그 둘을 받고 · 아닌 값은 버린다
import { describe, expect, it } from 'vitest';
import { sanitizePrefs } from './authRoutes.js';

describe('R073 prefs 플래그', () => {
  it('emojiHelpDismissed · tourSeen 은 boolean 만 남는다', () => {
    expect(sanitizePrefs({ emojiHelpDismissed: true, tourSeen: false })).toEqual({ emojiHelpDismissed: true, tourSeen: false });
    expect(sanitizePrefs({ emojiHelpDismissed: 'yes', tourSeen: 1 })).toEqual({});
  });
  it('옛 플래그(shopOpened · emojiGuideSeen)도 그대로', () => {
    expect(sanitizePrefs({ shopOpened: true, emojiGuideSeen: true, tourSeen: true })).toEqual({ shopOpened: true, emojiGuideSeen: true, tourSeen: true });
  });
  it('모르는 키는 버린다', () => {
    expect(sanitizePrefs({ hack: 1, tourSeen: true })).toEqual({ tourSeen: true });
  });
});

// ★ R074 (D-321 · D-322) — 자동 시연 플래그 · 사무실 테마
describe('R074 prefs', () => {
  it('emojiDemoSeen 은 boolean 만', () => {
    expect(sanitizePrefs({ emojiDemoSeen: true })).toEqual({ emojiDemoSeen: true });
    expect(sanitizePrefs({ emojiDemoSeen: 'y' })).toEqual({});
  });
  it("theme 'office' 를 받는다 · 모르는 테마는 버린다", () => {
    expect(sanitizePrefs({ theme: 'office' })).toEqual({ theme: 'office' });
    expect(sanitizePrefs({ theme: 'matrix' })).toEqual({});
  });
  it('R104 — 곡은 bell · bounce 만 · 판 번호 bgmVer 를 받는다', () => {
    expect(sanitizePrefs({ bgmTrack: 'bell', bgmVer: 2 })).toEqual({ bgmTrack: 'bell', bgmVer: 2 });
    expect(sanitizePrefs({ bgmTrack: 'chip' })).toEqual({});
    expect(sanitizePrefs({ bgmTrack: 'bounce', bgmVer: 'x' })).toEqual({ bgmTrack: 'bounce' });
  });
});

// ★ R112 — 영상과 같은 다섯 곡 · 옛 bell 은 받기만(화면이 bell-up 으로 옮긴다)
describe('R112 prefs 곡', () => {
  it('다섯 곡 + bell 을 받는다 · 그 밖은 버린다', () => {
    for (const t of ['bounce', 'bell-up', 'gym', 'sparkle', 'hop', 'bell']) expect(sanitizePrefs({ bgmTrack: t, bgmVer: 3 })).toEqual({ bgmTrack: t, bgmVer: 3 });
    expect(sanitizePrefs({ bgmTrack: 'waltz' })).toEqual({});
  });
});

// ★★★ R138 I-2 — 노래 볼륨을 계정에(0~1 · 둘째 자리로 · 숫자 아니면 버림)
describe('R138 prefs songVolume', () => {
  it('0~1 숫자만 · 범위 밖은 끝으로 · 글은 버림', () => {
    expect(sanitizePrefs({ songVolume: 0.45 })).toEqual({ songVolume: 0.45 });
    expect(sanitizePrefs({ songVolume: 1.7 })).toEqual({ songVolume: 1 });
    expect(sanitizePrefs({ songVolume: -2 })).toEqual({ songVolume: 0 });
    expect(sanitizePrefs({ songVolume: '0.5' })).toEqual({});
  });
});
