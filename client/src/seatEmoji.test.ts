// ★★★ R166 1-1 — 자리 이모티콘 = 한 채팅에 이모티콘이 딱 하나일 때만(docs/27 §10 · 찬종 12-22)
import { describe, expect, it } from 'vitest';
import { emojiCountOf, floatEmojiIdOf, seatEmojiIdOf } from './seatEmoji.js';

const SPECIAL = new Set([5001, 5002]);
const isSp = (id: number) => SPECIAL.has(id);

describe('R166 seat emoji = exactly one emoji per chat', () => {
  it('😊 창 · 단축키(emojiId 만) → 자리 1', () => {
    expect(seatEmojiIdOf({ emojiId: 12 }, isSp)).toBe(12);
    expect(seatEmojiIdOf({ emojiId: 5001 }, isSp)).toBe(5001);
  });
  it('입력창 이모티콘 하나만(emojiIds 1) → 자리 1 · 보통도', () => {
    expect(seatEmojiIdOf({ emojiId: 12, emojiIds: [12] }, isSp)).toBe(12);
    expect(seatEmojiIdOf({ emojiId: 5002, emojiIds: [5002] }, isSp)).toBe(5002);
  });
  it('입력창 이모티콘 둘 이상(특별 · 보통 섞여도) → 자리 0', () => {
    expect(seatEmojiIdOf({ emojiId: 5001, emojiIds: [5001, 5002] }, isSp)).toBeNull();
    expect(seatEmojiIdOf({ emojiId: 5001, emojiIds: [5001, 12] }, isSp)).toBeNull();
    expect(seatEmojiIdOf({ emojiId: 12, emojiIds: [12, 13, 14] }, isSp)).toBeNull();
  });
  it('글 + 특별 하나 → 자리 1(R138 그대로) · 글 + 특별 둘 → 0 · 글 + 특별 + 보통 → 0', () => {
    expect(seatEmojiIdOf({ text: 'ㅋㅋ :sp:5001: 좋다' }, isSp)).toBe(5001);
    expect(seatEmojiIdOf({ text: ':sp:5001: ㅋㅋ :sp:5002:' }, isSp)).toBeNull();
    expect(seatEmojiIdOf({ text: ':sp:5001: ㅋㅋ 😀' }, isSp)).toBeNull();
    expect(emojiCountOf({ text: ':sp:5001: ㅋㅋ 😀' })).toBe(2);
  });
  it('글 + 보통 이모지 → 자리 0(글 속 장식) · 글만 · 시스템 → 0', () => {
    expect(seatEmojiIdOf({ text: '안녕 😀' }, isSp)).toBeNull();
    expect(seatEmojiIdOf({ text: '안녕' }, isSp)).toBeNull();
    expect(seatEmojiIdOf({ system: true, emojiId: 12 }, isSp)).toBeNull();
  });
  it('휴대폰 큰 반응 = 같은 조건 + 특별만', () => {
    expect(floatEmojiIdOf({ emojiId: 5001, emojiIds: [5001] }, isSp)).toBe(5001);
    expect(floatEmojiIdOf({ emojiId: 5001, emojiIds: [5001, 5002] }, isSp)).toBeNull();
    expect(floatEmojiIdOf({ emojiId: 12 }, isSp)).toBeNull();
    expect(floatEmojiIdOf({ text: '와 :sp:5002:' }, isSp)).toBe(5002);
  });
});
