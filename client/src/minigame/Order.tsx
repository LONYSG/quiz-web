// =============================================================================
// ★★★ R081 — 미니게임 2차 화면 (D-338): 순서대로 (★★★ R141 — 빙고 지움 · 파일 이름 OrderBingo → Order)
//
// ★ 순서대로: 카드 5 — 누른 차례대로 ①~⑤ · 누른 카드를 다시 누르면 그것과 뒤 번호 취소 · 바뀔 때마다 지금 순서를 보낸다(마지막 상태) ·
//   PC 1~5 키. 공개 = 정답 순서 + 연도 · 내 순서(자리 맞음 ✓) · 쌍 점수.
// =============================================================================

import { useEffect, useState } from 'react';
import type { Socket } from 'socket.io-client';
import { Check } from 'lucide-react';
import Icon from '../Icon.js';
import { sfx } from '../sound.js';
import type { MinigameRoundRow, MinigameView } from '../useRoom.js';
import { typingTarget } from '../reportGuard.js';
import { useTimer } from './TopicGames.js';

interface Props {
  socket: Socket;
  view: MinigameView;
  serverNow: () => number;
  mobile: boolean;
}
type Card = { id: string; label: string };
const NUM = ['①', '②', '③', '④', '⑤', '⑥'];

// ─────────────────────────────────────────────────────────────────────────────
// 순서대로
// ─────────────────────────────────────────────────────────────────────────────
export function OrderPick({ socket, view, serverNow, mobile }: Props) {
  const p = view.round?.params ?? {};
  const cards = (p.cards as Card[] | undefined) ?? [];
  const t = useTimer(view, serverNow);
  const [st, setSt] = useState<{ key: string; picked: string[] } | null>(null);
  const picked = st?.key === t.key ? st.picked : [];
  const press = (id: string) => {
    if (!t.canPlay) return;
    const i = picked.indexOf(id);
    const next = i >= 0 ? picked.slice(0, i) : [...picked, id];
    setSt({ key: t.key, picked: next });
    sfx('mg-tap');
    socket.emit('minigame.submit', { token: view.token, roundIndex: view.roundIndex, input: { order: next } });
  };
  useEffect(() => {
    if (!t.canPlay) return undefined;
    const on = (e: KeyboardEvent) => {
      if (typingTarget(e) || e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
      const n = Number(e.key);
      if (!Number.isInteger(n) || n < 1 || n > cards.length) return;
      e.preventDefault();
      e.stopPropagation();
      press(cards[n - 1]!.id);
    };
    window.addEventListener('keydown', on, true);
    return () => window.removeEventListener('keydown', on, true);
  });
  const done = picked.length === cards.length && cards.length > 0;
  return (
    <div className="quiz-stage order-stage">
      <div className="circle-bar" aria-hidden="true">
        <span style={{ width: `${t.left * 100}%` }} />
      </div>
      <p className="topic-title" data-topic={String(p.topic ?? '')}>
        <strong>{String(p.nameKo ?? '')}</strong>
        <span className="dim"> — 오래된 것부터 차례로 ({String(p.basis ?? '연도')}) </span>
        <span className="mono topic-left">{t.leftSec}초</span>
      </p>
      {/* ★ R088 (D-345 · 18 §9 scope) — 정답 범위 한 줄(없으면 안 보임) */}
      {p.scope ? <p className="topic-scope dim" data-topic-scope>{String(p.scope)}</p> : null}
      <div className="order-cards">
        {cards.map((c, i) => {
          const at = picked.indexOf(c.id);
          return (
            <button key={c.id} type="button" className={`order-card${at >= 0 ? ' picked' : ''}`} data-order-card={c.id} data-order-at={at >= 0 ? at + 1 : ''} disabled={!t.canPlay} onClick={() => press(c.id)}>
              {!mobile && <span className="choice-key mono">{i + 1}</span>}
              <span className="order-num mono" aria-hidden={at < 0}>
                {at >= 0 ? NUM[at] : ''}
              </span>
              <span className="order-label">{c.label}</span>
            </button>
          );
        })}
      </div>
      <p className={`quiz-num-help${done ? ' ok' : ' dim'}`} data-order-done={done ? '1' : ''}>
        {view.spectating ? '구경 중이에요' : done ? '다 골랐어요 — 시간 안에 바꿔도 돼요' : `${picked.length} / ${cards.length} — 다 눌러야 점수가 나와요`}
      </p>
    </div>
  );
}

export function OrderReveal({ view, mine }: { view: MinigameView; mine: MinigameRoundRow | undefined }) {
  const p = view.round?.params ?? {};
  const ans = (view.round?.reveal?.answer as (Card & { year: number })[] | undefined) ?? [];
  const my = (mine?.extra?.order as string[] | undefined) ?? [];
  const labelOf = new Map(ans.map((a) => [a.id, a.label]));
  return (
    <div className="topic-reveal order-reveal" data-order-reveal>
      <p className="topic-reveal-title">
        <strong>{String(p.nameKo ?? '')}</strong> <span className="dim">({String(p.basis ?? '연도')} 순)</span>
      </p>
      <ol className="order-answer">
        {ans.map((a, i) => (
          <li key={a.id} className={my[i] === a.id ? 'ok' : my.length ? 'bad' : undefined}>
            <span className="mono order-year">{a.year}</span>
            <span className="order-label">{a.label}</span>
            {my.length === ans.length && (
              <span className="order-mine dim">
                {my[i] === a.id ? <Icon icon={Check} /> : `내 ${i + 1}번: ${labelOf.get(my[i] ?? '') ?? '—'}`}
              </span>
            )}
          </li>
        ))}
      </ol>
      {/* ★ R087 (D-344) 맞은 쌍을 크게 — ★ R140 F(찬종 12-05 "계산 설명만 짧게") 계산식 · 뜻 줄 없이 값만 한 줄 */}
      {mine && !view.spectating && (
        <div className="order-pairs" data-order-pairs={mine.extra?.pairs ?? ''}>
          {my.length === ans.length ? (
            <p className="order-pairs-big">
              순서가 맞은 쌍 <strong className="mono">{Number(mine.extra?.pairs ?? 0)} / 10</strong>
            </p>
          ) : (
            <p className="order-pairs-big">다 못 골랐어요 — 0점</p>
          )}
        </div>
      )}
    </div>
  );
}

export function orderValueText(_view: MinigameView, r: MinigameRoundRow): string {
  return r.submitted && r.value !== null ? `${r.value}쌍` : '못 고름';
}
