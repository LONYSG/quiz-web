// =============================================================================
// 메모리 방 모델
//
// ★★ 이 구조 위에 Phase 3의 게임 상태가 얹힌다. 뼈대를 잘못 세우면 전부 뜯어야 한다.
//
// 왜 메모리인가 (docs/07-DECISIONS.md D-008)
//   guide 48절이 "진행 중인 실시간 게임 상태는 서버 메모리와 DB를 적절히 조합해 구현할 수 있다"고
//   명시적으로 허용한다. 참가자 접속 상태는 초 단위로 바뀌므로 DB에 반영하면 DB를 계속 깨워 둔다.
//   그리고 서버가 재시작되면 소켓이 전부 끊기므로 참가자 목록을 복원해도 의미가 없다.
//   DB에는 rooms 레코드만 둔다.
//
// ★ Phase 3에서 여기에 추가될 것 (지금은 자리만 비워 둔다)
//   game / currentQuestion / skipVotes / scores / paused
//   필드를 미리 선언해 두면 Phase 3에서 채우기만 하면 되고,
//   스냅샷 생성 함수(snapshot.ts)도 구조를 바꿀 필요가 없다.
// =============================================================================

import type { QuestionResolution, RoomState } from '@quiz/shared';
import type { PoolQuestion } from '../db/questionPool.js';
import type { SelectionStage } from '../game/select.js';

export interface Player {
  accountId: string;
  nickname: string;
  /** ★ R039 — 프로필 사진 버전(올린 시각 ms). null 이면 이름 첫 글자 아바타 */
  avatarV: number | null;
  /** 색상 팔레트 인덱스. 게임 세션 동안 유지되고 재접속해도 같다 (guide 35절) */
  colorIndex: number;
  /** 입장 순서. 방장 이전 순서를 결정한다 (입장이 가장 빠른 활성 플레이어) */
  joinOrder: number;
  /** 현재 소켓이 붙어 있는가 */
  connected: boolean;
  socketId: string | null;
  /**
   * 끊긴 시각. null이면 접속 중.
   * ★ 점수판의 "접속 종료" 표시는 끊긴 뒤 5초가 지나야 나타난다 (Q-15 보완).
   *   새로고침은 보통 1~3초라 즉시 표시하면 표기가 깜빡여 사용자 경험이 나쁘다.
   *   ★ 단 스킵 분모와 활성 인원 판정은 끊김 즉시 반영한다 (Q-29). 두 축을 분리한다.
   */
  disconnectedAt: number | null;
  /** 현재 게임에서의 점수. Phase 3에서 사용한다 */
  score: number;
  /**
   * ★ R046 — 끊긴 채로 지난 시간(ms). 전원이 끊긴 동안은 늘지 않는다(일시정지 중 시계 멈춤).
   *   DISCONNECT_REMOVE_MS 에 닿으면 나간 것과 똑같이 빠진다. 다시 붙으면 0.
   */
  awayMs: number;
  /**
   * ★★★ R079 (D-335) — 팀전 팀. 팀전을 켜는 순간 joinOrder 번갈아 자동 · 새 입장은 적은 팀.
   *   팀전을 끄면 값은 남되 화면에는 안 보낸다(snapshot 이 teamMode 일 때만 보냄 · 다시 켜면 다시 자동).
   */
  /** ★★★ R162 — 손님(가입 전) · 손님 프로필 색(같은 이름 손님끼리 다름 — 방 색 고를 때 먼저) */
  isGuest?: boolean;
  guestColor?: number | null;
  /** ★★★ R178 — 지인(accounts.is_friend — 들어올 때 · 봇을 넣을 때 읽은 값) */
  isFriend?: boolean;
  /** 손님일 때 접속 IP(이 방에서 차단되면 bannedGuestIps 에 — 기록에는 안 남김) */
  guestIp?: string;
  team: import('@quiz/shared').Team | null;
}

