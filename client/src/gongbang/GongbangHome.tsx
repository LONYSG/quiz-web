// =============================================================================
// ★★★ R117 (docs/24 8절 · R116 시안 03 · 04 · 05) — 스위치 GONGBANG 을 켰을 때의 첫 화면
//
//   모바일: 로비(로고 · 프로필 · [같이 하기] · [혼자 하기]) ⇄ 공방 목록 — 위 오른쪽 [친구] · [☰] 는 두 화면 모두 같은 자리
//   PC   : 휴대폰 판을 두 칸으로 — 왼쪽 로비 · 오른쪽 공방 목록(늘 구독) · 위 오른쪽 [친구] · [☰]
//          (방 안 PC 위 막대의 [친구] 자리와 같은 오른쪽 위 — 앱 CSS 는 PC 에서 ☰ 를 숨기므로 여기서는 gb-menu 로 따로 보인다)
//
//   ★ [혼자 하기] — R118: 스위치 SOLO 를 켰으면 혼자 하기 화면(solo/SoloScreen) · 끄면 "곧 열려요" 한 줄(R117 그대로).
//   ★ 띠 — R118: 스위치 BELT 를 켰으면 프로필 아래 띠 한 줄(띠 아이콘 · 이름 · 최고 기록) · 끄면 비움.
//   ★ ☰ 안 = 방 코드로 입장 · 프로필 · 포인트샵 · 설정 · 안내 · 제보 · 로그아웃(포인트샵은 여기로 — 찬종 R115)
//   ★ 창은 기존 부품을 그대로 연다 — ProfilePanel · ShopPanel · Prefs · FriendsButton 을 머리 줄에 두고(★ R127 안내 창은 App 의 InfoHost 하나)
//     그 단추(프로필 · 포인트샵 · 설정 · 안내)만 CSS 로 숨긴다(방 안 모바일 ☰ 와 같은 길 — popup.ts id 로 연다).
// =============================================================================

import { useCallback, useEffect, useState } from 'react';
import type { Socket } from 'socket.io-client';
import { Bug, ChevronLeft, Gift, Hash, Info, LogIn, LogOut, Menu, Pencil, Settings, User, Users } from 'lucide-react';
import type { DifficultyLevel, RoomKind, RoomListItem } from '@quiz/shared';
import type { Account } from '../api.js';
import type { Social } from '../useSocial.js';
import Avatar from '../Avatar.js';
import BrandLogo from '../BrandLogo.js';
import BusyButton from '../BusyButton.js';
import Icon from '../Icon.js';
import Prefs from '../Prefs.js';
import Sheet from '../Sheet.js';
import YoutubeLink from '../YoutubeLink.js';
import ProfilePanel from '../ProfilePanel.js';
import ShopPanel, { useShopDot } from '../ShopPanel.js';
import { FriendsButton } from '../SocialPopups.js';
import { useOpenBugReport } from '../AppReport.js';
import { openPersonCard, warmPerson } from '../PersonCard.js';
import { openPopup, usePopup } from '../popup.js';
import { useUiMode } from '../uiMode.js';
import Directory, { useDirStore } from './Directory.js';
import CreateRoom, { type CreatePayload, type CreatePrefill } from './CreateRoom.js';
import LockedJoin, { type LockState } from './LockedJoin.js';
import { BeltOf } from './Belt.js';
import { beltIsBare, beltLabel } from '@quiz/shared';
import { siteInfo } from '../site.js';
import { gateIfGuest, openGuestSignup, useIsGuest } from '../guest.js';
import { GuestLine } from '../GuestBits.js';
import SoloScreen from '../solo/SoloScreen.js';
import { MINE, loadDrawSoloMe, loadSoloMe, putSoloMe, warmDrawSoloMe, warmSoloMe } from '../mine.js';
import DrawSoloScreen from '../drawsolo/DrawSoloScreen.js';
import { useWarm } from '../warm.js';
import ContactLine from '../ContactLine.js';
import { DRAW_SOLO_CLOSED, DRAW_SOLO_NAME, type DrawSoloMe, type SoloMeView } from '@quiz/shared';

