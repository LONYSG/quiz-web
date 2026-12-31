// =============================================================================
// room.state 스냅샷
//
// ★ 중간 참가 / 재접속 / resync 가 같은 페이로드를 쓴다 (R003 3-4).
//   중간 참가자에게 필요한 항목은 재접속자에게 필요한 항목의 부분집합이고,
//   두 경우의 차이(점수가 0인가, 색상이 새로 배정되는가)는 서버가 스냅샷을 만들 때
//   이미 값으로 정해진다. reason 필드로만 구분한다.
//
// ★ Phase 3 (R014) 에서 question / resolution / skip / result 가 채워졌다.
//   ★ 구조를 Phase 1 에 미리 확정해 둔 덕분에 필드만 채우면 되었다.
//
// ★ 스냅샷 생성 시 절대 지켜야 할 것 (Phase 3~6에서)
//   · 힌트는 남은 시간이 10초 이하일 때만 넣는다.
//     빼먹으면 재접속만으로 힌트를 미리 보는 우회로가 생긴다
//   · 정답 문자열을 QUESTION_ACTIVE 스냅샷에 절대 넣지 않는다
//   · 과거 채팅의 마스킹을 재계산하지 않는다. chat 버퍼에 저장된 값을 그대로 쓴다
// =============================================================================

import { hiddenFor } from '../site.js';
import { config } from '../config.js';
import { beltBareOf, beltOf } from '../solo/belts.js';
import { RULES, roomKindOf, skipThreshold, type RoomKind, teamActive } from '@quiz/shared';
import type { QuestionResolution, RoomState } from '@quiz/shared';
import { activeCount, deviceOf } from './registry.js';
import { botViewFor } from './bot.js';
import { minigameView } from '../minigame/engine.js';
import { liarView } from '../liar/engine.js';
import { drawView } from '../draw/engine.js';
import { songResolvedView } from '../song/mode.js';
import { videoRevealView, type VideoRevealView } from '../db/videos.js';
import type { CurrentQuestion, ExperienceRate, GameResultData, Player, Room } from './types.js';

export type SnapshotReason = 'join' | 'reconnect' | 'resync';

export interface PlayerView {
  accountId: string;
  nickname: string;
  colorIndex: number;
  /** ★ 표시용. 끊긴 뒤 5초가 지나야 false 가 된다 (Q-15 보완) */
  connected: boolean;
  isHost: boolean;
  joinOrder: number;
  score: number;
  /** ★ R039 — 프로필 사진 버전. null 이면 이름 첫 글자 */
  avatarV: number | null;
  /** ★ R050 — 기기 종류 (🖥 pc / 📱 mobile). 아직 안 알렸으면 null */
  device: 'pc' | 'mobile' | null;
  /** ★★★ R079 — 팀전 팀 (팀전이 꺼져 있으면 null — 값이 남아 있어도 안 보낸다) */
  team: import('@quiz/shared').Team | null;
  /** ★★★ R118 (docs/24 5-4) — 띠 칸 0~24 · null = 띠 없음. 스위치 BELT 가 꺼져 있으면 칸 자체가 없다 */
  belt?: number | null;
  /** ★★★ R169 — 아이템 없이 딴 띠(그럴 때만 true) */
  beltBare?: true;
  /** ★★★ R162 — 손님(띠 자리에 "손님" 딱지 · 띠 · 사진 · 업적 자리는 비움) — 회원이면 칸이 없다 */
  guest?: true;
}

