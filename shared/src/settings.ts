// =============================================================================
// 게임 설정 검증 (guide 7절 / docs/01-GAME-RULES.md 4장)
//
// ★ 왜 shared 에 두는가
//   guide 44절은 "서버가 모든 액션의 권한과 상태를 다시 검사한다"를 요구한다.
//   그런데 클라이언트도 입력 즉시 안내를 보여야 한다(안 보여주면 왜 안 되는지 알 수 없다).
//   두 곳에 같은 조건을 따로 쓰면 반드시 어긋난다. 그래서 순수 함수 하나를 공유한다.
//
//   ★ 공유하는 것은 "형식과 범위" 뿐이다. 판정 권한은 서버에만 있다.
//     출제 가능 문제 수 검증(Q-21)은 DB를 봐야 하므로 여기 없다. 서버 전용이다.
// =============================================================================

import { RULES } from './protocol.js';
import { isMinigameKey, RETIRED_MINIGAMES, selectableMinigameKeys, type MinigameKey } from './minigame.js';
import { LIAR, LIAR_START_BLOCK, LIAR_START_BLOCK_BOT, isLiarMode, isRoomMode, type LiarMode, type RoomMode } from './liar.js';
import { DRAW, DRAW_START_BLOCK } from './draw.js';
import { TEAM_EVEN_BLOCK } from './team.js';
import { validateSongSettings, type SongSettings } from './songMode.js';
import { SITE_TEXT, type SiteHidden } from './site.js';
import { TRIM, type TrimFlags } from './trim.js';

export type StartMode = 'instant' | 'countdown';

// ─────────────────────────────────────────────────────────────────────────────
// ★★★ 난이도 = 초급 · 중급 · 고급 중 하나 (R069 · docs/19 §5 · 찬종 2026-10-26)
//
// ★ 옛 R025 하·중·상 켜고 끄기(1~2 / 3 / 4~5 필터)를 버렸다. 이제 **한 판의 문항을 등급(difficulty_score 1~5) 비율로** 뽑는다.
//   찬종: "상중하는 유지하고 1~5 는 따로 저장 · 하에서 5 가 나오면 당황스럽지만 상에서 1 은 괜찮다 — 1·5 가 대칭일 필요는 없다".
// ★ 비율(%) — 1 · 2 · 3 · 4 · 5:  초급 30/50/20/0/0 · 중급 20/40/30/10/0 · 고급 10/25/35/20/10 (★ R167 · 찬종 12-22 "한 칸 쉽게" — 옛 중급 10/30/40/20/0 · 고급 5/15/30/30/20).
// ★ 각 단계의 가장 어려운 칸(hardest)은 알가치(questions.worth) 3 에서만 — 선정은 server/src/game/select.ts.
// ★ 옛 `difficulties` 배열(옛 클라이언트 · 봇 · 다시 하기 이어받기)은 받아서 옮긴다 — levelFromLegacy.
// ─────────────────────────────────────────────────────────────────────────────

export type DifficultyLevel = 'beginner' | 'intermediate' | 'advanced';

export interface DifficultyLevelInfo {
  level: DifficultyLevel;
  /** 화면 표기 */
  label: '초급' | '중급' | '고급';
  /** 버튼 밑 한 줄 설명 (19 §5 문구를 화면에 맞춰 다듬음 — 뜻 유지) */
  desc: string;
  /** 등급 1~5 비율(%) — 합 100 */
  ratio: readonly [number, number, number, number, number];
  /** 이 단계가 읽는 등급(비율 > 0) — 출제 풀 · 출제 가능 수 · 폴백이 이 안에서 돈다 */
  scores: readonly number[];
  /** 가장 어려운 칸의 등급(알가치 3 에서만 뽑는다) */
  hardest: number;
}

