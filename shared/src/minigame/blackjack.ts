// =============================================================================
// ★★★ R138 M — 블랙잭(풍선 불기 자리 · 찬종 12-03 "풍선불기 미니게임 없애고 블랙잭으로 바꿔. 실제 트럼프 카드로 바꾸고 룰도 똑같이 해")
//   규칙(실제 블랙잭 · 기본만 — 더블 · 스플릿 · 보험 없음): 52장 한 벌을 판마다 서버가 섞는다(seed) · 2~10 숫자대로 · J Q K = 10 · A = 1 또는 11 ·
//   ★★★ R141 (찬종 12-06 "처음부터 뽑아야 뽑는 맛") — 내 카드 1장 · 딜러 1장(+ 뒤집힌 1장)이 깔린 채 시작 · 둘째 장부터 내가 뽑는다 ·
//   (옛 R138: 모두 두 장) · 딜러는 한 장만 공개 · 각자 [한 장 더] / [멈춤](1장만 들고 멈춰도 된다) · 21 넘으면 버스트(그 자리에서 짐) · 모두 끝나면(또는 시간 끝 = 자동 멈춤)
//   딜러가 숨긴 카드를 뒤집고 16 이하면 뽑고 17 이상이면 멈춤(soft 17 도 멈춤) · 21 에 더 가까운 쪽이 이김 ·
//   처음 두 장(깔린 1장 + 내가 뽑은 첫 장) 21 = 블랙잭(딜러도 블랙잭이면 비김) · 딜러 버스트면 안 버스트한 사람 모두 이김.
//   ★ 점수(R138 H 최대 2 안 · 승패라 등수 보상이 아니다): 블랙잭 · 이김 2 · 비김 1 · 짐 0 — 판 점수 = 보상(MinigameInfo.rewardFrom 'total').
//   ★ A 가 있으면 합계 두 가지(찬종): 11 로 쳐도 21 이하면 "10 / 20" · 넘는 순간부터 한 가지 · 21 이면 "21". 판정은 21 이하 중 큰 값.
// =============================================================================

export const BJ_PLAY_MS = 18_000;
/** 딜러 카드 한 장 뒤집기(결과 화면) */
export const BJ_FLIP_MS = 600;
/** 결과 단계 — 딜러 공개 + 결과(약 6초) */
export const BJ_RESULT_MS = 6_500;
export const BJ_DEALER_STAND = 17;
/** ★★★ R141 — 처음 깔리는 내 카드 수(옛 2) */
export const BJ_START_CARDS = 1;
/** ★★★ R142 D7 — 한 게임 판 수(찬종 12-06 "3라운드까지는" · 다른 미니게임처럼 "1 / 3판") */
export const BJ_ROUNDS = 3;

export const BJ_SUITS = ['S', 'H', 'D', 'C'] as const;
export const BJ_RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'] as const;
/** 카드 = 끝 글자가 무늬(S H D C) · 앞이 숫자(A 2 … 10 J Q K) — 예: "AS" · "10H" · "KD" */
export type BjCard = string;

export function bjRank(c: BjCard): string {
  return c.slice(0, -1);
}
export function bjSuit(c: BjCard): string {
  return c.slice(-1);
}
export function bjSuitSymbol(c: BjCard): string {
  return { S: '♠', H: '♥', D: '♦', C: '♣' }[bjSuit(c)] ?? '?';
}
export function bjRed(c: BjCard): boolean {
  const s = bjSuit(c);
  return s === 'H' || s === 'D';
}

/** 52장 — 시드로 섞는다(같은 시드 = 같은 순서) */
export function bjDeck(seed: number): BjCard[] {
  const deck: BjCard[] = [];
  for (const s of BJ_SUITS) for (const r of BJ_RANKS) deck.push(`${r}${s}`);
  let t = (seed >>> 0) + 0x6d2b79f5;
  const rnd = () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let x = t;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rnd() * (i + 1));
    [deck[i], deck[j]] = [deck[j]!, deck[i]!];
  }
  return deck;
}

function cardValue(c: BjCard): number {
  const r = bjRank(c);
  if (r === 'A') return 1;
  if (r === 'J' || r === 'Q' || r === 'K') return 10;
  return Number(r);
}

/** 합계 — hard(A = 1) · soft(A 하나를 11 로 쳐도 21 이하면 그 값 · 아니면 null) · best(판정값 — 21 이하 중 큰 값) */
export function bjTotals(cards: readonly BjCard[]): { hard: number; soft: number | null; best: number } {
  const hard = cards.reduce((a, c) => a + cardValue(c), 0);
  const hasAce = cards.some((c) => bjRank(c) === 'A');
  const soft = hasAce && hard + 10 <= 21 ? hard + 10 : null;
  return { hard, soft, best: soft ?? hard };
}

/** 합계 표시 — A 가 있고 11 로 쳐도 21 미만이면 "10 / 20" · 21 이면 "21" · 아니면 한 가지 */
export function bjTotalText(cards: readonly BjCard[]): string {
  const t = bjTotals(cards);
  if (t.soft !== null && t.soft < 21) return `${t.hard} / ${t.soft}`;
  return String(t.best);
}

export function bjIsBlackjack(cards: readonly BjCard[]): boolean {
  return cards.length === 2 && bjTotals(cards).best === 21;
}
export function bjBust(cards: readonly BjCard[]): boolean {
  return bjTotals(cards).hard > 21;
}

/** 딜러 — 16 이하면 뽑고 17 이상이면 멈춤(soft 17 도 멈춤). draw = 다음 카드 */
export function bjDealerPlay(start: readonly BjCard[], draw: () => BjCard | undefined): BjCard[] {
  const hand = [...start];
  while (bjTotals(hand).best < BJ_DEALER_STAND) {
    const c = draw();
    if (!c) break;
    hand.push(c);
  }
  return hand;
}

export type BjOutcome = 'blackjack' | 'win' | 'push' | 'lose' | 'bust';
/** 결과와 점수(블랙잭 · 이김 2 · 비김 1 · 짐 0) */
export function bjOutcome(player: readonly BjCard[], dealer: readonly BjCard[]): { outcome: BjOutcome; points: number } {
  if (bjBust(player)) return { outcome: 'bust', points: 0 };
  const pBj = bjIsBlackjack(player);
  const dBj = bjIsBlackjack(dealer);
  if (pBj && dBj) return { outcome: 'push', points: 1 };
  if (pBj) return { outcome: 'blackjack', points: 2 };
  if (dBj) return { outcome: 'lose', points: 0 };
  if (bjBust(dealer)) return { outcome: 'win', points: 2 };
  const p = bjTotals(player).best;
  const d = bjTotals(dealer).best;
  if (p > d) return { outcome: 'win', points: 2 };
  if (p === d) return { outcome: 'push', points: 1 };
  return { outcome: 'lose', points: 0 };
}

export const BJ_OUTCOME_LABEL: Record<BjOutcome, string> = { blackjack: '블랙잭!', win: '이김', push: '비김', lose: '짐', bust: '버스트' };
/** 결과 줄 차례(블랙잭 → 이김 → 비김 → 짐 · 버스트) */
export const BJ_OUTCOME_ORDER: readonly BjOutcome[] = ['blackjack', 'win', 'push', 'lose', 'bust'];
/** 판 중 다른 사람 상태 */
export type BjStatus = 'playing' | 'stand' | 'bust' | 'blackjack';
export const BJ_STATUS_LABEL: Record<BjStatus, string> = { playing: '뽑는 중', stand: '멈춤', bust: '버스트', blackjack: '블랙잭!' };
