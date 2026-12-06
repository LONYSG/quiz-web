// =============================================================================
// ★★★ R138 M — 블랙잭 화면(샘플 12-03 B-1 · B-결과 · 찬종 "실제 트럼프 카드로 · A 는 합계 두 가지")
// ★★★ R141 E (찬종 12-06 휴대폰 사진 넷 — "공간 넓게 · 문양 겹침 · 정렬 · 처음부터 뽑아야 뽑는 맛 · 텍스트 줄바꿈") — 다시 짬:
//   · 판 · 판 결과가 **같은 펠트 하나**: 딜러 줄 · 내 줄이 같은 크기 카드 · 같은 자리(결과로 바뀌어도 카드가 작아지거나 튀지 않는다).
//     줄 = [이름 칸 | 카드 칸 | 합계 알약 칸] — 이름 칸과 알약 칸은 같은 폭(가운데 맞춤 · 좌우 대칭) · 알약은 늘 카드 오른쪽 한 자리(아래로 떨어지지 않음).
//     카드 크기 = 휴대폰은 펠트 높이(남는 높이를 받는 칸 · cqh) · PC 는 R140 A 의 높이 예산(--mg-fit). 카드가 많아 폭이 모자라면 겹쳐 쌓는 폭을 줄이고,
//     그래도 숫자가 가려지면 그때만 카드를 줄인다(--n = 두 줄 중 많은 장 수 · 두 줄 같은 크기).
//   · 카드 = 왼쪽 위 숫자 · 문자 + 가운데 큰 문양 하나(작은 문양 없음 — 작은 화면에서 겹쳤다) · 다른 사람 줄의 작은 카드는 숫자 위 · 문양 아래.
//   · 판 위 안내 줄 없음(설명은 안내 화면 한 줄 "21에 가깝게! 넘으면 져요") · 내 카드 1장으로 시작(서버 R141).
//   · 펠트 아래 상태 줄 하나(자리 고정): 판 = 멈춤 · 넘음 · 블랙잭 / 결과 = 이김 +2 · 비김 +1 · 짐 · 버스트.
//   결과: 딜러 카드가 한 장씩 뒤집히고(장당 0.6초) 펠트 아래 다른 사람 줄(이긴 순 · 닉네임 · 작은 카드 · 합계 · 결과 · 점수) — 길면 그 칸 안에서 스크롤.
// =============================================================================

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode, Ref } from 'react';
import type { Socket } from 'socket.io-client';
import { BJ_FLIP_MS, BJ_OUTCOME_LABEL, BJ_OUTCOME_ORDER, BJ_STATUS_LABEL, bjRank, bjRed, bjSuitSymbol, bjTotalText, bjTotals, type BjOutcome, type BjStatus } from '@quiz/shared';
import { sfx } from '../sound.js';
import type { MinigameView } from '../useRoom.js';
import { useFrameNow, usePlayT0 } from './playClock.js';
import { typingTarget } from '../reportGuard.js';

type Person = { nickname: string; colorIndex: number; accountId: string };

/** 트럼프 카드 한 장(뒷면이면 무늬 없이) · mini = 다른 사람 줄의 작은 카드(숫자 위 · 문양 아래) */
export function PlayingCard({ card, back = false, flip = false, mini = false, style }: { card?: string; back?: boolean; flip?: boolean; mini?: boolean; style?: CSSProperties }) {
  if (back || !card) return <span className={`pc-card back${mini ? ' mini' : ''}`} aria-label="뒤집힌 카드" style={style} />;
  const rank = bjRank(card);
  const sym = bjSuitSymbol(card);
  return (
    <span className={`pc-card${bjRed(card) ? ' red' : ''}${flip ? ' flip' : ''}${mini ? ' mini' : ''}`} role="img" aria-label={`${rank} ${sym}`} data-card={card} style={style}>
      <span className="pc-tl">{rank}</span>
      <span className="pc-md" aria-hidden="true">
        {sym}
      </span>
    </span>
  );
}

