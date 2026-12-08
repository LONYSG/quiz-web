// =============================================================================
// ★★★ R146 — 보이는 영역 맞춤 한 길(찬종 12-07 "화면과 컴포넌트가 무너지지 않는것, 전체 틀에 스크롤 생기지 않는것")
//
//   옛 길(R075 · R143 D): 키보드 열림(<html class="kb-open"> · --vvh · --vvt)을 **방 화면(Lobby.tsx)만** 재고 붙였다 →
//     ① 혼자 하기(방 밖 화면)는 키보드가 떠도 맞춤이 없었다(R145 "미판정" A4 — 흉내 탓이 아니라 길이 없음 · R146 0부)
//     ② 미니게임 방은 맞춤 목록(KB_FIT_STATES)에 없었다(A2) — 머리 줄이 보이는 영역 위로 밀림
//     ③ 문턱이 "보이는 높이 < 키보드 없는 높이의 80%" → 아이패드 미니 가로(614)의 짧은 키보드 막대(74~114 · 보이는 500~540 = 81~88%)는 열림이 아님(A8)
//     ④ 키보드 없이 낮은 화면(휴대폰 폭 × 높이 600 아래 — 화면 나누기 · 플렉스 꼴 · 인앱 브라우저 막대)은 맞춤이 없었다(A9)
//   고침: 앱 전체에서 한 번 재고(main.tsx installViewportFit) · 방 · 혼자 하기가 같은 값(useViewportFit)을 쓴다.
//     kb-open = 입력칸에 초점 + 보이는 높이가 키보드 없는 높이보다 KB_MIN_PX 이상 줄었다(비율이 아니라 "줄었는가")
//     vh-low  = 휴대폰 꼴(모바일 UI · 폰 가로 '돌려 달라는 화면' 빼고)에서 키보드 없는 보이는 높이 < LOW_H(600 — 아이폰 SE 360×600 은 그대로)
//     맞춤(.room.kb-fit · .solo-fit) = kb-open 또는 vh-low — 판이 보이는 영역에 딱 맞고 넘칠 것은 여백 → 꾸밈 그림 → 채팅 기록(0줄까지) 순으로 준다.
//   키보드가 없고 높이 600 이상이면 아무것도 바뀌지 않는다(평소 화면 1px 그대로 — R146 정렬 ③).
// =============================================================================
import { useEffect, useState } from 'react';
import { formFactor, isMobileUi } from './uiMode.js';

/** 키보드 없이 이 높이 아래면 낮은 화면 맞춤(아이폰 SE 360×600 은 평소 그대로) */
export const LOW_H = 600;
/** 보이는 높이가 이만큼 줄면 키보드(또는 키보드 막대)가 떴다 — 주소창이 접히고 펴지는 양(약 50)보다 조금 작게 · 외장 키보드 막대 74~ 는 잡는다 */
export const KB_MIN_PX = 48;

export interface ViewportFit {
  kbOpen: boolean;
  low: boolean;
}
let state: ViewportFit = { kbOpen: false, low: false };
const EVT = 'qw:vfit';
/** 키보드가 떠 있는 채 보이는 높이가 바뀌었을 때(window 이벤트 · detail = 높이) */
export const SIZE_EVT = 'qw:vfit-size';

