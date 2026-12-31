// =============================================================================
// ★★★ 라이어 게임 진행 (R082 · D-330 ⑵ ⑶ · D-339) — 방 상태 LIAR · 서버 상태 기계(tick) · 판정 권한은 서버
//
// ★★ R101 (찬종 실전 피드백 "정신이 없어 · 단계 표시 · 빠르게 지나가는 시간 없애 · 토론 넉넉하게"):
//   describe 한 바퀴 → **discuss(자유 토론 60초 · 과반 [토론 끝] 이면 바로)** → vote · 살려서 다음 바퀴면 discuss 30초 → vote
//   · tally(4초) 없앰 — 집계 즉시 변론 / 재투표 / 다음 바퀴 · assign 은 3초(화면은 설명 화면 그대로)
// 라운드: ⓐ assign(주제 · 시민 = 키워드 / 라이어 = "당신이 라이어") → ⓑ describe(무작위 순서 · 차례인 사람만 채팅 한 줄 · 시간 지나면 "(…)")
//   → ⓒ vote(모두 동시 · 자기 제외 · 바꿀 수 있음 · 채팅 열림) → tally(누가 누굴 찍었나) → 최다 1명 → ⓓ defense(지목된 사람 한 줄)
//   → ⓔ final(죽일지/살릴지 — R087 개정: 아래 ★★ R087 바퀴)
//   · 첫 투표 동률 → 동률자끼리 재투표 1회 → 또 동률 · 표 없음 = 못 찾음
//   ⓕ 확정된 사람이 라이어면 guess(라이어가 키워드 맞히기) → reveal(누구 · 키워드 · 결과 · 점수) → 다음 라운드 / 판 끝.
// 점수: shared liarRoundScores(시민 = 확정된 지목 투표에서 라이어를 찍은 사람 +1 · 라이어 못 들킴 +3 · 들켰지만 맞힘 +2) → player.score(포인트 아님).
// 채팅: liarChatGate 가 판정한다 — 설명 · 항변 단계는 차례인 사람만 · 키워드(이름 · 변형)를 담은 글은 누구든 거부(공개 전까지).
// ★★ R087 개정(D-344 · 찬종 테스트 1): 설명 · 변론은 **채팅이 아니라 설명칸**(liar.say — 차례인 사람만) · 채팅은 늘 누구나(키워드만 거부)
//   · 투표 = 바퀴(LIAR.VOTE_BOUTS 3): 지목 투표(★ R139 동점 → 동점 창 → 전원 재투표 한 번 · 또 동점이면 못 찾음)
//     → 변론 → 죽일지/살릴지(지목자 빼고 · 죽인다 > 살린다면 죽임) → 죽이면 공개(라이어면 찾음 · 시민이면 라이어 승) · 살리면 다음 바퀴(전원 대상)
//     · 바퀴를 다 돌아도 못 죽이면 못 찾음(라이어 승). 옛 "재지목 2번 · 지목된 사람 제외" 는 이것으로 바뀌었다.
// 기록: liar_rounds(0032) 한 라운드 한 행 · 경험 minigame_item_experiences('liar', 항목 id) — 전부 fire-and-forget.
// ★★★ R139 2-A(찬종 12-04 · 12-05 최종본): 설명 · 변론 · 키워드 답 = **채팅 칸 하나**(liarChatGate 가 단계 · 차례로 가른다 — 옛 liar.say · liar.guess 길은 지움)
//   · 설명 = 내 차례에 보낸 첫 글 → spotlight 2초(모두에게 그 사람 창 · 다음 사람 시간은 그 뒤부터) · 못 내면 [미제출](missing)
//   · 토론 끝 = 접속한 참가자 전원(취소 가능 · 나간 사람 빠짐) · 지목 투표 동점 → tie 2초 → 전원 재투표 한 번 → 또 동점(표 없음) = 못 찾음
//   · 변론 = 지목된 사람이 20초 동안 보낸 모든 글(채팅에도 그대로) · 맞히기 = 라이어의 다음 첫 글 · 점수 = shared liarRoundScores(R139)
// =============================================================================

import { randomInt } from 'node:crypto';
import { BOT_ID, BOT_NAME, LIAR, appealPasses, canAppeal, discussNeed, finalPasses, liarGuessForms, liarRoundScores, liarVoteResult, flexCanon, matchTopic, normalizeAnswer, type LiarAppeal, type LiarMode, type LiarOutcome, type LiarPhase, type LiarVerdict } from '@quiz/shared';
import { broadcastSystem } from '../rooms/systemChat.js';
import { emitRoomPerPlayer } from '../rooms/emit.js';
import type { Player, Room } from '../rooms/types.js';
import { broadcastPlayers, finishGame } from '../game/question.js';
import { liarTopics, type TopicSet, type TopicStore } from '../db/topics.js';
import { insertLiarRound, recordLiarExperience } from '../db/liar.js';
import { logErr } from '../log.js';
import { config } from '../config.js';
import { SHORT_HANDED_NOTE } from '@quiz/shared';
import { broadcastBot } from '../rooms/bot.js';
import { openLiarBot, type LiarBot } from './bot.js';

export interface LiarVoteLog {
  /** ★★★ R157 — 'hostVote' = 방장이 [바로 투표]로 넘긴 자리(표 없음 · from = 넘긴 단계 · lap · turn = 그때 설명 바퀴 · 차례 0부터) */
  stage: 'vote' | 'revote' | 'final' | 'hostVote';
  accusedNo: number;
  /** ★ R087 — 몇 바퀴째 */
  bout: number;
  votes: Record<string, string | boolean>;
  result: string | null;
  from?: LiarPhase;
  lap?: number;
  turn?: number;
}

export interface LiarRound {
  no: number;
  /** ★★★ R183 — 이 게임의 몇 번째 시도(무효면 문제 번호는 그대로 · 시도만 는다) · 단계가 바뀔 때마다 하나씩 느는 번호(같은 이름의 단계도 가른다) · 도담이 참가했나 · 앞 시도가 무효였나 */
  attempt: number;
  serial: number;
  bot: boolean;
  redo: boolean;
  /** ★ R088 (D-345) — 기본형 · 바보형 · 바보형에서 라이어가 받은 단어 */
  mode: LiarMode;
  foolWord: string | null;
  topic: string;
  nameKo: string;
  itemId: string;
  keyword: string;
  /** 키워드 판정용(세트 판정 맵 + 이 항목의 열쇠들) */
  set: TopicSet;
  keys: string[];
  /** ★★★ R184 — 바보형 라이어가 받은 낱말의 판정용(그 사람에게만 · 없으면 null) */
  fool: Pick<LiarRound, 'set' | 'itemId' | 'keys'> | null;
  liar: string;
  participants: string[];
  order: string[];
  turn: number;
  /** ★★★ R142 F5 — 설명 바퀴(1부터) · 이 판의 설명 바퀴 수(방 설정 liarLaps 1 · 2) */
  lap: number;
  laps: number;
  says: LiarSay[];
  /** ★ R087 — 투표 바퀴(1부터) · ★ R139 — 이 바퀴에 동점 재투표를 했나(한 번뿐) */
  bout: number;
  revoted: boolean;
  /** ★★★ R139 2-A — spotlight(설명 낸 사람 창 2초)의 그 사람 · tie(동점 창)의 표 */
  spot: string | null;
  tie: { counts: Record<string, number>; top: string[] } | null;
  /** ★★★ R161 3-2 — 결과 알림(verdict 단계 동안) */
  verdict?: LiarVerdict | null;
  phase: LiarPhase;
  phaseStartedAt: number;
  phaseEndsAt: number;
  /** 지금 투표(계정 → 찍은 사람) · 지목된 사람 · 이미 지목됐던 사람 */
  votes: Map<string, string>;
  accused: string | null;
  accusedTried: string[];
  /** 지금 지목을 낳은 투표(확정되면 그 표로 시민 점수) */
  accuseVotes: Map<string, string>;
  finalVotes: Map<string, boolean>;
  lastFinal: { yes: number; no: number; eligible: number; passed: boolean } | null;
  voteLog: LiarVoteLog[];
  outcome: LiarOutcome | null;
  guess: string | null;
  guessOk: boolean | null;
  /** ★ R091 (D-348) — 이의제기 투표(라이어 제외 · 계정 → 인정 true / 기각 false) · 결과(null = 이의제기 없음) */
  appealVotes: Map<string, boolean>;
  appeal: LiarAppeal | null;
  scores: Record<string, number> | null;
  /** ★ R101 — 자유 토론에서 [토론 끝] 을 누른 사람(★ R139 전원이면 바로 투표) */
  discussDone: Set<string>;
}

