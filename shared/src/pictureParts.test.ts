// ★★★ R144 A — 문항 지문 그림 이모지 → Twemoji 조각(묶음 하나 = 그림 하나 · 파일 이름 규칙)
import { describe, expect, it } from 'vitest';
import { pictureParts, twemojiCode } from './emojiText.js';

const pics = (t: string) => pictureParts(t).filter((p) => p.kind === 'pic').map((p) => (p.kind === 'pic' ? p.code : ''));

describe('pictureParts (R144 A)', () => {
  it('찬종 카드 🌙🪵😱💥 — 그림 넷 · 🪵 = 1fab5', () => {
    expect(pics('🌙🪵😱💥 — 이모지가 나타내는 속담은?')).toEqual(['1f319', '1fab5', '1f631', '1f4a5']);
    const parts = pictureParts('🌙🪵😱💥 — 이모지가 나타내는 속담은?');
    expect(parts.at(-1)).toEqual({ kind: 'text', text: ' — 이모지가 나타내는 속담은?' });
  });
  it('깃발 · ZWJ · 피부색 · 키캡 · FE0F 는 각각 그림 하나', () => {
    expect(pics('🌱🚜🏚️🇺🇸')).toEqual(['1f331', '1f69c', '1f3da', '1f1fa-1f1f8']);
    expect(pics('🌍📖🏰👨‍🏫')).toEqual(['1f30d', '1f4d6', '1f3f0', '1f468-200d-1f3eb']);
    expect(pics('🕷️👦🏿')).toEqual(['1f577', '1f466-1f3ff']);
    expect(pics('1️⃣3️⃣🚢')).toEqual(['31-20e3', '33-20e3', '1f6a2']);
    // ZWJ 묶음은 FE0F 를 둔다(twemoji 파일 이름 규칙)
    expect(twemojiCode('🧙‍♀️')).toBe('1f9d9-200d-2640-fe0f');
  });
  it('글자 꼴 기호(♂ · © · 숫자)는 글자 그대로 · 이모지 없는 글은 한 조각', () => {
    expect(pics('A♂B © 2024')).toEqual([]);
    expect(pictureParts('그냥 글')).toEqual([{ kind: 'text', text: '그냥 글' }]);
    expect(pictureParts('')).toEqual([]);
  });
});
