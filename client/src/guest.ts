// =============================================================================
// ★★★ R162 — 손님(게스트) 화면 쪽 한 곳: 지금 손님인가 · 가입 안내 창 · 가입 창 열기 · 판 도중 막기
//   막는 것은 서버가 막는다(GUEST 거절). 화면은 막힌 단추를 숨기지 않고 보이게 두고, 누르면 가입 안내 창(가입 유도가 목표 — docs/27 §12).
//   창 그리기는 GuestHost.tsx(App 이 하나만 둔다).
// =============================================================================

import { useSyncExternalStore } from 'react';
import { GUEST_GATE, type GuestGate } from '@quiz/shared';

export const GUEST_GATE_EVENT = 'qw:guest-gate';
export const GUEST_SIGNUP_EVENT = 'qw:guest-signup';

let guest = false;
let playing = false;
const listeners = new Set<() => void>();
const emit = () => {
  for (const l of listeners) l();
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** App 이 계정이 바뀔 때마다 */
export function setGuestMode(on: boolean): void {
  if (guest === on) return;
  guest = on;
  emit();
}
export function isGuestNow(): boolean {
  return guest;
}
/** 지금 손님인가(화면) */
export function useIsGuest(): boolean {
  return useSyncExternalStore(subscribe, () => guest);
}

/** App 이 방 상태로 — 판 도중(문제 · 카운트다운 · 미니게임 · 라이어 · 캐치)에는 가입 권유를 띄우지 않는다(3-4 · docs/27 §12) */
export function setPlaying(on: boolean): void {
  playing = on;
}
export function isPlayingNow(): boolean {
  return playing;
}

const isGate = (v: unknown): v is GuestGate => typeof v === 'string' && v in GUEST_GATE;

/** 막힌 것을 눌렀다 · 서버가 GUEST 로 거절했다 → 가입 안내 창(판 도중이면 아무것도 안 띄움) */
export function openGuestGate(what: unknown): void {
  if (playing) return;
  window.dispatchEvent(new CustomEvent(GUEST_GATE_EVENT, { detail: isGate(what) ? what : 'signup' }));
}

/** [가입하기] → 가입 창 바로 */
export function openGuestSignup(): void {
  if (playing) return;
  window.dispatchEvent(new CustomEvent(GUEST_SIGNUP_EVENT));
}

/** 손님이면 가입 안내 창을 열고 true(부르는 쪽은 원래 일을 하지 않는다) */
export function gateIfGuest(what: GuestGate): boolean {
  if (!guest) return false;
  openGuestGate(what);
  return true;
}

/** HTTP 오류가 손님 거절이면 안내 창을 열고 true */
export function gateIfGuestError(err: unknown): boolean {
  const e = err as { code?: unknown; what?: unknown } | null;
  if (!e || e.code !== 'GUEST') return false;
  openGuestGate(e.what);
  return true;
}