/** ★ R087 — 설명(say) · 변론(defense) 한 줄 · ★★★ R139 — missing = 시간 안에 못 낸 설명(글 없음 · 화면은 [미제출] 딱지) · 변론은 그 사람이 보낸 글마다 한 줄 */
export interface LiarSay {
  accountId: string;
  text: string;
  missing: boolean;
  kind: 'say' | 'defense';
  bout: number;
  /** ★★★ R142 F5 — 설명 바퀴(설명만 · 변론은 1) */
  lap?: number;
}

export interface LiarRun {
  roundsTotal: number;
  /** ★ R088 — 이 판의 모드(바보형 단어가 하나도 없으면 기본형으로 떨어진다) */
  mode: LiarMode;
  store: TopicStore;
  experienced: Map<string, Set<string>>;
  lastTopic: string | null;
  usedItems: Set<string>;
  cur: LiarRound | null;
  done: number;
  /** ★★★ R139 — 검사용: 다음 판 라이어(liar.testNextLiar · 검사 서버만) */
  testNextLiar?: string | null;
  /** ★★★ R142 C — 검사용: 다음 판 설명 순서 맨 앞(liar.testFirstSpeaker · 검사 서버만) */
  testFirstSpeaker?: string | null;
  /** ★★★ R142 F5 — 설명 바퀴 수(판 시작 때 방 설정에서) */
  laps: number;
  /** ★★★ R183 — 도담(없으면 null) · 그 누적 점수(점수판에만) · 지금까지의 시도 수 · 방금 무효였나 */
  bot: LiarBot | null;
  botScore: number;
  attempts: number;
  redo: boolean;
}

const T = LIAR;

function shuffle<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    [arr[i], arr[j]] = [arr[j]!, arr[i]!];
  }
  return arr;
}

function setPhase(r: LiarRound, phase: LiarPhase, now: number, ms: number): void {
  r.serial += 1;
  r.phase = phase;
  r.phaseStartedAt = now;
  r.phaseEndsAt = now + ms * config.tuning.liarScale; // ★★★ R139 — 검사 서버만 늘린다(LIAR_SCALE · 실 서버 1)
}

/** ★★★ R139 2-B — 검사용: 다음 판 라이어를 정한다(MINIGAME_TEST_STEP=1 인 검사 서버 · 방장) */
export function liarTestNextLiar(room: Room, target: string): void {
  const run = room.game?.liar;
  if (run) run.testNextLiar = target;
}

/** ★★★ R139 2-B — 검사용: 지금 단계를 바로 끝낸다(MINIGAME_TEST_STEP=1 인 검사 서버 · 방장) — 다음 tick 이 넘긴다 */
export function liarTestStep(room: Room): void {
  const r = room.game?.liar?.cur;
  if (r && room.state === 'LIAR') r.phaseEndsAt = Date.now();
}

/** ★★★ R184 — 검사용: 이 방의 다음 문제들을 대본대로(제시어 · 바보형 낱말 · 라이어 · 설명 순서) — MINIGAME_TEST_STEP=1 인 검사 서버 · 방장 */
export interface LiarTestRound {
  itemId: string;
  foolWord: string | null;
  liar: string;
  order: string[];
}
const testRounds = new Map<string, LiarTestRound[]>();
export const liarTestRounds = (room: Room, list: LiarTestRound[]): void => void testRounds.set(room.id, list);

/** ★★★ R142 C — 검사 서버가 정한 사람을 설명 순서 맨 앞으로(한 판만) */
function firstSpeaker(order: string[], run: LiarRun): string[] {
  const t = run.testFirstSpeaker;
  run.testFirstSpeaker = null;
  if (!t || !order.includes(t)) return order;
  return [t, ...order.filter((a) => a !== t)];
}

/** ★★★ R142 C — 검사용: 다음 판 설명 순서 맨 앞(MINIGAME_TEST_STEP=1 인 검사 서버 · 방장) */
export function liarTestFirstSpeaker(room: Room, target: string): void {
  const run = room.game?.liar;
  if (!run) return;
  // 배정 단계면 이번 판부터 · 아니면 다음 판
  const r = run.cur;
  if (r && r.phase === 'assign' && r.order.includes(target)) {
    r.order = [target, ...r.order.filter((a) => a !== target)];
    broadcast(room);
    return;
  }
  run.testFirstSpeaker = target;
}

// ─────────────────────────────────────────────────────────────────────────────
// ★★★ R183 — 자격은 여기 한 곳에서 가른다(도담은 접속이 없지만 참가하는 자리 — room.players 밖)
//   ⓐ 사람 최소 인원: 사람만 센다(startRound · checkLiar 의 MIN_PLAYERS)
//   ⓑ 행동할 수 있나: here — 사람 = 접속 중 · 도담 = 움직일 수 있고 방에 접속한 사람이 하나라도 있음(아무도 없으면 혼자 하지 않는다)
//   ⓒ 투표별 자격: live(토론 끝 · 지목) · finalVoters(지목된 사람 빼고) · appealVoters(라이어 빼고) — "다 냈나"는 이 명단으로만 센다
// ─────────────────────────────────────────────────────────────────────────────
const anyone = (room: Room): boolean => [...room.players.values()].some((p) => p.connected);
const here = (room: Room, id: string): boolean => (id === BOT_ID ? room.game?.liar?.bot?.alive === true && anyone(room) : room.players.get(id)?.connected === true);
const live = (room: Room, ids: readonly string[]) => ids.filter((a) => here(room, a));
const finalVoters = (room: Room, r: LiarRound) => live(room, r.participants).filter((a) => a !== r.accused);
const nameOf = (room: Room, id: string): string => (id === BOT_ID ? (room.bot?.name ?? BOT_NAME) : (room.players.get(id)?.nickname ?? '나간 사람'));

// ─────────────────────────────────────────────────────────────────────────────
// 제시어 · 라이어 고르기
// ─────────────────────────────────────────────────────────────────────────────
/** ★ 세트 하나(바로 앞 세트 아님 · 가능하면) → liar 항목 하나(이 판에서 안 쓴 것 · 참가자 중 본 사람이 적은 것) */
export function pickLiarWord(
  store: TopicStore,
  participants: readonly string[],
  experienced: ReadonlyMap<string, ReadonlySet<string>>,
  lastTopic: string | null,
  usedItems: ReadonlySet<string>,
  mode: LiarMode = 'basic',
): { set: TopicSet; item: TopicSet['items'][number] } | null {
  const sets = liarTopics(store);
  if (sets.length === 0) return null;
  // ★ R088 — 바보형은 fool 이 있는 항목만
  const ok = (x: TopicSet['items'][number]) => x.liar && !usedItems.has(x.id) && (mode !== 'fool' || (x.fool?.length ?? 0) > 0);
  const seen = (id: string) => participants.filter((a) => experienced.get(a)?.has(`liar|${id}`)).length;
  const usable = freshSets(sets, ok, seen, lastTopic);
  if (!usable.length) return null;
  const set = weightedPick(usable, (s) => s.items.filter(ok).length);
  const items = shuffle(set.items.filter(ok)).sort((a, b) => seen(a.id) - seen(b.id));
  return { set, item: items[0]! };
}

