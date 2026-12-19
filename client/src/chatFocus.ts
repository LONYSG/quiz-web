// =============================================================================
// ★★★ R161 1-3 — PC 에서 초점이 채팅 칸(혼자 하기 = 답 칸)을 떠나지 않게(찬종 12-20 한/영 먹통 · R142 E1 을 방 전체로)
//
// 잰 것(R161 재현 장치 — 진짜 윈도 한글 입력기 · tmp/r161/before-ime.md): PC 방에서 채팅 칸에 초점이 있다가
//   ⓐ 채팅 기록 · 참가자 칸 · 머리 줄 · 이모티콘 고르기를 누르거나 묻는 창이 닫히면 초점이 body · 단추로 떨어지고 되돌리는 코드가 없었다
//     → 그다음 친 글은 아무 데도 안 들어가고, 사람은 채팅 칸을 다시 눌러야 했다.
//   ⓑ Alt 만 눌렀다 떼면 윈도 크롬 · 엣지는 브라우저 메뉴(⋮)로 키보드 초점을 옮긴다 — 페이지의 activeElement 는 채팅 칸 그대로라
//     코드로는 못 알아채고, 그다음 치는 글 · 한/영 키는 페이지에 안 온다.
// 고침: ① 방 안 누름은 채팅 칸 초점을 빼앗지 않는다(Lobby — 글 치는 칸 · 채팅 기록 글 고르기는 뺌)
//       ② 묻는 창 · 팝업이 닫히면 초점은 채팅 칸으로(returnFocusToChat)
//       ③ Alt 를 떼어도 브라우저 메뉴로 가지 않게(keyup 의 기본 동작만 막음 · key 가 'Alt' 일 때만 — 한/영 키로 쓰는 오른쪽 Alt 는 key 가 HangulMode 라 건드리지 않음)
// 휴대폰은 하지 않는다(키보드를 내려야 판이 보이는 때가 있다 — R040 C-3 · R146 · R156 그대로).
// =============================================================================

import { isMobileUi } from './uiMode.js';

const visible = (el: Element | null): el is HTMLElement => !!el && (el as HTMLElement).getClientRects().length > 0;

/** 지금 화면의 "치는 칸"(방 = 채팅 칸 · 혼자 하기 = 답 칸) */
export function chatField(): HTMLInputElement | null {
  const els = [...document.querySelectorAll<HTMLInputElement>('[data-chat-input], [data-solo-input]')];
  return els.find((e) => visible(e) && !e.disabled) ?? null;
}

const isTextEntry = (el: Element | null): boolean => {
  if (!el || !(el instanceof HTMLElement)) return false;
  if (el.isContentEditable) return true;
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) return true;
  if (el instanceof HTMLInputElement) return !['button', 'submit', 'checkbox', 'radio', 'range', 'color', 'file', 'reset', 'image'].includes(el.type);
  return false;
};

/** 열린 창(묻는 창 · 시트 · 팝업)이 있나 — 있으면 그 창이 초점을 가진다 */
const dialogOpen = (): boolean => !!document.querySelector('.modal-back, [role="dialog"]:not([hidden]), [role="alertdialog"]');

/**
 * 창이 닫힌 뒤: 초점이 body · 사라진 요소 · 방 안의 단추에 있으면 채팅 칸으로(PC 만).
 *   글 치는 다른 칸 · 아직 열린 다른 창이면 그대로.
 */
export function returnFocusToChat(delay = 0): void {
  if (typeof window === 'undefined') return;
  window.setTimeout(() => {
    if (isMobileUi() || dialogOpen()) return;
    const f = chatField();
    if (!f) return;
    const a = document.activeElement;
    if (a === f) return;
    if (a && a !== document.body && a.isConnected && isTextEntry(a)) return;
    f.focus({ preventScroll: true });
  }, delay);
}

let altGuard = false;
/** Alt 를 떼어도 브라우저 메뉴로 초점이 가지 않게(PC · 방 · 혼자 하기에서만 — 치는 칸이 화면에 있을 때) */
export function installAltMenuGuard(): void {
  if (altGuard || typeof window === 'undefined') return;
  altGuard = true;
  window.addEventListener(
    'keyup',
    (e) => {
      if (e.key !== 'Alt' || isMobileUi()) return;
      if (!chatField()) return;
      e.preventDefault();
    },
    true,
  );
}
