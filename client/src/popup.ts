// =============================================================================
// ★★★ 팝업은 한 번에 하나 (R041 · 건우: "팝업은 하나만 존재할 수 있다")
//
// ★ 판단: **새 팝업이 열리면 먼저 것은 닫힌다** (새 것을 막지 않는다) — 사람이 방금 누른 것이 보이는 편이 자연스럽다.
// ★ 이 규칙에 들어가는 것 (전부 같은 저장소): 확인 팝업(나가기 · 강제 종료 · 방장 넘기기 · 강퇴/차단) ·
//   상단 메뉴 창(✏️ 프로필 · ⚙ 설정 · ⓘ 안내 · 👥 참여자) · 이모티콘 창 · 단축키 목록 · 사진 편집기.
//   → 화면 위에 떠 있는 창은 언제나 최대 하나다.
// =============================================================================

import { useCallback, useSyncExternalStore } from 'react';
import { chatField, returnFocusToChat } from './chatFocus.js';
import { isMobileUi } from './uiMode.js';

let current: string | null = null;
const listeners = new Set<() => void>();
const emit = () => {
  for (const l of listeners) l();
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** 이 팝업을 연다 — 열려 있던 다른 팝업은 닫힌다 */
export function openPopup(id: string): void {
  if (current === id) return;
  beforeOpen(current, id, false);
  current = id;
  emit();
}

/** 닫는다. id 를 주면 그 팝업이 열려 있을 때만 */
export function closePopup(id?: string): void {
  if (current === null || (id !== undefined && current !== id)) return;
  const wasSheet = SHEET_POPUPS.has(current);
  current = null;
  stack = [];
  swapped = false;
  if (wasSheet) {
    dropHist();
    restoreFocus(opener);
  } else returnFocusToChat(); // ★★★ R161 1-3 — 작은 칸(이모티콘 · 색 등)이 닫혀도 PC 는 채팅 칸으로(치는 칸이 없는 화면 · 휴대폰은 아무 일 없음)
  emit();
}

/** 지금 열린 팝업 (없으면 null) */
export function useCurrentPopup(): string | null {
  return useSyncExternalStore(subscribe, () => current);
}

/** [열려 있나, 열기/닫기] — useState 처럼 쓴다 */
export function usePopup(id: string): [boolean, (next: boolean | ((open: boolean) => boolean)) => void] {
  const cur = useCurrentPopup();
  const set = useCallback(
    (next: boolean | ((open: boolean) => boolean)) => {
      const v = typeof next === 'function' ? next(current === id) : next;
      if (v) openPopup(id);
      else closePopup(id);
    },
    [id],
  );
  return [cur === id, set];
}

// =============================================================================
// ★★★ R127 — 메뉴 창은 한 자리 · 한 틀 · 뒤로가기 (찬종 2026-11-29 "메뉴 팝업이 메뉴 버튼 있는 곳에서 나와야 … 각 메뉴마다 뜨는 위치가
//   다르니까 이상해. 통일시켜 … 뒤로가기 버튼이 왼쪽 상단에 있어서 다른 메뉴들로도 돌아갈 수 있어야")
//
//   ★ 자리 규칙 하나: 창(sheet)은 **연 단추 바로 아래 · 단추의 오른쪽 끝에 맞춰** 열린다(PC · 모바일 · 첫 화면 · 방 안 모두).
//     ☰ 메뉴 → 창 · 창 → 창(설정 → 로그아웃 확인 …)은 앞 창의 자리를 **넘겨받는다**(같은 위 · 같은 오른쪽 · 움직임 없이 내용만 바뀜).
//     단추 없이 열린 창(단축키 · 다른 화면의 링크)은 보이는 ☰ 단추 아래(없으면 오른쪽 위 기본 자리).
//     자리는 <html> 의 --sheet-top · --sheet-right 두 값 — 여는 순간(그리기 전에) 정해진다 → 덜 그려진 채 다른 데 보이는 틀이 없다.
//   ★ 뒤로: 창 → 창으로 넘어오면 앞 창을 쌓는다 · [← 뒤로] 는 하나 위로(맨 위면 메뉴). 단추에서 바로 연 창은 쌓인 게 없어 [← 뒤로] 가 없다.
//   ★ 모바일 기기 뒤로가기 = [← 뒤로](쌓인 게 없으면 닫기) — 창이 열릴 때 기록 한 칸을 넣고 popstate 를 먼저 받는다.
//   ★ 닫히면 연 단추로 초점을 돌려준다.
// =============================================================================

/** 메뉴 목록(☰) — 첫 화면 'gb-menu' · 방 안 모바일 'menu' */
export const MENU_POPUPS: ReadonlySet<string> = new Set(['drawsolo-report', 'gb-menu', 'menu']);
/** 이 자리 규칙을 따르는 창 */
export const SHEET_POPUPS: ReadonlySet<string> = new Set(['gb-menu', 'menu', 'gb-code', 'profile', 'shop', 'prefs', 'info', 'report', 'logout', 'friends', 'invite', 'leave', 'notices', 'feedback-last', 'topics', 'room-more', 'room-manage', 'draw-chat', 'draw-more', 'draw-hint', 'guest-signup']);

let stack: string[] = [];
let swapped = false;
let anchorEl: Element | null = null;
let opener: HTMLElement | null = null;
let pressed: { el: Element; at: number } | null = null;

const pressedNow = (): Element | null => (pressed && performance.now() - pressed.at < 1500 && pressed.el.isConnected ? pressed.el : null);

function visible(el: Element | null): el is HTMLElement {
  return !!el && (el as HTMLElement).offsetParent !== null && el.getBoundingClientRect().width > 0;
}

/** ★★★ R138 C — 창마다 "제 단추"(위 막대) — 단축키 · 다른 화면에서 열려도 그 단추가 보이면 그 아래 */
const OWN_BUTTON: Record<string, string> = {
  invite: '#invite-btn',
  friends: '#friends-btn',
  notices: '#bell-btn',
  profile: '#rename-btn',
  shop: '#shop-btn',
  prefs: '[data-gear-btn], .prefs.gear > .prefs-toggle',
  'feedback-last': '#feedback-last-btn',
  'gb-menu': '#gb-menu-btn',
  menu: '#menu-btn',
};
const TOP_BAR = '.room-tools, .room-head, .gb-head, .home-bar';

function pickAnchor(id: string): Element | null {
  const p = pressedNow();
  // 위 막대의 단추만(그 안에 그려진 창 · 편집기 속 단추는 아니다 — 프로필 사진 편집기가 머리 줄 DOM 안에 있다)
  if (p && p.closest(TOP_BAR) && !p.closest('[role="dialog"], [role="alertdialog"], .modal, .modal-back, [data-sheet]')) return p;
  const own = OWN_BUTTON[id];
  if (own) {
    const el = [...document.querySelectorAll(own)].find((e) => visible(e) && e.closest(TOP_BAR));
    if (el) return el;
  }
  // ★ R138 C — 휴대폰은 창이 아래 끝이라 자리 값은 쓰지 않지만 초점 돌려주기 · 옛 동작을 위해 ☰ 를 둔다. PC 는 없으면 가운데(오른쪽 위로 "떨어지지" 않는다)
  if (document.documentElement.classList.contains('ui-mobile')) {
    for (const bid of ['gb-menu-btn', 'menu-btn']) {
      const el = document.getElementById(bid);
      if (visible(el)) return el;
    }
  }
  return null;
}

/** ★★★ R138 C — 지금 창의 자리 방식: 단추 아래(anchor) · 화면 가운데(center) · 단추 가운데 x */
let mode: 'anchor' | 'center' = 'anchor';
let anchorCx = 0;
export function sheetPlace(): { mode: 'anchor' | 'center'; cx: number } {
  return { mode, cx: anchorCx };
}

/** 창 자리 값(--sheet-top · --sheet-right · 단추 가운데 x) — 앵커 단추 아래(가로는 Sheet.tsx 가 제 폭을 재서 단추 가운데 아래 · 화면 안으로) */
export function placeSheet(): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  let top = 56;
  let right = 12;
  if (anchorEl && anchorEl.isConnected) {
    const r = anchorEl.getBoundingClientRect();
    if (r.width > 0) {
      top = Math.round(r.bottom + 6);
      right = Math.round(window.innerWidth - r.right);
      anchorCx = Math.round(r.left + r.width / 2);
      // 모바일은 시트 하나(같은 폭 · 같은 오른쪽) — 위 막대 단추 묶음의 오른쪽 끝에 맞춘다([친구] 도 ☰ 와 같은 자리)
      const tools = root.classList.contains('ui-mobile') ? anchorEl.closest('.room-tools') : null;
      if (tools) right = Math.round(window.innerWidth - tools.getBoundingClientRect().right);
    }
  }
  right = Math.max(8, Math.min(right, window.innerWidth - 120));
  top = Math.max(8, Math.min(top, window.innerHeight - 160));
  root.style.setProperty('--sheet-top', `${top}px`);
  root.style.setProperty('--sheet-right', `${right}px`);
  window.dispatchEvent(new Event(SHEET_PLACED));
}
/** 자리 값이 바뀌었다(Sheet.tsx 가 가로를 다시 잰다) */
export const SHEET_PLACED = 'qw:sheet-placed';

