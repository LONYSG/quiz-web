// =============================================================================
// Socket.IO 핸들러
//
// Phase 1 범위: 방 생성 / 입장 / 퇴장 / 채팅 / 방장 강제 퇴장 / 시각 동기화
// Phase 2 범위: 게임 설정 / 경험률 / 게임 시작 / 카운트다운
// ★ Phase 3 범위 (R014): 정답 판정 / 스킵 투표 / 강제 스킵 / 강제 종료 / 다시 하기
//
// ★★★ chat.send 핸들러는 **동기여야 한다.** 그 안에 await 를 넣지 말 것.
//   ★ 근거는 game/answer.ts 헤더에 있다. 요약하면 —
//     await 한 줄이 두 명을 동시에 정답자로 만들 수 있고, 에러도 나지 않고,
//     동시 입력이 정확히 겹치는 순간에만 발생하며 재현이 매우 어렵다.
//
// ★ 모든 인바운드 이벤트는 socket/guard.ts 의 on / onRoom 을 통해 등록한다.
//   그러면 seq 부여와 세션·방·권한·상태·스키마 검사를 빼먹을 수 없다.
// =============================================================================

import { bindAdminBridge, sendNoticeTo, sendUpdateTo } from '../adminBridge.js';
import { randomUUID } from 'node:crypto';
import type { Server, Socket } from 'socket.io';
import {
  autoAssignTeams,
  capEmojiTokens,
  countEmojiTokens,
  EMOJI_ONLY_BIG_MAX,
  EMOJI_PLACEHOLDER_RE,
  emojiOnlyTokens,
  INLINE_EMOJI_MAX,
  isTeam,
  maskAnswers,
  matchSong,
  NICKNAME_LIMIT_HINT,
  nicknameFits,
  protectEmojiTokens,
  RULES,
  roomKindOf,
  stripEmojiTokens,
  validateRoomSettings,
  type Team,
  isDrawHintKind,
  type DrawHintKind,
  type BotOrder,
  type BotRefuse,
  TEAM_SOLO_END, teamActive, GUEST_REROLL_TEXT, DRAW_REROLL_USED_TEXT } from '@quiz/shared';
import { closeRoom, findRoom, insertRoom, openRoomsHostedBy, updateRoomHost } from '../db/rooms.js';
import { insertMidgamePlayer, recordExperiences } from '../db/gameQuestions.js';
import { loadExperienced } from '../db/questionPool.js';
import { cancelCountdown, nicknameBlockMessage, notEnoughMessage, requestStart } from '../game/start.js';
import { checkChatRate, checkEmojiRate, checkSpecialEmojiRate, floodOk, judgeAnswer } from '../game/answer.js';
import {
  abortQuestionSync,
  broadcastExperiencedUpdated,
  broadcastPlayers,
  broadcastSkipVotes,
  evaluateSkip,
  finishGame,
  noteLateAnswer,
  recordAnswerEvent,
  trackPlay,
  recordNearMiss,
  resolveQuestionSync,
} from '../game/question.js';
import { broadcastPauseStatus, pauseIfNoActive, resumeGame } from '../game/pause.js';
import { loadAllItemExperiences } from '../db/minigameItems.js';
import { stopMinigame, submitMinigame, testSetBlackjack, testStepMinigame } from '../minigame/engine.js';
import { config } from '../config.js';
import { refreshLobbyInfo } from '../lobby/info.js';
import { destroyRoom } from '../rooms/lifecycle.js';
import { readSessionToken, resolveSession } from '../auth/session.js';
import {
  bindAccountSockets,
  bindIo,
  disconnectSocket,
  emitRoom,
  emitRoomPerPlayer,
  emitToSocket,
  leaveIoRoom,
  ioRoomName,
} from '../rooms/emit.js';
import {
  activeCount,
  addPlayer,
  createRoomObject,
  deviceOf,
  generateRoomId,
  findRoomByCodeOrId,
  getRoom,
  getRoomOfAccount,
  markDisconnected,
  nextHostCandidate,
  pushChat,
  registerRoom,
  removePlayer,
  unregisterRoom,
  onAwayExpired,
  setDevice,
} from '../rooms/registry.js';
import { transferHost } from '../rooms/host.js';
import { botInGame } from '../rooms/botInGame.js';
import { addBot, botModeChanged, botOpenAny, botRefuseText, broadcastBot, removeBot, setBotOrder, settleBot } from '../rooms/bot.js';
import { botSettings, refreshBotSettingsIfStale, reloadBotSettings } from '../bot/settings.js';
import { postChat } from '../rooms/post.js';
import { setFakeMode, fakeSeen, type FakeMode } from '../bot/fake.js';
import { chatContext, noteChat } from '../chatlog/log.js';
import { readIsFriend } from '../db/accounts.js';
import { registerSoloHandlers } from '../solo/index.js';
import { registerDrawSoloHandlers } from '../drawsolo/index.js';
import { attachDrawSolo, drawSoloDisconnected, drawSoloRunning } from '../drawsolo/engine.js';
import { attachSoloOrPaused, soloDisconnected, soloRunning } from '../solo/engine.js';
import { setBelt } from '../solo/belts.js';
import { readBeltSteps } from '../solo/db.js';
import { applyCreateExtras, bannedTextMessage, checkRoomPassword, lockMessage, needsPassword, onModeChanged, parseCreateExtras, registerGongbangHandlers, startDirectory, type CreateExtras } from '../gongbang/index.js';
import { roomCreateLimited } from '../security/socket.js';
import { clientIp } from '../security/http.js';
import { initFriends, onAccountOffline, onAccountOnline, registerFriendHandlers } from '../social/friends.js';

/** ★ R043 — 방을 만드는 중인 계정 (연타 무시) */
const creatingRooms = new Set<string>();
import { buildSnapshot, toPlayerView } from '../rooms/snapshot.js';
import { emojiAllowedOn, emojiIdOfChar, isEmojiId, isSpecialEmoji, ownedEmojiIds, ownedEmojiIdsCached } from '../http/emojiRoutes.js';
import { broadcastSystem } from '../rooms/systemChat.js';
import type { Room } from '../rooms/types.js';
import { currentSeq, nextSeq } from '../seq.js';
import { liarWitness, liarAppeal, liarAppealVote, liarChatGate, liarDiscussEnd, liarFinal, liarHostVote, liarTestFirstSpeaker, liarTestNextLiar, liarTestRounds, liarTestStep, liarVote, type LiarTestRound } from '../liar/engine.js';
import { joinSongRun, noteSongFail, recordSongWitness } from '../song/mode.js';
import { friendGate, hiddenFor, publicClosed, siteOf } from '../site.js';
import { drawChatGate, drawClear, drawFill, drawGiveUp, drawHint, drawJoin, drawKingVote, drawTestLongWord, drawTestNextDrawer, drawTestStep, drawTestWord, drawRedo, drawReroll, drawStroke, drawUndo, drawWitness, rerollCostNow, rerollTicket, rerollUsedUp } from '../draw/engine.js';
import { setSpendAmount, spendPoints } from '../db/points.js';
import {
  on,
  onRoom,
  parseObject,
  parseString,
  sendError, sayError,
  type SocketData,
} from './guard.js';
import { logErr } from '../log.js';
import { startSessionCheck } from '../security/sessionCheck.js';
import { startGuestSweep } from '../auth/guest.js';
import { bindAccountActive, cancelForget, scheduleForget } from '../accountCache.js';

const BOOTED_AT = Date.now();

/**
 * ★★★ 브로드캐스트용 마스킹 (Phase 6 / Q-35 / Q-42 / Q-43).
 *
 * ★★ **출력 변환이다. 입력 처리가 아니다.**
 *   ★ 정답 판정(game/answer.ts)은 이 함수를 부르지 않고, 이 함수는 판정 결과를 바꾸지 않는다.
 *     ★ 두 경로가 만나는 유일한 지점은 "같은 원문을 읽는다" 는 것뿐이다.
 *   ★ 그래서 이 함수가 틀려도 잃는 것은 **가려짐 여부**뿐이고, 승패는 영향을 받지 않는다.
 *
 * @returns 가릴 것이 있으면 치환된 문자열, 없으면 null
 */
function maskForBroadcast(room: Room, senderAccountId: string, rawNfc: string): string | null {
  // ★ (1) 정답이 아직 공개되지 않은 문제 진행 중일 때만
  if (room.state !== 'QUESTION_ACTIVE') return null;
  const q = room.currentQuestion;
  if (!q || q.resolved) return null;
  // ★ (2) 발신자가 이 문제의 경험자일 때만. ★★ 미경험자의 메시지는 절대 건드리지 않는다
  if (!q.experiencedAccountIds.has(senderAccountId)) return null;
  // ★ (3) 실제로 정답이 들어 있을 때만
  //   ★★ R057 — 이모티콘 토큰은 건너뛰고 찾는다(마스킹은 글자 부분만 — "이😂순신" 도 가린다) · 가리지 않은 토큰은 되돌린다
  const p = protectEmojiTokens(rawNfc);
  //   ★ R057 — 변환 표준형(괄호를 뗀 정답 등)도 같이 찾는다 · ★★★ R169 — 너그러운 표기(R168 "제4아웃" 등)도: 맞는 답으로 치는 글이면 가려야 베낄 수 없다
  const result = maskAnswers(p.text, [...q.answersNorm, ...(q.answersFlex ?? []), ...(q.answersLoose ?? [])], EMOJI_PLACEHOLDER_RE);
  return result.masked ? p.restore(result.text) : null;
}

/**
 * 계정별 현재 소켓. Q-06(계정당 활성 연결 1개)을 강제한다.
 * ★ 세션 레코드는 여러 개 허용하고 소켓 연결만 1개로 제한한다 (R003 4-1).
 */
const socketByAccount = new Map<string, string>();
/** ★ R118 — 솔로 중 방 입장 거절 글 */
const SOLO_BUSY = '혼자 하기를 하는 중이에요 — 끝낸 뒤 들어와 주세요.';

