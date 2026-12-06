// =============================================================================
// ★★★ PC / 모바일 판정 (R050 · D-232 — 찬종 확정)
//
// ★ 찬종: "중요한건 넓은 화면 크기 + 단축키 사용(키보드 환경)이 필수라는거야. 이 환경에서만 웹(pc) ui 와 pc 아이콘을 적용하고
//   이 외라면 모바일 취급이 맞는거 같음." · "태블릿이나 갤럭시 폴드 같은류 … 모바일형으로 잘 나타나게"
// ★ PC = `(hover: hover) and (pointer: fine)` **그리고** 화면 폭 ≥ PC_MIN_WIDTH(지금 PC 배치 기준 1000px). 그 밖은 전부 모바일 UI.
//   → 옛 기준(폭만 999px 이하)에서 **넓은 터치 기기**(iPad 가로 · 갤럭시 탭 가로 · 폴드 펼침)가 모바일로 바뀐다.
// ★ 창 크기 · 입력 장치가 바뀌면(태블릿에 키보드 · 트랙패드 연결 등) 다시 판정한다 (matchMedia change + resize).
// ★ CSS 는 `<html class="ui-pc | ui-mobile">` 를 본다 — 옛 `@media (max-width: 999px)` 규칙은 `:where(.ui-mobile) …` 로,
//   `@media (min-width: 1000px)` 는 `:where(.ui-pc) …` 로 바꿨다(:where 라 우선순위가 그대로다 — 옛 규칙과 같은 순서로 이긴다).
//   480px 같은 "아주 좁은 폰" 규칙은 폭 그대로 둔다.
// ★ 서버에는 'pc' | 'mobile' 을 알린다(client.device) — 참여자 칸 🖥/📱 과 기록. 판정 · 점수에는 쓰지 않는다.
// =============================================================================

import { useEffect, useState } from 'react';

export type UiMode = 'pc' | 'mobile';

/** ★ 지금 PC 배치(3열 · 참여자 칸)가 시작되는 폭. CSS 와 같은 값 */
export const PC_MIN_WIDTH = 1000;

const FINE_QUERY = '(hover: hover) and (pointer: fine)';

/** 지금 환경을 잰다 (DOM 을 바꾸지 않는다) */
export function detectUiMode(): UiMode {
  if (typeof window === 'undefined') return 'pc';
  // ★ 검사(ui-check)가 강제로 정할 수 있다 — 사람 설정이 아니다
  try {
    const forced = localStorage.getItem('qw.uiMode');
    if (forced === 'pc' || forced === 'mobile') return forced;
  } catch {
    /* 없음 */
  }
  const fine = window.matchMedia(FINE_QUERY).matches;
  return fine && window.innerWidth >= PC_MIN_WIDTH ? 'pc' : 'mobile';
}

let current: UiMode | null = null;

// =============================================================================
// ★★★ R143 E · F · G (찬종 12-06 아이패드 미니6 · docs/27 §1) — 모바일 UI 안의 기기 꼴
//   phone       휴대폰 세로(지금 배치)
//   phone-land  휴대폰 가로 → "세로로 돌려 주세요" 화면(게임은 뒤에서 그대로 · RotateAsk.tsx)
//   tablet-port 태블릿 세로 · 폴드 펼침 → 휴대폰 배치를 넓게(G)
//   tablet-land 태블릿 가로 → 판 왼쪽 · 채팅 오른쪽 두 열(F)
// ★ 휴대폰 / 태블릿 = **화면(screen)의 짧은 변** ≥ TABLET_MIN_SHORT. 창 크기가 아니라 화면 — 안드로이드 옛 꼴은 키보드가 오면 창 높이가 줄어
//   휴대폰 세로가 "가로"로 보일 수 있다(360×340). 잰 값(R143 · Playwright 기기 목록 + 찬종 사진): 휴대폰 짧은 변 343~484(아이폰 가로 343 ·
//   갤럭시 S24 360 · 아이폰 Pro Max 430 · 폴드 겉 화면 484) · 태블릿 614~1080(아이패드 미니 가로 보이는 높이 614 · 갤럭시 탭 S9 640 ·
//   아이패드 744~810 · 폴드 펼침 928) → 가운데 550.
// ★ 휴대폰 가로도 화면 방향으로 본다(창 방향 아님 — 위와 같은 까닭) · 글을 치는 중(입력칸 초점)에는 휴대폰 세로에서 가로로 바꾸지 않는다(키보드 흉내 360×340 같은 창).
// ★ 태블릿 가로 / 세로는 창 방향(분할 화면에서 세로로 좁은 창이면 세로 꼴).
// =============================================================================
export type FormFactor = 'pc' | 'phone' | 'phone-land' | 'tablet-port' | 'tablet-land';
export const TABLET_MIN_SHORT = 550;
let currentForm: FormFactor | null = null;

