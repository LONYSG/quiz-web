// =============================================================================
// ★★★ R139 2-D — 캐치마인드 그림왕 투표(판 끝 · 결과 직전 · 최종본 catch-final F7)
//   이번 판 그림(그린 순서 · 서버가 줄인 작은 그림 drawThumb) 격자 · 그림 왼쪽 위 모서리 프로필 딱지(닉네임 · 제시어 글줄 없음) ·
//   고른 그림 = 보라 테두리 + 모서리 체크(CornerCheck — 라이어 투표와 같은 부품) · 내 그림은 흐림("내 그림") · [건너뛰기] ·
//   진행 동그라미(VoteDots — 같은 부품) · 남은 시간. 한 화면에 누를 만한 크기(한 칸 ≥ 75)로 다 들어가면 쪽을 나누지 않는다 —
//   안 들어갈 때만 쪽(아래 점: 길쭉한 점 = 지금 쪽 · 고른 그림이 있는 쪽 점에 체크 · PC 좌우 화살표 · 휴대폰 밀기).
//   표는 끝나기 전까지 바꿀 수 있다(다른 그림을 누르면 바뀜) · 모두 고르거나 건너뛰면 바로 결과.
// =============================================================================

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import { Check, ChevronLeft, ChevronRight, SkipForward } from 'lucide-react';
import { DRAW, DRAW_ERASE_HEX, drawThumbDecode, floodFill, hexToRgb, type DrawThumbOp } from '@quiz/shared';
import type { DrawKingView, DrawView, PlayerView } from './useRoom.js';
import Avatar from './Avatar.js';
import Icon from './Icon.js';
import { CornerCheck, VoteDots } from './VoteParts.js';
import { sfx } from './sound.js';
import { useUiMode } from './uiMode.js';

const GRID = DRAW.KING_GRID;

/** 작은 그림 op 목록을 정사각 캔버스(px)에 — 선은 2차 곡선 · 채우기는 격자(GRID)에서 영역 채우기 */
export function paintThumb(c: HTMLCanvasElement, ops: readonly DrawThumbOp[], px: number) {
  const g = document.createElement('canvas');
  g.width = GRID;
  g.height = GRID;
  const x = g.getContext('2d', { willReadFrequently: true })!;
  x.fillStyle = '#ffffff';
  x.fillRect(0, 0, GRID, GRID);
  for (const op of ops) {
    if (op.kind === 'fill') {
      const img = x.getImageData(0, 0, GRID, GRID);
      floodFill(img.data, GRID, GRID, op.x, op.y, hexToRgb(op.color === 'erase' ? DRAW_ERASE_HEX : op.color));
      x.putImageData(img, 0, 0);
      continue;
    }
    const p = drawThumbDecode(op.p);
    if (p.length < 2) continue;
    x.strokeStyle = op.color === 'erase' ? DRAW_ERASE_HEX : op.color;
    // 작은 칸(결과 줄 32px 등)에서도 선이 사라지지 않게 — 나오는 크기에서 1.2px 아래로는 가늘어지지 않는다
    x.lineWidth = Math.max(op.width, (GRID / Math.max(1, px)) * 1.2);
    x.lineCap = 'round';
    x.lineJoin = 'round';
    x.beginPath();
    x.moveTo(p[0]!, p[1]!);
    const n = p.length / 2;
    if (n === 1) x.lineTo(p[0]! + 0.01, p[1]!);
    for (let i = 1; i < n; i += 1) x.lineTo(p[i * 2]!, p[i * 2 + 1]!);
    x.stroke();
  }
  c.width = px;
  c.height = px;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(g, 0, 0, px, px);
}

export function Thumb({ ops, size }: { ops: readonly DrawThumbOp[]; size: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current && size > 0) paintThumb(ref.current, ops, Math.round(size * (window.devicePixelRatio || 1)));
  }, [ops, size]);
  return <canvas ref={ref} className="king-thumb" style={{ width: size, height: size }} />;
}

interface Props {
  socket: Socket;
  view: DrawView;
  king: DrawKingView;
  players: PlayerView[];
  myAccountId: string;
  serverNow: () => number;
}

/** ★★★ R142 D12 — 휴대폰 그림왕 투표에서 채팅 칸(입력 + 기록 서너 줄)에 남겨 두는 높이 */
const KING_CHAT_MIN = 170;

