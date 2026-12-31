// =============================================================================
// ★★★ 라이어 게임 (R082 · D-330 ⑵ ⑶ ⑷ · D-339) — 방 "방식" 의 하나(퀴즈 / 미니게임만 / 라이어)
//
// ★ 찬종 2026-11-08: "캐치마인드 · 라이어 게임은 미니게임이 아니라 방 설정 '방식' 에 추가" ·
//   "라이어 1 · 1바퀴만 돌며 한마디씩 · 투표 → 최다 득표자 최후의 항변 → 최종 투표 → 반대가 많으면 다른 사람을 다시 지목해 투표 →
//    확정되면 라이어 여부 공개 · 라이어가 키워드 맞히면 보너스 · 안 들키면 더 큰 보너스"
// ★ R087 개정(D-344 · 테스트 1): 설명은 채팅과 분리된 설명칸 · 채팅은 늘 자유(키워드만 거부) · 변론도 설명칸 → 위쪽에 크게
//   · 투표는 바퀴(VOTE_BOUTS) — 지목 → 변론 → 죽일지/살릴지(살린다 ≥ 죽인다면 산다 → 전원 대상 다음 바퀴) · 시민을 죽이면 라이어 승
// ★ 숫자는 전부 여기 한 곳(플레이 뒤 바꾸기 쉽게). 서버(진행 · 판정)와 화면(표시)이 같이 쓴다.
// =============================================================================

/** ★ R083 — 'draw'(캐치마인드) 더함 · ★ R096 (D-353) — 'song'(노래 맞히기 — 퀴즈 흐름 그대로 · shared/src/songMode.ts) */
export type RoomMode = 'quiz' | 'minigame' | 'liar' | 'draw' | 'song';
export const ROOM_MODES: readonly RoomMode[] = ['quiz', 'minigame', 'liar', 'draw', 'song'];
export function isRoomMode(v: unknown): v is RoomMode {
  return typeof v === 'string' && (ROOM_MODES as readonly string[]).includes(v);
}

