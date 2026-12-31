// =============================================================================
// ★★★ R179 — 봇의 머리와 게임 사이의 약속 (게임 공통 — 라이어게임도 이 꼴을 쓴다)
//
//   게임 → 머리 : 볼 것(look) — 봇이 볼 수 있는 것만. 무엇을 넣는지는 게임 쪽 한 곳이 정한다(캐치마인드 = draw/botLook.ts).
//   머리 → 게임 : 행동(act) — "하고 싶은 것"일 뿐이다. 한 줄씩 흘러와도 된다. 규칙 검사 · 막힌 말 · 때가 지났는지는 늘 게임이 본다.
//
//   ★ 머리는 느리고 · 죽고 · 늦게 답하고 · 엉뚱한 값을 낸다고 본다 → 부르는 길은 bot/think.ts 하나(시간 끝 · 지난 답 버리기 · 거두기).
//   ★ 진짜 머리(R180)는 이 파일의 BotBrain 을 만들어 setBotBrain 으로 끼운다. 머리가 없으면 도담을 부를 수 없다(rooms/bot.ts).
// =============================================================================

/** 봇이 볼 것 — kind 로 가른다. 함수(그림 사진)는 부를 때만 만든다 */
export interface BotLook {
  kind: string;
}
/** 머리가 낸 행동 하나(아직 믿지 않는 값) */
export type BotAct = Record<string, unknown>;

/** 게임 한 판 동안의 머리 하나 — 기억은 이 안에(방끼리 섞이지 않게). 한 번에 think 하나만 부른다(그림왕 · 결과 한마디는 따로 겹칠 수 있다) */
export interface BotMind<L extends BotLook = BotLook> {
  /**
   * 한 번 생각하기. 행동은 나오는 대로 act 로 낸다(모아서 낼 필요 없음). 다 냈으면 끝난다(resolve) · 못 했으면 던진다.
   * signal 이 울리면 하던 요청을 끊는다 — 그 뒤의 act 는 버려진다.
   */
  think(look: L, act: (a: BotAct) => void, signal: AbortSignal): Promise<void>;
  /** 판이 끝났다 — 켜 둔 것을 닫는다 */
  close(): void;
}

export interface BotBrain {
  name: string;
  /** 판을 시작할 때 한 번 */
  open(info: { roomId: string; gameId: string | null; mode: string }): BotMind;
}

let brain: BotBrain | null = null;
export const botBrain = (): BotBrain | null => brain;
export function setBotBrain(b: BotBrain | null): void {
  brain = b;
}