/** ★ 순서가 표기 순서다 (초급 → 고급) */
export const DIFFICULTY_LEVELS: readonly DifficultyLevelInfo[] = [
  { level: 'beginner', label: '초급', desc: '누구나 아는 상식, 맞히는 재미', ratio: [30, 50, 20, 0, 0], scores: [1, 2, 3], hardest: 3 },
  { level: 'intermediate', label: '중급', desc: '학교에서 배운 것과 일반 상식', ratio: [20, 40, 30, 10, 0], scores: [1, 2, 3, 4], hardest: 4 },
  { level: 'advanced', label: '고급', desc: '몰라도 알아 둘 만한 문제, 열 중 하나는 어려워요', ratio: [10, 25, 35, 20, 10], scores: [1, 2, 3, 4, 5], hardest: 5 },
];

/** ★ 기본값 = 중급 (찬종 2026-10-26) */
export const DEFAULT_LEVEL: DifficultyLevel = 'intermediate';

export function levelInfo(level: DifficultyLevel): DifficultyLevelInfo {
  return DIFFICULTY_LEVELS.find((i) => i.level === level) ?? DIFFICULTY_LEVELS[1]!;
}

/** 이 단계가 읽는 difficulty_score 목록 (SQL 에 넘긴다) */
export function levelScores(level: DifficultyLevel): number[] {
  return [...levelInfo(level).scores];
}

/** 화면 표기 — 초급 · 중급 · 고급 */
export function formatLevel(level: DifficultyLevel): string {
  return levelInfo(level).label;
}

/** ★ 옛 `difficulties` 배열 → 단계: 상(hard) 포함 → 고급 · 하(easy)만 → 초급 · 그 밖 → 중급 */
export function levelFromLegacy(difficulties: readonly unknown[]): DifficultyLevel {
  if (difficulties.includes('hard')) return 'advanced';
  if (difficulties.length > 0 && difficulties.every((d) => d === 'easy')) return 'beginner';
  return 'intermediate';
}

export function isDifficultyLevel(v: unknown): v is DifficultyLevel {
  return typeof v === 'string' && DIFFICULTY_LEVELS.some((i) => i.level === v);
}

/**
 * ★ 문항 수 × 비율 → 등급별 수 [n1 … n5] (큰 나머지 순 반올림 · 나머지가 같으면 낮은 등급 먼저 · 비율 0 인 등급은 0).
 *   20문항: 초급 6·10·4 · 중급 4·8·6·2 · 고급 2·5·7·4·2.
 */
export function planGradeCounts(count: number, level: DifficultyLevel): number[] {
  const ratio = levelInfo(level).ratio;
  const n = Math.max(0, Math.floor(count));
  const exact = ratio.map((r) => (n * r) / 100);
  const out = exact.map((x) => Math.floor(x));
  let left = n - out.reduce((a, b) => a + b, 0);
  const order = exact
    .map((x, i) => ({ i, rem: x - Math.floor(x) }))
    .filter((x) => ratio[x.i]! > 0)
    .sort((a, b) => b.rem - a.rem || a.i - b.i);
  for (let k = 0; left > 0; k += 1, left -= 1) out[order[k % order.length]!.i]! += 1;
  return out;
}

/**
 * ★ 등급 계획 — 길이 = 문항 수 · 값 = 그 문항의 목표 등급(1~5). **무작위로 섞는다**(오름차순이 아니다 —
 *   "하에서 5 는 당황 · 상에서 1 은 괜찮다" 는 비율로 이미 지켜진다). random 은 0~1(테스트에서 고정).
 */
