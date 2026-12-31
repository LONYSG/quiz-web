// ★ R179 — 보통 채팅 한 줄을 방에 올린다(사람 · 봇이 같은 길 · 옛 socket/index.ts chat.send 안쪽을 뗀 것)
import { randomUUID } from 'node:crypto';
import { emitRoom, emitRoomPerPlayer } from './emit.js';
import { pushChat } from './registry.js';
import { nextSeq } from '../seq.js';
import type { Room } from './types.js';

export function postChat(room: Room, who: { accountId: string; nickname: string; colorIndex: number }, rawNfc: string, o: { seq?: number; ts?: number; masked?: string | null } = {}): void {
  const masked = o.masked ?? null;
  const entry = { id: randomUUID(), seq: o.seq ?? nextSeq(), accountId: who.accountId, nickname: who.nickname, colorIndex: who.colorIndex, rawNfc, maskedText: masked, ts: o.ts ?? Date.now(), system: false };
  pushChat(room, entry);
  room.lounge?.heard(who, masked ?? rawNfc); // ★ R185 — 도담은 방에 보인 말을 안다(게임 중의 말은 로비로 돌아왔을 때의 앞 얘기)
  // ★★ 발신자 본인에게는 **원문**을 보낸다 (테스트 케이스 #16).
  //   ★ 근거: 자기가 무엇을 썼는지 모르면 대화가 불가능하다.
  //     ★ masked=true 는 그대로 실어 "남에게는 가려져서 나갔다" 를 알린다.
  //   ★ 개인별 분기는 emitRoomPerPlayer 하나로 한다. Phase 1 에서 만든 장치다.
  const base = { id: entry.id, seq: entry.seq, accountId: entry.accountId, nickname: entry.nickname, colorIndex: entry.colorIndex, text: masked ?? rawNfc, masked: masked !== null, ts: entry.ts, system: false };
  if (masked === null) emitRoom(room, 'chat.message', base);
  else emitRoomPerPlayer(room, 'chat.message', base, (p) => (p.accountId === who.accountId ? { text: rawNfc } : null));
}