/**
 * ★★★ R176 (찬종 12-23 "중간 참여자까지 합해서 모두 안들어본 노래를 우선적으로" — 제시어도 같은 뜻) — 고를 수 있는 세트: **본 사람이 가장 적은 제시어가 남은 세트만** · 그 안에서 바로 앞 세트 피함.
 *   옛 코드는 세트를 먼저 뽑고 그 안에서만 안 본 것을 찾아, 다 본 주제가 뽑히면 다른 주제에 안 본 것이 남아 있어도 본 것이 나왔다. 모든 세트에 안 본 것이 있으면 전과 같다.
 */
export function freshSets(sets: readonly TopicSet[], ok: (x: TopicSet['items'][number]) => boolean, seen: (id: string) => number, lastTopic: string | null): TopicSet[] {
  const least = sets.map((s) => s.items.reduce((m, x) => (ok(x) ? Math.min(m, seen(x.id)) : m), Infinity));
  const min = Math.min(...least);
  if (min === Infinity) return [];
  const fresh = sets.filter((_, i) => least[i] === min);
  const other = fresh.filter((s) => s.topic !== lastTopic);
  return other.length ? other : fresh;
}

/** ★ R088 (D-345 · 18 §12 "제시어 추첨 = 항목 수 가중") — 남은 항목 수에 비례해 세트를 고른다 */
export function weightedPick<T>(list: readonly T[], weight: (x: T) => number): T {
  const ws = list.map((x) => Math.max(0, weight(x)));
  const sum = ws.reduce((a, b) => a + b, 0);
  if (sum <= 0) return list[randomInt(list.length)]!;
  let r = randomInt(1_000_000) / 1_000_000 * sum;
  for (let i = 0; i < list.length; i += 1) {
    r -= ws[i]!;
    if (r < 0) return list[i]!;
  }
  return list[list.length - 1]!;
}

/** ★ R088 — 모드가 바보형인데 fool 이 있는 라이어 항목이 하나도 없으면 기본형 */
export function liarModeFor(store: TopicStore, want: LiarMode): LiarMode {
  if (want !== 'fool') return 'basic';
  return liarTopics(store).some((s) => s.items.some((x) => x.liar && (x.fool?.length ?? 0) > 0)) ? 'fool' : 'basic';
}

/** ★★★ R174 (찬종 12-23 "무조건 계속 랜덤이야") — 라이어 = 그 판 참가자 전원 중 같은 확률로 하나. 지난 판을 보지 않는다(보면 누가 라이어인지 짐작된다 · 연달아 되는 것도 정상) */
export function pickLiar(participants: readonly string[]): string {
  return participants[randomInt(participants.length)]!;
}

/** 키워드 열쇠(이름 · 화면 이름 · 변형의 정규화 꼴 — 2자 이상) */
function keysOf(item: TopicSet['items'][number]): string[] {
  return wordKeys([item.name, item.label, ...item.variants]);
}
function wordKeys(words: readonly string[]): string[] {
  return [...new Set(words.flatMap((x) => [normalizeAnswer(x), flexCanon(String(x ?? ''))]).filter((x) => x.length >= 2))];
}

/** ★ 글에 키워드가 들어 있나(그대로 · 변형 · 문장 속) */
export function mentionsKeyword(text: string, r: Pick<LiarRound, 'set' | 'itemId' | 'keys'>): boolean {
  if (matchTopic(r.set.matcher, text) === r.itemId) return true;
  const n = normalizeAnswer(text);
  const f = flexCanon(text);
  return r.keys.some((k) => n.includes(k) || f.includes(k));
}

/**
 * ★★★ R184 — 이 사람의 글에 "자기가 받은 낱말"이 들어 있나. 진짜 키워드는 누구든 · 바보형 라이어는 받은 다른 낱말도(전에는 안 막혔다).
 *   거절 글은 하나(NO_KEYWORD) — 시민이 자기 낱말을 쓴 때와 글자까지 같아, 막힌 것으로 "네 낱말은 가짜"를 알 수 없다
 */
const saysOwn = (text: string, r: LiarRound, accountId: string): boolean => mentionsKeyword(text, r) || (r.fool !== null && accountId === r.liar && mentionsKeyword(text, r.fool));
/** 받은 다른 낱말 — 같은 주제에 그 낱말이 제시어로 있으면 그 변형까지 */
function foolOf(set: TopicSet, word: string): NonNullable<LiarRound['fool']> {
  const item = set.items.find((x) => x.name === word || x.label === word);
  return { set, itemId: item?.id ?? '\u0000', keys: item ? [...new Set([...keysOf(item), ...wordKeys([word])])] : wordKeys([word]) };
}

// ─────────────────────────────────────────────────────────────────────────────
// 화면용 보기
// ─────────────────────────────────────────────────────────────────────────────
export interface LiarView {
  /** ★ R183 — 이 게임의 몇 번째 시도 · 앞 시도가 무효라 다시 하는 문제인가 */
  attempt: number;
  redo: boolean;
  round: number;
  rounds: number;
  phase: LiarPhase;
  phaseStartedAt: number;
  phaseEndsAt: number;
  topic: string;
  nameKo: string;
  /** 시민 · 공개 뒤에만 · ★ R088 바보형 라이어에게는 자기 단어(fool — 정답인 것처럼) */
  keyword: string | null;
  /** ★ R088 — 바보형 라이어는 맞히기 · 공개 전까지 false(시민과 같은 화면) */
  amLiar: boolean;
  /** ★ R088 — 이 라운드 모드 · 공개 때 라이어가 받은 단어 */
  mode: LiarMode;
  foolWord: string | null;
  spectating: boolean;
  participants: string[];
  order: string[];
  turn: string | null;
  says: LiarSay[];
  /** ★★★ R142 F5 — 지금 설명 바퀴 · 이 판의 설명 바퀴 수 */
  lap: number;
  laps: number;
  bout: number;
  bouts: number;
  myVote: string | null;
  votedCount: number;
  /** ★★★ R139 2-A — 이 투표를 낼 수 있는 사람 수(진행 동그라미 개수) · 재투표인가 · 동점 창의 표 · 설명 강조 중인 사람 */
  voteEligible: number;
  revote: boolean;
  tie: LiarRound['tie'];
  /** ★★★ R161 3-2 — 결과 알림(verdict 단계만) */
  verdict: LiarVerdict | null;
  spot: string | null;
  accused: string | null;
  accusedTried: string[];
  myFinal: boolean | null;
  lastFinal: LiarRound['lastFinal'];
  /** 공개(reveal · guess) 때만 */
  liar: string | null;
  outcome: LiarOutcome | null;
  guess: string | null;
  guessOk: boolean | null;
  /** ★ R091 — 이의제기: 내 표 · 낸 수 · 낼 수 있는 수 · 결과(공개 때) */
  myAppealVote: boolean | null;
  appealVoted: number;
  appealEligible: number;
  appeal: LiarAppeal | null;
  scores: Record<string, number> | null;
  /** ★ R101 — 토론: [토론 끝] 누른 수 · 필요한 수(접속한 사람의 과반) · 나도 눌렀나 */
  discussDone: number;
  discussNeed: number;
  myDiscussDone: boolean;
}

