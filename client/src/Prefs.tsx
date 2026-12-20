// =============================================================================
// 테마·소리 설정 (R033)
//
// ★ 건우가 **게임 안에서 바로** 테마와 소리를 바꿔 보고 고른다 — 시안을 따로 보여 주지 않는다.
// ★ 어디에 두나 — 화면 맨 아래 푸터의 "🎨 테마 · 🔊 소리" 버튼. 누르면 위로 작은 창이 열린다.
//   ★ 근거: 푸터는 모든 화면에 있고, 위로 여는 창은 **문서 높이를 늘리지 않는다** (한 화면 게이트).
//   ★ 단축키 — Alt+T 테마 바꾸기 / Alt+M 소리 전부 켜기·끄기 (방 안에서는 단축키 목록에도 보인다)
// =============================================================================

import { useIsGuest } from './guest.js';
import { MINE, loadPoints, loadSoloMe } from './mine.js';
import { useWarm } from './warm.js';
import type { PointBalance } from './api.js';
import type { SoloMeView } from '@quiz/shared';
import BlockList from './gongbang/BlockList.js';
import { useEffect, useState } from 'react';
import { usePopup } from './popup.js';
import ConfirmModal from './ConfirmModal.js';
import Sheet from './Sheet.js';
import {
  BGMS,
  getSoundPrefs,
  setSoundPrefs,
  toggleMuteAll,
  type SoundPrefs,
} from './sound.js';
import { cycleTheme, getTheme, setTheme, THEMES, type ThemeId } from './theme.js';
import Icon from './Icon.js';
import { Palette, Settings, Volume2, VolumeX } from 'lucide-react';
import { setGearTab, useGearTab, type GearTab } from './gearTab.js';
import { ManageRows, useManageCtx } from './gongbang/RoomManage.js';
import InfoText from './InfoText.js';
import { replayTour } from './Tour.js';
import { ReportPick } from './AppReport.js';
import { useUiMode } from './uiMode.js';

/**
 * ★ 방 안에서는 Lobby 의 단축키 목록이 Alt+T / Alt+M 을 맡는다 (목록에 보이게 하려고).
 *   그때 여기 전역 키는 쉰다 — 두 곳이 같이 받으면 한 번 누를 때 두 번 바뀐다.
 */
let roomOwnsKeys = false;
export function setRoomOwnsKeys(v: boolean): void {
  roomOwnsKeys = v;
}

interface Props {
  /**
   * ★ R035 — 'gear' = 방 안 상단 바의 ⚙ (아래로 열리고 로그아웃까지 담는다).
   *   기본('footer') = 방 밖 화면 맨 아래 (위로 열린다).
   */
  variant?: 'footer' | 'gear';
  onLogout?: () => void;
  /**
   * ★★ R067 (D-300 · A91) — PC 방 위 막대의 ⚙ = 탭 셋(설정 · 안내 · 제보). 위 막대 7 → 5(초대 · 친구 · 포인트샵 · ⚙ · 나가기).
   *   모바일(☰ 의 "설정")은 탭 없이 설정만(☰ 가 이미 모아 둔다).
   */
  tabs?: boolean;
}

const GEAR_TABS: { id: GearTab; label: string }[] = [
  { id: 'settings', label: '설정' },
  { id: 'info', label: '안내' },
  { id: 'report', label: '제보' },
];

/** 손님 · 기록 없음 — 창 없이 바로(렌더 뒤 한 번) */
function GuestLoginGo({ onGo }: { onGo: () => void }) {
  useEffect(() => onGo(), [onGo]);
  return null;
}