export interface RoomSettings {
  questionCount: number;
  startMode: 'instant' | 'countdown';
  countdownSec: number;
  /**
   * ★★★ 난이도 단계 (R069 · docs/19 §5) — 초급 · 중급 · 고급 중 하나. 출제 풀 = 그 단계가 읽는 등급(levelScores) ·
   *   한 판의 문항은 등급 비율(planGrades)로 · 출제 가능 수(Q-21) · 다시 하기(Q-31) 가 이 값을 따른다.
   */
  level: import('@quiz/shared').DifficultyLevel;
  /**
   * ★ 출제할 분야 묶음 (R034). 출제 가능 수·출제 풀·다시 하기가 난이도와 함께 이 값을 따른다.
   */
  topics: import('@quiz/shared').GameTopic[];
  /** ★★ R050 — 미니게임 포함 (기본 꺼짐) */
  minigames: boolean;
  /** ★ R050 — 넣을 미니게임 (기본 전부) */
  minigameKeys: import('@quiz/shared').MinigameKey[];
  /** ★★★ R057 — 미니게임만 (기본 꺼짐 — D-249) · 그때의 미니게임 수(2~10) */
  minigameOnly: boolean;
  minigameRounds: number;
  /** ★★★ R079 — 팀전 (기본 꺼짐 · D-329) */
  teamMode: boolean;
  /** ★★★ R082 — 방식 'quiz' · 'minigame' · 'liar' (D-339 — minigameOnly 와 맞춰 둔다) */
  mode: import('@quiz/shared').RoomMode;
  /** ★ R088 (D-345) — 라이어 모드(기본형 · 바보형) */
  liarMode: import('@quiz/shared').LiarMode;
  /** ★★★ R142 F5 — 라이어 설명 바퀴 1 · 2 */
  liarLaps: number;
  /** ★ R090 (D-347) — 라이어 · 캐치마인드 제시어 주제(null = optIn 아닌 세트 전부) */
  liarTopics: string[] | null;
  drawTopics: string[] | null;
  /** ★★★ R096 — 노래 맞히기: 곡 수(5~20) · 분류 · 연대 · 20세기 명곡 · 한국 장르(shared songMode) */
  songCount: number;
  songCategories: import('@quiz/shared').SongCategory[];
  songDecades: import('@quiz/shared').SongDecade[];
  songLegend: boolean;
  songGenres: import('@quiz/shared').SongKrGenre[];
}

/**
 * 진행 중인 게임 (Phase 2에서 도입).
 *
 * ★ Phase 2 범위는 "게임이 시작되기 직전 상태까지" 다.
 *   레코드를 만들고 상태를 QUESTION_ACTIVE 로 올리는 것까지 하고, 문제는 내지 않는다.
 *   questionIndex 와 epoch 는 Phase 3에서 [문제 시작 공통 절차]가 올린다.
 */
export interface ActiveGame {
  /**
   * games.id. ★ null 인 구간이 존재한다.
   *   상태 전이는 동기로 즉시 끝내고 DB INSERT 는 그 뒤에 await 하기 때문이다.
   *   순서를 뒤집으면 INSERT 를 기다리는 사이에 tick 이 한 번 더 돌아
   *   같은 게임이 두 번 시작될 수 있다.
   *   ★ Phase 3에서 game_questions INSERT 는 이 값이 채워진 뒤에만 해야 한다.
   */
  gameId: string | null;
  /** 진행할 문제 수. 설정값과 같다 (출제 가능 수는 이미 검증되었다) */
  totalQuestions: number;
  /** 시작 시점 출제 가능 수 (Q-21 검증 결과). games.planned_question_count 와 같다 */
  availableAtStart: number;
  startedAt: number;
  /** 1-based. 0 이면 아직 첫 문제 전이다 */
  questionIndex: number;
  /**
   * 문제 세대 번호 (R003 2-3 장치 B).
   *
   * ★★ 이것이 이 게임에서 가장 중요한 안전 장치다.
   *   QUESTION_RESOLVED 구간(5초)에 친 메시지가 네트워크 지연으로 다음 문제 시작
   *   직후 도착하면, 상태 검사는 통과한다(이미 QUESTION_ACTIVE 다).
   *   ★ 그 메시지가 우연히 새 문제의 정답과 같으면 정답 처리된다.
   *   ★ guide 20절이 명시적으로 금지한 상황이다.
   *   → 클라이언트가 보고 있던 epoch 를 함께 보내고, 다르면 판정하지 않는다.
   *
   * ★ 증가 시점은 **새 문제를 시작할 때뿐**이다.
   *   ★ 재개(PAUSED → 원래 상태)에서는 증가시키지 않는다. 같은 문제를 이어서 한다.
   */
  epoch: number;