export function registerSocketHandlers(io: Server): void {
  // ★ R043 — 친구 실시간 상태 (접속 소켓을 알려 준다)
  initFriends((accountId) => socketByAccount.get(accountId));
  // ★ R045 D — HTTP 로 닉네임 · 사진이 바뀌면 그 사람 소켓 세션도 고친다
  bindAccountSockets((accountId) => socketByAccount.get(accountId));
  // ★ R046 — 끊긴 채 60초가 지나면 tick 이 이 경로로 뺀다 (나간 것과 같다 · 점수는 같은 게임 동안 기억)
  onAwayExpired((room, accountId) => ejectPlayer(room, accountId, 'timeout'));
  bindIo(io);
  // ★★★ R147 2부 — 관리 페이지 다리(방 닫기 · 접속 끊기는 지금 길 그대로 — 나가기 · 정답 공개 전 중단)
  bindAdminBridge(io, {
    eject: (roomId, accountId) => {
      const r = getRoom(roomId);
      if (r) ejectPlayer(r, accountId, 'left');
    },
    abortQuestion: (roomId) => {
      const r = getRoom(roomId);
      if (r && r.state === 'QUESTION_ACTIVE') abortQuestionSync(r);
    },
  });
  // ★★★ R116 — 공방 목록 1초 방송(스위치를 켰을 때만 돈다)
  startDirectory();
  // ★★ R136 B-1 — 세션이 사라진 소켓 끊기(관리자 초기화 · 만료) — 붙은 로그인 소켓이 있을 때만 몇 초마다 한 질의
  startSessionCheck(io);
  // ★★★ R162 — 30일 안 온 손님 지우기(하루 한 번 · 지금 소켓 · 방 · 혼자 하기 중인 계정은 건너뜀)
  startGuestSweep((id) => socketByAccount.has(id) || Boolean(getRoomOfAccount(id)) || soloRunning(id) || drawSoloRunning(id));
  // ★★ R136 B-8 — 계정별 메모리 캐시는 끊긴 뒤(30분 · 방에도 없을 때) 지운다 — "지금 쓰는 계정" = 소켓이 붙었거나 방에 있음
  bindAccountActive((id) => socketByAccount.has(id) || Boolean(getRoomOfAccount(id)));

  // ── 핸드셰이크에서 세션을 확인한다.
  //   ★ 소켓 이벤트로 로그인하지 않는다. 이미 구워진 쿠키를 읽기만 한다.
  io.use(async (socket, next) => {
    try {
      // ★★ R111 (D-371) — 닫힌 공개 자리는 소켓 연결을 받지 않는다(세션도 읽지 않는다)
      if (publicClosed(siteOf(socket.request))) {
        next(new Error('closed'));
        return;
      }
      const token = readSessionToken(socket.handshake.headers.cookie);
      const session = await resolveSession(token);
      // ★★★ R109 (D-369) — 자리(Host) · 베타 자리에서 지인이 아닌 계정은 로그인 안 된 연결로(방 이벤트는 guard 가 막는다 · 10초 뒤 끊김)
      const site = siteOf(socket.request);
      (socket.data as SocketData).site = site;
      if (session && !(friendGate(site) && !session.isFriend)) {
        (socket.data as SocketData).session = {
          accountId: session.accountId,
          nickname: session.nickname,
          sessionId: session.sessionId,
          avatarV: session.avatarV,
          mustChangePassword: session.mustChangePassword,
          // ★★★ R162 — 손님(막을 것은 guard memberOnly) · 손님 색 · IP(손님 방 차단 — 기록에 안 남김)
          isGuest: session.isGuest,
          guestColor: session.guestColor,
          ip: clientIp(socket.request).ip,
          isFriend: session.isFriend,
        };
        // ★★★ R118 (docs/24 5-4) — 띠 칸을 세션과 같은 길로(닉네임 · 사진처럼 로그인 때 한 번 · 솔로가 끝나 오르면 엔진이 고친다)
        if (config.belt) {
          const b = (await readBeltSteps([session.accountId])).get(session.accountId);
          setBelt(session.accountId, b?.step ?? null, b?.bareStep ?? null);
        }
      }
      next();
    } catch (err) {
      next(err as Error);
    }
  });

  io.on('connection', (socket) => {
    const data = socket.data as SocketData;
    // ★★★ R147 2부 — 켜진 점검 공지가 있으면 들어올 때 한 번(토스트)
    sendNoticeTo(socket);
    // ★★★ R175 — 새벽 업데이트가 예약돼 있으면 그 시각(없으면 null)
    sendUpdateTo(socket);

    socket.emit('server.hello', {
      serverTime: Date.now(),
      bootedAt: BOOTED_AT,
      phase: 'phase3',
    });

    if (!data.session) {
      // 로그인하지 않은 연결도 허용한다. 시각 동기화와 hello 만 받는다.
      // 방 관련 이벤트는 guard 가 UNAUTHENTICATED 로 막는다.
      registerCommonHandlers(socket);
      registerRoomHandlers(socket);
      return;
    }

    const accountId = data.session.accountId;

    // ── Q-06: 같은 계정의 기존 연결을 끊고 승계한다
    const previousSocketId = socketByAccount.get(accountId);
    if (previousSocketId && previousSocketId !== socket.id) {
      emitToSocket(previousSocketId, 'session.terminated', { reason: 'another_connection' });
      disconnectSocket(previousSocketId);
    }
    socketByAccount.set(accountId, socket.id);
    cancelForget(accountId);
    // ★ R043 — 친구 상태 (접속 = 친구 목록을 읽어 둔다)
    onAccountOnline(accountId);

    socket.emit('session.established', {
      accountId,
      nickname: data.session.nickname,
      serverTime: Date.now(),
    });

    registerCommonHandlers(socket);
    registerRoomHandlers(socket);
    registerFriendHandlers(socket);
    // ★★★ R118 — 혼자 하기(스위치 SOLO 가 꺼져 있으면 이벤트마다 거절)
    registerSoloHandlers(socket);
    registerDrawSoloHandlers(socket);

    // ── 재접속: 이미 방에 소속되어 있으면 자동으로 다시 붙인다
    const existingRoom = getRoomOfAccount(accountId);
    if (existingRoom) {
      attachToRoom(socket, existingRoom.id, 'reconnect');
    } else {
      // ★★ R066 (D-293 · 찬종 #41 "폰 화면이 꺼져서 게임에서 나가졌어 … 뭘 눌러도 방에 참가하지 않은 상태라는 메세지만") —
      //   방에 없다는 것을 알린다(끊긴 사이 방에서 빠졌으면 클라이언트가 방 화면을 비우고 시작 화면으로)
      socket.emit('room.notInRoom', {});
      // ★★★ R118 (docs/24 4-7) — 도는 솔로 판이 있으면 이 소켓(새 탭 · 다시 붙음)이 이어받는다(시계는 그대로 · solo.state)
      // ★★★ R128 D — 메모리에 없으면 DB 의 멈춘 판까지(서버를 다시 켠 뒤 · 다른 기기 — 화면이 이어 할지 묻는다)
      if (config.solo) void attachSoloOrPaused(socket, accountId).catch(() => undefined);
      // ★★★ R181 — 솔로 그림왕도(판정 중에 끊겼으면 그 결과까지)
      if (config.solo) void attachDrawSolo(socket, accountId).catch(() => undefined);
    }

    socket.on('disconnect', () => {
      // ★ 승계된 소켓의 disconnect 가 새 소켓의 매핑을 지우지 않게 한다
      if (socketByAccount.get(accountId) === socket.id) {
        socketByAccount.delete(accountId);
        onAccountOffline(accountId);
        scheduleForget(accountId);
      }
      // ★★★ R118 — 솔로 판의 소켓이면 30초 시계(문제 시계는 그대로 간다)
      soloDisconnected(accountId, socket.id);
      drawSoloDisconnected(accountId, socket.id);
      const room = getRoomOfAccount(accountId);
      if (!room) return;
      // 현재 소켓이 그 플레이어의 소켓일 때만 끊김으로 처리한다
      const player = room.players.get(accountId);
      if (!player || player.socketId !== socket.id) return;

      markDisconnected(room, accountId);
      // ★ 스킵 분모와 활성 인원은 끊김 즉시 반영한다 (Q-29).
      //   반면 점수판의 "접속 종료" 표시는 5초 유예 뒤에 나타난다 (Q-15 보완).
      //   그래서 여기서는 activeCount 만 즉시 알리고, 표시 갱신은 tick 이 담당한다.
      emitRoom(room, 'room.connectionChanged', {
        accountId,
        connected: false,
        activeCount: activeCount(room),
      });
      // ★★ 인원이 줄면 스킵 임계값이 내려간다. **이 블록 안에서 동기적으로** 재평가한다
      //   (04-PROTOCOL 4장). ★ 다음 tick 으로 미루면 그 사이 도착한 정답과 순서가
      //   불명확해진다. 이미 도달했으면 그 자리에서 스킵된다.
      evaluateSkip(room);
      broadcastSkipVotes(room);

      // ★★ Phase 5 — 활성 0명이 되면 **즉시** 일시정지한다 (T21 / Q-30 확정).
      //   ★ tick 을 기다리지 않는다. tick 은 100ms 뒤이고, 그 사이에 타이머가 흐른다.
      //   ★★ 이것이 "즉시. 유예 없음" 의 구현이다.
      //   ★ 이 경로는 **끊김**이다. 나가기 버튼은 leaveRoom 이 따로 처리한다 (Q-82).
      if (!pauseIfNoActive(room, Date.now())) {
        // ★ 아직 사람이 남아 있다. PAUSED 중이었다면 복귀 현황만 갱신한다
        broadcastPauseStatus(room);
      }
    });
  });
}

// -----------------------------------------------------------------------------
function registerCommonHandlers(socket: Socket): void {
  // 시각 동기화. 로그인 없이도 동작한다 (R003 2-4)
  socket.on('time.ping', (payload: { t0?: number } | undefined) => {
    socket.emit('time.pong', { t0: payload?.t0 ?? 0, tServer: Date.now() });
  });

  // ★ heartbeat 는 DB를 건드리지 않는다 (docs/02-ARCHITECTURE.md 3장).
  //   현재 목적은 애플리케이션 레벨 생존 확인이며, 클라우드 전환 시 슬립 방지에 다시 쓰인다.
  socket.on('heartbeat', () => {
    /* 수신만 한다 */
  });
}