export default function DrawKing({ socket, king, players, myAccountId, serverNow }: Props) {
  const [, tick] = useState(0);
  useEffect(() => {
    const iv = setInterval(() => tick((n) => n + 1), 250);
    return () => clearInterval(iv);
  }, []);
  const mobile = useUiMode() === 'mobile';
  const left = Math.max(0, Math.ceil((king.endsAt - serverNow()) / 1000));
  const pl = (id: string) => players.find((p) => p.accountId === id);
  // 내 표(서버 확인 draw.kingVoted · 스냅샷 myVote) · 낸 사람 수(draw.kingVotes)
  const [mine, setMine] = useState<number | null | undefined>(king.myVote);
  const [voted, setVoted] = useState(king.voted);
  useEffect(() => {
    const onVoted = (p: { no: number | null }) => setMine(p.no);
    const onVotes = (p: { voted: number }) => setVoted(p.voted);
    socket.on('draw.kingVoted', onVoted);
    socket.on('draw.kingVotes', onVotes);
    return () => {
      socket.off('draw.kingVoted', onVoted);
      socket.off('draw.kingVotes', onVotes);
    };
  }, [socket]);
  useEffect(() => sfx('mg-round'), []); // 투표 시작
  const vote = (no: number | null) => {
    if (!king.canVote) return;
    setMine(no);
    socket.emit('draw.kingVote', { no });
  };

  // ── 쪽 나누기: 칸 ≥ 75(휴대폰) · PC 는 20장까지 한 쪽(최종본) — 들어가는 만큼(열 · 줄)을 재서 정한다
  const area = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ cols: 4, rows: 3, tile: 80 });
  const n = king.drawings.length;
  useLayoutEffect(() => {
    const el = area.current;
    if (!el) return undefined;
    // ★★★ R142 D12 (찬종 12-06) — 휴대폰은 그림을 위로 몰고 아래 남는 자리를 채팅 칸으로: 그림 칸 높이 = 가운데 칸 − 채팅 몫(KING_CHAT_MIN) − 카드의 그림 칸 밖 높이 · 모자라면 쪽
    const center = el.closest('.center') as HTMLElement | null;
    const card = el.closest('.draw-king') as HTMLElement | null;
    const measure = () => {
      const r0 = el.getBoundingClientRect();
      const nonArea = card ? card.getBoundingClientRect().height - r0.height : 0;
      const r = mobile && center ? { width: r0.width, height: Math.max(75, center.getBoundingClientRect().height - KING_CHAT_MIN - nonArea - 8) } : r0;
      const gap = mobile ? 5 : 10;
      const minTile = mobile ? 75 : 64;
      const maxTile = mobile ? 96 : 120;
      let best = { cols: 1, rows: 1, tile: minTile, per: 1 };
      for (let cols = mobile ? 3 : 4; cols <= (mobile ? 4 : 6); cols += 1) {
        const tw = Math.floor((r.width - gap * (cols - 1)) / cols);
        const tile = Math.min(maxTile, tw);
        if (tile < minTile) continue;
        const rows = Math.max(1, Math.floor((r.height + gap) / (tile + gap)));
        const per = cols * rows;
        const score = Math.min(per, n) * 1000 + tile; // 다 들어가는 것 먼저 · 그다음 큰 칸
        const bestScore = Math.min(best.per, n) * 1000 + best.tile;
        if (score > bestScore) best = { cols, rows, tile, per };
      }
      // 다 들어가면 줄 수는 필요한 만큼만
      const rows = best.per >= n ? Math.ceil(n / best.cols) : best.rows;
      setFit((o) => (o.cols === best.cols && o.rows === rows && o.tile === best.tile ? o : { cols: best.cols, rows, tile: best.tile }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    if (mobile && center) ro.observe(center);
    return () => ro.disconnect();
  }, [mobile, n]);
  const per = fit.cols * fit.rows;
  const pages = Math.max(1, Math.ceil(n / per));
  const [page, setPage] = useState(0);
  const pg = Math.min(page, pages - 1);
  const shown = king.drawings.slice(pg * per, pg * per + per);
  const pageOf = (no: number) => Math.floor(king.drawings.findIndex((d) => d.no === no) / per);
  // 휴대폰 밀기
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const onDown = (e: React.PointerEvent) => {
    if (pages > 1) swipe.current = { x: e.clientX, y: e.clientY };
  };
  const onUp = (e: React.PointerEvent) => {
    const s = swipe.current;
    swipe.current = null;
    if (!s) return;
    const dx = e.clientX - s.x;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(e.clientY - s.y)) setPage(Math.max(0, Math.min(pages - 1, pg + (dx < 0 ? 1 : -1))));
  };

  return (
    <section className={`card draw-card draw-king${mobile ? ' draw-compact' : ''}`} data-draw-phase="king" data-king-pages={pages} data-king-per={per} data-king-size={fit.tile} aria-live="polite">
      <header className="draw-head king-head">
        <span className="draw-head-l">
          {!mobile && <span className="mg-badge draw-badge">그림왕 투표</span>}
        </span>
        <span className="draw-head-c">
          <strong className="king-title">최고의 그림은?</strong>
        </span>
        <span className="draw-head-r">
          <span className={`mono draw-left${left <= 5 && left > 0 ? ' urgent' : ''}`} data-draw-left={left}>
            {left}
            <small>초</small>
          </span>
        </span>
      </header>
      {/* ★★★ R142 E4 — 남은 시간은 머리 줄 숫자 하나(줄어드는 막대 뺌 · 캐치 판과 같게) */}
      <div className="king-area" ref={area} onPointerDown={onDown} onPointerUp={onUp}>
        <div className="king-grid" style={{ gridTemplateColumns: `repeat(${fit.cols}, ${fit.tile}px)` }} data-king-grid={shown.length}>
          {shown.map((d) => {
            const own = d.drawer === myAccountId;
            const on = mine === d.no;
            const p = pl(d.drawer);
            return (
              <button
                key={d.no}
                type="button"
                className={['king-tile', own ? 'own' : '', on ? 'on' : ''].filter(Boolean).join(' ')}
                style={{ width: fit.tile, height: fit.tile }}
                data-king-tile={d.no}
                data-king-own={own ? '1' : undefined}
                disabled={own || !king.canVote}
                aria-pressed={on}
                aria-label={own ? `${d.no}번째 그림 — 내 그림` : `${d.no}번째 그림 — ${p?.nickname ?? '나간 사람'}`}
                onClick={() => vote(d.no)}
              >
                <Thumb ops={d.ops} size={fit.tile - 4} />
                <span className="king-av" style={{ ['--king-av' as string]: `${Math.round(Math.min(30, Math.max(20, fit.tile * 0.24)))}px`, ['--king-av-in' as string]: `${Math.round(Math.max(4, fit.tile * 0.06))}px` }}>
                  <Avatar xs nickname={p?.nickname ?? '?'} colorIndex={p?.colorIndex ?? 0} accountId={d.drawer} avatarV={p?.avatarV ?? null} />
                </span>
                {own && <span className="king-own">내 그림</span>}
                <CornerCheck on={on} />
              </button>
            );
          })}
        </div>
      </div>
      {pages > 1 && (
        <div className="king-pager" data-king-pager={pg}>
          {!mobile && (
            <button type="button" className="ghost tiny king-arrow" aria-label="앞 쪽" disabled={pg === 0} onClick={() => setPage(pg - 1)}>
              <Icon icon={ChevronLeft} />
            </button>
          )}
          {Array.from({ length: pages }, (_, i) => (
            <button key={i} type="button" className={['king-dot', i === pg ? 'on' : '', mine != null && pageOf(mine) === i ? 'picked' : ''].filter(Boolean).join(' ')} aria-label={`${i + 1}쪽`} aria-current={i === pg} onClick={() => setPage(i)}>
              {mine != null && pageOf(mine) === i && i !== pg ? <Icon icon={Check} /> : null}
            </button>
          ))}
          {!mobile && (
            <button type="button" className="ghost tiny king-arrow" aria-label="다음 쪽" disabled={pg >= pages - 1} onClick={() => setPage(pg + 1)}>
              <Icon icon={ChevronRight} />
            </button>
          )}
        </div>
      )}
      <div className="king-foot">
        <button type="button" className={mine === null ? 'ghost king-skip on' : 'ghost king-skip'} data-king-skip disabled={!king.canVote} aria-pressed={mine === null} onClick={() => vote(null)}>
          <Icon icon={SkipForward} /> 건너뛰기
          <CornerCheck on={mine === null} />
        </button>
        {/* 투표 공통 꼴(B-4) — 단추 줄 아래 진행 동그라미 */}
        <VoteDots total={king.voters.length} filled={voted} label={`${king.voters.length}명 중 ${voted}명 골랐어요`} />
      </div>
    </section>
  );
}