  // ── ★ Phase 3에서 추가한 것들
  /**
   * ★ 출제 대상 전체. 게임 시작 때 한 번 읽어 둔다 (D-054 성능 항목).
   *   ★ 매 문제마다 DB 를 다시 읽으면 문제 시작 절차가 느려지고,
   *     그 절차는 30초 타이머 시작 전에 끝나야 한다.
   */
  pool: PoolQuestion[];
  /** ★ 계정 → 경험한 문제 id. 선정과 경험자 배지에 쓴다 */
  experienced: Map<string, Set<string>>;
  /** 이 게임에서 이미 출제한 문제 id. ★ guide 20절 */
  usedQuestionIds: Set<string>;
  /**
   * ★★ 이 게임에서 이미 쓴 정규화 정답 (Q-76 / D-054).
   *   ★ 대표 정답이 아니라 **복수 정답 배열 전체**를 넣는다.
   *     근거: 판정이 answer_norm 전체로 이루어지므로 중복 기준도 같아야 한다.
   */
  usedAnswerNorms: Set<string>;
  /**
   * ★★ R050 (C66 · D-233) — 이 판에서 보여 준 문제들의 질문 · 일반 힌트 · 해설을 정규화해 이은 글.
   *   다음 문제 선정이 "이미 보여 준 글에 정답이 들어 있는 후보" 를 같은 단계 안에서 뒤로 미룬다.
   */
  shownNorm: string;
  /** ★★ R050 — 미니게임: 한 바퀴 섞어 둔 차례 · 바로 앞 키 · 이미 연 자리(문제 번호) */
  minigameBag: import('@quiz/shared').MinigameKey[];
  lastMinigameKey: import('@quiz/shared').MinigameKey | null;
  minigameDoneAt: number[];
  /**
   * ★★★ R052 — 퀴즈류 미니게임 문항(적재본)과 참가자 경험("키|문항 id"). 게임 시작 때 한 번 읽는다(퀴즈 풀과 같은 꼴).
   *   미니게임 포함이 꺼졌거나 퀴즈류를 고르지 않았으면 null — 그때는 피지컬만 나온다.
   */
  minigameQuiz: { data: import('../db/minigameItems.js').QuizData; experienced: Map<string, Set<string>>; /** ★ R066 — 이번 게임에서 쓴 소재 */ used?: Set<string>; /** ★ R080 — 주제 세트 · 이 게임에서 쓴 주제 */ topics?: import('../db/topics.js').TopicStore | null; usedTopics?: Set<string> } | null;
  /**
   * ★★★ R057 — 미니게임만 판(D-249). 퀴즈 판이면 null.
   *   total = 할 미니게임 수 · done = 끝난 수 · totals = 계정 → 순위 점수 합(미니게임마다 참가자 수 − 최종 순위 + 1) · lastRank = 마지막 미니게임의 최종 순위(동점 가르기)
   */
  mgSeries: { total: number; done: number; totals: Map<string, number>; lastRank: Map<string, number> } | null;
  /** ★★★ R082 — 라이어 판(방식 liar · D-339). 다른 방식이면 null */
  liar: import('../liar/engine.js').LiarRun | null;
  /** ★★★ R083 — 캐치마인드 판(방식 draw · D-340). 다른 방식이면 null */
  draw: import('../draw/engine.js').DrawRun | null;
  /** ★★★ R180 — 이 게임에 쓰는 특별 주문(시작할 때 정해진다 — 게임 중에는 안 바뀐다) · 도담이 끝났을 때 한 번 부를 정산(값을 받을 문제 수) */
  botOrder?: string | null;
  /** ★ R184 — 라이어: 이 게임 내내 쓸 글 */
  botVoice?: import('@quiz/shared').BotVoice | null;
  botEnd?: (played: number) => void;
  /** ★★★ R096 — 노래 맞히기 판(방식 song · D-353 — 퀴즈 흐름 그대로 · 문항 = 곡). 다른 방식이면 null(없음) */
  song?: import('../song/mode.js').SongRun | null;
  /** 정답 공개 뒤 5초 대기 구간의 정보. QUESTION_RESOLVED 에서만 값이 있다 */
  resolution: Resolution | null;
  /**
   * ★ 실제로 끝난 문제 수. games.ended_question_count 에 기록한다.
   *   ★ questionIndex 와 다를 수 있다 — 진행 중인 문제는 아직 끝나지 않았다.
   */
  endedQuestionCount: number;
  /** ★ 3단계 선정이 발동한 횟수. 운영자용 관측값이다 (D-054) */
  stage3Count: number;
  /** ★★★ R069 — 등급 계획(길이 = 문항 수 · 문항 i 의 목표 등급 = gradePlan[i] · planGrades 로 섞음) · 가장 어려운 칸 등급 */
  gradePlan: number[];
  /** ★★★ R138 K — 이모지 문항 자리(문항 번호 1부터 · planEmojiSlots) · 풀을 둘로 나눈 것(판 시작 때 한 번) */
  emojiSlots?: Set<number>;
  poolEmoji?: readonly import('../db/questionPool.js').PoolQuestion[];
  poolPlain?: readonly import('../db/questionPool.js').PoolQuestion[];
  hardestGrade: number;
  /** ★ R069 — 목표 등급을 못 채워 다른 등급에서 낸 횟수 · 가장 어려운 칸을 알가치 3 으로 못 채운 횟수(관측값) */
  gradeFallbackCount: number;
  worthFallbackCount: number;
  /**
   * ★★ 문제별 기록 (Phase 4 / R016). 결과 화면이 쓴다.
   *
   * ★ 왜 메모리에 쌓는가 — 결과 화면은 게임이 끝나는 **그 순간** 만들어진다.
   *   ★★ DB 에서 읽으면 await 가 필요하고, 그 사이에 tick 이 한 번 더 돌 수 있다.
   *     ★ 같은 이유로 게임 시작 절차도 메모리에서 끝낸다 (04-PROTOCOL 1장).
   *   ★ DB 에도 같은 내용이 남는다(game_questions / answer_events). 이쪽은 화면용 사본이다.
   */
  questionLog: QuestionLogEntry[];
}

