// =============================================================================
// @quiz/shared  공개 표면
//
// 서버와 클라이언트가 함께 참조한다.
// ★ 정답 판정 자체의 권한은 서버에만 있다 (guide 44절).
//   여기 있는 것은 "입력이 같으면 출력이 같은" 순수 함수와 타입뿐이다.
// =============================================================================

export { normalizeAnswer, buildNormalizedIndex, NORMALIZE_VERSION } from './normalize.js';
export { firstInitial, generateHint, hintTagLabels, hintTags, wordHintTags, HINT_VERSION, type HintTags } from './hint.js';
export { computeRanking, skipThreshold } from './ranking.js';
export { splitSentences } from './sentences.js';
export { formatGapNs, formatGapNsString, formatGapSeconds } from './gap.js';
export { nicknameUnits, nicknameFits, NICKNAME_MAX_UNITS, NICKNAME_TOO_LONG_MESSAGE, NICKNAME_LIMIT_HINT } from './nickname.js';
export { maskAnswers, MASK_SENTINEL, MASK_SHORT_ANSWER_MAX } from './mask.js';
// ★★★ R057 — 이모티콘 나열(인라인) 토큰 · 복수정답 유연화
export * from './emojiText.js';
export * from './emojiQuestion.js';
export * from './answerFlex.js';
export * from './answerLoose.js';
// ★★★ R125 — 혼자 하기 정답 지문(맞힌 답 바로 "정답!")
export * from './soloSure.js';
export * from './video.js';
export * from './nearMiss.js';
export * from './statExclude.js';
export * from './hintStats.js';
export * from './adminRules.js';
export type { MaskResult } from './mask.js';
export {
  validateRoomSettings,
  formatExperienceRate,
  DIFFICULTY_LEVELS,
  DEFAULT_LEVEL,
  levelInfo,
  levelScores,
  formatLevel,
  levelFromLegacy,
  isDifficultyLevel,
  planGradeCounts,
  planGrades,
  GAME_TOPICS,
  DEFAULT_TOPICS,
  formatTopics,
  MINIGAME_ONLY_ROUNDS,
  pickedTopicSlugs,
  TOPIC_PICK_MAX,
  startBlockOf,
  teamActive,
  settingsForMode,
} from './settings.js';
export type {
  RoomSettingsInput,
  SettingsValidation,
  StartMode,
  DifficultyLevel,
  DifficultyLevelInfo,
  GameTopic,
  GameTopicInfo,
} from './settings.js';
export * from './protocol.js';
// ★★★ R109 — 두 자리(공개 · 베타) · 지인 전용 목록
export * from './site.js';
export * from './credits.js';
// ★★★ R050 — 미니게임
export * from './minigame.js';
export * from './balance.js';
// ★★★ R051 — 미니게임 2차 (번개손 · 타자 · 완벽한 원 · 각도 맞추기)
export * from './minigame/reaction.js';
export * from './minigame/typing.js';
export * from './minigame/typing-sentences.js';
export * from './minigame/circle.js';
export * from './minigame/angle.js';
// ★★★ R052 — 퀴즈류 미니게임
export * from './minigame/quiz.js';
export * from './minigame/topics.js';
// ★★★ R084 — 노래 둘
export * from './minigame/song.js';
// ★★★ R085 — OX 10연속
export * from './minigame/ox.js';
// ★★★ R053 — 미니게임 3차
export * from './minigame/r053.js';
export * from './minigame/blackjack.js';
export * from './minigame/oddone-pairs.js';
// ★★ R054 — 업적 · 미니게임 4차
export * from './achievements.js';
export * from './minigame/r054.js';
export * from './minigame/examples.js';
// ★★★ R056 — 문제 평가(설문)
export * from './feedback.js';
export * from './reportAdopt.js';
export * from './report.js';
// ★★★ R079 — 팀전 1차 (D-329 · D-335)
export * from './team.js';
export * from './liar.js';
// ★★★ R096 — 노래 맞히기 방식
export * from './songMode.js';
export * from './draw.js';
// ★★★ R116 — 공방(방 종류 · 목록 · 빠른 입장 · 금칙어)
export * from './gongbang.js';
// ★★★ R118 — 혼자 하기(솔로) · 띠
export * from './solo.js';
// ★★★ R123 — 콘텐츠 줄이기 스위치(한 곳)
export { TRIM, NO_TRIM, type TrimFlags } from './trim.js';
export * from './guestName.js';
// ★★★ R178 — 봇 자리(도담)
export * from './bot.js';
// ★★★ R181 — 솔로 그림왕
export * from './drawSolo.js';