export interface RoomSnapshot {
  reason: SnapshotReason;
  serverTime: number;
  seq: number;
  me: {
    accountId: string;
    nickname: string;
    colorIndex: number;
    isHost: boolean;
    connected: boolean;
  };
  room: {
    id: string;
    /** ★ R043 — 6자리 방 코드 */
    code: string;
    title: string;
    hostAccountId: string;
    state: RoomState;
    maxPlayers: number;
    /** ★ R116 — 공방 방만 */
    gongbang?: { kind: RoomKind; locked: boolean; password: string | null };
    settings: Room['settings'];
    settingsLocked: boolean;
    activeCount: number;
    /** 출제 가능 문제 수 (Q-21). 아직 계산되지 않았으면 null */
    availableQuestionCount: number | null;
    /** ★ R109 — 방의 자리 · 숨기는 것 */
    site: import('@quiz/shared').Site;
    siteHidden: import('@quiz/shared').SiteHidden;
  };
  players: PlayerView[];
  /** ★★★ R178 — 봇 자리(도담)와 넣고 빼는 단추 · 보일 것이 없으면 칸 자체가 없다 */
  bot?: import('@quiz/shared').BotRoomView;
  chat: ChatView[];
  /** 카운트다운 종료 시각 (Q-11). COUNTDOWN 상태에서만 값이 있다 */
  countdown: { endsAt: number } | null;
  /** 진행 중인 게임 */
  game: { gameId: string | null; totalQuestions: number; questionIndex: number } | null;
  /** 참가자별 경험률 (Q-12) */
  experienceRates: ExperienceRate[] | null;

  /**
   * 진행 중인 문제 (Phase 3).
   *
   * ★★ 여기에 절대 넣지 말 것 —
   *   · QUESTION_ACTIVE 중의 정답 문자열 (displayAnswer / answersNorm / answersRaw)
   *   · 남은 시간이 10초를 넘었을 때의 힌트
   *   ★ 근거: 재접속만으로 정답이나 힌트를 미리 보는 우회로가 생긴다.
   *     ★ 이 파일 헤더의 경고가 그것이다.
   */
  question: QuestionView | null;
  /** 정답 공개 구간 (QUESTION_RESOLVED). ★ 여기서는 정답을 담는다 */
  resolution: ResolutionView | null;
  /** 스킵 투표 현황. ★ 투표자 명단은 담지 않는다 */
  skip: { votes: number; threshold: number | null; selfVoted: boolean } | null;
  /** 게임 결과 (GAME_RESULT) */
  result: GameResultData | null;
  /**
   * ★★ 일시정지 (Phase 5 / R015). PAUSED 에서만 값이 있다.
   *
   * ★ 재접속한 사람이 "왜 멈춰 있는가" 와 "언제까지 기다리는가" 를 알아야 한다.
   *   ★★ D-030 교훈 — 화면에 아무 표시가 없으면 "멈췄다" 와 "고장났다" 가 구분되지 않는다.
   */
  paused: PausedView | null;
  /** ★ R050 */
  minigame: import('../minigame/engine.js').MinigameView | null;
  liar: import('../liar/engine.js').LiarView | null;
  draw: import('../draw/engine.js').DrawView | null;
}

export interface PausedView {
  pausedFrom: string;
  /** ★ 멈춘 시점의 남은 시간. **고정값이다.** 클라이언트가 그대로 그린다 */
  remainingMs: number;
  pausedAt: number;
  /** ★ 이 시각이 지나면 방이 폭파된다 (Q-82) */
  abandonAt: number;
  /** 돌아온 사람 수 */
  returned: number;
  /** 슬롯을 가진 사람 수 */
  total: number;
  /** ★ 이 스냅샷을 받는 사람이 재개 버튼을 누를 수 있는가 */
  canResume: boolean;
}