/**
 * 결과 화면에 쓰는 문제 하나의 기록 (Phase 4).
 *
 * ★★ displayAnswer 는 **정답이 공개된 문제만** 값이 있다.
 *   ★ 중단(aborted)된 문제는 아무도 정답을 보지 못했고 경험 기록도 남기지 않았다.
 *     ★★ 그 문제의 정답을 결과 화면에서 보여주면 **경험 기록 없이 정답만 아는 상태**가 된다.
 *       그 문제가 다음 게임에 다시 나오면 그 사람만 유리하다. 그래서 보여주지 않는다.
 */
export interface QuestionLogEntry {
  index: number;
  text: string;
  categoryName: string;
  /** ★ 공개된 문제만. 중단된 문제는 null */
  displayAnswer: string | null;
  reason: import('@quiz/shared').QuestionResolution;
  winnerAccountId: string | null;
  /** 정답까지 걸린 시간(ms). ★ 정답자가 있을 때만 */
  responseMs: number | null;
  /** 이 문제를 이미 경험하고 있던 참가자 수 */
  experiencedCount: number;
  /** ★★★ R128 — 유튜브 기출이면 그 영상(공개된 문제만) */
  video?: import('../db/videos.js').VideoRevealView | null;
}

/**
 * 진행 중인 문제 (Phase 3).
 *
 * ★★ 판정에 필요한 모든 것이 여기 메모리에 있다. 그것이 설계의 핵심이다.
 *   ★ 정답 판정 블록에 await 가 필요 없어지려면 정답 집합·경험자·힌트가
 *     문제 시작 시점에 이미 로드되어 있어야 한다 (04-PROTOCOL 1장).
 */
export interface CurrentQuestion {
  /** 이 문제의 세대 번호. game.epoch 와 같다 */
  epoch: number;
  /** 1-based */
  index: number;
  questionId: string;
  /** ★★ R136 B-6 — 판정 전 화면에 보내는 겉 번호(문제마다 새것 · security/aliases). 진짜 번호는 정답 공개 때부터 */
  publicId: string;
  text: string;
  /** ★ 화면에 보여줄 카테고리. **대분류**다 (소분류 이름은 힌트가 된다) */
  categoryName: string;
  /** ★★★ R125 C1 — 이 문제의 등급(1~5) · 문제 카드 머리의 점 다섯(영상과 같은 꼴) · 노래는 없음 */
  grade?: number | null;

  /** ★★ 판정에 쓰는 정규화 정답 집합. 이것만으로 판정한다 */
  answersNorm: Set<string>;
  /** ★★★ R057 (D-251) — 안전한 변환(괄호 · 가운뎃점 등 · 영문 관사)을 적용한 정답 표준형(정규화 정답과 다른 것만). 없으면 빈 집합 */
  answersFlex?: Set<string>;
  /** ★★★ R168 — 같은 이름의 다른 표기(shared answerLoose) — 판정 · 마스킹(R169)에 쓴다(힌트는 보지 않는다 · 노래는 없음) */
  answersLoose?: Set<string>;
  /** 정답 공개 화면용 대표 표기. ★ 판정에 쓰지 않는다 */
  displayAnswer: string;
  /** 마스킹용 원문 표기 (Phase 6) */
  answersRaw: string[];

  /**
   * 미리 계산한 힌트. null 이면 힌트를 만들 수 없는 정답이다.
   * ★ 문제와 함께 보내지 않는다. 남은 10초에 서버가 push 한다.
   *   ★ 미리 보내면 개발자 도구로 30초 시점에 볼 수 있다.
   */
  hint: string | null;
  /** ★★★ R138 L — 힌트 속 "_" 가 가린 영문 · 숫자 수(정답 글 없이 개수만 · 꼬리표) */
  hintTags?: import('@quiz/shared').HintTags | null;
  /** 힌트를 이미 보냈는가. ★ 중복 push 를 막는다 */
  hintPushed: boolean;
  /**
   * ★★ 일반 힌트 (R028). 남은 20초에 push 한다. null 이면 이 문제는 일반 힌트가 없다.
   *   ★ 초성 힌트와 같은 이유로 문제와 함께 보내지 않는다 (개발자 도구로 미리 보인다).
   */
  generalHint: string | null;
  /** 일반 힌트를 이미 보냈는가. ★ 힌트가 없는 문제는 보내지 않으므로 늘 false 로 남는다 */
  generalHintPushed: boolean;
  explanation: string | null;

  /** ★ 이 문제를 이미 경험한 참가자. 판정 제외 + 배지 + 마스킹 대상 */
  experiencedAccountIds: Set<string>;
  /** ★ R058 (D-252) — 이 문제에서 사람마다 남긴 근접 오답 수(최대 5) */
  nearMissCounts?: Map<string, number>;
  /** ★★ R103 (D-360 · 0037) — 이 문항에서 사람마다 친 것(정답 공개 때 play_events 로 한 번에 쓴다) */
  plays?: Map<string, PlayTrack>;
  /** ★ R103 — 문항이 뜰 때 방에 있던 사람(그 뒤 들어온 사람 = joined_mid) */
  startParticipants?: Set<string>;

  startedAt: number;
  /** ★★ 정답 인정 경계다. tick 오차가 아니라 이 시각이 기준이다 */
  endsAt: number;