// -----------------------------------------------------------------------------
function registerRoomHandlers(socket: Socket): void {
  // ── ★★ R050 (D-232) — 기기 종류 알림 ('pc' = 넓은 화면 + 키보드 환경 · 'mobile'). 방이 없어도 받는다.
  //   방에 있으면 참여자 표시(🖥/📱)를 바로 고친다. 판정 · 점수에는 쓰지 않는다
  on<{ kind: 'pc' | 'mobile' }>(
    socket,
    'client.device',
    {
      parse: (raw) => {
        const obj = parseObject(raw);
        if (!obj || (obj.kind !== 'pc' && obj.kind !== 'mobile')) return null;
        return { kind: obj.kind };
      },
    },
    ({ session, payload }) => {
      if (!setDevice(session.accountId, payload.kind)) return;
      const room = getRoomOfAccount(session.accountId);
      if (room?.players.has(session.accountId)) broadcastPlayers(room);
    },
  );

  // ── ★★★ R116 — 공방(목록 구독 · 빠른 입장 · 정원 · 잠금). 스위치가 꺼져 있으면 이벤트마다 거절한다
  registerGongbangHandlers(socket, {
    joinRoom: (s, id) => {
      // room.join 과 같은 검사 — 게임 중인 방에는 한도를 넘는 옛 닉네임으로 들어가지 않는다(차단 · 자리는 목록이 이미 걸렀다)
      const r = getRoom(id);
      const nick = (s.data as SocketData).session?.nickname ?? '';
      if (!r || (r.state !== 'LOBBY' && !nicknameFits(nick))) return false;
      return attachToRoom(s, id, 'join');
    },
  });

  // ── 방 생성
  on<{ title: string; extras: CreateExtras | null }>(
    socket,
    'room.create',
    {
      parse: (raw) => {
        const obj = parseObject(raw);
        if (!obj) return null;
        const title = parseString(
          obj.title,
          RULES.ROOM_TITLE_MIN_LENGTH,
          RULES.ROOM_TITLE_MAX_LENGTH,
        );
        if (title === null) return null;
        // ★★★ R116 — 공방(스위치를 켰을 때만): 종류 · 정원 · 비밀번호(옛 화면이 제목만 보내도 기본값으로 받는다)
        if (!config.gongbang) return { title, extras: null };
        const extras = parseCreateExtras(obj);
        return extras ? { title, extras } : null;
      },
      // ★★★ R162 — 손님은 방을 못 만든다(있는 방 들어가기는 됨) → 화면이 가입 안내 창
      memberOnly: 'room',
    },
    async ({ socket: s, session, payload }) => {
      // ★★ R043 — 만들기 연타: 처리 중인 요청이 있으면 조용히 무시한다 (옛: 두 번째가 DB 제약에 걸려 "이미 만든 방" 오류가 떴다)
      if (creatingRooms.has(session.accountId)) return;
      // 이미 어느 방에 있으면 거절한다. 한 사람이 두 방에 동시에 있을 수 없다.
      if (getRoomOfAccount(session.accountId)) {
        sayError(s, 'ALREADY_HAS_ROOM', '이미 방에 참가한 상태입니다.');
        return;
      }
      // ★★★ R118 (docs/24 4-1) — 솔로 중에는 방에 들어갈 수 없다(끝내고 가기)
      if (soloRunning(session.accountId) || drawSoloRunning(session.accountId)) {
        sayError(s, 'ALREADY_HAS_ROOM', SOLO_BUSY); // ★★★ R125 B2 — 옛 detail 'solo'(개발 말)가 알림 둘째 줄에 보였다
        return;
      }
      // ★★ R107 (D-365) — 방 만들기 계정마다 5개/10분(이 PC 자신은 뺀다 — 봇 · ui-check)
      const waitMs = roomCreateLimited(s, session.accountId);
      if (waitMs > 0) {
        sayError(s, 'RATE_LIMITED', `방을 너무 자주 만들었어요. ${Math.max(1, Math.ceil(waitMs / 60_000))}분 뒤 다시 만들어 주세요.`);
        return;
      }

      // ★★★ R116 — 방 제목 금칙어(목록에 그대로 드러난다 · 스위치를 켰을 때만)
      const banned = bannedTextMessage(payload.title, '방 제목');
      if (banned) {
        sayError(s, 'BAD_REQUEST', banned);
        return;
      }

      creatingRooms.add(session.accountId);
      const roomId = generateRoomId();
      let inserted: Awaited<ReturnType<typeof insertRoom>>;
      try {
        inserted = await insertRoom(roomId, payload.title, session.accountId);
        if (!inserted.ok) {
          // ★★ R046 — DB 가 아직 나를 어느 열린 방의 방장으로 안다. 메모리와 맞춘 뒤 한 번 더:
          //   메모리에 없는 방(죽은 줄) = 닫는다 / 다른 사람이 방장인 방(내가 나가며 넘겼다) = DB 방장을 그 사람으로.
          for (const id of await openRoomsHostedBy(session.accountId)) {
            const mem = getRoom(id);
            if (!mem) await closeRoom(id);
            else if (mem.hostAccountId !== session.accountId) await updateRoomHost(id, mem.hostAccountId);
          }
          inserted = await insertRoom(roomId, payload.title, session.accountId);
        }
      } finally {
        creatingRooms.delete(session.accountId);
      }
      if (!inserted.ok) {
        // ★ 부팅 정리 절차가 없으면 여기서 영구히 막힌다.
        //   docs/02-ARCHITECTURE.md 2장 참조.
        sendError(s, 'ALREADY_HAS_ROOM');
        return;
      }

      const site = (s.data as SocketData).site ?? 'friend';
      const room = createRoomObject(roomId, payload.title, session.accountId, site);
      // ★ R109 — 공개 방은 기본 설정에서 지인 전용 미니게임을 뺀다(방식 · 미니게임 목록)
      if (site === 'public') {
        const v = validateRoomSettings(room.settings, { hidden: hiddenFor('public'), trim: config.trim });
        if (v.ok) room.settings = v.settings;
      }
      if (payload.extras) applyCreateExtras(room, payload.extras);
      registerRoom(room);
      console.log(`[room] 생성 ${roomId} by ${session.accountId} "${payload.title}"${site === 'public' ? ' · 공개' : ''}${room.maxPlayers !== undefined ? ` · 공방 ${roomKindOf(room.settings.mode)} 정원 ${room.maxPlayers}${room.password ? ' · 잠금' : ''}` : ''}`);

      s.emit('room.created', { roomId });
      attachToRoom(s, roomId, 'join');
    },
  );

  // ── 방 입장
  on<{ roomId: string; password: unknown }>(
    socket,
    'room.join',
    {
      parse: (raw) => {
        const obj = parseObject(raw);
        if (!obj) return null;
        const roomId = parseString(obj.roomId, 1, 64);
        // ★ R116 — 잠긴 방에 6자리 코드로 들어올 때의 비밀번호(형식은 checkRoomPassword 가 본다)
        return roomId === null ? null : { roomId, password: obj.password };
      },
    },
    async ({ socket: s, session, payload }) => {
      const already = getRoomOfAccount(session.accountId);
      if (already && already.id !== payload.roomId && already.code !== payload.roomId) {
        sayError(s, 'ALREADY_HAS_ROOM', '다른 방에 참가한 상태입니다.');
        return;
      }
      if (!already && (soloRunning(session.accountId) || drawSoloRunning(session.accountId))) {
        sayError(s, 'ALREADY_HAS_ROOM', SOLO_BUSY); // ★★★ R125 B2 — 옛 detail 'solo'(개발 말)가 알림 둘째 줄에 보였다
        return;
      }

      // ★★ R043 — 6자리 방 코드로도 들어온다 (긴 id · 초대 링크는 그대로)
      const room = findRoomByCodeOrId(payload.roomId);
      // ★★ R041 — 차단된 계정은 이 방에 다시 들어올 수 없다 (방이 살아 있는 동안)
      if (room?.bannedAccountIds.has(session.accountId)) {
        sayError(s, 'BANNED', '이 방에서 차단되어 들어갈 수 없습니다.');
        return;
      }
      // ★★★ R109 (D-369) — 다른 자리의 방은 없는 방과 같다(공개 ↔ 지인 — 보이지도 들어가지도 않는다)
      if (room && room.site !== ((s.data as SocketData).site ?? 'friend')) {
        sendError(s, 'ROOM_NOT_FOUND');
        return;
      }
      if (!room) {
        // ★ guide 49절: "존재하지 않는 방" 과 "이미 종료된 방" 을 구분해 안내한다.
        //   메모리에 없으면 DB를 보고 closed_at 으로 판별한다.
        const row = await findRoom(payload.roomId);
        sendError(s, row ? 'ROOM_CLOSED' : 'ROOM_NOT_FOUND');
        return;
      }
      // ★★ R040 — 한도를 넘는 옛 닉네임은 **게임 중인 방에 새로 들어갈 수 없다** (로비에서 바꾸고 시작에 참여한다).
      //   ★ 대기실(LOBBY)에는 들어간다 — 들어가면 화면이 닉네임을 바꾸라고 안내한다. 재접속은 막지 않는다.
      // ★★★ R116 (24 3-3) — 잠긴 방: 6자리 코드 · 목록으로 오면 비밀번호 · 긴 초대 링크 · 이미 그 방 사람은 통과 · 5번 틀리면 10분
      if (needsPassword(room, payload.roomId, Boolean(already && already.id === room.id))) {
        const lock = checkRoomPassword(room, session.accountId, payload.password);
        if (!lock.ok) {
          s.emit('room.lockRequired', { code: room.code, title: room.title, error: lock.code, left: lock.code === 'WRONG_PASSWORD' ? lock.left : null, waitMs: lock.code === 'PASSWORD_LOCKED' ? lock.waitMs : null });
          sendError(s, lock.code, lockMessage(lock));
          return;
        }
      }
      if (!already && room.state !== 'LOBBY' && !nicknameFits(session.nickname)) {
        sayError(s, 'NICKNAME_CHANGE_REQUIRED', `게임 중인 방에는 닉네임을 바꾼 뒤 들어갈 수 있어요. (${NICKNAME_LIMIT_HINT})`);
        return;
      }
      attachToRoom(s, room.id, already ? 'reconnect' : 'join');
    },
  );

  // ── 방 나가기
  //   ★ 명시적 나가기와 예기치 못한 끊김을 구분하지 않는다 (Q-15).
  //     단 Phase 1에는 게임이 없으므로 나가기는 슬롯을 즉시 반환한다.
  //     Phase 3 이후에는 게임 중이면 슬롯을 유지해야 한다.
  onRoom(socket, 'room.leave', {}, ({ socket: s, session, room }) => {
    leaveRoom(s, room.id, session.accountId);
  });

  // ── 상태 재동기화 (R003 2-4: 백그라운드 복귀 시)
  onRoom(socket, 'state.resync', {}, ({ socket: s, session, room }) => {
    s.emit('room.state', buildSnapshot(room, session.accountId, 'resync', currentSeq()));
  });

  // ─────────────────────────────────────────────────────────────────────────
  // ★★★ 채팅 = 답안 (guide 12절). Phase 3 의 심장이다
  //
  //   순서를 고정한다 (04-PROTOCOL 5장). ★ 이 순서를 바꾸지 말 것.
  //     단계 1  검증 (동기)                — 길이 / rate limit
  //     단계 2  ★ 판정 (동기, await 금지)  — 마스킹을 전혀 알지 못한다
  //     단계 3  브로드캐스트 (동기)         — chat.message 가 먼저 나간다
  //     단계 4  상태 전환 + DB (여기서부터 비동기 허용)
  //
  //   ★ 단계 2 가 단계 3 보다 먼저인 이유: 판정 결과가 확정되어야 "정답!" 을 보낼 수 있다.
  //   ★ 단계 3 이 단계 4(question.resolved emit)보다 먼저인 이유: 화면에
  //     "철수: 훈민정음" 다음에 "정답! 철수" 가 떠야 한다.
  //   ★ 전환과 전송을 분리해도 원자성은 resolved 플래그가 보장한다.
  // ─────────────────────────────────────────────────────────────────────────
  onRoom<{ text: string; epoch: number | null }>(
    socket,
    'chat.send',
    {
      parse: (raw) => {
        const obj = parseObject(raw);
        if (!obj) return null;
        const text = parseString(obj.text, 1, RULES.CHAT_MAX_LENGTH);
        if (text === null) return null;
        // ★ epoch 는 숫자가 아니면 null 로 본다.
        //   ★ 조용히 0 으로 만들지 않는다 — 0 은 실제 epoch 값일 수 있다.
        //   ★ null 이면 판정에서 제외된다 (epoch_mismatch). 옛 클라이언트가 여기 걸린다.
        const epoch = typeof obj.epoch === 'number' && Number.isFinite(obj.epoch)
          ? obj.epoch
          : null;
        return { text, epoch };
      },
    },
    async ({ seq, socket: s, room, player, payload, arrivedNs }) => {
      let now = Date.now();

      // ── 단계 1. 검증
      //   ★ rate limit 초과는 **본인에게만** 조용히 알린다 (Q-18).
      //     ★ 방 전체에 알리면 도배 자체가 알림이 된다.
      // ★ Q-84 — 설정값으로 덮을 수 있다. 기본은 1초 20개다.
      //   ★★ 기준이 "예절" 이 아니라 "서버 보호" 로 바뀌었다. 근거는 RULES 주석에 있다.
      // ★★ R048 개정 (D-228) — 5초 5회 · 넘으면 5초 잠금. 잠긴 동안 보낸 것은 버리고 본인에게만 남은 시간을 알린다
      const retryAfterMs = checkChatRate(room, player.accountId, now, {
        windowMs: config.tuning.chatRateWindowMs,
        max: config.tuning.chatRateMax,
        lockMs: config.tuning.chatRateLockMs,
      });
      if (retryAfterMs !== null) {
        s.emit('chat.throttled', { retryAfterMs, kind: 'chat' });
        return;
      }

      let rawNfc = payload.text.normalize('NFC');
      // ★★★ R178 — 채팅 기록: 자리(방식 · 단계 · 몇 번째)는 판정이 방을 바꾸기 전에 찍는다 · 넣기만 하고 기다리지 않는다(chatlog/log.ts)
      const at = chatContext(room, now);

      // ── ★★★ R082 — 라이어 판: 설명 · 항변은 차례인 사람만 · 키워드를 담은 글은 거부(본인에게만 알림) · 차례 말은 기록하고 다음 차례로
      // ★★★ R139 2-A — 라이어 채팅 칸 = 설명 · 변론 · 키워드 답도 받는다(서버가 단계 · 차례로 가른다 · 설명 · 답은 채팅 줄에 안 남김 = consumed)
      let liarDefense = false;
      if (room.state === 'LIAR') {
        const cur = room.game?.liar?.cur;
        const [phase, accused] = [cur?.phase, cur?.accused === player.accountId];
        const gate = liarChatGate(room, player.accountId, rawNfc.trim());
        if (!gate.ok) noteChat(at, player, rawNfc, 'reject', { reason: gate.reason });
        else if (gate.consumed) noteChat(at, player, rawNfc, phase === 'guess' ? 'guess' : 'say');
        else liarDefense = phase === 'defense' && accused;
        if (!gate.ok) {
          s.emit('liar.chatRejected', { reason: gate.reason, message: gate.message });
          return;
        }
        if (gate.consumed) return;
      }
      // ── ★★★ R083 — 캐치마인드: 맞힌 글은 채팅에 안 보이고 시스템 줄 · 출제자 키워드 · 글자 수 힌트 거부(본인에게만)
      if (room.state === 'DRAW') {
        const gate = drawChatGate(room, player.accountId, rawNfc.trim());
        if (!gate.ok) noteChat(at, player, rawNfc, 'reject', { reason: gate.reason });
        else if (gate.consumed) noteChat(at, player, rawNfc, 'answer');
        if (!gate.ok) {
          s.emit('draw.chatRejected', { reason: gate.reason, message: gate.message });
          return;
        }
        if (gate.consumed) return;
      }

      // ── ★★★ R057 (D-250) — 이모티콘 토큰: 가지지 않은 특별 토큰 · 10개 넘는 토큰을 버린다
      //   ★ 가진 목록은 메모리 사본을 쓴다(판정 경로가 기다리지 않게). 사본이 없을 때만 한 번 읽는다 — 판정 블록보다 **앞**이다
      if (/:sp:\d/.test(rawNfc)) {
        const owned = ownedEmojiIdsCached(player.accountId) ?? (await ownedEmojiIds(player.accountId));
        now = Date.now();
        rawNfc = capEmojiTokens(rawNfc, (id) => isSpecialEmoji(id) && owned.has(id) && emojiAllowedOn(room.site, id)); // ★ R109 — 공개 방은 지인 전용 테마를 버린다
      } else if (countEmojiTokens(rawNfc) > INLINE_EMOJI_MAX) {
        rawNfc = capEmojiTokens(rawNfc, () => false);
      }
      if (rawNfc.trim() === '') return; // 버리고 나니 빈 글

      // ── ★ 이모티콘만 1~3개 → 지금 반응 꼴(크게 · 참여자 칸 · 특별은 떠 있는 층). 판정 · 마스킹 없음
      const only = emojiOnlyTokens(rawNfc);
      const onlyIds = only && only.length <= EMOJI_ONLY_BIG_MAX ? only.map((t) => (t.kind === 'sp' ? t.id : emojiIdOfChar(t.text))) : null;
      if (onlyIds && onlyIds.every((id): id is number => id !== null)) {
        const special = onlyIds.some((id) => isSpecialEmoji(id));
        const e = { id: randomUUID(), seq, accountId: player.accountId, nickname: player.nickname, colorIndex: player.colorIndex, rawNfc: '', maskedText: null, ts: now, system: false, emojiId: onlyIds[0]!, special, emojiIds: onlyIds };
        pushChat(room, e);
        noteChat(at, player, only!.map((t) => t.text).join(''), 'emoji', { emojiIds: onlyIds });
        emitRoom(room, 'chat.message', { id: e.id, seq: e.seq, accountId: e.accountId, nickname: e.nickname, colorIndex: e.colorIndex, text: '', masked: false, ts: e.ts, system: false, emojiId: e.emojiId, special, emojiIds: onlyIds });
        return;
      }

      // ── 단계 2. ★★ 판정. **동기다. 여기에 await 가 없다.**
      //   ★ 입력은 클라이언트가 보낸 원문이다. 마스킹을 전혀 알지 못한다.
      //   ★★ R057 — 판정은 **토큰을 뺀 글자로**("이순신😂" = "이순신"). 글자가 비면 판정하지 않는다
      //     (토큰만 남은 글은 정규화하면 빈 글 — 정답 집합에 빈 글은 없다)
      const outcome = judgeAnswer(room, player, {
        rawText: stripEmojiTokens(rawNfc),
        epoch: payload.epoch,
        receivedAt: now,
      });

      // ── 단계 3. ★★★ 마스킹 (Phase 6 / Q-35).
      //
      //   ★★★ **이 지점이 중요하다.** 마스킹은 단계 2(판정)가 **끝난 뒤**에 실행된다.
      //     ★ 판정의 입력은 클라이언트가 보낸 원문(rawNfc)이고,
      //       마스킹은 그 원문을 **브로드캐스트용으로 변환**할 뿐이다.
      //     ★★ 즉 마스킹이 무엇을 하든 판정 결과(outcome)는 이미 확정되어 있다.
      //       ★ 마스킹 판정이 틀려도 정답 판정은 절대 영향을 받지 않는다 (R003 3-3 / D-073).
      //   ★★ 순서를 바꾸지 말 것. 마스킹을 위로 올리면 그 분리가 깨진다.
      //
      //   조건 세 가지를 모두 만족할 때만 가린다.
      //     (1) 지금이 QUESTION_ACTIVE 이고 아직 정답이 공개되지 않았다
      //         ★ 공개된 뒤에는 가릴 이유가 없다 (테스트 케이스 #15)
      //     (2) 발신자가 **이 문제의 경험자**다 (미경험자는 절대 가리지 않는다. #14)
      //     (3) 메시지에 정답이 실제로 들어 있다
      //   ★ 동기 코드다. 정답 집합은 이미 메모리에 있으므로 await 가 필요 없다.
      const masked = maskForBroadcast(room, player.accountId, rawNfc);

      // ── ★★★ R096 (D-353) — 노래 맞히기 판의 채팅 게이트(판정은 위 judgeAnswer 그대로 = 제목)
      //   가수를 침(제목 아님 · 곡 진행 중) → 본인에게만 "가수 말고 제목을" · 채팅에 안 나감(남에게 힌트가 된다) · 그 밖 = 보통 채팅
      //   ★★★ R138 F (찬종 12-03 "퀴즈 문제처럼 채팅에 정답 입력하다가 정답자 나오면 위에 똑같이 뜨면 되는건데") — 정답 글도 퀴즈처럼
      //   채팅에 그대로 나간다(경험자 가리기도 퀴즈와 같은 maskForBroadcast) · 옛 "○○ 님 정답!" 시스템 줄은 없앴다(위 정답자 띠가 말한다)
      const songQ = room.state === 'QUESTION_ACTIVE' && room.currentQuestion?.song && !room.currentQuestion.resolved ? room.currentQuestion.song : null;
      if (songQ && !outcome.matched && matchSong(songQ.matcher, stripEmojiTokens(rawNfc)) === 'artist') {
        noteChat(at, player, rawNfc, 'reject', { reason: 'artist' });
        s.emit('song.artistHint', { epoch: room.currentQuestion!.epoch, message: '가수 말고 제목을 쳐 주세요!' });
        return;
      }

      // ★ R179 — 채팅 한 줄 올리기는 rooms/post.ts(봇의 말도 같은 길 · 본인에게는 원문)
      postChat(room, player, rawNfc, { seq, ts: now, masked });
      botInGame(room.game)?.hear(player.nickname, rawNfc); // 도담에게도(넣기만 한다 · 막힌 글은 위에서 이미 돌아갔다)
      noteChat(at, player, rawNfc, outcome.accepted ? 'answer' : masked !== null ? 'masked' : outcome.matched ? 'late' : liarDefense ? 'defense' : 'chat');

      // ── 단계 4. 상태 전환과 DB
      //   ★ 정답 문자열과 일치한 메시지만 answer_events 에 남긴다 (Q-52).
      if (outcome.matched && outcome.question) {
        recordAnswerEvent(room, player, {
          seq,
          receivedAt: now,
          accepted: outcome.accepted,
          wasEligible: outcome.wasEligible,
          rejectReason: outcome.rejectReason,
          questionIndex: outcome.question.index,
          questionId: outcome.question.questionId,
          startedAt: outcome.question.startedAt,
          videoNo: outcome.question.videoNo ?? null,
        });
      } else if (!outcome.matched && outcome.question) {
        // ★★ R058 (D-252) — 정답에 가까운 틀린 제출만 정규화 글로 남긴다(판정 · 마스킹 · emit 이 다 끝난 뒤 · DB 는 void)
        recordNearMiss(room, player, stripEmojiTokens(rawNfc), payload.epoch);
      }
      // ★★ R103 (D-360) — 문항 × 사람 플레이 기록(메모리 · 동기) — 정답 공개 때 play_events 로 한 번에
      trackPlay(room, player, { matched: outcome.matched, accepted: outcome.accepted, receivedAt: now, epoch: payload.epoch, text: stripEmojiTokens(rawNfc) });
      if (outcome.accepted) {
        // ★★ 여기까지 오는 사이에 await 가 없었다. 그래서 두 번째 정답이 끼어들 수 없다.
        //   ★ 그리고 resolveQuestionSync 의 첫 두 줄(장치 A)이 한 번 더 막는다.
        if (resolveQuestionSync(room, 'correct', player.accountId, stripEmojiTokens(rawNfc))) {
          // ★★ R038 — 뒷북의 기준점. 판정이 끝난 뒤에 적는다 (판정 블록은 그대로)
          if (room.currentQuestion) room.currentQuestion.winnerArrivedNs = arrivedNs;
          broadcastPlayers(room);
        }
      } else if (outcome.matched && outcome.rejectReason === 'already_resolved') {
        // ★★ R038 — 간발의 차로 늦은 정답 → 뒷북 명단 (조건은 noteLateAnswer)
        noteLateAnswer(room, player, payload.epoch, arrivedNs);
      }
    },
  );

  // ── ★★ 이모티콘 (R039 / D-187) — **번호**로 받는다. 정답 판정·마스킹을 거치지 않는다 (채팅이 아니라 따로 보내는 신호)
  //   ★ 채팅 로그에 작게 남긴다(모바일도 반응을 볼 수 있게). 도배 제한은 채팅과 같은 수준으로 따로 센다
  onRoom<{ emojiId: number }>(
    socket,
    'emoji.send',
    {
      parse: (raw) => {
        const obj = parseObject(raw);
        if (!obj) return null;
        const id = obj.emojiId;
        if (typeof id !== 'number' || !Number.isInteger(id) || id <= 0 || !isEmojiId(id)) return null;
        return { emojiId: id };
      },
    },
    async ({ seq, socket: s, room, player, payload }) => {
      const now = Date.now();
      // ★★ R071 (D-314) — 기계적 폭주 방어 하나: 이 소켓이 1초에 50개(tuning) 넘게 보내면 넘친 것을 조용히 버린다(안내 없음 · DB 조회 전에)
      const sd = s.data as SocketData;
      sd.emojiFlood ??= { sec: 0, n: 0 };
      if (!floodOk(sd.emojiFlood, now, config.tuning.emojiFloodPerSec)) return;
      // ★★ R048 (D-230) — 특별 이모티콘(테마)은 **가진 사람만** 보낼 수 있다
      //   ★ R071 — 제한이 없어 연타가 잦아지므로 60초 메모리 사본을 먼저 본다(없을 때만 DB · 사면 forgetOwned 가 지운다)
      const special = isSpecialEmoji(payload.emojiId);
      // ★★★ R109 (D-369) — 공개 방에서는 지인 전용 테마(치이카와)를 못 보낸다(가진 것은 그대로 — 베타 방에서는 된다)
      if (!emojiAllowedOn(room.site, payload.emojiId)) {
        sayError(s, 'BAD_REQUEST', '이 방에서는 쓸 수 없는 이모티콘입니다.');
        return;
      }
      if (special && !(ownedEmojiIdsCached(player.accountId) ?? (await ownedEmojiIds(player.accountId))).has(payload.emojiId)) {
        sayError(s, 'BAD_REQUEST', '가지고 있지 않은 이모티콘입니다.');
        return;
      }
      // ★★★ R071 (D-314) — 도배 제한은 **스위치가 켜졌을 때만**(기본 꺼짐 · 복원 = EMOJI_RATE_LIMIT=1).
      //   켜지면 옛 흐름 그대로: R048 (D-228) 채팅과 같은 창+잠금(따로 센다) · R049 특별은 또 따로(R066: 5초 5회 · 5초 잠금 — D-273)
      if (config.tuning.emojiRateLimit) {
        const retryAfterMs = special
          ? checkSpecialEmojiRate(room, player.accountId, now, {
              windowMs: config.tuning.specialEmojiRateWindowMs,
              max: config.tuning.specialEmojiRateMax,
              lockMs: config.tuning.specialEmojiRateLockMs,
            })
          : checkEmojiRate(room, player.accountId, now, {
              windowMs: config.tuning.emojiRateWindowMs,
              max: config.tuning.emojiRateMax,
              lockMs: config.tuning.emojiRateLockMs,
            });
        if (retryAfterMs !== null) {
          s.emit('chat.throttled', { retryAfterMs, kind: special ? 'special' : 'emoji' });
          return;
        }
      }
      const entry = {
        id: randomUUID(),
        seq,
        accountId: player.accountId,
        nickname: player.nickname,
        colorIndex: player.colorIndex,
        rawNfc: '',
        maskedText: null,
        ts: now,
        system: false,
        emojiId: payload.emojiId,
        special,
      };
      pushChat(room, entry);
      noteChat(chatContext(room, now), player, '', 'emoji', { emojiIds: [payload.emojiId] });
      emitRoom(room, 'chat.message', {
        id: entry.id,
        seq: entry.seq,
        accountId: entry.accountId,
        nickname: entry.nickname,
        colorIndex: entry.colorIndex,
        text: '',
        masked: false,
        ts: entry.ts,
        system: false,
        emojiId: entry.emojiId,
        special,
      });
    },
  );

  // ───────────────────────────────────────────────────────────────────────────
  // Phase 2 — 로비 설정 / 게임 시작
  // ───────────────────────────────────────────────────────────────────────────

  // ── 게임 설정 변경 (guide 7절)
  //   ★ 방장만 바꿀 수 있고, LOBBY 에서만 바꿀 수 있다.
  //     클라이언트가 읽기 전용으로 그려도 서버가 다시 검사한다 (guide 44절).
  onRoom<Record<string, unknown>>(
    socket,
    'lobby.updateSettings',
    {
      requireHost: true,
      // ★ 상태 검사를 guard 에 맡긴다. COUNTDOWN 이후에는 여기서 걸린다.
      allowedStates: ['LOBBY'],
      parse: (raw) => parseObject(raw),
    },
    ({ socket: s, room, payload }) => {
      // ★ settingsLocked 는 상태와 별개 축이다. 둘 다 본다.
      //   (COUNTDOWN 에서 취소 없이 LOBBY 로 돌아가는 경로가 Phase 4에 생긴다)
      if (room.settingsLocked) {
        sayError(s, 'INVALID_STATE', '게임이 시작되어 설정을 바꿀 수 없습니다.');
        return;
      }

      // ★ 검증은 shared 의 순수 함수 하나로만 한다. 클라이언트와 같은 함수다.
      //   ★ R025 — 보낸 필드만 바꾼다. 난이도를 안 보냈으면 **지금 값을 유지**한다.
      //     ★ 그러지 않으면 "문제 수만 고쳤더니 난이도가 전체로 풀렸다" 가 된다.
      //   ★ R034 — 분야도 같다.
      const valid = validateRoomSettings({
        level: room.settings.level,
        topics: room.settings.topics,
        // ★ R050 — 미니게임도 보낸 것만 바꾼다
        minigames: room.settings.minigames,
        minigameKeys: room.settings.minigameKeys,
        // ★ R057 — 미니게임만도
        minigameOnly: room.settings.minigameOnly,
        minigameRounds: room.settings.minigameRounds,
        // ★ R079 — 팀전도
        teamMode: room.settings.teamMode,
        // ★ R082 — 방식도(옛 클라이언트 · 봇이 minigameOnly 만 보내면 그것으로 정한다)
        mode: 'minigameOnly' in payload && !('mode' in payload) ? undefined : room.settings.mode,
        // ★ R088 — 라이어 모드도 보낸 것만
        liarMode: room.settings.liarMode,
        // ★ R142 F5 — 설명 바퀴도 보낸 것만
        liarLaps: room.settings.liarLaps,
        // ★ R090 — 제시어 주제도 보낸 것만
        liarTopics: room.settings.liarTopics,
        drawTopics: room.settings.drawTopics,
        // ★ R096 — 노래 맞히기 설정도 보낸 것만
        songCount: room.settings.songCount,
        songCategories: room.settings.songCategories,
        songDecades: room.settings.songDecades,
        songLegend: room.settings.songLegend,
        songGenres: room.settings.songGenres,
        ...payload,
      }, { hidden: hiddenFor(room.site), trim: config.trim }); // ★ R109 — 공개 방은 지인 전용 방식 · 미니게임을 막는다
      if (!valid.ok) {
        sayError(s, 'BAD_REQUEST', valid.message);
        return;
      }
      // ★★★ R079 (D-335) — 켜는 순간 joinOrder 번갈아 자동 배정(블루부터)
      const teamTurnedOn = teamActive(valid.settings) && !teamActive(room.settings);
      const teamTurnedOff = !teamActive(valid.settings) && teamActive(room.settings);
      // ★ R123 (찬종) — 팀전은 인원과 상관없이 늘 고를 수 있다 · 시작만 짝수 인원(game/start.ts teamStartBlock)

      const diffChanged =
        valid.settings.level !== room.settings.level ||
        valid.settings.topics.join(',') !== room.settings.topics.join(',');
      const kindBefore = roomKindOf(room.settings.mode), modeBefore = room.settings.mode;
      room.settings = { ...valid.settings };
      // ★★★ R116 — 공방 방에서 종류가 바뀌었으면(모드 바꾸기) 채팅 한 줄 · 정원 아래 끝 · 인원 모자람 알림
      onModeChanged(room, kindBefore);

      // ★ 출제 가능 수는 설정값과 무관하다(참가자 집합에만 의존한다).
      //   그래서 여기서 DB를 다시 조회하지 않고 캐시된 값을 함께 보낸다.
      //   숫자를 한 글자 고칠 때마다 쿼리가 나가지 않게 하기 위함이다.
      emitRoom(room, 'lobby.settingsUpdated', {
        settings: { ...room.settings },
        settingsLocked: room.settingsLocked,
        availableQuestionCount: room.availableQuestionCount,
      });
      if (room.settings.mode !== modeBefore) botModeChanged(room); // ★ R178 — 못 앉는 방식이면 나간다 · ★ R183 단추 · 값은 새 방식 것으로
      // ★★ R025 / R034 — 난이도·분야는 출제 가능 수를 바꾼다. 바뀐 경우에만 다시 센다.
      //   ★ 결과는 refreshLobbyInfo 가 lobby.settingsUpdated 로 다시 보낸다
      if (diffChanged) void refreshLobbyInfo(room);
      // ★ R079 — 팀이 화면에 나타나거나(켬 — 자동 배정) 사라진다(끔 — 값은 남고 안 보냄)
      if (teamTurnedOn) applyAutoTeams(room);
      if (teamTurnedOn || teamTurnedOff) broadcastPlayers(room);
    },
  );

  // ── ★★★ R079 (D-335) — 팀 바꾸기: 방장은 누구나 · 본인은 자기만 · 로비 · 카운트다운에서만 (판 중 BAD_REQUEST)
  onRoom<{ accountId: string; team: Team }>(
    socket,
    'lobby.setTeam',
    {
      parse: (raw) => {
        const obj = parseObject(raw);
        if (!obj) return null;
        const accountId = parseString(obj.accountId, 1, 32);
        if (accountId === null || !isTeam(obj.team)) return null;
        return { accountId, team: obj.team };
      },
    },
    ({ socket: s, room, session, payload }) => {
      const block = teamChangeBlock(room);
      if (block) {
        sayError(s, 'BAD_REQUEST', block);
        return;
      }
      if (payload.accountId !== session.accountId && room.hostAccountId !== session.accountId) {
        sayError(s, 'BAD_REQUEST', '다른 사람의 팀은 방장만 바꿀 수 있어요.');
        return;
      }
      const target = room.players.get(payload.accountId);
      if (!target) {
        sayError(s, 'BAD_REQUEST', '대상을 찾을 수 없습니다.');
        return;
      }
      if (target.team === payload.team) return;
      target.team = payload.team;
      broadcastPlayers(room);
    },
  );

  // ── ★★★ R079 — 자동 배정 다시 (방장 · joinOrder 번갈아 · 결정적)
  onRoom(socket, 'lobby.autoTeams', { requireHost: true }, ({ socket: s, room }) => {
    const block = teamChangeBlock(room);
    if (block) {
      sayError(s, 'BAD_REQUEST', block);
      return;
    }
    applyAutoTeams(room);
    broadcastPlayers(room);
  });

  // ── ★★★ R178 — 봇 자리(도담): 방장 · 로비. 판단은 전부 rooms/bot.ts — 여기서는 설정 · 지인 표시를 DB 에서 새로 읽고 부른다
  const botReply = (s: Socket, room: Room, accountId: string, r: BotRefuse | null) => {
    if (r) sayError(s, r === 'not_host' ? 'NOT_HOST' : r === 'full' ? 'ROOM_FULL' : 'INVALID_STATE', botRefuseText(room, accountId, r));
  };
  onRoom(socket, 'room.botAdd', { requireHost: true }, async ({ socket: s, room, player }) => {
    const [, isFriend] = await Promise.all([reloadBotSettings(), readIsFriend(player.accountId)]);
    // ★ 기다리는 사이 방이 사라졌거나 나갔을 수 있다(방장인지는 addBot 이 다시 본다)
    if (getRoom(room.id) !== room || room.players.get(player.accountId) !== player) return;
    if (player.isFriend !== isFriend) {
      player.isFriend = isFriend;
      if (botOpenAny()) broadcastBot(room);
    }
    botReply(s, room, player.accountId, addBot(room, player.accountId));
  });
  // ★★★ R180 — 특별 주문(방장 · 로비): 쓴 사람에게만 다시 보낸다
  onRoom<BotOrder>(
    socket,
    'room.botOrder',
    { requireHost: true, parse: (raw) => { const o = parseObject(raw); return o && typeof o.text === 'string' && o.text.length <= 2_000 && typeof o.on === 'boolean' ? { text: o.text, on: o.on } : null; } },
    ({ socket: s, room, player, payload }) => botReply(s, room, player.accountId, setBotOrder(room, player.accountId, payload)),
  );
  onRoom(socket, 'room.botRemove', { requireHost: true }, ({ socket: s, room, player }) => botReply(s, room, player.accountId, removeBot(room, player.accountId)));

  // ── 게임 시작 (T01)
  onRoom(
    socket,
    'game.start',
    { requireHost: true, allowedStates: ['LOBBY'] },
    async ({ socket: s, room }) => {
      const result = await requestStart(room);
      if (result.ok) return;
      switch (result.reason) {
        case 'not_enough':
          sendError(
            s,
            'NOT_ENOUGH_QUESTIONS',
            notEnoughMessage(result.available, result.wanted),
          );
          return;
        case 'settings':
        case 'points':
          sayError(s, 'BAD_REQUEST', result.message);
          return;
        case 'no_active':
          sayError(s, 'INVALID_STATE', '접속 중인 참가자가 없습니다.');
          return;
        case 'nickname':
          // ★ R040 — 방 전체에 알린다 (바꿔야 하는 사람도 이유를 본다)
          emitRoom(room, 'error', { code: 'NICKNAME_CHANGE_REQUIRED', message: nicknameBlockMessage(result.nicknames), detail: result.nicknames.join(',') });
          return;
        case 'busy':
          sayError(s, 'INVALID_STATE', '이미 시작 처리 중입니다.');
          return;
        default:
          sendError(s, 'INVALID_STATE');
      }
    },
  );

  // ── 카운트다운 취소 (T03, Q-11)
  //
  //   ★★ R015 — PAUSED(pausedFrom=COUNTDOWN)에서도 취소할 수 있게 했다.
  //     ★ 왜 — Phase 5 에서 COUNTDOWN 도 PAUSED 로 간다 (T20).
  //       ★★ 그런데 PAUSED 의 방장 액션은 재개/강제종료/강퇴뿐이다.
  //         ★ 그러면 카운트다운을 취소하고 싶은 방장이 **막다른 길에 갇힌다** —
  //           "재개해서 게임을 시작시킨 뒤 강제 종료" 밖에 길이 없다.
  //       ★ 게임이 아직 시작도 안 했는데 games 레코드가 하나 생기고 끝난다. 이상하다.
  //     → ★ 취소를 허용한다. 상태를 LOBBY 로 되돌리는 것뿐이라 위험하지 않다.
  onRoom(
    socket,
    'game.cancelCountdown',
    { requireHost: true, allowedStates: ['COUNTDOWN', 'PAUSED'] },
    ({ socket: s, room }) => {
      if (room.state === 'PAUSED') {
        if (room.paused?.pausedFrom !== 'COUNTDOWN') {
          sayError(s, 'INVALID_STATE', '카운트다운 중에 멈춘 것이 아닙니다.');
          return;
        }
        // ★ 일시정지를 풀고 카운트다운 상태로 되돌린 뒤 취소한다.
        //   ★ cancelCountdown 이 COUNTDOWN 을 전제하므로 순서를 맞춘다
        room.paused = null;
        room.state = 'COUNTDOWN';
      }
      if (!cancelCountdown(room)) sendError(s, 'INVALID_STATE');
    },
  );

  // ───────────────────────────────────────────────────────────────────────────
  // Phase 3 — 스킵 / 강제 스킵 / 강제 종료 / 다시 하기
  // ───────────────────────────────────────────────────────────────────────────

  // ── 스킵 투표 (guide 22절)
  //   ★ 모든 플레이어가 쓸 수 있다. 투표와 취소가 가능하다.
  //   ★ epoch 를 담는다. 문제가 바뀐 뒤 도착한 투표를 다음 문제에 반영하지 않는다.
  onRoom<{ vote: boolean; epoch: number | null }>(
    socket,
    'skip.vote',
    {
      allowedStates: ['QUESTION_ACTIVE'],
      parse: (raw) => {
        const obj = parseObject(raw);
        if (!obj) return null;
        if (typeof obj.vote !== 'boolean') return null;
        const epoch =
          typeof obj.epoch === 'number' && Number.isFinite(obj.epoch) ? obj.epoch : null;
        return { vote: obj.vote, epoch };
      },
    },
    ({ socket: s, room, player, payload }) => {
      const q = room.currentQuestion;
      if (!q || q.resolved) {
        sayError(s, 'INVALID_STATE', '이미 끝난 문제입니다.');
        return;
      }
      // ★ epoch 가 다르면 무시한다. 낡은 화면에서 누른 투표다
      if (payload.epoch !== q.epoch) {
        sayError(s, 'INVALID_STATE', '문제가 이미 바뀌었습니다.');
        return;
      }
      // ★ 접속 중인 사람만 투표할 수 있다. 분모가 활성 인원이므로 분자도 같아야 한다
      if (!player.connected) return;

      if (payload.vote) q.skipVotes.add(player.accountId);
      else q.skipVotes.delete(player.accountId);

      // ★★ 임계 도달 여부를 **이 블록 안에서 동기적으로** 판정한다 (04-PROTOCOL 4장).
      //   ★ 다음 tick 으로 미루면 그 사이 도착한 정답과 순서가 불명확해진다.
      broadcastSkipVotes(room);
      evaluateSkip(room);
    },
  );

  // ── 방장 강제 스킵 (guide 23절 / T09)
  //   ★ epoch 를 담는다. 방장이 확인창을 띄운 사이 문제가 끝났다면 무시해야 한다.
  //     ★ 그러지 않으면 다음 문제를 스킵해 버린다 (04-PROTOCOL 4장).
  onRoom<{ epoch: number | null }>(
    socket,
    'host.forceSkip',
    {
      requireHost: true,
      allowedStates: ['QUESTION_ACTIVE'],
      parse: (raw) => {
        const obj = parseObject(raw);
        if (!obj) return null;
        const epoch =
          typeof obj.epoch === 'number' && Number.isFinite(obj.epoch) ? obj.epoch : null;
        return { epoch };
      },
    },
    ({ socket: s, room, payload }) => {
      const q = room.currentQuestion;
      if (!q || q.resolved) {
        sayError(s, 'INVALID_STATE', '이미 끝난 문제입니다.');
        return;
      }
      if (payload.epoch !== q.epoch) {
        // ★★ 이것이 "다음 문제를 스킵해 버리는 사고" 를 막는 자리다
        sayError(s, 'INVALID_STATE', '문제가 이미 바뀌었습니다. 다시 눌러 주세요.');
        return;
      }
      resolveQuestionSync(room, 'host_skip', null);
    },
  );

  // ── ★★★ R096 — 노래 맞히기: 미리듣기 재생 실패 보고(R092 규칙 그대로 — 접속자 과반이면 그 곡을 넘긴다 · 같은 사람 한 번 · 같은 곡만)
  onRoom<{ epoch: number | null }>(
    socket,
    'song.fail',
    {
      allowedStates: ['QUESTION_ACTIVE'],
      parse: (raw) => {
        const obj = parseObject(raw);
        if (!obj) return null;
        return { epoch: typeof obj.epoch === 'number' && Number.isFinite(obj.epoch) ? obj.epoch : null };
      },
    },
    ({ room, player, payload }) => {
      const q = room.currentQuestion;
      if (!q?.song || q.resolved || payload.epoch !== q.epoch) return;
      if (!noteSongFail(q.song, player.accountId, activeCount(room))) return;
      q.song.failSkipped = true;
      console.log(`[song] ${room.id} 곡 ${q.index} 넘김 — 미리듣기 실패 ${q.song.fails?.size}/${activeCount(room)}명 (${q.questionId})`);
      resolveQuestionSync(room, 'skip_vote', null);
    },
  );

  // ── 방장 강제 종료 (guide 25절 / T11 / T12)
  //   ★★ epoch 를 담지 않는다. 게임 전체 액션이므로 특정 문제에 종속되지 않는다
  //     (04-PROTOCOL 4장 확정).
  onRoom(
    socket,
    'host.forceEnd',
    {
      requireHost: true,
      // ★ PAUSED 에서도 강제 종료할 수 있다 (T13 / 04-PROTOCOL 3장)
      allowedStates: ['QUESTION_ACTIVE', 'QUESTION_RESOLVED', 'PAUSED', 'MINIGAME', 'LIAR', 'DRAW'],
    },
    ({ socket: s, room }) => {
      if (!room.game && room.state !== 'MINIGAME') {
        sayError(s, 'INVALID_STATE', '진행 중인 게임이 없습니다.');
        return;
      }
      endGameNow(room, '방장이 게임을 강제 종료했습니다.');
    },
  );

  // ── ★★★ R050 — 미니게임 입력 (참가자만 · 판 진행 중만 · 판 표(token) · 판 번호가 맞아야)
  onRoom<{ token: string; roundIndex: number; input: unknown }>(
    socket,
    'minigame.submit',
    {
      allowedStates: ['MINIGAME'],
      parse: (raw) => {
        const obj = parseObject(raw);
        if (!obj) return null;
        const token = parseString(obj.token, 1, 32);
        if (token === null || typeof obj.roundIndex !== 'number' || !Number.isInteger(obj.roundIndex)) return null;
        return { token, roundIndex: obj.roundIndex, input: obj.input };
      },
    },
    ({ socket: s, room, session, payload }) => {
      // ★ R052 — 입력한 사람에게만 바로 알릴 것(사진 — 맞음/틀림)
      const r = submitMinigame(room, session.accountId, payload, (f) => s.emit('minigame.feedback', { token: payload.token, roundIndex: payload.roundIndex, ...f }));
      // ★★★ R174 — 구경 중인 사람이 냈다 → 본인에게만 신호(화면이 "언제부터 함께하나"를 다시 띄운다)
      if (r === 'not_participant') s.emit('minigame.spectating', { token: payload.token });
      // ★★ R064 (D-265 · 찬종 #29) — 게임 중 입력 하나가 걸러져도 오류 창을 띄우지 않는다(조용히 무시 · 다시 치면 된다).
      //   원인을 잡을 수 있게 서버 로그에만 남긴다(입력 값 자체는 남기지 않는다 — 칸 이름 · 기기 시간 · 서버 시간만).
      if (r === 'bad_input') {
        // 화면에는 아무것도 띄우지 않는 신호(검사 · 봇이 "거름" 을 확인하는 자리)
        s.emit('minigame.rejected', { token: payload.token, roundIndex: payload.roundIndex });
        const inp = payload.input && typeof payload.input === 'object' ? (payload.input as Record<string, unknown>) : null;
        const run = room.minigame;
        console.log(
          `[minigame] 입력 거름 ${room.id} ${run?.key ?? '?'} 판${payload.roundIndex} ${session.accountId} 칸=${inp ? Object.keys(inp).join(',') : typeof payload.input}` +
            ` 기기=${typeof inp?.elapsedMs === 'number' ? Math.round(inp.elapsedMs) : '-'} 서버=${run ? Date.now() - run.phaseStartedAt : '-'}`,
        );
      }
    },
  );

  // ── ★★★ R082 — 라이어 판 입력: 투표(사람) · 찬반 · 키워드 맞히기(라이어만). 때가 아니거나 이상한 값은 조용히 거름(liar.rejected — 본인에게만)
  const liarReply = (s: typeof socket, r: string) => {
    if (r !== 'ok') s.emit('liar.rejected', { reason: r });
  };
  onRoom<{ target: string }>(
    socket,
    'liar.vote',
    {
      allowedStates: ['LIAR'],
      parse: (raw) => {
        const target = parseString(parseObject(raw)?.target, 1, 32);
        return target === null ? null : { target };
      },
    },
    ({ socket: s, room, session, payload }) => liarReply(s, liarVote(room, session.accountId, payload.target)),
  );
  onRoom<{ yes: boolean }>(
    socket,
    'liar.final',
    {
      allowedStates: ['LIAR'],
      parse: (raw) => {
        const yes = parseObject(raw)?.yes;
        return typeof yes === 'boolean' ? { yes } : null;
      },
    },
    ({ socket: s, room, session, payload }) => liarReply(s, liarFinal(room, session.accountId, payload.yes)),
  );
  // (★★★ R139 2-A — 옛 liar.guess · liar.say 길은 지웠다: 키워드 답 · 설명 · 변론은 채팅 칸 하나로 — 위 chat.send 의 liarChatGate)
  // ★ R101 — [토론 끝](참가자 · on=false 면 취소) · ★ R139 전원이면 바로 투표
  onRoom<{ on: boolean }>(
    socket,
    'liar.discussEnd',
    {
      allowedStates: ['LIAR'],
      parse: (raw) => {
        const on = parseObject(raw)?.on;
        return { on: on !== false };
      },
    },
    ({ socket: s, room, session, payload }) => liarReply(s, liarDiscussEnd(room, session.accountId, payload.on)),
  );
  // ★★★ R157 (찬종 12-16) — 방장 [바로 투표](설명 · 토론 중 → 지목 투표). 방장 아님 · 다른 단계 = 조용히 무시:
  //   requireHost(NOT_HOST 오류 창) · allowedStates(INVALID_STATE — 판이 막 끝난 순간의 늦은 누름) · liarReply(늦은 표 안내)를 쓰지 않는다(상태 · 방장 검사는 liarHostVote 안) — 방장이 넘어가는 순간 · 연타의 둘째 표에 알림이 뜨면 안 된다
  onRoom<Record<string, never>>(socket, 'liar.hostVote', { parse: () => ({}) }, ({ room, session }) => {
    liarHostVote(room, session.accountId);
  });
  // ★ R091 (D-348) — 이의제기(라이어만 · 맞히기 오답 직후) · 인정/기각(라이어 빼고)
  onRoom<Record<string, never>>(socket, 'liar.appeal', { allowedStates: ['LIAR'], parse: () => ({}) }, ({ socket: s, room, session }) => liarReply(s, liarAppeal(room, session.accountId)));
  onRoom<{ yes: boolean }>(
    socket,
    'liar.appealVote',
    {
      allowedStates: ['LIAR'],
      parse: (raw) => {
        const yes = parseObject(raw)?.yes;
        return typeof yes === 'boolean' ? { yes } : null;
      },
    },
    ({ socket: s, room, session, payload }) => liarReply(s, liarAppealVote(room, session.accountId, payload.yes)),
  );
  // ── ★★★ R083 — 캐치마인드 입력(출제자만): 선 조각 · 전체 지우기 · 다른 제시어. 이상하거나 때가 아니면 조용히(draw.rejected — 본인에게만)
  const drawReply = (s: typeof socket, r: string) => {
    if (r !== 'ok') s.emit('draw.rejected', { reason: r });
  };
  onRoom<{ id: string; color: unknown; width: unknown; pts: unknown; round: number | null; t0: number | null; rr: number | null }>(
    socket,
    'draw.stroke',
    {
      allowedStates: ['DRAW'],
      parse: (raw) => {
        const obj = parseObject(raw);
        const id = parseString(obj?.id, 1, 32);
        const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
        return obj && id !== null ? { id, color: obj.color, width: obj.width, pts: obj.pts, round: num(obj.round), t0: num(obj.t0), rr: num(obj.rr) } : null;
      },
    },
    ({ socket: s, room, session, payload }) => drawReply(s, drawStroke(room, session.accountId, payload)),
  );
  onRoom<Record<string, never>>(socket, 'draw.clear', { allowedStates: ['DRAW'], parse: () => ({}) }, ({ socket: s, room, session }) => drawReply(s, drawClear(room, session.accountId)));
  // ★★★ R170 — 그리는 동안 언제나 · 한 차례에 최대 3번(무료 → 5P → 10P · 손님은 무료 한 번) · 값은 뽑기처럼 한 트랜잭션(db/points spendPoints) · 모자라면 거부
  //   payload.cost = 누른 사람이 화면에서 본 값(없어도 됨) — 지금 값과 다르면 바꾸지 않는다(무료를 빠르게 두 번 눌러 묻지도 않은 5P 가 나가지 않게)
  onRoom<{ cost: number | null }>(socket, 'draw.reroll', { allowedStates: ['DRAW'], parse: (raw) => { const c = parseObject(raw)?.cost; return { cost: typeof c === 'number' ? c : null }; } }, async ({ socket: s, room, session, payload }) => {
    const cost = rerollCostNow(room, session.accountId);
    if (cost === null && rerollUsedUp(room, session.accountId)) return sayError(s, 'BAD_REQUEST', session.isGuest ? GUEST_REROLL_TEXT : DRAW_REROLL_USED_TEXT);
    if (cost === null) return drawReply(s, drawReroll(room, session.accountId));
    if (payload.cost !== null && payload.cost !== cost) return drawReply(s, 'bad');
    if (cost === 0) return drawReply(s, drawReroll(room, session.accountId));
    // ★★★ R162 — 손님은 첫 번(무료)만 · 판 도중이라 가입 권유 창 없이 한 줄만(spendPoints 도 다시 막는다)
    if (session.isGuest) return sayError(s, 'BAD_REQUEST', GUEST_REROLL_TEXT);
    const ticket = rerollTicket(room);
    const paid = await spendPoints(session.accountId, cost, 'draw-reroll', ticket, () => rerollTicket(room) === ticket && rerollCostNow(room, session.accountId) === cost);
    if (!paid.ok) {
      if (paid.reason === 'insufficient') return sayError(s, 'BAD_REQUEST', `포인트가 모자라요 (지금 ${paid.balance}P)`);
      return drawReply(s, 'bad');
    }
    const r = rerollTicket(room) === ticket ? drawReroll(room, session.accountId) : 'bad';
    // 값을 낸 사이 차례가 바뀌었으면 돌려준다
    if (r !== 'ok') await setSpendAmount(paid.spendId, 0);
    else s.emit('points.changed', { balance: paid.balance });
    drawReply(s, r);
  });
  // ★★★ R139 2-C — 그림왕 투표(판 끝) — { no: 그림 번호 } 또는 { no: null } = 건너뛰기
  onRoom<{ no: number | null }>(
    socket,
    'draw.kingVote',
    {
      allowedStates: ['DRAW'],
      parse: (raw) => {
        const obj = parseObject(raw);
        if (!obj) return null;
        if (obj.no === null) return { no: null };
        return typeof obj.no === 'number' && Number.isInteger(obj.no) && obj.no >= 1 ? { no: obj.no } : null;
      },
    },
    ({ socket: s, room, session, payload }) => {
      const r = drawKingVote(room, session.accountId, payload.no);
      if (r === 'ok') s.emit('draw.kingVoted', { no: payload.no });
      drawReply(s, r);
    },
  );
  // ★ R101 — 출제자 포기(그리는 중 · 횟수 제한 없음)
  onRoom<Record<string, never>>(socket, 'draw.giveUp', { allowedStates: ['DRAW'], parse: () => ({}) }, ({ socket: s, room, session }) => drawReply(s, drawGiveUp(room, session.accountId)));
  // ★ R089 (D-346) — 페인트통 · 되돌리기(출제자만)
  onRoom<{ id: string; x: unknown; y: unknown; color: unknown }>(
    socket,
    'draw.fill',
    {
      allowedStates: ['DRAW'],
      parse: (raw) => {
        const obj = parseObject(raw);
        const id = parseString(obj?.id, 1, 32);
        return obj && id !== null ? { id, x: obj.x, y: obj.y, color: obj.color } : null;
      },
    },
    ({ socket: s, room, session, payload }) => drawReply(s, drawFill(room, session.accountId, payload)),
  );
  onRoom<Record<string, never>>(socket, 'draw.undo', { allowedStates: ['DRAW'], parse: () => ({}) }, ({ socket: s, room, session }) => drawReply(s, drawUndo(room, session.accountId)));
  // ★ R090 (D-347) — 다시 실행
  onRoom<Record<string, never>>(socket, 'draw.redo', { allowedStates: ['DRAW'], parse: () => ({}) }, ({ socket: s, room, session }) => drawReply(s, drawRedo(room, session.accountId)));
  // ★ R087 (D-344) — 출제자 힌트(글자 수 · 초성 · 주제 · 각 1회)
  onRoom<{ kind: DrawHintKind }>(
    socket,
    'draw.hint',
    {
      allowedStates: ['DRAW'],
      parse: (raw) => {
        const kind = parseObject(raw)?.kind;
        return isDrawHintKind(kind) ? { kind } : null;
      },
    },
    ({ socket: s, room, session, payload }) => drawReply(s, drawHint(room, session.accountId, payload.kind)),
  );

  // ── ★★ R134 B-0 — 검사용 단계 넘기기(MINIGAME_TEST_STEP=1 인 검사 서버에서만 · 방장) — 실 서버에서는 아무 일도 하지 않는다
  if (config.tuning.minigameTestStep) {
    // ★★★ R139 2-B — 라이어도(검사 서버 · 방장)
    // ★ R184 — 다음 문제들을 대본대로(scripts/r184-live.mjs)
    onRoom<{ rounds: LiarTestRound[] }>(socket, 'liar.testRounds', { requireHost: true, parse: (raw) => { const l = parseObject(raw)?.rounds; return Array.isArray(l) ? { rounds: l as LiarTestRound[] } : null; } }, ({ room, payload }) => liarTestRounds(room, payload.rounds));
    onRoom(socket, 'liar.testStep', { requireHost: true, allowedStates: ['LIAR'] }, ({ room }) => liarTestStep(room));
    // ★★★ R139 2-D — 캐치 검사 길(차례 · 단계 넘기기 · 가장 긴 제시어)
    onRoom(socket, 'draw.testStep', { requireHost: true, allowedStates: ['DRAW'] }, ({ room }) => drawTestStep(room));
    // ★★★ R179 — 가짜 머리의 고장 · 시킬 행동(가짜 머리가 아니면 아무 일도 없다) · 머리가 받은 것
    onRoom<FakeMode>(socket, 'draw.testBot', { requireHost: true, parse: (raw) => parseObject(raw) as FakeMode | null }, ({ room, payload }) => setFakeMode(room.id, payload));
    onRoom(socket, 'draw.testBotSeen', { requireHost: true }, ({ socket: s, room }) => void s.emit('draw.testBotSeen', { seen: fakeSeen(room.id) }));
    onRoom<{ word: string }>(socket, 'draw.testWord', { requireHost: true, allowedStates: ['DRAW'], parse: (raw) => { const w = parseString(parseObject(raw)?.word, 1, 40); return w === null ? null : { word: w }; } }, ({ socket: s, room, payload }) => void s.emit('draw.testWord', { ok: drawTestWord(room, payload.word) }));
    onRoom(socket, 'draw.testLongWord', { requireHost: true, allowedStates: ['DRAW'] }, ({ room }) => drawTestLongWord(room));
    onRoom<{ target: string }>(socket, 'draw.testNextDrawer', { requireHost: true, allowedStates: ['DRAW'], parse: (raw) => { const t = parseString(parseObject(raw)?.target, 1, 32); return t === null ? null : { target: t }; } }, ({ room, payload }) => drawTestNextDrawer(room, payload.target));
    onRoom<{ target: string }>(socket, 'liar.testNextLiar', { requireHost: true, allowedStates: ['LIAR'], parse: (raw) => { const t = parseString(parseObject(raw)?.target, 1, 32); return t === null ? null : { target: t }; } }, ({ room, payload }) => liarTestNextLiar(room, payload.target));
    // ★★★ R142 C — 검사 서버: 다음 판 설명 순서 맨 앞(내 설명 차례를 확실히 만난다)
    onRoom<{ target: string }>(socket, 'liar.testFirstSpeaker', { requireHost: true, allowedStates: ['LIAR'], parse: (raw) => { const t = parseString(parseObject(raw)?.target, 1, 32); return t === null ? null : { target: t }; } }, ({ room, payload }) => liarTestFirstSpeaker(room, payload.target));
    onRoom(socket, 'minigame.testStep', { requireHost: true, allowedStates: ['MINIGAME'] }, ({ room }) => {
      testStepMinigame(room);
    });
    // ★★★ R141 E — 블랙잭 패 정하기(검사 서버 · 방장 · 판 중)
    const cards = (v: unknown) => (Array.isArray(v) && v.length <= 60 && v.every((c) => typeof c === 'string' && /^(A|[2-9]|10|J|Q|K)[SHDC]$/.test(c)) ? (v as string[]) : null);
    onRoom<{ dealer: string[]; hands: string[][]; deck: string[]; status?: string[] }>(socket, 'minigame.testBlackjack', {
      requireHost: true,
      allowedStates: ['MINIGAME'],
      parse: (raw) => {
        const o = parseObject(raw);
        const dealer = cards(o?.dealer);
        const deck = cards(o?.deck);
        const hands = Array.isArray(o?.hands) ? (o.hands as unknown[]).map(cards) : null;
        if (!dealer || !deck || !hands || hands.some((h) => h === null)) return null;
        const status = Array.isArray(o?.status) && (o.status as unknown[]).every((s) => ['playing', 'stand', 'bust', 'blackjack'].includes(String(s))) ? (o.status as string[]) : undefined;
        return { dealer, deck, hands: hands as string[][], status };
      },
    }, ({ room, payload }) => {
      testSetBlackjack(room, payload);
    });
  }

  // ── ★★★ R139 1-B — 로비 "미니게임 골라 하기"(연습 · minigame.practice)는 지웠다(찬종 12-04 "퀴즈 사이에만") — 받는 길이 없다

  // ── ★★ 재개 (T23). **방장만.** 자동 재개는 없다 (Q-30 확정)
  onRoom(
    socket,
    'game.resume',
    { requireHost: true, allowedStates: ['PAUSED'] },
    ({ socket: s, room }) => {
      const r = resumeGame(room);
      if (r.ok) return;
      switch (r.reason) {
        case 'no_active':
          sayError(s, 'INVALID_STATE', '접속 중인 참가자가 없습니다.');
          return;
        case 'not_paused':
          sayError(s, 'INVALID_STATE', '일시정지 상태가 아닙니다.');
          return;
        default:
          sayError(s, 'INTERNAL', '재개할 게임 상태를 찾지 못했습니다.');
      }
    },
  );

  // ── 로비로 (guide 38절 / T31) — 설정을 바꿀 수 있게 로비로 간다
  onRoom(
    socket,
    'game.toLobby',
    { requireHost: true, allowedStates: ['GAME_RESULT'] },
    ({ room }) => {
      returnToLobby(room);
    },
  );

  // ── ★★ 다시 하기 (T30 — R035 Q-31·Q-48 개정 / D-162)
  //   ★ 건우: "'다시 하기' 는 현재 세팅 그대로 5초 후 바로 시작되어야 맞다."
  //   ★ 순서: 로비로 정리(접속 종료자 자리 반환 · 점수 초기화 · 설정 복원) → **곧바로** 5초 카운트다운(T01).
  //     ★ 참가자 = 그 순간 접속 중인 사람 (returnToLobby 가 접속 종료자를 뺀다. 결과 화면에 새로 들어온 사람은 포함)
  //   ★ 문제가 부족하거나 시작할 수 없으면 로비에 남기고 **방 전체에** 이유를 알린다.
  onRoom(
    socket,
    'game.again',
    { requireHost: true, allowedStates: ['GAME_RESULT'] },
    async ({ socket: s, room }) => {
      returnToLobby(room);
      const r = await requestStart(room);
      if (r.ok) return;
      if (r.reason === 'points') {
        sayError(s, 'BAD_REQUEST', r.message);
      } else if (r.reason === 'not_enough') {
        emitRoom(room, 'error', {
          code: 'NOT_ENOUGH_QUESTIONS',
          message: `다시 하기를 시작하지 못했습니다. ${notEnoughMessage(r.available, r.wanted)}`,
          detail: null,
        });
      } else if (r.reason === 'nickname') {
        emitRoom(room, 'error', { code: 'NICKNAME_CHANGE_REQUIRED', message: nicknameBlockMessage(r.nicknames), detail: r.nicknames.join(',') });
      } else if (r.reason === 'settings') {
        // ★ R079 — 팀이 비었다 등 이유를 그대로 (접속 종료자가 빠져 한 팀이 빌 수 있다)
        emitRoom(room, 'error', { code: 'BAD_REQUEST', message: `다시 하기를 시작하지 못했습니다. ${r.message}`, detail: 'settings' });
      } else if (r.reason !== 'busy' && r.reason !== 'invalid_state') {
        emitRoom(room, 'error', {
          code: 'INVALID_STATE',
          message: '다시 하기를 시작하지 못했습니다. 로비에서 다시 시작해 주세요.',
          detail: r.reason,
        });
      }
    },
  );

  // ── ★★★ R041 — 강퇴 · 차단 (방장). 옛 "접속 종료자 내보내기"(Q-15)는 강퇴에 합쳤다 (host.kickDisconnected 는 같은 처리)
  //   · 강퇴 = 이 방에서 내보낸다. 링크로 다시 들어올 수 있다
  //   · 차단 = 내보내고, 이 방이 살아 있는 동안 다시 못 들어온다 (room.bannedAccountIds)
  //   · 게임 중이면 판에서 빠진다 → 순위(결과)는 방의 참여자 목록으로 계산하므로 순위에서도 빠진다.
  //     이미 남은 경험 기록 · game_players 행은 그대로 둔다 (Q-48).
  //   · 인원이 바뀌면 경험자 집합 · 스킵 투표(분자·분모)를 **바로** 다시 계산한다
  //   · 자기 자신은 안 된다. 방장만 (requireHost)
  const kick = (s: Socket, room: Room, accountId: string, ban: boolean, me: string) => {
    const target = room.players.get(accountId);
    if (!target) {
      sayError(s, 'BAD_REQUEST', '대상을 찾을 수 없습니다.');
      return;
    }
    if (accountId === me) {
      sayError(s, 'BAD_REQUEST', '자기 자신은 내보낼 수 없습니다.');
      return;
    }
    // ★★ R046 — 강퇴 · 차단도 나가기와 같은 한 경로 (즉시 빠짐 · 0점부터)
    ejectPlayer(room, accountId, ban ? 'ban' : 'kick');
  };
  const parseKick = (raw: unknown) => {
    const obj = parseObject(raw);
    if (!obj) return null;
    const accountId = parseString(obj.accountId, 1, 32);
    if (accountId === null) return null;
    return { accountId, ban: obj.ban === true };
  };
  onRoom<{ accountId: string; ban: boolean }>(
    socket,
    'host.kick',
    { requireHost: true, parse: parseKick },
    ({ socket: s, room, session, payload }) => kick(s, room, payload.accountId, payload.ban, session.accountId),
  );
  // ── ★★ R042 — 방장 넘기기 (강퇴/차단 팝업의 세 번째 갈래). 접속 중인 다른 사람에게만. 어느 상태에서나
  onRoom<{ accountId: string }>(
    socket,
    'host.transfer',
    {
      requireHost: true,
      parse: (raw) => {
        const obj = parseObject(raw);
        if (!obj) return null;
        const accountId = parseString(obj.accountId, 1, 32);
        return accountId === null ? null : { accountId };
      },
    },
    ({ socket: s, room, session, payload }) => {
      const target = room.players.get(payload.accountId);
      if (!target || payload.accountId === session.accountId) {
        sayError(s, 'BAD_REQUEST', '넘겨받을 사람을 찾을 수 없습니다.');
        return;
      }
      if (!target.connected) {
        sayError(s, 'INVALID_STATE', '접속 중인 사람에게만 방장을 넘길 수 있습니다.');
        return;
      }
      transferHost(room, target, 'handover');
    },
  );
  // ★ 옛 이름 (Q-15) — 접속 종료자 내보내기. 이제 강퇴와 같은 처리다 (접속 중인 사람도 된다)
  onRoom<{ accountId: string; ban: boolean }>(
    socket,
    'host.kickDisconnected',
    { requireHost: true, parse: parseKick },
    ({ socket: s, room, session, payload }) => kick(s, room, payload.accountId, false, session.accountId),
  );
}