const typing = (): boolean => {
  const a = document.activeElement;
  return Boolean(a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA'));
};

export function viewportFit(): ViewportFit {
  return state;
}

/** ★ 첫 렌더 전에 한 번(main.tsx) — 옛 Lobby.tsx R075 · R143 D ① ④ 의 잼을 그대로 옮기고 문턱 · 낮은 화면을 더했다 */
export function installViewportFit(): void {
  const vv = window.visualViewport;
  const root = document.documentElement;
  // ★★★ R143 D ① — 키보드 없는 높이는 창 폭(방향)마다 따로 · innerHeight(사파리 · 새 크롬은 키보드가 와도 그대로)도 바닥으로
  const fullBy = new Map<number, number>();
  const fullNow = (): number => {
    const k = Math.round(window.innerWidth);
    // ★★★ R146 — 글을 치지 않는 동안(키보드가 뜰 수 없음)의 높이가 곧 키보드 없는 높이다 → 그 값으로 바꾼다(옛: 가장 큰 값만 — 창을 낮게 줄이면 "키보드 열림"으로 셌다)
    const f = typing() || !vv ? Math.max(fullBy.get(k) ?? 0, window.innerHeight) : Math.max(window.innerHeight, vv.height);
    fullBy.set(k, f);
    return f;
  };
  let open = false;
  let saved = 0;
  let lastH = 0;
  // 키보드 없는 보이는 높이(낮은 화면 판정) — 키보드가 떠 있는 동안은 옛 값을 둔다(옛 안드로이드는 키보드가 innerHeight 를 줄인다)
  let freeH = window.innerHeight;
  const mark = (): void => {
    const kbOn = open && typing() && isMobileUi();
    // 키보드 없는 높이 = 키보드가 떠 있지 않은 동안의 창 높이(innerHeight — 사파리는 키보드가 와도 그대로 · 화면 나누기 · 배율은 바뀐다)
    //   ★ 입력칸에 초점만 있고 키보드가 없을 때(외장 키보드 · PC 배율 853×480 의 채팅 칸)도 지금 높이로 — 옛 "글을 치는 중이면 옛 값"은 라이어 내 차례(초점이 채팅 칸)에서 맞춤이 안 걸렸다(R146 훑기)
    if (!open) freeH = Math.round(window.innerHeight);
    const low = isMobileUi() && formFactor() !== 'phone-land' && freeH < LOW_H;
    root.classList.toggle('kb-open', kbOn);
    root.classList.toggle('vh-low', low);
    if (kbOn && vv) {
      const h = Math.round(vv.height);
      root.style.setProperty('--vvh', `${h}px`);
      root.style.setProperty('--vvt', `${Math.round(vv.offsetTop)}px`);
      // 키보드가 떠 있는 채 보이는 높이가 바뀜(키보드 높이 · 막대 · 회전) → 맞춤을 다시 재는 화면(Lobby fit · 타자)에 알린다 — 화면 코드가 visualViewport 를 따로 읽지 않게
      if (h !== lastH) window.dispatchEvent(new CustomEvent(SIZE_EVT, { detail: h }));
      lastH = h;
    } else {
      lastH = 0;
      root.style.removeProperty('--vvh');
      root.style.removeProperty('--vvt');
    }
    if (state.kbOpen !== kbOn || state.low !== low) {
      state = { kbOpen: kbOn, low };
      window.dispatchEvent(new CustomEvent<ViewportFit>(EVT, { detail: state }));
    }
  };
  const onFocus = (e: FocusEvent): void => {
    if (e.target instanceof HTMLInputElement && !open) saved = window.scrollY;
  };
  const onResize = (): void => {
    if (vv && vv.height < fullNow() - KB_MIN_PX) {
      open = true;
    } else if (open) {
      open = false;
      // ★ R039 — 키보드가 내려가면 올라가기 전 화면 위치로
      window.scrollTo({ top: saved });
    }
    mark();
  };
  const onBlur = (): void => {
    requestAnimationFrame(mark);
  };
  // ★★★ R143 D ④ — 사파리는 회전 중 resize 를 옛 값으로 한 번만 줄 수 있다 → 창 크기 · 방향이 바뀌면 다음 그림 · 0.25초 · 0.6초에 다시 잰다
  const timers: number[] = [];
  const settle = (): void => {
    for (const t of timers.splice(0)) window.clearTimeout(t);
    requestAnimationFrame(onResize);
    timers.push(window.setTimeout(onResize, 250), window.setTimeout(onResize, 600));
  };
  fullNow();
  document.addEventListener('focusin', onFocus);
  document.addEventListener('focusout', onBlur);
  if (vv) {
    vv.addEventListener('resize', onResize);
    vv.addEventListener('scroll', mark);
  }
  window.addEventListener('resize', settle);
  window.addEventListener('orientationchange', settle);
  // 휴대폰 ↔ PC 판정 · 기기 꼴이 바뀌면(uiMode.ts) 낮은 화면도 다시
  window.addEventListener('qw:ui-mode', () => requestAnimationFrame(mark));
  window.addEventListener('qw:form', () => requestAnimationFrame(mark));
  mark();
}

/** 화면 코드가 맞춤 상태(키보드 · 낮은 화면)에 따라 다시 그리게 */
export function useViewportFit(): ViewportFit {
  const [v, setV] = useState<ViewportFit>(state);
  useEffect(() => {
    const on = (e: Event): void => setV((e as CustomEvent<ViewportFit>).detail);
    window.addEventListener(EVT, on);
    setV(state);
    return () => window.removeEventListener(EVT, on);
  }, []);
  return v;
}