interface Props {
  socket: Socket;
  account: Account;
  social: Social;
  onJoinOther: (roomId: string) => void;
  onNicknameChanged: (nickname: string) => void;
  onAvatarChanged: (avatarV: number | null) => void;
  onLogout: () => void;
  onNotice: (message: string) => void;
  /** 방을 만든다 — after = 방이 생긴 뒤 설정으로 보낼 난이도 · 미니게임(빠른 입장 "이 옵션으로 방 만들기") */
  onCreate: (p: CreatePayload, after: { level: DifficultyLevel | null; minigames: boolean | null }) => void;
  creating: boolean;
  /** 지난 방 코드(방을 나오면 채워 둔다 — 옛 첫 화면과 같다) */
  lastCode: string;
  /** ★ R118 — 서버 시계(혼자 하기 남은 시간) */
  serverNow: () => number;
}

const KIND_KEY = 'qw.gb.kind';
const readKind = (): RoomKind => {
  try {
    const k = sessionStorage.getItem(KIND_KEY);
    return k === 'draw' || k === 'liar' ? k : 'quiz';
  } catch {
    return 'quiz';
  }
};

type LockAsk = { code: string; title: string; error: LockState['error']; left: number | null; waitMs: number | null };
let stashedLock: { p: LockAsk; at: number } | null = null;
/** ★★★ R162 — 방에 들어가는 중(App 의 pendingRoomId)에 온 잠금 요청을 맡아 둔다 — 첫 화면이 그려지면 숫자판을 연다 */
export function stashLockAsk(p: LockAsk): void {
  stashedLock = { p, at: Date.now() };
}

/** ☰ → 방 코드로 입장(6자리를 다 치면 바로 들어간다 — 옛 첫 화면과 같다) */
function CodeJoin({ initial, onJoin, onClose }: { initial: string; onJoin: (code: string) => void; onClose: () => void }) {
  const [v, setV] = useState(initial);
  const [sent, setSent] = useState(false);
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
  const go = (code: string) => {
    if (!code.trim()) return;
    setSent(true);
    onJoin(code.trim());
  };
  return (
    <div
      className="modal-back popup-back"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <Sheet id="gb-code" className="modal gb-code" title="방 코드로 입장" onClose={onClose}>
        <div className="field-row">
          <input
            id="join-code"
            value={v}
            placeholder="6자리 숫자"
            className="mono code-input"
            inputMode="numeric"
            data-digits="6"
            autoComplete="off"
            autoFocus
            onChange={(e) => {
              const raw = e.target.value.trim();
              const fromLink = raw.match(/\/r\/([A-Za-z0-9_-]+)/)?.[1];
              const next = fromLink ?? (/^\d*$/.test(raw) ? raw.slice(0, 6) : raw);
              setV(next);
              if (/^\d{6}$/.test(next) && !sent) go(next);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) go(v);
            }}
          />
          <BusyButton onClick={() => go(v)} busy={sent}>
            입장
          </BusyButton>
        </div>
      </Sheet>
    </div>
  );
}