// ── 모바일 기기 뒤로가기 — 창이 열려 있는 동안 기록 한 칸
let histToken: string | null = null;
let ignorePops = 0;
function pushHist(): void {
  if (typeof window === 'undefined' || histToken) return;
  histToken = Math.random().toString(36).slice(2);
  window.history.pushState({ ...(window.history.state ?? {}), qwSheet: histToken }, '');
}
function dropHist(): void {
  const t = histToken;
  if (!t) return;
  histToken = null;
  // 앱이 그 사이 다른 주소로 가지 않았을 때만(우리 칸이 맨 위일 때만) 되돌린다
  window.setTimeout(() => {
    if (window.history.state?.qwSheet === t) {
      ignorePops += 1;
      window.history.back();
    }
  }, 0);
}
if (typeof window !== 'undefined') {
  window.addEventListener('popstate', (e) => {
    if (ignorePops > 0) {
      ignorePops -= 1;
      e.stopImmediatePropagation();
      return;
    }
    if (!histToken || current === null || !SHEET_POPUPS.has(current)) return;
    // 우리 칸을 떠났다 = 기기 뒤로가기 → [← 뒤로]
    e.stopImmediatePropagation();
    histToken = null;
    if (stack.length > 0) {
      sheetBack();
      pushHist();
    } else closeSheetsFromHistory();
  });
  // 누른 단추(창을 연 단추 — 앵커 · 초점 돌려주기)
  const note = (e: Event) => {
    const t = e.target as Element | null;
    const b = t?.closest?.('button, a, [role="button"], [role="tab"]');
    if (b) pressed = { el: b, at: performance.now() };
  };
  window.addEventListener('pointerdown', note, true);
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') note(e);
  }, true);
  window.addEventListener('resize', () => {
    if (current !== null && SHEET_POPUPS.has(current)) placeSheet();
  });
}

