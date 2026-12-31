// =============================================================================
// 방 화면 — 로비 · 게임 · 결과 (guide 6절 ~ 38절)
//
// ★★ R035 배치 (건우: "칸을 줄이고 합쳐라 / 공간을 잘 써라 / 설명은 숨겨라")
//   · ★ **상단 바 하나** — 방 제목 · 상태 · 인원 | 🔗 초대 · ✏ 닉네임(로비) · ⚙(테마·소리·로그아웃) · ⓘ 안내 · 나가기
//   · ★ 가운데 **카드 하나** — 로비: 설정 + 게임 시작 / 게임: 문제 카드 / 일시정지 / 결과: 순위 카드
//   · ★ 가운데 아래 채팅 / 양옆 참여자 칸 (좌 5 · 우 5)
//   · ★ 화면에는 **진행에 필요한 알림만** 남기고 규칙·단축키·화면 설명은 ⓘ 안으로 (R035 보고 1장 표)
//
// ★★ 채팅 입력창이 곧 답안 제출이다 (guide 12절 절대 규칙). 별도의 답안 입력창을 만들지 않는다.
//   ★ chat.send 에 **epoch 를 담는다** — 장치 B 의 클라이언트 쪽 절반이다.
// ★ 새로 만드는 버튼과 배지는 styles.css 의 라벨 규칙을 그대로 받는다 (D-022).
// =============================================================================

import { GuestBadge } from './GuestBits.js';
import { markSkipVote } from './lateVote.js';
import { openPersonCard, setPersonActions, warmPerson, type PersonActions } from './PersonCard.js';
import { ReportButton } from './AppReport.js';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import { BOT_ID, botModeOk, countEmojiTokens, formatExperienceRate, formatLevel, INLINE_EMOJI_MAX, LIAR, nicknameFits, RULES, startBlockOf, type Team, teamActive } from '@quiz/shared';
import Avatar from './Avatar.js';
import ConfirmModal from './ConfirmModal.js';
import { returnFocusToChat } from './chatFocus.js';
import { fitHalfRows } from './chatFade.js';
import { floatEmojiIdOf, seatEmojiIdOf } from './seatEmoji.js';
import KickFlow, { type KickTarget } from './KickFlow.js';
import PeoplePanel from './PeoplePanel.js';
import { BotBadge, botAsPlayer, BotCallSeat, BotOutConfirm, BotPanel, botPriceText, BotSeat } from './BotSeat.js';
import { openPopup, usePopup, useCurrentPopup } from './popup.js';
import MobileMenu from './MobileMenu.js';
import TourHost from './Tour.js';
import InvitePopup from './InvitePopup.js';
import Icon from './Icon.js';
import { ArrowDown, Check, Keyboard, Link, LogOut, Menu, MessageCircle, Send, SkipForward, Smile, Users } from 'lucide-react';
import Sheet from './Sheet.js';
import ChatText from './ChatText.js';
import Countdown from './Countdown.js';
import GameSettings from './GameSettings.js';
import Question from './Question.js';
import GameResult from './GameResult.js';
import ErrorBoundary from './ErrorBoundary.js';
import Paused from './Paused.js';
import Prefs, { setRoomOwnsKeys } from './Prefs.js';
import Seat from './Seat.js';
import { TeamBar, useSeatDrag } from './Team.js';
import Emoji from './Emoji.js';
import EmojiPicker from './EmojiPicker.js';
import { pushRecentEmoji } from './emojiRecent.js';
import { emojiToken, getEmojiInsert, isSpecialEmoji, peekEmojiCatalog, specialDisplayMode, useEmojiSlots } from './emojiCatalog.js';
import { altKeyAction } from './emojiDrag.js';
import { useFocusChatOnEscape, useShortcuts, type Shortcut } from './shortcuts.js';
import { chatSound, toggleMuteAll } from './sound.js';
import { cycleTheme } from './theme.js';
import { useGameSounds } from './useGameSounds.js';
import type { ChatView, RoomSnapshot } from './useRoom.js';
import { BellButton, FriendsButton } from './SocialPopups.js';
import ProfilePanel from './ProfilePanel.js';
import ShopPanel, { useShopDot } from './ShopPanel.js';
import MinigameStage from './minigame/MinigameStage.js';
import LiarStage, { LIAR_CHAT_LABEL, liarChatMode } from './LiarStage.js';
import { useFitHolder } from './fitHolder.js';
import DrawStage, { DrawBubble } from './DrawStage.js';
import { LastGameFeedback } from './QuestionFeedback.js';
import Notice from './Notice.js';
import { siteInfo } from './site.js';
import { errorMessage, fetchLastFeedbackGame } from './api.js';
import type { Social } from './useSocial.js';
import { isMobileUi, useFormFactor, useUiMode } from './uiMode.js';
import { SIZE_EVT as VFIT_SIZE_EVT, useViewportFit, viewportFit } from './viewportFit.js';
// ★★★ R117 — 공방 방(스냅샷 room.gongbang 이 있을 때만)
import { ManageWindows, setManageCtx } from './gongbang/RoomManage.js';
import PersonReport from './gongbang/PersonReport.js';
import { blockPerson, isBlocked, unblockPerson } from './gongbang/store.js';
import { KIND_ICON } from './gongbang/kinds.js';
import { closePopup } from './popup.js';
import { syncFootSplit } from './footSplit.js';

interface Props {
  socket: Socket;
  snapshot: RoomSnapshot;
  chat: ChatView[];
  /** ★ R045 B — roomGone: 내가 마지막이라 방이 사라진다 (코드 칸을 채우지 않는다) */
  onLeave: (roomGone: boolean) => void;
  /** 서버 시각 추정치. 카운트다운·문제 타이머 표시에 쓴다 */
  serverNow: () => number;
  /** ★ 도배 억제 안내 (Q-18). 입력창 바로 위에 인라인으로 표시한다 */
  throttledUntil: number | null;
  /** ★ R048 — 채팅 · 이모티콘 중 무엇이 잠겼나 */
  throttledKind: 'chat' | 'emoji' | 'special';
  /** ★ R034 — 닉네임을 바꿨다 (App 의 계정 표시를 맞춘다) */
  onNicknameChanged: (nickname: string) => void;
  /** ★ R035 — 로그아웃은 상단 바 ⚙ 안에 있다 */
  onLogout: () => void;
  /** ★ R043 C — 친구 · 알림 */
  social: Social;
  /** ★ R043 C — 다른 방으로 (친구 방 · 초대) — 확인은 App 이 한다 */
  onJoinOther: (roomId: string) => void;
}

/** ★ R040 C-4 — 모바일 맞춤 글자의 하한 (문제 19px → 약 14px · 해설 16.8px → 약 12.6px) */
const MOBILE_FIT_MIN = 0.75;
/** ★★★ R166 3 — PC 참여자 열 줄 수 바닥(정원 2 · 4 에서 칸이 지나치게 커지지 않게) */
const SEAT_ROWS_MIN = 3;
/** ★ R101 — PC 채팅 최소 줄 수(styles --chat-lines 기본값과 같게) */
const FIT_CHAT_LINES = 6;

/**
 * ★ R040 — 모바일 키보드를 내리는 상태 (C-3).
 * ★★ R041 (건우) — **새 문제 시작(QUESTION_ACTIVE)도** 더한다: "문제를 봐야 하니까. 소감을 치다가 새 문제가 시작되면 안 보인다."
 * ★★★ R075 (D-325 · 찬종 11-06 친구 제보 "모바일에서 플레이하면 화면이 계속 움직여서 플레이가 어렵다") —
 *   잰 것(ui-check r075 mobile-motion · 360×740 · 한 판 5문제): 상태가 바뀔 때마다 입력창 blur → 키보드 내림 → 다시 누르면 올림 = 한 판 6번 ·
 *   그때마다 화면이 밀려 scrollY 변화 2,300px · 문제 카드 top 변화 2,186px · 넘침 최대 317px · CLS 2.59.
 *   → **판 중(COUNTDOWN · QUESTION_ACTIVE · QUESTION_RESOLVED)에는 내리지 않는다.** 내리는 때 = 결과 · 로비 · 일시정지.
 *     키보드가 올라온 동안은 방이 보이는 영역에 맞춰 문제 카드 · 입력창이 한 화면에 든다(아래 kb-open · styles R075 블록).
 *   ★ 되돌리기 = 이 집합을 R041 값으로: new Set(['QUESTION_ACTIVE', 'QUESTION_RESOLVED', 'GAME_RESULT', 'LOBBY', 'PAUSED', 'COUNTDOWN'])
 */
const KEYBOARD_DROP_STATES = new Set(['GAME_RESULT', 'LOBBY', 'PAUSED']);
/** ★ R075 (D-325) — 키보드가 올라온 동안 방을 보이는 영역(visualViewport)에 맞추는 상태(판 중) — 로비 · 결과는 옛 꼴(화면 스크롤) */
// ★★★ R138 N — 라이어도(휴대폰 · 키보드가 떠도 할 일 칸이 키보드 바로 위 · 단계 줄 · 남은 시간은 위에)
// ★★★ R141 B (찬종 12-06 "문제 먼저" — docs/27 §1 · D-325 의 "로비 · 결과는 옛 꼴(화면 스크롤 하나)"를 바꿈) — 방 대기 · 카운트다운 · 결과도 같은 길(입력칸이 보이는 영역 안 · 화면 스크롤 0)
const KB_FIT_STATES = new Set(['LOBBY', 'COUNTDOWN', 'QUESTION_ACTIVE', 'QUESTION_RESOLVED', 'GAME_RESULT', 'LIAR', 'DRAW', 'MINIGAME']); // ★ R138 O — 캐치마인드도(그림판이 줄어 키보드 위에 다 보임) · ★★★ R146 A2 — 미니게임도(같은 길)
// ★★★ R146 — 키보드 없이 낮은 화면(vh-low)의 맞춤은 캐치에 걸지 않는다: 캐치 휴대폰 틀(R134 — 방 = 화면 높이 · 그림판이 남는 높이에 맞춰 줆)이 이미 맞추고, 맞춤 여백이 힌트 띠를 눌러 360~440 에서 힌트 단추가 머리 줄과 겹쳤다(R146 훑기 — 고치기 전엔 360~400)

/** ★ R090 — 라이어 · 캐치마인드에서 제시어 주제를 하나도 안 골랐나(명시 목록이 빔) */
function topicPickEmpty(st: { mode?: string; liarTopics?: string[] | null; drawTopics?: string[] | null }): boolean {
  if (st.mode === 'liar') return Array.isArray(st.liarTopics) && st.liarTopics.length === 0;
  if (st.mode === 'draw') return Array.isArray(st.drawTopics) && st.drawTopics.length === 0;
  return false;
}