/**
 * 결과 화면 → 로비 (T30 / T31).
 *
 * ★ 직전 게임 설정값만 복원한다. **자동으로 시작하지 않는다** (guide 38절 / Q-31).
 * ★★ 경험 기록은 초기화하지 않는다. 장기 자산이다 (guide 26절).
 * ★ 접속 종료자의 슬롯을 이 시점에 반환한다 (01-GAME-RULES 13장).
 */
function returnToLobby(room: NonNullable<ReturnType<typeof getRoom>>): void {
  // ★ 접속 종료자를 내보낸다. 게임 중에는 슬롯을 유지했고 지금이 반환 시점이다
  const removed: string[] = [];
  for (const p of [...room.players.values()]) {
    if (!p.connected) {
      removePlayer(room, p.accountId);
      removed.push(p.nickname);
      // ★ R046 — 빠진 것은 채팅에 남긴다 (나간 것과 같은 문구)
      broadcastSystem(room, `${p.nickname} 님이 나갔습니다.`);
    }
  }
  // ★ R046 — 게임이 끝났다 → 끊겨서 빠진 사람의 점수 기억도 끝 (다음 게임은 모두 0점부터)
  room.departedScores.clear();

  room.state = 'LOBBY';
  room.settingsLocked = false;
  room.countdownEndsAt = null;
  room.game = null;
  room.currentQuestion = null;
  room.result = null;
  room.chatTimestamps.clear();
  room.chatLocks?.clear();
  room.emojiTimestamps?.clear();
  room.emojiLocks?.clear();
  room.specialTimestamps?.clear();
  room.specialLocks?.clear();
  // ★ 점수만 초기화한다. 경험 기록은 DB 에 있고 건드리지 않는다
  for (const p of room.players.values()) p.score = 0;
  // ★ 직전 설정 복원 (Q-31)
  if (room.lastGameSettings) room.settings = { ...room.lastGameSettings };

  console.log(
    `[game] ${room.id} 로비로 복귀` +
      (removed.length > 0 ? ` (접속 종료자 ${removed.length}명 슬롯 반환)` : ''),
  );

  if (removed.length > 0) {
    broadcastSystem(room, `접속이 끊긴 ${removed.join(', ')} 님의 자리를 반환했습니다.`);
  }
  broadcastSystem(room, '── 로비 ──');
  emitRoom(room, 'game.returnedToLobby', {
    state: room.state,
    settings: { ...room.settings },
    settingsLocked: false,
    players: playerViews(room),
    activeCount: activeCount(room),
  });
  // ★ R178 — 게임 중에 방장 · 설정이 바뀌었으면 봇은 여기서 나간다(다시 하기도 이 길을 지난다)
  settleBot(room);
  // ★ 경험 기록이 늘었으므로 경험률과 출제 가능 수를 다시 계산한다
  void refreshLobbyInfo(room);
}