  /**
   * ★★ 장치 A — 이미 끝난 문제인가.
   *   ★ 상태 전환 함수의 첫 줄에서 동기적으로 확인·설정한다.
   *     그 두 줄 사이에 await 가 없으므로 두 번째 요청이 끼어들 수 없다.
   */
  resolved: boolean;

  /** 스킵에 찬성한 계정. ★ 누가 투표했는지는 클라이언트에 보내지 않는다 */
  skipVotes: Set<string>;

  /** ★ 선정이 몇 단계에서 성공했는가 (Q-76). 화면에는 표시하지 않는다 */
  selectionStage: SelectionStage;

  /** ★★ R038 — 정답자 메시지의 서버 도착 시각 (hrtime 나노초). 정답자가 없으면 null */
  winnerArrivedNs: bigint | null;
  /** ★★ R038 — 뒷북 명단 (정답자 발생 후 3초 안에 정답을 보낸 사람. 도착 순) */
  lateAnswers: LateAnswer[];
  /** ★★★ R096 — 노래 맞히기 곡(방식 song 일 때만) — 판정은 answersNorm 그대로(제목) · 가수 알림 · 공개 정보 */
  song?: import('../song/mode.js').SongQuestion;
  /**
   * ★★★ R128 — 유튜브 기출이면 그 영상(문제를 낸 때 airedVideoOf 로 정함 · 아니면 null/없음).
   *   문제가 나가는 동안 화면에는 badge 만(제목이 정답을 흘릴 수 있다) · 정답 공개 때 제목 · 링크 · 맞힘 점수 2배.
   */
  video?: import('../db/videos.js').VideoRef | null;
}

/** ★★ R103 (D-360) — 한 문항 · 한 사람의 플레이 기록(메모리) */
export interface PlayTrack {
  /** 무엇이든 처음 친 때(문항이 뜬 뒤 ms) */
  firstMs: number;
  /** 문항이 열린 동안 친 틀린 글 수(잡담 포함) */
  wrong: number;
  /** 정답 글자를 처음 친 때 */
  correctMs: number | null;
  /** 그 순간 화면: 0 힌트 전 · 1 일반 힌트 뒤 · 2 초성 뒤 */
  hintStage: number | null;
  /** 정답을 쳤지만 정답자가 못 된 것(마감 뒤 등) */
  late: boolean;
}

/** ★★ 뒷북 한 사람 (R038 / D-174) */
export interface LateAnswer {
  accountId: string;
  nickname: string;
  colorIndex: number;
  /** 정답자와의 도착 시각 차 (나노초) */
  diffNs: bigint;
}

/** 정답 공개 뒤 5초 대기 구간 */
export interface Resolution {
  epoch: number;
  reason: QuestionResolution;
  winnerAccountId: string | null;
  displayAnswer: string;
  /** ★ R105 — 정답자가 대표 정답이 아닌 정답 인정어로 맞혔을 때 그 표기(아니면 null) · 공개 때만 */
  winnerAnswer: string | null;
  explanation: string | null;
  /** 다음 문제 시작 시각. ★ 마지막 문제면 null 이고 그 즉시 결과로 간다 */
  nextAt: number | null;
  /** ★★★ R128 — 정답자가 받은 판 점수(보통 1 · 유튜브 기출 2 · 정답자가 없으면 0) */
  gain?: number;
}

/**
 * 일시정지 상태 (Phase 5 / Q-30 개정 / Q-82).
 *
 * ★★★ 왜 remainingMs 인가 — R014 의 근사 구현과 **다른 방식을 골랐다**
 *
 *   R014(D-061)는 매 tick 마다 **종료 시각을 흐른 만큼 밀어 주는** 방식이었다.
 *   ★ 결과는 같지만, 정식 구현에서는 remainingMs 가 낫다고 판단했다. 근거 —
 *
 *   (1) ★★ **클라이언트가 멈춘 시간을 표시해야 한다.**
 *       ★ 밀어 주는 방식은 endsAt 이 계속 움직인다. 클라이언트가
 *         `endsAt − now` 로 그리면 숫자가 미세하게 떨린다.
 *       ★ remainingMs 는 **고정된 값**이라 그대로 그리면 된다.
 *   (2) ★ 계산이 두 순간(멈출 때 / 재개할 때)에만 일어난다.
 *       ★ 매 tick 마다 더하면 tick 이 밀릴 때마다 오차가 쌓인다.
 *   (3) ★ 재접속 스냅샷에 담을 값이 바로 remainingMs 다. 변환이 필요 없다.
 *   (4) ★ 밀어 주는 방식은 currentQuestion.startedAt 도 함께 밀어야 했다.
 *       ★ 그러면 메모리의 startedAt 과 DB 의 game_questions.started_at 이 어긋난다.
 *
 * ★ 결과가 같아야 한다는 조건은 지켜진다 — 재개 시 endsAt = now + remainingMs 다.
 */
