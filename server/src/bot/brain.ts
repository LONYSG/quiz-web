// =============================================================================
// ★★★ R179 — 봇의 머리와 게임 사이의 약속 (게임 공통 — 라이어게임도 이 꼴을 쓴다)
//
//   게임 → 머리 : 볼 것(look) — 봇이 볼 수 있는 것만. 무엇을 넣는지는 게임 쪽 한 곳이 정한다(캐치마인드 = draw/botLook.ts).
//   머리 → 게임 : 행동(act) — "하고 싶은 것"일 뿐이다. 한 줄씩 흘러와도 된다. 규칙 검사 · 막힌 말 · 때가 지났는지는 늘 게임이 본다.
//
//   ★ 머리는 느리고 · 죽고 · 늦게 답하고 · 엉뚱한 값을 낸다고 본다 → 부르는 길은 bot/think.ts 하나(시간 끝 · 지난 답 버리기 · 거두기).
//   ★ 진짜 머리(R180)는 이 파일의 BotBrain 을 만들어 setBotBrain 으로 끼운다. 머리가 없으면 도담을 부를 수 없다(rooms/bot.ts).
// =============================================================================

import { botModeOk, type BotMode, type RoomMode } from '@quiz/shared';

/** 봇이 볼 것 — kind 로 가른다. 함수(그림 사진)는 부를 때만 만든다 */
export interface BotLook {
  kind: string;
}
/** 머리가 낸 행동 하나(아직 믿지 않는 값) */
export type BotAct = Record<string, unknown>;

/** 채팅 · 소식 한 줄 — who 가 비면 게임 소식 */
export interface BotLine {
  who: string;
  x: string;
  /** 도담이 하려다 막힌 말(답이 비침) · 누가 불러서 버린 말 · to = 그 말이 답하던 사람 */
  blocked?: true;
  dropped?: true;
  to?: string;
  /** 도담이 실제로 내보낸 말(기억 · 듣기에만 쓴다) */
  own?: true;
}
/** ★ R180 — 듣기: 새 채팅이 누구에게 한 말인지 */
export interface BotEar {
  /** 도담이 그리는 중이면 낱말, 아니면 null */
  word: string | null;
  drawer: string;
  lines: BotLine[];
}
export interface BotHeard {
  /** 도담에게 온 줄 · 방 모두에게 던진 줄(사람이 한 말만 센 번호 — 1부터) */
  me: number[];
  all: number[];
}
/** 더 부르면 안 된다(월 한도 · 크레딧 · 열쇠) — 그 판에서 조용히 멈춘다 */
export class BotStop extends Error {}

/** 게임 한 판 동안의 머리 하나 — 기억은 이 안에(방끼리 섞이지 않게). 한 번에 think 하나만 부른다(그림왕 · 결과 한마디는 따로 겹칠 수 있다) */
export interface BotMind<L extends BotLook = BotLook> {
  /**
   * 한 번 생각하기. 행동은 나오는 대로 act 로 낸다(모아서 낼 필요 없음). 다 냈으면 끝난다(resolve) · 못 했으면 던진다.
   * signal 이 울리면 하던 요청을 끊는다 — 그 뒤의 act 는 버려진다.
   */
  think(look: L, act: (a: BotAct) => void, signal: AbortSignal): Promise<void>;
  /**
   * ★ R180 — 누구에게 한 말인지 먼저 가린다(싼 모델). 있으면 게임은 이것이 시킬 때만 think 를 부르고 · 밑그림(draw.start)과 말을 겹쳐 부르고 · draw.fresh(새 눈)도 부른다.
   *   first = 첫 줄이 오자마자 · 돌려주는 값 = 지금 끼고 싶은 까닭과 정도(0~10)
   */
  listen?(ear: BotEar, first: (h: BotHeard) => void, signal: AbortSignal): Promise<{ heart: string; itch: number } | null>;
  /** 말수 0(거의 안 낌) ~ 5(보통) ~ 10(말마다) */
  chatty?(): number;
  /** 판이 끝났다 — 켜 둔 것을 닫는다 */
  close(): void;
}

export interface BotBrain {
  name: string;
  /** 판을 시작할 때 한 번 */
  open(info: { roomId: string; gameId: string | null; mode: string; people?: string[]; order?: string | null }): BotMind;
  /** ★ R180 — 곧 시작한다(카운트다운) — 미리 해 둘 것(주문 풀기) */
  warm?(order: string | null): void;
}

/** ★ R183 — 머리는 방식마다 따로 끼운다. 그 방식의 머리가 없으면 설정을 켜도 부를 수 없다(라이어의 진짜 머리는 R184 — setBotBrain(…, 'liar')) */
const brains: Record<BotMode, BotBrain | null> = { draw: null, liar: null };
export const botBrain = (mode: RoomMode | undefined = 'draw'): BotBrain | null => (botModeOk(mode) ? brains[mode] : null);
export function setBotBrain(b: BotBrain | null, mode: BotMode = 'draw'): void {
  brains[mode] = b;
}