// -----------------------------------------------------------------------------
/** ★★★ R079 — 팀을 바꿀 수 없는 이유(없으면 null): 팀전 꺼짐 · 판 중 */
function teamChangeBlock(room: Room): string | null {
  if (!teamActive(room.settings)) return '팀전이 꺼져 있어요.';
  if (room.state !== 'LOBBY' && room.state !== 'COUNTDOWN') return '팀은 로비에서만 바꿀 수 있어요.';
  return null;
}

/** ★★★ R079 — 자동 배정(joinOrder 번갈아 · 블루부터) */
function applyAutoTeams(room: Room): void {
  const assigned = autoAssignTeams([...room.players.values()]);
  for (const p of room.players.values()) p.team = assigned.get(p.accountId) ?? null;
}

function playerViews(room: ReturnType<typeof getRoom> & object) {
  const now = Date.now();
  return [...room.players.values()]
    .sort((a, b) => a.joinOrder - b.joinOrder)
    .map((p) => toPlayerView(room, p, now));
}

/**
 * ★ 중간 참가자의 경험 기록을 불러 게임 상태에 합친다.
 *
 * ★★ 이 함수는 await 를 포함한다. **그래서 판정 블록이 아닌 곳에서만 부른다.**
 *   ★ 입장 처리는 판정 블록이 아니므로 허용된다 (04-PROTOCOL 3장의 1~5 와 같다).
 *
 * ★ 로드가 끝나기 전에 문제가 시작될 수 있다. 그 경우 그 문제 하나는
 *   이 사람의 경험 여부가 반영되지 않는다.
 *   ★ 그것을 감수한다 — 근거: 대안은 입장을 await 뒤로 미루는 것인데,
 *     그러면 입장 자체가 DB 지연만큼 늦어지고 스냅샷도 그만큼 늦게 간다.
 *   ★ 로드가 끝나면 현재 문제의 경험자 집합을 갱신하고 다시 알린다.
 */