export interface PausedState {
  /** 어느 상태에서 멈췄는가. 재개하면 이 상태로 돌아간다 */
  pausedFrom: 'COUNTDOWN' | 'QUESTION_ACTIVE' | 'QUESTION_RESOLVED';
  pausedAt: number;
  /**
   * ★ 멈춘 시점의 남은 시간.
   *   · COUNTDOWN          → countdownEndsAt − now
   *   · QUESTION_ACTIVE    → currentQuestion.endsAt − now
   *   · QUESTION_RESOLVED  → resolution.nextAt − now
   * ★ 0 아래로 내려가지 않게 한다. 이미 지난 것을 음수로 두면 재개가 즉시 만료된다.
   */
  remainingMs: number;
  /**
   * ★★ 이 시각이 지나면 방을 폭파한다 (Q-82).
   *   ★ pausedAt + config.tuning.pauseAbandonMs (기본 5분).
   */
  abandonAt: number;
}

export interface Room {
  id: string;
  /** ★★★ R141 D — 검사 길(/debug/next-questions · 운영 아님 · 이 PC 자신만): 다음 문제로 낼 id 차례(무작위에 기대지 않고 긴 문제를 낸다) */
  testNextQuestionIds?: string[];
  /**
   * ★★★ R109 (D-369) — 방을 만든 주소의 자리('public' | 'friend'). 지인 전용 내용(노래 · 상품 그림 항목 · 치이카와)은 'friend' 일 때만 서버가 낸다.
   *   공개 방 ↔ 지인 방은 방 코드 · 초대 링크로 서로 들어가지 못한다.
   */
  site: import('@quiz/shared').Site;
  /**
   * ★★ R043 (건우 확정) — 방 코드 6자리 숫자 (문자열 — 0 으로 시작해도 된다). 전화로 불러 줘도 쉽게.
   *   지금 열려 있는 방끼리 겹치지 않는다. 메모리에만 있다(방이 메모리에만 살기 때문 — 판단). 긴 id(초대 링크)는 그대로 쓴다.
   */
  code: string;
  title: string;
  /** 현재 방장. 이전되면 바뀐다 (rooms.host_account_id 는 생성 당시 값으로 고정) */
  hostAccountId: string;
  createdBy: string;
  createdAt: number;

  state: RoomState;

  /** 입장 순서를 보존하기 위해 Map 을 쓴다 (JS Map 은 삽입 순서를 보장한다) */
  players: Map<string, Player>;
  nextJoinOrder: number;
  /**
   * ★★★ R178 — 봇 자리(도담) 하나 · 없으면 null. 사람 명단(players)과 따로다 — 정원과 색만 같이 센다(rooms/bot.ts).
   */
  bot: import('@quiz/shared').BotSeatView | null;
  /** ★★★ R180 — 특별 주문: 쓴 방장(by)에게만 보이고 그 사람이 방장일 때만 쓴다 · 방이 살아 있는 동안 남는다 */
  botOrder?: import('@quiz/shared').BotOrder & { by: string };
  /** ★★★ R185 — 게임 밖에서 떠드는 도담(rooms/lounge.ts 가 만들고 닫는다) */
  lounge?: import('./lounge.js').Lounge;
  /** ★★★ R180 — 카운트다운을 시작한 방장이 낼 값(게임이 시작되면 bot_games 줄이 된다) */
  botDue?: import('../bot/pay.js').BotDue | null;

  settings: RoomSettings;
  settingsLocked: boolean;

  /**
   * 카운트다운 종료 시각. COUNTDOWN 상태에서만 값이 있다 (Q-11).
   * ★ 서버 시각 기준 절대 시각이다. 클라이언트는 시계 오프셋으로 남은 시간을 그린다.
   *   "남은 초" 를 보내면 네트워크 지연만큼 어긋나고, 재접속하면 복구할 수 없다.
   */
  countdownEndsAt: number | null;

  /**
   * ★ 게임 시작 처리 중 플래그.
   *   game.start 와 카운트다운 만료는 둘 다 DB 조회(await)를 포함한다.
   *   그 사이에 tick 이 다시 돌거나 방장이 버튼을 두 번 누르면 게임이 두 번 시작된다.
   *   await 앞에서 이 플래그를 동기적으로 세우는 것이 유일한 방어다.
   */
  startingGame: boolean;

  /**
   * 출제 가능 문제 수 (Q-21). 참가자 변동 시점에만 갱신한다.
   * ★ 주기적으로 다시 계산하지 않는다. DB를 계속 깨워 두지 않기 위함이다.
   * ★ 게임 시작 직전에는 이 캐시를 믿지 않고 반드시 다시 조회한다.
   */
  availableQuestionCount: number | null;

  /** 참가자별 경험률 (Q-12). 참가자 변동 시점에만 갱신한다 */
  experienceRates: ExperienceRate[] | null;

  /** 직전 게임 설정. "다시 하기"에서 복원한다 (Q-31) */
  lastGameSettings: RoomSettings | null;