function closeSheetsFromHistory(): void {
  const o = opener;
  stack = [];
  swapped = false;
  current = null;
  emit();
  restoreFocus(o);
}

function restoreFocus(o: HTMLElement | null): void {
  opener = null;
  // ★★★ R161 1-3 — 방 · 혼자 하기(치는 칸이 있는 화면)에서 연 창은 닫히면 채팅 칸으로(PC) — 연 단추로 돌아가면 그다음 글이 아무 데도 안 들어갔다
  if (!isMobileUi() && chatField() && (!o || o.closest('.room, [data-solo]'))) {
    returnFocusToChat();
    return;
  }
  if (!o) return;
  window.setTimeout(() => {
    const a = document.activeElement;
    if (o.isConnected && visible(o) && (!a || a === document.body || !a.isConnected)) o.focus({ preventScroll: true });
  }, 0);
}

/** 창 → 창 · 메뉴 → 창 사이를 정한다(openPopup 이 부른다) */
/** 창이 잠깐 내준 자리(창 → 창 아닌 것 — 사진 편집기 · 사진 지우기 확인): 그 창이 다시 열리면 같은 자리 · 같은 뒤로 */
let parked: { id: string; anchor: Element | null; stack: string[]; mode: 'anchor' | 'center' } | null = null;