export function liarView(room: Room, viewer: string): LiarView | null {
  const run = room.game?.liar;
  const r = run?.cur;
  if (!run || !r || room.state !== 'LIAR') return null;
  const part = r.participants.includes(viewer);
  const open = r.phase === 'guess' || r.phase === 'appeal' || r.phase === 'appealVote' || r.phase === 'reveal';
  // ★ R091 — 이의제기 단계부터 라이어의 답 · 키워드를 모두에게(라이어가 오타 · 같은 뜻인지 보고 정하고 · 나머지가 견줘 투표)
  const appealing = r.phase === 'appeal' || r.phase === 'appealVote';
  const isLiar = part && r.liar === viewer;
  // ★ R088 — 바보형: 맞히기 · 공개 전까지 라이어도 자기가 라이어인 줄 모른다
  const amLiar = isLiar && (r.mode !== 'fool' || open);
  return {
    attempt: r.attempt,
    redo: r.redo,
    round: r.no,
    rounds: run.roundsTotal,
    phase: r.phase,
    phaseStartedAt: r.phaseStartedAt,
    phaseEndsAt: r.phaseEndsAt,
    topic: r.topic,
    nameKo: r.nameKo,
    // ★ 키워드는 시민에게만(라이어 · 구경꾼은 공개 뒤) — guess 단계에서는 라이어가 맞히는 중이라 공개 전과 같다
    keyword: r.phase === 'reveal' || appealing ? r.keyword : isLiar ? (r.mode === 'fool' && !open ? r.foolWord : null) : part ? r.keyword : null,
    amLiar,
    mode: r.mode,
    // ★★★ R139 2-B F11 — 바보형 정체 공개(맞히기 · 이의제기)에서 라이어 본인에게만 받았던 낱말(줄 그어 보임) · 보는 사람은 결과 전까지 숨김
    foolWord: r.phase === 'reveal' ? r.foolWord : isLiar && r.mode === 'fool' && open ? r.foolWord : null,
    spectating: !part,
    participants: r.participants,
    order: r.order,
    turn: r.phase === 'describe' ? (r.order[r.turn] ?? null) : r.phase === 'defense' ? r.accused : null,
    says: r.says,
    lap: r.lap,
    laps: r.laps,
    bout: r.bout,
    bouts: T.VOTE_BOUTS,
    myVote: r.votes.get(viewer) ?? null,
    votedCount: r.phase === 'final' ? r.finalVotes.size : r.phase === 'appealVote' ? r.appealVotes.size : r.phase === 'discuss' ? r.discussDone.size : r.votes.size,
    voteEligible:
      r.phase === 'final'
        ? finalVoters(room, r).length
        : r.phase === 'appealVote'
          ? appealVoters(room, r).length
          : live(room, r.participants).length,
    revote: r.phase === 'revote' || r.revoted,
    tie: r.phase === 'tie' || r.phase === 'revote' ? r.tie : null,
    verdict: r.phase === 'verdict' ? (r.verdict ?? null) : null,
    spot: r.phase === 'spotlight' ? r.spot : null,
    accused: r.accused,
    accusedTried: r.accusedTried,
    myFinal: r.finalVotes.has(viewer) ? r.finalVotes.get(viewer)! : null,
    lastFinal: r.lastFinal,
    liar: open ? r.liar : null,
    outcome: open ? r.outcome : null,
    guess: r.phase === 'reveal' || appealing ? r.guess : null,
    guessOk: r.phase === 'reveal' || appealing ? r.guessOk : null,
    myAppealVote: r.appealVotes.has(viewer) ? r.appealVotes.get(viewer)! : null,
    appealVoted: r.appealVotes.size,
    // ★★★ R183 — 접속자에서 라이어를 뺀 수라 공개 전에 보내면 끊긴 사람이 라이어인지 셈으로 드러난다 → 이의제기 투표에서만
    appealEligible: r.phase === 'appealVote' ? appealVoters(room, r).length : 0,
    appeal: r.phase === 'reveal' ? r.appeal : null,
    scores: r.phase === 'reveal' ? r.scores : null,
    discussDone: r.discussDone.size,
    discussNeed: discussNeed(live(room, r.participants).length),
    myDiscussDone: r.discussDone.has(viewer),
  };
}

function broadcast(room: Room): void {
  emitRoomPerPlayer(room, 'liar.state', { state: room.state } as Record<string, unknown>, (p: Player) => ({ liar: liarView(room, p.accountId) }));
  room.game?.liar?.bot?.sync();
}

// ─────────────────────────────────────────────────────────────────────────────
// 시작 · 라운드
// ─────────────────────────────────────────────────────────────────────────────
export function startLiarGame(room: Room, store: TopicStore, experienced: Map<string, Set<string>>): boolean {
  const game = room.game;
  if (!game) return false;
  const mode = liarModeFor(store, room.settings.liarMode ?? 'basic');
  if (room.settings.liarMode === 'fool' && mode !== 'fool') broadcastSystem(room, '바보형 단어가 아직 없어 이번 판은 기본형으로 해요');
  game.liar = {
    roundsTotal: room.settings.minigameRounds,
    mode,
    store,
    experienced,
    lastTopic: null,
    usedItems: new Set(),
    cur: null,
    done: 0,
    laps: Math.min(T.LAPS.MAX, Math.max(T.LAPS.MIN, room.settings.liarLaps ?? T.LAPS.DEFAULT)),
    bot: openLiarBot(room),
    botScore: 0,
    attempts: 0,
    redo: false,
  };
  if (game.liar.bot && room.bot) {
    room.bot.score = 0;
    broadcastBot(room);
  }
  room.state = 'LIAR';
  return startRound(room, Date.now());
}

function startRound(room: Room, now: number): boolean {
  const run = room.game?.liar;
  if (!run) return false;
  const people = [...room.players.values()].filter((p) => p.connected);
  // ★ R183 — 도담은 사람과 똑같이 든다(라이어 뽑기 · 설명 순서 모두 같은 무작위)
  const botIn = run.bot?.alive === true && room.bot !== null;
  const seats: { accountId: string; joinOrder: number }[] = botIn ? [...people, { accountId: BOT_ID, joinOrder: room.bot!.joinOrder }] : people;
  const participants = [...seats].sort((a, b) => a.joinOrder - b.joinOrder).map((p) => p.accountId);
  if (people.length < T.MIN_PLAYERS) {
    finishGame(room, run.done > 0 ? 'completed' : 'no_questions', `접속한 사람이 ${T.MIN_PLAYERS}명보다 적어 라이어 게임을 끝냈습니다.`);
    return false;
  }
  const test = testRounds.get(room.id)?.shift(), testSet = test && run.store.sets.find((s) => s.items.some((x) => x.id === test.itemId));
  const word = testSet ? { set: testSet, item: testSet.items.find((x) => x.id === test.itemId)! } : pickLiarWord(run.store, participants, run.experienced, run.lastTopic, run.usedItems, run.mode);
  if (!word) {
    finishGame(room, run.done > 0 ? 'completed' : 'no_questions', '제시어가 모자라 라이어 게임을 끝냈습니다.');
    return false;
  }
  const forced = test?.liar ?? (run.testNextLiar && participants.includes(run.testNextLiar) ? run.testNextLiar : null);
  run.testNextLiar = null;
  const liar = forced ?? pickLiar(participants);
  run.lastTopic = word.set.topic;
  run.usedItems.add(word.item.id);
  const fools = run.mode === 'fool' ? (word.item.fool ?? []) : [];
  const foolWord = test ? test.foolWord : fools.length ? fools[randomInt(fools.length)]! : null;
  run.attempts += 1;
  run.cur = {
    no: run.done + 1,
    attempt: run.attempts,
    serial: 0,
    bot: botIn,
    redo: run.redo,
    mode: foolWord !== null ? 'fool' : 'basic',
    foolWord,
    topic: word.set.topic,
    nameKo: word.set.nameKo,
    itemId: word.item.id,
    keyword: word.item.label,
    set: word.set,
    keys: keysOf(word.item),
    fool: foolWord === null ? null : foolOf(word.set, foolWord),
    liar,
    participants,
    order: test?.order ?? firstSpeaker(shuffle([...participants]), run),
    turn: 0,
    lap: 1,
    laps: run.laps,
    says: [],
    bout: 1,
    revoted: false,
    spot: null,
    tie: null,
    phase: 'assign',
    phaseStartedAt: now,
    phaseEndsAt: now + T.ASSIGN_MS * config.tuning.liarScale,
    votes: new Map(),
    accused: null,
    accusedTried: [],
    accuseVotes: new Map(),
    finalVotes: new Map(),
    lastFinal: null,
    voteLog: [],
    outcome: null,
    guess: null,
    guessOk: null,
    appealVotes: new Map(),
    appeal: null,
    scores: null,
    discussDone: new Set(),
  };
  run.redo = false;
  console.log(`[liar] ${room.id} 라운드 ${run.cur.no}/${run.roundsTotal} — 주제 ${word.set.nameKo} · ${participants.length}명`);
  broadcast(room);
  return true;
}