export function planGrades(count: number, level: DifficultyLevel, random: () => number = Math.random): number[] {
  const counts = planGradeCounts(count, level);
  const out: number[] = [];
  counts.forEach((c, i) => {
    for (let k = 0; k < c; k += 1) out.push(i + 1);
  });
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

// ─────────────────────────────────────────────────────────────────────────────
// ★★ 분야 선택 (R034 / 건우 요청)
//
// ★ 건우: "분야를 고를 수 있게 해 달라 (복수 선택, 최소 하나)."
//
// ★★ 이것은 **게임 출제용 묶음**이다. 통계용 categories 트리(대·중·소분류)는 그대로 둔다.
//   ★ 묶음은 DB 의 categories.game_topic 이 정한다 (migrations/0009_game_topics.sql).
//     중분류에 값이 있으면 그것, 없으면 대분류의 기본값을 따른다. 소분류는 중분류를 따른다.
//     ★ 그래서 새 소분류·중분류가 들어와도 따로 손댈 것이 없다. 바꿀 곳은 DB 한 곳이다.
//   ★ 이 목록의 키는 DB 의 game_topics 표와 **같아야 한다**. 다르면 그 분야 문제가 안 나온다
//     (smoke 가 둘을 대조한다).
// ─────────────────────────────────────────────────────────────────────────────

export type GameTopic = 'korea' | 'history' | 'science' | 'arts' | 'sports' | 'life' | 'media';

export interface GameTopicInfo {
  topic: GameTopic;
  label: string;
}

/** ★ 순서가 표기 순서다 */
export const GAME_TOPICS: readonly GameTopicInfo[] = [
  { topic: 'korea', label: '한국' },
  { topic: 'history', label: '역사와 사회' },
  { topic: 'science', label: '과학과 기술' },
  { topic: 'arts', label: '문화와 예술' },
  { topic: 'sports', label: '스포츠' },
  { topic: 'life', label: '생활' },
  { topic: 'media', label: '미디어와 콘텐츠' },
];

/** ★ 기본값 = 전체 (R034 · D-115 근거 — 지금까지의 동작과 같고 출제 풀이 가장 크다) */
export const DEFAULT_TOPICS: readonly GameTopic[] = GAME_TOPICS.map((t) => t.topic);

/** 화면 표기. 전부 켜져 있으면 "전체" */
export function formatTopics(topics: readonly GameTopic[]): string {
  const labels = GAME_TOPICS.filter((i) => topics.includes(i.topic)).map((i) => i.label);
  if (labels.length === GAME_TOPICS.length) return '전체';
  return labels.join(', ');
}

// ─────────────────────────────────────────────────────────────────────────────
// ★★★ 미니게임만 모드 (R057 · D-249)
//
// ★ 찬종: "미니게임 반응이 생각보다 좋아. 미니게임만 하는 모드도 추가하면 좋을듯."
// ★ 켜면 문제 없이 미니게임 N개(2~10 · 기본 5)를 잇달아 한다 — 깜짝 연출은 첫 미니게임에만 · 결과는 미니게임 순위 점수 합.
//   ★ 문제 수 · 난이도 · 분야 값은 그대로 남는다(끄면 돌아온다) — 이 모드에서는 쓰지 않을 뿐.
// ─────────────────────────────────────────────────────────────────────────────
/** ★ R066 (D-282 · 찬종 #36 "최대 미니게임 수는 50") — 2~10 → 2~50
 *  ★ R087 (D-344 · 찬종 "왜 최소 2개 이상 골라야 함? 1개 고를 수 없는 이유가 뭐지?") — 1~50 (이 하한이 "최소 2개" 의 출처였다) */
export const MINIGAME_ONLY_ROUNDS = { MIN: 1, MAX: 50, DEFAULT: 5 } as const;

export interface RoomSettingsInput extends SongSettings {
  questionCount: number;
  startMode: StartMode;
  countdownSec: number;
  /** ★★ R069 — 초급 · 중급 · 고급 중 하나 (기본 중급 · 옛 difficulties 배열은 받아서 옮긴다) */
  level: DifficultyLevel;
  /** ★ R034. 정규화된 순서(GAME_TOPICS 순)로 저장된다. 중복 없음, 최소 1개 */
  topics: GameTopic[];
  /** ★★ R050 — 미니게임 포함 (기본 꺼짐 · 다시 하기 이어받음 — D-234) */
  minigames: boolean;
  /** ★ R050 — 넣을 미니게임 (기본 전부 · 확장성 — 정규화된 순서 · 최소 1개) */
  minigameKeys: MinigameKey[];
  /** ★★★ R057 — 미니게임만 (기본 꺼짐 · 다시 하기 이어받음 — D-249) */
  minigameOnly: boolean;
  /** ★ R057 — 미니게임만 모드의 미니게임 수 (2~10 · 기본 5) */
  minigameRounds: number;
  /** ★★★ R079 — 팀전(블루 · 레드 · D-329) — 기본 꺼짐 · 다시 하기 · 로비로 이어받음 · 퀴즈 · 미니게임만 어느 쪽과도 */
  teamMode: boolean;
  /**
   * ★★★ R082 — 방식(D-339): 'quiz' · 'minigame'(= 옛 minigameOnly) · 'liar'.
   *   ★ minigameOnly 는 호환으로 남는다 — 읽을 때 mode 가 없으면 minigameOnly 로 정하고, 쓸 때는 mode === 'minigame' 과 맞춘다.
   *   라이어의 라운드 수 = minigameRounds(2~10).
   */
  mode: RoomMode;
  /** ★ R088 (D-345) — 라이어 모드 'basic'(기본형 · 기본) · 'fool'(바보형) — 방식이 라이어일 때만 쓴다 · 다시 하기 이어받음 */
  liarMode: LiarMode;
  /** ★★★ R142 F5 — 라이어 설명 바퀴 1 · 2(기본 1 · LIAR.LAPS) — 방식이 라이어일 때만 쓴다 · 다시 하기 이어받음 */
  liarLaps: number;
  /**
   * ★ R090 (D-347 · 찬종 "방장이 주제를 체크/체크 해제") — 라이어 · 캐치마인드 제시어 주제(세트 slug 목록).
   *   null = 기본(optIn 아닌 세트 전부) · 저장된 slug 가 지금 없는 세트면 무시 · 고른 것이 0 이면 시작을 막는다
   */
  liarTopics: string[] | null;
  drawTopics: string[] | null;
}

/** ★ R090 — 제시어 주제 목록 상한(세트 수) */
export const TOPIC_PICK_MAX = 300;
/** ★ R090 — 저장된 주제 고르기 → 실제로 쓸 세트(null = optIn 아닌 것 전부 · 없는 slug 는 무시) */
export function pickedTopicSlugs(sets: readonly { topic: string; optIn?: boolean }[], picked: readonly string[] | null | undefined): string[] {
  if (picked == null) return sets.filter((s) => !s.optIn).map((s) => s.topic);
  const want = new Set(picked);
  return sets.filter((s) => want.has(s.topic)).map((s) => s.topic);
}

export type SettingsValidation =
  | { ok: true; settings: RoomSettingsInput }
  | {
      ok: false;
      field: 'questionCount' | 'startMode' | 'countdownSec' | 'level' | 'topics' | 'minigames' | 'minigameRounds' | 'teamMode' | 'mode' | 'liarMode' | 'liarLaps' | 'liarTopics' | 'drawTopics' | 'song';
      message: string;
    };

function isInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value);
}