export default function Prefs({ variant = 'footer', onLogout, tabs = false }: Props) {
  // ★★★ R162 — 손님(로그아웃 자리 = "로그인")
  const guest = useIsGuest();
  const gPts = useWarm<PointBalance>(guest ? MINE.points : null, loadPoints, false)?.balance ?? 0;
  const gSolo = useWarm<SoloMeView>(guest ? MINE.soloMe : null, loadSoloMe, false) ?? null;
  const guestHasRecord = guest && (gPts > 0 || (gSolo?.runs ?? 0) > 0);
  const mobile = useUiMode() === 'mobile';
  const gearTab = useGearTab();
  const tabbed = tabs && variant === 'gear' && !mobile;
  // ★★★ R135 G (PC) — 방장이면 "방 관리" 탭(휴대폰 ☰ 의 방 관리 묶음과 같은 줄 · 같은 차례)
  const manage = useManageCtx();
  // ★★★ R139 1-G — 방 관리는 로비 [방 관리] 단추로 옮겼다 · ⚙ 에는 판 중 "게임 종료"만(판 화면에서 닿을 곳)
  const manageHere = manage?.inGame === true;
  const gearTabs = manageHere ? [{ id: 'manage' as GearTab, label: '게임' }, ...GEAR_TABS] : GEAR_TABS;
  const tab: GearTab = tabbed ? (gearTab === 'manage' && !manageHere ? 'settings' : gearTab) : 'settings';
  // ★ R041 — 팝업은 한 번에 하나 (popup.ts). 방 밖(footer)도 같은 규칙
  const [open, setOpen] = usePopup('prefs');
  const [theme, setThemeState] = useState<ThemeId>(getTheme());
  const [sound, setSound] = useState<SoundPrefs>(getSoundPrefs());

  // 다른 곳(단축키)에서 바꿔도 이 창이 따라온다
  useEffect(() => {
    const onTheme = (e: Event) => setThemeState((e as CustomEvent<ThemeId>).detail);
    const onSound = (e: Event) => setSound({ ...(e as CustomEvent<SoundPrefs>).detail });
    window.addEventListener('qw:theme', onTheme);
    window.addEventListener('qw:sound', onSound);
    return () => {
      window.removeEventListener('qw:theme', onTheme);
      window.removeEventListener('qw:sound', onSound);
    };
  }, []);

  // ★ 방 밖(로그인·방 목록)에서도 단축키가 먹게 한다
  // ★★ R043 A-9 — 테마(Alt+T)·소리(Alt+M) 단축키 비활성화 (주석 — 되돌릴 때 아래 return 줄을 지운다)
  useEffect(() => {
    return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (roomOwnsKeys || e.isComposing || !e.altKey || e.ctrlKey || e.metaKey) return;
      // ★ R034 — 자판 위치(e.code)로 본다 (shortcuts.ts codeOf 주석)
      if (e.code === 'KeyT') {
        e.preventDefault();
        cycleTheme();
      } else if (e.code === 'KeyM') {
        e.preventDefault();
        toggleMuteAll();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // ★ 창 밖을 누르거나 Esc 면 닫는다
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e: PointerEvent) => {
      if (!(e.target as Element).closest('.prefs')) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, setOpen]);

  const muted = !sound.bgmOn && !sound.sfxOn && !sound.chatOn;
  // ★ R043 A-6 — 로그아웃도 확인 팝업
  const [logoutOpen, setLogoutOpen] = usePopup('logout');

  // ★★ R035 — 창 안의 설명 문장을 지웠다 (건우: "설명은 숨겨라"). 소리 규칙 설명은 방 안 ⓘ 안내에 있다
  return (
    <div className={variant === 'gear' ? `prefs gear${tabbed ? ' gear-tabbed' : ''}` : 'prefs'}>
      <button
        type="button"
        className="ghost tiny prefs-toggle"
        aria-expanded={open}
        aria-label={tabbed ? '설정, 안내, 제보' : '테마, 소리, 로그아웃'}
        data-gear-btn={tabbed ? '1' : undefined}
        onClick={() => {
          // ★ R067 — 위 막대 ⚙ 는 늘 설정 탭부터(Alt+B 는 제보 탭)
          if (tabbed && !open) setGearTab('settings');
          setOpen((v) => !v);
        }}
        title={tabbed ? '설정, 안내, 제보 (Alt+B 제보)' : '테마와 소리 (Alt+T 테마, Alt+M 소리)'}
      >
        {/* ★ R041 (건우) — 웹은 글자까지 ("초대·안내·나가기는 글자가 있는데 톱니만 아이콘"), 모바일은 아이콘만 (.lbl) */}
        {variant === 'gear' ? (
          <>
            <Icon icon={Settings} />
            <span className="lbl">설정</span>
          </>
        ) : (
          <>
            {/* ★★★ R165 1 — 아이콘 + 제 글을 한 묶음씩(틈 = --ico-gap · 묶음 사이는 더 넓게 + 가는 세로 금) — 옛 빈칸 글은 휴대폰 inline-flex 에서 사라져 "테마소리"가 붙어 보였다 */}
            <span className="pt-grp" data-pt="theme">
              <Icon icon={Palette} />
              <span className="pt-lbl">테마</span>
            </span>
            <span className="pt-grp" data-pt="sound">
              <Icon icon={muted ? VolumeX : Volume2} />
              <span className="pt-lbl">소리</span>
            </span>
          </>
        )}
      </button>

      {open && (
        <Sheet
          id="prefs"
          className={`prefs-pop${tabbed ? ` gear-tabs tab-${tab}` : ''}`}
          label={tabbed ? '설정, 안내, 제보' : '설정'}
          data={{ 'gear-pop': tabbed ? tab : undefined }}
          place={variant === 'gear'}
          onClose={() => setOpen(false)}
          title={
            tabbed ? (
              <div className="gear-tab-row" role="tablist" aria-label="⚙ 탭">
                {gearTabs.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    className={tab === t.id ? 'seg-btn active' : 'seg-btn'}
                    aria-selected={tab === t.id}
                    data-gear-tab={t.id}
                    onClick={() => setGearTab(t.id)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            ) : (
              '설정'
            )
          }
        >
          {tab === 'manage' && <ManageRows endOnly />}
          {tab === 'info' && <InfoText />}
          {tab === 'report' && <ReportPick />}
          {tab === 'settings' && (
          <>
          <p className="prefs-title">테마</p>
          <div className="seg">
            {THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                className={theme === t.id ? 'seg-btn active' : 'seg-btn'}
                aria-pressed={theme === t.id}
                title={t.desc}
                data-theme-btn={t.id}
                onClick={() => setTheme(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>

          <p className="prefs-title">
            소리
          </p>
          <label className="prefs-row">
            <input
              type="checkbox"
              checked={sound.bgmOn}
              onChange={(e) => setSoundPrefs({ bgmOn: e.target.checked })}
            />
            배경음악
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={sound.bgmVol}
              aria-label="배경음악 음량"
              onChange={(e) => setSoundPrefs({ bgmVol: Number(e.target.value) })}
            />
          </label>
          {/* ★★★ R142 D5 — 곡 알약 다섯 = 같은 폭 칸(한 줄에 다 들어가면 한 줄 · 아니면 줄마다 같은 폭 · 가운데) */}
          <div className="seg bgm-pick" data-bgm-row>
            {BGMS.map((b) => (
              <button
                key={b.id}
                type="button"
                className={sound.bgm === b.id ? 'seg-btn active' : 'seg-btn'}
                data-bgm={b.id}
                aria-pressed={sound.bgm === b.id}
                onClick={() => setSoundPrefs({ bgm: b.id, bgmOn: true })}
              >
                {b.label}
              </button>
            ))}
          </div>

          <label className="prefs-row">
            <input
              type="checkbox"
              checked={sound.sfxOn}
              onChange={(e) => setSoundPrefs({ sfxOn: e.target.checked })}
            />
            효과음
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={sound.sfxVol}
              aria-label="효과음 음량"
              onChange={(e) => setSoundPrefs({ sfxVol: Number(e.target.value) })}
            />
          </label>
          {/* ★★ R038 — 채팅 소리: 내 귀에 들리는 것만 (남에게 들리는 것은 끌 수 없다) */}
          <label className="prefs-row">
            <input
              type="checkbox"
              checked={sound.chatOn}
              onChange={(e) => setSoundPrefs({ chatOn: e.target.checked })}
            />
            채팅 소리
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={sound.chatVol}
              aria-label="채팅 소리 음량"
              onChange={(e) => setSoundPrefs({ chatVol: Number(e.target.value) })}
            />
          </label>
          {/* ★ R117 — 공방: 가린 사람 목록(있을 때만) */}
          <BlockList />
          {/* ★★★ R135 I-4 — 안내 창의 "처음 안내 다시 보기"를 여기로(안내 창 링크는 "게임별 규칙" 하나) */}
          <button type="button" className="link-btn prefs-tour" data-info-tour onClick={() => replayTour()}>
            처음 안내 다시 보기
          </button>
          {onLogout && (
            <button type="button" className="ghost tiny prefs-logout" onClick={() => setLogoutOpen(true)}>
              {guest ? '로그인' : '로그아웃'}
            </button>
          )}
          </>
          )}
        </Sheet>
      )}
      {/* ★★★ R162 — 손님: 기록(포인트 · 혼자 하기)이 없으면 묻지 않고 로그인 화면으로 · 있으면 "사라져요" 를 묻는다(찬종: 중요한 결정 앞에는 확인) */}
      {logoutOpen && onLogout && guest && !guestHasRecord && <GuestLoginGo onGo={() => { setLogoutOpen(false); onLogout(); }} />}
      {logoutOpen && onLogout && guest && guestHasRecord && (
        <ConfirmModal
          sheet="logout"
          kind="guest-login"
          title="로그인하면 지금 손님 기록은 사라져요"
          note="새로 가입하면 이어집니다."
          actions={[
            {
              label: '로그인',
              tone: 'danger',
              onClick: () => {
                setLogoutOpen(false);
                onLogout();
              },
            },
          ]}
          onCancel={() => setLogoutOpen(false)}
        />
      )}
      {logoutOpen && onLogout && !guest && (
        <ConfirmModal
          sheet="logout"
          kind="logout"
          title="로그아웃할까요?"
          actions={[
            {
              label: '로그아웃',
              tone: 'danger', // ★ R145 B (찬종 12-07) — 로그아웃 단추 = 빨강(갈색 주황 아님 · 다른 주황 자리는 그대로)
              onClick: () => {
                setLogoutOpen(false);
                onLogout();
              },
            },
          ]}
          onCancel={() => setLogoutOpen(false)}
        />
      )}
    </div>
  );
}
