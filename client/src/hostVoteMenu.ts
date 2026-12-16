// =============================================================================
// ★★★ R157 2부 (찬종 12-17 "메뉴 안에 넣는게 낫지 않을까") — 휴대폰 방장 [바로 투표] = ≡ 메뉴 항목
//   LiarStage 가 "지금 휴대폰 방장이 바로 투표를 할 수 있다"(설명 · 토론 단계)일 때만 채운다 → MobileMenu 가 "게임 종료" 바로 위에 항목을 그린다.
//   아이패드 · PC 는 머리 줄 단추(1부) — 여기는 비어 있다(메뉴에 항목이 생기지 않는다).
// =============================================================================

import { useSyncExternalStore } from 'react';

export interface HostVoteMenu {
  /** 이미 보냈다(단계가 바뀔 때까지 다시 못 보냄 — 1부 단추의 연타 막기와 같은 열쇠) */
  sent: boolean;
  run: () => void;
}

let cur: HostVoteMenu | null = null;
const listeners = new Set<() => void>();

export function setHostVoteMenu(v: HostVoteMenu | null): void {
  if (cur === v) return;
  cur = v;
  listeners.forEach((l) => l());
}

export function useHostVoteMenu(): HostVoteMenu | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => cur,
  );
}