/** 카드 칸 — 카드를 자리(--i)에 놓는다(겹쳐 쌓는 폭은 CSS 가 칸 폭 · 장 수로 정한다) */
function CardRow({ cards, backFrom, flipFrom, hand }: { cards: readonly (string | null)[]; backFrom?: number; flipFrom?: number; hand?: string }) {
  return (
    <div className="bj-cards" style={{ ['--k' as string]: String(cards.length) }} data-bj-hand={hand}>
      {cards.map((c, i) => (
        <PlayingCard key={`${i}-${c ?? 'b'}`} card={c ?? undefined} back={c === null || (backFrom !== undefined && i >= backFrom)} flip={flipFrom !== undefined && i >= flipFrom} style={{ ['--i' as string]: String(i) }} />
      ))}
    </div>
  );
}

/** 합계 알약 — 한 자리 · "10 / 20" · 넘으면 "25" 위 + "버스트" 아래(알약 안) */
function SumPill({ cards, label, hidden = false, outcome }: { cards: readonly string[]; label?: string; hidden?: boolean; outcome?: string }) {
  if (hidden || cards.length === 0) return <span className="bj-sum ghost" aria-hidden="true" />;
  const t = bjTotals(cards);
  const bust = t.hard > 21;
  return (
    <span className={`bj-sum mono${bust ? ' bust' : t.best === 21 ? ' twentyone' : ''}`} data-bj-sum={bjTotalText(cards)}>
      <b>{label ?? (bust ? String(t.hard) : bjTotalText(cards))}</b>
      {(bust || outcome) && <small>{bust ? '버스트' : outcome}</small>}
    </span>
  );
}

/**
 * ★★★ R141 E — 판에서 잰 펠트 높이(같은 판 · 같은 화면 크기) → 결과가 그대로 쓴다: 결과에는 단추 줄이 없어 펠트가 커지며 카드가 51 → 70 으로 튀었다(R141 재기 1명 360×600).
 *   휴대폰 = 펠트 높이 그대로(다른 사람 줄은 남는 칸 안에서 스크롤) · PC = 카드 식이 빼는 펠트 아래 몫(--bj-below)을 판 값 그대로.
 */
const feltMemo = new Map<string, { h: number; below: string }>();
const sizeKey = (token: string) => `${token}|${window.innerWidth}x${window.innerHeight}`;

/** 펠트 — 딜러 줄 · 내 줄(판 · 결과 같은 틀) */
function Felt({ n, dealer, me, state, stateTone, feltRef, height }: { n: number; dealer: ReactNode; me: ReactNode; state: string; stateTone?: 'good' | 'bad' | ''; feltRef?: Ref<HTMLDivElement>; height?: number }) {
  return (
    <div ref={feltRef} className={`bj-felt${height ? ' kept' : ''}`} style={{ ['--n' as string]: String(Math.max(2, n)), ...(height ? { height } : {}) }} data-bj-felt>
      {dealer}
      {me}
      <p className={`bj-state${stateTone ? ` ${stateTone}` : ''}`} data-bj-state-line>
        {state || ' '}
      </p>
    </div>
  );
}
function Side({ label, cards, pill, who }: { label: string; cards: ReactNode; pill: ReactNode; who: 'dealer' | 'me' }) {
  return (
    <div className={`bj-side bj-${who}`}>
      <span className="bj-label">{label}</span>
      {cards}
      <span className="bj-pill-slot">{pill}</span>
    </div>
  );
}