// ─────────────────────────────────────────────────────────────────────────────
// 입력 — 채팅(설명 · 항변) · 투표 · 찬반 · 키워드 맞히기
// ─────────────────────────────────────────────────────────────────────────────
export type ChatGate = { ok: true; consumed?: boolean } | { ok: false; reason: 'not_turn' | 'keyword' | 'too_long' | 'not_now'; message: string };

/**
 * ★★★ R139 2-A — 라이어 판 채팅 = 설명 · 변론 · 키워드 답을 받는 칸 하나(찬종 12-05 "1번으로 하자" · 서버가 단계 · 차례로 가른다 — 화면이 보낸 "이건 설명" 값을 믿지 않는다)
 *   · 키워드(이름 · 변형)를 담은 글은 공개 전까지 누구든 거부(설명 · 변론 포함)
 *   · describe + 지금 차례인 사람 → 그 첫 글이 설명(채팅 줄에는 안 남김 — 표 · 사람 창에) → spotlight 2초
 *   · defense + 지목된 사람 → 변론 한 줄(변론 창에 쌓이고 채팅에도 평소처럼)
 *   · guess + 라이어 → 그 첫 글이 키워드 답(채팅 줄에는 안 남김 — 답 칸에)
 *   · 그 밖은 보통 채팅
 */
export function liarChatGate(room: Room, accountId: string, text: string): ChatGate {
  const r = room.game?.liar?.cur;
  if (!r || room.state !== 'LIAR') return { ok: true };
  const t = text.trim();
  // ★ R091 — 이의제기 단계부터는 키워드가 공개라 채팅 자유
  const open = r.phase === 'reveal' || r.phase === 'appeal' || r.phase === 'appealVote';
  if (r.phase === 'guess' && accountId === r.liar) return liarGuessIn(room, r, accountId, t);
  if (!open && saysOwn(t, r, accountId)) return NO_KEYWORD;
  if (r.phase === 'describe' && r.order[r.turn] === accountId && r.participants.includes(accountId)) return liarSayIn(room, r, accountId, t);
  if (r.phase === 'defense' && r.accused === accountId) return liarDefenseIn(room, r, accountId, t);
  return { ok: true };
}
const NO_KEYWORD: ChatGate = { ok: false, reason: 'keyword', message: '키워드가 들어간 말은 보낼 수 없어요' };
const NOT_NOW: ChatGate = { ok: false, reason: 'not_now', message: '지금은 할 수 없어요' };
/**
 * ★★★ R183 — 위 넷을 종류마다 뗀 것: 사람은 "다음 첫 글"이라 위 함수가 가르고, 도담은 종류를 스스로 말하므로(설명 · 변론 · 답 · 그냥 채팅) 바로 부른다.
 *   규칙(차례 · 키워드 거부 · 글자 수)은 여기 하나 — 도담도 사람과 같은 거절 안내만 받는다
 */
export function liarSayIn(room: Room, r: LiarRound, accountId: string, t: string): ChatGate {
  if (r.phase !== 'describe' || r.order[r.turn] !== accountId || !t) return NOT_NOW;
  if (saysOwn(t, r, accountId)) return NO_KEYWORD;
  r.says.push({ accountId, text: cutSay(t), missing: false, kind: 'say', bout: r.bout, lap: r.lap });
  r.spot = accountId;
  setPhase(r, 'spotlight', Date.now(), T.SPOTLIGHT_MS);
  broadcast(room);
  return { ok: true, consumed: true };
}
export function liarDefenseIn(room: Room, r: LiarRound, accountId: string, t: string): ChatGate {
  if (r.phase !== 'defense' || r.accused !== accountId || !t) return NOT_NOW;
  if (saysOwn(t, r, accountId)) return NO_KEYWORD;
  r.says.push({ accountId, text: cutSay(t), missing: false, kind: 'defense', bout: r.bout });
  broadcast(room);
  return { ok: true };
}
export function liarGuessIn(room: Room, r: LiarRound, accountId: string, t: string): ChatGate {
  if (r.phase !== 'guess' || r.liar !== accountId) return NOT_NOW;
  if (!t) return { ok: false, reason: 'not_now', message: '답을 적어 주세요' };
  guessIn(room, r, t);
  return { ok: true, consumed: true };
}
/** 그냥 채팅 한 줄을 내보내도 되나(키워드가 공개되기 전에는 누구도 자기가 받은 낱말과 키워드를 못 쓴다) */
export function liarTalkGate(r: LiarRound, accountId: string, t: string): ChatGate {
  const open = r.phase === 'reveal' || r.phase === 'appeal' || r.phase === 'appealVote';
  return !open && saysOwn(t, r, accountId) ? NO_KEYWORD : { ok: true };
}

/** ★★★ R142 F3 — 설명 · 변론 글자 수(사람 창에 창 스크롤이 안 생기는 수 · 화면 입력칸 maxLength 와 같은 값) */
function cutSay(t: string): string {
  return [...t].slice(0, T.SAY_MAX_CHARS).join('');
}

/** 설명 차례 넘김(낸 사람은 spotlight 뒤 · 못 낸 사람은 시간 끝에 [미제출]) — 다음 사람은 SAY_MS 를 새로 받는다
 *  ★★★ R142 F5 — 한 바퀴를 다 돌면 설명 바퀴가 남았으면 같은 순서로 다시(나간 · 끊긴 사람 차례는 지금처럼 tick 이 바로 [미제출]로 넘김) */
function nextTurn(room: Room, r: LiarRound, now: number): void {
  r.spot = null;
  r.turn += 1;
  if (r.turn >= r.order.length && r.lap < r.laps) {
    r.lap += 1;
    r.turn = 0;
  }
  if (r.turn >= r.order.length) startDiscuss(r, now, T.DISCUSS_MS);
  else setPhase(r, 'describe', now, T.SAY_MS);
  broadcast(room);
}

/** ★★★ R174 — spectator = 이번 판을 구경 중인 사람이 냈다(화면이 '언제부터 함께하나'를 다시 알린다) */
export type LiarInputResult = 'ok' | 'not_now' | 'bad' | 'spectator';

/** ★ R101 — [토론 끝](참가자만 · 다시 누르면 취소) · ★★★ R139 접속한 참가자 전원이면 바로 투표(나간 사람은 빠진다) */
export function liarDiscussEnd(room: Room, accountId: string, on: boolean = true): LiarInputResult {
  const r = room.game?.liar?.cur;
  if (!r || room.state !== 'LIAR' || r.phase !== 'discuss') return 'not_now';
  if (!r.participants.includes(accountId)) return 'spectator';
  if (on) r.discussDone.add(accountId);
  else r.discussDone.delete(accountId);
  maybeEndDiscuss(room, r, Date.now());
  return 'ok';
}

