// =============================================================================
// 앱 루트
//
// 화면 흐름
//   미로그인 → AuthScreen
//   로그인 + 방 없음 → 방 만들기 / 초대 링크 안내
//   로그인 + 방 있음 → Lobby
//
// ★ 초대 링크(/r/<roomId>)로 들어온 경우
//   guide 4절: 미로그인이면 로그인 후 해당 방으로 진입하고, 로그인 상태면 즉시 진입한다.
//   → 경로에서 roomId를 뽑아 두고 인증이 되면 자동으로 join 한다.
//
// ★★ 렌더 구조 규칙 (R008 D-027 / R009 D-032)
//   화면이 무엇이든 **하나의 셸(shell)로만 렌더한다.**
//   그 셸이 알림을 항상 같은 자리에 그린다.
//   ★ 화면마다 return 을 따로 두고 각자 알림을 그리면, 그중 하나에서 빼먹는다.
//     실제로 그렇게 해서 서버의 거부 사유가 로비 화면에서만 보이지 않았다.
//
// ★ R009에서 표시 방식만 바꿨다. 문서 흐름 배너 → 화면 고정 토스트.
//   경로는 그대로 한 곳이다. 개별 화면은 여전히 에러 표시를 하지 않는다.
//
// ★★ 알림이 사라지는 조건은 세 가지뿐이다 (D-032)
//   (1) 자동 만료 (Toast 가 처리한다)
//   (2) 사용자가 닫기를 누른다
//   (3) ★ 화면이 바뀐다 — 이 파일의 viewKey effect 가 처리한다
//   ★ (3)이 없으면 "빈 방 ID 로 실패 → 올바른 ID 로 입장 성공" 뒤에도
//     "방 ID를 입력해 주세요." 가 남는다. 이미 해결된 문제를 화면이 계속 문제라고 말한다.
// =============================================================================

import { OFFICE_NOTICE } from './office.js';
import { onSignedIn, onSignedOut } from './prefsSync.js';
import { useCallback, useEffect, useMemo, useRef, useState, lazy, Suspense } from 'react';
import { io, type Socket } from 'socket.io-client';
import AuthScreen from './AuthScreen.js';
import Avatar from './Avatar.js';
import BusyButton from './BusyButton.js';
import Icon from './Icon.js';
import PasswordChange from './PasswordChange.js';
import ConfirmModal from './ConfirmModal.js';
import { usePopup } from './popup.js';
import { LoaderCircle } from 'lucide-react';
import Lobby from './Lobby.js';
import Prefs from './Prefs.js';
import RotateAsk from './RotateAsk.js';
import { isLateSkipVote } from './lateVote.js';
import SiteUpdate from './SiteUpdate.js';
import Toast, { type ToastContent } from './Toast.js';
import { errorMessage, fetchMe, logout, startGuest, type Account, type FromGuest } from './api.js';
import FirstScreen from './FirstScreen.js';
import GuestHost from './GuestHost.js';
import { setGuestMode, setPlaying } from './guest.js';
import { forgetMine, warmMine } from './mine.js';
import { useRoom } from './useRoom.js';
import { useSocial } from './useSocial.js';
import FriendList from './FriendList.js';
// import { BellButton } from './SocialPopups.js'; // ★ R044 A-3 — 알림 끔 (D-214)
import InviteToast from './InviteToast.js';
import AchievementToast from './AchievementToast.js';
import GrantToast from './GrantToast.js';
import InfoHost from './InfoHost.js';
import YoutubeLink from './YoutubeLink.js';
import ReportHost, { ReportButton, ReportLink, trackReportEvents, type ReportScreen } from './AppReport.js';
import { clearRecentTargets } from './reportRecent.js';
import { useCurrentPopup } from './popup.js';
import { minigameName } from '@quiz/shared';
import { PersonCardHost } from './PersonCard.js';
import ProfilePanel from './ProfilePanel.js';
import ShopPanel from './ShopPanel.js';
// ★ R050 — /lab 화면은 따로 받는다 (첫 화면 묶음에 넣지 않는다)
const LabMinigame = lazy(() => import('./lab/LabMinigame.js'));
const LabSound = lazy(() => import('./lab/LabSound.js'));
import { useServerClock } from './useServerClock.js';
import { isMobileUi, uiMode } from './uiMode.js';
import { getGearTab } from './gearTab.js';
import BrandLogo from './BrandLogo.js';
// ★★★ R117 — 공방(스위치 GONGBANG · /api/site 의 gongbang) — 켜면 새 첫 화면 · 끄면 아래 옛 첫 화면 그대로
import { siteInfo } from './site.js';
import GongbangHome, { stashLockAsk } from './gongbang/GongbangHome.js';
import { clearBlocks, loadBlocks, useBlockedIds } from './gongbang/store.js';
import { validateRoomSettings, type DifficultyLevel } from '@quiz/shared';
import type { CreatePayload } from './gongbang/CreateRoom.js';

/** 경로에서 초대받은 방 ID를 뽑는다. /r/<roomId> */
function roomIdFromPath(): string | null {
  const match = window.location.pathname.match(/^\/r\/([A-Za-z0-9_-]+)\/?$/);
  return match ? match[1]! : null;
}