// ── 판
export function BlackjackPlay({ socket, view, serverNow, mobile, nameOf, myAccountId }: { socket: Socket; view: MinigameView; serverNow: () => number; mobile: boolean; nameOf: (id: string) => Person | undefined; myAccountId: string }) {
  const playing = view.phase === 'play';
  const canPlay = playing && !view.spectating;
  const { key, t0 } = usePlayT0(view, serverNow);
  const now = useFrameNow(playing);
  const params = view.round?.params ?? {};
  const status = (params.status ?? {}) as Record<string, BjStatus>;
  const dealerUp = typeof params.dealerUp === 'string' ? params.dealerUp : undefined;
  const fromView = (view.round?.private?.hand as string[] | undefined) ?? [];
  // 서버가 그 사람에게만 바로 알려 주는 손(한 장 더 · 멈춤 뒤)
  const [fb, setFb] = useState<{ key: string; hand: string[]; status: BjStatus; waiting: boolean } | null>(null);
  const mine = fb?.key === key && fb.hand.length >= fromView.length ? fb : null;
  const hand = mine?.hand ?? fromView;
  const myStatus: BjStatus = mine?.status ?? status[myAccountId] ?? 'playing';
  const ref = useRef({ hand, myStatus, waiting: mine?.waiting ?? false });
  ref.current = { hand, myStatus, waiting: mine?.waiting ?? false };
  const playMs = view.round?.playMs ?? 18000;
  const over = t0 !== null && now - t0 >= playMs;
  const done = myStatus !== 'playing' || view.selfSubmitted || over;

  useEffect(() => {
    const on = (f: { token: string; roundIndex: number; hand?: string[]; status?: BjStatus }) => {
      if (f.token !== view.token || f.roundIndex !== view.roundIndex || !Array.isArray(f.hand)) return;
      setFb({ key, hand: f.hand, status: f.status ?? 'playing', waiting: false });
      if (f.status === 'bust') sfx('mg-done');
    };
    socket.on('minigame.feedback', on);
    return () => {
      socket.off('minigame.feedback', on);
    };
  }, [socket, view.token, view.roundIndex, key]);

  const send = (act: 'hit' | 'stand') => {
    const r = ref.current;
    if (!canPlay || t0 === null || r.myStatus !== 'playing' || r.waiting || over) return;
    setFb({ key, hand: r.hand, status: act === 'stand' ? 'stand' : 'playing', waiting: act === 'hit' });
    sfx('mg-tap');
    socket.emit('minigame.submit', { token: view.token, roundIndex: view.roundIndex, input: { act, n: r.hand.length } });
  };
  useEffect(() => {
    if (!canPlay) return undefined;
    const onDown = (e: KeyboardEvent) => {
      if (typingTarget(e)) return;
      const hit = e.key === ' ' || e.code === 'Space';
      const stand = e.key === 'Enter';
      if (!hit && !stand) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.repeat) return;
      send(hit ? 'hit' : 'stand');
    };
    window.addEventListener('keydown', onDown, true);
    return () => window.removeEventListener('keydown', onDown, true);
  });

  const others = view.participants.filter((p) => p.accountId !== myAccountId);
  const left = t0 !== null ? Math.max(0, 1 - (now - t0) / playMs) : 1;
  const below = `${(canPlay ? 56 : 0) + (others.length > 0 ? 6 + 22 * Math.min(2, Math.ceil(others.length / 3)) : 0)}px`; // 다른 사람 상태 줄은 두 줄까지(넘치면 그 칸 안에서)
  const feltRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = feltRef.current;
    if (!el) return undefined;
    const save = () => feltMemo.set(sizeKey(view.token), { h: Math.round(el.getBoundingClientRect().height), below });
    save();
    const ro = new ResizeObserver(save);
    ro.observe(el);
    return () => ro.disconnect();
  }, [view.token, below]);
  const state = view.spectating ? '' : myStatus === 'playing' ? (over ? '시간 끝, 지금 손으로 멈춰요' : '') : myStatus === 'stand' ? '멈췄어요, 딜러를 기다려요' : myStatus === 'bust' ? '넘었어요, 딜러를 기다려요' : BJ_STATUS_LABEL[myStatus];
  return (
    // ★ PC 카드 높이 식이 빼는 펠트 아래 몫(단추 줄 + 다른 사람 상태 줄 — PC 한 줄에 셋 꼴 · R141 재기: 8 · 10명이면 3줄이라 한 줄로 잡으면 채팅이 5줄로 줄었다)
    <div className="quiz-stage bj-stage" data-bj-stage style={{ ['--bj-below' as string]: below }}>
      <div className="circle-bar" aria-hidden="true">
        <span style={{ width: `${left * 100}%` }} />
      </div>
      <Felt
        feltRef={feltRef}
        n={hand.length}
        dealer={<Side who="dealer" label="딜러" cards={<CardRow cards={dealerUp ? [dealerUp, null] : [null, null]} />} pill={dealerUp ? <SumPill cards={[dealerUp]} label={`${bjTotalText([dealerUp])} + ?`} /> : <SumPill cards={[]} />} />}
        me={<Side who="me" label={view.spectating ? '구경' : '나'} cards={view.spectating ? <div className="bj-cards" /> : <CardRow cards={hand} hand={hand.join(',')} />} pill={<SumPill cards={view.spectating ? [] : hand} />} />}
        state={state}
        stateTone={myStatus === 'bust' ? 'bad' : myStatus === 'blackjack' ? 'good' : ''}
      />
      {canPlay && (
        <div className="bj-actions">
          <button type="button" className="primary bj-hit" data-bj-hit disabled={done || mine?.waiting} onPointerDown={(e) => { e.preventDefault(); send('hit'); }}>
            한 장 더{!mobile && <kbd>Space</kbd>}
          </button>
          <button type="button" className="ghost bj-stand" data-bj-stand disabled={done} onClick={() => send('stand')}>
            멈춤{!mobile && <kbd>Enter</kbd>}
          </button>
        </div>
      )}
      {others.length > 0 && (
        <p className="bj-others" data-bj-others>
          {others.map((p) => {
            const st = status[p.accountId] ?? 'playing';
            const who = nameOf(p.accountId);
            return (
              <span key={p.accountId} className={`bj-other st-${st}`}>
                <i className="bj-dot" style={{ background: `var(--p${who?.colorIndex ?? 0})` }} aria-hidden="true" />
                <span className="bj-other-name">{who?.nickname ?? '?'}</span> <b>{BJ_STATUS_LABEL[st]}</b>
              </span>
            );
          })}
        </p>
      )}
    </div>
  );
}

