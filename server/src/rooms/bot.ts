// =============================================================================
// ★★★ R178 — 방의 봇 자리(도담) — room.bot
//
//   ★ room.players 에 넣지 않는다. 그 명단은 소켓 · 계정 id · DB 외래키가 있는 사람이라는 전제로 쓰인다 —
//     빈 방 닫기 · 방장 넘기기 · 일시정지 · 순위 · 업적 · 전적 · 투표 분모가 전부 사람만 세는 것이 저절로 맞는다.
//     봇을 같이 세는 곳은 둘뿐: 정원(registry seatsTaken) · 색(registry pickColorIndex).
//   ★ 넣고 빼는 것은 방장이 로비에서만. 방장이 바뀌거나 · 방식을 바꾸거나 · 설정이 꺼지면 settleBot 이 "지금도 있을 수 있나"를 다시 본다.
//     게임 중에는 보지 않는다(그 게임이 끝날 때까지 남는다) — 로비로 돌아온 순간 다시 본다.
//   ★ 이 파일은 전부 동기다. DB(설정 · 지인 표시)를 읽는 것은 부르는 쪽(socket)이 먼저 한다.
// =============================================================================

import { BOT_CALL, BOT_MODES, BOT_NAME, BOT_REFUSE_TEXT, botHostOk, botModeOk, botModeText, cleanBotOrder, type BotOrder, type BotRefuse, type BotRoomView } from '@quiz/shared';
import { botBrain } from '../bot/brain.js';
import { botShut } from '../bot/money.js';
import { botSettings, botSettingsOf, onBotSettingsChanged } from '../bot/settings.js';
import { emitToPlayer } from './emit.js';
import { allRooms, pickColorIndex, roomFull } from './registry.js';
import { broadcastSystem } from './systemChat.js';
import type { Room } from './types.js';
import { logLine } from '../log.js';

/** 이 계정이 이 방의 방장으로서 봇을 부를 수 있나(설정 · 지인 · 손님) */
function hostOk(room: Room, accountId: string, mode = room.settings.mode): boolean {
  // ★ R179 — 머리가 없으면 관리 페이지에서 켜도 부를 수 없다 · ★ R183 머리도 여는 범위도 방식마다 따로
  if (!botBrain(mode)) return false;
  const p = room.players.get(accountId);
  if (!p || room.hostAccountId !== accountId) return false;
  return botHostOk(botSettingsOf(mode), { accountId, isFriend: p.isFriend === true, isGuest: p.isGuest === true });
}

/** 이 방장이 도담을 부를 수 있는 방식들 */
const openModes = (room: Room, accountId: string) => BOT_MODES.filter((m) => hostOk(room, accountId, m));
/** ★ R183 — 거절 글(다른 방식에서만 되면 그 방식을 말한다) */
export const botRefuseText = (room: Room, accountId: string, why: BotRefuse): string => (why === 'mode' ? botModeText(openModes(room, accountId)) : BOT_REFUSE_TEXT[why]);
/** 어느 방식이든 열려 있나 */
export const botOpenAny = (): boolean => BOT_MODES.some((m) => botSettingsOf(m).open !== 'off');

/** 넣을 수 없는 까닭(넣을 수 있으면 null) */
export function botAddBlock(room: Room, accountId: string): BotRefuse | null {
  if (room.hostAccountId !== accountId) return 'not_host';
  if (!hostOk(room, accountId)) return openModes(room, accountId).length ? 'mode' : 'closed';
  if (room.state !== 'LOBBY' || room.startingGame) return 'state';
  if (room.bot) return 'already';
  if (roomFull(room)) return 'full';
  // ★ R180 — 한도 · 크레딧 · 열쇠: 단추는 그대로 두고 누르면 정한 글만(진짜 까닭은 관리 페이지)
  if (botShut(room.settings.minigameRounds, room)) return 'dev';
  return null;
}