async function onMidgameJoin(
  room: NonNullable<ReturnType<typeof getRoom>>,
  player: { accountId: string; colorIndex: number; team?: Team | null },
): Promise<void> {
  const game = room.game;
  if (!game) return;
  try {
    if (game.gameId) {
      await insertMidgamePlayer({
        gameId: game.gameId,
        accountId: player.accountId,
        colorIndex: player.colorIndex,
        team: teamActive(room.settings) ? (player.team ?? null) : null,
      });
    }
    // ★★★ R174 — 노래 판이면 노래 들은 기록('song|<id>' — 시작 때와 같은 키)을 불러온다: 다음 곡은 그때그때 고르므로(pickNextSong) 이 뒤에 고르는 곡부터 이 사람까지 합쳐 "안 들어 본 곡 먼저"가 된다.
    //   이 판의 참가자 기록(minigame_players)에도 넣는다 — 시작 명단만 있어 도중 입장자의 최종 순위가 남지 않았다.
    if (game.song) joinSongRun(game.song, { accountId: player.accountId, device: deviceOf(player.accountId), colorIndex: player.colorIndex });
    // ★★★ R176 — 캐치마인드 · 라이어도 같은 길: 본 제시어('draw|<id>' · 'liar|<id>')는 그 판의 목록(run.experienced)에 있다. 옛 코드는 퀴즈 기록만 불러 제시어 고르기가 시작 명단만 봤다.
    //   제시어는 판(그림)마다 그때 고르고 미리 골라 둔 것이 없어, 합치기만 하면 다음 고르기([다른 제시어] 포함)부터 바로 된다.
    const topicRun = game.draw ?? game.liar;
    const loaded = game.song || topicRun ? await loadAllItemExperiences([player.accountId]) : await loadExperienced([player.accountId]);
    const set = loaded.get(player.accountId) ?? new Set<string>();
    // ★ R052 — 퀴즈류 미니게임 경험도 (다음 미니게임 문항 선정에 쓴다)
    const mq = game.minigameQuiz;
    if (mq && !mq.experienced.has(player.accountId)) {
      const mexp = await loadAllItemExperiences([player.accountId]);
      if (room.game === game) mq.experienced.set(player.accountId, mexp.get(player.accountId) ?? new Set());
    }
    // ★ await 뒤 재확인. 그 사이 게임이 끝났거나 사람이 나갔을 수 있다
    if (room.game !== game) return;
    if (!room.players.has(player.accountId)) return;
    // ★★★ R174 — 덮지 않고 합친다: 불러오는 사이(또는 나갔다 오기 전에) 이 판에서 보고 들은 것이 메모리에만 있을 수 있다
    const seenMap = topicRun ? topicRun.experienced : game.experienced;
    for (const k of seenMap.get(player.accountId) ?? []) set.add(k);
    seenMap.set(player.accountId, set);

    // ★ 현재 문제의 경험자 집합을 갱신한다
    const q = room.currentQuestion;
    if (q && set.has(q.questionId)) {
      q.experiencedAccountIds.add(player.accountId);
      broadcastExperiencedUpdated(room);
    }
    // ★★ 정답 공개 구간에 들어온 사람도 그 문제의 경험 기록을 남긴다 (01-GAME-RULES 12장 · R035 에서 구현 — D-168)
    recordResolvedWitness(room, player.accountId);
  } catch (err) {
    logErr(`[room] ★ 중간 참가자 경험 기록 로드 실패:`, err);
  }
}

