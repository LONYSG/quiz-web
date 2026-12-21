// ★★★ R166 1-1 (찬종 12-22 · docs/27 §10) — 참여자 칸(자리) 이모티콘은 **한 채팅에 이모티콘이 딱 하나일 때만** 뜬다.
//   😊 창 · 단축키로 바로 보낸 것 · 입력창에 이모티콘 하나만 넣어 보낸 것 · 글 + 특별 이모티콘 하나(R138 그대로).
//   입력창으로 한 채팅에 이모티콘을 둘 이상(특별 · 보통 합쳐) 넣어 보내면 자리에 안 뜬다(채팅에만). 휴대폰 큰 반응(floats)도 같은 조건.
import { splitEmojiText } from '@quiz/shared';

export type SeatEmojiMsg = { system?: boolean; emojiId?: number | null; emojiIds?: number[] | null; text?: string };

/** 한 채팅 줄에 든 이모티콘 수(특별 + 보통) */
export function emojiCountOf(m: SeatEmojiMsg): number {
  if (m.system) return 0;
  if (m.emojiId) return m.emojiIds?.length ? m.emojiIds.length : 1;
  return splitEmojiText(m.text ?? '').filter((p) => p.kind === 'sp' || p.kind === 'char').length;
}

/** 자리에 띄울 이모티콘 번호(없으면 null).
 *  - 이모티콘만 보낸 줄(emojiId 있음): 하나면 특별 · 보통 무엇이든.
 *  - 글과 섞인 줄: 그 하나가 특별 이모티콘일 때만(보통 이모지는 글 속 장식 — R138 · D-275 그대로). */
export function seatEmojiIdOf(m: SeatEmojiMsg, isSpecial: (id: number) => boolean): number | null {
  if (m.system || emojiCountOf(m) !== 1) return null;
  if (m.emojiId) return m.emojiIds?.length ? m.emojiIds[0]! : m.emojiId;
  const sp = splitEmojiText(m.text ?? '').find((p) => p.kind === 'sp');
  return sp && sp.kind === 'sp' && isSpecial(sp.id) ? sp.id : null;
}

/** 휴대폰 큰 반응(특별 이모티콘만) — 자리와 같은 조건 */
export function floatEmojiIdOf(m: SeatEmojiMsg, isSpecial: (id: number) => boolean): number | null {
  const id = seatEmojiIdOf(m, isSpecial);
  return id !== null && isSpecial(id) ? id : null;
}