export const LIAR = {
  MIN_PLAYERS: 3,
  ROUNDS: { MIN: 2, MAX: 10, DEFAULT: 5 },
  /** ★★★ R142 F5 (찬종 12-06 "설명 바퀴 1,2 만") — 설명 바퀴 수: 1 이면 한 바퀴 뒤 토론 · 2 면 같은 순서로 두 번 돈 뒤 토론(방 설정 liarLaps · 기본 1) */
  LAPS: { MIN: 1, MAX: 2, DEFAULT: 1 },
  /** ⓐ 배정 — ★ R101 (찬종 "중간중간 빠르게 지나가는 시간 없애") 따로 화면 없이 설명 화면 안에서 "곧 시작" 3초만 센다 */
  ASSIGN_MS: 3_000,
  /** ⓑ 설명(차례마다) — ★★★ R139 2-A 최대 30초(찬종 12-04 · D-344 의 20초를 바꿈) · 다 쓰면 바로 넘어감.
   *   설명은 **채팅 칸**으로 친다(내 차례에 채팅 칸이 설명 모드 · 보낸 첫 글 하나) · 글자 수는 채팅과 같다(표의 칸은 화면 폭으로 …) */
  SAY_MS: 30_000,
  /** ★★★ R142 F3 (찬종 12-06 "아무리 길어도 팝업에 스크롤이 안 생길 만큼") — 설명 · 변론 한 줄 글자 수(채팅 칸 maxLength · 서버도 자름).
   *   가장 긴 상태(두 바퀴 설명 둘 + 10명 · 360×600 · 360×340 키보드 · PC 1280×720)에서 사람 창 스크롤 0 이 되는 수 — 잰 표는 ai-out/R142.txt F3 */
  SAY_MAX_CHARS: 40,
  /** ★★★ R139 2-A — 설명을 낸 사람의 창을 모두에게 2초(이 2초는 다음 사람 시간에서 빠지지 않는다 — 따로 단계 'spotlight') */
  SPOTLIGHT_MS: 2_000,
  /** ★ R101 (찬종 "라이어 토론하는 시간도 넉넉하게" · 폼 60초) — 설명 한 바퀴 뒤 자유 토론 · 살려서 다시 투표할 때의 짧은 토론
   *   ★★★ R139 2-A — 접속한 참가자 **전원**이 [토론 끝] 을 누르면 바로 투표(R101 의 과반을 바꿈 · 12-05) · 누른 것은 취소할 수 있다 */
  DISCUSS_MS: 60_000,
  REDISCUSS_MS: 30_000,
  /** ⓒ 투표 · 동점 재투표 — ★★★ R139 2-A: 동점이면 동점 창(누가 몇 표씩) TIE_MS 뒤 **전원 대상** 같은 투표 화면에서 한 번 더(REVOTE_MS) ·
   *   또 동점(또는 표 없음)이면 못 찾음 = 라이어 승(맞히기 기회는 준다 · D-347) — 옛 "동률자끼리 · 바퀴 안 2번"(D-344)을 바꿈 */
  VOTE_MS: 20_000,
  REVOTE_MS: 20_000,
  TIE_MS: 2_000,
  /** ★★★ R161 3-2(찬종 12-20 "라이어였습니다 / 시민이었습니다 같은 알림") — 최종 투표 · 재투표 동점 뒤 결과 알림을 읽는 사이 단계('verdict') ·
   *   뒤 단계(키워드 맞히기 20초 · 다시 토론)의 시간은 줄지 않는다(이 단계가 끝난 뒤에 시작) */
  VERDICT_MS: 2_500,
  /** ⓓ 최후의 항변 */
  DEFENSE_MS: 20_000,
  /** ⓔ 죽일지 / 살릴지 — ★ R101 10 → 15 */
  FINAL_MS: 15_000,
  /** ★ R087 (D-344) — 투표 바퀴 상한: 한 바퀴 = 지목 투표(+ 동점이면 전원 재투표 한 번 — R139) → 변론 → 죽일지/살릴지.
   *   살리면 다음 바퀴 = 전원 대상 다시 투표(짧은 토론 뒤). 이 수를 다 돌아도 못 죽이면 못 찾음(라이어 승). 재투표도 또 동점이면 그 자리에서 못 찾음 */
  VOTE_BOUTS: 3,
  /** ⓕ 라이어 키워드 맞히기 · 공개 — ★ R101 15 → 20 · 7 → 10 */
  GUESS_MS: 20_000,
  REVEAL_MS: 10_000,
  /** ★★★ R139 2-A 점수(찬종 12-05 · D-347 을 바꿈 · 기본형 · 바보형 같음)
   *   라이어 승(시민을 죽임 · 못 찾음) = 라이어만 +3, 키워드를 맞히면 +1 더.
   *   시민 승(라이어를 죽임) = 시민 전원 +1, 확정된 지목 투표에서 라이어를 찍은 사람은 +1 더. 들킨 라이어가 키워드를 맞히면 시민 승은 그대로이고 라이어도 +1 */
  SCORE_LIAR_WIN: 3,
  SCORE_LIAR_GUESS: 1,
  SCORE_CITIZEN_WIN: 1,
  SCORE_CITIZEN_HIT: 1,
  /** ★ R091 (D-348 · 찬종 "라이어가 이의제기했을 경우에만 투표") — 맞히기 오답 직후 라이어만 이의제기 버튼(APPEAL_MS) → 누르면 나머지 전원 인정/기각(APPEAL_VOTE_MS) */
  APPEAL_MS: 8_000,
  APPEAL_VOTE_MS: 10_000,
} as const;

/** ★ R088 (D-345 · 찬종 "기본형 / 바보형") — 기본형 = 라이어는 자기가 라이어인 걸 안다 · 바보형 = 라이어도 다른 단어(fool)를 정답처럼 받는다 */
export type LiarMode = 'basic' | 'fool';
export const LIAR_MODES: readonly LiarMode[] = ['basic', 'fool'];
export function isLiarMode(v: unknown): v is LiarMode {
  return v === 'basic' || v === 'fool';
}
export const LIAR_MODE_LABEL: Record<LiarMode, string> = { basic: '기본형', fool: '바보형' };