/**
 * 설정값 검증.
 *
 * ★ 정수만 받는다. 소수점이 들어오면 거부한다.
 *   "문제 10.5개" 는 의미가 없고, 반올림해서 조용히 바꾸면 사용자가 입력한 값과
 *   실제로 진행되는 값이 달라진다.
 *
 * ★ 카운트다운 초는 시작 방식이 즉시 시작이어도 검증한다.
 *   방장이 카운트다운으로 바꿨을 때 저장된 값이 범위 밖이면 그 순간 시작이 막히는데,
 *   왜 막히는지 화면에서 알 수 없게 된다.
 */
/**
 * ★★★ R109 — opts.hidden: 이 방의 자리에서 숨기는 방식 · 미니게임(공개 방 — 서버가 센 값). 숨긴 미니게임은 고를 수 있는 목록에서 빠지고
 *   (저장된 설정에 있어도 거른다) · 숨긴 방식은 거절한다. 없으면 오늘과 같다.
 */
export function validateRoomSettings(input: unknown, opts?: { hidden?: SiteHidden; trim?: TrimFlags }): SettingsValidation {
  const trim = opts?.trim ?? TRIM;
  if (input === null || typeof input !== 'object') {
    return { ok: false, field: 'questionCount', message: '설정 형식이 올바르지 않습니다.' };
  }
  const raw = input as Partial<RoomSettingsInput> & { difficulties?: unknown };

  if (!isInt(raw.questionCount)) {
    return { ok: false, field: 'questionCount', message: '문제 수는 정수여야 합니다.' };
  }
  if (
    raw.questionCount < RULES.QUESTION_COUNT_MIN ||
    raw.questionCount > RULES.QUESTION_COUNT_MAX
  ) {
    return {
      ok: false,
      field: 'questionCount',
      message: `문제 수는 ${RULES.QUESTION_COUNT_MIN}~${RULES.QUESTION_COUNT_MAX} 사이여야 합니다.`,
    };
  }

  // ★★ R033 (Q-11 개정) — 시작 방식은 **항상 5초 카운트다운**이다.
  //   ★ 들어온 startMode / countdownSec 은 **보지 않는다.** 옛 클라이언트·봇이 무엇을 보내도
  //     거부하지 않고 고정값으로 맞춘다 (거부하면 문제 수만 고치려던 요청까지 막힌다).
  //   ★ 필드 자체는 남긴다 — games 기록·프로토콜 형식이 그대로 유지된다.

  // ── ★★ R069 난이도 단계 — 없으면 기본(중급).
  //   ★ 옛 `difficulties` 배열이 오면(옛 클라이언트 · 봇 · 옛 다시 하기) 받아서 옮긴다 — 배열이 있으면 그쪽이 이긴다
  //     (서버는 지금 level 을 먼저 채우고 보낸 것을 덮으므로, 옛 클라이언트가 보낸 배열이 뜻대로 바뀐다).
  //   ★ 방장이 설정을 바꿀 때 서버는 **현재 값을 먼저 채운 뒤** 이 함수를 부른다(socket lobby.updateSettings).
  let level: DifficultyLevel = DEFAULT_LEVEL;
  if (raw.difficulties !== undefined) {
    if (!Array.isArray(raw.difficulties) || !(raw.difficulties as unknown[]).every((d) => d === 'easy' || d === 'medium' || d === 'hard')) {
      return { ok: false, field: 'level', message: '난이도 형식이 올바르지 않습니다.' };
    }
    if ((raw.difficulties as unknown[]).length === 0) return { ok: false, field: 'level', message: '난이도는 하나 이상 선택해야 합니다.' };
    level = levelFromLegacy(raw.difficulties as unknown[]);
  } else if (raw.level !== undefined) {
    if (!isDifficultyLevel(raw.level)) return { ok: false, field: 'level', message: '알 수 없는 난이도입니다.' };
    level = raw.level;
  }

  // ── ★ 분야 (R034) — 없으면 기본값(전체), 있으면 정규화
  let topics: GameTopic[];
  if (raw.topics === undefined) {
    topics = [...DEFAULT_TOPICS];
  } else {
    if (!Array.isArray(raw.topics)) {
      return { ok: false, field: 'topics', message: '분야 형식이 올바르지 않습니다.' };
    }
    const known = new Set<string>(GAME_TOPICS.map((i) => i.topic));
    for (const t of raw.topics as unknown[]) {
      if (typeof t !== 'string' || !known.has(t)) {
        return { ok: false, field: 'topics', message: '알 수 없는 분야가 있습니다.' };
      }
    }
    topics = GAME_TOPICS.map((i) => i.topic).filter((t) => (raw.topics as unknown[]).includes(t));
    if (topics.length === 0) {
      return { ok: false, field: 'topics', message: '분야는 하나 이상 선택해야 합니다.' };
    }
  }

  // ── ★★ R050 — 미니게임 (없으면 기본: 꺼짐 · 전부)
  if (raw.minigames !== undefined && typeof raw.minigames !== 'boolean') {
    return { ok: false, field: 'minigames', message: '미니게임 설정 형식이 올바르지 않습니다.' };
  }
  // ★ R109 — 이 자리에서 숨긴 미니게임은 저장된 설정에 있어도 거른다(고를 수 있는 것만)
  const siteHiddenKeys = opts?.hidden?.minigames ?? [];
  const selectable = selectableMinigameKeys().filter((k) => !siteHiddenKeys.includes(k));
  let minigameKeys: MinigameKey[] = [...selectable];
  if (raw.minigameKeys !== undefined) {
    if (!Array.isArray(raw.minigameKeys) || !(raw.minigameKeys as unknown[]).every((k) => typeof k === 'string')) {
      return { ok: false, field: 'minigames', message: '미니게임 설정 형식이 올바르지 않습니다.' };
    }
    // ★ R060 — **모르는 키는 버린다**(삭제한 'twothirds' 가 옛 설정 · 열린 화면에 남아 있어도 안 깨지게 — D-253)
    // ★★★ R138 M — 없앤 미니게임의 옛 키는 그 자리를 이은 키로 읽는다(풍선 불기 → 블랙잭)
    const asked = (raw.minigameKeys as unknown[]).map((k) => (typeof k === 'string' && RETIRED_MINIGAMES[k]?.replacedBy) || k);
    minigameKeys = selectable.filter((k) => asked.includes(k));
    if (minigameKeys.length === 0) {
      // 고른 것이 전부 없어진 게임이면 전부로 · 정말 빈 목록은 그대로 거절
      // ★★★ R141 — 지운 다섯(RETIRED · replacedBy null)만 골라 둔 옛 설정도 같은 꼴(전부로)
      if (asked.length > 0 && !asked.some((k) => isMinigameKey(k) && selectable.includes(k))) minigameKeys = [...selectable];
      else return { ok: false, field: 'minigames', message: '미니게임은 하나 이상 골라야 합니다.' };
    }
  }

  // ── ★★★ R057 — 미니게임만 (없으면 기본: 꺼짐 · 5개)
  if (raw.minigameOnly !== undefined && typeof raw.minigameOnly !== 'boolean') {
    return { ok: false, field: 'minigames', message: '미니게임만 설정 형식이 올바르지 않습니다.' };
  }
  const minigameRounds = raw.minigameRounds ?? MINIGAME_ONLY_ROUNDS.DEFAULT;
  if (!isInt(minigameRounds) || minigameRounds < MINIGAME_ONLY_ROUNDS.MIN || minigameRounds > MINIGAME_ONLY_ROUNDS.MAX) {
    return {
      ok: false,
      field: 'minigameRounds',
      // ★ R123 — 같은 칸(minigameRounds)을 캐치 "문제 수" · 라이어 "판 수"도 쓴다 → 그 모드의 말로
      message:
        raw.mode === 'draw'
          ? `캐치마인드 문제 수는 ${DRAW.ROUNDS.MIN}~${DRAW.ROUNDS.MAX} 사이여야 합니다.`
          : raw.mode === 'liar'
            ? `라이어 게임 판 수는 ${LIAR.ROUNDS.MIN}~${LIAR.ROUNDS.MAX} 사이여야 합니다.`
            : `미니게임 수는 ${MINIGAME_ONLY_ROUNDS.MIN}~${MINIGAME_ONLY_ROUNDS.MAX} 사이여야 합니다.`,
    };
  }

  // ── ★★★ R079 — 팀전 (없으면 꺼짐)
  if (raw.teamMode !== undefined && typeof raw.teamMode !== 'boolean') {
    return { ok: false, field: 'teamMode', message: '팀전 설정 형식이 올바르지 않습니다.' };
  }

  // ── ★★★ R082 — 방식(mode). 없으면 옛 minigameOnly 로 정한다
  if (raw.mode !== undefined && !isRoomMode(raw.mode)) {
    return { ok: false, field: 'mode', message: '방식 설정 형식이 올바르지 않습니다.' };
  }
  const mode0: RoomMode = isRoomMode(raw.mode) ? raw.mode : raw.minigameOnly === true ? 'minigame' : 'quiz';
  // ★ R123 (TRIM.minigameOnly) — 미니게임만은 퀴즈로 읽는다(저장된 방 설정 · 옛 화면 · 다시 하기 이어받기)
  const mode: RoomMode = trim.minigameOnly && mode0 === 'minigame' ? 'quiz' : mode0;
  if (opts?.hidden?.modes.includes(mode)) {
    return { ok: false, field: 'mode', message: SITE_TEXT.modeNotHere };
  }
  if (mode === 'liar' && (minigameRounds < LIAR.ROUNDS.MIN || minigameRounds > LIAR.ROUNDS.MAX)) {
    return { ok: false, field: 'minigameRounds', message: `라이어 게임 판 수는 ${LIAR.ROUNDS.MIN}~${LIAR.ROUNDS.MAX} 사이여야 합니다.` };
  }
  // ★ R088 — 라이어 모드(없으면 기본형)
  if (raw.liarMode !== undefined && !isLiarMode(raw.liarMode)) {
    return { ok: false, field: 'liarMode', message: '라이어 모드 형식이 올바르지 않습니다.' };
  }
  // ★★★ R142 F5 — 설명 바퀴(없으면 1)
  const liarLaps = raw.liarLaps ?? LIAR.LAPS.DEFAULT;
  if (!isInt(liarLaps) || liarLaps < LIAR.LAPS.MIN || liarLaps > LIAR.LAPS.MAX) {
    return { ok: false, field: 'liarLaps', message: `설명 바퀴는 ${LIAR.LAPS.MIN}~${LIAR.LAPS.MAX} 사이여야 합니다.` };
  }
  // ★ R090 — 제시어 주제(없으면 null = 기본)
  const topicList = (v: unknown): string[] | null | false => {
    if (v === undefined || v === null) return null;
    if (!Array.isArray(v) || v.length > TOPIC_PICK_MAX || !v.every((x) => typeof x === 'string' && /^[a-z0-9][a-z0-9-]{0,63}$/.test(x))) return false;
    return [...new Set(v as string[])];
  };
  // ★ R123 (TRIM.topicPick) — 주제 고르기 없음 = 전체 주제(null)
  const liarTopics = trim.topicPick ? null : topicList(raw.liarTopics);
  if (liarTopics === false) return { ok: false, field: 'liarTopics', message: '라이어 주제 형식이 올바르지 않습니다.' };
  const drawTopics = trim.topicPick ? null : topicList(raw.drawTopics);
  if (drawTopics === false) return { ok: false, field: 'drawTopics', message: '캐치마인드 주제 형식이 올바르지 않습니다.' };
  // (★★★ R139 1-C — 라이어 · 캐치에서 팀전 값을 거절하던 줄을 지웠다: 값은 남고 그 방식에서는 꺼진 것으로 읽는다 — teamActive)
  // ── ★★★ R083 — 캐치마인드: 라운드(그림 수) 2~10 · 팀전과 같이 안 됨
  if (mode === 'draw' && (minigameRounds < DRAW.ROUNDS.MIN || minigameRounds > DRAW.ROUNDS.MAX)) {
    return { ok: false, field: 'minigameRounds', message: `캐치마인드 문제 수는 ${DRAW.ROUNDS.MIN}~${DRAW.ROUNDS.MAX} 사이여야 합니다.` };
  }
  // ── ★★★ R096 (D-353) — 노래 맞히기: 곡 수 5~20 · 분류 · 연대 · 20세기 명곡 · 한국 장르(없으면 기본 — 다른 방식에서도 값은 남는다)
  const song = validateSongSettings(raw, trim);
  if (!song.ok) return { ok: false, field: 'song', message: song.message };

  return {
    ok: true,
    settings: {
      questionCount: raw.questionCount,
      startMode: 'countdown',
      countdownSec: RULES.START_COUNTDOWN_SEC,
      level,
      topics,
      minigames: raw.minigames === true,
      minigameKeys,
      minigameOnly: mode === 'minigame',
      minigameRounds,
      teamMode: raw.teamMode === true,
      mode,
      liarMode: isLiarMode(raw.liarMode) ? raw.liarMode : 'basic',
      liarLaps,
      liarTopics,
      drawTopics,
      ...song.value,
    },
  };
}

