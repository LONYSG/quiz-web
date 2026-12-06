// =============================================================================
// ★★★ R127 — 메뉴 창 틀 하나(찬종 2026-11-29 "각 메뉴마다 뜨는 위치가 다르니까 이상해. 통일시켜 … 뒤로가기 버튼이 왼쪽 상단에")
//
//   머리줄 = 왼쪽 위 [← 뒤로] · 제목 · 오른쪽 위 [×]. 자리는 popup.ts 의 한 규칙(★ R138 C: PC = 연 단추 가운데 아래(화면 안으로) · 위 막대 밖 · 창 안의 다음 창 = 화면 가운데).
//   [← 뒤로] = 창 안의 더 깊은 단계(inner)가 있으면 한 단계 · 아니면 쌓인 앞 창(메뉴)으로 · 둘 다 없으면 단추를 그리지 않는다(빈 자리 없음).
//   [×] 는 맨 뒤에 그린다(키보드 차례 = 뒤로 → 내용 → 닫기 · 자리는 CSS 로 오른쪽 위). 열리면 초점이 창 안으로.
//   본문은 .sheet-body 안에서 스크롤(머리줄 · ×는 늘 보인다).
// =============================================================================

import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';
import Icon from './Icon.js';
import PopupClose from './PopupClose.js';
import { SHEET_PLACED, sheetBack, sheetPlace, useSheetNav } from './popup.js';

interface Props {
  /** popup.ts 의 창 id */
  id: string;
  /** 창마다의 꼴(폭 · 여백) — 자리는 .sheet 가 정한다 */
  className: string;
  /** 제목(글이면 pop-title · 아니면 그대로 — 예: ⚙ 탭 줄) */
  title: ReactNode;
  label?: string;
  onClose: () => void;
  /** 닫을 수 없는 창(닉네임을 바꿔야 함) */
  closable?: boolean;
  /** 창 안의 더 깊은 단계에서 한 단계 위로(없으면 null) */
  inner?: (() => void) | null;
  role?: 'dialog' | 'alertdialog';
  /** 확인 창 — 제목 줄 없이 ✕ 만(제목은 본문) */
  bare?: boolean;
  data?: Record<string, string | undefined>;
  /** 메뉴 창 자리(--sheet-top · --sheet-right)를 따르나 — 아니면 틀(머리 · ✕)만 같고 자리는 창 CSS 그대로(로그인 화면 아래 줄의 설정) */
  place?: boolean;
  children: ReactNode;
}

export default function Sheet({ id, className, title, label, onClose, closable = true, inner = null, role = 'dialog', bare = false, data, place = true, children }: Props) {
  const nav = useSheetNav(id);
  const ref = useRef<HTMLDivElement>(null);
  // ★★★ R142 D3 (찬종 12-06 "로그아웃할까요에서 뒤로가기 버튼이 이상해 · pc 도") — 예/아니요를 묻는 확인 창(bare)에는 뒤로가기를 두지 않는다([취소]가 그 일 · 메뉴에서 열어도)
  const showBack = inner !== null || (!bare && nav.canBack);
  // 열리면 초점이 창 안으로(안에 이미 초점이 있으면 그대로 — autoFocus 입력칸 · 확인 버튼)
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const t = window.setTimeout(() => {
      if (!el.isConnected || el.contains(document.activeElement)) return;
      el.focus({ preventScroll: true });
    }, 0);
    return () => window.clearTimeout(t);
  }, [id]);
  // ★★★ R138 C (찬종 12-03 "초대는 초대버튼 바로 아래 … 게임 설정은 중앙") — PC 가로 자리: 제 폭을 재서
  //   단추 아래(anchor) = 단추 가운데 아래 · 화면 밖이면 안으로 민다(오른쪽 끝 단추는 결과적으로 오른쪽 끝 맞춤) / 가운데(center) = 화면 가운데.
  //   그리기 전에(useLayoutEffect) · 제 크기가 바뀌면(내용을 늦게 받는 창) 다시. 휴대폰은 CSS 가 아래 끝(R135 F-1) — 여기 값은 안 쓴다.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !place) return undefined;
    const fit = () => {
      // 크기는 그린 상자(offset) — 열리는 움직임(scale)이 끼면 getBoundingClientRect 가 작게 나온다
      const r = { width: el.offsetWidth, height: el.offsetHeight };
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const { mode, cx } = sheetPlace();
      if (mode === 'center') {
        el.style.setProperty('--sheet-left', `${Math.max(8, Math.round((vw - r.width) / 2))}px`);
        el.style.setProperty('--sheet-top-own', `${Math.max(8, Math.round((vh - r.height) / 2))}px`);
      } else {
        el.style.setProperty('--sheet-left', `${Math.max(8, Math.min(vw - 8 - r.width, Math.round(cx - r.width / 2)))}px`);
        el.style.removeProperty('--sheet-top-own');
      }
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    window.addEventListener(SHEET_PLACED, fit);
    window.addEventListener('resize', fit);
    return () => {
      ro.disconnect();
      window.removeEventListener(SHEET_PLACED, fit);
      window.removeEventListener('resize', fit);
    };
  }, [id, place, nav.center]);
  const head = bare ? null : (
    <div className={`pop-head sheet-head${showBack ? ' has-back' : ''}`}>
      {showBack && (
        <button type="button" className="ghost tiny pop-back" data-pop-back aria-label="뒤로" onClick={() => (inner ? inner() : sheetBack())}>
          <Icon icon={ChevronLeft} />
        </button>
      )}
      {typeof title === 'string' ? <p className="pop-title">{title}</p> : title}
    </div>
  );
  return (
    <>
    {/* ★★★ R135 F-1 — 휴대폰: 뒤 어둠 한 장(.modal-back 안에서 열린 창은 CSS 가 숨긴다 — 이미 어둠이 있다) */}
    {place && <div className={`sheet-dim${nav.center ? ' at-center' : ''}`} aria-hidden="true" />}
    <div
      ref={ref}
      tabIndex={-1}
      className={`${place ? 'sheet ' : ''}sheet-frame ${className}${nav.swapped ? ' sheet-swap' : ''}${bare ? ' sheet-bare' : ''}${place && nav.center ? ' sheet-center' : ''}`}
      role={role}
      aria-modal={role === 'alertdialog' ? true : undefined}
      aria-label={label ?? (typeof title === 'string' ? title : undefined)}
      data-sheet={id}
      {...Object.fromEntries(Object.entries(data ?? {}).map(([k, v]) => [`data-${k}`, v]))}
    >
      {bare && showBack && (
        <div className="pop-head sheet-head has-back">
          <button type="button" className="ghost tiny pop-back" data-pop-back aria-label="뒤로" onClick={() => (inner ? inner() : sheetBack())}>
            <Icon icon={ChevronLeft} />
          </button>
        </div>
      )}
      {head}
      <div className="sheet-body">{children}</div>
      {closable && <PopupClose onClose={onClose} className="sheet-close" />}
    </div>
    </>
  );
}