export interface QuestionView {
  epoch: number;
  index: number;
  total: number;
  text: string;
  /** ★ 대분류다. 소분류 이름은 힌트가 되므로 보내지 않는다 (R012 3-3) */
  categoryName: string;
  /** ★★★ R125 C1 — 문제 등급(1~5 · 노래 = null) */
  grade: number | null;
  startedAt: number;
  endsAt: number;
  /** ★ 경험자 닉네임. 전원 공개다 (D-011: guide 28절 폐기) */
  /** ★ 경험자 목록. 닉네임과 색을 함께 보낸다 (R016) */
  experiencedPlayers: { accountId: string; nickname: string; colorIndex: number }[];
  /** ★ 이 스냅샷을 받는 사람이 경험자인가 */
  selfExperienced: boolean;
  /**
   * ★ 힌트. **남은 시간이 10초 이하일 때만** 값이 있다.
   *   ★ 빼먹으면 재접속만으로 힌트를 미리 보는 우회로가 생긴다.
   */
  hint: string | null;
  /** ★★★ R138 L — 힌트 꼬리표 재료(힌트와 같은 때만) */
  hintTags: import('@quiz/shared').HintTags | null;
  /** 힌트가 이미 공개된 시점인가. null 힌트("힌트 없음")와 구분하기 위해 함께 보낸다 */
  hintRevealed: boolean;
  /**
   * ★★ 일반 힌트 (R028). **남은 시간이 20초 이하일 때만** 값이 있다. 없는 문제는 늘 null.
   *   ★ 초성 힌트와 같은 규칙 — 재접속·중간 참가만으로 미리 보는 우회로를 막는다.
   */
  generalHint: string | null;
  /** ★★ R040 — 일반 힌트가 있는 문제인가 (여부만 — 내용은 위 generalHint 규칙). 문제 시작부터 알려 준다 */
  hasGeneralHint: boolean;
  /** ★ R061 — 문항 번호(questions.id) — 문제 단계부터 보인다(제보 · 복사). 단서가 아니다 */
  questionId: string;
  /** ★★★ R096 — 노래 맞히기 곡(미리듣기 · 표지 · 곡 길이 — 제목 · 가수는 resolution.song 에만) · 퀴즈 문항은 null */
  song: { previewUrl: string; cover: string | null; durationMs: number } | null;
  /** ★★★ R128 — 유튜브 기출 딱지만(제목 · 링크는 resolution.video 에만) */
  video: { badge: true } | null;
}

export interface ResolutionView {
  epoch: number;
  /** ★ R056 — 문제 평가(👍/👎)용 문제 번호 (정답 공개 뒤라 알려도 된다) */
  questionId: string;
  reason: QuestionResolution;
  winnerAccountId: string | null;
  displayAnswer: string;
  /** ★ R105 — 정답 인정어로 맞혔을 때 그 표기(아니면 null) */
  winnerAnswer: string | null;
  explanation: string | null;
  nextAt: number | null;
  index: number;
  text: string;
  /** ★ R038 — 뒷북 명단 (재접속해도 보이게) */
  late: { accountId: string; nickname: string; colorIndex: number; diffNs: string }[];
  /** ★★★ R096 — 노래 공개(제목 · 가수 · 연도 · 칩 · 표지) · 퀴즈는 null */
  song: ReturnType<typeof import('../song/mode.js').songResolvedView> | null;
  /** ★★★ R128 — 유튜브 기출 영상(정답 공개 뒤라 알려도 된다) · 정답자가 받은 판 점수(1 · 기출 2) */
  video: VideoRevealView | null;
  gain: number;
}

export interface ChatView {
  id: string;
  seq: number;
  accountId: string;
  nickname: string;
  colorIndex: number;
  text: string;
  masked: boolean;
  ts: number;
  system: boolean;
  /** ★ R039 — 이모티콘 번호 */
  emojiId?: number | null;
  /** ★ R049 — 특별 이모티콘 */
  special?: boolean;
  /** ★ R057 — 이모티콘만 1~3개 */
  emojiIds?: number[] | null;
}

/**
 * ★ 표시용 connected.
 *   끊긴 뒤 DISCONNECT_DISPLAY_GRACE_MS(5초)가 지나야 "접속 종료" 로 보인다.
 *   새로고침은 보통 1~3초라 즉시 표시하면 표기가 깜빡인다 (Q-15 보완).
 *
 * ★ 주의: 스킵 분모와 활성 인원 판정에는 이 함수를 쓰지 않는다.
 *   그쪽은 끊김 즉시 반영해야 한다 (Q-29). registry.activeCount() 를 쓴다.
 */
export function displayConnected(player: Player, now = Date.now()): boolean {
  if (player.connected) return true;
  if (player.disconnectedAt === null) return false;
  return now - player.disconnectedAt < RULES.DISCONNECT_DISPLAY_GRACE_MS;
}

export function toPlayerView(room: Room, player: Player, now = Date.now()): PlayerView {
  return {
    accountId: player.accountId,
    nickname: player.nickname,
    colorIndex: player.colorIndex,
    connected: displayConnected(player, now),
    isHost: room.hostAccountId === player.accountId,
    joinOrder: player.joinOrder,
    score: player.score,
    avatarV: player.avatarV,
    device: deviceOf(player.accountId),
    team: teamActive(room.settings) ? player.team : null,
    ...(config.belt ? { belt: player.isGuest ? null : beltOf(player.accountId), ...(!player.isGuest && beltBareOf(player.accountId) ? { beltBare: true as const } : {}) } : {}),
    ...(player.isGuest ? { guest: true as const } : {}),
  };
}