/** ★ R101 — 'discuss' 더함 · 'tally' 뺌 · ★★★ R139 2-A — 'spotlight'(설명 낸 사람 창 2초) · 'tie'(동점 창 2초) 더함 */
export type LiarPhase = 'assign' | 'describe' | 'spotlight' | 'discuss' | 'vote' | 'tie' | 'revote' | 'defense' | 'final' | 'verdict' | 'guess' | 'appeal' | 'appealVote' | 'reveal';
/**
 * ★★★ R161 3-2 — 결과 알림('verdict' 단계): liar = 죽임 + 라이어 · citizen = 죽임 + 시민 · alive = 살림 · notfound = 재투표도 동점(표 없음)
 *   next = 다음 단계(guess = 키워드 맞히기 · discuss = 다시 토론) · from = 앞 단계(판 그림을 그대로 둔다)
 */
export interface LiarVerdict {
  kind: 'liar' | 'citizen' | 'alive' | 'notfound';
  who: string | null;
  next: 'guess' | 'discuss';
  from: 'final' | 'revote';
}

/**
 * ★ R101 (찬종 "지금 어떤 단계인지 표시가 명확하지 않아") — 화면 맨 위 단계 줄 다섯 칸.
 *   재투표 · 죽일지/살릴지 · 맞히기 · 이의제기는 칸 안의 작은 글자(단계 수를 늘리지 않는다)
 */
export const LIAR_STEPS = ['설명', '토론', '투표', '변론', '결과'] as const;
export function liarStep(phase: LiarPhase): number {
  switch (phase) {
    case 'assign':
    case 'describe':
    case 'spotlight':
      return 0;
    case 'discuss':
      return 1;
    case 'vote':
    case 'tie':
    case 'revote':
      return 2;
    case 'defense':
    case 'final':
      return 3;
    default:
      return 4;
  }
}

/** ★★★ R139 2-A — [토론 끝] 이 몇 명이면 바로 투표로 = 접속한 참가자 전원(R101 의 과반을 바꿈 · 찬종 12-05) */
export function discussNeed(live: number): number {
  return Math.max(1, live);
}
export type LiarOutcome = 'caught' | 'escaped' | 'notfound';

export const LIAR_START_BLOCK = `라이어 게임은 ${LIAR.MIN_PLAYERS}명부터 할 수 있어요`;
/** ★ R183 — 도담이 앉아 있어도 사람만 센다(자리 수와 달라 보이므로 "사람"이라고 말한다) */
export const LIAR_START_BLOCK_BOT = `라이어 게임은 사람 ${LIAR.MIN_PLAYERS}명부터 할 수 있어요`;

/** 투표 집계 — 득표 수 · 최다(동률이면 여럿) */
export function tallyVotes(votes: ReadonlyMap<string, string>): { counts: Map<string, number>; top: string[]; max: number } {
  const counts = new Map<string, number>();
  for (const t of votes.values()) counts.set(t, (counts.get(t) ?? 0) + 1);
  let max = 0;
  for (const n of counts.values()) max = Math.max(max, n);
  const top = max > 0 ? [...counts.entries()].filter(([, n]) => n === max).map(([a]) => a) : [];
  return { counts, top, max };
}

/** ★ R087 (D-344 · 찬종 "살린다 투표가 동률이거나 많을 경우 그 사람은 다시 산다") — 낸 표 중 죽인다가 살린다보다 많아야 죽인다 */
export function finalPasses(kill: number, save: number): boolean {
  return kill > save;
}

/** 라운드 점수 — ★★★ R139 2-A(위 LIAR 의 점수 줄 · 기본형 · 바보형 같은 표) */
export function liarRoundScores(r: { outcome: LiarOutcome; liar: string; guessOk: boolean; hitters: readonly string[]; participants: readonly string[] }): Map<string, number> {
  const out = new Map<string, number>();
  const guess = r.guessOk ? LIAR.SCORE_LIAR_GUESS : 0;
  if (r.outcome === 'caught') {
    const hit = new Set(r.hitters);
    for (const a of r.participants) if (a !== r.liar) out.set(a, LIAR.SCORE_CITIZEN_WIN + (hit.has(a) ? LIAR.SCORE_CITIZEN_HIT : 0));
    if (guess) out.set(r.liar, guess);
  } else out.set(r.liar, LIAR.SCORE_LIAR_WIN + guess);
  return out;
}