/**
 * ★★ 정답 공개 구간(QUESTION_RESOLVED)에 입장·재접속한 사람의 경험 기록 (01-GAME-RULES 12장 "공개 구간에 입장한 사람도 기록")
 *
 * ★ R035 확인 (원칙 7) — 규칙 문서에는 있었지만 코드는 **정답이 공개되는 순간 접속 중인 사람만** 기록했다.
 *   정답 공개가 8초로 길어지며 차이가 커져 여기서 구현했다 (D-168).
 * ★ 메모리(다음 문제 선정)와 DB 를 함께 갱신한다. 이미 기록이 있으면 아무 일도 없다.
 * ★ 동기 부분만 판정 경로에 닿는다 — DB 쓰기는 기다리지 않는다.
 */
function recordResolvedWitness(room: NonNullable<ReturnType<typeof getRoom>>, accountId: string): void {
  const game = room.game;
  // ★★★ R176 — 캐치마인드 정답 알림 · 라이어 공개 중이면 그 제시어(각 엔진이 단계를 본다)
  if (game?.draw) return drawWitness(room, accountId);
  if (game?.liar) return liarWitness(room, accountId);
  const q = room.currentQuestion;
  if (!game || !q || room.state !== 'QUESTION_RESOLVED' || !q.resolved) return;
  // ★ 중단(정답 미공개)된 문제는 기록하지 않는다 (Q-47)
  if (game.resolution?.reason === 'aborted') return;
  let set = game.experienced.get(accountId);
  if (!set) {
    set = new Set();
    game.experienced.set(accountId, set);
  }
  // ★★★ R174 — 노래는 키 · 표가 다르다(옛 코드는 곡 번호를 퀴즈 경험 표에 넣으려다 실패했다)
  const key = q.song ? `song|${q.questionId}` : q.questionId;
  if (set.has(key)) return;
  set.add(key);
  if (q.song) {
    if (game.song) recordSongWitness(game.song, accountId, q.questionId);
    return;
  }
  if (game.gameId) {
    void recordExperiences({ accountIds: [accountId], questionId: q.questionId, gameId: game.gameId }).catch((err) =>
      logErr('[room] ★ 공개 구간 입장자 경험 기록 실패:', err),
    );
  }
}