/**
 * 채팅 뷰. 수신자에 따라 마스킹된 텍스트가 달라진다.
 *
 * ★ 마스킹을 여기서 재계산하지 않는다. 브로드캐스트 시점에 확정된 값을 그대로 쓴다.
 *   현재 문제의 정답으로 과거 메시지를 다시 마스킹하면, 문제가 바뀔 때마다
 *   과거 채팅의 가려진 부분이 달라지는 버그가 된다 (R003 3-4).
 */
export function toChatView(
  room: Room,
  viewerAccountId: string,
  now = Date.now(),
): ChatView[] {
  const start = Math.max(0, room.chat.length - RULES.CHAT_SNAPSHOT_SIZE);
  const out: ChatView[] = [];
  for (let i = start; i < room.chat.length; i += 1) {
    const entry = room.chat[i]!;
    const isSender = entry.accountId === viewerAccountId;
    out.push({
      id: entry.id,
      seq: entry.seq,
      accountId: entry.accountId,
      nickname: entry.nickname,
      colorIndex: entry.colorIndex,
      // 발신자 본인에게는 원문, 나머지에게는 치환본(없으면 원문)
      text: isSender ? entry.rawNfc : (entry.maskedText ?? entry.rawNfc),
      masked: entry.maskedText !== null,
      ts: entry.ts,
      system: entry.system,
      emojiId: entry.emojiId ?? null,
      special: entry.special === true,
      emojiIds: entry.emojiIds ?? null,
    });
  }
  void now;
  return out;
}

/** ★ R180 — 도담 값 정산은 낸 사람에게만 */
function resultFor(r: GameResultData | null, viewer: string): GameResultData | null {
  if (!r?.botPoints || r.botPoints.accountId === viewer) return r;
  const { botPoints: _, ...rest } = r;
  return rest;
}

export function buildSnapshot(
  room: Room,
  viewerAccountId: string,
  reason: SnapshotReason,
  seq: number,
): RoomSnapshot {
  const now = Date.now();
  const me = room.players.get(viewerAccountId);
  const bot = botViewFor(room, viewerAccountId);

  return {
    reason,
    serverTime: now,
    seq,
    me: {
      accountId: viewerAccountId,
      nickname: me?.nickname ?? '',
      colorIndex: me?.colorIndex ?? 0,
      isHost: room.hostAccountId === viewerAccountId,
      connected: me?.connected ?? false,
    },
    room: {
      id: room.id,
      code: room.code,
      title: room.title,
      hostAccountId: room.hostAccountId,
      state: room.state,
      maxPlayers: room.maxPlayers ?? RULES.MAX_PLAYERS,
      // ★★★ R116 — 공방 방만(스위치를 켜고 만든 방): 종류 · 잠금 · 비밀번호(방장 화면에만 — 친구에게 알려 줘야 한다 · docs/24 3-2)
      ...(room.maxPlayers !== undefined
        ? { gongbang: { kind: roomKindOf(room.settings.mode), locked: Boolean(room.password), password: room.hostAccountId === viewerAccountId ? (room.password ?? null) : null } }
        : {}),
      settings: { ...room.settings },
      settingsLocked: room.settingsLocked,
      activeCount: activeCount(room),
      availableQuestionCount: room.availableQuestionCount,
      // ★★★ R109 (D-369) — 방의 자리 · 이 자리에서 숨기는 방식 · 미니게임(화면이 목록에서 뺀다)
      site: room.site,
      siteHidden: hiddenFor(room.site),
    },
    players: [...room.players.values()]
      .sort((a, b) => a.joinOrder - b.joinOrder)
      .map((p) => toPlayerView(room, p, now)),
    ...(bot ? { bot } : {}),
    chat: toChatView(room, viewerAccountId, now),
    // ★ COUNTDOWN 이 아니면 값을 담지 않는다. 낡은 종료 시각이 남으면
    //   재접속한 사람 화면에 이미 지나간 카운트다운이 그려진다.
    countdown:
      room.state === 'COUNTDOWN' && room.countdownEndsAt !== null
        ? { endsAt: room.countdownEndsAt }
        : null,
    game: room.game
      ? {
          gameId: room.game.gameId,
          totalQuestions: room.game.totalQuestions,
          questionIndex: room.game.questionIndex,
        }
      : null,
    experienceRates: room.experienceRates ? [...room.experienceRates] : null,
    question: buildQuestionView(room, viewerAccountId, now),
    resolution: buildResolutionView(room),
    skip: buildSkipView(room, viewerAccountId),
    result: room.state === 'GAME_RESULT' ? resultFor(room.result, viewerAccountId) : null,
    paused: buildPausedView(room, viewerAccountId),
    // ★★ R050 — 미니게임 (상태 MINIGAME 에서만 — 재접속 · 중간 입장도 같은 화면)
    minigame: minigameView(room, viewerAccountId),
    // ★★★ R082 — 라이어 판(사람마다 다름 — 시민만 키워드)
    liar: liarView(room, viewerAccountId),
    // ★★★ R083 — 캐치마인드(출제자만 키워드 · 선 전부 — 늦게 들어온 사람도)
    draw: drawView(room, viewerAccountId),
  };
}