function beforeOpen(prev: string | null, id: string, back: boolean): void {
  if (!SHEET_POPUPS.has(id)) {
    if (prev !== null && SHEET_POPUPS.has(prev)) {
      dropHist();
      parked = { id: prev, anchor: anchorEl, stack: [...stack], mode };
    } else parked = null;
    stack = [];
    swapped = false;
    return;
  }
  const back2 = parked && parked.id === id && prev !== null && !SHEET_POPUPS.has(prev) ? parked : null;
  parked = null;
  const p = pressedNow();
  const fromInside = prev !== null && SHEET_POPUPS.has(prev) && !!p && (p.closest('[data-sheet]') as HTMLElement | null)?.dataset.sheet === prev;
  if (back) {
    // 뒤로 — 앞 창의 제 자리로(☰ 메뉴 · ⚙ 는 제 단추 아래 · 단추가 없으면 가운데)
    const was = mode;
    anchorEl = pickAnchor(id);
    mode = anchorEl ? 'anchor' : 'center';
    swapped = was === mode;
  } else if (fromInside && prev) {
    stack.push(prev);
    // ★★★ R138 C 3 (찬종 12-03) — 창 안에서 여는 다음 창은 앞 창 자리를 이어받지 않고 화면 가운데.
    //   ☰ 메뉴는 "단추 목록"이라 예외 — ☰ → 포인트샵 등은 ☰ 단추 아래 그 자리(R127 그대로 · 움직임 없이 내용만 바뀜)
    if (MENU_POPUPS.has(prev)) swapped = true;
    else {
      swapped = false;
      mode = 'center';
    }
  } else if (back2) {
    // 편집기 · 확인에서 돌아옴 — 앞 자리 · 앞 뒤로 그대로(연 단추 · 초점 돌려줄 곳도 그대로)
    stack = back2.stack;
    swapped = false;
    anchorEl = back2.anchor;
    mode = back2.mode;
  } else {
    stack = [];
    swapped = false;
    anchorEl = pickAnchor(id);
    // ★★★ R138 C 2 — 위 막대 밖의 단추(방 설정 요약 칸 등) · 제 단추가 없는 창 = 화면 가운데(오른쪽 위 기본 자리로 떨어지지 않는다)
    mode = anchorEl ? 'anchor' : 'center';
    opener = (p as HTMLElement | null) ?? (document.activeElement as HTMLElement | null);
  }
  placeSheet();
  if (prev === null || !SHEET_POPUPS.has(prev)) pushHist();
}

/** [← 뒤로] — 쌓인 앞 창으로(없으면 닫기) */
export function sheetBack(): void {
  const to = stack.pop();
  if (to === undefined) {
    closePopup();
    return;
  }
  beforeOpen(current, to, true);
  current = to;
  emit();
}

/** 이 창에 [← 뒤로] 가 있나 · 움직임 없이 바뀐 창인가 */
export function useSheetNav(id: string): { canBack: boolean; swapped: boolean; center: boolean } {
  const cur = useCurrentPopup();
  return { canBack: cur === id && stack.length > 0, swapped: cur === id && swapped, center: cur === id && mode === 'center' };
}
