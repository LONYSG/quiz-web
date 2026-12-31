// =============================================================================
// ★★★ R183 — 라이어의 도담이 보는 것(이 파일 한 곳)
//   ★ 방 · 라운드의 값을 직접 읽지 않는다. 그 자리의 사람 화면(liarView(room, BOT_ID))만 읽는다 → 사람에게 안 가는 것은 도담에게도 안 간다.
//     (바보형 라이어인 도담은 공개 전까지 자기가 라이어인 줄 모르고, 기본형 시민인 도담은 누가 라이어인지 모르고, 남의 표는 끝까지 모른다)
//   ★ 넘기는 것은 그때의 값을 복사해 얼린 것이다 — 나중에 판이 바뀌어도 앞서 건넨 것은 그대로다.
//   ★ 사람은 자리 번호(no · 1부터 · 그 문제 동안 같음)로 가리킨다. 계정 번호는 넘기지 않는다.
// =============================================================================
import { BOT_ID, type LiarMode, type LiarOutcome, type LiarPhase, type LiarVerdict } from '@quiz/shared';
import type { BotLine, BotLook } from '../bot/brain.js';
import type { LiarView } from './engine.js';

/**
 * 무엇 때문에 불렀나 — 이때 기대하는 행동(그 밖의 행동도 규칙에 맞으면 받는다)
 *   say 내 설명 차례 · talk 이야기(토론 · 누가 말함) · vote 지목(재투표 포함) · defense 내 변론 · final 죽인다/살린다 · guess 라이어인 내가 키워드를 맞힘 · appeal 이의제기할까 · appealVote 이의제기 표
 *   ★ R184 idle 조용한 토론에서 한마디할까(결과가 나온 뒤의 한마디를 따로 부르던 reveal 은 R186 에서 없앴다 — 평소의 길로 낀다)
 */
export type LiarAsk = 'liar.say' | 'liar.talk' | 'liar.vote' | 'liar.defense' | 'liar.final' | 'liar.guess' | 'liar.appeal' | 'liar.appealVote' | 'liar.idle';

export interface LiarScene {
  round: number;
  rounds: number;
  phase: LiarPhase;
  /** 이 단계에 남은 시간(부른 때) */
  leftMs: number;
  mode: LiarMode;
  topic: string;
  /** 내가 받은 낱말(기본형 라이어 = null · 바보형 라이어 = 자기가 받은 다른 낱말을 진짜인 줄 안다) · 공개 뒤에는 진짜 키워드 */
  word: string | null;
  amLiar: boolean;
  /** 바보형에서 라이어가 받았던 낱말(라이어 본인은 맞히기부터 · 모두는 결과에서) */
  foolWord: string | null;
  seats: { no: number; name: string; me?: true }[];
  order: number[];
  turn: number | null;
  lap: number;
  laps: number;
  says: { no: number; lap: number; text: string; missing?: true }[];
  defenses: { no: number; bout: number; text: string }[];
  bout: number;
  bouts: number;
  revote: boolean;
  tie: { no: number; votes: number }[] | null;
  accused: number | null;
  /** 이 문제에서 이미 죽일까 살릴까를 거친 사람 */
  tried: number[];
  lastFinal: { kill: number; save: number; killed: boolean } | null;
  verdict: { kind: LiarVerdict['kind']; no: number | null } | null;
  /** 낸 사람 수 · 낼 수 있는 수(누가 냈는지는 모른다) */
  voted: { n: number; of: number };
  mine: { vote: number | null; final: boolean | null; appealVote: boolean | null; done: boolean };
  /** 공개된 뒤에만 */
  liar: number | null;
  outcome: LiarOutcome | null;
  guess: string | null;
  guessOk: boolean | null;
  appeal: { yes: number; no: number; passed: boolean } | null;
  scores: { no: number; got: number }[] | null;
}

/** 방에 보인 일 한 가지(기억의 재료) */
export type LiarEvent =
  | { t: 'tie'; votes: { name: string; n: number }[] }
  | { t: 'accused'; name: string; bout: number }
  | { t: 'final'; name: string; kill: number; save: number; killed: boolean }
  | { t: 'verdict'; kind: LiarVerdict['kind']; name: string | null }
  | { t: 'appeal'; guess: string }
  | { t: 'reveal'; liar: string; keyword: string; foolWord: string | null; outcome: LiarOutcome; guess: string | null; guessOk: boolean | null; appeal: { yes: number; no: number; passed: boolean } | null; scores: { name: string; got: number }[] };

