// =============================================================================
// ★★★ R179 — 봇의 머리와 게임 사이의 약속 (게임 공통 — 라이어게임도 이 꼴을 쓴다)
//
//   게임 → 머리 : 볼 것(look) — 봇이 볼 수 있는 것만. 무엇을 넣는지는 게임 쪽 한 곳이 정한다(캐치마인드 = draw/botLook.ts).
//   머리 → 게임 : 행동(act) — "하고 싶은 것"일 뿐이다. 한 줄씩 흘러와도 된다. 규칙 검사 · 막힌 말 · 때가 지났는지는 늘 게임이 본다.
//
//   ★ 머리는 느리고 · 죽고 · 늦게 답하고 · 엉뚱한 값을 낸다고 본다 → 부르는 길은 bot/think.ts 하나(시간 끝 · 지난 답 버리기 · 거두기).
//   ★ 진짜 머리(R180)는 이 파일의 BotBrain 을 만들어 setBotBrain 으로 끼운다. 머리가 없으면 도담을 부를 수 없다(rooms/bot.ts).
// =============================================================================

import { botModeOk, type BotMode, type BotVoice, type RoomMode } from '@quiz/shared';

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
  /** ★ R188 — 도담이 찍은 답(말이 아니라) · eye = 말 머리가 아니라 눈이 찍었다(말 머리에게 알려 줘야 안다) */
  tried?: 'mouth' | 'eye';
  /** ★ R185 — 온 때(오래 기다린 말인지 머리가 안다) */
  at?: number;
  /** ★ R186 — 방에 던진 말을 건넬 때: 그 뒤로 지나간 친구들 말의 수(얘기가 넘어갔는지 머리가 안다) */
  passed?: number;
  /** ★ R184 — 새 대화를 열 때도 빠지지 않는 사실(설명 · 변론 원문 · 공개된 일) */
  fact?: true;
}
/** ★ R180 — 듣기: 새 채팅이 누구에게 한 말인지 */
export interface BotEar {
  /** 도담이 그리는 중이면 낱말, 아니면 null */
  word: string | null;
  drawer: string;
  /** ★ R188 — 도담은 이미 맞혔고 친구들은 아직 찾는 중(아껴 부르기에서만) */
  solved?: boolean;
  /** ★ R184 — 라이어: 지금 장면 한 줄(위 둘 대신) */
  scene?: string;
  /** ★ R186 — 도담이 지금 답하고 있는 말(그 답은 아직 방에 안 떴다) — 이어 묻는 말이 누구에게 하는 말인지 알 수 있게 */
  answering?: BotLine[];
  lines: BotLine[];
}
export interface BotHeard {
  /** 도담에게 온 줄 · 방 모두에게 던진 줄(사람이 한 말만 센 번호 — 1부터) */
  me: number[];
  all: number[];
  /** ★ R184 — 답을 기다리지는 않지만 도담과 놀자는 말(글 B) */
  play?: number[];
}
/** 더 부르면 안 된다(월 한도 · 크레딧 · 열쇠) — 그 판에서 조용히 멈춘다 */
export class BotStop extends Error {}
/** ★ R184 — 글에 비밀이 없다고 우리가 정한 오류(기록에 글까지 남겨도 된다) */
export class BotFault extends Error {}
/**
 * ★ R184 — 기록에 남길 오류: 우리가 쓴 글(BotFault)이 아니면 종류 이름과 자리(스택의 at 줄)만 — 예외 글에 모델이 낸 원문 · 건넨 글이 들어 있을 수 있다
 */
export function bareError(err: unknown): Error {
  if (err instanceof BotFault) return err;
  const e = err instanceof Error ? err : null, out = new Error(e ? e.constructor.name : typeof err);
  out.stack = `${out.message}\n${(e?.stack ?? '').split('\n').filter((l) => /^\s+at /.test(l)).slice(0, 8).join('\n')}`;
  return out;
}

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
  /** ★ R184 — 주문한 인물을 부르는 호칭(선장님 · 할머니). 이것으로 시작하는 말은 도담에게 온 말이다 */
  calls?(): string[];
  /** ★ R188 — 아껴 부르는 머리: 그림만 바뀐 것은 새 눈(draw.fresh)에 맡기고 · 이름 부른 온전한 말은 듣기를 기다리지 않는다 */
  lean?: boolean;
  /** ★ R184 — 놀자는 말(play)을 따로 듣는 글인가 */
  playful?: boolean;
  /** ★ R184 — 방에 보인 줄 · 소식 하나(차례대로 한 번씩). 머리가 지녔다가 다음에 부를 때 건넨다 */
  note?(l: BotLine): void;
  /** ★ R184 — 방금 부른 것을 없던 일로 한다(때가 지나 다 내보내지 못함). did = 그래도 이미 나간 것 */
  undo?(did: string[]): void;
  /** 판이 끝났다 — 켜 둔 것을 닫는다 */
  close(): void;
}

export interface BotBrain {
  name: string;
  /** 판을 시작할 때 한 번 */
  open(info: { roomId: string; gameId: string | null; mode: string; people?: string[]; order?: string | null; voice?: BotVoice | null }): BotMind;
  /** ★★★ R185 — 게임 밖(로비 · 카운트다운 · 결과 화면)에서 떠드는 머리. 없으면 게임이 시작돼야 말한다(rooms/lounge.ts) */
  lounge?(info: { roomId: string; people?: string[]; order?: string | null; voice?: BotVoice | null; onSpend: (usd: number) => void }): BotMind;
  /** ★ R180 — 곧 시작한다(카운트다운) — 미리 해 둘 것(주문 풀기) */
  warm?(order: string | null, voice?: BotVoice | null): void;
}

/** ★ R183 — 머리는 방식마다 따로 끼운다. 그 방식의 머리가 없으면 설정을 켜도 부를 수 없다(끼우는 곳 = bot/key.ts) */
const brains: Record<BotMode, BotBrain | null> = { draw: null, liar: null };
export const botBrain = (mode: RoomMode | undefined = 'draw'): BotBrain | null => (botModeOk(mode) ? brains[mode] : null);
export function setBotBrain(b: BotBrain | null, mode: BotMode = 'draw'): void {
  brains[mode] = b;
}