/**
 * 일시정지 뷰.
 *
 * ★★ `canResume` 을 서버가 계산해서 보낸다. 클라이언트가 유추하지 않는다.
 *   ★ 근거: 재개 조건이 "방장이고 활성이 1명 이상" 두 가지다.
 *     ★ 클라이언트가 유추하면 그 규칙이 두 곳에 생기고, 어긋나는 순간
 *       "버튼이 보이는데 서버가 거부하는" 상태가 된다 (Phase 2 의 settingsLocked 와 같은 이유).
 */
function buildPausedView(room: Room, viewerAccountId: string): PausedView | null {
  const p = room.paused;
  if (!p || room.state !== 'PAUSED') return null;
  const active = activeCount(room);
  return {
    pausedFrom: p.pausedFrom,
    remainingMs: p.remainingMs,
    pausedAt: p.pausedAt,
    abandonAt: p.abandonAt,
    returned: active,
    total: room.players.size,
    canResume: room.hostAccountId === viewerAccountId && active >= 1,
  };
}

/**
 * 진행 중인 문제 뷰.
 *
 * ★★ 정답을 담지 않는다. QUESTION_ACTIVE 중에는 정답 문자열이 클라이언트로 가지 않는다.
 * ★★ 힌트는 남은 시간이 10초 이하일 때만 담는다 (guide 11절).
 *   ★ 그러지 않으면 재접속으로 힌트를 미리 볼 수 있다.
 */