/** ★ 문제 하나의 기억 재료 — 실제로 방에 보인 것 + 도담 자신의 행동만(거절된 글 · 남의 표 · 공개 안 된 답은 없다) */
export interface LiarMemory {
  round: number;
  attempt: number;
  mode: LiarMode;
  topic: string;
  /** 그 문제에서 처음 받은 낱말(기본형 라이어 = null) */
  word: string | null;
  seats: string[];
  says: { name: string; lap: number; text: string; missing?: true }[];
  defenses: { name: string; bout: number; text: string }[];
  chat: { name: string; x: string; phase: LiarPhase; own?: true; to?: string }[];
  events: LiarEvent[];
  mine: { phase: LiarPhase; act: string; x?: string; name?: string; yes?: boolean }[];
}

/** ★ R184 — 듣는 머리에게: 왜 불렀나(온 말 · 방에 던져진 말 · 놀자는 말 · 끼고 싶은 까닭 · 방금 낸 설명이 막혔나) */
export interface LiarCall {
  mail: BotLine[];
  room: BotLine[];
  play: BotLine[];
  heart: string | null;
  blocked?: boolean;
}
export interface LiarLook extends BotLook {
  kind: LiarAsk;
  now: LiarScene;
  /** 지난번 뒤의 채팅 · 소식(who 가 비면 소식 · blocked = 내가 하려다 키워드가 들어 있어 막힌 말) */
  lines: BotLine[];
  /** 이 게임의 앞 문제들 */
  past: readonly LiarMemory[];
  /** ★ R184 — 듣는 머리에게만. 이때 lines · past 는 비어 있다(머리가 note 로 이미 차례대로 받았다) */
  call?: LiarCall;
  /** ★ R186 — 듣는 머리에게만. 이 문제에서 지금까지 방에 뜬 채팅(친구가 실제로 한 말과 도담이 친구를 두고 한 말을 갈라 건네려고) */
  talk?: LiarMemory['chat'];
}

export function freeze<T>(v: T): T {
  if (v && typeof v === 'object' && !Object.isFrozen(v)) {
    Object.freeze(v);
    for (const x of Object.values(v)) freeze(x);
  }
  return v;
}

export function sceneOf(v: LiarView, name: (id: string) => string, now: number): LiarScene {
  const no = (id: string | null): number | null => {
    const i = id === null ? -1 : v.participants.indexOf(id);
    return i < 0 ? null : i + 1;
  };
  const nos = (ids: readonly string[]): number[] => ids.map((a) => no(a)).filter((n): n is number => n !== null);
  return {
    round: v.round,
    rounds: v.rounds,
    phase: v.phase,
    leftMs: Math.max(0, v.phaseEndsAt - now),
    mode: v.mode,
    topic: v.nameKo,
    word: v.keyword,
    amLiar: v.amLiar,
    foolWord: v.foolWord,
    seats: v.participants.map((a, i) => ({ no: i + 1, name: name(a), ...(a === BOT_ID ? { me: true as const } : {}) })),
    order: nos(v.order),
    turn: no(v.turn),
    lap: v.lap,
    laps: v.laps,
    says: v.says.filter((s) => s.kind === 'say').map((s) => ({ no: no(s.accountId)!, lap: s.lap ?? 1, text: s.text, ...(s.missing ? { missing: true as const } : {}) })),
    defenses: v.says.filter((s) => s.kind === 'defense').map((s) => ({ no: no(s.accountId)!, bout: s.bout, text: s.text })),
    bout: v.bout,
    bouts: v.bouts,
    revote: v.revote,
    tie: v.tie && v.tie.top.map((a) => ({ no: no(a)!, votes: v.tie!.counts[a] ?? 0 })),
    accused: no(v.accused),
    tried: nos(v.accusedTried),
    lastFinal: v.lastFinal && { kill: v.lastFinal.yes, save: v.lastFinal.no, killed: v.lastFinal.passed },
    verdict: v.verdict && { kind: v.verdict.kind, no: no(v.verdict.who) },
    voted: { n: v.votedCount, of: v.voteEligible },
    mine: { vote: no(v.myVote), final: v.myFinal, appealVote: v.myAppealVote, done: v.myDiscussDone },
    liar: no(v.liar),
    outcome: v.outcome,
    guess: v.guess,
    guessOk: v.guessOk,
    appeal: v.appeal && { yes: v.appeal.yes, no: v.appeal.no, passed: v.appeal.passed },
    scores: v.scores && v.participants.map((a, i) => ({ no: i + 1, got: v.scores![a] ?? 0 })),
  };
}