/** ☰ 메뉴(방 안 모바일 ☰ 와 같은 꼴 · menu-modal) */
function HomeMenu({ shopDot, onCode, onLogout, onClose }: { shopDot: boolean; onCode: () => void; onLogout: () => void; onClose: () => void }) {
  const openReport = useOpenBugReport();
  const guest = useIsGuest();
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
  return (
    <div
      className="modal-back popup-back clear"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <Sheet id="gb-menu" className="modal menu-modal" title="메뉴" onClose={onClose} data={{ 'gb-menu-pop': '' }}>
        <div className="menu-list" data-arrow-nav>
          <button type="button" className="menu-item" data-menu="code" onClick={onCode}>
            <Icon icon={Hash} /> 방 코드로 입장
          </button>
          <button type="button" className="menu-item" data-menu="profile" onClick={() => openPopup('profile')}>
            <Icon icon={Pencil} /> 프로필
          </button>
          <button type="button" className="menu-item" data-menu-shop onClick={() => openPopup('shop')}>
            <Icon icon={Gift} /> 포인트샵
            {shopDot && <span className="menu-dot" data-shop-dot aria-label="새" />}
          </button>
          <button type="button" className="menu-item" data-menu="settings" onClick={() => openPopup('prefs')}>
            <Icon icon={Settings} /> 설정
          </button>
          <button type="button" className="menu-item" data-menu="info" onClick={() => openPopup('info')}>
            <Icon icon={Info} /> 안내
          </button>
          <button type="button" className="menu-item" data-menu-report onClick={openReport}>
            <Icon icon={Bug} /> 제보
          </button>
          {/* ★★★ R162 — 손님은 로그아웃 대신 "로그인"(이미 있는 계정으로 — 손님 기록은 버린다 · Prefs 가 묻는다) */}
          <button type="button" className={guest ? 'menu-item' : 'menu-item danger-text'} data-menu="logout" onClick={onLogout}>
            <Icon icon={guest ? LogIn : LogOut} /> {guest ? '로그인' : '로그아웃'}
          </button>
        </div>
      </Sheet>
    </div>
  );
}