  /**
   * 채팅 버퍼. 최근 CHAT_BUFFER_SIZE 개.
   * ★ 마스킹은 브로드캐스트 시점에 확정하고 여기에 원문과 치환본을 함께 저장한다.
   *   스냅샷에서 재계산하면 문제가 바뀔 때 과거 메시지의 마스킹이 흔들린다 (R003 3-4).
   */
  chat: ChatEntry[];

  /**
   * 방장 이전 유예 만료 시각. null이면 유예 중이 아니다 (Q-29, 30초).
   * ★ 활성 0명 동안에는 이 타이머를 정지한다. 이전할 대상이 없기 때문이다.
   */
  hostGraceUntil: number | null;

  /**
   * 활성 인원이 0명이 된 시각. 방 삭제 타이머(10분)의 기준이다 (Q-14).
   * ★ PAUSED 중에는 이 타이머를 정지한다. 그러지 않으면 10분 뒤 방이 사라져
   *   일시정지가 무의미해진다. (Phase 5에서 PAUSED 도입 시 적용)
   */
  emptySince: number | null;
  /** ★ R041 — 이 방에서 차단한 계정. 방이 살아 있는 동안만 (방은 사람이 다 나가면 사라진다) */
  bannedAccountIds: Set<string>;
  /** ★★★ R162 — 내보낸(차단) **손님**의 IP — 쿠키를 지우고 새 손님으로 다시 오는 것을 막는다(회원 차단은 계정만 · 지금 그대로) */
  bannedGuestIps?: Set<string>;
  /**
   * ★★ R046 — 끊겨서(타의) 빠진 사람의 그 게임 점수. 같은 게임에 다시 들어오면 되살린다 (건우 확정).
   *   ★ 자의(나가기 · 옮기기)나 강퇴 · 차단으로 빠진 사람은 지운다(0점부터). 게임이 끝나 로비로 가면 비운다.
   */
  departedScores: Map<string, { gameId: string | null; score: number; /** ★ R079 — 같은 판에 돌아오면 팀도 */ team?: import('@quiz/shared').Team | null }>;
  /** ★ R046 — 끊긴 시간을 세는 tick 의 마지막 시각 */
  awayTickAt: number | null;

  /** 진행 중인 게임. LOBBY 에서는 null 이다 */
  game: ActiveGame | null;

  /** ★★ R050 — 진행 중인 미니게임 (상태 MINIGAME 에서만). 퀴즈 판 중간이면 game 도 있고, 연습이면 game 은 null */
  minigame: import('../minigame/engine.js').MinigameRun | null;

  /** 진행 중인 문제. ★ QUESTION_ACTIVE / QUESTION_RESOLVED 에서 값이 있다 */
  currentQuestion: CurrentQuestion | null;

  /**
   * ★ 게임 결과. GAME_RESULT 에서만 값이 있다.
   *   ★ Phase 4 (R016) 에서 문제별 기록과 사람별 요약까지 담는다.
   */
  result: GameResultData | null;

  /**
   * ★★ 일시정지 (Phase 5 / R015). null 이면 멈추지 않았다.
   *
   * ★ R014 의 근사 구현(frozenAt)을 **정식 구현으로 교체했다.**
   *   ★ 달라진 점은 game/pause.ts 헤더에 적었다. 가장 큰 것은
   *     ★★ **자동 재개가 없어졌다는 것**이다 (Q-30 확정: 방장이 눌러야 한다).
   */
  paused: PausedState | null;

  /**
   * ★★★ R116 (D-373 · docs/24 3-2) — 공방(스위치 GONGBANG 을 켰을 때만 채운다 · 꺼져 있으면 없음 = 오늘과 같다).
   *   maxPlayers = 정원 2~10 · password = 숫자 4자리(없으면 열린 방 · 메모리에만 · 로그 · 스냅샷 · 목록에 싣지 않는다 — 방장 화면만)
   *   passwordFails = 계정 → 틀린 횟수 · 잠긴 때(5번 틀리면 10분)
   */
  maxPlayers?: number;
  password?: string | null;
  passwordFails?: Map<string, { n: number; until: number }>;

  /** 계정별 채팅 도배 창 타임스탬프 (R048: 5초 5회) */
  chatTimestamps: Map<string, number[]>;
  /** ★ R048 — 채팅 잠금이 풀리는 시각 (계정별) */
  chatLocks?: Map<string, number>;
  /** ★ R039 — 이모티콘 도배 제한용 (채팅과 따로 센다) */
  emojiTimestamps?: Map<string, number[]>;
  /** ★ R048 — 이모티콘 잠금이 풀리는 시각 (계정별) */
  emojiLocks?: Map<string, number>;
  /** ★ R049 — 특별 이모티콘 도배 창 · 잠금 (표준과 따로 — R066 5초 5회) */
  specialTimestamps?: Map<string, number[]>;
  specialLocks?: Map<string, number>;
}

/** ★★★ R179 — 혼자 하기 결과: 도담이 사람 그림 가운데 꼽은 하나와 한마디 */
export interface BotPick {
  no: number;
  keyword: string;
  ops: import('@quiz/shared').DrawThumbOp[];
  text: string;
}