/** 규칙 안내 그림 — 카드 두 장(그림 칸 폭에 맞춰 줄어든다 — R141: 낮은 판의 좁은 그림 칸 76px 밖으로 넘쳐 글과 닿았다) */
export function BlackjackArt() {
  return (
    <div className="bj-art" aria-hidden="true">
      <PlayingCard card="AS" />
      <PlayingCard card="KH" />
    </div>
  );
}

const pointsOf = (o: BjOutcome) => (o === 'blackjack' || o === 'win' ? 2 : o === 'push' ? 1 : 0);
const outcomeLine = (o: BjOutcome) => `${BJ_OUTCOME_LABEL[o]} ${pointsOf(o) > 0 ? `+${pointsOf(o)}` : '0점'}`;

// ── 결과 — 판과 같은 펠트 · 딜러 카드가 한 장씩 뒤집히고 · 아래 다른 사람 줄이 이긴 순(블랙잭 → 이김 → 비김 → 짐)
export function BlackjackResult({ view, myAccountId, nameOf }: { view: MinigameView; myAccountId: string; nameOf: (id: string) => Person | undefined }) {
  const rv = view.round?.reveal ?? {};
  const dealer = (rv.dealer as string[] | undefined) ?? [];
  const hands = (rv.hands ?? {}) as Record<string, string[]>;
  const outcomes = (rv.outcomes ?? {}) as Record<string, BjOutcome>;
  const [t0] = useState(() => performance.now());
  const now = useFrameNow(true);
  // 첫 장(보이던 것)은 바로 · 두 번째(숨긴 것)부터 장당 0.6초
  const shown = Math.min(dealer.length, 1 + Math.floor((now - t0) / BJ_FLIP_MS));
  const allShown = shown >= dealer.length;
  const myHand = hands[myAccountId];
  const myOut = outcomes[myAccountId];
  const rows = Object.keys(hands)
    .filter((a) => a !== myAccountId)
    .sort((a, b) => BJ_OUTCOME_ORDER.indexOf(outcomes[a] ?? 'lose') - BJ_OUTCOME_ORDER.indexOf(outcomes[b] ?? 'lose'));
  const dT = bjTotals(dealer);
  // 그릴 때마다 지금 화면 크기로 찾는다(화면 크기를 바꾸면 그 크기의 판 값 — 결과는 매 프레임 다시 그린다)
  const kept = feltMemo.get(sizeKey(view.token)) ?? null;
  // ★★★ R142 D7 — 결과 줄 카드 칸 폭 = 가장 많은 장 수(다섯 장 넘으면 겹쳐 보임)
  const maxCards = Math.max(1, ...rows.map((a) => (hands[a] ?? []).length));
  return (
    // ★ PC 카드 높이 식이 빼는 펠트 아래 몫(다른 사람 줄 — 3줄까지 · 넘으면 그 칸 안에서 스크롤)
    <div className="quiz-stage bj-stage bj-result" data-bj-result style={{ ['--bj-below' as string]: kept?.below ?? `${rows.length > 0 ? Math.min(3, rows.length) * 34 + 8 : 0}px` }}>
      {/* 판의 시간 막대 자리(펠트가 판과 같은 자리에 오게) */}
      <div className="circle-bar bj-bar-ghost" aria-hidden="true" />
      <Felt
        height={kept?.h}
        n={Math.max(dealer.length, myHand?.length ?? 0)}
        dealer={<Side who="dealer" label="딜러" cards={<CardRow cards={dealer} backFrom={shown} flipFrom={1} />} pill={<SumPill cards={dealer} hidden={!allShown} label={dT.hard > 21 ? String(dT.hard) : String(dT.best)} />} />}
        me={<Side who="me" label={myHand ? '나' : '구경'} cards={myHand ? <CardRow cards={myHand} hand={myHand.join(',')} /> : <div className="bj-cards" />} pill={<SumPill cards={myHand ?? []} label={myHand && bjTotals(myHand).hard <= 21 ? String(bjTotals(myHand).best) : undefined} />} />}
        state={allShown && myHand && myOut ? outcomeLine(myOut) : ''}
        stateTone={myOut === 'blackjack' || myOut === 'win' ? 'good' : myOut === 'lose' || myOut === 'bust' ? 'bad' : ''}
      />
      {rows.length > 0 && (
        // ★★★ R142 D7 (찬종 12-06 "공간을 미리 잡아 놓고 비교") — 줄마다 같은 칸: [점 · 닉네임(남는 폭)] [카드(가장 많은 줄 장 수만큼 미리 · 왼쪽부터)] [합계] [결과] [포인트] — 줄끼리 세로선이 맞는다
        <ol className={`bj-rows${allShown ? '' : ' wait'}${maxCards >= 5 ? ' tight' : ''}`} data-bj-rows data-cols="bj" style={{ ['--bj-cards-w' as string]: `${22 + Math.max(0, maxCards - 1) * (maxCards >= 5 ? 14 : 24)}px` }}>
          {rows.map((a) => {
            const who = nameOf(a);
            const o = outcomes[a] ?? 'lose';
            const pts = pointsOf(o);
            const cards = hands[a] ?? [];
            const tot = bjTotals(cards);
            return (
              <li key={a} className={`bj-row o-${o}`} data-bj-outcome={o}>
                <i className="bj-dot" style={{ background: `var(--p${who?.colorIndex ?? 0})` }} aria-hidden="true" />
                <span className="bj-row-name nick" style={{ color: `var(--p${who?.colorIndex ?? 0})` }}>
                  {who?.nickname ?? '나간 사람'}
                </span>
                <span className="bj-row-cards" data-col="cards">
                  {cards.map((c, i) => (
                    <PlayingCard key={`${i}-${c}`} card={c} mini />
                  ))}
                </span>
                <span className="bj-row-total mono" data-col="total" data-col-edge="right">{tot.hard > 21 ? tot.hard : tot.best}</span>
                <b className="bj-row-out" data-col="out">{BJ_OUTCOME_LABEL[o]}</b>
                <span className={`mg-reward mono${pts > 0 ? ' on' : ''}`} data-col="pt" data-col-edge="right">{pts > 0 ? `+${pts}` : '0'}</span>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