export default function GongbangHome({ socket, account, social, onJoinOther, onNicknameChanged, onAvatarChanged, onLogout, onNotice, onCreate, creating, lastCode, serverNow }: Props) {
  const ui = useUiMode();
  const guest = account.isGuest === true;
  const soloOn = siteInfo().solo;
  const beltOn = siteInfo().belt;
  // ★ R118 — 혼자 하기 화면(null = 로비) · 'resume' = 도는 판을 이어받는다(새로 고침 · 새 탭)
  const [solo, setSolo] = useState<null | 'new' | 'resume'>(null);
  // ★★★ R181 — 혼자 하기 둘: 퀴즈 · 그림왕(고른 것은 이 화면에 있는 동안 남는다)
  const [soloKind, setSoloKind] = useState<'quiz' | 'draw'>('quiz');
  const drawMe = useWarm<DrawSoloMe>(soloOn ? MINE.drawSoloMe : null, loadDrawSoloMe, false) ?? null;
  // ★★★ R125 B1 — 내 기록은 앱이 켜질 때 받아 둔 값(mine)으로 첫 그림부터 · 로비로 돌아올 때마다 뒤에서 새로
  const soloMe = useWarm<SoloMeView>(soloOn || beltOn ? MINE.soloMe : null, loadSoloMe, false) ?? null;
  const setSoloMe = useCallback((m: SoloMeView | null) => {
    if (m) putSoloMe(m);
  }, []);
  useEffect(() => {
    if (!soloOn && !beltOn) return;
    if (solo !== null) return;
    let live = true;
    void warmSoloMe().then((m) => {
      if (live && m?.running && soloOn) {
        setSoloKind('quiz');
        setSolo('resume');
      }
    });
    if (soloOn)
      void warmDrawSoloMe().then((m) => {
        if (live && m?.running) {
          setSoloKind('draw');
          setSolo('resume');
        }
      });
    return () => {
      live = false;
    };
  }, [soloOn, beltOn, solo]);
  // 다른 탭에서 판이 이어지면(서버가 이 소켓에 solo.state 를 보냄) 그 화면으로
  useEffect(() => {
    if (!soloOn) return;
    const open = (kind: 'quiz' | 'draw') => () => {
      setSolo((v) => {
        if (v) return v;
        setSoloKind(kind);
        return 'resume';
      });
    };
    const quiz = open('quiz'), draw = open('draw');
    socket.on('solo.state', quiz);
    socket.on('drawsolo.state', draw);
    return () => {
      socket.off('solo.state', quiz);
      socket.off('drawsolo.state', draw);
    };
  }, [socket, soloOn]);
  const pc = ui !== 'mobile';
  const [view, setView] = useState<'lobby' | 'dir'>(() => (window.location.hash === '#gongbang' ? 'dir' : 'lobby'));
  const [kind, setKindState] = useState<RoomKind>(readKind);
  const [counts, setCounts] = useState<Record<RoomKind, number> | null>(null);
  const [menuOpen, setMenuOpen] = usePopup('gb-menu');
  const [codeOpen, setCodeOpen] = usePopup('gb-code');
  const [logoutOpen, setLogoutOpen] = usePopup('logout');
  const [createOpen, setCreateOpen] = usePopup('gb-create');
  const [prefill, setPrefill] = useState<CreatePrefill>({ kind: 'quiz', level: null, minigames: null });
  const [lockOpen, setLockOpen] = usePopup('gb-lock');
  const [lock, setLock] = useState<LockState | null>(null);
  const shopDot = useShopDot();
  // ★★★ R125 B1 — 공방 목록을 미리(세 종류) · 받은 목록은 종류마다 들고 있다 → 목록 화면 · 탭을 연 순간 다 그려져 있다
  useDirStore(socket, solo === null);
  // 내 사람 카드 · 전체 업적(프로필 · 내 칸을 누름)도 미리
  useEffect(() => {
    const t = setTimeout(() => warmPerson(account.accountId), 300);
    return () => clearTimeout(t);
  }, [account.accountId]);

  const setKind = useCallback((k: RoomKind) => {
    setKindState(k);
    try {
      sessionStorage.setItem(KIND_KEY, k);
    } catch {
      /* 이번만 */
    }
  }, []);
  const onCounts = useCallback((c: Record<RoomKind, number>) => setCounts(c), []);

  // 모바일 뒤로 가기 = 목록 → 로비(주소 #gongbang)
  useEffect(() => {
    const onPop = () => setView(window.location.hash === '#gongbang' ? 'dir' : 'lobby');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const openDir = () => {
    if (pc) {
      (document.querySelector('[data-quick-join]') as HTMLButtonElement | null)?.focus();
      return;
    }
    window.history.pushState(null, '', '/#gongbang');
    setView('dir');
  };
  const backToLobby = () => {
    if (window.location.hash === '#gongbang') window.history.back();
    else setView('lobby');
  };

  // 로비만 보일 때 — "열린 방 N" 은 한 번 묻는다(목록을 보면 목록이 같이 보낸다)
  useEffect(() => {
    const on = (p: { counts: Record<RoomKind, number> }) => setCounts(p.counts);
    socket.on('directory.counts', on);
    const ask = () => socket.emit('directory.counts', {});
    socket.on('connect', ask);
    if (socket.connected) ask();
    return () => {
      socket.off('directory.counts', on);
      socket.off('connect', ask);
    };
  }, [socket]);

  // 잠긴 방 — 서버가 숫자판을 열라고 한다(틀림 · 막힘도 같은 이벤트)
  useEffect(() => {
    const on = (p: LockAsk) => {
      stashedLock = null;
      setLock((prev) => ({ code: p.code, title: p.title, error: p.error, left: p.left, until: p.waitMs ? Date.now() + p.waitMs : null, tick: (prev?.tick ?? 0) + 1 }));
      setLockOpen(true);
    };
    // ★★★ R162 — 방 코드 주소(/r/123456)로 처음 와서 [바로 시작] · 로그인 → 이 화면이 그려지기 전에 온 "비밀번호" 요청(App 이 맡아 둠)
    if (stashedLock && Date.now() - stashedLock.at < 15_000) on(stashedLock.p);
    stashedLock = null;
    socket.on('room.lockRequired', on);
    return () => {
      socket.off('room.lockRequired', on);
    };
  }, [socket, setLockOpen]);

  const joinItem = (it: RoomListItem) => {
    if (it.locked) {
      setLock((prev) => ({ code: it.code, title: it.title, error: null, left: null, until: null, tick: (prev?.tick ?? 0) + 1 }));
      setLockOpen(true);
      return;
    }
    socket.emit('room.join', { roomId: it.code });
  };
  const openCreate = (p: CreatePrefill) => {
    if (gateIfGuest('room')) return; // ★★★ R162 — 손님은 방을 못 만든다(단추는 그대로 — 누르면 가입 안내)
    setPrefill(p);
    setCreateOpen(true);
  };

  const openRooms = counts ? counts.quiz + counts.draw + counts.liar : null;

  if (solo) {
    const tabs = (
      <div className="seg solo-kind" role="group" aria-label="혼자 하기">
        {([['quiz', '퀴즈'], ['draw', DRAW_SOLO_NAME]] as const).map(([k, name]) => (
          <button
            key={k}
            type="button"
            className={soloKind === k ? 'seg-btn active' : 'seg-btn'}
            aria-pressed={soloKind === k}
            data-solo-kind={k}
            onClick={() => {
              if (k === 'draw' && !drawMe?.open) return onNotice(DRAW_SOLO_CLOSED);
              setSolo('new');
              setSoloKind(k);
            }}
          >
            {name}
          </button>
        ))}
      </div>
    );
    return (
      <div className={`gb-home gb-solo ${pc ? 'gb-pc' : 'gb-m'}`} data-gb-home="solo">
        {/* ★ R123 B1 — 로비가 들고 있는 내 기록을 넘겨 첫 그림부터 다 그린 채로 연다 */}
        {soloKind === 'draw' ? (
          <DrawSoloScreen socket={socket} serverNow={serverNow} accountId={account.accountId} resume={solo === 'resume'} tabs={tabs} me={drawMe} onMe={() => void warmDrawSoloMe()} onClose={() => setSolo(null)} />
        ) : (
          <SoloScreen socket={socket} serverNow={serverNow} resume={solo === 'resume'} onClose={() => setSolo(null)} initialMe={soloMe} onMe={setSoloMe} tabs={tabs} />
        )}
      </div>
    );
  }
  const showLobby = pc || view === 'lobby';
  const myColor = account.isGuest ? account.guestColor ?? 0 : 0;
  const showDir = pc || view === 'dir';

  return (
    <div className={`gb-home ${pc ? 'gb-pc' : `gb-m view-${view}`}`} data-gb-home={pc ? 'pc' : view}>
      <header className="room-head gb-head">
        <div className="room-title">
          {!pc && view === 'dir' && (
            <>
              <button type="button" className="ghost tiny gb-back" aria-label="뒤로" onClick={backToLobby}>
                <Icon icon={ChevronLeft} />
              </button>
              <h1>공방</h1>
            </>
          )}
        </div>
        <div className="room-tools gb-tools">
          {/* ★★★ R162 3-2 — 손님: 작지만 또렷한 [가입하기](윗줄을 무겁게 하지 않는다 — 글 단추 하나) */}
          {guest && (
            <button type="button" className="primary tiny gb-signup" data-guest-signup onClick={openGuestSignup}>
              가입하기
            </button>
          )}
          <FriendsButton social={social} inRoom={new Set()} onJoin={onJoinOther} />
          {/* 창만 쓰는 부품(단추는 CSS 로 숨김 — ☰ 가 popup id 로 연다) */}
          <ProfilePanel
            accountId={account.accountId}
            nickname={account.nickname}
            colorIndex={myColor}
            avatarV={account.avatarV ?? null}
            onNicknameChanged={onNicknameChanged}
            onAvatarChanged={onAvatarChanged}
          />
          <ShopPanel />
          <Prefs variant="gear" onLogout={onLogout} />
          <button type="button" className="ghost tiny gb-menu" id="gb-menu-btn" aria-label="메뉴" aria-expanded={menuOpen} onClick={() => setMenuOpen((v) => !v)}>
            <Icon icon={Menu} />
            {(social.pending > 0 || shopDot) && <span className="red-dot" aria-label={social.pending > 0 ? '새 친구 신청과 초대' : '새 포인트샵'} />}
          </button>
        </div>
      </header>

      <div className="gb-cols">
        {showLobby && (
          <section className="gb-lobby" aria-label="로비">
            <div className="lob2-mid">
              <div className="brand">
                <BrandLogo />
                <h1>퀴즈도장</h1>
              </div>
              <button type="button" className="lob2-me" data-gb-me onClick={() => openPersonCard({ accountId: account.accountId, nickname: account.nickname, colorIndex: myColor, avatarV: account.avatarV ?? null, guest: account.isGuest === true })}>
                <Avatar nickname={account.nickname} colorIndex={myColor} accountId={account.accountId} avatarV={account.avatarV ?? null} large />
                <span className="nick">{account.nickname}</span>
              </button>
              {/* ★★★ R162 3-2 — 손님: 띠 줄 자리에 "손님" 딱지 + 가입하면 받을 것(포인트 · 띠) */}
              {guest && <GuestLine pc={pc} />}
              {/* ★ R118 — 띠 줄(BELT) · PC 는 20px 아래로 안 그린다(R116 메모) */}
              {!guest && beltOn && soloMe && (
                <p className="lob2-belt" data-gb-belt={soloMe.belt ?? 'none'}>
                  <BeltOf step={soloMe.belt ?? null} width={pc ? 39 : 32} bare={beltIsBare(soloMe.belt, soloMe.bareStep)} />
                  <span>{beltLabel(soloMe.belt ?? null)}</span>
                  {soloMe.runs > 0 && <span className="dim mono">최고 {soloMe.best}</span>}
                </p>
              )}
              <div className="lob2-play">
                <button type="button" className="primary big-btn" data-gb-together onClick={openDir}>
                  <Icon icon={Users} />
                  같이 하기
                  <small>{openRooms === null ? '공방' : `열린 방 ${openRooms}`}</small>
                </button>
                <button type="button" className="big-btn" data-gb-solo onClick={() => (soloOn ? setSolo('new') : onNotice('혼자 하기는 곧 열려요.'))}>
                  <Icon icon={User} />
                  혼자 하기
                  <small>{!soloOn ? '곧 열려요' : soloMe && soloMe.runs > 0 ? `최고 ${soloMe.best}` : '목숨 셋 서바이벌'}</small>
                </button>
              </div>
              {/* ★★ R127 E — 유튜브 채널(작은 링크 · 큰 버튼 아래) */}
              <p className="yt-row lob2-yt">
                <YoutubeLink />
              </p>
            </div>
          </section>
        )}
        {showDir && (
          <section className="gb-dir dir2" aria-label="공방 목록">
            {pc && (
              <div className="dir-head">
                <h1>공방</h1>
              </div>
            )}
            <Directory socket={socket} kind={kind} onKind={setKind} counts={counts} onCounts={onCounts} onJoin={joinItem} onCreate={openCreate} />
          </section>
        )}
      </div>
      {/* ★★★ R139 1-H — PC 첫 화면 맨 아래 연락처 한 줄(휴대폰은 ☰ → 안내 맨 아래) */}
      {pc && <ContactLine where="home" />}

      {menuOpen && (
        <HomeMenu
          shopDot={shopDot}
          onCode={() => setCodeOpen(true)}
          onLogout={() => setLogoutOpen(true)}
          onClose={() => setMenuOpen(false)}
        />
      )}
      {codeOpen && (
        <CodeJoin
          initial={lastCode}
          onJoin={(code) => socket.emit('room.join', { roomId: code })}
          onClose={() => setCodeOpen(false)}
        />
      )}
      {/* ★ R127 — 로그아웃 확인은 머리 줄의 Prefs 가 그린다(옛: 여기도 같은 id 로 그려 확인 창이 두 겹이었다) */}
      {createOpen && <CreateRoom prefill={prefill} busy={creating} onCreate={onCreate} onClose={() => setCreateOpen(false)} />}
      {lockOpen && lock && (
        <LockedJoin
          lock={lock}
          onSubmit={(pin) => socket.emit('room.join', { roomId: lock.code, password: pin })}
          onClose={() => setLockOpen(false)}
        />
      )}
    </div>
  );
}