/** 소켓을 방에 붙이고 스냅샷을 보낸다 */
function attachToRoom(
  socket: Socket,
  roomId: string,
  reason: 'join' | 'reconnect',
): boolean {
  const data = socket.data as SocketData;
  const session = data.session;
  if (!session) {
    sendError(socket, 'UNAUTHENTICATED');
    return false;
  }
  // ★★★ R118 — 솔로 중에는 새로 들어가지 않는다(빠른 입장 · 친구 초대 등 모든 길 · 이미 그 방 사람의 다시 붙음은 통과)
  if (reason === 'join' && (soloRunning(session.accountId) || drawSoloRunning(session.accountId)) && !getRoom(roomId)?.players.has(session.accountId)) {
    sayError(socket, 'ALREADY_HAS_ROOM', SOLO_BUSY); // ★★★ R125 B2
    return false;
  }
  const room = getRoom(roomId);
  if (!room) {
    sendError(socket, 'ROOM_NOT_FOUND');
    return false;
  }
  // ★★★ R162 — 이 방에서 차단된 손님의 IP 로 새 손님이 오면 막는다(쿠키를 지우고 다시 오는 길 · 모든 들어오는 길 — 목록 · 코드 · 빠른 입장 · 초대)
  if (reason === 'join' && session.isGuest && session.ip && room.bannedGuestIps?.has(session.ip) && !room.players.has(session.accountId)) {
    sayError(socket, 'BANNED', '이 방에서 차단되어 들어갈 수 없습니다.');
    return false;
  }

  // ★ R046 — "접속 끊김" 이 보이던 사람이 돌아왔나 (5초 표시 유예를 넘겼다) → 채팅에 "다시 들어왔습니다"
  const before = room.players.get(session.accountId);
  const wasShownAway = Boolean(before && !before.connected && before.disconnectedAt !== null && Date.now() - before.disconnectedAt >= RULES.DISCONNECT_DISPLAY_GRACE_MS);
  const added = addPlayer(room, session.accountId, session.nickname, socket.id, session.avatarV, { isGuest: session.isGuest === true, guestColor: session.guestColor ?? null, ip: session.ip }, session.isFriend === true);
  if (!added.ok) {
    // ★ R116 — 공방 방은 정원을 알린다(옛 글 "(최대 10명)" 은 공방 방에서 틀린 말이다)
    if (room.maxPlayers !== undefined) sendError(socket, 'ROOM_FULL', null, `방이 가득 찼어요. (정원 ${room.maxPlayers}명)`);
    else sendError(socket, 'ROOM_FULL');
    return false;
  }
  // ★★ R046 — 끊겨서(타의) 빠졌던 사람이 **같은 게임**에 돌아왔다 → 점수를 되살린다 (건우 확정)
  let restored = false;
  if (!added.rejoined) {
    const saved = room.departedScores.get(session.accountId);
    if (saved && room.game && saved.gameId === room.game.gameId && isInGame(room)) {
      added.player.score = saved.score;
      // ★ R079 — 같은 판에 돌아오면 팀도 그대로(적은 팀 배정을 덮는다)
      if (teamActive(room.settings) && saved.team) added.player.team = saved.team;
      restored = true;
    }
    room.departedScores.delete(session.accountId);
  }

  data.roomId = roomId;
  void socket.join(ioRoomName(roomId));

  // ★ 방장이 돌아왔으면 유예를 해제한다. 단 이미 이전되었다면 돌려주지 않는다 (Q-15).
  if (room.hostAccountId === session.accountId) room.hostGraceUntil = null;

  // ★★★ R174 — 캐치마인드는 들어온 순간부터 지금 그림을 맞힌다(스냅샷보다 먼저 — 화면이 처음부터 참가자)
  drawJoin(room, session.accountId);

  socket.emit('room.state', buildSnapshot(room, session.accountId, reason, currentSeq()));

  if (added.rejoined) {
    emitRoom(room, 'room.connectionChanged', {
      accountId: session.accountId,
      connected: true,
      activeCount: activeCount(room),
    });
    // ★★ 정답이 공개되던 순간 끊겨 있었다가 공개 구간에 돌아왔다 — 정답을 본다 (D-168)
    recordResolvedWitness(room, session.accountId);
    // ★ R040 — 다시 들어왔더니 닉네임·사진이 바뀌어 있다 → 다른 사람 화면의 참여자 목록도 고친다 (옛 긴 닉네임 안내 등)
    if (added.profileChanged) broadcastPlayers(room);
    if (wasShownAway) broadcastSystem(room, `${session.nickname} 님이 다시 들어왔습니다.`);
  } else {
    broadcastSystem(room, restored ? `${session.nickname} 님이 다시 들어왔습니다. (점수 ${added.player.score}점 이어서)` : `${session.nickname} 님이 입장했습니다.`);
    emitRoom(room, 'room.playerJoined', {
      player: toPlayerView(room, added.player),
      players: playerViews(room),
      activeCount: activeCount(room),
    });
    // ★★ 중간 참가 (guide 32절 / 01-GAME-RULES 13장)
    //   ★ 시작 점수는 0. ★★★ R174 — 퀴즈 · 노래 · 캐치마인드는 **지금 나와 있는 문제부터** 맞히고 점수를 얻는다 ·
    //     미니게임은 지금 미니게임만 · 라이어는 지금 판만 구경하고 그다음부터(docs/01 §13 표).
    //   ★ 경험 기록을 불러 게임 상태에 합친다 — 그러지 않으면 이 사람이
    //     이미 경험한 문제가 "미경험" 으로 취급되어 선정에 잘못 반영된다.
    if (room.game) void onMidgameJoin(room, added.player);
  }

  // ★ 스킵 임계값은 인원에 따라 바뀐다. 입장 즉시 재평가한다 (04-PROTOCOL 4장).
  //   ★ 입장으로 임계값이 올라가는 경우가 대부분이지만, 이미 도달한 상태가 될 수도 있다
  if (room.currentQuestion && room.state === 'QUESTION_ACTIVE') {
    evaluateSkip(room);
    broadcastSkipVotes(room);
  }

  // ★★ PAUSED 중이면 복귀 현황을 갱신한다.
  //   ★★★ **여기서 자동으로 재개하지 않는다.** 방장이 눌러야 한다 (Q-30 확정).
  //     ★ 근거: 자동 재개면 먼저 들어온 한 명 때문에, 나머지가 새 URL 을 입력하는
  //       동안 문제가 소모된다. ★ 터널이 끊겨 새 링크를 뿌리면 정확히 그 상황이다.
  if (room.paused) broadcastPauseStatus(room);

  // ★ 참가자 집합이 바뀌면 경험률과 출제 가능 수를 다시 계산한다 (Q-12 / Q-21).
  //   ★ 재접속(rejoined)에서도 부른다. 그 사람 화면에는 값이 없기 때문이다.
  //     스냅샷에 캐시된 값이 실려 가지만, 그 방의 첫 입장이면 캐시 자체가 없다.
  //   ★ 주기 갱신이 아니라 이벤트 갱신이다. 타이머로 DB를 깨우지 않는다.
  void refreshLobbyInfo(room);
  refreshBotSettingsIfStale(); // ★ R178
  return true;
}

/** 게임이 진행 중인 상태 (카운트다운 · 문제 · 정답 공개 · 일시정지) */
function isInGame(room: Room): boolean {
  return room.state === 'COUNTDOWN' || room.state === 'QUESTION_ACTIVE' || room.state === 'QUESTION_RESOLVED' || room.state === 'PAUSED' || room.state === 'MINIGAME' || room.state === 'LIAR' || room.state === 'DRAW';
}

/** 빠지는 까닭 — 자의(left) · 타의 끊김 60초(timeout) · 강퇴(kick) · 차단(ban) */
export type EjectReason = 'left' | 'timeout' | 'kick' | 'ban';

/**
 * ★★★ R046 (건우 확정 — Q-15 · Q-82 개정) — 방에서 **즉시** 뺀다. 나가기 · 다른 방으로 옮기기 · 강퇴 · 차단 · 끊김 60초가 모두 이 한 경로다.
 *
 *   건우: "어쨌든 세션에서 나가게 된 사람은 남기지 말고, 나간 것과 동일한 효과로 제외시키자."
 *   → 자리 반환 · 순위(결과는 방 참여자로 계산)에서 빠짐 · 스킵 표 · 경험자 집합 · 출제 가능 수 · 인원을 **바로** 다시 계산한다.
 *
 *   ┌──────────────────────────┬─────────────────────────────────────┬─────────────────────┐
 *   │ 자의 — 나가기 · 옮기기   │ 즉시 빠진다                          │ 다시 오면 0점부터   │
 *   │ 강퇴 · 차단               │ 즉시 빠진다 (차단은 다시 못 온다)     │ 0점부터 / —         │
 *   │ 타의 — 끊김 60초 (tick)   │ 60초가 지나면 빠진다                  │ 같은 게임이면 점수 이어서 │
 *   └──────────────────────────┴─────────────────────────────────────┴─────────────────────┘
 *   ★ 방장이면 먼저 넘긴다(가장 먼저 들어온 접속자). ★ 자의로 나가는데 게임 중이고 나 말고 접속자가 없으면 즉시 방 폭파(Q-82).
 *   ★ 방이 비면 정리한다. ★ 채팅: 나감 · 60초 = "○○ 님이 나갔습니다." / 강퇴 · 차단 = "○○ 님을 내보냈습니다 / 차단했습니다."
 *   ★ game_players 행 · 이미 남은 경험 기록은 그대로 둔다 (Q-48).
 */
export function ejectPlayer(room: Room, accountId: string, reason: EjectReason): void {
  const target = room.players.get(accountId);
  if (!target) return;
  const inGame = isInGame(room);
  const othersActive = [...room.players.values()].some((p) => p.accountId !== accountId && p.connected);

  // ★ 방장이면 넘길 사람을 먼저 정해 둔다 (넘기는 것은 "나갔습니다" 다음 — 채팅 순서가 자연스럽게)
  const nextHost = room.hostAccountId === accountId ? nextHostCandidate(room, accountId) : null;

  // ★ 점수 되살림은 **타의(끊김)로 빠진 사람이 같은 게임에 돌아올 때만** (건우 확정). 그 밖에는 지운다(0점부터)
  if (reason === 'timeout' && inGame && room.game) room.departedScores.set(accountId, { gameId: room.game.gameId, score: target.score, team: target.team });
  else room.departedScores.delete(accountId);
  if (reason === 'ban') {
    room.bannedAccountIds.add(accountId);
    // ★★★ R162 — 손님이면 IP 도(쿠키를 지우고 새 손님으로 다시 오는 길) · 회원은 계정만(지금 그대로)
    if (target.isGuest && target.guestIp) (room.bannedGuestIps ??= new Set()).add(target.guestIp);
  }

  // 당사자 화면 — 아직 붙어 있으면 방에서 떼고 알린다
  if (target.socketId) {
    if (reason === 'kick' || reason === 'ban') emitToSocket(target.socketId, 'room.kicked', { roomId: room.id, banned: reason === 'ban' });
    else emitToSocket(target.socketId, 'room.left', { roomId: room.id });
    leaveIoRoom(target.socketId, room.id);
  }
  removePlayer(room, accountId);

  // ★ 방이 비었다 · ★★ Q-82 — 자의로 나간 사람이 게임 중 마지막 접속자였다 → 즉시 폭파 (PAUSED 로 가지 않는다)
  if (room.players.size === 0 || (reason === 'left' && inGame && !othersActive)) {
    if (room.state === 'QUESTION_ACTIVE') abortQuestionSync(room);
    destroyRoom(room.id, 'abandoned', room.players.size === 0 ? '마지막 참가자 퇴장' : '★ 마지막 접속자가 나가기를 눌렀다 (Q-82)');
    return;
  }

  broadcastSystem(
    room,
    reason === 'kick' ? `${target.nickname} 님을 내보냈습니다.` : reason === 'ban' ? `${target.nickname} 님을 차단했습니다.` : `${target.nickname} 님이 나갔습니다.`,
  );
  if (nextHost) transferHost(room, nextHost, reason === 'timeout' ? 'grace' : 'left');
  // ★★ R123 (찬종) — 팀전 판 중 한 명만 남으면 끝낸다(2명 이상이면 계속 · 결과 화면은 판 끝 처리와 같다)
  if (inGame && room.game && teamActive(room.settings) && room.players.size === 1) {
    emitRoom(room, 'room.playerLeft', { accountId, players: playerViews(room), activeCount: activeCount(room) });
    broadcastSystem(room, TEAM_SOLO_END);
    endGameNow(room, TEAM_SOLO_END);
    console.log(`[room] ${room.id} 팀전 혼자 남음 — 게임 끝`);
    return;
  }
  emitRoom(room, 'room.playerLeft', {
    accountId,
    players: playerViews(room),
    activeCount: activeCount(room),
  });
  if (room.currentQuestion) {
    room.currentQuestion.skipVotes.delete(accountId);
    room.currentQuestion.experiencedAccountIds.delete(accountId);
    broadcastExperiencedUpdated(room);
    evaluateSkip(room);
    broadcastSkipVotes(room);
  }
  if (inGame && !pauseIfNoActive(room, Date.now())) broadcastPauseStatus(room);
  // 참가자가 줄면 출제 가능 수가 바뀔 수 있다 (전원 경험 문제)
  void refreshLobbyInfo(room);
  console.log(`[room] ${room.id} ${reason === 'timeout' ? '끊김 60초 — ' : ''}빠짐 (${reason}) ${accountId}`);
}

/**
 * ★★ R123 — 판을 지금 끝낸다(방장 강제 종료 · 팀전 혼자 남음이 같이 쓴다 — 옛 host.forceEnd 몸통 그대로).
 *   미니게임 중: 미니게임을 닫고(보상 없음 — final 전이면) 게임을 끝낸다.
 *   정답을 공개하지 않은 문제는 중단 기록(T11 / T13) · 마지막 문제 공개 중이면 completed(D-163).
 */
export function endGameNow(room: Room, note: string): void {
  if (room.state === 'MINIGAME') {
    stopMinigame(room);
    if (!room.game) return;
    finishGame(room, 'force_ended', note);
    return;
  }
  if (!room.game) return;
  const pausedFrom = room.paused?.pausedFrom;
  if (room.state === 'QUESTION_ACTIVE' || pausedFrom === 'QUESTION_ACTIVE') {
    abortQuestionSync(room);
  }
  const resolvedPhase = room.state === 'QUESTION_RESOLVED' || pausedFrom === 'QUESTION_RESOLVED';
  const cur = room.currentQuestion;
  const lastDone = resolvedPhase && cur !== null && cur.resolved && cur.index >= room.game.totalQuestions;
  room.paused = null;
  if (lastDone) finishGame(room, 'completed', null);
  else finishGame(room, 'force_ended', note);
}

/**
 * 방 나가기 (자의 — 나가기 버튼 · 다른 방으로 옮기기).
 *
 * ★★★ R046 — 즉시 빠진다(ejectPlayer). 옛 코드는 게임 중 나가기를 **끊김과 똑같이**(Q-15 · 슬롯 유지) 처리해
 *   방 소속(accountRoom)이 남았다 → 새 방 만들기 · 다른 방 들어가기 · 초대 수락이 "이미 방이 있다" 로 막혔고,
 *   채팅에도 아무것도 남지 않았다 (건우 버그 — 코드로 확인).
 */
function leaveRoom(socket: Socket, roomId: string, accountId: string): void {
  const data = socket.data as SocketData;
  data.roomId = undefined;
  void socket.leave(ioRoomName(roomId));
  const room = getRoom(roomId);
  if (!room || !room.players.has(accountId)) {
    socket.emit('room.left', { roomId });
    return;
  }
  ejectPlayer(room, accountId, 'left');
}