export default function Lobby({
  socket,
  snapshot,
  chat,
  onLeave,
  serverNow,
  throttledUntil,
  throttledKind,
  onNicknameChanged,
  onLogout,
  social,
  onJoinOther,
}: Props) {
  const [draft, setDraft] = useState('');
  // ★ R043 A-7 — 초대는 팝업 (방 코드 + 링크 복사)
  const [inviteOpen, setInviteOpen] = usePopup('invite');
  const [throttled, setThrottled] = useState(false);
  /** ★ R048 — 잠금 남은 초 (매초 줄어든다) · 잠긴 채 보내려 하면 입력창이 떨린다 */
  const [lockLeft, setLockLeft] = useState(0);
  const [shakeKey, setShakeKey] = useState(0);
  /** ★ Q-56 — 단축키 전체 목록을 펼쳤는가 */
  // ★★ R041 — 떠 있는 창은 전부 popup.ts 한 저장소 (한 번에 하나)
  // ★ R043 A-9 — 단축키 목록 창은 없앴다 (옛 'keys' 팝업)
  /** ★★ Q-82 — 게임 중 나가기 확인창 (마지막 활성자가 나가면 방이 즉시 사라진다) */
  const [confirmLeave, setConfirmLeave] = usePopup('leave');
  const [peopleOpen, setPeopleOpen] = usePopup('people');
  // ★★★ R138 O — 휴대폰 캐치마인드 전체 채팅(아래 창 · 위 막대 👥 옆 💬)
  const [drawChatOpen, setDrawChatOpen] = usePopup('draw-chat');
  const [menuOpen, setMenuOpen] = usePopup('menu');
  // ★ R066 (D-288) — 포인트샵을 아직 안 열었으면 ☰ · 메뉴 줄에 빨간 점
  const shopDot = useShopDot();
  const [kickOpen, setKickOpen] = usePopup('kick');
  // ★★★ R178 — 봇 자리(도담): 찬 자리 수 = 사람 + 봇(정원과 견주는 수) · 단추는 넣을 수 있는 방장에게만 · 로비에서만
  const [botOutOpen, setBotOutOpen] = usePopup('bot-out');
  const [botPanelOpen, setBotPanelOpen] = usePopup('bot-panel');
  const bot = snapshot.bot?.seat ?? null;
  const taken = snapshot.players.length + (bot ? 1 : 0);
  const botEditable = Boolean(snapshot.bot?.canAdd) && snapshot.room.state === 'LOBBY';
  const pickBot = botEditable && bot ? () => setBotPanelOpen(true) : undefined;
  const botPrice = snapshot.room.state === 'LOBBY' ? botPriceText(snapshot.bot, snapshot.room.settings.minigameRounds, snapshot.room.settings.mode === 'liar' ? '판' : '문제') : null;
  const callBot = botEditable && !bot && taken < snapshot.room.maxPlayers && botModeOk(snapshot.room.settings.mode) ? () => socket.emit('room.botAdd', {}) : undefined;
  // ★★★ R117 — 공방: 사람 신고 창
  const gb = snapshot.room.gongbang ?? null;
  const [reportOpen, setReportOpen] = usePopup('gb-report');
  const [reportTarget, setReportTarget] = useState<{ accountId: string; nickname: string } | null>(null);
  const [gbNote, setGbNote] = useState<string | null>(null);
  const [kickTarget, setKickTarget] = useState<KickTarget | null>(null);
  const openPopupId = useCurrentPopup();
  /** ★ R034 — 닉네임 바꾸기 (R035 부터 상단 바 ✏ 의 작은 창) */
  // ★ R046 D — 프로필 창은 ProfilePanel 한 곳 (방 목록 화면과 같은 창). 여기서는 "바꿔야 함" 이면 다시 여는 것만
  const [, setRenameOpen] = usePopup('profile');
  /** ★★ R035 — 채팅을 올려 보는 중에 새 메시지가 왔는가 (↓ 버튼) */
  const [newBelow, setNewBelow] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  // ★ R151 B-1 — 라이어 입력칸 안내 글: 긴 글이 입력칸 안쪽 폭에 들어가면 그대로 · 아니면 짧은 글(글자 크기 그대로 · 줄여 끼우지 않음)
  const logRef = useRef<HTMLDivElement>(null);
  // ★★★ R148 2부 — 휴대폰 캐치 [채팅] 아래 창: 열면 가장 새 글(맨 아래)부터 · 열린 동안 맨 아래에 있으면 새 글을 따라간다(올려 보는 중이면 그대로)
  const drawLogRef = useRef<HTMLDivElement>(null);
  const drawLogAtEnd = useRef(true);
  /** ★ 처음 받은 대화(스냅샷)는 반짝이지 않는다 — 들어오자마자 전부 반짝이면 이상하다 */
  const initialIds = useRef<Set<string> | null>(null);
  if (initialIds.current === null) initialIds.current = new Set(chat.map((m) => m.id));

  /**
   * ★ 초대 링크는 지금 브라우저의 origin 으로 만든다 (R004 0장). 터널 URL 이 바뀌어도 서버 재시작이 필요 없다.
   * ★★ R035 — 주소는 화면에 보이지 않는다 (건우: "못생겨서 방해된다"). 🔗 버튼이 복사만 한다.
   */
  const inviteUrl = useMemo(() => `${window.location.origin}/r/${snapshot.room.id}`, [snapshot.room.id]);

  // ── ★★ 채팅: 사용자가 **일부러 올려 본 때만** 멈추고, 그 밖에는 언제나 맨 아래 (R038 — 건우 버그 보고)
  //   ★ 옛 방식의 결함 (R038 1장): "맨 아래인가" 를 **scroll 이벤트**로 판단했다.
  //     (1) 코드가 맨 아래로 내린 직후 다음 메시지가 먼저 붙으면, 늦게 도착한 scroll 이벤트가 "맨 아래가 아니다" 로 읽혀
  //         따라 내려가기가 꺼졌다 — 친구들이 빨리 칠수록 잘 깨졌다.
  //     (2) 채팅 칸 높이가 바뀌면(정답 공개 카드가 커지는 등) 아래가 가려져도 아무도 다시 내리지 않았다.
  //   ★ 고친 방식: "올려 보는 중" 은 **사용자 동작(휠 위로 · 터치 끌기 · PageUp/↑ 키)** 으로만 켠다.
  //     맨 아래에 다시 닿거나 ↓ 를 누르면 끈다. 새 메시지 · 칸 크기 변화 때는 그 상태만 보고 내린다.
  const userScrolledUp = useRef(false);
  const pinToBottom = () => {
    const el = logRef.current;
    if (!el || userScrolledUp.current) return;
    el.scrollTop = el.scrollHeight;
  };
  useLayoutEffect(() => {
    if (userScrolledUp.current) setNewBelow(true);
    else {
      pinToBottom();
      setNewBelow(false);
    }
    // ★ R138 N — 휴대폰 라이어의 설명 줄도 새 줄이다
  }, [chat, snapshot.liar?.says.length]);
  // 캐치 [채팅] 아래 창 — 열 때 맨 아래 · 열린 동안 맨 아래에 있었으면 새 글을 따라감
  useLayoutEffect(() => {
    const el = drawLogRef.current;
    if (!el) {
      drawLogAtEnd.current = true;
      return;
    }
    if (drawLogAtEnd.current) el.scrollTop = el.scrollHeight;
  }, [chat, drawChatOpen]);
  useEffect(() => {
    const el = logRef.current;
    if (!el) return undefined;
    // ★★★ R142 D13 — 휴대폰 라이어 채팅 칸 높이가 판 내용에 따라 바뀐다(8줄까지) → 칸이 줄 때 맨 아래를 따라가게: 칸 · 채팅 카드 둘 다 보고 다음 그림에서 한 번 더
    const ro = new ResizeObserver(() => {
      pinToBottom();
      requestAnimationFrame(pinToBottom);
    });
    ro.observe(el);
    const card = el.closest('.chat-card');
    if (card) ro.observe(card);
    const markUp = () => {
      // 다음 프레임에 실제로 맨 아래에서 벗어났는지 본다
      requestAnimationFrame(() => {
        if (el.scrollHeight - el.scrollTop - el.clientHeight > 24) userScrolledUp.current = true;
      });
    };
    const onWheel = (e: WheelEvent) => {
      if (e.deltaY < 0) markUp();
    };
    const onKey = (e: KeyboardEvent) => {
      if (['PageUp', 'ArrowUp', 'Home'].includes(e.key)) markUp();
    };
    el.addEventListener('wheel', onWheel, { passive: true });
    el.addEventListener('touchmove', markUp, { passive: true });
    el.addEventListener('keydown', onKey);
    return () => {
      ro.disconnect();
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('touchmove', markUp);
      el.removeEventListener('keydown', onKey);
    };
  }, []);
  const scrollChatToBottom = () => {
    userScrolledUp.current = false;
    pinToBottom();
    setNewBelow(false);
  };

  // ── ★★ 모바일 키보드 (R039) — 키보드가 내려가면 **올라가기 전 화면 위치로** 돌아온다
  //   ★ 원인: 키보드가 올라오면 브라우저가 입력창이 보이도록 화면을 밀어 올린다. 내려가도 그 위치가 남아
  //     아래에 빈 공간(모바일 하단 여백 160px)이 드러났다. → 여백을 없애고(CSS), 내려갈 때 위치를 되돌린다.
  //   ★ visualViewport(보이는 영역) 높이로 키보드가 올라왔는지 판단한다 — 키보드는 이 높이만 줄인다.
  // ★★★ R075 (D-325) — 키보드가 올라온 동안(모바일 · 입력창 포커스 · 보이는 높이 < 80%) <html class="kb-open"> +
  //   --vvh(보이는 높이) · --vvt(보이는 영역 위 끝) → 판 중에는 방이 그 영역에 딱 맞는다(position fixed — 브라우저가 화면을 밀어도 방이 따라온다 ·
  //   안드로이드 옛 꼴 = innerHeight 가 줆 · iOS · 새 크롬 = visualViewport 만 줆 — 둘 다 같은 값으로 맞춘다).
  // ★★★ R146 — 키보드 열림 · 낮은 화면은 앱 전체에서 한 번 잰다(viewportFit.ts — 옛 이 자리의 R075 · R143 D 잼을 옮김 · 혼자 하기도 같은 값)
  const { kbOpen, low: vhLow } = useViewportFit();

  // ★ 억제 안내는 서버가 준 시각까지만 보여주고 스스로 사라진다
  // ★★ R048 (찬종: "알림 잘 띄워") — 남은 초를 매초 줄이며 보인다. 잠기는 순간 입력창이 한 번 떨린다
  useEffect(() => {
    if (throttledUntil === null) return undefined;
    const remain = throttledUntil - Date.now();
    if (remain <= 0) return undefined;
    setThrottled(true);
    setLockLeft(Math.ceil(remain / 1000));
    setShakeKey((k) => k + 1);
    const tick = setInterval(() => {
      const left = throttledUntil - Date.now();
      if (left <= 0) {
        setThrottled(false);
        setLockLeft(0);
        clearInterval(tick);
      } else setLockLeft(Math.ceil(left / 1000));
    }, 250);
    return () => clearInterval(tick);
  }, [throttledUntil]);
  /** 잠긴 동안 보내려 하면: 보내지 않고(치던 글은 남긴다) 입력창만 떨린다 */
  const lockedNow = throttled && throttledUntil !== null && throttledUntil > Date.now();
  // 떨림은 클래스를 잠깐 붙였다 뗀다 (입력창을 다시 만들지 않는다 — 포커스 · 커서를 지킨다)
  const [shaking, setShaking] = useState(false);
  useEffect(() => {
    if (shakeKey === 0) return undefined;
    setShaking(true);
    const id = setTimeout(() => setShaking(false), 340);
    return () => clearTimeout(id);
  }, [shakeKey]);

  const send = () => {
    const text = draft.trim();
    if (!text) return;
    if (lockedNow && throttledKind === 'chat') {
      setShakeKey((k) => k + 1);
      return;
    }
    // ★★ 장치 B — 지금 보고 있는 문제의 epoch 를 함께 보낸다 (guide 20절 / R003 2-3)
    socket.emit('chat.send', { text, epoch: snapshot.question?.epoch ?? null });
    setDraft('');
    caretRef.current = null;
    // ★ 내가 보낸 메시지는 맨 아래로 따라간다
    userScrolledUp.current = false;
    inputRef.current?.focus();
  };


  /**
   * ★★ R040 — 한도(R041 10칸)를 넘는 옛 닉네임 (건우 확정): 로비에 들어오면 프로필 창을 **열어 두고** 바꾸라고 안내한다.
   *   바꾸기 전까지는 서버가 게임 시작을 막는다(NICKNAME_CHANGE_REQUIRED). 창은 바꿀 때까지 닫히지 않는다.
   */
  const mustRename = !nicknameFits(snapshot.me.nickname);
  useEffect(() => {
    // ★ R041 — 다른 창이 닫히고 아무 창도 없으면 다시 연다 (바꿀 때까지)
    if (mustRename && snapshot.room.state === 'LOBBY' && openPopupId === null) setRenameOpen(true);
  }, [mustRename, snapshot.room.state, openPopupId, setRenameOpen]);

  const me = snapshot.players.find((p) => p.accountId === snapshot.me.accountId);
  // ★★★ R162 — 채팅 줄 이름 뒤 "손님" 딱지(지금 방에 있는 손님만 — 나간 사람의 옛 줄은 이름만)
  const guestIds = new Set(snapshot.players.filter((p) => p.guest).map((p) => p.accountId));
  const state = snapshot.room.state;
  /**
   * ★★★ R040 — 모바일 키보드: **기본은 유지**, 이벤트 때만 내린다 (건우 확정).
   *   ★ 보내기·새 문제 시작에는 내리지 않는다 — 답을 연달아 빨리 쳐야 한다.
   *   ★ 내리는 때 = 화면을 봐야 하는 순간: 정답 공개(QUESTION_RESOLVED) · 결과(GAME_RESULT) · 로비로 돌아옴(LOBBY) ·
   *     일시정지(PAUSED) · 게임 시작 카운트다운(COUNTDOWN). ★ 정답자를 포함해 **모두** 내린다.
   *   ★ 방법: 입력칸 포커스를 푼다(blur) — 휴대폰 키보드가 내려간다. 다시 치려면 입력칸을 누른다.
   *   ★ 모바일 배치(1000px 미만)에서만 한다. PC 에는 화면 키보드가 없고, 포커스를 빼앗으면 바로 칠 수 없다.
   */
  const prevStateRef = useRef(state);
  useEffect(() => {
    const prev = prevStateRef.current;
    prevStateRef.current = state;
    if (prev === state) return;
    if (!KEYBOARD_DROP_STATES.has(state)) return;
    if (!isMobileUi()) return;
    const a = document.activeElement as HTMLElement | null;
    if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA')) {
      a.blur();
      document.documentElement.dataset.kbDropped = String(Number(document.documentElement.dataset.kbDropped ?? 0) + 1);
    }
  }, [state]);
  /**
   * ★★★ R142 E1 (찬종 12-06 "캐치마인드 한/영 키가 가끔 먹통") — 원인(잰 것): 채팅 칸은 판이 바뀌어도 다시 만들어지지 않고(교체 0) 한/영 키를 막는 처리도 없다.
   *   PC 에서 판 카드의 단추(캐치 도구 · 굵기 · 힌트 · 다른 제시어 · 라이어 투표 · 토론 끝)를 누르면 초점이 그 단추로 옮겨 가고,
   *   윈도 한글 IME 는 글 칸이 아닌 곳에서는 꺼져 있어 그 상태에서 누른 한/영 키는 아무 일도 하지 않는다(채팅 칸을 다시 눌러야 됨) = "가끔 먹통".
   *   → PC 에서 채팅 칸에 초점이 있을 때 판 카드의 단추 · 그림판을 눌러도 초점은 채팅 칸에 남는다(단추의 click 은 그대로). 휴대폰은 그대로(키보드를 내려야 판이 보인다).
   */
  //   ★★★ R161 1-3(찬종 12-20 "한/영 키 눌러도 영타로만 · 예전에도 말했던 건데") — 판 카드 단추 · 그림판만 덮던 것을 **방 전체**로:
  //   R161 재현 장치(진짜 한글 입력기 · tmp/r161/before-ime.md)로 잰 길 — 채팅 기록 · 참가자 칸(tabIndex) · 머리 줄 · 판 글 · 대기실 단추를 누르면
  //   초점이 body · 단추로 떨어지고 되돌리는 코드가 없었다(그다음 친 글은 아무 데도 안 들어감). 글 치는 칸 · 링크 · 채팅 기록의 글 고르기(끌기)는 뺀다 —
  //   채팅 기록은 끌지 않고 누르기만 했으면 손을 뗀 뒤 채팅 칸으로 되돌린다(스크롤 막대 끌기도 그대로 됨).
  // ★★★ R161 1-3 — PC: 방에 들어올 때(방 코드 · 목록 · 링크) · 판 단계가 바뀔 때 초점이 body 면 채팅 칸으로(재현 장치 home-code — 들어온 뒤 친 글이 아무 데도 안 들어갔다)
  useEffect(() => {
    returnFocusToChat(120);
  }, [state]);
  useEffect(() => {
    const el = roomRef.current;
    if (!el) return undefined;
    let downInLog = false;
    const onDown = (e: MouseEvent) => {
      if (isMobileUi() || e.button !== 0) return;
      const t = e.target as HTMLElement | null;
      if (!t) return;
      const a = document.activeElement as HTMLElement | null;
      if (!a || !a.matches('[data-chat-input]')) return;
      if (t.closest('input, textarea, [contenteditable="true"], select, label, a[href], [data-own-focus]')) return;
      if (t.closest('.chat-log')) {
        downInLog = true;
        return;
      }
      e.preventDefault();
    };
    const onUp = () => {
      if (!downInLog) return;
      downInLog = false;
      window.setTimeout(() => {
        const sel = window.getSelection();
        if (sel && !sel.isCollapsed && String(sel).trim()) return; // 글을 골랐다 — 복사할 수 있게 그대로
        const a = document.activeElement;
        if (a && a !== document.body && !a.closest('.chat-log')) return;
        inputRef.current?.focus({ preventScroll: true });
      }, 0);
    };
    el.addEventListener('mousedown', onDown, true);
    window.addEventListener('mouseup', onUp, true);
    return () => {
      el.removeEventListener('mousedown', onDown, true);
      window.removeEventListener('mouseup', onUp, true);
    };
  }, []);
  const inLobby = state === 'LOBBY' || state === 'COUNTDOWN';
  // ★ R123 — 인원 때문에 시작할 수 없는 이유(시작 버튼을 끄고 아래 한 줄)
  const startBlock = startBlockOf(snapshot.room.settings, snapshot.players.length, bot !== null);
  // ★★ R056 — 로비 "지난 판 문제 평가" 링크: 로비에 들어올 때마다 내가 참가한 마지막 판을 다시 묻는다
  const [lastFeedbackGame, setLastFeedbackGame] = useState<string | null>(null);
  useEffect(() => {
    if (state !== 'LOBBY') return undefined;
    let alive = true;
    void fetchLastFeedbackGame().then((id) => {
      if (alive) setLastFeedbackGame(id);
    });
    return () => {
      alive = false;
    };
  }, [state]);
  const isActive = state === 'QUESTION_ACTIVE';
  const isResult = state === 'GAME_RESULT';
  const isPaused = state === 'PAUSED';
  const epoch = snapshot.question?.epoch ?? null;
  // ★★★ R135 G — 방 관리(☰ · ⚙ 탭 · 작은 창이 같이 읽는 값) — 방장 · 공방 방만
  const gbHost = gb && snapshot.me.isHost ? gb : null;
  const inGameNow = !inLobby && !isResult;
  const [hostEndOpen, setHostEndOpen] = usePopup('host-end');
  const isHostNow = snapshot.me.isHost;
  useEffect(() => {
    // 공방이 아닌 방(코드 방)의 방장도 "게임 종료" 줄은 있어야 한다(카드의 [종료]를 뺐다) — 정원 · 잠금 · 종류 줄은 공방 방만
    setManageCtx(
      gbHost
        ? { socket, gongbang: true, kind: gbHost.kind, maxPlayers: snapshot.room.maxPlayers, locked: gbHost.locked, password: gbHost.password, playerCount: taken, inGame: inGameNow }
        : isHostNow && inGameNow
          ? { socket, gongbang: false, kind: 'quiz', maxPlayers: snapshot.room.maxPlayers, locked: false, password: null, playerCount: taken, inGame: true }
          : null,
    );
  }, [socket, gbHost, gbHost?.kind, gbHost?.locked, gbHost?.password, isHostNow, snapshot.room.maxPlayers, taken, inGameNow]);
  useEffect(() => () => setManageCtx(null), []);

  /**
   * ★★ Q-82 — 게임 중 나가기에만 확인창을 둔다. 로비·결과에는 잃을 것이 없다
   *   (확인창을 남발하면 진짜 위험한 순간의 확인창도 습관적으로 넘기게 된다).
   */
  // ★★ R043 A-6 (건우) — "돌이키기 힘든 결정은 반드시 확인 팝업". 로비·결과에서도 나가기는 확인한다 (옛 Q-82: 게임 중에만)
  const inGameForLeave =
    state === 'COUNTDOWN' || state === 'QUESTION_ACTIVE' || state === 'QUESTION_RESOLVED' || isPaused || state === 'LIAR' || state === 'DRAW';
  const leaveWithConfirm = () => setConfirmLeave(true);
  /**
   * ★★ R045 B — 내가 나가면 방이 사라지는가 (서버 leaveRoom 과 같은 기준)
   *   게임 중: 나 말고 **접속 중인** 사람이 없다 → 즉시 폭파(Q-82) / 로비 · 결과: 참가자 목록에 나만 → 즉시 정리
   *   (로비에서 접속이 끊긴 사람이 목록에 남아 있으면 방은 남는다 — 그 사람이 돌아올 수 있다)
   */
  const othersHere = snapshot.players.filter((p) => p.accountId !== snapshot.me.accountId && (!inGameForLeave || p.connected));
  const roomGoneOnLeave = othersHere.length === 0;

  /** ★ 지금 답안이 판정되는 상태인가. 입력창 자리표시를 바꾼다 */
  const judging = isActive && !snapshot.question?.selfExperienced;

  // ───────────────────────────────────────────────────────────────────────────
  // ★★ Q-56 단축키 — 전부 Alt 조합 (채팅 입력을 방해하지 않는다). 근거는 shortcuts.ts 헤더
  // ───────────────────────────────────────────────────────────────────────────
  // ★★ R039 — 이모티콘 (번호로 보낸다). 내 10칸 = Alt+1 ~ Alt+0
  const emojiSlots = useEmojiSlots();
  const [emojiFlash, setEmojiFlash] = useState<{ id: number; key: number } | null>(null);
  const sendEmoji = (id: number) => {
    if (!id) return;
    // ★ R048 — 이모티콘 잠금 중에는 보내지 않는다 (안내만 떨린다) · ★ R049 — 특별은 특별 잠금만 본다 (따로 센다)
    const special = isSpecialEmoji(id);
    if (lockedNow && throttledKind === (special ? 'special' : 'emoji')) {
      setShakeKey((k) => k + 1);
      return;
    }
    socket.emit('emoji.send', { emojiId: id });
    setEmojiFlash({ id, key: Date.now() });
    pushRecentEmoji(id); // ★ R069 (#70) — "자주" 탭
  };
  // ★★★ R057 (D-250) — 입력창에 넣기: 커서 자리에 토큰(표준 = 글자 · 특별 = :sp:번호:) · 한 줄 10개까지
  //   ★ 터치 기기는 입력창에 포커스를 주지 않는다(키보드가 올라와 고르기 창을 덮는다) — 마지막 커서 자리에 넣는다
  const caretRef = useRef<number | null>(null);
  const insertEmoji = (id: number) => {
    const e = peekEmojiCatalog()?.byId.get(id);
    if (!e) return;
    const token = emojiToken(e);
    if (countEmojiTokens(draft) >= INLINE_EMOJI_MAX || draft.length + token.length > RULES.CHAT_MAX_LENGTH) {
      setShakeKey((k) => k + 1);
      return;
    }
    const at = Math.min(caretRef.current ?? draft.length, draft.length);
    const next = draft.slice(0, at) + token + draft.slice(at);
    pushRecentEmoji(id); // ★ R069 (#70)
    caretRef.current = at + token.length;
    setDraft(next);
    if (!window.matchMedia('(pointer: coarse)').matches) {
      requestAnimationFrame(() => {
        const el = inputRef.current;
        if (!el) return;
        el.focus();
        el.setSelectionRange(at + token.length, at + token.length);
      });
    }
  };

  const shortcuts: Shortcut[] = [
    {
      combo: 'Alt+S',
      fkey: 'F2',
      label: '넘기기 투표 / 취소',
      when: isActive && snapshot.skip?.threshold != null,
      run: () => {
        markSkipVote(); // ★★★ R143 B — 단축키(Alt+S)도 같은 길
        socket.emit('skip.vote', { vote: !snapshot.skip?.selfVoted, epoch });
      },
    },
    /* ★★ R043 A-9 (건우) — "스킵 투표와 이모티콘 말고는 쓸 일이 없다" → 아래 단축키는 **비활성화**(지우지 않고 주석).
       되돌리는 법: 이 주석을 풀면 그대로 다시 동작한다 (Question · Paused 의 qw:host-skip / qw:host-end 받는 쪽은 남아 있다).
       단축키 목록 창(ShortcutBar)과 여는 버튼도 그렸던 자리에서 뺐다 — 07-DECISIONS D-206.
        {
          combo: 'Alt+K',
          fkey: 'F4',
          label: '이 문제 넘기기 (방장)', hostOnly: true,
          when: isActive && snapshot.me.isHost,
          // ★ 확인창을 거친다. 단축키로 문제를 즉시 넘기면 실수를 되돌릴 수 없다
          run: () => window.dispatchEvent(new CustomEvent('qw:host-skip')),
        },
        {
          combo: 'Alt+R',
          fkey: 'F8',
          label: '재개 (방장)', hostOnly: true,
          when: isPaused && Boolean(snapshot.paused?.canResume),
          run: () => socket.emit('game.resume', {}),
        },
        {
          combo: 'Alt+Q',
          fkey: null,
          label: '게임 강제 종료 (방장)', hostOnly: true,
          when: (isActive || state === 'QUESTION_RESOLVED' || isPaused) && snapshot.me.isHost,
          run: () => window.dispatchEvent(new CustomEvent('qw:host-end')),
        },
        {
          combo: 'Alt+A',
          fkey: null,
          label: '다시 하기 — 5초 뒤 바로 시작 (방장)', hostOnly: true,
          when: isResult && snapshot.me.isHost,
          run: () => socket.emit('game.again', {}),
        },
        {
          combo: 'Alt+L',
          fkey: null,
          label: '로비로 (방장)', hostOnly: true,
          when: isResult && snapshot.me.isHost,
          run: () => socket.emit('game.toLobby', {}),
        },
        { combo: 'Alt+X', fkey: null, label: '방 나가기', when: true, run: leaveWithConfirm },
        { combo: 'Alt+G', fkey: 'F9', label: '단축키 목록 열기/닫기', when: true, run: () => setShowKeys((v) => !v) },
        // ★ R033 — 테마·소리. 방 안에서는 여기가 맡는다 (Prefs 의 전역 키는 쉰다)
        { combo: 'Alt+T', fkey: null, label: '테마 바꾸기', when: true, run: () => void cycleTheme() },
        { combo: 'Alt+M', fkey: null, label: '소리 켜기/끄기', when: true, run: () => void toggleMuteAll() },
    */
    // ★ R039 — 이모티콘 10칸. 목록 창에는 한 줄로만 보인다
    { combo: 'Alt+1~0', fkey: null, label: '이모티콘 보내기 (내 10칸 — 😊 창에서 끌어 바꾼다)', when: true, run: () => {}, displayOnly: true },
    ...['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map((k, i) => ({
      combo: `Alt+${k}`,
      fkey: null,
      label: `이모티콘 ${k}`,
      when: emojiSlots.length > 0,
      hideInList: true,
      // ★★ R073 (D-317) — 창 위 토글이 [입력창에 넣기]면 Alt 키도 넣기(Alt+Shift 같은 새 키는 만들지 않는다 — Windows 자판 전환)
      run: () => (altKeyAction(getEmojiInsert()) === 'insert' ? insertEmoji(emojiSlots[i] ?? 0) : sendEmoji(emojiSlots[i] ?? 0)),
    })),
  ];
  useShortcuts(shortcuts);
  useEffect(() => {
    setRoomOwnsKeys(true);
    return () => setRoomOwnsKeys(false);
  }, []);
  // ★★ R033 — 소리 (오답에는 소리가 없다)
  useGameSounds(snapshot, serverNow);
  // ★★ Esc 로 채팅 입력에 포커스를 되돌린다
  useFocusChatOnEscape(inputRef);

  /** ★ 경험률 — 아직 값이 오지 않았으면 "—" (0% 로 단정하지 않는다) */
  const rateText = (accountId: string): string => {
    const rate = snapshot.experienceRates?.find((r) => r.accountId === accountId);
    if (!rate) return '경험률 —';
    return formatExperienceRate(rate.experienced, rate.total);
  };

  // ───────────────────────────────────────────────────────────────────────────
  // ★★ 참여자 칸 — 마지막 메시지 · 반짝 · 정답자 반짝
  // ───────────────────────────────────────────────────────────────────────────
  const uiModeNow = useUiMode(); // ★ R138 B — 떠 있는 큰 반응이 휴대폰에만이라 위로 올림
  // ★★★ R139 2-D — 휴대폰 캐치마인드: 기록 칸 없음 · 새 채팅만 그림판 모서리 말풍선(맞히는 사람 4줄 · 그리는 사람 3줄 · 한 줄 4초 뒤 0.4초 옅어짐 · 넘치면 오래된 것부터) ·
  //   지난 채팅은 말풍선이나 위 💬 를 누를 때 아래 창(옛 R138 O — 두 줄 · 6초)
  const drawMobile = uiModeNow === 'mobile' && state === 'DRAW' && !!snapshot.draw && !snapshot.result;
  // ★★★ R147 A ② (찬종 12-09 고름) — 휴대폰 + 키보드가 떠 있는 동안 새 채팅 말풍선은 그림판 위가 아니라 입력칸 바로 위 한 줄(가장 새 것 하나 ·
  //   자리는 키보드 동안 늘 비워 둔다 — 말풍선이 떴다 사라져도 그림판 크기가 흔들리지 않게 · docs/27 §1) · 누르면 지난 채팅 창(그림판 위 말풍선과 같은 동작)
  const formNow = useFormFactor();
  const drawKbLine = drawMobile && formNow === 'phone' && kbOpen && snapshot.draw?.phase !== 'king';
  const bubbleSeen = useRef(new Map<string, number>());
  const bubbleAt = (id: string) => {
    if (!bubbleSeen.current.has(id)) bubbleSeen.current.set(id, initialIds.current?.has(id) ? 0 : Date.now());
    return bubbleSeen.current.get(id)!;
  };
  const drawBubbles = drawMobile
    ? chat
        .filter((m) => (m.local || (!m.system && m.accountId)) && !m.emojiId && Date.now() - bubbleAt(m.id) < 4400)
        .slice(-4)
        .map((m) => ({ id: m.id, nickname: m.nickname, colorIndex: m.colorIndex, text: m.text, at: bubbleAt(m.id), local: m.local, ...(m.accountId === BOT_ID ? { ai: true } : {}) }))
    : [];
  // ★★★ R139 2-B — 라이어: 휴대폰도 맨 아래는 늘 채팅 입력 · 설명 · 변론 · 키워드 답은 채팅 칸이 그 모드가 된다(옛 R138 N 할 일 칸 · 설명 줄을 채팅 사이에 끼우던 것은 지움)
  const liarMobile = uiModeNow === 'mobile' && state === 'LIAR' && !!snapshot.liar && !snapshot.result;
  const liarMode = state === 'LIAR' && !snapshot.result ? liarChatMode(snapshot.liar, snapshot.me.accountId) : null;
  const liarModeKey = liarMode && snapshot.liar ? `${snapshot.liar.round}:${snapshot.liar.phase}:${snapshot.liar.bout}:${snapshot.liar.lap ?? 1}` : '';
  const liarHolder = useFitHolder(inputRef, liarMode ? LIAR_CHAT_LABEL[liarMode].holder : '', liarMode ? LIAR_CHAT_LABEL[liarMode].holderShort : '');
  useEffect(() => {
    // 내 차례 · 지목 · 맞히기가 되면 채팅 칸에 커서가 저절로
    if (liarModeKey) inputRef.current?.focus({ preventScroll: true });
  }, [liarModeKey]);
  // ★★★ R157 — 방장 [바로 투표]로 내 설명 차례가 끊기면(설명 칸 → 곧장 투표) 치던 글은 버린다(낸 것만 남는다 · 채팅으로 새지 않게).
  //   설명 단계가 투표로 바로 가는 길은 바로 투표 하나뿐 — 시간 끝 · 낸 뒤 넘어감(spotlight · 다음 차례 · 토론)은 그대로 둔다
  const liarPhaseNow = state === 'LIAR' ? (snapshot.liar?.phase ?? null) : null;
  const liarPrev = useRef<{ mode: typeof liarMode; phase: string | null }>({ mode: null, phase: null });
  useEffect(() => {
    const was = liarPrev.current;
    liarPrev.current = { mode: liarMode, phase: liarPhaseNow };
    if (was.mode === 'say' && was.phase === 'describe' && liarPhaseNow === 'vote') setDraft('');
  }, [liarMode, liarPhaseNow]);
  // ★★ R039 — 참여자 칸의 이모티콘: 계정마다 마지막 이모티콘을 6초 동안
  const [emojiNow, setEmojiNow] = useState(() => Date.now());
  const lastEmojiOf = useMemo(() => {
    const out: Record<string, { id: number; ids: number[]; key: string; at: number }> = {};
    for (const m of chat) {
      if (!m.accountId || m.system) continue;
      // ★★★ R166 1-1 (찬종 12-22 · docs/27 §10) — 한 채팅에 이모티콘이 **딱 하나**일 때만 칸에(😊 창 · 단축키 · 입력창 하나 · 글 + 특별 하나).
      //   둘 이상(특별 · 보통 합쳐) 넣어 보낸 채팅은 칸에 안 뜬다 — 그 사람 칸에 앞서 뜬 것은 그대로 3초를 산다(덮어쓰지 않음).
      const one = seatEmojiIdOf(m, isSpecialEmoji);
      if (one !== null) out[m.accountId] = { id: one, ids: [one], key: m.id, at: Date.now() };
    }
    return out;
  }, [chat]);
  const emojiSeen = useRef(new Map<string, number>());
  for (const [acc, e] of Object.entries(lastEmojiOf)) {
    const seenKey = `${acc}:${e.key}`;
    if (!emojiSeen.current.has(seenKey)) emojiSeen.current.set(seenKey, initialIds.current?.has(e.key) ? 0 : Date.now());
  }
  useEffect(() => {
    const t = setInterval(() => setEmojiNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);
  const seatEmoji = (accountId: string) => {
    const e = lastEmojiOf[accountId];
    if (!e) return null;
    const at = emojiSeen.current.get(`${accountId}:${e.key}`) ?? 0;
    // ★ R040 (건우) — 칸의 이모티콘은 **3초**만 (R039 의 6초 개정)
    return emojiNow - at < RULES.SEAT_EMOJI_MS ? { id: e.id, ids: e.ids, key: e.key } : null;
  };
  // ── ★★★ R049 D — 특별 이모티콘 = **떠 있는 큰 반응** (채팅 입력창 바로 위 · 약 96px · 3초 · 동시 최대 3개 · 보낸 사람 닉네임)
  //   ★★★ R138 B (찬종 12-03) — **휴대폰만**(휴대폰은 참여자 칸이 안 보인다) · PC 는 참여자 칸이 그 자리 · 보내는 길과 상관없이 ·
  //   그림 둘레 = 보낸 사람 고유 색(--p{n}) 테두리
  //   ★ 찬종: "이 특별한 이모티콘은 공간을 좀더 차지해서 모두가 자세히 볼 수 있게 … 모바일에서는 채팅로그에 올라오지 않는 이상 안보이거든"
  //   → PC · 모바일 같은 자리(입력창 위)에 뜬다. 로그엔 "닉네임 + 작은 그림(32px)" 한 줄이 남는다.
  //   ★ 대안(로그 안에 크게 96px)은 specialDisplayMode() === 'inline' — 그림으로 비교하려고 남겨 둔 분기 (D-231)
  const specialDisplay = specialDisplayMode();
  const [floats, setFloats] = useState<{ key: string; id: number; nickname: string; colorIndex: number; at: number }[]>([]);
  const floatSeen = useRef<Set<string> | null>(null);
  if (floatSeen.current === null) floatSeen.current = new Set(chat.map((m) => m.id));
  const floatOn = specialDisplay === 'float' && uiModeNow === 'mobile';
  useEffect(() => {
    const seen = floatSeen.current!;
    const fresh = chat.filter((m) => !m.system && !seen.has(m.id));
    if (fresh.length === 0) return;
    for (const m of fresh) seen.add(m.id);
    if (!floatOn) return;
    const now = Date.now();
    const add = fresh.flatMap((m) => {
      const id = floatEmojiIdOf(m, isSpecialEmoji); // ★ R166 1-1 — 자리와 같은 조건(이모티콘 하나 · 특별)
      return id === null ? [] : [{ key: `${m.id}:0`, id, nickname: m.nickname, colorIndex: m.colorIndex, at: now }];
    });
    if (add.length > 0) setFloats((prev) => [...prev, ...add].slice(-RULES.SPECIAL_FLOAT_MAX));
  }, [chat, floatOn]);
  useEffect(() => {
    if (!floatOn) setFloats([]);
  }, [floatOn]);
  useEffect(() => {
    if (floats.length === 0) return undefined;
    const t = setInterval(() => {
      const cut = Date.now() - RULES.SPECIAL_FLOAT_MS;
      setFloats((prev) => (prev.some((f) => f.at < cut) ? prev.filter((f) => f.at >= cut) : prev));
    }, 200);
    return () => clearInterval(t);
  }, [floats.length]);

  /** 순위 (같은 점수는 같은 순위) — ★ 0점에는 붙이지 않는다 (R039 검수: 모두 0점이면 전원 "1위" 가 떠 군더더기) */
  // ★ R179 — 도담과 둘이 하면 순위가 없다(점수만)
  const soloWithBot = bot !== null && snapshot.players.length === 1;
  const rankOf = (score: number) => 1 + snapshot.players.filter((p) => p.score > score).length;
  // ── ★★★ 소감 칸 (R038 세레머니 → ★ R040 이름 "소감") — 정답 공개 동안 정답자가 친 채팅.
  //   ★ 기준점: 정답 공개를 처음 본 순간, 채팅 목록에 있던 정답자의 마지막 메시지(= 정답 메시지)
  //   ★★ R040 (건우) — 정답 메시지는 **빼고** 그 **뒤**부터 모은다: "정답 단어는 이미 따로 나와 있다. 그냥 빈 칸으로 둬라"
  //     ★ 서버는 정답 채팅(chat.message)을 먼저 보내고 question.resolved 를 보낸다 → 처음 본 순간의 마지막 메시지가 정답 메시지다
  const ceremonyFrom = useRef<{ epoch: number; seq: number } | null>(null);
  const ceremonyWinner =
    state === 'QUESTION_RESOLVED' && snapshot.resolution?.reason === 'correct' ? snapshot.resolution.winnerAccountId : null;
  if (ceremonyWinner && snapshot.resolution && ceremonyFrom.current?.epoch !== snapshot.resolution.epoch) {
    let seq = Number.MAX_SAFE_INTEGER;
    for (const m of chat) if (m.accountId === ceremonyWinner) seq = m.seq;
    // ★ R096 — 노래는 정답 글이 채팅에 안 나간다(시스템 줄) → 정답자 글이 없으면 지금까지의 마지막 줄부터(그 뒤 정답자 말이 소감)
    if (seq === Number.MAX_SAFE_INTEGER && snapshot.resolution.song) seq = chat.reduce((mx, m) => Math.max(mx, m.seq), 0);
    ceremonyFrom.current = { epoch: snapshot.resolution.epoch, seq };
  }
  const ceremony = useMemo(() => {
    if (!ceremonyWinner || !ceremonyFrom.current) return [];
    const from = ceremonyFrom.current.seq;
    return chat.filter((m) => !m.system && m.accountId === ceremonyWinner && m.seq > from);
  }, [chat, ceremonyWinner]);

  /**
   * ★★ R040 C-4 — 모바일은 화면 스크롤이 생기면 안 된다 (건우: "글자 크기를 화면에 맞춤형으로").
   *   ★ 가장 긴 문제·정답·해설 + 소감이 한꺼번에 나오는 정답 공개 화면이 360·390 폭에서 넘쳤다 (실측 최대 202px).
   *   ★ 방법: 화면이 넘치면 문제 카드의 글자(지문·정답·해설·소감)를 4%씩 줄인다 — 하한 75%.
   *     그래도 넘치면 채팅 칸의 최소 높이를 줄인다(240 → 150px, 입력칸 + 몇 줄). 그래도 넘치면 그대로 둔다(보고서 4장).
   *   ★ 입력칸에 포커스가 있을 때(키보드가 올라온 동안)는 다시 재지 않는다 — 키보드 때문에 글자가 줄어들면 안 된다.
   */
  const roomRef = useRef<HTMLDivElement>(null);
  // ★★★ R141 G — 판 카드(문제 카드) 높이를 기억해 둔다 → 일시정지 카드가 같은 높이로(판 화면에서 넘어올 때 틀이 안 튐 · 잰 값: 글 높이라 5~40px 달랐다)
  //   끊겨서 새로고침으로 돌아오는 것이 보통 길이라(R015) 세션 저장소에도 둔다 — 같은 방 · 같은 화면 크기(폭 · 높이)일 때만 쓴다
  const gameCardH = useRef(0);
  const gameCardSize = useRef('');
  const roomIdNow = snapshot.room.id;
  useEffect(() => {
    if (state !== 'QUESTION_ACTIVE' && state !== 'QUESTION_RESOLVED') return undefined;
    const el = roomRef.current?.querySelector<HTMLElement>('.center-main > .question-card');
    if (!el) return undefined;
    const ro = new ResizeObserver(() => {
      gameCardH.current = Math.round(el.getBoundingClientRect().height);
      gameCardSize.current = `${window.innerWidth}x${window.innerHeight}`;
      try {
        sessionStorage.setItem('qw:gameCardH', JSON.stringify({ room: roomIdNow, w: window.innerWidth, vh: window.innerHeight, h: gameCardH.current }));
      } catch {
        /* 저장소 막힘 — 이 화면 안에서만 */
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [state, snapshot.question?.epoch, roomIdNow]);
  const pausedCardH = (() => {
    if (gameCardH.current > 0 && gameCardSize.current === `${window.innerWidth}x${window.innerHeight}`) return gameCardH.current;
    try {
      const v = JSON.parse(sessionStorage.getItem('qw:gameCardH') ?? 'null') as { room?: string; w?: number; vh?: number; h?: number } | null;
      return v && v.room === roomIdNow && v.w === window.innerWidth && v.vh === window.innerHeight && typeof v.h === 'number' ? v.h : 0;
    } catch {
      return 0;
    }
  })();
  const ceremonyCount = ceremony.length;
  // ★ R055 — PC ↔ 모바일이 바뀌면 화면 부품이 다시 그려진 **뒤에** 다시 잰다(전에는 resize 순간 — 아직 PC 배치일 때 — 재고 끝나 360 폭에서 81px 넘쳤다)
  /** 키보드가 없을 때의 화면 높이 — 안드로이드는 키보드가 올라오면 innerHeight 가 줄어든다 */
  const fullHeight = useRef(0);
  useLayoutEffect(() => {
    const room = roomRef.current;
    if (!room) return undefined;
    // ★★★ R147 E (통일성 ① · R146 못 한 것 2) — 키보드가 떴는지는 앱 전체에서 한 곳(viewportFit.kbOpen)만 본다.
    //   옛 typing()(입력칸에 초점이 있으면 키보드로 봄 — R075 · R135)이 따로 있어, 초점은 있는데 키보드는 없을 때(안드로이드 뒤로 단추로 키보드만 내림 ·
    //   외장 키보드 · 창 크기 바뀜) 크기가 바뀌어도 다시 맞추지 않고 옛 높이로 남았다 — 390×800 노래 화면 스크롤 31px(재현 tmp/r147/before-e.md 17/100 · 14/100)
    const typing = () => viewportFit().kbOpen;
    if (!typing() || fullHeight.current === 0) fullHeight.current = window.innerHeight;
    const fit = () => {
      const se = document.scrollingElement ?? document.documentElement;
      room.style.removeProperty('--qs');
      room.style.removeProperty('--fit-art');
      room.style.removeProperty('--fit-card-max');
      room.classList.remove('squeeze', 'squeeze2', 'fit-snug', 'fit-art-off', 'fit-card');
      // ★★★ R157 덤(R156 남긴 것 1 — 노래 화면 넘침) — 기록 0줄일 때 노래 표지에 돌려준 빈 높이(--chat-free · data-chat0 · 아래 R150 B-2)도 맞춤의 결과라 여기서 같이 푼다.
      //   옛: 이 값은 아래 snap 이 class 바뀜(MutationObserver — 이 함수가 다 끝난 뒤의 microtask)에서만 풀었다 → 판 카드가 자라 맞춤이 다시 돌 때(힌트 줄 30px ·
      //   공개 · 창 크기) 옛 값이 붙은 큰 표지로 넘침을 재고 squeeze2 를 다시 걸었고, 이어 온 snap 은 chat0 가 이미 있어 값을 새로 재지 않았다
      //   → 힌트 전 빈 높이만큼 큰 표지가 남아 화면이 넘쳤다(잰 값 tmp/r157/song-probe.md · 두 엔진 같은 길 — R156 이 본 웹킷 37px 은 그때의 내용 · 시각 차이).
      //   지금: 맞춤은 표지 덤 없이 재고, 기록이 0줄이면 snap(class 바뀜 뒤)이 지금의 빈 높이로 다시 준다.
      delete room.dataset.chat0;
      room.style.removeProperty('--chat-free');
      // ★★★ R159 ② — 아래 줄 두 줄 꼴 판정을 재기 전에(창 크기 바뀜의 resize 맞춤이 ResizeObserver 보다 먼저 돈다 — footSplit.ts)
      syncFootSplit(room);
      if (!isMobileUi()) {
        room.dataset.qs = '1';
        return;
      }
      // ★ R075 (D-325) — 키보드가 올라와 방이 보이는 영역에 맞춰진 동안(kb-fit): 넘침 = 채팅 칸(입력창)이 방 아래 끝을 넘은 만큼
      // ★★★ R146 — 미니게임 판은 판 안 그림 · 칸이 남는 높이(cqh)에 맞춰 줄어든다(R134) — 글자 · 채팅 줄 맞춤은 걸지 않는다(카드 넘침으로 재면 채팅만 커졌다)
      const kbFit = room.classList.contains('kb-fit') && room.dataset.state !== 'MINIGAME';
      const over = kbFit
        ? () => {
            // 문제 카드는 남는 높이까지 줄고 안이 넘치면 카드 안 스크롤(styles R075) — 글자를 줄여 그 넘침부터 없앤다
            // ★★★ R141 B — 방 대기 · 결과 카드도(같은 길) · 문제 카드는 문제 글 칸만 줄어 그 칸 안에서 스크롤 — 카드 자체 넘침 · 문제 글 넘침 둘 다 본다
            const card = room.querySelector('.center-main > .question-card, .center-main > .lobby-card, .center-main > .result-card, .center-main > .card');
            const chat = room.querySelector('.chat-card');
            const pad = parseFloat(getComputedStyle(room).paddingBottom) || 0;
            const inCard = card ? card.scrollHeight - card.clientHeight : 0;
            const below = chat ? Math.ceil(chat.getBoundingClientRect().bottom - (room.getBoundingClientRect().bottom - pad)) : 0;
            return Math.max(inCard, below);
          }
        : () => se.scrollHeight - Math.max(window.innerHeight, fullHeight.current);
      // ★★ R132 (찬종 "스크롤 생기게 하지 말라고") — 글자를 줄이기 **전에** 여백부터(PC 맞춤 ② fit-tight 와 같은 값 · styles R132 fit-snug).
      //   옛 차례(R075)는 글자를 0.75 까지 줄인 뒤에야 칸을 줄였다 → 낮은 휴대폰 정답 공개 + 해설이 글자는 줄고도 26~118px 넘쳤다
      if (over() > 0) room.classList.add('fit-snug');
      // ★★★ R146 A1 — 맞춤(kb-fit) 동안 그래도 넘치면 꾸밈 그림(노래 표지)을 넘친 만큼 줄이고 64 아래면 접는다(글자를 줄이기 전에 — 문제 · 힌트 · 입력칸이 먼저)
      const art = kbFit ? room.querySelector<HTMLElement>('.question-card .song-cover') : null;
      if (art && over() > 0) {
        const side = Math.floor(art.getBoundingClientRect().width - over() - 1);
        if (side < 64) room.classList.add('fit-art-off');
        else room.style.setProperty('--fit-art', `${side}px`);
        if (side >= 64 && over() > 0) room.classList.add('fit-art-off');
      }
      let qs = 1;
      while (over() > 0 && qs > MOBILE_FIT_MIN) {
        qs = Math.max(MOBILE_FIT_MIN, Math.round((qs - 0.04) * 100) / 100);
        room.style.setProperty('--qs', String(qs));
      }
      if (over() > 0) room.classList.add('squeeze');
      // ★ R075 (D-325 ③) — 그래도 넘치면(R040 C-4 m360 가장 긴 해설 #5700 16px · #5601 52px) 채팅 칸을 입력창 + 한 줄까지
      if (over() > 0) room.classList.add('squeeze2');
      // ★★★ R159 ① (설계 안 A · R158 시험 빌드 그대로) — 키보드 없는 휴대폰 맞춤의 **맨 끝**: 그래도 넘치면 노래 표지를 넘친 만큼 줄이고 64 아래면 접는다
      //   (위 R146 A1 키보드 맞춤과 같은 길 · 같은 변수 --fit-art · 같은 아래 한도). 맨 끝 단계라 안 넘치는 장면은 걸리지 않는다(1px 도 그대로).
      //   표지가 없는 화면(퀴즈 · 캐치 · 라이어 · 대기실)은 art 가 없어 이 단계가 없다. 넉넉해지면 맞춤이 처음부터 다시 재며 --fit-art 를 지우고 시작해 되돌아온다.
      //   옛: 이 단계가 없어 아이폰 SE 사람 방장 노래 화면이 34~60px 스크롤(R158 ① 원인 표)
      if (!kbFit && over() > 0) {
        const art = room.querySelector<HTMLElement>('.question-card .song-cover');
        if (art) {
          const side = Math.floor(art.getBoundingClientRect().width - over() - 1);
          if (side < 64) room.classList.add('fit-art-off');
          else room.style.setProperty('--fit-art', `${side}px`);
        }
      }
      // ★★★ R149 덧(E-4 재다가 찾음 · 아이폰 SE 결과 화면 + "이번 판 문제" 펼침 = 화면 스크롤 62~68px) — 키보드 없는 휴대폰에서 그래도 넘치면
      //   결과 · 방 대기 카드를 넘친 만큼 낮추고 카드 안 스크롤(맞춤 kb-fit 의 결과 · 방 대기 카드와 같은 길 — 화면 스크롤 0 · 문제 카드는 제 길이 따로 있다)
      if (!kbFit && over() > 0) {
        const c = room.querySelector<HTMLElement>('.center-main > :is(.result-card, .lobby-card)');
        if (c) {
          room.style.setProperty('--fit-card-max', `${Math.max(160, Math.floor(c.getBoundingClientRect().height - over()))}px`);
          room.classList.add('fit-card');
        }
      }
      room.dataset.qs = String(qs);
      room.dataset.fitOver = String(Math.max(0, over()));
    };
    fit();
    const onResize = () => {
      if (typing()) return;
      fullHeight.current = window.innerHeight;
      fit();
    };
    window.addEventListener('resize', onResize);
    // ★★★ R146 A1 — 키보드가 떠 있는 채 보이는 높이가 바뀌면(키보드 높이 · 회전 · 막대) 맞춤을 다시(옛: 키보드가 처음 뜰 때 한 번만 — 360×640 + 키보드에서 표지가 큰 채로 남음)
    let raf = 0;
    // ★★★ R147 E — 맞춤 알림(qw:vfit-size)이 오면 언제나 다시 잰다(옛: kb-fit 동안만 — 키보드가 내려가는 순간의 크기 바뀜을 놓쳤다)
    const onVv = () => {
      if (!viewportFit().kbOpen) fullHeight.current = window.innerHeight;
      window.cancelAnimationFrame(raf);
      raf = window.requestAnimationFrame(fit);
    };
    window.addEventListener(VFIT_SIZE_EVT, onVv);
    void document.fonts?.ready.then(fit);
    // ★ R135 — 맞춘 뒤에 판 카드가 자라면(노래 공개의 표지 그림 · 늦게 온 소감 줄) 다시 잰다(360×740 노래 공개가 맞춘 뒤 25px 자라 넘쳤다)
    //   맞춤이 끝난 크기는 직전에 알린 크기와 같아 다시 부르지 않는다(되풀이 없음)
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            if (typing() || !isMobileUi()) return;
            window.cancelAnimationFrame(raf);
            raf = window.requestAnimationFrame(fit);
          })
        : null;
    // ★★★ R149 덧 — 결과 · 방 대기 카드도 지켜본다(옛: 문제 카드만 — 결과 화면의 "이번 판 문제" 목록이 늦게 오거나 펼쳐져 카드가 자라도 다시 맞추지 않아 화면이 스크롤됐다)
    const card = room.querySelector('.center-main > :is(.question-card, .result-card, .lobby-card)');
    if (card && ro) ro.observe(card);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener(VFIT_SIZE_EVT, onVv);
      ro?.disconnect();
      window.cancelAnimationFrame(raf);
    };
  }, [
    state,
    snapshot.question?.epoch,
    snapshot.question?.generalHint,
    snapshot.question?.hintRevealed,
    snapshot.resolution?.epoch,
    snapshot.resolution?.late.length,
    ceremonyCount,
    uiModeNow,
    kbOpen,
    vhLow,
  ]);

  // ★★★ R147 B — 맞춤(.room.kb-fit — 키보드가 떴거나 키보드 없이 낮은 휴대폰 화면) 동안 채팅 기록 칸 높이를 **온전한 줄의 합**으로 맞춘다:
  //   칸 높이가 줄 높이의 배수가 아니라 맨 위 줄이 반쯤 잘려 보였다(라이어 10명 + 키보드 · R146 사진). 기록 칸을 아래에 붙이고(가장 새 줄이 맨 아래)
  //   아래에서부터 들어가는 줄만큼의 높이로 — 남는 한 줄 미만의 빈 자리는 기록 칸 위(바깥)에 둔다. 퀴즈 · 노래 · 미니게임 · 라이어 같은 길 하나(캐치 휴대폰은 기록 칸이 없다).
  //   0줄이면 빈 테두리 상자를 감춘다(옛 kbchat 44px 규칙과 같은 뜻). 맞춤이 아니면 손대지 않는다(평소 화면 그대로).
  useLayoutEffect(() => {
    const log = logRef.current;
    const wrap = log?.parentElement as HTMLElement | null | undefined;
    const room = roomRef.current;
    if (!log || !wrap || !room) return undefined;
    const clear = () => {
      for (const k of ['height', 'flex', 'margin-top', 'visibility', 'padding-top']) log.style.removeProperty(k);
      delete log.dataset.snap;
      freeOff();
    };
    // ★★★ R150 B-2 (gpt R149 사진 검수 5) — 키보드 없는 마지막 맞춤(squeeze2)에서 기록이 0줄이면 채팅 카드는 남는 높이를 채우는 칸이라
    //   입력칸 위에 빈 띠가 남았다(잰 값: 아이폰 SE 노래 18~20px · 갤럭시 S25 41~43px ↔ 같은 0줄 상태인 퀴즈 + 키보드 6px · tmp/r149/r150b2-diag7.md).
    //   노래 표지가 있으면 그 빈 높이를 표지로 돌린다(--chat-free · 표지 폭 위 끝은 그대로 카드 폭) → 입력칸 위는 퀴즈 + 키보드와 같은 덩어리 사이 값만.
    //   들어간 뒤 기록 칸이 0 으로 줄어 다시 재도 값을 지우지 않는다(맞춤이 다시 돌 때 · squeeze2 가 빠질 때만 푼다 — 오르내림 없음)
    const freeOff = () => {
      if (room.dataset.chat0 === undefined) return;
      delete room.dataset.chat0;
      room.style.removeProperty('--chat-free');
    };
    const snap = () => {
      // ★★★ R149 E-7 ① — 키보드 없는 휴대폰 맞춤의 마지막 단계(squeeze2 — "입력창 + 한 줄")도 같은 길: 노래 360×600(아이폰 SE)에서 기록 칸이 18px(줄 32px 의 반)로
      //   반 줄만 보였다(360×640 은 35px — 1.1줄). 온 줄이 안 들어가면 0줄로 접고 입력칸만(docs/27 §1 "채팅 기록은 남는 만큼만")
      if (!(room.classList.contains('kb-fit') || room.classList.contains('squeeze2')) || !isMobileUi() || getComputedStyle(wrap).display === 'none') {
        clear();
        return;
      }
      const avail = wrap.clientHeight;
      // 위 안쪽 여백은 0 — 칸 안 스크롤의 위 여백 자리에는 바로 위 줄의 아래 끝이 비쳐 보인다(맨 아래로 붙였을 때 · 잰 값 8px)
      log.style.paddingTop = '0px';
      const cs = getComputedStyle(log);
      const pad = parseFloat(cs.paddingBottom) + parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth);
      const lines = [...log.children] as HTMLElement[];
      let used = 0;
      let n = 0;
      for (let i = lines.length - 1; i >= 0; i -= 1) {
        const el = lines[i]!;
        const h = el.getBoundingClientRect().height + (parseFloat(getComputedStyle(el).marginBottom) || 0);
        if (pad + used + h > avail + 0.5) break;
        used += h;
        n += 1;
      }
      const h = Math.ceil(pad + used);
      log.style.height = `${h}px`;
      log.style.flex = '0 0 auto';
      // ★★★ R149 E-7 ② — 아래에 붙이기는 위 바깥 여백 auto(가로 flex 든 세로 flex 든 세로로 아래 끝) · 옛 align-self: flex-end 는 태블릿 가로의 기록 칸(세로 flex · R143)에서
      //   가로 정렬이 되어 남는 자리(한 줄 미만)가 기록 칸 **아래**(입력칸 위)로 갔다 — 아이패드 미니 가로 + 키보드의 모든 게임에서 마지막 줄 ↔ 입력칸 29~32px(평소 6)
      log.style.marginTop = 'auto';
      log.style.visibility = n === 0 ? 'hidden' : '';
      log.dataset.snap = String(n);
      if (n > 0 || room.classList.contains('kb-fit')) freeOff();
      else if (room.dataset.chat0 === undefined && room.querySelector('.question-card .song-cover')) {
        const free = Math.floor(avail);
        if (free > 0) {
          room.style.setProperty('--chat-free', `${free}px`);
          room.dataset.chat0 = '1';
        }
      }
      pinToBottom();
    };
    snap();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => snap()) : null;
    ro?.observe(wrap);
    const mo = new MutationObserver(() => snap());
    mo.observe(room, { attributes: true, attributeFilter: ['class'] });
    return () => {
      ro?.disconnect();
      mo.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chat, snapshot.liar?.says.length, state, kbOpen, vhLow]);

  /**
   * ★★★ R101 (찬종 "채팅창이 너무 작다 · 정답공개할때 125% fhd 에서는 스크롤도 생김 · 어떠한 경우에도 화면에 스크롤이 생기면 안돼")
   *   PC 배치 규칙 하나(퀴즈 · 노래 · 미니게임 · 결과 · 로비 — 판 옆 채팅인 라이어 · 캐치마인드도 같은 함수):
   *   채팅 = 최소 --chat-lines 줄(styles R101 · 6줄) · 내용 = 남은 높이. 넘치면 ① 그림 · 표지를 --fit-cut 만큼 줄이고(바닥 있음)
   *   ② 그래도 넘치면 fit-tight(여백 줄임) ③ 그래도 넘치면 채팅 줄 수를 줄인다(2줄까지) — 페이지는 절대 늘어나지 않게.
   *   내용 크기가 바뀌면(공개 · 힌트 · 그림 받음) ResizeObserver 로 다시 잰다.
   */
  useLayoutEffect(() => {
    const room = roomRef.current;
    if (!room || uiModeNow === 'mobile') return undefined;
    let busy = false;
    const fit = () => {
      if (busy || isMobileUi()) return;
      const center = room.querySelector<HTMLElement>('.center');
      const main = room.querySelector<HTMLElement>('.center-main');
      const chat = room.querySelector<HTMLElement>('.center > .chat-card');
      if (!center || !main || !chat) return;
      busy = true;
      room.classList.remove('fit-tight', 'fit-scroll');
      room.style.removeProperty('--fit-cut');
      room.style.removeProperty('--chat-lines');
      // ★★★ R166 5 (R165 다음 판에 1 — PC 1280×720 결과 6 · 10명: 가만히 둬도 결과 카드 280.6 → 336.6 → 300.6 → 350.1 을 3초 안에 돌았다)
      //   원인(tmp/r166/before-flicker.md): 이 맞춤과 순위표 반 줄 맞춤(chatFade.fitHalfRows)이 서로의 결과를 입력으로 받는 고리 —
      //   ① 여백 기본 · 순위표 풀림 181 → 카드 350.1 넘침 → fit-tight ② 줄 여백이 줄어 순위표 내용 높이 258 → 206(fitSig 바뀜) → 순위표가 102 로 다시 맞춤 → 카드 280.6
      //   ③ 카드가 작아져 이 맞춤이 다시 재면 fit-tight 없이도 들어감(300.6) → 끔 ④ 내용 높이 206 → 258 → 순위표가 풀려 181 → ① …
      //   고침: 단계(여백 · 그림 · 채팅 줄)를 바꿀 때마다 반 줄 맞춤도 **같이 다시**(force) 하고 잰다 — 두 맞춤이 한 번에 같은 답에 닿아
      //   끝난 뒤 울리는 ResizeObserver 에서는 둘 다 바뀐 것이 없어 멈춘다(fitHalfRows 의 fitSig 가 맞춘 뒤 조건 그대로).
      const halfFit = () => fitHalfRows(true);
      halfFit();
      const side = getComputedStyle(center).flexDirection === 'row';
      // 판 내용의 제 높이 — 카드가 줄어든 채 안이 넘치면(overflow hidden) main.scrollHeight 로는 안 보인다 → 자식마다 scrollHeight
      const natural = () => {
        const cs = getComputedStyle(main);
        const gap = parseFloat(cs.rowGap) || 0;
        let h = 0;
        const kids = [...main.children] as HTMLElement[];
        for (const c of kids) {
          const m = getComputedStyle(c);
          // 결과 카드는 순위 · 곡 목록이 안에서 줄고 스크롤하도록 만든 칸 — 줄어든 높이 그대로(R066)
          const ch = c.classList.contains('result-card') ? c.getBoundingClientRect().height : Math.max(c.scrollHeight, c.getBoundingClientRect().height);
          h += ch + (parseFloat(m.marginTop) || 0) + (parseFloat(m.marginBottom) || 0);
        }
        return Math.max(main.scrollHeight, h + gap * Math.max(0, kids.length - 1));
      };
      const over = () => {
        if (side) return Math.ceil(natural() - center.clientHeight);
        const gap = parseFloat(getComputedStyle(center).rowGap) || 0;
        return Math.ceil(natural() + gap + (parseFloat(getComputedStyle(chat).minHeight) || 0) - center.clientHeight);
      };
      let o = over();
      let cut = 0;
      // ★★★ R140 A · D-1 ② — 여백을 먼저 줄이고(fit-tight) 그다음 그림(--fit-cut — 판 그림 · 사진 · 노래 표지)을 줄인다
      //   (지시서 "여백 → 판 안 요소 크기" · docs/27 §1 "글자보다 여백을 먼저"). 옛 R101 차례(그림 먼저)는 노래 1280×720 에서 표지를 바닥 96 까지 줄인 뒤
      //   여백을 줄여 카드에 50px 가 남았다(카드 300 / 예산 350 — 여백 먼저면 표지 ≈146)
      if (o > 0) {
        room.classList.add('fit-tight');
        halfFit();
        o = over();
      }
      // ★ R140 — 그림 크기가 소수점으로 줄어 1px 이 남아(노래 표지 카드 351 / 350) ③ 채팅 줄이 깎이던 것 → 1px 여유 · 6번까지
      for (let i = 0; i < 6 && o > 0 && cut < 600; i += 1) {
        cut = Math.min(600, cut + o + 1);
        room.style.setProperty('--fit-cut', `${cut}px`);
        halfFit();
        o = over();
      }
      if (o > 0) {
        room.classList.add('fit-tight');
        halfFit();
        o = over();
      }
      let lines = FIT_CHAT_LINES;
      if (o > 0 && !side) {
        const lineH = (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16) * 1.04 * 1.6 + 6;
        lines = Math.max(2, FIT_CHAT_LINES - Math.ceil(o / lineH));
        room.style.setProperty('--chat-lines', String(lines));
        halfFit();
        o = over();
      }
      // ★★★ R146 A7 — ④ 채팅 2줄까지 줄여도 넘치면(가장 긴 문제 + 정답 공개 · 1024×576 = 1280×720 의 125%) 카드가 잘려 넘김 점이 안 보였다 →
      //   문제 카드를 남는 높이에 맞추고 정답 공개 상자 · 문제 글만 칸 안 스크롤(뜻한 칸 — docs/29) · 넘김 점 줄은 카드 아래 그대로
      if (o > 0 && !side) {
        room.classList.add('fit-scroll');
        room.dataset.fitScroll = String(o);
      } else delete room.dataset.fitScroll;
      room.dataset.fitCut = String(cut);
      room.dataset.fitLines = String(lines);
      room.dataset.fitOver = String(Math.max(0, o));
      busy = false;
    };
    fit();
    const ro = new ResizeObserver(() => fit());
    // ★★★ R140 A — 판 카드가 줄어든 채(overflow hidden) 안의 덩어리가 자라면(블랙잭 패 · 단계가 바뀐 미니게임 판) 카드 상자는 그대로라
    //   카드만 보던 관찰이 다시 재지 않았다 → 카드 안 덩어리(한 단계 아래)도 보고 · 카드 안 덩어리가 바뀌면 다시 붙인다
    const mo = new MutationObserver(() => {
      watch();
      fit();
    });
    const watch = () => {
      ro.disconnect();
      mo.disconnect();
      const main = room.querySelector('.center-main');
      if (main) {
        mo.observe(main, { childList: true });
        for (const c of main.children) {
          ro.observe(c);
          mo.observe(c, { childList: true });
          for (const g of c.children) ro.observe(g);
        }
      }
      const center = room.querySelector('.center');
      if (center) ro.observe(center);
    };
    watch();
    void document.fonts?.ready.then(fit);
    return () => {
      ro.disconnect();
      mo.disconnect();
    };
  }, [state, snapshot.question?.epoch, snapshot.resolution?.epoch, uiModeNow]);


  // ── ★★ 채팅 소리 (R038) — 메시지가 올라올 때마다 (내 귀에만, 음량은 ⚙). 세레머니 중 정답자 채팅은 킹받는 소리
  const heard = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (heard.current === null) {
      heard.current = new Set(chat.map((m) => m.id));
      return;
    }
    for (const m of chat) {
      if (heard.current.has(m.id)) continue;
      heard.current.add(m.id);
      if (m.system) continue;
      if (m.emojiId) {
        chatSound('emoji');
        continue;
      }
      const taunt = Boolean(ceremonyWinner && m.accountId === ceremonyWinner && ceremony.some((c) => c.id === m.id));
      chatSound(taunt ? 'taunt' : 'chat');
    }
  }, [chat, ceremony, ceremonyWinner]);

  // ── ★★ 방향키로 버튼 사이 이동 (R038 — 결과 화면·확인창). 엔터로 누른다
  //   ★ [data-arrow-nav] 안의 버튼에 포커스가 있을 때만. 기본 동작(글자 사이 캐럿 이동)을 막는다
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
      const cur = document.activeElement as HTMLElement | null;
      const group = cur?.closest<HTMLElement>('[data-arrow-nav]');
      if (!cur || !group || cur.tagName !== 'BUTTON') return;
      const btns = [...group.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
      const i = btns.indexOf(cur as HTMLButtonElement);
      if (i < 0) return;
      e.preventDefault();
      const step = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1;
      btns[(i + step + btns.length) % btns.length]?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  /** ★ R039 — 계정별 사진 버전 (채팅 줄·결과 화면의 작은 아바타) */
  const avatarOf = (accountId: string) => snapshot.players.find((p) => p.accountId === accountId)?.avatarV ?? null;

  const showScore = !inLobby;
  const experiencedIds = new Set(
    state === 'QUESTION_ACTIVE' || state === 'QUESTION_RESOLVED'
      ? (snapshot.question?.experiencedPlayers ?? []).map((p) => p.accountId)
      : [],
  );
  const topScore = Math.max(0, ...snapshot.players.map((p) => p.score));
  const res = snapshot.resolution;
  const winnerId = state === 'QUESTION_RESOLVED' && res?.reason === 'correct' ? res.winnerAccountId : null;
  /** ★★ R041 — 사람을 골랐다 (PC 참여자 칸 · 모바일 👥 창) → 강퇴 / 차단 고르기 팝업. 방장만 · 자기 자신은 안 된다 */
  // ★★ R043 C — 친구 신청은 누구나: 아직 친구도 아니고 신청도 없는 사람이면 "친구 신청" 이 붙는다
  const related = new Set([...social.friends, ...social.incoming, ...social.outgoing].map((f) => f.accountId));
  // ★★ R063 (D-262) — 사람을 누르면 **프로필 카드 하나**(사진 · 업적 + 친구 · 강퇴 · 차단 버튼). "어떻게 할까요?" 고르기 창은 없앴다
  // ★★★ R079 — 팀전: 로비 · 카운트다운에서 팀을 바꿀 수 있다(방장 누구나 · 본인 자기만) → 내 칸도 눌러 사람 카드(팀 버튼)를 연다
  const teamOn = teamActive(snapshot.room.settings);
  const teamEditable = teamOn && inLobby;
  const setTeam = (accountId: string, team: Team) => socket.emit('lobby.setTeam', { accountId, team });
  const seatDrag = useSeatDrag(teamEditable && snapshot.me.isHost, setTeam);
  const canPick = (accountId: string) => accountId !== snapshot.me.accountId || teamEditable;
  const pickPlayer = (p: { accountId: string; nickname: string; colorIndex: number; avatarV?: number | null; connected: boolean; guest?: true }) => {
    if (!canPick(p.accountId)) return;
    if (seatDrag.suppressed()) return;
    openPersonCard({ accountId: p.accountId, nickname: p.nickname, colorIndex: p.colorIndex, avatarV: p.avatarV ?? null, guest: p.guest === true });
  };
  // ★★★ R125 B1 — 자리에 앉은 사람의 업적 · 띠를 미리 읽어 둔다(눌렀을 때 다 그려진 사람 카드)
  const seatIds = snapshot.players.map((p) => p.accountId).join(',');
  useEffect(() => {
    const t = setTimeout(() => {
      for (const id of seatIds.split(',')) if (id) warmPerson(id);
    }, 400);
    return () => clearTimeout(t);
  }, [seatIds]);
  const friendIds = new Set(social.friends.map((f) => f.accountId));
  const actRef = useRef<(id: string) => PersonActions | null>(() => null);
  actRef.current = (id: string) => {
    const p = snapshot.players.find((x) => x.accountId === id);
    if (!p) return null;
    // ★ R079 — 팀 바꾸기(로비 · 카운트다운 · 방장은 누구나 · 본인은 자기만)
    const team = teamEditable && p.team && (snapshot.me.isHost || id === snapshot.me.accountId) ? { current: p.team, onSet: (t: Team) => setTeam(id, t) } : undefined;
    if (id === snapshot.me.accountId) return team ? { friend: 'self', team } : null;
    const kick = (step: KickTarget['step']) => () => {
      setKickTarget({ accountId: p.accountId, nickname: p.nickname, step, connected: p.connected });
      setKickOpen(true);
    };
    return {
      friend: friendIds.has(id) ? 'friend' : related.has(id) ? 'pending' : 'none',
      onFriend: () => social.request({ accountId: id }),
      ...(snapshot.me.isHost ? { onKick: kick('kick'), onBan: kick('ban'), ...(p.connected ? { onHost: kick('host') } : {}) } : {}),
      ...(team ? { team } : {}),
      // ★ R117 — 공방 방: [신고] · [내 화면에서 가리기]
      ...(gb
        ? {
            onReport: () => {
              setReportTarget({ accountId: id, nickname: p.nickname });
              setReportOpen(true);
            },
            block: {
              on: isBlocked(id),
              toggle: () => {
                closePopup();
                void (isBlocked(id) ? unblockPerson(id) : blockPerson({ accountId: id, nickname: p.nickname })).catch((err: Error) => setGbNote(errorMessage(err, '지금은 할 수 없어요')));
              },
            },
          }
        : {}),
    };
  };
  useEffect(() => {
    setPersonActions((id) => actRef.current(id));
    return () => setPersonActions(null);
  }, []);
  // ★★★ R178 — 봇은 앉은 차례대로 사람 사이에(뒤에 온 사람이 봇을 밀지 않는다) · 부르기 단추 = 첫 빈 칸
  const botIndex = bot ? snapshot.players.filter((p) => p.joinOrder < bot.joinOrder).length : -1;
  const seatOf = (index: number) => {
    if (bot && index === botIndex) return <BotSeat key="bot" bot={bot} onPick={pickBot} note={inLobby ? (botPrice ? `${botPrice}${snapshot.bot?.order?.on && snapshot.bot.order.text ? ' · 특별 주문' : ''}` : snapshot.room.settings.mode === 'liar' ? '같이 속이고 찾아내요' : '같이 그리고 맞혀요') : null} />;
    if (callBot && index === taken) return <BotCallSeat key="bot-call" onCall={callBot} price={botPrice} />;
    return seatFor(snapshot.players[bot && index > botIndex ? index - 1 : index] ?? null, `empty-${index}`);
  };
  const seatFor = (p: (typeof snapshot.players)[number] | null, emptyKey: string) => {
    const pickTeam = teamEditable && p && (snapshot.me.isHost || p.accountId === snapshot.me.accountId);
    return (
      <Seat
        key={p ? p.accountId : emptyKey}
        team={teamOn ? (p?.team ?? null) : null}
        onDragStart={p && p.team && teamEditable && snapshot.me.isHost ? (e) => seatDrag.start(e, { accountId: p.accountId, nickname: p.nickname, team: p.team! }) : undefined}
        dragging={Boolean(p && seatDrag.drag?.id === p.accountId)}
        pickTitle={p && pickTeam ? `${p.nickname} — 팀 바꾸기${snapshot.me.isHost && p.accountId !== snapshot.me.accountId ? ', 강퇴, 차단' : ''}` : undefined}
        player={p}
        me={p?.accountId === snapshot.me.accountId}
        experienced={p ? experiencedIds.has(p.accountId) : false}
        showScore={showScore}
        lead={Boolean(p && showScore && !soloWithBot && topScore > 0 && p.score === topScore)}
        rate={p && inLobby ? rateText(p.accountId) : null}
        emoji={p ? seatEmoji(p.accountId) : null}
        rank={p && showScore && !soloWithBot && p.score > 0 ? rankOf(p.score) : null}
        winnerKey={p && winnerId === p.accountId ? res?.epoch ?? 0 : null}
        onPick={p && canPick(p.accountId) ? () => pickPlayer(p) : undefined}
      />
    );
  };
  const slots = Array.from({ length: snapshot.room.maxPlayers }, (_, i) => i);
  const half = Math.ceil(slots.length / 2);
  // ★★★ R166 3 (찬종 12-22 "방 정원이 8명이면 좌우 4명씩 꽉 차게 · 아래 공간이 남는데? 공간 넉넉하게 다 채워 써") — PC 좌우 열의 줄 수 = 정원의 절반(올림).
  //   옛: 늘 5줄(styles .seats repeat(5)) → 정원 8 = 4칸 + 빈 줄 하나(열 아래 약 1/5 남음) · 정원 6 = 3칸 + 2줄 남음.
  //   정원 2 · 4(한쪽 1 · 2칸)는 칸이 열 전체 · 절반이 되면 지나치게 커서 줄 수 바닥 SEAT_ROWS_MIN(3) — 남는 자리는 열 아래(위에서부터 채움).
  const seatRows = Math.max(half, SEAT_ROWS_MIN);
  // ★★★ R079 (D-335) — 팀전: 왼쪽 = 블루 전원(이어서 빈 칸) · 오른쪽 = 레드. 칸 수 = 팀별 max(5, 인원)
  const teamSide = (team: Team) => {
    const members = snapshot.players.filter((p) => p.team === team);
    const rows = Math.max(half, members.length);
    const cells = Array.from({ length: rows }, (_, i) => seatFor(members[i] ?? null, `empty-${team}-${i}`));
    const over = seatDrag.drag && seatDrag.drag.from !== team && seatDrag.drag.over === team;
    return (
      <aside
        className={['seats', team === 'blue' ? 'seats-left' : 'seats-right', 'team-side', `team-${team}`, seatDrag.drag && seatDrag.drag.from !== team ? 'drop-ok' : '', over ? 'drop-hover' : ''].filter(Boolean).join(' ')}
        aria-label={team === 'blue' ? '블루 팀' : '레드 팀'}
        data-team-side={team}
        style={rows > seatRows ? { gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` } : undefined}
      >
        {cells}
      </aside>
    );
  };

  // ★ R039 — 입력칸 자리표시(placeholder)를 지웠다 (건우). 지금 판정되는지는 입력칸 테두리 색(judging)으로 보인다

  const phase = inLobby ? 'lobby' : isResult ? 'result' : 'game';

  return (
    // ★ R075 — data-state · data-epoch 는 검사(ui-check r075 mobile-motion)가 상태마다 화면 움직임을 재는 표지(보이는 것 없음)
    <div ref={roomRef} className={`room room-${phase}${(kbOpen || (vhLow && state !== 'DRAW')) && KB_FIT_STATES.has(state) ? ' kb-fit' : ''}`} data-state={state} data-draw-phase={state === 'DRAW' ? (snapshot.draw?.phase ?? undefined) : undefined} data-epoch={snapshot.question?.epoch ?? ''}>
      {/* ── ★★ 상단 바 하나 */}
      <header className={gb ? `room-head k-${gb.kind}` : 'room-head'} data-room-kind={gb?.kind}>
        <div className="room-title">
          {gb && (
            <span className={`kind-ic k-${gb.kind}`} aria-hidden="true">
              <Icon icon={KIND_ICON[gb.kind]} />
            </span>
          )}
          <h1>{snapshot.room.title}</h1>
          <span className="state-pill">{stateLabel(state)}</span>
          {/* ★★★ R125 C1 — 방 난이도(초급 · 중급 · 고급)는 문제 카드에서 빼고 방 머리에(퀴즈 방만 · 노래 · 미니게임만은 없음) */}
          {snapshot.room.settings.mode !== 'song' && snapshot.room.settings.mode !== 'minigame' && (!gb || gb.kind === 'quiz') && (
            <span className="badge diff room-level" data-room-level={snapshot.room.settings.level}>
              {formatLevel(snapshot.room.settings.level)}
            </span>
          )}
          <span className="dim room-count">
            {taken} / {snapshot.room.maxPlayers}명 (접속 {snapshot.room.activeCount}명{bot ? ', AI 1' : ''})
          </span>
        </div>
        <div className="room-tools">
          <span className="invite">
            <button type="button" id="invite-btn" className="ghost tiny" aria-expanded={inviteOpen} onClick={() => setInviteOpen((v) => !v)}>
              <Icon icon={Link} />
              <span className="lbl">초대</span>
            </button>
            {inviteOpen && (
              /* ★★★ R135 G — 초대 창은 초대만(정원 · 잠금은 ⚙ → 방 관리 · 휴대폰 ☰ → 방 관리) */
              <InvitePopup code={snapshot.room.code} url={inviteUrl} locked={gb?.locked ?? false} onClose={() => setInviteOpen(false)} />
            )}
          </span>
          {/* ★★ R043 C — 친구 · 🔔 알림 (모바일은 ☰ 안) */}
          <FriendsButton social={social} inRoom={new Set(snapshot.players.map((p) => p.accountId))} onJoin={onJoinOther} />
          {/* ★★ R044 A-3 (건우) — 🔔 알림은 화면에서 뺐다 (친구 창과 겹친다). 되살리려면 주석을 푼다 — 07-DECISIONS D-214
          <BellButton social={social} onJoin={onJoinOther} />
          */}
          {state === 'LOBBY' && me && (
            <ProfilePanel
              accountId={snapshot.me.accountId}
              nickname={snapshot.me.nickname}
              colorIndex={snapshot.me.colorIndex}
              avatarV={me.avatarV}
              mustRename={mustRename}
              onNicknameChanged={onNicknameChanged}
            />
          )}
          {/* ★★ R049 — 🎁 포인트샵 (로비 · 게임 중 · 결과 전부 — 찬종: "게임 플레이 중이더라도"). 모바일은 ☰ 안 */}
          <ShopPanel onClosed={() => inputRef.current?.focus()} />
          {/* ★★ R041 — 모바일 참여자 창 (넓은 화면은 양옆 칸이 있어 숨긴다). 인원 수를 작게 붙인다 (판단) */}
          <button
            type="button"
            id="people-btn"
            className="ghost tiny people-btn"
            aria-label="참여자"
            aria-expanded={peopleOpen}
            onClick={() => setPeopleOpen((v) => !v)}
          >
            <Icon icon={Users} />
            <span className="people-count">{taken}</span>
          </button>
          {drawMobile && (
            <button type="button" id="draw-chat-btn" className="ghost tiny people-btn" aria-label="채팅 전체" aria-expanded={drawChatOpen} onClick={() => setDrawChatOpen((v) => !v)}>
              <Icon icon={MessageCircle} />
            </button>
          )}
          {drawMobile && drawChatOpen && (
            <Sheet id="draw-chat" className="modal draw-chat-sheet" title="채팅" onClose={() => setDrawChatOpen(false)}>
              <div
                className="chat-log draw-chat-log"
                ref={drawLogRef}
                onScroll={(e) => {
                  const el = e.currentTarget;
                  drawLogAtEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
                }}
              >
                {chat.slice(-40).map((m) =>
                  m.system ? (
                    <p key={m.id} className="chat-system">
                      {m.text}
                    </p>
                  ) : (
                    <p key={m.id} className="chat-line">
                      <span className="nick" style={{ color: `var(--p${m.colorIndex})` }}>
                        {m.nickname}
                      </span>
                      {guestIds.has(m.accountId) && <GuestBadge className="chat-guest" />}
                      {m.accountId === BOT_ID && <BotBadge className="chat-guest" />}
                      {m.emojiId ? <Emoji id={m.emojiId} size={24} className="chat-emoji" /> : <ChatText text={m.text} mine={m.accountId === snapshot.me.accountId} masked={m.masked} />}
                    </p>
                  ),
                )}
              </div>
            </Sheet>
          )}
          {/* ★ R063 — 제보(PC 위 막대 · 모바일은 ☰ 메뉴 안)
              ★★ R067 (D-300 · A91) — PC 는 ⚙ 창의 "제보" 탭으로 모았다(이 버튼 · ⓘ 는 PC 에서 숨김 — 모바일 ☰ 가 여는 창이라 남겨 둔다) */}
          {/* ★ R123 — "지난 판 문제"는 방 설정 카드에서 빼서 제보 버튼 옆(로비에서 · 내가 참가한 지난 판이 있을 때만) */}
          {state === 'LOBBY' && lastFeedbackGame && <LastGameFeedback gameId={lastFeedbackGame} />}
          <ReportButton />
          <Prefs variant="gear" onLogout={onLogout} tabs />
          {/* ★★ ⓘ 안내 — ★ R127 창은 App 의 InfoHost 하나(☰ · ⚙ 탭 · 링크가 popup id 로 연다 · 머리 줄의 InfoTip 은 걷었다) */}
          <button type="button" className="ghost tiny" onClick={leaveWithConfirm} aria-label="나가기">
            <Icon icon={LogOut} />
            <span className="lbl">나가기</span>
          </button>
          {/* ★★ R042 B — 모바일 ☰ (초대 · 프로필 · 설정 · 안내 · 나가기를 몰아넣는다). 넓은 화면에서는 숨긴다 */}
          <button
            type="button"
            id="menu-btn"
            className="ghost tiny menu-btn"
            aria-label="메뉴"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
          >
            <Icon icon={Menu} />
            {/* ★ R043 C — 새 알림 · 받은 신청이 있으면 빨간 점 */}
            {/* ★ R044 A-4 — 받은 신청 + 받은 초대 (옛: 안 읽은 알림 포함) */}
            {(social.pending > 0 || shopDot) && <span className="red-dot" aria-label={social.pending > 0 ? '새 친구 신청과 초대' : '새 포인트샵'} />}
          </button>
        </div>
      </header>

      {/* ★★★ R073 (D-319) — 첫 안내 투어(로비 · 결과 화면 · 팝업 없을 때 · 계정당 한 번) */}
      <TourHost state={state} mobile={uiModeNow === 'mobile'} />
      {/* ★★ R042 B — 모바일 ☰ 메뉴 (팝업 — 한 번에 하나). 항목을 누르면 그 창이 이 자리를 넘겨받는다 */}
      {menuOpen && (
        <MobileMenu
          canRename={state === 'LOBBY' && Boolean(me)}
          onInvite={() => setInviteOpen(true)}
          onFriends={() => openPopup('friends')}
          onNotices={() => openPopup('notices')}
          noticeCount={social.unread}
          friendWaiting={social.pending}
          onProfile={() => setRenameOpen(true)}
          onShop={() => openPopup('shop')}
          shopDot={shopDot}
          onSettings={() => openPopup('prefs')}
          onInfo={() => openPopup('info')}
          onLastGame={state === 'LOBBY' && lastFeedbackGame ? () => openPopup('feedback-last') : null}
          onLeave={() => {
            setMenuOpen(false);
            leaveWithConfirm();
          }}
          onClose={() => setMenuOpen(false)}
        />
      )}

      {/* ★★ R041 — 모바일 참여자 창      {/* ★★ R041 — 모바일 참여자 창 · 강퇴/차단 (팝업 — 한 번에 하나) */}
      {peopleOpen && (
        <PeoplePanel
          players={snapshot.players}
          myAccountId={snapshot.me.accountId}
          isHost={snapshot.me.isHost}
          showScore={showScore}
          rankOf={soloWithBot ? null : rankOf}
          rateOf={(id) => (inLobby ? rateText(id) : null)}
          experiencedIds={experiencedIds}
          onPick={pickPlayer}
          bot={bot}
          botIndex={botIndex}
          onPickBot={pickBot}
          onCallBot={callBot}
          botPrice={botPrice}
          canPick={canPick}
          onClose={() => setPeopleOpen(false)}
          maxPlayers={gb ? snapshot.room.maxPlayers : undefined}
          locked={gb?.locked ?? false}
        />
      )}
      {/* ★★★ R135 G — 방 관리 작은 창(정원 · 방 잠금) — 방장 · 공방 방일 때 */}
      {gb && snapshot.me.isHost && <ManageWindows />}
      {/* ★★★ R135 H-3 — ☰ → 방 관리 → "게임 종료"의 확인 창: 문제 화면(Question) · 일시정지(Paused)는 저마다 그린다 → 그 밖의 판(라이어 · 캐치마인드 · 미니게임 · 카운트다운)은 여기서 */}
      {snapshot.me.isHost && hostEndOpen && inGameNow && state !== 'QUESTION_ACTIVE' && state !== 'QUESTION_RESOLVED' && state !== 'PAUSED' && (
        <ConfirmModal
          kind="host-end"
          title="게임을 끝낼까요?"
          actions={[
            {
              label: '끝내기',
              tone: 'danger',
              onClick: () => {
                socket.emit('host.forceEnd', {});
                setHostEndOpen(false);
              },
            },
          ]}
          onCancel={() => setHostEndOpen(false)}
        />
      )}
      {reportOpen && reportTarget && (
        <PersonReport
          accountId={reportTarget.accountId}
          nickname={reportTarget.nickname}
          onDone={(m) => {
            setReportOpen(false);
            setGbNote(m);
          }}
          onClose={() => setReportOpen(false)}
        />
      )}
      {gbNote && (
        <ConfirmModal kind="gb-note" title={gbNote} actions={[{ label: '확인', onClick: () => setGbNote(null) }]} onCancel={() => setGbNote(null)} />
      )}
      {botPanelOpen && bot && botEditable && snapshot.bot && <BotPanel socket={socket} view={snapshot.bot} price={botPrice} liar={snapshot.room.settings.mode === 'liar'} onOut={() => setBotOutOpen(true)} onClose={() => setBotPanelOpen(false)} />}
      {botOutOpen && bot && botEditable && <BotOutConfirm socket={socket} onClose={() => setBotOutOpen(false)} />}
      {kickOpen && kickTarget && snapshot.players.some((p) => p.accountId === kickTarget.accountId) && (
        <KickFlow
          socket={socket}
          target={kickTarget}
          isHost={snapshot.me.isHost}
          onStep={(step) => setKickTarget({ ...kickTarget, step })}
          onClose={() => {
            setKickOpen(false);
            setKickTarget(null);
          }}
        />
      )}

      {/* ★★ Q-82 — 게임 중 나가기 확인 (★ R041 팝업 — 화면에 요소를 끼워 넣지 않는다). Enter 확정 · Esc 닫기 */}
      {confirmLeave && (
        <ConfirmModal
          sheet="leave"
          kind="leave"
          title="방을 나갈까요?"
          note={roomGoneOnLeave ? '마지막 사람이라 나가면 방이 사라져요.' : `방 코드 ${snapshot.room.code} 로 다시 들어올 수 있어요.`}
          actions={[
            {
              label: '나가기',
              tone: 'danger', // ★★★ R146 B
              onClick: () => {
                setConfirmLeave(false);
                onLeave(roomGoneOnLeave);
              },
            },
          ]}
          onCancel={() => {
            setConfirmLeave(false);
            inputRef.current?.focus();
          }}
        />
      )}

      {/* ★ R041 — 옛 모바일 "내보내기" 줄(R038)은 👥 참여자 창의 강퇴로 합쳤다 */}

      <div className="stage" style={{ '--seat-rows': seatRows } as React.CSSProperties} data-seat-rows={seatRows}>
        {teamOn ? (
          teamSide('blue')
        ) : (
          <aside className="seats seats-left" aria-label="참여자">
            {slots.slice(0, half).map(seatOf)}
          </aside>
        )}

        <div className="center">
          <div className="center-main">
            {/* ── ★★★ R079 — 팀전 판 중 맨 위 한 줄 막대 (퀴즈 · 미니게임 · 일시정지 — 결과는 결과 카드가 말한다) */}
            {teamOn && snapshot.game && !inLobby && !isResult && <TeamBar players={snapshot.players} />}
            {/* ── 로비 (LOBBY / COUNTDOWN) — 카드 하나: 설정 + 게임 시작 */}
            {inLobby && (
              <section className="card lobby-card">
                <GameSettings
                  socket={socket}
                  settings={snapshot.room.settings}
                  settingsLocked={snapshot.room.settingsLocked}
                  availableQuestionCount={snapshot.room.availableQuestionCount}
                  isHost={snapshot.me.isHost}
                  playerCount={snapshot.players.length}
                  gongbangKind={gb?.kind ?? null}
                />
                {/* ★ R066 (D-274 · 찬종 #38) — 손님은 안내 한 줄만
                    ★★★ R135 D-1 · D-5 (찬종 12-01 사진 11 "'게임시작' 버튼도 상하 마진이 안맞고 위치도 어정쩡해") — [게임 시작]은 카드 맨 아래(휴대폰 폭 가득 · PC 오른쪽 끝) ·
                    시작 못 하는 까닭 한 줄은 단추 바로 위(자리는 늘 잡아 둔다 — 떠도 단추가 밀리지 않는다) */}
                <div className={snapshot.me.isHost || snapshot.countdown ? 'start-area' : 'start-area guest'}>
                  {snapshot.me.isHost && !snapshot.countdown && (
                    <Notice reserve name="start-block" className="start-block">
                      {startBlock ?? (topicPickEmpty(snapshot.room.settings) ? '제시어 주제를 하나 이상 골라 주세요' : null)}
                    </Notice>
                  )}
                  {snapshot.countdown ? (
                    <Countdown
                      socket={socket}
                      endsAt={snapshot.countdown.endsAt}
                      serverNow={serverNow}
                      isHost={snapshot.me.isHost}
                    />
                  ) : snapshot.me.isHost ? (
                    <>
                      {/* ★ R090 — 라이어 · 캐치마인드 제시어 주제 0 이면 막음 · ★ R123 인원(캐치 2 · 라이어 3 · 팀전 짝수)도 미리 알고 끈다(서버도 막는다) */}
                      <button type="button" className="primary big-btn" data-start-btn disabled={topicPickEmpty(snapshot.room.settings) || startBlock !== null} onClick={() => socket.emit('game.start', {})}>
                        게임 시작
                      </button>
                    </>
                  ) : (
                    <p className="note dim start-wait">방장이 게임을 시작할 때까지 기다려 주세요.</p>
                  )}
                </div>
              </section>
            )}

            {/* ── ★★★ R050 — 미니게임 (퀴즈 판 중간 · 로비 연습) */}
            {snapshot.minigame && (
              <MinigameStage
                socket={socket}
                view={snapshot.minigame}
                players={snapshot.players}
                myAccountId={snapshot.me.accountId}
                isHost={snapshot.me.isHost}
                serverNow={serverNow}
              />
            )}

            {/* ── ★★★ R083 — 캐치마인드 판 */}
            {state === 'DRAW' && snapshot.draw && !snapshot.result && (
              <DrawStage key={snapshot.draw.folds ?? 0 /* ★ R179 — 도담이 접은 차례는 문제 번호가 그대로라 판을 새로 */} socket={socket} view={snapshot.draw} players={bot ? [...snapshot.players, botAsPlayer(bot)] : snapshot.players} myAccountId={snapshot.me.accountId} serverNow={serverNow} bubbles={drawBubbles} onBubbles={() => setDrawChatOpen(true)} />
            )}

            {/* ── ★★★ R082 — 라이어 게임 판 */}
            {state === 'LIAR' && snapshot.liar && !snapshot.result && (
              <LiarStage key={snapshot.liar.attempt ?? 0 /* ★ R183 — 무효로 다시 하는 문제는 번호가 그대로라 판을 새로 */} socket={socket} view={snapshot.liar} players={bot ? [...snapshot.players, botAsPlayer(bot)] : snapshot.players} myAccountId={snapshot.me.accountId} serverNow={serverNow} mobile={liarMobile} isHost={snapshot.me.isHost} />
            )}

            {/* ── ★★ 문제 화면 (카드 하나) */}
            {snapshot.question && !snapshot.result && !snapshot.paused && !snapshot.minigame && (
              <Question
                socket={socket}
                question={snapshot.question}
                resolution={snapshot.resolution}
                skip={snapshot.skip}
                serverNow={serverNow}
                isHost={snapshot.me.isHost}
                state={state}
                players={snapshot.players}
                myAccountId={snapshot.me.accountId}
                activeCount={snapshot.room.activeCount}
                level={snapshot.room.settings.level}
                topics={snapshot.room.settings.topics}
                ceremony={ceremony}
                gameId={snapshot.game?.gameId ?? null}
              />
            )}

            {/* ── ★★ 일시정지 */}
            {snapshot.paused && <Paused socket={socket} paused={snapshot.paused} serverNow={serverNow} players={snapshot.players} myAccountId={snapshot.me.accountId} cardH={pausedCardH} />}

            {/* ── ★★ 결과 (순위 카드 하나) */}
            {snapshot.result && (
              /* ★★ R064 (D-264) — 결과를 그리다 예외가 나도 방 화면이 통째로 비지 않게 · 방장은 로비로 갈 수 있게 */
              <ErrorBoundary
                name="result"
                fallback={() => (
                  <section className="card result-card" data-result-fallback>
                    <Notice tone="bad">결과를 그리지 못했어요.</Notice>
                    <div className="next-row">
                      {snapshot.me.isHost ? (
                        <button type="button" className="primary big-btn" onClick={() => socket.emit('game.toLobby', {})}>
                          로비로
                        </button>
                      ) : (
                        <p className="note">방장이 다음 게임을 준비 중입니다.</p>
                      )}
                    </div>
                  </section>
                )}
              >
                <GameResult
                  socket={socket}
                  players={bot && snapshot.result.solo ? [...snapshot.players, botAsPlayer(bot)] : snapshot.players}
                  result={snapshot.result}
                  isHost={snapshot.me.isHost}
                  myAccountId={snapshot.me.accountId}
                />
              </ErrorBoundary>
            )}

            {/* ★ 게임이 시작됐는데 문제가 아직 없는 짧은 순간 — 빈 화면을 보여주지 않는다 */}
            {snapshot.game && !snapshot.question && !snapshot.result && !snapshot.paused && !snapshot.minigame && state !== 'LIAR' && state !== 'DRAW' && (
              <section className="card">
                <p className="big dim">문제를 준비하고 있습니다…</p>
              </section>
            )}
          </div>

          {/* ── 채팅 로그 + 입력 (= 답안 입력. guide 12절). ★ 스크롤바는 보이지 않고 휠로 올려 본다 (R035) */}
          <section className="card chat-card">
            <div className="chat-wrap">
              <div
                className="chat-log"
                ref={logRef}
                onScroll={(e) => {
                  // ★ 여기서는 "맨 아래에 다시 닿았다" 만 본다 (멈추는 것은 사용자 동작으로만 — 위 주석)
                  const el = e.currentTarget;
                  if (el.scrollHeight - el.scrollTop - el.clientHeight < 24) {
                    userScrolledUp.current = false;
                    setNewBelow(false);
                  }
                }}
              >
                {chat.map((m) => (
                  m.system ? (
                    <p key={m.id} className="chat-system">
                      {m.text}
                    </p>
                  ) : (
                    <p key={m.id} className="chat-line">
                      <Avatar
                        xs
                        nickname={m.nickname}
                        colorIndex={m.colorIndex}
                        accountId={m.accountId}
                        avatarV={avatarOf(m.accountId)}
                        zoom={m.accountId !== BOT_ID}
                      />
                      <span className="nick" style={{ color: `var(--p${m.colorIndex})` }}>
                        {m.nickname}
                      </span>
                      {guestIds.has(m.accountId) && <GuestBadge className="chat-guest" />}
                      {m.accountId === BOT_ID && <BotBadge className="chat-guest" />}
                      {m.emojiId ? (
                        // ★ R049 — 특별 이모티콘: 기본(float)은 로그에 32px 한 줄(큰 반응은 입력창 위에 떠 있다) · 대안(inline)은 로그 안에 96px
                        // ★ R057 — 채팅으로 보낸 이모티콘만 1~3개면 나란히
                        (m.emojiIds ?? [m.emojiId]).map((id, i) => {
                          const sp = isSpecialEmoji(id);
                          return (
                            <Emoji
                              key={i}
                              id={id}
                              size={sp ? (specialDisplay === 'inline' ? 96 : 32) : 24}
                              className={sp ? (specialDisplay === 'inline' ? 'chat-emoji chat-special-big' : 'chat-emoji chat-special') : 'chat-emoji'}
                            />
                          );
                        })
                      ) : (
                        <ChatText text={m.text} mine={m.accountId === snapshot.me.accountId} masked={m.masked} />
                      )}
                    </p>
                  )
                  ),
                )}
              </div>
              {newBelow && (
                <button type="button" className="chat-down" aria-label="최신 메시지로" onClick={scrollChatToBottom}>
                  <Icon icon={ArrowDown} />
                </button>
              )}
            </div>
            <div className="chat-foot">
            {/* ★★★ R049 D — 떠 있는 큰 반응 (입력창 바로 위에 겹쳐 뜨는 층 · 문서 흐름 밖 · 누를 수 없다) */}
            {floatOn && floats.length > 0 && (
              <div className="special-layer" aria-live="polite" aria-label="특별 이모티콘">
                {floats.map((f) => (
                  <span key={f.key} className="special-float" style={{ '--who': `var(--p${f.colorIndex})` } as React.CSSProperties}>
                    <Emoji id={f.id} size={RULES.SPECIAL_FLOAT_PX} className="special-float-pic" />
                    <span className="special-float-nick" style={{ color: `var(--p${f.colorIndex})` }}>
                      {f.nickname}
                    </span>
                  </span>
                ))}
              </div>
            )}
            {/* ★★ 도배 억제 안내 (Q-18) — 입력창 바로 위 문서 흐름 (iOS 키보드) */}
            {throttled && (
              <Notice className="throttle-note" name="throttle">
                {throttledKind === 'special' ? '특별 이모티콘 도배 방지' : throttledKind === 'emoji' ? '이모티콘 도배 방지' : '도배 방지'}, <strong className="mono">{lockLeft}초</strong> 후 다시 보낼 수 있어요
              </Notice>
            )}
            {/* ★ R057 — 특별 이모티콘 토큰(:sp:번호:)이 든 글은 보낼 모습을 입력창 바로 위에 작게 보인다(입력창은 글자만 그린다) */}
            {draft.includes(':sp:') && (
              <div className="chat-preview" aria-label="보낼 모습" data-chat-drop>
                <ChatText text={draft} mine={false} masked={false} />
              </div>
            )}
            {drawKbLine && (
              <div className="draw-kbline" data-draw-kbline={drawBubbles.length} onClick={() => setDrawChatOpen(true)}>
                {drawBubbles.slice(-1).map((b) => (
                  <DrawBubble key={b.id} b={b} />
                ))}
              </div>
            )}
            <div className={liarMode ? `field-row chat-input-row liar-mode liar-mode-${liarMode}` : 'field-row chat-input-row'} data-chat-drop data-liar-chat-mode={liarMode ?? undefined}>
              <EmojiPicker slots={emojiSlots} onSend={sendEmoji} onInsert={insertEmoji} flash={emojiFlash} />
              {/* ★★★ R139 2-B — 라이어 설명 · 변론 · 답 모드: 분홍 테두리 + 딱지 + 보내기 단추 글(보통 채팅과 확실히 구분 · 찬종 12-05 "1번") */}
              {liarMode && (
                <span className="liar-mode-tag" data-liar-mode-tag={liarMode}>
                  {LIAR_CHAT_LABEL[liarMode].badge}
                </span>
              )}
              <input
                ref={inputRef}
                data-chat-input
                value={draft}
                maxLength={liarMode === 'say' || liarMode === 'defense' ? LIAR.SAY_MAX_CHARS : RULES.CHAT_MAX_LENGTH /* ★★★ R142 F3 — 설명 · 변론은 사람 창에 스크롤이 안 생기는 글자 수까지(넘치면 더 안 쳐짐 · 서버도 자름) */}
                className={[judging ? 'judging' : '', lockedNow ? 'locked' : '', shaking ? 'input-shake' : ''].filter(Boolean).join(' ') || undefined}
                placeholder={liarMode ? liarHolder : undefined}
                onChange={(e) => {
                  setDraft(e.target.value);
                  caretRef.current = e.target.selectionStart;
                }}
                onSelect={(e) => {
                  caretRef.current = e.currentTarget.selectionStart;
                }}
                onKeyDown={(e) => {
                  // ★ 한글 IME 조합 중 Enter는 전송으로 처리하지 않는다 (미완성 문자열이 나간다)
                  if (e.key !== 'Enter') return;
                  if (e.nativeEvent.isComposing) return;
                  e.preventDefault();
                  send();
                }}
              />
              {/* ★ R040 C-3 — 누를 때 포커스가 버튼으로 가지 않게 → 휴대폰 키보드가 내려갔다 올라오지 않는다 (연달아 치기) */}
              <button type="button" className={liarMode ? 'primary send-btn liar-send' : 'primary send-btn'} data-liar-send={liarMode ?? undefined} onMouseDown={(e) => e.preventDefault()} onClick={send}>
                {liarMode ? <><Icon icon={Check} /> {LIAR_CHAT_LABEL[liarMode].send}</> : <><Icon icon={Send} /> 전송</>}
              </button>
              {/* ★ R043 A-9 — 단축키 목록 버튼·창 삭제 (단축키는 넘기기 · 이모티콘만 — ⓘ 안내에 적었다) */}
            </div>
            </div>
          </section>
        </div>

        {teamOn ? (
          teamSide('red')
        ) : (
          <aside className="seats seats-right" aria-label="참여자">
            {slots.slice(half).map(seatOf)}
          </aside>
        )}
      </div>
      {/* ★ R079 — 끄는 중 따라다니는 이름표 */}
      {seatDrag.drag && (
        <div className={`seat-ghost team-${seatDrag.drag.over && seatDrag.drag.over !== seatDrag.drag.from ? seatDrag.drag.over : seatDrag.drag.from}`} style={{ left: seatDrag.drag.x + 10, top: seatDrag.drag.y + 10 }} aria-hidden="true" data-seat-ghost>
          {seatDrag.drag.nick}
        </div>
      )}
    </div>
  );
}

/** ★ R033 — 상태 코드를 사람 말로 (영문 상태값을 화면에 그대로 내보이지 않는다) */
function stateLabel(state: string): string {
  switch (state) {
    case 'LOBBY':
      return '대기 중';
    case 'COUNTDOWN':
      return '곧 시작';
    case 'QUESTION_ACTIVE':
      return '문제 풀이 중';
    case 'QUESTION_RESOLVED':
      return '정답 공개';
    case 'PAUSED':
      return '일시정지';
    case 'GAME_RESULT':
      return '결과';
    case 'MINIGAME':
      return '미니게임';
    case 'LIAR':
      return '라이어 게임';
    case 'DRAW':
      return '캐치마인드';
    default:
      return state;
  }
}