/**
 * ★★★ R157 (찬종 12-16 안 1 "방장 바로 투표") — 방장이 설명(describe · spotlight) · 토론(discuss) 중에 누르면
 *   남은 설명 차례(두 바퀴 판이면 남은 바퀴까지) · 토론을 끊고 **보통 때와 똑같은 지목 투표**로 넘어간다(투표 뒤 절차 · 점수 그대로).
 *   · 방장만 · 그 세 단계만 — 그 밖 · 방장 아님 = 조용히 무시(상태 안 바뀜 · 'not_now' | 'bad' 를 돌려줄 뿐 소켓은 아무것도 보내지 않는다)
 *   · 차례가 안 온 사람의 설명은 넣지 않는다(빈칸 — [미제출]이 아니다) · 방장이 구경꾼 · 라이어여도 된다 · 연타 · 겹침은 단계 검사로 한 번만
 *   · 기록 = liar_rounds.votes(투표 기록 JSON)에 { stage: 'hostVote' } 한 줄(있는 틀 · 마이그레이션 없음)
 */
export const HOST_VOTE_NOTE = '방장이 바로 투표로 넘겼습니다.';
export function liarHostVote(room: Room, accountId: string): LiarInputResult {
  const r = room.game?.liar?.cur;
  if (!r || room.state !== 'LIAR') return 'not_now';
  if (room.hostAccountId !== accountId) return 'bad';
  if (r.phase !== 'describe' && r.phase !== 'spotlight' && r.phase !== 'discuss') return 'not_now';
  const now = Date.now();
  const from = r.phase;
  r.voteLog.push({ stage: 'hostVote', accusedNo: r.accusedTried.length + 1, bout: r.bout, votes: {}, result: null, from, lap: r.lap, turn: r.turn });
  r.spot = null;
  startVote(room, r, now, 'vote');
  broadcastSystem(room, HOST_VOTE_NOTE);
  room.game?.liar?.bot?.news(HOST_VOTE_NOTE);
  broadcast(room);
  console.log(`[liar] ${room.id} 라운드 ${r.no} — 방장 바로 투표(${from === 'discuss' ? '토론' : `설명 ${r.lap}바퀴 ${r.turn + 1}번째 차례`} · 투표 ${r.bout}바퀴)`);
  return 'ok';
}

function maybeEndDiscuss(room: Room, r: LiarRound, now: number): void {
  const alive = live(room, r.participants);
  const n = alive.filter((a) => r.discussDone.has(a)).length;
  if (n >= discussNeed(alive.length)) startVote(room, r, now, 'vote');
  broadcast(room);
}

export function liarVote(room: Room, accountId: string, target: string): LiarInputResult {
  const r = room.game?.liar?.cur;
  if (!r || room.state !== 'LIAR' || (r.phase !== 'vote' && r.phase !== 'revote')) return 'not_now';
  if (!r.participants.includes(accountId)) return 'spectator';
  if (target === accountId) return 'bad';
  // ★ R087 — 바퀴마다 전원 대상 · ★★★ R139 재투표도 전원 대상(동점자끼리가 아니다)
  if (!r.participants.includes(target)) return 'bad';
  r.votes.set(accountId, target);
  // 접속자 전원이 냈으면 바로 집계
  if (live(room, r.participants).every((a) => r.votes.has(a))) endVote(room, r, Date.now());
  else broadcast(room);
  return 'ok';
}

export function liarFinal(room: Room, accountId: string, yes: boolean): LiarInputResult {
  const r = room.game?.liar?.cur;
  if (!r || room.state !== 'LIAR' || r.phase !== 'final') return 'not_now';
  if (!r.participants.includes(accountId)) return 'spectator';
  if (accountId === r.accused) return 'bad';
  r.finalVotes.set(accountId, yes);
  if (finalVoters(room, r).every((a) => r.finalVotes.has(a))) endFinal(room, r, Date.now());
  else broadcast(room);
  return 'ok';
}

/**
 * ★★★ R139 2-A — 라이어의 키워드 답(채팅 칸의 다음 첫 글 — liarChatGate 가 부른다)
 *   판정 = 그 꼴 그대로 + 앞말 · 끝 조사 · 물음 꼴을 뗀 꼴(shared liarGuessForms) 중 하나라도 이 항목이면 정답 · 오타는 아니다(이의제기로)
 */
export function liarGuessOk(r: Pick<LiarRound, 'set' | 'itemId'>, text: string): boolean {
  return liarGuessForms(text).some((f) => matchTopic(r.set.matcher, f) === r.itemId);
}
function guessIn(room: Room, r: LiarRound, text: string): void {
  r.guess = text.slice(0, 40);
  r.guessOk = liarGuessOk(r, r.guess);
  const now = Date.now();
  // ★ R091 (D-348) — 오답이면 라이어에게 이의제기 기회(APPEAL_MS · 한 라운드 한 번 — 맞히기가 한 번뿐이라 저절로)
  if (canAppeal(r.guess, r.guessOk) && appealVoters(room, r).length > 0) {
    setPhase(r, 'appeal', now, T.APPEAL_MS);
    broadcast(room);
  } else endRound(room, r, now);
}

/** ★ R091 — 이의제기 표를 낼 수 있는 사람: 그 라운드 참가자 중 라이어 빼고 지금 접속 중 */
function appealVoters(room: Room, r: LiarRound): string[] {
  return live(room, r.participants).filter((a) => a !== r.liar);
}

/** ★ R091 — 라이어가 [이의제기] → 나머지 전원 투표(APPEAL_VOTE_MS) */
export function liarAppeal(room: Room, accountId: string): LiarInputResult {
  const r = room.game?.liar?.cur;
  if (!r || room.state !== 'LIAR' || r.phase !== 'appeal') return 'not_now';
  if (accountId !== r.liar) return 'bad';
  r.appealVotes = new Map();
  setPhase(r, 'appealVote', Date.now(), T.APPEAL_VOTE_MS);
  broadcast(room);
  return 'ok';
}

/** ★ R091 — 인정(true) / 기각(false) · 바꿀 수 있음 · 다 냈으면 바로 집계 */
export function liarAppealVote(room: Room, accountId: string, yes: boolean): LiarInputResult {
  const r = room.game?.liar?.cur;
  if (!r || room.state !== 'LIAR' || r.phase !== 'appealVote') return 'not_now';
  if (!r.participants.includes(accountId)) return 'spectator';
  if (accountId === r.liar) return 'bad';
  r.appealVotes.set(accountId, yes);
  if (appealVoters(room, r).every((a) => r.appealVotes.has(a))) endAppeal(room, r, Date.now());
  else broadcast(room);
  return 'ok';
}

function endAppeal(room: Room, r: LiarRound, now: number): void {
  const yes = [...r.appealVotes.values()].filter(Boolean).length;
  const no = r.appealVotes.size - yes;
  const passed = appealPasses(yes, no);
  r.appeal = { guess: r.guess ?? '', yes, no, passed };
  if (passed) r.guessOk = true;
  endRound(room, r, now);
}

// ─────────────────────────────────────────────────────────────────────────────
// 단계 넘기기
// ─────────────────────────────────────────────────────────────────────────────
/** ★ R101 — 자유 토론(설명 한 바퀴 뒤 DISCUSS_MS · 살려서 다시 투표하기 전 REDISCUSS_MS) */
function startDiscuss(r: LiarRound, now: number, ms: number): void {
  r.discussDone = new Set();
  setPhase(r, 'discuss', now, ms);
}

function startVote(room: Room, r: LiarRound, now: number, stage: 'vote' | 'revote'): void {
  r.votes = new Map();
  if (stage === 'vote') {
    r.revoted = false;
    r.tie = null;
  }
  setPhase(r, stage, now, stage === 'vote' ? T.VOTE_MS : T.REVOTE_MS);
}