export default function App() {
  const [account, setAccount] = useState<Account | null>(null);
  const [loading, setLoading] = useState(true);
  const [socket, setSocket] = useState<Socket | null>(null);
  /** ★ R138 J — 소켓이 끊겨 다시 붙는 중(화면 위 얇은 띠) */
  const [offline, setOffline] = useState(false);
  const [pendingRoomId, setPendingRoomId] = useState<string | null>(roomIdFromPath());
  const [title, setTitle] = useState('');
  const [joinId, setJoinId] = useState('');
  const [notice, setNotice] = useState<ToastContent | null>(null);
  // ★ R074 (D-322 ②) — 사무실 모드로 바꿔 소리를 껐다는 한 줄
  useEffect(() => {
    const on = (e: Event) => setNotice({ message: String((e as CustomEvent<string>).detail) });
    window.addEventListener(OFFICE_NOTICE, on);
    return () => window.removeEventListener(OFFICE_NOTICE, on);
  }, []);

  // ★ R044 진단 — App 이 몇 번 그려졌나 (ui-check 가 읽는다 · 화면에는 안 보인다)
  (window as unknown as { __qwAppRenders?: number }).__qwAppRenders = ((window as unknown as { __qwAppRenders?: number }).__qwAppRenders ?? 0) + 1;
  // ★★★ R147 2부 (docs/32) — 점검 공지(관리 페이지): 이미 있는 토스트 부품 그대로(새 띠 · 새 줄 없음 — 어느 화면에도 밀림 · 스크롤 없음) ·
  //   들어올 때 한 번 + 켜지는 순간 접속 중인 모두에게 한 번 · [닫기] 하면 그 공지(같은 번호 · 같은 글)는 다시 안 뜸 · 꺼지면 떠 있던 것도 내림
  useEffect(() => {
    if (!socket) return undefined;
    const KEY = 'qw.noticeClosed';
    const on = (v: { id: string; text: string; endsAt: number } | null) => {
      if (!v) {
        setNotice((cur) => (cur?.code === 'SITE_NOTICE' ? null : cur));
        return;
      }
      const tag = `${v.id}:${v.text}`;
      try {
        if (localStorage.getItem(KEY) === tag) return;
      } catch {
        /* 저장소 없음 — 그냥 띄운다 */
      }
      if (v.endsAt <= Date.now()) return;
      setNotice({
        message: v.text,
        code: 'SITE_NOTICE',
        onClose: () => {
          try {
            localStorage.setItem(KEY, tag);
          } catch {
            /* 저장소 없음 */
          }
        },
      });
    };
    socket.on('site.notice', on);
    return () => {
      socket.off('site.notice', on);
    };
  }, [socket]);
  const room = useRoom(socket);
  const [logoutOpen, setLogoutOpen] = usePopup('logout');
  const clock = useServerClock(socket);
  // ★★ R043 C — 친구 · 알림. 새 알림은 🔔 숫자로. **게임 중이 아닐 때만** 짧은 알림 한 줄을 띄운다 (게임 중에는 숫자만)
  const inGameRef = useRef(false);
  inGameRef.current = Boolean(room.snapshot && !['LOBBY', 'GAME_RESULT'].includes(room.snapshot.room.state));
  // ★★★ R162 — 판 도중에는 가입 권유(안내 창 · 가입 창)를 띄우지 않는다 · 손님인가(막힌 단추 · 표시)
  setPlaying(inGameRef.current);
  setGuestMode(account?.isGuest === true);
  // ★★★ R162 — 로그인 전 첫 화면 ⇄ 로그인 · 회원가입 화면 · 손님이 이미 있는 계정으로 로그인하러 감
  const [authMode, setAuthMode] = useState<null | 'login' | 'signup'>(null);
  const [guestLogin, setGuestLogin] = useState(false);
  // ★★ R044 A-4 (건우: "굳이 위에 알림 띄우지 말자. 어차피 메뉴 아이콘에 빨간 점이 들어온다") — 화면 위 알림 한 줄을 끈다.
  //   친구 신청은 친구 버튼 숫자 · ☰ 점으로만, 초대는 아래 초대 토스트(InviteToast)로. 되살리려면 아래 주석을 푼다 (D-214)
  const onNewNotice = useCallback((_n: { kind: string; fromNickname: string }) => {
    /*
    if (inGameRef.current) return;
    const what = n.kind === 'friend_request' ? '친구 신청을 보냈어요' : n.kind === 'friend_accepted' ? '친구 신청을 수락했어요' : '방으로 초대했어요';
    setNotice({ message: `${n.fromNickname} 님이 ${what}.` });
    */
  }, []);
  const social = useSocial(socket, onNewNotice);
  // ★★★ R117 — 개인 차단: 내가 가린 사람의 채팅 · 이모티콘을 내 화면에서만 뺀다(시스템 줄 · 정답 줄(masked)은 그대로 — 누가 맞혔는지는 보여야 한다)
  const blockedIds = useBlockedIds();
  const chatShown = useMemo(
    () => (blockedIds.size === 0 ? room.chat : room.chat.filter((m) => m.system || m.masked || !blockedIds.has(m.accountId))),
    [room.chat, blockedIds],
  );
  // ★ R044 A-5 — 초대받은 방에 들어가면 그 방 초대는 지운다 (처리 끝)
  const currentRoomId = room.snapshot?.room.id ?? null;
  const staleInviteIds = social.invites.filter((n) => n.roomId === currentRoomId).map((n) => n.id).join(',');
  const dismissNotice = social.dismiss;
  useEffect(() => {
    if (!staleInviteIds) return;
    for (const id of staleInviteIds.split(',')) dismissNotice(id);
  }, [staleInviteIds, dismissNotice]);
  /** ★ R043 C — 방 안에서 다른 방(친구 방 · 초대)으로 옮기기 전 확인 */
  const [switchTo, setSwitchTo] = useState<string | null>(null);
  const [switchOpen, setSwitchOpen] = usePopup('switch-room');
  /** ★ R043 A-2 — 서버를 기다리는 동작 (방 만들기 · 입장). 응답(방 화면 · 오류)이 오면 풀린다 */
  const [busy, setBusy] = useState<'create' | 'join' | null>(null);
  useEffect(() => {
    if (room.snapshot || room.error) setBusy(null);
  }, [room.snapshot, room.error]);
  /** ★ R043 A-6 — 방을 나오면 방 코드 칸에 그 방의 코드를 채워 둔다 (바로 다시 들어갈 수 있게) */
  const lastRoomCode = useRef<string | null>(null);
  useEffect(() => {
    if (room.snapshot?.room.code) lastRoomCode.current = room.snapshot.room.code;
  }, [room.snapshot?.room.code]);

  // ── 세션 확인
  useEffect(() => {
    let alive = true;
    void (async () => {
      const me = await fetchMe();
      if (!alive) return;
      if (me) {
        // ★★★ R125 B1 — 로비 첫 그림에 들어가는 내 값(띠 · 포인트)을 계정과 같이 받는다(최대 1.5초 · 창 값은 뒤로)
        await warmMine();
        if (!alive) return;
        setAccount(me.account);
        // 서버가 이미 방에 소속되어 있다고 알려주면 그 방을 우선한다
        if (me.currentRoomId) setPendingRoomId(me.currentRoomId);
      }
      setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, []);

  // ── ★ R034 — 로그인하면 계정에 저장된 테마·소리를 불러온다 (닉네임만 바뀐 경우는 다시 부르지 않는다)
  const accountId = account?.accountId ?? null;
  useEffect(() => {
    if (accountId) void onSignedIn(accountId);
    else onSignedOut();
    // ★ R117 — 개인 차단 목록(공방 스위치를 켰을 때만 · 로그인 때 한 번)
    if (accountId && siteInfo().gongbang) void loadBlocks();
    else clearBlocks();
  }, [accountId]);

  // ── 인증되면 소켓을 연다
  const mustChange = Boolean(account?.mustChangePassword);
  // ★★ R136 B-1 — 이 탭이 로그아웃하는 중(서버의 session.revoked 를 이 탭은 무시한다)
  const loggingOut = useRef(false);
  useEffect(() => {
    // ★ R043 A-4 — 관리자가 초기화한 계정은 새 비밀번호를 정하기 전에는 소켓도 열지 않는다
    if (!account || mustChange) {
      setSocket(null);
      return undefined;
    }
    loggingOut.current = false;
    // ★ 접속 주소를 하드코딩하지 않는다. 같은 오리진에 붙는다.
    const s = io({ transports: ['websocket', 'polling'] });
    setSocket(s);
    // ★★ R050 — 기기 종류를 알린다 (접속할 때마다 · 판정이 바뀔 때마다) — 참여자 칸 🖥/📱 · 기록 (D-232)
    const sendDevice = () => s.emit('client.device', { kind: uiMode() });
    // ★ R061 — 제보에 붙일 최근 소켓 이벤트 이름 20개(내용 없이)
    const untrack = trackReportEvents(s);
    s.on('connect', sendDevice);
    // ★★ R136 B-1 — 서버가 세션이 없어졌다고 끊으면(다른 탭에서 로그아웃 · 관리자 비밀번호 초기화) 처음 화면으로(로그인).
    //   이 탭이 로그아웃하는 중이면 doLogout 이 화면을 바꾼다 — 다시 읽지 않는다
    s.on('session.revoked', () => {
      if (!loggingOut.current) window.location.replace('/');
    });
    window.addEventListener('qw:ui-mode', sendDevice);
    // ★★ R041 — 페이지를 떠나면(다른 주소 · 뒤로 가기 · 탭 닫기) 소켓을 **직접** 닫는다.
    //   원인 (ui-check 실측): 브라우저가 떠난 페이지를 뒤로 가기 캐시(bfcache)에 얼려 두면 소켓이 열린 채 남아
    //   서버가 "아직 접속 중" 으로 봤다 → 모두 떠나도 일시정지가 안 되고, 접속 종료 표시가 늦었다(하트비트 시간까지).
    //   캐시에서 돌아오면(pageshow persisted) 다시 연결한다 — 서버가 방에 다시 붙여 준다(재접속과 같다).
    const onHide = () => s.disconnect();
    // ★★★ R138 J (12-02 라이어 판 — 휴대폰 두 사람 차례가 "(…)"로 넘어감) — 옛 길은 pageshow persisted=true 일 때만 다시 붙였다.
    //   손으로 끊은 socket.io 는 스스로 다시 붙지 않는다 → 통화 · 카톡으로 갔다 와서 bfcache 가 아닌 채(persisted=false) 돌아오면 끊긴 채 남았다.
    //   이제 화면이 다시 보이면(visibilitychange · pageshow persisted 상관없이 · focus · online) 끊겨 있으면 다시 붙인다
    //   — 방에 다시 들어가는 것은 서버가 한다(재접속 = 이미 방 사람이면 자동으로 다시 붙임 · socket/index.ts).
    const revive = () => {
      if (loggingOut.current || s.connected || document.visibilityState === 'hidden') return;
      // ★★★ R168 — 이미 스스로 다시 붙는 중이면(active) 부르지 않는다: 연결은 열렸고 인사(세션 확인)가 안 끝난 사이에 connect() 를 부르면
      //   한 창이 접속을 두 번 해서 서버가 앞의 것을 끊고 "다른 곳에서 접속해 이 연결이 끊겼어요"가 떴다(서버를 다시 켠 직후 · 1.2초 재시도와 겹칠 때)
      if (s.active) return;
      s.connect();
    };
    const onShow = () => revive();
    const onVis = () => {
      if (document.visibilityState === 'visible') revive();
    };
    // 끊김 표시(화면 위 얇은 띠 "다시 연결하는 중…") — 보이는 동안 0.6초 넘게 끊겨 있으면
    let offTimer = 0;
    const onDown = () => {
      window.clearTimeout(offTimer);
      offTimer = window.setTimeout(() => {
        if (!s.connected && !loggingOut.current && document.visibilityState === 'visible') setOffline(true);
      }, 600);
      // 서버가 끊은 것(io server disconnect)이면 socket.io 가 스스로 다시 붙지 않는다 — 보이는 동안이면 곧 다시
      window.setTimeout(revive, 1200);
    };
    const onUp = () => {
      window.clearTimeout(offTimer);
      setOffline(false);
    };
    s.on('disconnect', onDown);
    s.on('connect', onUp);
    window.addEventListener('pagehide', onHide);
    window.addEventListener('pageshow', onShow);
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', onShow);
    window.addEventListener('online', onShow);
    return () => {
      window.clearTimeout(offTimer);
      setOffline(false);
      window.removeEventListener('pagehide', onHide);
      window.removeEventListener('pageshow', onShow);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('focus', onShow);
      window.removeEventListener('online', onShow);
      window.removeEventListener('qw:ui-mode', sendDevice);
      untrack();
      s.close();
    };
  }, [account?.accountId, mustChange]);

  // ── 소켓이 열리면 대기 중인 방으로 들어간다
  useEffect(() => {
    if (!socket || !pendingRoomId) return undefined;
    const join = () => socket.emit('room.join', { roomId: pendingRoomId });
    if (socket.connected) join();
    socket.on('connect', join);

    const onCreated = () => setPendingRoomId(null);
    socket.on('room.created', onCreated);
    // ★★★ R162 — 잠긴 방 코드 주소로 왔다: 숫자판은 첫 화면(GongbangHome)이 연다 — 그 화면이 그려지기 전에 온 요청을 맡겨 둔다
    socket.on('room.lockRequired', stashLockAsk);
    return () => {
      socket.off('connect', join);
      socket.off('room.created', onCreated);
      socket.off('room.lockRequired', stashLockAsk);
    };
  }, [socket, pendingRoomId]);

  // ── 입장에 성공하면 URL을 방 주소로 맞춘다 (새로고침해도 같은 방으로 돌아온다)
  useEffect(() => {
    if (!room.snapshot) return;
    const want = `/r/${room.snapshot.room.id}`;
    if (window.location.pathname !== want) {
      window.history.replaceState(null, '', want);
    }
    setPendingRoomId(null);
  }, [room.snapshot]);

  /**
   * ★ 지금 어떤 화면인가. 알림을 걷어내는 기준이다 (D-032).
   *
   *   로딩 / 연결 종료 / 미로그인 / 방 안(방 ID 포함) / 방 없음
   *
   * ★ 방 ID 를 키에 넣는다. 방을 옮기는 것도 화면 전환이다.
   */
  const viewKey = (() => {
    if (loading) return 'loading';
    if (room.terminated) return 'terminated';
    if (!account) return 'auth';
    if (room.snapshot) return `room:${room.snapshot.room.id}`;
    return 'home';
  })();

  // ── ★ 화면이 바뀌면 알림을 지운다.
  //   ★ 이 effect 는 아래의 에러 effect 보다 **먼저** 선언되어야 한다.
  //     한 커밋에서 둘이 함께 실행되면(예: 에러 때문에 화면이 바뀌는 경우)
  //     나중에 선언된 쪽이 이긴다. 에러가 남는 편이 안전하다.
  useEffect(() => {
    setNotice(null);
  }, [viewKey]);

  // ── ★ 서버 에러를 화면에 띄우는 유일한 경로
  //   ★ useRoom 이 소켓의 error 이벤트를 그대로 넘겨준다. 여기서 토스트로 바꾼다.
  //   ★ 에러마다 **새 객체**를 넣는다. 같은 에러가 다시 와도 identity 가 달라지므로
  //     Toast 의 타이머가 다시 시작된다(= 연타해도 쌓이지 않고 시간만 갱신된다).
  //     화면 종류와 무관하게 이 한 곳만 지나간다.
  useEffect(() => {
    if (!room.error) return;
    // ★★★ R143 B — 늦게 닿은 넘기기 표("지금은 할 수 없습니다") — 이미 넘어간 문제라 알릴 것이 없다(lateVote.ts)
    if (isLateSkipVote(room.error.code)) return;
    // ★ R117 — 잠긴 방은 숫자판 창이 말한다(room.lockRequired) — 위 알림을 겹쳐 띄우지 않는다
    if (siteInfo().gongbang && ['ROOM_LOCKED', 'WRONG_PASSWORD', 'PASSWORD_LOCKED'].includes(room.error.code)) {
      setPendingRoomId(null);
      return;
    }
    // ★★ R066 (D-293) — 끊긴 사이 방에서 빠졌다 → 시작 화면 + [다시 들어가기](방이 남아 있으면 들어간다)
    if (room.error.code === 'LEFT_BY_DISCONNECT') {
      const rid = room.error.detail;
      setPendingRoomId(null);
      if (window.location.pathname !== '/') window.history.replaceState(null, '', '/');
      setNotice({ message: room.error.message, action: rid ? { label: '다시 들어가기', onClick: () => setPendingRoomId(rid) } : null });
      return;
    }
    setNotice({
      message: room.error.message,
      detail: room.error.detail,
      code: room.error.code,
    });
    // 들어갈 수 없는 방이면 대기 상태를 풀고 URL도 되돌린다
    if (['ROOM_NOT_FOUND', 'ROOM_CLOSED', 'ROOM_FULL', 'KICKED', 'BANNED'].includes(room.error.code)) {
      setPendingRoomId(null);
      if (window.location.pathname !== '/') window.history.replaceState(null, '', '/');
    }
  }, [room.error]);

  const createRoom = useCallback(() => {
    if (!socket) return;
    const trimmed = title.trim();
    if (!trimmed) {
      setNotice({ message: '방 제목을 입력해 주세요.' });
      return;
    }
    setBusy('create');
    socket.emit('room.create', { title: trimmed });
  }, [socket, title]);

  // ── ★★★ R117 — 공방 방 만들기(종류 · 정원 · 잠금) · 빠른 입장 "이 옵션으로 방 만들기"의 난이도 · 미니게임은 방이 생긴 뒤 설정으로
  const afterCreate = useRef<{ level: DifficultyLevel | null; minigames: boolean | null } | null>(null);
  const createGongbang = useCallback(
    (p: CreatePayload, after: { level: DifficultyLevel | null; minigames: boolean | null }) => {
      if (!socket) return;
      afterCreate.current = after.level || after.minigames !== null ? after : null;
      setBusy('create');
      socket.emit('room.create', { title: p.title, kind: p.kind, maxPlayers: p.maxPlayers, ...(p.password ? { password: p.password } : {}) });
    },
    [socket],
  );
  useEffect(() => {
    const snap = room.snapshot;
    const want = afterCreate.current;
    if (!snap || !want || !socket) return;
    afterCreate.current = null;
    if (!snap.me.isHost || snap.room.state !== 'LOBBY') return;
    const next = { ...snap.room.settings, ...(want.level ? { level: want.level } : {}), ...(want.minigames !== null ? { minigames: want.minigames } : {}) };
    const check = validateRoomSettings(next, { trim: siteInfo().trim });
    if (check.ok) socket.emit('lobby.updateSettings', check.settings);
  }, [room.snapshot, socket]);

  const joinRoom = useCallback(() => {
    if (!socket) return;
    const trimmed = joinId.trim();
    // ★ 조용히 반환하지 않는다. 아무 반응이 없으면 사용자는 고장으로 받아들인다.
    //   이번 라운드 결함의 원인이 정확히 그것이었다.
    if (!trimmed) {
      setNotice({ message: '방 코드 6자리를 입력해 주세요.' });
      return;
    }
    setBusy('join');
    socket.emit('room.join', { roomId: trimmed });
  }, [socket, joinId]);

  const leaveRoom = useCallback((roomGone = false) => {
    socket?.emit('room.leave', {});
    window.history.replaceState(null, '', '/');
    // ★ R043 A-6 — 나온 방의 코드를 입장 칸에 채워 둔다
    // ★★ R045 B (건우) — 내가 마지막이라 방이 사라지면 채우지 않는다 (비워 둔다)
    if (roomGone) setJoinId('');
    else if (lastRoomCode.current) setJoinId(lastRoomCode.current);
  }, [socket]);

  /** ★ R043 C — 친구가 있는 방 · 초대받은 방으로. 방 안이면 확인 후 지금 방을 나가고 들어간다 */
  const joinOther = useCallback(
    (roomId: string) => {
      if (!socket) return;
      if (room.snapshot) {
        if (room.snapshot.room.id === roomId) return;
        setSwitchTo(roomId);
        setSwitchOpen(true);
        return;
      }
      setPendingRoomId(roomId);
    },
    [socket, room.snapshot, setSwitchOpen],
  );

  // ★ R044 — 토스트 닫기 함수는 고정한다. Toast 의 자동 만료 타이머(7초)는 onDismiss 가 바뀌면 처음부터 다시 센다 —
  //   렌더마다 새 함수를 넘겼더니, 시계 맞추기(30초마다 몇 번 상태가 바뀐다 → App 이 다시 그려진다)가 알림이 떠 있는 동안 오면
  //   알림이 12초 넘게 남았다 (R044 verify 첫 실행에서 ui-check [4-2] 가 잡았다 — 실행마다 결과가 달랐다. 옛 결함)
  const dismissToast = useCallback(() => setNotice(null), []);
  const notifyUpdate = useCallback((message: string) => setNotice({ message }), []);

  const doLogout = useCallback(async () => {
    // ★★★ R162 — 손님의 "로그인"(☰ · ⚙ 의 같은 자리 · Prefs 가 미리 물음) = 이미 있는 계정으로 로그인하는 화면(로그인하면 서버가 손님 접속을 끊는다)
    if (account?.isGuest) {
      setGuestLogin(true);
      return;
    }
    loggingOut.current = true;
    try {
      await logout();
    } catch (err) {
      setNotice({ message: errorMessage(err) });
    }
    setAccount(null);
    setAuthMode(null);
    forgetMine();
    // ★ R065 — 제보 메뉴 최근 목록은 로그아웃 때 비운다
    clearRecentTargets();
    window.history.replaceState(null, '', '/');
  }, [account?.isGuest]);

  // ★★★ R162 — [바로 시작] → 손님 계정(실패하면 글)
  const goGuest = useCallback(async (): Promise<string | null> => {
    try {
      const a = await startGuest();
      forgetMine();
      await warmMine();
      setAccount(a);
      return null;
    } catch (err) {
      return errorMessage(err, '지금은 시작할 수 없어요. 잠시 뒤 다시 해 주세요.');
    }
  }, []);
  // ★★★ R162 — 손님이 가입했다(같은 accountId · 이름 · 손님 표시 풀림) — 가입 선물 창은 GrantToast 가 다시 받는다(key)
  const onGuestSignedUp = useCallback((a: Account, _f: FromGuest | null) => {
    forgetMine();
    void warmMine();
    setAccount((prev) => (prev ? { ...prev, ...a, isGuest: false, guestColor: null } : a));
  }, []);

  // ★★ R033 — 서버 시각 오프셋 **표시**를 뺐다 (건우: "굳이 표기할 필요 없지 않나").
  //   ★ 시계 동기화 자체(useServerClock)는 그대로다 — 타이머·카운트다운이 이것에 기대고 있다.

  // ── ★ R061 — 제보 맥락(지금 보이는 화면 이름) — 방 상태 · 열린 창에서 정한다(새 전역 상태 없음)
  const popupNow = useCurrentPopup();
  const reportCtx = useMemo((): ReportScreen => {
    const snap = room.snapshot;
    const st = snap?.room.state;
    const mg = snap?.minigame ?? null;
    const q = snap?.question ?? null;
    const POPUP_SCREEN: Record<string, string> = { shop: 'shop', profile: 'profile', prefs: 'settings', friends: 'friends', info: 'info' };
    let screen = !account ? 'auth' : account.mustChangePassword ? 'password-change' : !snap ? 'lobby' : 'room';
    if (mg) screen = `minigame:${mg.key}:${mg.phase}`;
    else if (st === 'LIAR') screen = `liar:${snap?.liar?.phase ?? ''}`;
    else if (st === 'DRAW') screen = `draw:${snap?.draw?.phase ?? ''}`;
    else if (st === 'QUESTION_ACTIVE') screen = 'game:question';
    else if (st === 'QUESTION_RESOLVED') screen = 'game:reveal';
    else if (st === 'PAUSED') screen = 'game:paused';
    else if (st === 'COUNTDOWN') screen = 'game:countdown';
    else if (st === 'GAME_RESULT') screen = 'game:result';
    // ★ R067 — ⚙ 창의 안내 탭은 안내(설정 창과 같은 팝업 id)
    const popScreen = popupNow === 'prefs' && getGearTab() === 'info' ? 'info' : popupNow ? POPUP_SCREEN[popupNow] : undefined;
    if (popScreen) screen = `${popScreen}${snap ? '@room' : ''}`;
    const mgName = mg ? minigameName(mg.key) : null; // ★★★ R141 — 지운 게임 키도 "(끝남)" 이름으로
    const gameId = snap?.game?.gameId ?? snap?.result?.gameId ?? null;
    // ★ R063 (D-256) — 맥락 줄은 사람 말로 · 번호가 없는 화면(로비 · 대기실 · 로그인 · 창)은 빈 줄 → 창에서 숨긴다
    // ★★★ R135 A-2 (찬종 12-01 "문제 고유 번호는 일반인에게 공개할 필요는 없을거 같은데? 공간만 차지하고 의미 없으니까 빼") — 보이는 줄에서는 번호를 뺀다(보내는 데이터의 questionId 는 그대로)
    const label = mg
      ? [`미니게임 ${mgName}`, mg.round?.itemId && !mg.round.itemId.startsWith('run-') && `(${mg.round.itemId})`].filter(Boolean).join(' ')
      : st === 'QUESTION_ACTIVE' && q
        ? `문제 ${q.index}`
        : st === 'QUESTION_RESOLVED' && q
          ? `문제 ${q.index} 정답 공개`
          : st === 'PAUSED' && q
            ? `문제 ${q.index} 일시정지`
            : st === 'GAME_RESULT' && gameId
              ? `결과 (판 #${gameId})`
              : '';
    return { screen, questionIndex: q && !mg ? q.index : null, minigameKey: mg?.key ?? null, minigameItem: mg?.round?.itemId ?? null, label };
  }, [room.snapshot, account, popupNow]);

  // ── 화면 선택. ★ return 은 이 함수 하나에서만 한다.
  const view = (() => {
    if (loading) {
      // ★★★ R125 B1 — 켜지는 동안(계정 · 첫 화면 값을 받는 0.1~1.5초)은 글 없이 바탕만(덜 그려진 글자를 보이지 않는다)
      return { narrow: true, body: <div className="boot-wait" aria-busy="true" />, foot: null };
    }

    if (room.terminated) {
      return {
        narrow: true,
        body: (
          <>
            {/* ★ R040 (건우) — 줄바꿈 없이 · 가운데 (PC · 모바일). 문장마다 한 줄 */}
            <div className="terminated">
              <h1>연결이 종료되었습니다</h1>
              <p className="note">다른 곳에서 접속해 이 연결이 끊겼어요.</p>
              <p className="note">한 계정은 한 곳에서만 접속할 수 있어요.</p>
              <button type="button" onClick={() => window.location.reload()}>
                다시 접속
              </button>
            </div>
          </>
        ),
        foot: null,
      };
    }

    // ★★★ R162 — 베타(지인) 주소는 손님이 없다(서버도 막음) → 옛 로그인 화면 그대로
    const betaOnly = siteInfo().split && siteInfo().site === 'friend';
    if (!account && authMode === null && !betaOnly) {
      return {
        narrow: true,
        body: <FirstScreen onGuest={goGuest} onAuth={(m) => setAuthMode(m)} pendingRoomId={pendingRoomId} />,
        foot: (
          <>
            <Prefs />
            <ReportLink />
            <p className="yt-row">
              <YoutubeLink />
            </p>
          </>
        ),
      };
    }

    // ★★★ R162 — 손님이 이미 있는 계정으로 로그인(로그인하면 지금 손님 기록은 버린다 — 서버)
    if (account?.isGuest && guestLogin) {
      return {
        narrow: true,
        body: (
          <AuthScreen
            initialMode="login"
            guest
            onBack={() => setGuestLogin(false)}
            onAuthed={async (a) => {
              forgetMine();
              await warmMine();
              setGuestLogin(false);
              setAccount(a);
              void fetchMe().then((me) => me && setAccount((prev) => (prev ? { ...prev, ...me.account } : prev)));
            }}
            pendingRoomId={null}
          />
        ),
        foot: <ReportLink />,
      };
    }

    if (!account) {
      return {
        narrow: true,
        body: (
          <AuthScreen
            initialMode={authMode ?? 'login'}
            // ★★★ R165 1 — 베타 주소는 첫 화면이 없어 [← 뒤로]가 같은 로그인 화면으로 돌아왔다(누르나 마나 — R162) → 베타면 뒤로 단추 없음
            onBack={betaOnly ? undefined : () => setAuthMode(null)}
            onAuthed={async (a) => {
              // ★★★ R125 B1 — 로비 첫 그림의 내 값(띠 · 포인트)을 받은 뒤 넘어간다(최대 1.5초)
              forgetMine();
              await warmMine();
              setAccount(a);
              // ★ R043 A-1 — 로그인 응답에는 사진 버전이 없다 → 한 번 더 물어 내 사진을 채운다
              void fetchMe().then((me) => me && setAccount((prev) => (prev ? { ...prev, ...me.account } : prev)));
            }}
            pendingRoomId={pendingRoomId}
          />
        ),
        foot: (
          <>
            <Prefs />
            {/* ★ R063 (D-256 · R062 흡수) — 로그인 전에도 제보 */}
            <ReportLink />
            {/* ★★ R127 E — 유튜브 채널(아이콘 + 이름 · 새 탭) */}
            <p className="yt-row">
              <YoutubeLink />
            </p>
          </>
        ),
      };
    }

    // ★★ R043 A-4 — 관리자가 초기화한 계정: 새 비밀번호 화면만 (다른 곳으로 못 간다)
    if (account.mustChangePassword) {
      return {
        narrow: true,
        body: (
          <PasswordChange
            nickname={account.nickname}
            onDone={() => setAccount((prev) => (prev ? { ...prev, mustChangePassword: false } : prev))}
            onLogout={() => void doLogout()}
          />
        ),
        foot: <ReportLink />,
      };
    }

    // ★ R043 A-2 — 방에 들어가는 중 (초대 링크·코드·친구로 들어갈 때 방 화면이 오기 전): 화면 가운데 로딩
    if (pendingRoomId && !room.snapshot && socket) {
      return {
        narrow: true,
        body: (
          <div className="entering" role="status" aria-live="polite">
            <Icon icon={LoaderCircle} className="spin" />
            <p>방에 들어가는 중…</p>
          </div>
        ),
        foot: null,
      };
    }

    // ★★ R050 — /lab/… (로그인한 사람만 · 화면 점검 · 소리 들어 보기). 방에 있으면 방 화면이 먼저다
    if (!room.snapshot && window.location.pathname.startsWith('/lab/')) {
      return {
        narrow: false,
        body: (
          <Suspense fallback={<p className="note">불러오는 중…</p>}>
            {window.location.pathname.startsWith('/lab/sound') ? <LabSound /> : <LabMinigame myAccountId={account.accountId} />}
          </Suspense>
        ),
        foot: null,
      };
    }

    if (room.snapshot && socket) {
      return {
        narrow: false,
        body: (
          <Lobby
            socket={socket}
            snapshot={room.snapshot}
            chat={chatShown}
            onLeave={leaveRoom}
            serverNow={clock.serverNow}
            throttledUntil={room.throttledUntil}
            throttledKind={room.throttledKind}
            onNicknameChanged={(nickname) =>
              setAccount((prev) => (prev ? { ...prev, nickname } : prev))
            }
            onLogout={doLogout}
            social={social}
            onJoinOther={joinOther}
          />
        ),
        // ★ R035 — 방 안에서는 푸터가 없다. 테마·소리·로그아웃은 상단 바의 ⚙ 안에 있다 (화면 아래 빈 공간 제거)
        foot: null,
      };
    }

    // ★★★ R117 — 공방 스위치를 켰으면 새 첫 화면(로비 · 공방 목록). 끄면 아래 옛 첫 화면 그대로
    if (siteInfo().gongbang && socket) {
      return {
        narrow: true,
        home: true,
        gb: true,
        body: (
          <GongbangHome
            socket={socket}
            account={account}
            social={social}
            onJoinOther={joinOther}
            onNicknameChanged={(nickname) => setAccount((prev) => (prev ? { ...prev, nickname } : prev))}
            onAvatarChanged={(avatarV) => setAccount((prev) => (prev ? { ...prev, avatarV } : prev))}
            onLogout={() => void doLogout()}
            onNotice={(message) => setNotice({ message })}
            onCreate={createGongbang}
            creating={busy === 'create'}
            lastCode={joinId}
            serverNow={clock.serverNow}
          />
        ),
        foot: null,
      };
    }

    return {
      narrow: true,
      home: true,
      body: (
        <>
          {/* ★ R043 C — 🔔 알림 (방 목록 화면 오른쪽 위)
              ★★ R044 A-3 (건우) — 화면에서 뺐다. 되살리려면 이 주석을 푼다 — 07-DECISIONS D-214
          <div className="home-bar">
            <BellButton social={social} onJoin={joinOther} />
          </div>
          */}
          {/* ★★ R046 D (건우) — 방 목록 화면에서도 프로필(닉네임 · 사진) — 로비와 **같은 창**(ProfilePanel) */}
          <div className="home-bar">
            <ProfilePanel
              accountId={account.accountId}
              nickname={account.nickname}
              colorIndex={0}
              avatarV={account.avatarV ?? null}
              onNicknameChanged={(nickname) => setAccount((prev) => (prev ? { ...prev, nickname } : prev))}
              onAvatarChanged={(avatarV) => setAccount((prev) => (prev ? { ...prev, avatarV } : prev))}
            />
            {/* ★★ R049 — 포인트샵도 방 밖에서 (찬종: "언제든지 방문") */}
            <ShopPanel />
            {/* ★ R063 — 제보는 위 막대의 정식 메뉴(떠 있는 🐞 없앰) */}
            <ReportButton />
          </div>
          <div className="brand">
            <BrandLogo />
            <h1>퀴즈도장</h1>
            {/* ★ R043 A-1 — 내 사진도 */}
            <p className="sub home-me">
              <Avatar nickname={account.nickname} colorIndex={0} accountId={account.accountId} avatarV={account.avatarV ?? null} />
              <span>
                <span className="nick">{account.nickname}</span> 님, 어서 오세요!
              </span>
            </p>
          </div>

          <div className="home-grid">
          <div className="home-col">
          <section className="card">
            <h2>방 만들기</h2>
            <div className="field-row">
              <input
                value={title}
                maxLength={30}
                placeholder="방 제목"
                onChange={(e) => setTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) createRoom();
                }}
              />
              <BusyButton className="primary" onClick={createRoom} disabled={!socket} busy={busy === 'create'}>
                만들기
              </BusyButton>
            </div>
          </section>

          {/* ★★ R043 A-7 — 방 코드 6자리로 입장 (숫자 키패드 · 6자리를 다 치면 바로 들어간다 — 판단). 긴 링크도 그대로 받는다 */}
          <section className="card">
            <h2>방 코드로 입장</h2>
            <div className="field-row">
              <input
                id="join-code"
                value={joinId}
                placeholder="6자리 숫자"
                className="mono code-input"
                inputMode="numeric"
                autoComplete="off"
                onChange={(e) => {
                  const v = e.target.value.trim();
                  // 숫자만 치면 6자리까지 · 링크를 붙여 넣으면 방 id 만 뽑는다
                  const fromLink = v.match(/\/r\/([A-Za-z0-9_-]+)/)?.[1];
                  const next = fromLink ?? (/^\d*$/.test(v) ? v.slice(0, 6) : v);
                  setJoinId(next);
                  if (/^\d{6}$/.test(next) && socket && busy === null) {
                    setBusy('join');
                    socket.emit('room.join', { roomId: next });
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) joinRoom();
                }}
              />
              <BusyButton onClick={joinRoom} disabled={!socket} busy={busy === 'join'}>
                입장
              </BusyButton>
            </div>
          </section>
          </div>
          {/* ★★ R043 C-2 — 방 목록 화면의 친구 목록 (크게). 방에 있는 친구는 [들어가기] */}
          <section className="card home-friends">
            <h2>친구</h2>
            <FriendList social={social} mode="home" onJoin={joinOther} pageSize={isMobileUi() ? 5 : 6} />
          </section>
          </div>
        </>
      ),
      foot: (
        <>
          <Prefs />
          {/* ★ R043 A-6 — 로그아웃도 확인 팝업 (방 안 ⚙ 의 로그아웃과 같은 팝업) */}
          <button type="button" className="ghost tiny" onClick={() => setLogoutOpen(true)}>
            로그아웃
          </button>
          {logoutOpen && (
            <ConfirmModal
              kind="logout"
              title="로그아웃할까요?"
              actions={[{ label: '로그아웃', tone: 'danger' /* ★ R145 B — 빨강 */, onClick: () => { setLogoutOpen(false); void doLogout(); } }]}
              onCancel={() => setLogoutOpen(false)}
            />
          )}
        </>
      ),
    };
  })();

  return (
    <main className={view.narrow ? ('home' in view && view.home ? ('gb' in view && view.gb ? 'wrap narrow home-wide gb-main' : 'wrap narrow home-wide') : 'wrap narrow') : 'wrap'}>
      {/* ★ 알림은 화면 종류와 무관하게 항상 여기 하나뿐이다 (D-027 / D-032).
          ★ 화면 고정(fixed)이므로 문서 흐름에서의 위치는 의미가 없다.
            그래도 여기 두는 이유는 "표시 경로가 한 곳" 임을 코드로 드러내기 위함이다. */}
      <Toast content={notice} onDismiss={dismissToast} />
      {/* ★★★ R143 E — 휴대폰 가로 = 세로로 돌려 달라는 화면(#root 밖에 붙음 · 게임은 뒤에서 그대로) */}
      <RotateAsk />
      {/* ★★★ R138 J — 끊겨 있는 동안 화면 위 얇은 띠(새 색 없음 · 붙으면 사라짐) */}
      {offline && account && (
        <div className="reconnect-bar" role="status" aria-live="polite" data-reconnect>
          다시 연결하는 중…
        </div>
      )}
      {/* ★★★ R175 — 새벽 업데이트 공지(위 얇은 띠 + 알림) */}
      {socket && account && !mustChange && (
        <SiteUpdate socket={socket} roomId={currentRoomId} inGame={inGameRef.current} serverNow={clock.serverNow} notify={notifyUpdate} />
      )}
      {/* ★★ R044 A-5 — 친구 초대 토스트 (게임 중에는 띄우지 않는다 — 숫자 · 점만) */}
      {socket && account && !mustChange && !(pendingRoomId && !room.snapshot) && (
        <InviteToast social={social} show={!inGameRef.current} onAccept={joinOther} />
      )}
      {/* ★ R054 — 업적 토스트 */}
      {socket && account && <AchievementToast socket={socket} />}
      {/* ★ R059 — 제보 채택 · 보너스 포인트 알림(로그인 뒤 한 번) */}
      {account && !mustChange && <GrantToast key={account.isGuest ? 'guest' : 'member'} accountId={account.accountId} />}
      {/* ★★★ R162 — 손님: 가입 안내 창 · 가입 창 */}
      {account?.isGuest && <GuestHost account={account} onSignedUp={onGuestSignedUp} />}
      {/* ★ R061 — 🐞 제보(어느 화면이든 · Alt+B) · 📝 문항 피드백 창 · 복사/접수 알림 */}
      {/* ★ R063 — 로그인 전(로그인 · 비밀번호 바꾸기)에도 창은 뜬다(서버는 그 두 화면만 비로그인 허용) */}
      <ReportHost ctx={reportCtx} />
      {/* ★★★ R127 — 안내 창 하나(어느 화면에서든) */}
      {account && <InfoHost />}
      {/* ★ R056 — 아바타를 누르면 뜨는 프로필 카드(사진 크게 · 업적) · 전체 업적 창 */}
      {account && <PersonCardHost />}
      {view.body}
      {switchOpen && switchTo && (
        <ConfirmModal
          kind="switch-room"
          title="지금 방을 나가고 들어갈까요?"
          actions={[
            {
              label: '옮기기',
              tone: 'calm', // ★★★ R146 B — 묻는 창 단추 색은 빨강 · 보라 둘(찬종 12-08 · 옮기기 = 보라)
              onClick: () => {
                setSwitchOpen(false);
                socket?.emit('room.leave', {});
                setPendingRoomId(switchTo);
              },
            },
          ]}
          onCancel={() => setSwitchOpen(false)}
        />
      )}
      {view.foot && <footer className="foot">{view.foot}</footer>}
    </main>
  );
}