/**
 * 경험률 표기 (guide 6절 / docs/01-GAME-RULES.md 5장).
 *
 * ★ 형식이 규칙으로 확정되어 있다. "1,234문제 중 153문제 (12.4%)"
 *   백분율만 보여주면 "10%" 가 10문제 중 1문제인지 1,000문제 중 100문제인지 알 수 없다.
 *
 * ★ 분모가 0일 때 0으로 나누지 않는다.
 *   문제 DB가 비어 있는 초기 상태에서 화면에 NaN 이 뜨는 것을 막는다.
 */
export function formatExperienceRate(experienced: number, total: number): string {
  const fmt = (n: number) => n.toLocaleString('ko-KR');
  if (total <= 0) return '출제 가능한 문제가 없습니다';
  const pct = (experienced / total) * 100;
  // ★ R043 (건우) — 출제 가능 수와 다른 것을 센다는 게 보이게: "전체 … 중 … 풀어봄" (경험률은 전체 활성 문제 기준 그대로 — 건우 확정)
  return `전체 ${fmt(total)} 중 ${fmt(experienced)} 풀어봄 (${pct.toFixed(1)}%)`;
}

/**
 * ★★ R123 — 인원 때문에 시작할 수 없는 이유(없으면 null) · 화면이 미리 알고 시작 버튼을 끄고 버튼 아래 한 줄로 쓴다.
 *   서버도 같은 조건으로 막는다(game/start.ts — 팀 배치까지는 서버만 본다).
 */
