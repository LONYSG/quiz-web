// ★ R183 — 지금 게임에서 움직이는 도담(그림 · 라이어 어느 쪽이든). 끝내기 · 방 닫기 · 채팅 넘기기가 게임을 몰라도 되게
import type { ActiveGame } from './types.js';

export interface PlayingBot {
  readonly alive: boolean;
  /** 사람의 말(막힌 글은 오지 않는다) */
  hear(who: string, x: string): void;
  /** 게임이 끝났다 — 하던 일을 거두고 값을 정산한다(한 번만) */
  end(why?: string): void;
}
export const botInGame = (game: Pick<ActiveGame, 'draw' | 'liar'> | null | undefined): PlayingBot | null => game?.draw?.bot ?? game?.liar?.bot ?? null;
