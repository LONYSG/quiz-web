// =============================================================================
// ★★★ R127 — 안내 창은 앱에 하나(찬종 2026-11-29 "안내 버튼은 뭐 뜨는게 아무것도 없고")
//
//   ★ 원인(고치기 전): 안내 창은 머리 줄의 InfoTip(단추 + 창 한 몸)이 그렸다. 그런데
//     ① PC 는 R067 규칙 `.ui-pc .room-tools > .infotip { display: none }`(방 안 ⓘ 를 ⚙ 탭으로 옮길 때)이 첫 화면 머리 줄(.room-tools.gb-tools)에도
//        걸려 창째 숨었다 → 첫 화면 PC ☰ → 안내 = 아무것도 안 뜸.
//     ② 단추는 모든 화면에서 CSS 로 숨겨져 있었고(☰ · ⚙ 가 popup id 로 연다) 머리 줄이 없는 화면(혼자 하기)에서는 창도 없다.
//   ★ 지금: 창은 여기 하나(포털 · 어느 화면에서든 openPopup('info') 가 뜬다) · 머리 줄의 InfoTip 은 걷었다.
//     자리 · 틀은 다른 메뉴 창과 같다(Sheet) · 게임 규칙 · 출처 단계는 [← 뒤로] 가 안내로 돌린다.
// =============================================================================

import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import InfoText, { setNextInfoTab, takeInfoTab, type InfoTabKey, type InfoView } from './InfoText.js';
import Sheet from './Sheet.js';
import { openPopup, usePopup } from './popup.js';
import ContactLine from './ContactLine.js';
import { useUiMode } from './uiMode.js';
import { useDismiss } from './useDismiss.js';

/** 안내 창을 연다(탭을 고르면 그 탭으로 — 예: 혼자 하기 아이템 칸의 "더 보기" → 포인트) */
export function openInfo(tab?: InfoTabKey): void {
  if (tab) setNextInfoTab(tab);
  openPopup('info');
}

export default function InfoHost() {
  const [open, setOpen] = usePopup('info');
  const [view, setView] = useState<InfoView>('main');
  const [tab, setTab] = useState<InfoTabKey | null>(null);
  useEffect(() => {
    // ★★★ R135 I-2 (찬종 12-01 사진 1 "혼자 하기 안내는 혼자하기 에서만 해당되는 안내") — 탭을 고르지 않고 열면 연 화면에 맞는 탭이 먼저(혼자 하기 화면 = 혼자 · 그 밖 = 같이)
    if (open) setTab(takeInfoTab() ?? (document.querySelector('[data-solo]') ? 'solo' : 'play'));
    else setView('main');
  }, [open]);
  const close = useCallback(() => setOpen(false), [setOpen]);
  useDismiss(open, close, '[data-sheet="info"], [data-info-open]');
  const mobile = useUiMode() === 'mobile';
  if (!open) return null;
  const inRoom = window.location.pathname.startsWith('/r/') || document.querySelector('[data-solo]') !== null;
  return createPortal(
    <Sheet id="info" className="infotip-pop" title="안내" onClose={close} inner={view !== 'main' ? () => setView('main') : null}>
      <InfoText view={view} onView={setView} tab={tab ?? undefined} onTab={setTab} />
      {/* ★★★ R139 1-H — 휴대폰 = ☰ → 안내 맨 아래 연락처 한 줄(첫 화면에서 연 안내만 — 방 안 · 판 화면에는 없다) */}
      {mobile && view === 'main' && !inRoom && <ContactLine where="info" />}
    </Sheet>,
    document.body,
  );
}
