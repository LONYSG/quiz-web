// =============================================================================
// ★★★ R138 M — 블랙잭 화면(샘플 12-03 B-1 · B-결과 · 찬종 "실제 트럼프 카드로 · 룰 간단 설명도 위에 · A 는 합계 두 가지")
//   판: 맨 위 규칙 한 줄 고정 · 초록 테이블 안 딜러(위 — 한 장 보임 + 뒤집힌 한 장) · 나(아래 — 큰 카드 겹쳐 놓기) · 합계 알약("10 / 20") ·
//       [한 장 더] [멈춤] 큰 단추 · 테이블 밖 아래 한 줄 = 다른 사람 이름(참여자 색 점) + 상태(뽑는 중 · 멈춤 · 버스트 · 블랙잭!).
//   결과: 딜러 카드가 한 장씩 뒤집히고(장당 0.6초) 사람 줄이 이긴 순(블랙잭 → 이김 → 비김 → 짐)으로 "합계 · +점수".
//   카드 = 그림 파일 없이 CSS 로(모서리 숫자 + 무늬 · 가운데 큰 무늬 · ♥♦ 빨강) · 새 카드는 한 장씩 미끄러져 들어온다(--pop-dur).
// =============================================================================

import { useEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import {
  BJ_FLIP_MS,
  BJ_OUTCOME_LABEL,
  BJ_OUTCOME_ORDER,
  BJ_RULE_LINE,
  BJ_STATUS_LABEL,
  bjRank,
  bjRed,
  bjSuitSymbol,
  bjTotalText,
  bjTotals,
  type BjOutcome,
  type BjStatus,
} from '@quiz/shared';
import { sfx } from '../sound.js';
import type { MinigameView } from '../useRoom.js';
import { useFrameNow, usePlayT0 } from './playClock.js';
import { typingTarget } from '../reportGuard.js';

type Person = { nickname: string; colorIndex: number; accountId: string };

/** 트럼프 카드 한 장(뒷면이면 무늬 없이) */
export function PlayingCard({ card, back = false, big = false, flip = false }: { card?: string; back?: boolean; big?: boolean; flip?: boolean }) {
  if (back || !card) return <span className={`pc-card back${big ? ' big' : ''}`} aria-label="뒤집힌 카드" />;
  const rank = bjRank(card);
  const sym = bjSuitSymbol(card);
  return (
    <span className={`pc-card${bjRed(card) ? ' red' : ''}${big ? ' big' : ''}${flip ? ' flip' : ''}`} role="img" aria-label={`${rank} ${sym}`} data-card={card}>
      <span className="pc-tl">
        {rank}
        <i>{sym}</i>
      </span>
      <span className="pc-md" aria-hidden="true">
        {sym}
      </span>
      <span className="pc-br" aria-hidden="true">
        {rank}
        <i>{sym}</i>
      </span>
    </span>
  );
}

/** 합계 알약 — A 가 있으면 "10 / 20" + 아래 작은 글 */
function SumPill({ cards, label }: { cards: readonly string[]; label?: string }) {
  const t = bjTotals(cards);
  const two = t.soft !== null && t.soft < 21;
  return (
    <span className="bj-sum-wrap">
      <span className={`bj-sum mono${t.hard > 21 ? ' bust' : t.best === 21 ? ' twentyone' : ''}`} data-bj-sum={bjTotalText(cards)}>
        {label ?? bjTotalText(cards)}
      </span>
      {two && <small className="bj-sum-note">A 를 1로 치면 {t.hard} · 11로 치면 {t.soft}</small>}
    </span>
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
  return (
    <div className="quiz-stage bj-stage" data-bj-stage>
      <div className="circle-bar" aria-hidden="true">
        <span style={{ width: `${left * 100}%` }} />
      </div>
      <p className="bj-rule" data-bj-rule data-wrap-ok>
        {BJ_RULE_LINE}
      </p>
      <div className="bj-felt">
        <div className="bj-side bj-dealer">
          <span className="bj-label">딜러</span>
          <div className="bj-cards">
            <PlayingCard card={dealerUp} />
            <PlayingCard back />
          </div>
          {dealerUp && <SumPill cards={[dealerUp]} label={`${bjTotalText([dealerUp])} + ?`} />}
        </div>
        <div className="bj-side bj-me">
          <span className="bj-label">{view.spectating ? '구경 중' : '나'}</span>
          {!view.spectating && (
            <>
              <div className="bj-cards overlap" data-bj-hand={hand.join(',')}>
                {hand.map((c, i) => (
                  <PlayingCard key={`${i}-${c}`} card={c} big />
                ))}
              </div>
              {hand.length > 0 && <SumPill cards={hand} />}
              <p className={`bj-state${myStatus === 'bust' ? ' bad' : myStatus === 'blackjack' ? ' good' : ''}`} data-bj-state={myStatus}>
                {myStatus === 'playing' ? (over ? '시간 끝 — 지금 손으로 멈춰요' : ' ') : myStatus === 'stand' ? '멈췄어요 — 딜러를 기다려요' : BJ_STATUS_LABEL[myStatus]}
              </p>
            </>
          )}
        </div>
      </div>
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

/** 규칙 안내 그림 — 카드 두 장 */
export function BlackjackArt() {
  return (
    <div className="bj-art" aria-hidden="true">
      <PlayingCard card="AS" big />
      <PlayingCard card="KH" big />
    </div>
  );
}

// ── 결과 — 딜러 카드가 한 장씩 뒤집히고 사람 줄이 이긴 순(블랙잭 → 이김 → 비김 → 짐)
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
  const pointsOf = (o: BjOutcome) => (o === 'blackjack' || o === 'win' ? 2 : o === 'push' ? 1 : 0);
  const rows = Object.keys(hands).sort((a, b) => BJ_OUTCOME_ORDER.indexOf(outcomes[a] ?? 'lose') - BJ_OUTCOME_ORDER.indexOf(outcomes[b] ?? 'lose'));
  return (
    <div className="bj-result" data-bj-result>
      <div className="bj-felt small">
        <div className="bj-side bj-dealer">
          <span className="bj-label">딜러</span>
          <div className="bj-cards">
            {dealer.map((c, i) => (i < shown ? <PlayingCard key={`${i}-${c}`} card={c} flip={i > 0} /> : <PlayingCard key={`b${i}`} back />))}
          </div>
          {allShown && dealer.length > 0 && <SumPill cards={dealer} label={bjTotals(dealer).hard > 21 ? `${bjTotals(dealer).hard} 버스트` : String(bjTotals(dealer).best)} />}
        </div>
      </div>
      {allShown && (
        <ol className="bj-rows" data-bj-rows>
          {rows.map((a) => {
            const who = nameOf(a);
            const o = outcomes[a] ?? 'lose';
            const pts = pointsOf(o);
            const cards = hands[a] ?? [];
            const tot = bjTotals(cards);
            return (
              <li key={a} className={`bj-row o-${o}${a === myAccountId ? ' me' : ''}`} data-bj-outcome={o}>
                <i className="bj-dot" style={{ background: `var(--p${who?.colorIndex ?? 0})` }} aria-hidden="true" />
                <span className="bj-row-name nick" style={{ color: `var(--p${who?.colorIndex ?? 0})` }}>
                  {who?.nickname ?? '나간 사람'}
                </span>
                <span className="bj-row-cards">
                  {cards.map((c, i) => (
                    <PlayingCard key={`${i}-${c}`} card={c} />
                  ))}
                </span>
                <span className="bj-row-total mono">{tot.hard > 21 ? tot.hard : tot.best}</span>
                <b className="bj-row-out">{BJ_OUTCOME_LABEL[o]}</b>
                <span className={`mg-reward mono${pts > 0 ? ' on' : ''}`}>{view.practice ? '연습' : pts > 0 ? `+${pts}` : '0'}</span>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