const typingNow = (): boolean => {
  const a = document.activeElement;
  return Boolean(a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA'));
};

export function detectForm(mode: UiMode = detectUiMode()): FormFactor {
  if (typeof window === 'undefined' || mode === 'pc') return 'pc';
  try {
    const forced = localStorage.getItem('qw.form');
    if (forced === 'phone' || forced === 'phone-land' || forced === 'tablet-port' || forced === 'tablet-land') return forced;
  } catch {
    /* 없음 */
  }
  // 터치 기기만(마우스로 좁힌 PC 창은 옛 휴대폰 배치 그대로)
  const touch = window.matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints ?? 0) > 0;
  if (!touch) return 'phone';
  const sw = window.screen?.width || window.innerWidth;
  const sh = window.screen?.height || window.innerHeight;
  if (Math.min(sw, sh) >= TABLET_MIN_SHORT) return window.innerWidth > window.innerHeight ? 'tablet-land' : 'tablet-port';
  const land = sw > sh && window.innerWidth > window.innerHeight;
  if (land && !(typingNow() && currentForm === 'phone')) return 'phone-land';
  return 'phone';
}

export function formFactor(): FormFactor {
  return currentForm ?? detectForm();
}

function applyForm(next: FormFactor): void {
  const el = document.documentElement;
  el.dataset.form = next;
  el.classList.toggle('form-tablet', next === 'tablet-port' || next === 'tablet-land');
  el.classList.toggle('tab-land', next === 'tablet-land');
  el.classList.toggle('tab-port', next === 'tablet-port');
  el.classList.toggle('phone-land', next === 'phone-land');
  if (currentForm === next) return;
  const first = currentForm === null;
  currentForm = next;
  if (!first) window.dispatchEvent(new CustomEvent('qw:form', { detail: next }));
}

/** 화면 코드가 기기 꼴 변화에 맞춰 다시 그리게 */
export function useFormFactor(): FormFactor {
  const [f, setF] = useState<FormFactor>(formFactor());
  useEffect(() => {
    const on = (e: Event) => setF((e as CustomEvent<FormFactor>).detail);
    window.addEventListener('qw:form', on);
    setF(formFactor());
    return () => window.removeEventListener('qw:form', on);
  }, []);
  return f;
}

/** 지금 판정 (installUiMode 전이면 바로 잰다) */
export function uiMode(): UiMode {
  return current ?? detectUiMode();
}

/** 모바일 UI 인가 (옛 `matchMedia('(max-width: 999px)')` 자리) */
export function isMobileUi(): boolean {
  return uiMode() === 'mobile';
}

function apply(next: UiMode): void {
  const el = document.documentElement;
  el.classList.toggle('ui-pc', next === 'pc');
  el.classList.toggle('ui-mobile', next === 'mobile');
  el.dataset.ui = next;
  if (current === next) return;
  const first = current === null;
  current = next;
  if (!first) window.dispatchEvent(new CustomEvent('qw:ui-mode', { detail: next }));
}

/** ★ 첫 렌더 전에 부른다(main.tsx) — 클래스를 붙이고 바뀌면 다시 판정한다 */
export function installUiMode(): void {
  apply(detectUiMode());
  applyForm(detectForm(current ?? detectUiMode()));
  const re = () => {
    apply(detectUiMode());
    applyForm(detectForm(current ?? detectUiMode()));
  };
  // ★★★ R143 — 글을 다 치고 초점이 빠지면(휴대폰 가로 판정을 미뤘던 것) 다시 본다
  document.addEventListener('focusout', () => requestAnimationFrame(re));
  window.addEventListener('resize', re);
  window.addEventListener('orientationchange', re);
  try {
    window.matchMedia(FINE_QUERY).addEventListener('change', re);
  } catch {
    /* 옛 브라우저 */
  }
}

/** 화면 코드가 판정 변화에 맞춰 다시 그리게 */
export function useUiMode(): UiMode {
  const [mode, setMode] = useState<UiMode>(uiMode());
  useEffect(() => {
    const on = (e: Event) => setMode((e as CustomEvent<UiMode>).detail);
    window.addEventListener('qw:ui-mode', on);
    setMode(uiMode());
    return () => window.removeEventListener('qw:ui-mode', on);
  }, []);
  return mode;
}
