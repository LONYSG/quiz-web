// =============================================================================
// ★★★ 모바일 ☰ 메뉴 (R042 · 건우 확정: 모바일 상단 = [방 제목] [👥 인원] [☰])
//
// ★ 건우: "모바일에 요소가 많아져 제목이 한 글자만 보이고 … 로 처리된다. 석 삼 자 메뉴에 몰아넣든지."
// ★ ☰ 안: 초대 · 프로필(대기실에서만) · 설정 · 안내 · 나가기. 👥 는 게임 중 자주 보므로 밖에 둔다.
// ★ 팝업은 하나 (popup.ts) — 항목을 누르면 그 창(설정 · 안내 · 프로필 · 나가기 확인)이 이 자리를 넘겨받는다.
//   초대는 링크를 복사하고 메뉴에 "복사됨" 을 잠깐 보인다.
// =============================================================================

import { useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Bell, Bug, ClipboardList, Gift, Info, Link, LogOut, Pencil, Settings, UserPlus, Vote } from 'lucide-react';
import { useOpenBugReport } from './AppReport.js';
import Sheet from './Sheet.js';
import Icon from './Icon.js';
import { ManageRows, useManageCtx } from './gongbang/RoomManage.js';
import { useHostVoteMenu } from './hostVoteMenu.js';

interface Props {
  canRename: boolean;
  onInvite: () => void;
  /** ★ R043 C — 친구 · 알림 */
  onFriends: () => void;
  onNotices: () => void;
  noticeCount: number;
  friendWaiting: number;
  onProfile: () => void;
  /** ★ R049 — 포인트샵 (게임 중에도) */
  onShop: () => void;
  /** ★ R066 — 포인트샵을 아직 안 열었다(빨간 점) */
  shopDot?: boolean;
  onSettings: () => void;
  onInfo: () => void;
  /** ★★ R133 A-1 — 지난 판 문제(로비 · 내가 참가한 지난 판이 있을 때만 — 없으면 줄이 없다) */
  onLastGame?: (() => void) | null;
  onLeave: () => void;
  onClose: () => void;
}

export default function MobileMenu({ shopDot = false, onLastGame = null, canRename, onInvite, onFriends, onNotices, noticeCount, friendWaiting, onProfile, onShop, onSettings, onInfo, onLeave, onClose }: Props) {
  const openReport = useOpenBugReport();
  const manage = useManageCtx();
  // ★★★ R157 2부 — 휴대폰 방장 · 라이어 설명/토론 단계에만 "바로 투표"(게임 종료 바로 위) · 그 밖에는 줄 자체가 없다
  const hv = useHostVoteMenu();
  // 메뉴가 열린 채 단계가 넘어가 줄이 빠지면 아래 줄이 그 자리로 올라오지 않아도(창은 아래 끝에 붙어 위가 내려온다) 300ms 동안은 누름을 받지 않는다
  //   — 사라지는 순간 그 자리를 누른 손가락이 다른 줄(✕ · 게임 종료)로 가지 않게 · 초점이 그 줄에 있었으면 창으로
  const hadHv = useRef(false);
  const guardUntil = useRef(0);
  const sheetBox = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (hadHv.current && !hv) {
      guardUntil.current = performance.now() + 300;
      const a = document.activeElement;
      if (!a || a === document.body) sheetBox.current?.querySelector<HTMLElement>('.menu-modal')?.focus({ preventScroll: true });
    }
    hadHv.current = !!hv;
  }, [hv]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  return createPortal(
    <div
      ref={sheetBox}
      className="modal-back popup-back clear"
      onPointerDown={(e) => {
        if (performance.now() < guardUntil.current) return;
        if (e.target === e.currentTarget) onClose();
      }}
      onClickCapture={(e) => {
        if (performance.now() < guardUntil.current) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
    >
      <Sheet id="menu" className="modal menu-modal" title="메뉴" onClose={onClose}>
        {/* ★★★ R135 G-2 — 방장이면 맨 위 "방 관리" 묶음(정원 · 방 잠금 · 방 종류 · 게임 종료) · 그 아래 "내 것" */}
        {/* ★★★ R139 1-G — 방 관리는 로비 [방 관리] 단추로 · ☰ 에는 판 중 "게임 종료"만 */}
        {manage?.inGame && (
          <>
            <p className="menu-group">게임</p>
            <ManageRows endOnly endIcon>
              {hv && (
                <button
                  type="button"
                  className="menu-item"
                  data-menu="host-vote"
                  disabled={hv.sent}
                  onClick={() => {
                    onClose();
                    hv.run();
                  }}
                >
                  <Icon icon={Vote} /> 바로 투표
                </button>
              )}
            </ManageRows>
            <p className="menu-group">내 것</p>
          </>
        )}
        <div className="menu-list" data-arrow-nav>
          <button type="button" className="menu-item" data-menu="invite" onClick={onInvite}>
            <Icon icon={Link} /> 초대
          </button>
          <button type="button" className="menu-item" data-menu="friends" onClick={onFriends}>
            <Icon icon={UserPlus} /> 친구
            {/* ★ R044 A-4 — 받은 신청 + 받은 초대 */}
            {friendWaiting > 0 && <span className="count-badge inline">{friendWaiting > 9 ? '9+' : friendWaiting}</span>}
          </button>
          {/* ★★ R044 A-3 (건우) — 알림은 화면에서 뺐다 (친구와 겹친다). 되살리려면 이 주석을 푼다 — 07-DECISIONS D-214
          <button type="button" className="menu-item" onClick={onNotices}>
            <Icon icon={Bell} /> 알림
            {noticeCount > 0 && <span className="count-badge inline">{noticeCount > 9 ? '9+' : noticeCount}</span>}
          </button>
          */}
          {canRename && (
            <button type="button" className="menu-item" data-menu="profile" onClick={onProfile}>
              <Icon icon={Pencil} /> 프로필
            </button>
          )}
          <button type="button" className="menu-item" data-menu-shop onClick={onShop}>
            <Icon icon={Gift} /> 포인트샵
            {shopDot && <span className="menu-dot" data-shop-dot aria-label="새" />}
          </button>
          <button type="button" className="menu-item" data-menu="settings" onClick={onSettings}>
            <Icon icon={Settings} /> 설정
          </button>
          <button type="button" className="menu-item" data-menu="info" onClick={onInfo}>
            <Icon icon={Info} /> 안내
          </button>
          {/* ★★ R133 A-1 (찬종 12-01 "메뉴 안으로 넣든지 하라고 했잖아") — 위 막대의 [지난 판] 단추를 이 줄로(제보 옆 · PC 는 막대에 제보 · 지난 판이 나란히) */}
          {onLastGame && (
            <button type="button" className="menu-item" data-menu="last-game" onClick={onLastGame}>
              <Icon icon={ClipboardList} /> 지난 판 문제
            </button>
          )}
          {/* ★ R061 — 어느 화면에서든 제보(🐞) */}
          <button type="button" className="menu-item" data-menu-report onClick={openReport}>
            <Icon icon={Bug} /> 제보
          </button>
          <button type="button" className="menu-item danger-text" data-menu="leave" onClick={onLeave}>
            <Icon icon={LogOut} /> 나가기
          </button>
        </div>
      </Sheet>
    </div>,
    document.body,
  );
}