/**
 * ★★★ R139 2-A — 동점 풀이(지목 투표 · 재투표 같은 함수): 한 사람이 가장 많으면 그 사람 · 아니면 동점(표 없음도 동점으로 친다)
 *   첫 투표 동점 → 동점 창 → 전원 재투표 한 번 · 재투표도 동점 → 못 찾음
 */
export function liarVoteResult(votes: ReadonlyMap<string, string>): { accused: string | null; counts: Map<string, number>; top: string[] } {
  const t = tallyVotes(votes);
  return { accused: t.top.length === 1 ? t.top[0]! : null, counts: t.counts, top: t.top };
}

/** ★ R091 (D-348) — 이의제기 기록(liar_rounds.appeal · 공개 줄) */
export interface LiarAppeal {
  guess: string;
  yes: number;
  no: number;
  passed: boolean;
}

/** ★ R091 — 이의제기 버튼을 보일지: 답을 냈고(빈 답 · 시간 초과 아님) 오답 판정일 때만 */
export function canAppeal(guess: string | null, guessOk: boolean | null): boolean {
  return typeof guess === 'string' && guess.trim().length > 0 && guessOk === false;
}

/** ★ R091 — 인정 > 기각 이어야 인정(동률 · 아무도 안 누름 = 기각) */
export function appealPasses(yes: number, no: number): boolean {
  return yes > no;
}

/**
 * ★★★ R139 2-A 7 — 라이어 키워드 답을 "널널하게"(찬종 12-05 "표현이 약간 달라서 틀리면 억울하니까 복수정답을 널널하게"):
 *   판정은 지금 길(matchTopic — 띄어쓰기 · 문장부호 · 대소문자 · 항목 데이터의 다른 이름 · 끝말 "입니다 · 이다 · 요 · 임")에 더해
 *   앞말(정답은 · 답은 · 아마 · 제 생각엔 …)과 끝의 조사 · 물음 꼴(을 · 를 · 이 · 가 · 은 · 는 · 인가 · 일까 · 같아요 · 아닌가 …)을 떼어 본 꼴도 맞춰 본다.
 *   ★ 오타는 자동 정답이 아니다(유사도 판정 없음 — D-251) → 이의제기 투표로 가린다.
 */
const LIAR_LEAD_RE = /^(?:정답은|답은|정답|답|아마도?|제\s*생각엔|내\s*생각엔|혹시|그거|그건|이건)\s*[:：,]?\s*/;
const LIAR_TAIL_RE = /(?:\s*(?:인\s*것\s*같아요?|인\s*것\s*같은데|인\s*듯|같아요|같은데|같음|아닌가요?|아닐까요?|인가요?|일까요?|이죠|죠|이에요|예요|이야|야|이지|지|이네|네))$/;
const LIAR_JOSA_RE = /(?:을|를|이|가|은|는|으로|로|이랑|랑|하고)$/;
export function liarGuessForms(raw: string): string[] {
  const out: string[] = [];
  const push = (x: string) => {
    const t = x.trim().replace(/[?!？！.~…]+$/, '').trim();
    if (t && !out.includes(t)) out.push(t);
  };
  let t = String(raw ?? '').normalize('NFC').trim();
  push(t);
  t = t.replace(LIAR_LEAD_RE, '');
  push(t);
  for (let i = 0; i < 3; i += 1) {
    const before = t;
    t = t.replace(/[?!？！.~…]+$/, '').trim().replace(LIAR_TAIL_RE, '').trim();
    push(t);
    // 조사는 끝 한 번만 · 남는 글이 2자 이상일 때만(이 · 가 한 글자 이름을 깎지 않게)
    const j = t.replace(LIAR_JOSA_RE, '');
    if (j !== t && [...j.replace(/\s/g, '')].length >= 2) push(j);
    if (t === before) break;
  }
  return out;
}