/**
 * ★★★ R139 2-A — 집계: 한 사람이 가장 많으면 변론 · 첫 투표가 동점(표 없음 포함)이면 동점 창(tie) 2초 뒤 전원 재투표 한 번 ·
 *   재투표도 동점이면 못 찾음(라이어 승 — 맞히기 기회는 준다). 옛 "동률자끼리 · 바퀴 안 2번 · 못 정하면 다음 바퀴"는 지웠다.
 */
function endVote(room: Room, r: LiarRound, now: number): void {
  const stage = r.phase as 'vote' | 'revote';
  const t = liarVoteResult(r.votes);
  const votes = Object.fromEntries(r.votes);
  r.voteLog.push({ stage, accusedNo: r.accusedTried.length + 1, bout: r.bout, votes, result: t.accused });
  r.accused = null;
  if (t.accused) {
    r.accused = t.accused;
    r.accuseVotes = new Map(r.votes);
    setPhase(r, 'defense', now, T.DEFENSE_MS);
    broadcast(room);
    return;
  }
  if (stage === 'vote') {
    r.revoted = true;
    r.tie = { counts: Object.fromEntries(t.counts), top: t.top };
    setPhase(r, 'tie', now, T.TIE_MS);
    broadcast(room);
    return;
  }
  // 재투표도 동점(또는 표 없음) → 못 찾음
  r.outcome = 'notfound';
  toVerdict(room, r, now, { kind: 'notfound', who: null, next: 'guess', from: 'revote' });
}

/**
 * ★★★ R161 3-2(찬종 12-20 "라이어였습니다 / 시민이었습니다 같은 알림") — 결과를 모두에게 가운데 알림으로 읽힐 사이 단계(VERDICT_MS) ·
 *   다음 단계(맞히기 · 다시 토론)는 이 단계가 끝난 뒤 제 시간 그대로 시작한다 · 놓친 사람을 위해 채팅에도 시스템 줄 한 번
 */
export function liarVerdictText(v: LiarVerdict, nameOf: (id: string) => string): string {
  const n = v.who ? nameOf(v.who) : '';
  if (v.kind === 'liar') return `${n} 님은 라이어였습니다`;
  if (v.kind === 'citizen') return `${n} 님은 시민이었습니다`;
  if (v.kind === 'alive') return `${n} 님이 살았습니다`;
  // ★★★ R161 덧 1(찬종 "동점이 2연속 나오면 라이어 승리 규칙은 동의 · 알림은 떠야") — 재투표도 동점이면 더 또렷하게
  return v.from === 'revote' ? '또 동점! 라이어를 찾지 못했습니다' : '라이어를 찾지 못했습니다';
}
function toVerdict(room: Room, r: LiarRound, now: number, v: LiarVerdict): void {
  r.verdict = v;
  setPhase(r, 'verdict', now, T.VERDICT_MS);
  broadcastSystem(room, liarVerdictText(v, (id) => nameOf(room, id)));
  broadcast(room);
}
function endVerdict(room: Room, r: LiarRound, now: number): void {
  const v = r.verdict;
  r.verdict = null;
  // 마지막 바퀴에서 살림 → "라이어를 찾지 못했습니다"를 한 번 더(읽을 시간) 뒤 맞히기
  if (v && v.kind === 'alive' && v.next === 'guess') {
    toVerdict(room, r, now, { kind: 'notfound', who: null, next: 'guess', from: 'final' });
    return;
  }
  if (!v || v.next === 'guess') {
    setPhase(r, 'guess', now, T.GUESS_MS);
    broadcast(room);
    return;
  }
  nextBout(room, r, now);
}

/** ★ R087 — 다음 바퀴(전원 대상 다시 투표 · 짧은 토론 뒤) · 바퀴를 다 돌았으면 못 찾음 */
function nextBout(room: Room, r: LiarRound, now: number): void {
  if (r.bout >= T.VOTE_BOUTS) {
    // ★ R090 (D-347) — 못 찾음도 라이어에게 맞히기 기회
    r.outcome = 'notfound';
    setPhase(r, 'guess', now, T.GUESS_MS);
    broadcast(room);
    return;
  }
  r.bout += 1;
  r.accused = null;
  r.tie = null;
  r.revoted = false;
  startDiscuss(r, now, T.REDISCUSS_MS);
  broadcast(room);
}

function startFinal(room: Room, r: LiarRound, now: number): void {
  r.finalVotes = new Map();
  setPhase(r, 'final', now, T.FINAL_MS);
  broadcast(room);
}

function endFinal(room: Room, r: LiarRound, now: number): void {
  const eligible = finalVoters(room, r).length;
  const yes = [...r.finalVotes.values()].filter(Boolean).length;
  const no = r.finalVotes.size - yes;
  const passed = finalPasses(yes, no);
  r.lastFinal = { yes, no, eligible, passed };
  r.voteLog.push({ stage: 'final', accusedNo: r.accusedTried.length + 1, bout: r.bout, votes: Object.fromEntries(r.finalVotes), result: passed ? 'yes' : 'no' });
  const accused = r.accused!;
  r.accusedTried.push(accused);
  if (passed) {
    if (accused === r.liar) {
      r.outcome = 'caught';
      toVerdict(room, r, now, { kind: 'liar', who: accused, next: 'guess', from: 'final' });
      return;
    }
    // ★ 시민을 죽임 → 라이어 승(기본 라이어 게임 규칙 — D-344 · 찬종 "원래 그거") · ★ R090 — 그래도 맞히기 기회(맞히면 +1)
    r.outcome = 'escaped';
    toVerdict(room, r, now, { kind: 'citizen', who: accused, next: 'guess', from: 'final' });
    return;
  }
  // 살림 → 다음 바퀴(전원 대상) · 마지막 바퀴면 못 찾음(맞히기) — ★★★ R161 3-2: 먼저 "{닉} 님이 살았습니다"
  if (r.bout >= T.VOTE_BOUTS) r.outcome = 'notfound';
  toVerdict(room, r, now, { kind: 'alive', who: accused, next: r.bout >= T.VOTE_BOUTS ? 'guess' : 'discuss', from: 'final' });
}

/** 본 제시어 표시(메모리 — 이 판의 다음 고르기) · 새로 본 것이면 true */
function markSeen(run: LiarRun, accountId: string, itemId: string): boolean {
  let s = run.experienced.get(accountId);
  if (!s) run.experienced.set(accountId, (s = new Set()));
  if (s.has(`liar|${itemId}`)) return false;
  s.add(`liar|${itemId}`);
  return true;
}

/** ★★★ R176 — 공개 중에 들어온(돌아온) 사람도 키워드를 봤다(퀴즈 recordResolvedWitness 와 같은 규칙) */
export function liarWitness(room: Room, accountId: string): void {
  const run = room.game?.liar;
  const r = run?.cur;
  if (!run || !r || room.state !== 'LIAR' || r.phase !== 'reveal' || !markSeen(run, accountId, r.itemId)) return;
  void recordLiarExperience([accountId], r.itemId).catch((err) => logErr('[liar] ★ 경험 기록 실패:', err));
}