function buildQuestionView(
  room: Room,
  viewerAccountId: string,
  now: number,
): QuestionView | null {
  const q = room.currentQuestion;
  if (!q) return null;
  // ★★ PAUSED 에서도 문제를 담는다 (R015).
  //   ★ 근거: 재개하면 같은 문제를 이어서 한다. 멈춘 화면에 문제가 보여야
  //     사람들이 "무엇을 하다 멈췄는지" 를 안다.
  //   ★ 남은 시간은 paused.remainingMs 가 따로 전달한다. endsAt 은 재개 전까지 의미가 없다.
  if (
    room.state !== 'QUESTION_ACTIVE' &&
    room.state !== 'QUESTION_RESOLVED' &&
    room.state !== 'PAUSED'
  ) {
    return null;
  }

  // ★ 힌트 공개 조건. hintPushed 만 믿지 않고 시각으로도 확인한다.
  //   ★ 두 조건을 함께 보는 이유: hintPushed 는 tick 이 세우고, 재접속은 그와 무관하게
  //     아무 때나 일어난다. 시각 조건이 최종 방어선이다.
  //   ★★ PAUSED 중에는 endsAt 이 낡은 값이다. remainingMs 로 판단해야 한다.
  //     ★ 그러지 않으면 "멈춘 시점에 15초 남았는데" 재접속하니 힌트가 보이는 사고가 난다.
  const remain =
    room.state === 'PAUSED' ? (room.paused?.remainingMs ?? 0) : q.endsAt - now;
  const revealed =
    q.hintPushed || remain <= RULES.HINT_REVEAL_AT_MS || room.state === 'QUESTION_RESOLVED';
  // ★★ R028 — 일반 힌트도 **같은 remain** 으로 판단한다 (PAUSED 면 remainingMs).
  //   ★ R015 에서 초성 힌트가 낡은 endsAt 때문에 28초 남은 문제에서 새던 결함을 고쳤다.
  //     새 힌트도 그 방어를 그대로 탄다. 따로 계산하지 않는다.
  const generalRevealed =
    q.generalHintPushed ||
    remain <= RULES.GENERAL_HINT_REVEAL_AT_MS ||
    room.state === 'QUESTION_RESOLVED';

  const experienced: { accountId: string; nickname: string; colorIndex: number }[] = [];
  for (const id of q.experiencedAccountIds) {
    const p = room.players.get(id);
    if (p) {
      experienced.push({ accountId: p.accountId, nickname: p.nickname, colorIndex: p.colorIndex });
    }
  }

  return {
    epoch: q.epoch,
    index: q.index,
    total: room.game?.totalQuestions ?? 0,
    text: q.text,
    categoryName: q.categoryName,
    grade: q.grade ?? null,
    startedAt: q.startedAt,
    endsAt: q.endsAt,
    experiencedPlayers: experienced,
    selfExperienced: q.experiencedAccountIds.has(viewerAccountId),
    hint: revealed ? q.hint : null,
    hintTags: revealed ? (q.hintTags ?? null) : null,
    hintRevealed: revealed,
    generalHint: generalRevealed ? q.generalHint : null,
    hasGeneralHint: q.generalHint !== null,
    // ★★ R136 B-6 — 판정 전에는 겉 번호(정답 공개 뷰는 진짜 번호)
    questionId: room.state === 'QUESTION_RESOLVED' ? q.questionId : q.publicId,
    song: q.song && room.site === 'friend' ? { previewUrl: q.song.entry.previewUrl, cover: q.song.entry.cover, durationMs: q.song.durationMs } : null,
    video: q.video ? { badge: true } : null,
  };
}

/** 정답 공개 구간. ★ 여기서는 정답을 담는다 — 이미 공개된 정보다 */
function buildResolutionView(room: Room): ResolutionView | null {
  const r = room.game?.resolution;
  const q = room.currentQuestion;
  if (!r || !q || room.state !== 'QUESTION_RESOLVED') return null;
  return {
    epoch: r.epoch,
    questionId: q.questionId,
    reason: r.reason,
    winnerAccountId: r.winnerAccountId,
    displayAnswer: r.displayAnswer,
    winnerAnswer: r.winnerAnswer ?? null,
    explanation: r.explanation,
    nextAt: r.nextAt,
    index: q.index,
    text: q.text,
    late: lateAnswersView(q),
    song: q.song ? songResolvedView(q.song) : null,
    video: q.video ? videoRevealView(q.video) : null,
    gain: r.gain ?? (r.reason === 'correct' && r.winnerAccountId ? 1 : 0),
  };
}

/**
 * 스킵 투표 현황.
 *
 * ★★ 투표자 명단을 담지 않는다 (guide 22절).
 *   ★ 본인이 투표했는지만 알려준다. 버튼 상태를 그리기 위해 필요하다.
 */
function buildSkipView(
  room: Room,
  viewerAccountId: string,
): { votes: number; threshold: number | null; selfVoted: boolean } | null {
  const q = room.currentQuestion;
  if (!q || room.state !== 'QUESTION_ACTIVE') return null;
  return {
    votes: q.skipVotes.size,
    threshold: skipThreshold(activeCount(room)),
    selfVoted: q.skipVotes.has(viewerAccountId),
  };
}

/** 화면에 보내는 형태. ★ 나노초는 JSON 숫자로 정밀도가 깨지지 않게 문자열로 보낸다 */
export function lateAnswersView(q: CurrentQuestion): { accountId: string; nickname: string; colorIndex: number; diffNs: string }[] {
  return q.lateAnswers.map((l) => ({
    accountId: l.accountId,
    nickname: l.nickname,
    colorIndex: l.colorIndex,
    diffNs: l.diffNs.toString(),
  }));
}

