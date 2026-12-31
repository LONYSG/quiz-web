// =============================================================================
// 방 상태 구독
//
// ★ room.state 스냅샷을 정본으로 삼고, 개별 이벤트는 그 위에 부분 갱신을 얹는다.
//   스냅샷 하나로 중간 참가 / 재접속 / resync 를 모두 처리하므로(R003 3-4)
//   클라이언트도 같은 코드 경로를 쓴다.
//
// ★ 클라이언트는 서버 상태를 표시하고 입력을 전달하는 역할만 한다 (guide 44절).
//   여기서 게임 판정이나 상태 전환을 하지 않는다.
// =============================================================================

import { openGuestGate } from './guest.js';
import type { BotPointsView, BotRoomView, DifficultyLevel, GameTopic, Team, TeamResult } from '@quiz/shared';
import { useEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import type { MinigameKey, MinigamePhase } from '@quiz/shared';
import { noteRecentMinigame, noteRecentQuestion } from './reportRecent.js';

export interface PlayerView {
  accountId: string;
  nickname: string;
  colorIndex: number;
  connected: boolean;
  isHost: boolean;
  joinOrder: number;
  score: number;
  /** ★ R039 — 프로필 사진 버전. null 이면 이름 첫 글자 */
  avatarV?: number | null;
  /** ★ R050 — 기기 종류 (🖥 pc / 📱 mobile). 아직 모르면 null */
  device?: 'pc' | 'mobile' | null;
  /** ★★★ R079 — 팀전 팀(팀전이 꺼져 있으면 null) */
  team?: Team | null;
  /** ★★★ R118 — 띠 칸 0~24 · null = 띠 없음 · 없으면(스위치 BELT 꺼짐) 띠 자리를 안 그린다 */
  belt?: number | null;
  /** ★★★ R169 — 아이템 없이 딴 띠 */
  beltBare?: true;
  /** ★★★ R162 — 손님(띠 자리에 "손님" 딱지) */
  guest?: true;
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
  /** ★ R039 — 이모티콘이면 번호 (본문 없음) */
  emojiId?: number | null;
  /** ★ R049 — 특별 이모티콘 (크게 띄운다) */
  special?: boolean;
  /** ★ R057 — 채팅으로 보낸 이모티콘만 1~3개(반응 꼴) — emojiId 는 첫 번호 */
  emojiIds?: number[] | null;
  /** ★★★ R142 E3 — 이 화면에만 있는 줄(보낸 사람에게만 · 서버가 거부한 글의 안내 — 시스템 글 꼴 · 휴대폰 캐치 말풍선에도) */
  local?: boolean;
}

export interface ExperienceRate {
  accountId: string;
  experienced: number;
  total: number;
}

export interface RoomSettings {
  questionCount: number;
  startMode: 'instant' | 'countdown';
  countdownSec: number;
  /** ★★ R069 — 난이도 단계(초급 · 중급 · 고급 중 하나 · 옛 R025 하·중·상 복수 선택) */
  level: DifficultyLevel;
  /** ★ R034 — 출제할 분야 (복수 선택) */
  topics: GameTopic[];
  /** ★★ R050 — 미니게임 포함 (기본 꺼짐) · 넣을 미니게임 */
  minigames?: boolean;
  minigameKeys?: MinigameKey[];
  /** ★★★ R057 — 미니게임만 · 미니게임 수(2~10) */
  minigameOnly?: boolean;
  minigameRounds?: number;
  /** ★★★ R079 — 팀전 (블루 · 레드) */
  teamMode?: boolean;
  /** ★ R088 — 라이어 모드 */
  liarMode?: 'basic' | 'fool';
  /** ★★★ R142 F5 — 라이어 설명 바퀴 1 · 2 */
  liarLaps?: number;
  /** ★ R090 — 제시어 주제(null = 기본) */
  liarTopics?: string[] | null;
  drawTopics?: string[] | null;
  /** ★★★ R082 — 방식(퀴즈 · 미니게임만 · 라이어) */
  mode?: 'quiz' | 'minigame' | 'liar' | 'draw' | 'song';
  /** ★★★ R096 — 노래 맞히기(곡 수 · 분류 · 연대 · 20세기 명곡 · 한국 장르) */
  songCount?: number;
  songCategories?: import('@quiz/shared').SongCategory[];
  songDecades?: import('@quiz/shared').SongDecade[];
  songLegend?: boolean;
  songGenres?: import('@quiz/shared').SongKrGenre[];
}

/** ★★★ R083 — 캐치마인드 판 보기(서버 draw/engine.ts DrawView) */
export interface DrawStrokeView {
  id: string;
  /** ★ R089 — op 종류(없으면 stroke) · fill 은 x · y */
  kind?: 'stroke' | 'fill';
  color: string;
  width: number;
  pts: number[];
  x?: number;
  y?: number;
}
/** ★★★ R139 2-C — 그림왕 투표 보기 · 작은 그림(op — 선 p = 점 글자 · drawThumbDecode) */
export interface DrawKingView {
  startedAt: number;
  endsAt: number;
  drawings: { no: number; drawer: string; keyword: string; ops: import('@quiz/shared').DrawThumbOp[] }[];
  voters: string[];
  voted: number;
  myVote?: number | null;
  canVote: boolean;
}
/** ★★★ R179 — 혼자 하기 결과에서 도담이 꼽은 내 그림과 한마디 */
export interface BotPickView {
  no: number;
  keyword: string;
  ops: import('@quiz/shared').DrawThumbOp[];
  text: string;
}
export interface DrawKingResult {
  accountId: string;
  nickname: string;
  round: number;
  keyword: string;
  votes: number;
  ops: import('@quiz/shared').DrawThumbOp[];
}

export interface DrawView {
  round: number;
  rounds: number;
  /** ★★★ R139 2-C — king = 판 끝 그림왕 투표 */
  phase: 'draw' | 'reveal' | 'king';
  phaseStartedAt: number;
  phaseEndsAt: number;
  /** ★ R087 — 주제는 기본 숨김(출제자 · [주제] 힌트 뒤 · 공개 뒤에만) */
  topic: string | null;
  nameKo: string | null;
  keyword: string | null;
  /** ★ R087 — 공개된 힌트 · 출제자가 아직 쓸 수 있는 힌트 */
  hints: { length?: string; initial?: string; initialTags?: import('@quiz/shared').HintTags | null; topic?: string };
  hintsLeft: ('length' | 'initial' | 'topic')[];
  /** ★ R088 — 공개 때 난이도 */
  diff?: number | null;
  drawer: string;
  amDrawer: boolean;
  spectating: boolean;
  participants: string[];
  solved: { accountId: string; ms: number }[];
  mySolved: boolean;
  canReroll: boolean;
  /** ★ R123 — 지금 바꾸면 드는 포인트(0 = 무료 · 옛 서버면 없음) */
  rerollCost?: number;
  /** ★★★ R170 — 이번 차례에 남은 횟수 · 최대 횟수(그리는 사람만) */
  rerollLeft?: number;
  rerollMax?: number;
  strokes: DrawStrokeView[];
  /** ★ R090 — 되돌리기 · 다시 실행 할 것 수 */
  hist?: { undo: number; redo: number };
  scores: Record<string, number> | null;
  /** ★ R101 — 공개 때: 출제자가 포기했나 */
  gaveUp?: boolean;
  /** ★★★ R139 2-C — 정답 알림 때 다음 차례(마지막 그림이면 null) */
  nextDrawer?: string | null;
  /** ★★★ R139 2-D — 이번 차례 제시어 바꾼 횟수(맞히는 사람의 "제시어 바꿈" 알림) */
  rerolls?: number;
  /** ★★★ R139 2-C — 그림왕 투표(phase king 일 때만) */
  king?: DrawKingView | null;
  /** ★★★ R179 — 도담이 있는 판만: 알아챘나 · 도담이 맞혀 끝났나 · 접은 차례 수 */
  botNoticed?: boolean;
  botSolved?: boolean;
  botHold?: boolean;
  folds?: number;
}

/** ★★★ R082 — 라이어 판 보기(서버 liar/engine.ts LiarView 와 같은 꼴 · 사람마다 다름) */
export interface LiarView {
  /** ★ R183 — 이 게임의 몇 번째 시도(무효면 문제 번호는 그대로 · 이것만 는다) · 앞 시도가 무효라 다시 하는 문제인가 */
  attempt?: number;
  redo?: boolean;
  round: number;
  rounds: number;
  /** ★ R101 — discuss 더함 · tally 뺌 · ★★★ R139 spotlight(설명 낸 사람 창 2초) · tie(동점 창 2초) */
  phase: 'assign' | 'describe' | 'spotlight' | 'discuss' | 'vote' | 'tie' | 'revote' | 'defense' | 'final' | 'verdict' | 'guess' | 'appeal' | 'appealVote' | 'reveal';
  phaseStartedAt: number;
  phaseEndsAt: number;
  topic: string;
  nameKo: string;
  keyword: string | null;
  amLiar: boolean;
  spectating: boolean;
  participants: string[];
  order: string[];
  turn: string | null;
  /** ★ R087 — kind: 설명(say) · 변론(defense) · bout: 몇 바퀴째 · ★★★ R139 missing = 미제출(글 없음) */
  says: { accountId: string; text: string; missing: boolean; kind: 'say' | 'defense'; bout: number; lap?: number }[];
  /** ★★★ R142 F5 — 지금 설명 바퀴 · 이 판의 설명 바퀴 수(1 · 2) */
  lap?: number;
  laps?: number;
  bout: number;
  bouts: number;
  /** ★ R088 — 기본형 · 바보형 · 공개 때 라이어가 받은 단어 */
  mode: 'basic' | 'fool';
  foolWord: string | null;
  myVote: string | null;
  /** 지금 투표(토론 끝 · 지목 · 최종 · 이의) 낸 수 · 낼 수 있는 수(진행 동그라미) */
  votedCount: number;
  voteEligible: number;
  /** ★★★ R139 — 재투표인가 · 동점 창의 표(tie · revote) · 설명 강조 중인 사람(spotlight) */
  revote: boolean;
  tie: { counts: Record<string, number>; top: string[] } | null;
  /** ★★★ R161 3-2 — 결과 알림(verdict 단계만 · 서버 LiarVerdict) */
  verdict?: { kind: 'liar' | 'citizen' | 'alive' | 'notfound'; who: string | null; next: 'guess' | 'discuss'; from: 'final' | 'revote' } | null;
  spot: string | null;
  accused: string | null;
  accusedTried: string[];
  myFinal: boolean | null;
  lastFinal: { yes: number; no: number; eligible: number; passed: boolean } | null;
  liar: string | null;
  outcome: 'caught' | 'escaped' | 'notfound' | null;
  guess: string | null;
  guessOk: boolean | null;
  /** ★ R091 (D-348) — 이의제기: 내 표 · 낸 수 · 낼 수 있는 수 · 결과(공개 때 · null = 없음) */
  myAppealVote: boolean | null;
  appealVoted: number;
  appealEligible: number;
  appeal: { guess: string; yes: number; no: number; passed: boolean } | null;
  scores: Record<string, number> | null;
  /** ★ R101 — 토론: [토론 끝] 누른 수 · 필요한 수(접속한 사람의 과반) · 나도 눌렀나 */
  discussDone: number;
  discussNeed: number;
  myDiscussDone: boolean;
}

/** ★★★ R050 — 미니게임 화면 상태 (서버 minigame/engine.ts MinigameView 와 같은 꼴) */
export interface MinigameParticipantView {
  accountId: string;
  nickname: string;
  colorIndex: number;
  device: 'pc' | 'mobile' | null;
}
export interface MinigameRoundRow {
  accountId: string;
  submitted: boolean;
  value: number | null;
  error: number | null;
  rank: number;
  points: number;
  extra: Record<string, unknown> | null;
}
export interface MinigameView {
  token: string;
  key: MinigameKey;
  phase: MinigamePhase;
  phaseStartedAt: number;
  phaseEndsAt: number;
  roundIndex: number;
  roundCount: number;
  /** ★ R063 — 미리 받아 둘 그림 주소(규칙 · 준비 단계) */
  preload?: string[] | null;
  round: {
    params: Record<string, unknown>;
    playMs: number;
    private: Record<string, unknown> | null;
    reveal?: Record<string, unknown> | null;
    itemId?: string | null;
    /** ★ R067 (D-299) — 수집 기준 날짜(준비 · 판 · 정답 공개 내내) · 빅맥은 환율 기준도 */
    asOf?: string | null;
  } | null;
  participants: MinigameParticipantView[];
  submittedCount: number;
  selfSubmitted: boolean;
  spectating: boolean;
  roundResults: { roundIndex: number; decimals: number; rows: MinigameRoundRow[] }[];
  totals: { accountId: string; total: number }[];
  final: { accountId: string; rank: number; total: number; reward: number }[] | null;
  afterQuestionIndex: number | null;
  /** ★ R057 — 미니게임만 판의 몇 번째 / 몇 개 (퀴즈 판 · 연습은 null) */
  series?: { index: number; total: number } | null;
  /** 화면 전용 — 이 보기를 받은 기기 시각(performance.now). 스냅샷(재접속)이면 없다 */
  receivedAt?: number;
  /** ★ R051 — /lab/minigame 장면 전용(서버는 보내지 않는다): 멈춘 판 시간 · 미리 친 글 */
  lab?: { elapsedMs?: number; typed?: string; composing?: boolean; pressedErr?: number };
}

/** 진행 중인 문제. ★ 정답은 들어 있지 않다 (QUESTION_ACTIVE 중) */
export interface QuestionView {
  epoch: number;
  index: number;
  total: number;
  text: string;
  /** ★ 대분류다. 소분류 이름은 힌트가 되므로 서버가 보내지 않는다 */
  categoryName: string;
  /** ★★★ R125 C1 — 문제 등급(1~5 · 노래 = null · 옛 서버 = 없음) */
  grade?: number | null;
  startedAt: number;
  endsAt: number;
  /** ★ 경험자 목록. 닉네임과 색을 함께 받는다 (전원 공개. D-011) */
  experiencedPlayers: { accountId: string; nickname: string; colorIndex: number }[];
  selfExperienced: boolean;
  /** ★ 초성 힌트. 남은 15초부터만 값이 있다 (R034) */
  hint: string | null;
  /** ★★★ R138 L — 힌트 꼬리표 재료(영문 · 숫자 수) */
  hintTags?: import('@quiz/shared').HintTags | null;
  hintRevealed: boolean;
  /** ★★ R028 — 일반 힌트. 남은 30초부터 값이 있다 (R034. 없는 문제는 늘 null) */
  generalHint: string | null;
  /** ★ R040 — 일반 힌트가 있는 문제인가 (문제 시작부터. 내용은 30초에) */
  hasGeneralHint?: boolean;
  /** ★ R061 — 문항 번호(문제 단계부터 · 제보 · 복사) */
  questionId?: string;
  /** ★★★ R096 — 노래 맞히기 곡(미리듣기 · 표지 · 곡 길이) · 퀴즈 문항은 null/없음 */
  song?: import('./SongStage.js').SongPlayView | null;
  /** ★★★ R128 — 유튜브 기출 딱지(문제 중에는 딱지만 · 제목 · 링크는 resolution.video) */
  video?: import('@quiz/shared').VideoBadge | null;
}

/** 정답 공개 구간 */
export interface ResolutionView {
  epoch: number;
  /** ★ R056 — 문제 평가(👍/👎)용 (옛 서버면 없다) */
  questionId?: string;
  reason: 'correct' | 'timeout' | 'skip_vote' | 'host_skip' | 'aborted';
  winnerAccountId: string | null;
  displayAnswer: string;
  /** ★ R105 — 정답자가 대표 정답이 아닌 정답 인정어로 맞혔을 때 그 표기(아니면 null · 옛 서버면 없다) */
  winnerAnswer?: string | null;
  explanation: string | null;
  nextAt: number | null;
  index: number;
  text: string;
  /** ★★ R038 — 뒷북 명단 (정답자 발생 후 3초 안에 정답을 보낸 사람. 도착 순). diffNs = 나노초 문자열 */
  late: LateAnswerView[];
  /** ★★★ R096 — 노래 공개(제목 · 가수 · 칩 · 표지 · 맞힌 시간) */
  song?: (import('./SongStage.js').SongRevealView & { winnerMs: number | null }) | null;
  /** ★★★ R128 — 유튜브 기출 영상(정답 공개 뒤) · 정답자가 받은 판 점수(1 · 기출 2 · 옛 서버면 없음 = 1) */
  video?: import('@quiz/shared').VideoReveal | null;
  gain?: number;
}

export interface LateAnswerView {
  accountId: string;
  nickname: string;
  colorIndex: number;
  diffNs: string;
}

/** 스킵 투표 현황. ★ 투표자 명단은 오지 않는다 */
export interface SkipView {
  votes: number;
  threshold: number | null;
  selfVoted: boolean;
}

export interface GameResultView {
  gameId: string | null;
  endReason: string;
  ranking: {
    rank: number;
    accountId: string;
    nickname: string;
    colorIndex: number;
    score: number;
    connected: boolean;
  }[];
  lastQuestionReveal: {
    index: number;
    text: string;
    displayAnswer: string;
    explanation: string | null;
    winnerAccountId: string | null;
  } | null;
  /** ★★ 문제별 기록 (Phase 4). 중단된 문제는 displayAnswer 가 null 이다 */
  questions: {
    index: number;
    text: string;
    categoryName: string;
    displayAnswer: string | null;
    reason: 'correct' | 'timeout' | 'skip_vote' | 'host_skip' | 'aborted';
    winnerAccountId: string | null;
    responseMs: number | null;
    experiencedCount: number;
  }[];
  /** ★ 사람별 요약 (Phase 4) */
  playerStats: {
    accountId: string;
    correct: number;
    avgResponseMs: number | null;
    fastestMs: number | null;
  }[];
  /** ★ R069 — 이 판의 난이도 단계 */
  level: DifficultyLevel;
  /** ★ R034 — 이 판의 분야 (옛 서버는 보내지 않는다) */
  topics?: GameTopic[];
  abortedNote: string | null;
  endedQuestionCount: number;
  totalQuestions: number;
  /** ★★★ R057 — 미니게임만 판이면 'minigame'(점수 = 순위 점수 합) */
  /** ★★★ R139 2-C — 캐치마인드 그림왕(없으면 null) */
  drawKing?: DrawKingResult | null;
  /** ★★★ R179 — 도담과 둘이 한 판(순위 없음) · pick 'wait' = 도담이 고르는 중(game.botPick 으로 온다) */
  solo?: { mine: number; bot: number; done: number; pick: BotPickView | 'wait' | null };
  /** ★★★ R184 — 라이어 판에 앉았던 도담(순위 없이 점수만) */
  bot?: { name: string; colorIndex: number; score: number };
  /** ★★★ R180 — 도담 값(낸 사람에게만 온다) */
  botPoints?: BotPointsView;
  mode?: 'quiz' | 'minigame' | 'liar' | 'draw' | 'song';
  minigameSeries?: { done: number; total: number } | null;
  /** ★★★ R079 — 팀전 판의 팀 점수 · 승패 · 보너스(D-335) */
  teams?: TeamResult | null;
}

/** ★ 일시정지 (Phase 5). PAUSED 에서만 값이 있다 */
export interface PausedView {
  pausedFrom: string;
  /** ★ 멈춘 시점의 남은 시간. **고정값이다.** 흐르지 않는다 */
  remainingMs: number;
  pausedAt: number;
  /** ★ 이 시각이 지나면 방이 사라진다 (Q-82) */
  abandonAt: number;
  returned: number;
  total: number;
  /** ★ 서버가 계산해 보낸다. 클라이언트가 유추하지 않는다 */
  canResume: boolean;
}

export interface RoomSnapshot {
  reason: 'join' | 'reconnect' | 'resync';
  serverTime: number;
  seq: number;
  me: { accountId: string; nickname: string; colorIndex: number; isHost: boolean };
  room: {
    id: string;
    /** ★ R043 — 6자리 방 코드 */
    code: string;
    title: string;
    hostAccountId: string;
    state: string;
    maxPlayers: number;
    settings: RoomSettings;
    settingsLocked: boolean;
    activeCount: number;
    availableQuestionCount: number | null;
    /** ★★★ R117 — 공방 방만(스위치를 켜고 만든 방) — password 는 방장 화면에만(그 밖 null) */
    gongbang?: { kind: 'quiz' | 'draw' | 'liar'; locked: boolean; password: string | null } | null;
  };
  players: PlayerView[];
  /** ★★★ R178 — 봇 자리(도담)와 넣고 빼는 단추(방장) · 보일 것이 없으면 없다 */
  bot?: BotRoomView | null;
  chat: ChatView[];
  /** 카운트다운 종료 시각 (서버 시각 기준 절대 시각). COUNTDOWN 에서만 값이 있다 */
  countdown: { endsAt: number } | null;
  /** 진행 중인 게임 */
  game: { gameId: string | null; totalQuestions: number; questionIndex: number } | null;
  experienceRates: ExperienceRate[] | null;
  // ── ★ Phase 3
  question: QuestionView | null;
  resolution: ResolutionView | null;
  skip: SkipView | null;
  result: GameResultView | null;
  /** ★ Phase 5 */
  paused: PausedView | null;
  /** ★★ R050 — 미니게임 (상태 MINIGAME 에서만) */
  minigame?: MinigameView | null;
  /** ★★★ R082 — 라이어 판 (상태 LIAR 에서만) */
  liar?: LiarView | null;
  /** ★★★ R083 — 캐치마인드 판 (상태 DRAW 에서만) */
  draw?: DrawView | null;
}

export interface SocketErrorPayload {
  code: string;
  message: string;
  detail: string | null;
}

export interface RoomHook {
  snapshot: RoomSnapshot | null;
  chat: ChatView[];
  error: SocketErrorPayload | null;
  clearError: () => void;
  /** 서버가 다른 곳에서의 접속 때문에 이 연결을 끊었는가 (Q-06) */
  terminated: boolean;
  /**
   * ★ 도배 억제 안내 (Q-18). 본인에게만 온다.
   *   ★ 토스트로 띄우지 않는다 — 입력 중에 뜨는 알림이므로 iOS 키보드에 가려질 수 있다.
   *     ★ 그래서 입력창 바로 위에 인라인으로 표시한다 (C-8 판단).
   */
  throttledUntil: number | null;
  /** ★ R048 — 무엇이 잠겼나 (채팅 · 이모티콘) */
  throttledKind: 'chat' | 'emoji' | 'special';
}

export function useRoom(socket: Socket | null): RoomHook {
  const [snapshot, setSnapshot] = useState<RoomSnapshot | null>(null);
  // ★ R066 — 소켓 이벤트 안에서 "지금 방에 있나" 를 읽는다(재접속 · NOT_IN_ROOM)
  const snapRoomRef = useRef<string | null>(null);
  snapRoomRef.current = snapshot?.room.id ?? null;
  const [chat, setChat] = useState<ChatView[]>([]);
  const [error, setError] = useState<SocketErrorPayload | null>(null);
  const [terminated, setTerminated] = useState(false);
  const [throttledUntil, setThrottledUntil] = useState<number | null>(null);
  const [throttledKind, setThrottledKind] = useState<'chat' | 'emoji' | 'special'>('chat');

  useEffect(() => {
    if (!socket) return undefined;

    const onState = (snap: RoomSnapshot) => {
      setSnapshot(snap);
      setChat(snap.chat);
      setError(null);
    };

    const patchPlayers = (payload: { players?: PlayerView[]; activeCount?: number }) => {
      setSnapshot((prev) => {
        if (!prev) return prev;
        // ★ R034 — 내 닉네임이 바뀌었을 수 있다 (로비에서 이름 바꾸기)
        const meNow = payload.players?.find((p) => p.accountId === prev.me.accountId);
        return {
          ...prev,
          me: meNow && meNow.nickname !== prev.me.nickname ? { ...prev.me, nickname: meNow.nickname } : prev.me,
          players: payload.players ?? prev.players,
          room: {
            ...prev.room,
            activeCount: payload.activeCount ?? prev.room.activeCount,
          },
        };
      });
    };

    const onConnectionChanged = (payload: {
      accountId: string;
      connected: boolean;
      activeCount: number;
    }) => {
      setSnapshot((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          // ★ 표시용 connected 는 서버가 5초 유예 뒤에 room.playersUpdated 로 알려준다.
          //   여기서는 재접속(connected=true)만 즉시 반영한다.
          players: payload.connected
            ? prev.players.map((p) =>
                p.accountId === payload.accountId ? { ...p, connected: true } : p,
              )
            : prev.players,
          room: { ...prev.room, activeCount: payload.activeCount },
        };
      });
    };

    const onHostChanged = (payload: { hostAccountId: string }) => {
      setSnapshot((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          room: { ...prev.room, hostAccountId: payload.hostAccountId },
          me: { ...prev.me, isHost: prev.me.accountId === payload.hostAccountId },
          players: prev.players.map((p) => ({
            ...p,
            isHost: p.accountId === payload.hostAccountId,
          })),
        };
      });
    };

    const onChat = (message: ChatView) => {
      setChat((prev) => {
        // 중복 방지. 재접속 스냅샷과 실시간 메시지가 겹칠 수 있다
        if (prev.some((m) => m.id === message.id)) return prev;
        const next = [...prev, message];
        return next.length > 500 ? next.slice(next.length - 500) : next;
      });
    };

    const onLeft = () => {
      setSnapshot(null);
      setChat([]);
    };
    // ★★★ R142 E3 (찬종 12-06 "정답이 든 채팅은 안 보내지는데 아무 알림이 없다") — 캐치마인드 · 라이어가 거부한 글은 보낸 사람의 채팅 칸에만 안내 한 줄
    const onChatRejected = (p: { message?: string }) => {
      if (!p?.message) return;
      const ts = Date.now();
      setChat((prev) => {
        const last = prev[prev.length - 1];
        const next = [...prev, { id: `local-${ts}-${prev.length}`, seq: last?.seq ?? 0, accountId: '', nickname: '', colorIndex: 0, text: p.message!, masked: false, ts, system: true, local: true }];
        return next.length > 500 ? next.slice(next.length - 500) : next;
      });
    };

    // ── Phase 2 이벤트
    //   ★ 클라이언트는 서버가 보낸 값을 그대로 반영한다.
    //     설정값을 스스로 계산하거나 상태를 스스로 전이시키지 않는다 (guide 44·45절).

    const onSettingsUpdated = (payload: {
      settings: RoomSettings;
      settingsLocked?: boolean;
      availableQuestionCount: number | null;
    }) => {
      setSnapshot((prev) =>
        prev
          ? {
              ...prev,
              room: {
                ...prev.room,
                settings: payload.settings,
                settingsLocked: payload.settingsLocked ?? prev.room.settingsLocked,
                availableQuestionCount: payload.availableQuestionCount,
              },
            }
          : prev,
      );
    };

    const onExperienceRates = (payload: { rates: ExperienceRate[] }) => {
      setSnapshot((prev) => (prev ? { ...prev, experienceRates: payload.rates } : prev));
    };

    const onCountdownStarted = (payload: {
      endsAt: number;
      state: string;
      settingsLocked: boolean;
      settings: RoomSettings;
    }) => {
      setSnapshot((prev) =>
        prev
          ? {
              ...prev,
              room: {
                ...prev.room,
                state: payload.state,
                settings: payload.settings,
                settingsLocked: payload.settingsLocked,
              },
              countdown: { endsAt: payload.endsAt },
            }
          : prev,
      );
    };

    const onCountdownCancelled = (payload: {
      state: string;
      settingsLocked: boolean;
      settings: RoomSettings;
    }) => {
      setSnapshot((prev) =>
        prev
          ? {
              ...prev,
              room: {
                ...prev.room,
                state: payload.state,
                settings: payload.settings,
                settingsLocked: payload.settingsLocked,
              },
              countdown: null,
            }
          : prev,
      );
    };

    const onGameStarted = (payload: {
      gameId: string | null;
      totalQuestions: number;
      state: string;
    }) => {
      setSnapshot((prev) =>
        prev
          ? {
              ...prev,
              room: { ...prev.room, state: payload.state, settingsLocked: true },
              countdown: null,
              game: {
                gameId: payload.gameId,
                totalQuestions: payload.totalQuestions,
                questionIndex: 0,
              },
              // ★ 새 게임이 시작되면 직전 게임의 흔적을 지운다
              question: null,
              resolution: null,
              skip: null,
              result: null,
              paused: null,
            }
          : prev,
      );
    };

    // ── ★★ Phase 3 이벤트
    //   ★ 클라이언트는 서버가 보낸 값을 그대로 반영한다.
    //     ★ 상태를 스스로 전이시키지 않는다 (guide 44·45절).

    const onQuestionStarted = (p: QuestionView & { state: string }) => {
      setSnapshot((prev) =>
        prev
          ? {
              ...prev,
              room: { ...prev.room, state: p.state },
              question: {
                epoch: p.epoch,
                index: p.index,
                total: p.total,
                text: p.text,
                categoryName: p.categoryName,
                // ★★★ R125 C1 — 문제 등급(카드 머리 점 다섯)
                grade: p.grade ?? null,
                startedAt: p.startedAt,
                endsAt: p.endsAt,
                experiencedPlayers: p.experiencedPlayers,
                selfExperienced: p.selfExperienced,
                // ★ 문제 시작 시점에는 힌트가 없다. 서버가 남은 15초에 push 한다 (R034)
                hint: null,
                hintRevealed: false,
                // ★ R028 — 일반 힌트도 남은 30초에 서버가 push 한다 (R034)
                generalHint: null,
                // ★★ R040 — 있음/없음 여부는 처음부터 온다
                hasGeneralHint: p.hasGeneralHint,
                // ★★★ R128 — 유튜브 기출 딱지
                video: p.video ?? null,
                questionId: p.questionId,
                song: p.song ?? null,
              },
              resolution: null,
              minigame: null,
              // ★★ R034 — 기준 인원은 바로 뒤따르는 skip.voteUpdated 가 채운다 (서버가 문제 시작 때 보낸다).
              //   ★ 옛 코드는 여기서 직전 값을 이어받았는데, 정답 공개 때 null 로 지워져 있어서
              //     **기준 인원이 늘 null** 이었다 → 투표 버튼·Alt+S 가 꺼져 있었다 (스킵이 "아예 안 되던" 원인)
              skip: { votes: 0, threshold: prev.skip?.threshold ?? null, selfVoted: false },
              result: null,
              game: prev.game
                ? { ...prev.game, questionIndex: p.index }
                : { gameId: null, totalQuestions: p.total, questionIndex: p.index },
            }
          : prev,
      );
    };

    const onExperiencedUpdated = (p: {
      epoch: number;
      experiencedPlayers: { accountId: string; nickname: string; colorIndex: number }[];
      selfExperienced: boolean;
    }) => {
      setSnapshot((prev) => {
        if (!prev?.question || prev.question.epoch !== p.epoch) return prev;
        return {
          ...prev,
          question: {
            ...prev.question,
            experiencedPlayers: p.experiencedPlayers,
            selfExperienced: p.selfExperienced,
          },
        };
      });
    };

    const onHint = (p: { epoch: number; hint: string | null; tags?: import('@quiz/shared').HintTags | null }) => {
      setSnapshot((prev) => {
        // ★ 낡은 힌트를 새 문제에 붙이지 않는다. epoch 로 확인한다
        if (!prev?.question || prev.question.epoch !== p.epoch) return prev;
        return { ...prev, question: { ...prev.question, hint: p.hint, hintTags: p.tags ?? null, hintRevealed: true } };
      });
    };

    // ★★ R028 — 일반 힌트 (남은 20초)
    const onGeneralHint = (p: { epoch: number; hint: string }) => {
      setSnapshot((prev) => {
        if (!prev?.question || prev.question.epoch !== p.epoch) return prev;
        return { ...prev, question: { ...prev.question, generalHint: p.hint } };
      });
    };

    const onResolved = (p: ResolutionView & { state: string; scores: { accountId: string; score: number }[] }) => {
      setSnapshot((prev) => {
        if (!prev) return prev;
        // ★ R065 — 제보 메뉴 최근 목록(같은 판 · 같은 문항은 한 번만)
        const qid = p.questionId ?? prev.question?.questionId;
        // ★ R102 (#129) — 공개된 정답도 담는다(질문 앞 24자만으로는 어느 문제인지 못 알아본다)
        if (qid && prev.question) noteRecentQuestion(prev.game?.gameId ?? null, qid, prev.question.index, prev.question.text, p.displayAnswer ?? null);
        const scoreById = new Map(p.scores.map((s) => [s.accountId, s.score]));
        return {
          ...prev,
          room: { ...prev.room, state: p.state },
          players: prev.players.map((pl) => ({
            ...pl,
            score: scoreById.get(pl.accountId) ?? pl.score,
          })),
          resolution: {
            epoch: p.epoch,
            questionId: p.questionId,
            reason: p.reason,
            winnerAccountId: p.winnerAccountId,
            displayAnswer: p.displayAnswer,
            winnerAnswer: p.winnerAnswer ?? null,
            explanation: p.explanation,
            nextAt: p.nextAt,
            index: prev.question?.index ?? 0,
            text: prev.question?.text ?? '',
            late: [],
            song: p.song ?? null,
            // ★★★ R128 — 유튜브 기출 영상 줄 · 정답자 점수(+1 · +2)
            video: p.video ?? null,
            gain: p.gain,
          },
          // ★ 정답이 공개되면 스킵 투표는 끝난다
          skip: null,
        };
      });
    };

    const onSkipUpdated = (p: {
      epoch: number;
      votes: number;
      threshold: number | null;
      activeCount: number;
      /** ★ R034 — 받는 사람 본인이 투표했는가 (본인 것만 온다) */
      selfVoted?: boolean;
    }) => {
      setSnapshot((prev) => {
        if (!prev) return prev;
        // ★ 낡은 epoch 의 투표 현황을 새 문제에 붙이지 않는다
        if (prev.question && prev.question.epoch !== p.epoch) return prev;
        // ★ 정답 공개 뒤 늦게 온 현황은 버린다
        if (prev.resolution && prev.resolution.epoch === p.epoch) return prev;
        return {
          ...prev,
          room: { ...prev.room, activeCount: p.activeCount },
          skip: {
            votes: p.votes,
            threshold: p.threshold,
            // ★★ R034 — 서버가 **본인 것만** 보낸다 (명단 비공개는 그대로).
            //   ★ 옛 코드는 이 값을 받지 않고 늘 false 로 두었다 → 투표 취소가 되지 않았다
            selfVoted: p.selfVoted ?? prev.skip?.selfVoted ?? false,
          },
        };
      });
    };

    // ★★ R038 — 뒷북 명단 갱신 (늦게 온 사람이 생길 때마다 전체 명단이 온다)
    const onLate = (p: { epoch: number; late: LateAnswerView[] }) => {
      setSnapshot((prev) => {
        if (!prev?.resolution || prev.resolution.epoch !== p.epoch) return prev;
        return { ...prev, resolution: { ...prev.resolution, late: p.late } };
      });
    };

    const onGameResult = (p: GameResultView) => {
      setSnapshot((prev) =>
        prev
          ? {
              ...prev,
              room: { ...prev.room, state: 'GAME_RESULT' },
              minigame: null,
              question: null,
              resolution: null,
              skip: null,
              result: p,
              players: prev.players.map((pl) => {
                const r = p.ranking.find((x) => x.accountId === pl.accountId);
                return r ? { ...pl, score: r.score } : pl;
              }),
            }
          : prev,
      );
    };

    const onReturnedToLobby = (p: {
      state: string;
      settings: RoomSettings;
      settingsLocked: boolean;
      players: PlayerView[];
      activeCount: number;
    }) => {
      setSnapshot((prev) =>
        prev
          ? {
              ...prev,
              room: {
                ...prev.room,
                state: p.state,
                settings: p.settings,
                settingsLocked: p.settingsLocked,
                activeCount: p.activeCount,
              },
              players: p.players,
              game: null,
              question: null,
              resolution: null,
              skip: null,
              result: null,
              paused: null,
              countdown: null,
              minigame: null,
            }
          : prev,
      );
    };

    // ── ★★★ R050 — 미니게임 (단계가 바뀔 때마다 · 누가 제출할 때마다 전체 보기가 온다)
    const onMinigameState = (p: { state: string; minigame: MinigameView | null }) => {
      // ★ 받은 순간(기기 시계 · performance.now) — 케이크 기다리기는 "시작 신호를 받은 때" 부터 잰다 (네트워크 지연이 잰 시간에 끼지 않게)
      const receivedAt = performance.now();
      // ★ R065 — 제보 메뉴 최근 목록: play 단계에 들어선 판(문항 있는 게임은 문항마다)
      const m = p.minigame;
      // ★★ R136 B-6 — 정답 공개 때 한 번 더(판 중 겉 번호 → 진짜 번호로 바꾼다)
      if (m && (m.phase === 'play' || m.phase === 'roundResult')) noteRecentMinigame(m.token, m.roundIndex, m.key, m.round?.itemId ?? null);
      setSnapshot((prev) => (prev ? { ...prev, room: { ...prev.room, state: p.state }, minigame: p.minigame ? { ...p.minigame, receivedAt } : null } : prev));
    };
    const onLiarState = (p: { state: string; liar: LiarView | null }) => {
      setSnapshot((prev) => (prev ? { ...prev, room: { ...prev.room, state: p.state }, liar: p.liar } : prev));
    };
    const onDrawState = (p: { state: string; draw: DrawView | null }) => {
      setSnapshot((prev) => (prev ? { ...prev, room: { ...prev.room, state: p.state }, draw: p.draw } : prev));
    };
    const onMinigameEnded = (p: { state: string }) => {
      setSnapshot((prev) =>
        prev
          ? {
              ...prev,
              room: { ...prev.room, state: p.state },
              minigame: null,
            }
          : prev,
      );
    };

    const onThrottled = (p: { retryAfterMs: number; kind?: 'chat' | 'emoji' | 'special' }) => {
      setThrottledUntil(Date.now() + p.retryAfterMs);
      // ★ R049 — 특별 이모티콘은 따로 센다 (5초 5회 — R066)
      setThrottledKind(p.kind === 'emoji' || p.kind === 'special' ? p.kind : 'chat');
    };

    // ── ★★ Phase 5 — 일시정지 (R015)
    const onPaused = (p: {
      state: string;
      pausedFrom: string;
      remainingMs: number;
      pausedAt: number;
      abandonAt: number;
    }) => {
      setSnapshot((prev) =>
        prev
          ? {
              ...prev,
              room: { ...prev.room, state: p.state },
              paused: {
                pausedFrom: p.pausedFrom,
                remainingMs: p.remainingMs,
                pausedAt: p.pausedAt,
                abandonAt: p.abandonAt,
                returned: prev.room.activeCount,
                total: prev.players.length,
                // ★ 서버가 계산해 보내는 값이지만 이 이벤트에는 없다.
                //   ★ 방장이면 재개할 수 있다. 정확한 값은 다음 스냅샷·상태 갱신이 채운다
                canResume: prev.me.isHost,
              },
              skip: null,
            }
          : prev,
      );
    };

    const onPauseStatus = (p: { returned: number; total: number; abandonAt: number }) => {
      setSnapshot((prev) =>
        prev?.paused
          ? {
              ...prev,
              room: { ...prev.room, activeCount: p.returned },
              paused: {
                ...prev.paused,
                returned: p.returned,
                total: p.total,
                abandonAt: p.abandonAt,
                canResume: prev.me.isHost && p.returned >= 1,
              },
            }
          : prev,
      );
    };

    const onResumed = (p: {
      state: string;
      epoch: number | null;
      endsAt: number | null;
      nextAt: number | null;
      countdownEndsAt: number | null;
    }) => {
      setSnapshot((prev) => {
        if (!prev) return prev;
        // ★★ 서버가 보낸 새 종료 시각을 그대로 쓴다. 스스로 계산하지 않는다
        const question =
          prev.question && p.endsAt !== null ? { ...prev.question, endsAt: p.endsAt } : prev.question;
        return {
          ...prev,
          room: { ...prev.room, state: p.state },
          paused: null,
          question,
          countdown: p.countdownEndsAt !== null ? { endsAt: p.countdownEndsAt } : prev.countdown,
        };
      });
    };

    socket.on('room.state', onState);
    socket.on('question.started', onQuestionStarted);
    socket.on('question.experiencedUpdated', onExperiencedUpdated);
    socket.on('question.hint', onHint);
    socket.on('question.generalHint', onGeneralHint);
    socket.on('question.resolved', onResolved);
    socket.on('skip.voteUpdated', onSkipUpdated);
    socket.on('question.lateAnswers', onLate);
    socket.on('game.result', onGameResult);
    socket.on('game.returnedToLobby', onReturnedToLobby);
    socket.on('chat.throttled', onThrottled);
    socket.on('minigame.state', onMinigameState);
    socket.on('liar.state', onLiarState);
    socket.on('draw.state', onDrawState);
    socket.on('minigame.ended', onMinigameEnded);
    socket.on('game.paused', onPaused);
    socket.on('game.pauseStatus', onPauseStatus);
    socket.on('game.resumed', onResumed);
    socket.on('room.playerJoined', patchPlayers);
    socket.on('room.playerLeft', patchPlayers);
    socket.on('room.playersUpdated', patchPlayers);
    socket.on('room.connectionChanged', onConnectionChanged);
    socket.on('room.hostChanged', onHostChanged);
    socket.on('chat.message', onChat);
    socket.on('draw.chatRejected', onChatRejected);
    socket.on('liar.chatRejected', onChatRejected);
    socket.on('room.left', onLeft);
    // ★★ R041 — 방장이 강퇴·차단했다: 방 목록으로 돌아가고 짧게 알린다
    const onKicked = (p: { roomId: string; banned: boolean; admin?: boolean }) => {
      onLeft();
      setError({
        code: p.admin ? 'ADMIN_CLOSED' : p.banned ? 'BANNED' : 'KICKED',
        // ★★★ R147 2부 — 운영자가 관리 페이지에서 방을 닫음(지금 "내보냄" 길 그대로 · 새 화면 없음)
        message: p.admin ? '운영자가 방을 닫았어요' : p.banned ? '방장이 이 방에서 차단했어요. 이 방에는 다시 들어갈 수 없어요.' : '방장이 이 방에서 내보냈어요.',
        detail: null,
      });
    };
    socket.on('room.kicked', onKicked);
    // ★★ R066 (D-293 · 찬종 #41) — 재접속했더니 방에서 빠져 있다(끊긴 사이 제한 시간이 지남) · 또는 방 화면인데 서버가 NOT_IN_ROOM →
    //   방 상태를 비우고 시작 화면으로 + 알림(다시 들어가기). 방 화면을 띄워 둔 채 "참가한 상태가 아닙니다" 만 뜨던 꼴을 없앤다
    const dropRoom = () => {
      const roomId = snapRoomRef.current;
      if (roomId === null) return false;
      onLeft();
      setError({ code: 'LEFT_BY_DISCONNECT', message: '연결이 끊겨 방에서 나왔어요', detail: roomId });
      return true;
    };
    const onNotInRoom = () => {
      dropRoom();
    };
    socket.on('room.notInRoom', onNotInRoom);
    const onError = (e: SocketErrorPayload) => {
      if (e?.code === 'NOT_IN_ROOM' && dropRoom()) return;
      // ★★★ R162 — 손님은 못 하는 일: 알림 대신 가입 안내 창(GuestHost — 판 도중에는 띄우지 않는다)
      if (e?.code === 'GUEST') {
        openGuestGate(e.detail);
        return;
      }
      setError(e);
    };
    socket.on('lobby.settingsUpdated', onSettingsUpdated);
    // ★★★ R117 — 정원 · 잠금 · 종류가 바뀌었다(방 전원 · 비밀번호는 방장에게만 실려 온다)
    const onAccess = (p: { maxPlayers: number; locked: boolean; kind: 'quiz' | 'draw' | 'liar'; password?: string | null }) => {
      setSnapshot((prev) => {
        if (!prev || !prev.room.gongbang) return prev;
        const password = p.password !== undefined ? p.password : p.locked ? prev.room.gongbang.password : null;
        return { ...prev, room: { ...prev.room, maxPlayers: p.maxPlayers, gongbang: { kind: p.kind, locked: p.locked, password } } };
      });
    };
    socket.on('room.accessUpdated', onAccess);
    const onBot = (bot: BotRoomView | null) => setSnapshot((prev) => (prev ? { ...prev, bot } : prev));
    socket.on('room.bot', onBot);
    // ★★★ R179 — 혼자 하기 결과의 도담 한마디(결과보다 늦게 온다)
    const onBotPick = (p: { gameId: string | null; pick: BotPickView | null }) =>
      setSnapshot((prev) => (prev?.result?.solo && prev.result.gameId === p.gameId ? { ...prev, result: { ...prev.result, solo: { ...prev.result.solo, pick: p.pick } } } : prev));
    socket.on('game.botPick', onBotPick);
    // ★★★ R180 — 도담 값 정산(낸 사람에게만) · 포인트가 바뀌면 샵 잔액을 다시 읽는다
    const onBotPoints = (p: { gameId: string | null; points: BotPointsView }) => {
      setSnapshot((prev) => (prev?.result && prev.result.gameId === p.gameId ? { ...prev, result: { ...prev.result, botPoints: p.points } } : prev));
      window.dispatchEvent(new Event('qw:grants'));
    };
    const onPointsChanged = () => window.dispatchEvent(new Event('qw:grants'));
    socket.on('game.botPoints', onBotPoints);
    socket.on('points.changed', onPointsChanged);
    socket.on('lobby.experienceRates', onExperienceRates);
    socket.on('game.countdownStarted', onCountdownStarted);
    socket.on('game.countdownCancelled', onCountdownCancelled);
    socket.on('game.started', onGameStarted);
    socket.on('error', onError);
    socket.on('session.terminated', () => setTerminated(true));

    return () => {
      socket.off('room.state', onState);
      socket.off('room.accessUpdated', onAccess);
      socket.off('room.bot', onBot);
      socket.off('game.botPick', onBotPick);
      socket.off('game.botPoints', onBotPoints);
      socket.off('points.changed', onPointsChanged);
      socket.off('question.started', onQuestionStarted);
      socket.off('question.experiencedUpdated', onExperiencedUpdated);
      socket.off('question.hint', onHint);
      socket.off('question.generalHint', onGeneralHint);
      socket.off('question.resolved', onResolved);
      socket.off('skip.voteUpdated', onSkipUpdated);
      socket.off('question.lateAnswers', onLate);
      socket.off('game.result', onGameResult);
      socket.off('game.returnedToLobby', onReturnedToLobby);
      socket.off('chat.throttled', onThrottled);
      socket.off('minigame.state', onMinigameState);
      socket.off('liar.state', onLiarState);
      socket.off('draw.state', onDrawState);
      socket.off('minigame.ended', onMinigameEnded);
      socket.off('game.paused', onPaused);
      socket.off('game.pauseStatus', onPauseStatus);
      socket.off('game.resumed', onResumed);
      socket.off('room.playerJoined', patchPlayers);
      socket.off('room.playerLeft', patchPlayers);
      socket.off('room.playersUpdated', patchPlayers);
      socket.off('room.connectionChanged', onConnectionChanged);
      socket.off('room.hostChanged', onHostChanged);
      socket.off('chat.message', onChat);
      socket.off('draw.chatRejected', onChatRejected);
      socket.off('liar.chatRejected', onChatRejected);
      socket.off('room.left', onLeft);
      socket.off('room.kicked', onKicked);
      socket.off('lobby.settingsUpdated', onSettingsUpdated);
      socket.off('lobby.experienceRates', onExperienceRates);
      socket.off('game.countdownStarted', onCountdownStarted);
      socket.off('game.countdownCancelled', onCountdownCancelled);
      socket.off('game.started', onGameStarted);
      socket.off('error', onError);
      socket.off('room.notInRoom', onNotInRoom);
    };
  }, [socket]);

  return {
    snapshot,
    chat,
    error,
    clearError: () => setError(null),
    terminated,
    throttledUntil,
    throttledKind,
  };
}