/** 게임 결과 (guide 38·39절). ★ Phase 4 가 화면을 만든다 */
export interface GameResultData {
  gameId: string | null;
  endReason: import('@quiz/shared').GameEndReason;
  ranking: {
    rank: number;
    accountId: string;
    nickname: string;
    colorIndex: number;
    score: number;
    connected: boolean;
  }[];
  /** ★ 마지막 문제의 정답. 5초 대기를 생략했으므로 여기서 보여준다 (Q-17) */
  lastQuestionReveal: {
    index: number;
    text: string;
    displayAnswer: string;
    explanation: string | null;
    winnerAccountId: string | null;
  } | null;
  /** ★★ 문제별 기록 (Phase 4) */
  questions: QuestionLogEntry[];
  /**
   * ★ 사람별 요약 (Phase 4).
   *
   * ★ guide 40절의 통계 후보 9종 중 **이 게임 안에서 의미가 닫히는 것만** 넣었다.
   *   ★ 근거: 카테고리별 성적·참가 기록·누적 정답률은 **여러 게임에 걸친 값**이라
   *     한 게임의 결과 화면에서 읽을 수 있는 정보가 아니다. 개인 통계 화면의 몫이다(09-BACKLOG).
   *   ★★ 그리고 전부 넣으면 "스크롤 없이 한 화면" 목표와 정면으로 충돌한다.
   */
  playerStats: {
    accountId: string;
    /** 이 게임에서 맞힌 문제 수 */
    correct: number;
    /** 평균 정답 시간(ms). 맞힌 문제가 없으면 null */
    avgResponseMs: number | null;
    /** ★ 가장 빨리 맞힌 시간(ms) */
    fastestMs: number | null;
  }[];
  /** ★ 이 판의 난이도 단계 (R069 — 옛 R025 difficulties). 결과 화면에 "어떤 난이도로 한 판인지" 를 보여준다 */
  level: import('@quiz/shared').DifficultyLevel;
  /** ★ 이 판의 분야 (R034) */
  topics: import('@quiz/shared').GameTopic[];
  /** 조기 종료·강제 종료 사유 안내 */
  abortedNote: string | null;
  endedQuestionCount: number;
  totalQuestions: number;
  /** ★★★ R057 — 'minigame' = 미니게임만 판(점수 = 순위 점수 합 · 동점은 마지막 미니게임 순위) · 그때 한 수 / 정한 수 */
  mode: 'quiz' | 'minigame' | 'liar' | 'draw' | 'song';
  minigameSeries: { done: number; total: number } | null;
  /** ★★★ R079 — 팀전 판이면 팀 점수 · 승패 · 보너스(D-335) · 아니면 null */
  teams: import('@quiz/shared').TeamResult | null;
  /** ★★★ R139 2-C — 캐치마인드 판의 그림왕(투표로 · 없으면 null) — 그린 사람 · 몇 번째 그림 · 제시어 · 표 수 · 작은 그림 */
  drawKing: import('../draw/engine.js').DrawKingResult | null;
  /** ★★★ R179 — 도담과 둘이 한 판(순위 없음): 내가 · 도담이 맞힌 수 · 도담의 한마디('wait' = 고르는 중 → game.botPick). 아니면 칸이 없다 */
  solo?: { mine: number; bot: number; done: number; pick: BotPick | 'wait' | null };
  /** ★★★ R184 — 라이어 판에 앉았던 도담의 점수(순위 · 우승 · 기록에는 없다 — 순위표 맨 아래 한 줄) */
  bot?: { name: string; colorIndex: number; score: number };
  /** ★★★ R180 — 도담 값 정산(낸 사람에게만 보낸다 — snapshot.ts 가 가린다) */
  botPoints?: import('@quiz/shared').BotPointsView & { accountId: string };
}

/** 참가자 한 명의 경험률 (guide 6절 표기: "1,234문제 중 153문제 (12.4%)") */
export interface ExperienceRate {
  accountId: string;
  experienced: number;
  /** 분모. 전체 활성 문제 수 */
  total: number;
}

export interface ChatEntry {
  id: string;
  seq: number;
  accountId: string;
  nickname: string;
  colorIndex: number;
  /** NFC 정규화된 원문. 발신자 본인에게 보낼 값 */
  rawNfc: string;
  /** 마스킹된 텍스트. 마스킹이 없었으면 null (Phase 6에서 사용) */
  maskedText: string | null;
  ts: number;
  /** 시스템 메시지(입퇴장, 게임 시작 구분선 등)면 true */
  system: boolean;
  /** ★ R039 — 이모티콘이면 그 번호 (본문은 비어 있다). 정답 판정·마스킹 대상이 아니다 */
  emojiId?: number | null;
  /** ★ R049 — 특별 이모티콘(테마)이면 true — 화면이 크게 띄운다 (D-231) */
  special?: boolean;
  /** ★ R057 — 채팅으로 보낸 이모티콘만 1~3개(반응 꼴) — 번호들(emojiId 는 첫 번호) */
  emojiIds?: number[] | null;
}