export function startBlockOf(s: { mode?: RoomMode; teamMode?: boolean }, playerCount: number, withBot = false): string | null {
  // ★ R179 — 도담이 앉아 있으면 사람 한 명으로 시작한다(캐치마인드만)
  if (s.mode === 'draw' && playerCount + (withBot ? 1 : 0) < DRAW.MIN_PLAYERS) return DRAW_START_BLOCK;
  if (s.mode === 'liar' && playerCount < LIAR.MIN_PLAYERS) return withBot ? LIAR_START_BLOCK_BOT : LIAR_START_BLOCK;
  if (teamActive(s) && (playerCount < 2 || playerCount % 2 !== 0)) return TEAM_EVEN_BLOCK;
  return null;
}

/**
 * ★★★ R139 1-C — 이 방식에서 팀전이 켜져 있나(찬종 12-04 "퀴즈에서 마지막으로 적용했던 세팅은 남아있어야지").
 *   teamMode 는 퀴즈에서 고른 값을 그대로 지닌다 — 라이어 · 캐치(팀전 없음)로 바꿔도 지우지 않고, 그 방식에서는 꺼진 것으로 읽는다.
 */
export function teamActive(s: { mode?: RoomMode; teamMode?: boolean }): boolean {
  return s.teamMode === true && s.mode !== 'draw' && s.mode !== 'liar';
}