function endRound(room: Room, r: LiarRound, now: number): void {
  const run = room.game?.liar;
  if (!run || r.phase === 'reveal') return;
  const outcome = r.outcome ?? 'notfound';
  r.outcome = outcome;
  // ★ R090 — 세 결과 모두 맞히기 단계를 거친다(안 냈으면 null 그대로)
  if (r.guess === null) r.guessOk = null;
  const hitters = [...r.accuseVotes.entries()].filter(([, t]) => t === r.liar).map(([a]) => a);
  const scores = liarRoundScores({ outcome, liar: r.liar, guessOk: r.guessOk === true, hitters, participants: r.participants });
  r.scores = Object.fromEntries(scores);
  let any = false;
  for (const [a, n] of scores) {
    if (a === BOT_ID && n > 0) {
      // ★ R183 — 도담의 점수는 따로(점수판에만 · 사람의 순위 · 기록에 섞이지 않는다)
      run.botScore += n;
      if (room.bot) room.bot.score = run.botScore;
      broadcastBot(room);
    }
    const p = room.players.get(a);
    if (p && n > 0) {
      p.score += n;
      any = true;
    }
  }
  if (any) broadcastPlayers(room);
  setPhase(r, 'reveal', now, T.REVEAL_MS);
  run.done += 1;
  // 기록 — 라운드 한 행 · 경험(참가자 전원 — 키워드를 본 것이다 · 라이어도 공개 때 봤다)
  //   ★★★ R176 — 구경하던 도중 입장자도 공개 때 키워드를 본다 → 본 것으로 남긴다(liar_rounds 참가자는 그대로)
  const witnesses = [...new Set([...r.participants.filter((a) => a !== BOT_ID), ...[...room.players.values()].filter((p) => p.connected).map((p) => p.accountId)])];
  for (const a of witnesses) markSeen(run, a, r.itemId);
  const gameId = room.game?.gameId ?? null;
  void insertLiarRound({
    gameId,
    round: r.no,
    topic: r.topic,
    itemId: r.itemId,
    keyword: r.keyword,
    liar: r.liar === BOT_ID ? null : r.liar,
    bot: r.bot,
    botLiar: r.liar === BOT_ID,
    participants: r.participants,
    order: r.order,
    says: r.says,
    votes: r.voteLog,
    outcome,
    accused: r.accusedTried,
    guess: r.guess,
    guessOk: r.guessOk,
    scores: r.scores,
    mode: r.mode,
    foolWord: r.foolWord,
    appeal: r.appeal,
  }).catch((err) => logErr('[liar] ★ 라운드 기록 실패:', err));
  void recordLiarExperience(witnesses, r.itemId).catch((err) => logErr('[liar] ★ 경험 기록 실패:', err));
  console.log(`[liar] ${room.id} 라운드 ${r.no} 끝 — ${outcome}${r.guessOk ? ' · 키워드 맞힘' : ''}${r.appeal ? ` · 이의제기 ${r.appeal.passed ? '인정' : '기각'}(${r.appeal.yes} : ${r.appeal.no})` : ''}`);
  broadcast(room);
}

/**
 * ★★★ R183 — 도담이 더 움직일 수 없다(머리 고장 · 한도).
 *   승패가 아직 안 정해졌으면(outcome 없음) 그 문제는 무효: 점수 · 경험 · 기록 없음 → 같은 문제 번호로 새 제시어 · 사람끼리 처음부터(정한 문제 수는 그대로 채운다)
 *   승패가 정해진 뒤(결과 알림 · 맞히기 · 이의제기 · 공개)면 취소하지 않는다 — 고장이 이미 난 승패를 바꾸면 안 된다. 도담을 기다리던 자리만 넘긴다
 */
export function liarBotGone(room: Room, why: string): void {
  const run = room.game?.liar;
  const r = run?.cur;
  if (!run || !r || room.state !== 'LIAR') return;
  if (r.bot && r.outcome === null && r.phase !== 'reveal') {
    run.bot?.voided(why);
    console.log(`[liar] ${room.id} 라운드 ${r.no}(시도 ${r.attempt}) 무효 — ${why}`);
    broadcastSystem(room, `${BOT_NAME}이 더 움직이지 못해 이번 판은 무효예요. 새 제시어로 다시 해요.`);
    run.redo = true;
    startRound(room, Date.now());
    return;
  }
  if (run.roundsTotal - run.done - (r.phase === 'reveal' ? 0 : 1) > 0) broadcastSystem(room, `${BOT_NAME}이 더 움직이지 못해요. 다음 판부터 사람끼리 이어 가요.`);
  broadcast(room);
}

// ─────────────────────────────────────────────────────────────────────────────
// tick
// ─────────────────────────────────────────────────────────────────────────────
export function checkLiar(room: Room, now: number): void {
  const run = room.game?.liar;
  const r = run?.cur;
  if (!run || !r || room.state !== 'LIAR') return;
  // ★★★ R142 F4 — 도중에 방을 나가 3명 미만이 되면 즉시 끝(지금까지 점수로 순위 · 끊긴 사람은 복귀 기다림이 끝나 방에서 빠질 때 센다)
  if (room.players.size < T.MIN_PLAYERS) {
    finishGame(room, run.done > 0 ? 'completed' : 'no_questions', SHORT_HANDED_NOTE);
    return;
  }
  // 설명 · 항변 차례인 사람이 끊겼으면 기다리지 않는다
  const speaker = r.phase === 'describe' ? r.order[r.turn] : r.phase === 'defense' ? r.accused : null;
  if (speaker && !here(room, speaker)) r.phaseEndsAt = Math.min(r.phaseEndsAt, now);
  // ★ R183 — 멎은 도담이 라이어인 채 답할 차례면 기다리지 않는다
  if (r.liar === BOT_ID && !run.bot?.alive && (r.phase === 'guess' || r.phase === 'appeal')) r.phaseEndsAt = Math.min(r.phaseEndsAt, now);
  if (now < r.phaseEndsAt) run.bot?.tick(now);
  // ★ R101 — 토론 중 누가 끊겨 과반이 채워졌으면 바로 투표
  if (r.phase === 'discuss' && now < r.phaseEndsAt) {
    const alive = live(room, r.participants);
    if (alive.filter((a) => r.discussDone.has(a)).length >= discussNeed(alive.length)) {
      startVote(room, r, now, 'vote');
      broadcast(room);
    }
    return;
  }
  if (now < r.phaseEndsAt) return;
  switch (r.phase) {
    case 'assign':
      setPhase(r, 'describe', now, T.SAY_MS);
      broadcast(room);
      return;
    case 'describe': {
      // ★★★ R139 — 시간 안에 못 냄 → 강조 없이 다음 사람 · [미제출]로 남는다
      const who = r.order[r.turn];
      if (who) r.says.push({ accountId: who, text: '', missing: true, kind: 'say', bout: r.bout, lap: r.lap });
      nextTurn(room, r, now);
      return;
    }
    case 'spotlight':
      nextTurn(room, r, now);
      return;
    case 'defense':
      // ★★★ R139 — 변론 20초가 끝나면(그동안 보낸 글이 변론) 죽일까 살릴까
      startFinal(room, r, now);
      return;
    case 'tie':
      startVote(room, r, now, 'revote');
      broadcast(room);
      return;
    case 'discuss':
      startVote(room, r, now, 'vote');
      broadcast(room);
      return;
    case 'vote':
    case 'revote':
      endVote(room, r, now);
      return;
    case 'final':
      endFinal(room, r, now);
      return;
    case 'verdict':
      endVerdict(room, r, now);
      return;
    case 'guess':
      r.guessOk = false;
      endRound(room, r, now);
      return;
    case 'appeal':
      // ★ R091 — 안 누름 → 지금처럼 공개
      endRound(room, r, now);
      return;
    case 'appealVote':
      endAppeal(room, r, now);
      return;
    case 'reveal':
      if (run.done >= run.roundsTotal) {
        finishGame(room, 'completed', null);
        return;
      }
      startRound(room, now);
      return;
  }
}

/** ★ 설명 · 항변 차례인 사람이 나갔거나 끊겼으면 기다리지 않는다(tick 이 부르기 전에 — 접속 끊김 알림에서) */
export function liarSkipGone(room: Room): void {
  const r = room.game?.liar?.cur;
  if (!r || room.state !== 'LIAR') return;
  const who = r.phase === 'describe' ? r.order[r.turn] : r.phase === 'defense' ? r.accused : null;
  if (who && !here(room, who)) r.phaseEndsAt = Math.min(r.phaseEndsAt, Date.now());
}