/** ★ R180 — 지금 게임을 시작하면 쓸 주문(켜져 있고 · 비지 않았고 · 쓴 사람이 지금 방장이고 · 관리 설정이 열어 둔 때) */
export function botOrderOf(room: Room): string | null {
  const o = room.botOrder;
  return o && o.on && o.text && o.by === room.hostAccountId && botSettings().orders ? o.text : null;
}
/** 방장이 주문을 고친다(로비에서만 · 도담이 앉아 있을 때) */
export function setBotOrder(room: Room, accountId: string, order: BotOrder): BotRefuse | null {
  if (room.hostAccountId !== accountId) return 'not_host';
  if (!hostOk(room, accountId) || !botSettings().orders) return 'closed';
  if (room.state !== 'LOBBY' || room.startingGame || !room.bot) return 'state';
  room.botOrder = { text: cleanBotOrder(order.text), on: order.on, by: accountId };
  const p = room.players.get(accountId);
  if (p) emitToPlayer(p, 'room.bot', botViewFor(room, accountId));
  return null;
}
/** ★ R180 — 돈이 모자라 시작하지 못했다(로비) */
export const dropBotQuietly = (room: Room): void => void (room.bot && dropBot(room, '돈'));

export function addBot(room: Room, accountId: string): BotRefuse | null {
  const block = botAddBlock(room, accountId);
  if (block) return block;
  room.bot = { name: BOT_NAME, colorIndex: pickColorIndex(room), joinOrder: room.nextJoinOrder++ };
  logLine('bot', '앉음', { room: room.id });
  broadcastBot(room);
  broadcastSystem(room, `${BOT_CALL} 님이 입장했습니다.`);
  return null;
}

export function removeBot(room: Room, accountId: string): BotRefuse | null {
  if (room.hostAccountId !== accountId) return 'not_host';
  if (room.state !== 'LOBBY' || room.startingGame) return 'state';
  if (room.bot) dropBot(room, '방장이 뺌');
  return null;
}

function dropBot(room: Room, why: string): void {
  room.bot = null;
  logLine('bot', '나감', { room: room.id, why });
  broadcastBot(room);
  broadcastSystem(room, `${BOT_CALL} 님이 나갔습니다.`);
}

/** 로비에 있는 방의 봇이 지금도 있을 수 있나 — 아니면 조용히 나간다. 게임 중이면 아무것도 안 한다 */
export function settleBot(room: Room): void {
  if (!room.bot || room.state !== 'LOBBY') return;
  if (room.bot.score !== undefined) {
    delete room.bot.score; // ★ R183 — 점수는 그 게임(결과까지)에서만
    broadcastBot(room);
  }
  if (!botModeOk(room.settings.mode)) dropBot(room, '방식 바뀜');
  else if (!hostOk(room, room.hostAccountId)) dropBot(room, '방장 · 설정');
}

/** 이 사람에게 보일 봇 칸(보일 것이 없으면 null — 꺼진 서버의 방 상태는 전과 똑같다) */
export function botViewFor(room: Room, accountId: string): BotRoomView | null {
  const canAdd = hostOk(room, accountId);
  if (!room.bot && !canAdd) return null;
  const seat = room.bot ? { ...room.bot } : null;
  if (!canAdd) return { seat, canAdd };
  const { price, priceUnit, orderPrice } = botSettingsOf(room.settings.mode), { orders } = botSettings();
  const mine = room.botOrder?.by === accountId ? room.botOrder : undefined;
  return { seat, canAdd, price: { price, priceUnit, orderPrice }, order: orders ? { text: mine?.text ?? '', on: mine?.on ?? false } : null };
}

/** 봇 칸을 방 사람마다 다시 보낸다(방장에게만 단추) */
export function broadcastBot(room: Room): void {
  for (const p of room.players.values()) emitToPlayer(p, 'room.bot', botViewFor(room, p.accountId));
}

/** 방장이 바뀐 뒤 — 자리를 다시 보고, 단추가 새 방장에게 옮겨 가게 */
export function botHostChanged(room: Room): void {
  settleBot(room);
  if (room.bot || botOpenAny()) broadcastBot(room);
}

/** ★ R183 — 방식이 바뀐 뒤: 그 방식에 못 앉으면 나가고, 앉을 수 있으면 자리 · 주문은 그대로 두고 값만 새 방식 것으로 다시 보인다 */
export function botModeChanged(room: Room): void {
  settleBot(room);
  if (room.bot || botOpenAny()) broadcastBot(room);
}

// 관리 페이지에서 여는 범위를 바꾸면 — 로비의 방은 자리를 다시 보고, 모든 방의 단추를 새로
onBotSettingsChanged(() => {
  for (const room of allRooms()) {
    settleBot(room);
    broadcastBot(room);
  }
});