/**
 * ★★★ R139 1-C — 방식 바꾸기 한 곳(방 설정 창의 방식 단추 · 공방 모드 바꾸기).
 *   바꾸는 것은 방식 · 그 방식만 쓰는 칸(라이어 · 캐치 판 수 범위)뿐 — 퀴즈 설정(문제 수 · 난이도 · 분야 · 미니게임 · 종류 · 팀) · 노래 설정은 손대지 않는다.
 */
export function settingsForMode<T extends { mode?: RoomMode; minigameOnly?: boolean; minigameRounds?: number; minigameKeys?: readonly string[] }>(
  s: T,
  mode: RoomMode,
  opts: { liarRounds?: (n: number | undefined) => number; drawRounds?: (n: number | undefined) => number; allKeys?: () => readonly string[] } = {},
): T {
  if (mode === 'liar') return { ...s, mode, minigameOnly: false, minigameRounds: opts.liarRounds ? opts.liarRounds(s.minigameRounds) : s.minigameRounds } as T;
  if (mode === 'draw') return { ...s, mode, minigameOnly: false, minigameRounds: opts.drawRounds ? opts.drawRounds(s.minigameRounds) : s.minigameRounds } as T;
  if (mode === 'minigame') return { ...s, mode, minigameOnly: true, minigameKeys: s.minigameKeys ?? opts.allKeys?.() ?? [], minigameRounds: s.minigameRounds ?? MINIGAME_ONLY_ROUNDS.DEFAULT } as T;
  return { ...s, mode, minigameOnly: false } as T;
}
