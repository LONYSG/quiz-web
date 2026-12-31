// =============================================================================
// ★★★ R139 2-D — 캐치마인드 그림왕 투표(판 끝 · 결과 직전 · 최종본 catch-final F7)
//   ★★★ R169 (찬종 12-22 "그림이 너무 작게 나와 … 옆으로 넘기기 단추를 만들어도 되니까 좀더 확대해서") — 격자(한 장 72~116px = 그림판의 13~30%) → 한 장씩 크게:
//     큰 그림(칸이 허락하는 만큼) + 그 그림의 [이 그림 뽑기] + ◀ ▶(휴대폰은 쓸어 넘기기 · 키보드 ← →) + 작은 그림 줄(누르면 그 그림으로 · 보고 있는 것을 한 번 더 누르면 뽑기)
//     넓은 칸이면 크기를 거의 안 잃는 만큼 두세 장 나란히 · 두세 장뿐이고 그래도 넉넉히 크면 넘기지 않고 다 보임(tileFit)
//   그림 왼쪽 위 프로필 딱지(닉네임 · 제시어 글줄 없음) · 고른 그림 = 보라 테두리 + 모서리 체크(CornerCheck) · 내 그림은 못 고름 · [건너뛰기] · 진행 동그라미(VoteDots) · 남은 시간
//   표는 끝나기 전까지 바꿀 수 있다(다른 그림을 누르면 바뀜) · 모두 고르거나 건너뛰면 바로 결과.
// =============================================================================

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import { Check, ChevronLeft, ChevronRight, SkipForward } from 'lucide-react';
import { BOT_ID, DRAW, DRAW_ERASE_HEX, drawThumbDecode, floodFill, hexToRgb, type DrawThumbOp } from '@quiz/shared';
import type { DrawKingView, DrawView, PlayerView } from './useRoom.js';
import Avatar from './Avatar.js';
import Icon from './Icon.js';
import { CornerCheck, VoteDots } from './VoteParts.js';
import { sfx } from './sound.js';
import { useUiMode } from './uiMode.js';
import { PlayClock } from './PlayClock.js';

const GRID = DRAW.KING_GRID;
/** 그리는 바탕 한 변의 바닥 · 상한 — 크게 볼 때도 선이 또렷하게 나오는 크기로 바로 그린다(상한 = 칠하기가 느려지지 않게) */
const PAINT_MIN = 200;
const PAINT_MAX = 1000;

/** 작은 그림 op 목록을 정사각 캔버스(px)에 — 선은 2차 곡선 · 채우기는 격자(GRID)에서 영역 채우기 */
export function paintThumb(c: HTMLCanvasElement, ops: readonly DrawThumbOp[], px: number) {
  const side = Math.round(Math.max(PAINT_MIN, Math.min(PAINT_MAX, px)));
  const k = side / GRID;
  const g = document.createElement('canvas');
  g.width = side;
  g.height = side;
  const x = g.getContext('2d', { willReadFrequently: true })!;
  x.fillStyle = '#ffffff';
  x.fillRect(0, 0, side, side);
  for (const op of ops) {
    if (op.kind === 'fill') {
      const img = x.getImageData(0, 0, side, side);
      floodFill(img.data, side, side, Math.min(side - 1, Math.round((op.x + 0.5) * k)), Math.min(side - 1, Math.round((op.y + 0.5) * k)), hexToRgb(op.color === 'erase' ? DRAW_ERASE_HEX : op.color));
      x.putImageData(img, 0, 0);
      continue;
    }
    const p = drawThumbDecode(op.p).map((v) => v * k);
    if (p.length < 2) continue;
    x.strokeStyle = op.color === 'erase' ? DRAW_ERASE_HEX : op.color;
    // 작은 칸(결과 줄 32px 등)에서도 선이 사라지지 않게 — 나오는 크기에서 1.2px 아래로는 가늘어지지 않는다
    x.lineWidth = Math.max(op.width * k, (side / Math.max(1, px)) * 1.2);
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

/** 이보다 좁은 칸(휴대폰 세로)은 늘 한 장씩 */
const WIDE_FROM = 480;
/** 누르는 줄 높이(아래 줄에 [건너뛰기]가 있을 때) */
const ROW = 44;
/** 나란히 놓는 사이 · 작은 그림 사이 */
const GAP = 10;
const MINI_GAP = 4;
/** 휴대폰 · 태블릿 세로에서 채팅 기록에 남겨 두려는 높이(그림이 남기지 않을 때의 80% 아래로 작아지면 남기지 않는다 — 그림이 먼저) */
const CHAT_LOG = 110;
/** 채팅 기록이 이보다 낮게 남으면 아예 숨긴다(반 줄짜리 기록 칸을 두지 않게) */
const CHAT_LOG_MIN = 64;
/** 큰 그림이 이보다 작아지면 작은 그림 줄을 접는다(키보드가 떠 있을 때) */
const STRIP_FROM = 170;

/**
 * 한 쪽에 몇 장을 · 한 장을 얼마나 크게(칸 w × h · 그림 n 장).
 *   한 장일 때 크기(t1)의 90% 를 지키면 나란히 더 놓는다(넓고 낮은 칸 — 태블릿 가로) ·
 *   두세 장이 전부면 55% · 200px 이상일 때 다 보여 준다(넘기지 않고 견주는 편이 낫다)
 */
export function tileFit(w: number, h: number, n: number, arrows: number): { per: number; tile: number } {
  const one = Math.floor(Math.max(60, Math.min(w, h)));
  for (let c = w < WIDE_FROM ? 1 : Math.min(3, n); c > 1; c -= 1) {
    const all = c === n;
    const t = Math.floor(Math.min(h, (w - GAP * (c - 1) - (all ? 0 : arrows)) / c));
    if (t >= one * 0.9 || (all && t >= Math.max(200, one * 0.55))) return { per: c, tile: t };
  }
  return { per: 1, tile: one };
}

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

  // ── 크기: 카드가 쓸 수 있는 높이 − 그림 칸 밖의 것(머리 · 단추 줄 · 작은 그림 줄 · 아래 줄)을 재서 정한다
  const card = useRef<HTMLElement>(null);
  const n = king.drawings.length;
  const [fit, setFit] = useState({ per: 1, tile: 200, strip: true, log: true, w: 300 });
  useLayoutEffect(() => {
    const el = card.current;
    if (!el) return undefined;
    const center = el.closest('.center') as HTMLElement | null;
    const chat = center?.querySelector<HTMLElement>('.chat-card') ?? null;
    const px = (v: string) => parseFloat(v) || 0;
    const measure = () => {
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      const kids = ([...el.children] as HTMLElement[]).filter((k) => !k.classList.contains('king-area'));
      const areaEl = el.querySelector<HTMLElement>('.king-area');
      const strip = kids.find((k) => k.classList.contains('king-strip'));
      const gap = px(cs.rowGap);
      const pad = px(cs.paddingTop) + px(cs.paddingBottom) + px(cs.borderTopWidth) + px(cs.borderBottomWidth);
      const w = r.width - px(cs.paddingLeft) - px(cs.paddingRight) - px(cs.borderLeftWidth) - px(cs.borderRightWidth);
      // 그림 칸 밖(작은 그림 줄 · 아래 줄은 따로 — 지금 접혀 있든 한 장씩이든 같은 셈이 나오게: 지금 꼴로 재면 크기가 제 꼬리를 문다)
      const footEl = kids.find((k) => k.classList.contains('king-foot'));
      const dotsH = footEl?.querySelector('.vote-dots')?.getBoundingClientRect().height ?? 20;
      const footMany = Math.max(footEl?.querySelector('.king-skip')?.getBoundingClientRect().height ?? ROW, dotsH) + gap;
      const footOne = (mobile ? dotsH : footMany - gap) + gap;
      const rest = pad + kids.filter((k) => k !== strip && k !== footEl).reduce((s, k) => { const m = getComputedStyle(k); return s + k.getBoundingClientRect().height + px(m.marginTop) + px(m.marginBottom) + gap; }, 0);
      const areaM = areaEl ? px(getComputedStyle(areaEl).marginTop) + px(getComputedStyle(areaEl).marginBottom) : 0;
      const stripH = miniSize(w, n, mobile) + 4 + gap;
      // 쓸 수 있는 높이: 채팅이 카드 옆이면(PC · 태블릿 가로) 카드 높이 · 아래면 가운데 칸에서 채팅 입력 줄(+ 기록)을 뺀 것
      const c = chat?.getBoundingClientRect();
      const beside = !mobile || !center || !c || c.left >= r.right - 1;
      let room = mobile && center ? center.getBoundingClientRect().height : r.height;
      let logRoom = 0;
      if (!beside) {
        const ccs = getComputedStyle(chat!);
        const foot = chat!.querySelector<HTMLElement>('.chat-foot, .chat-input-row')?.getBoundingClientRect().height ?? 48;
        const between = px(getComputedStyle(center!).rowGap);
        room = center!.getBoundingClientRect().height - foot - px(ccs.paddingTop) - px(ccs.paddingBottom) - px(ccs.borderTopWidth) - px(ccs.borderBottomWidth) - between;
        logRoom = CHAT_LOG;
      }
      const arrows = 2 * (44 + 8);
      const h0 = room - rest - areaM;
      const pick = (st: boolean) => {
        const at = (h: number) => {
          const many = tileFit(w, h - footMany, n, arrows);
          return many.per > 1 ? many : tileFit(Math.min(w, h - footOne), h - footOne, 1, arrows);
        };
        const base = at(h0 - (st ? stripH : 0));
        if (logRoom <= 0) return base;
        const keep = at(h0 - logRoom - (st ? stripH : 0));
        return keep.per === base.per && keep.tile >= base.tile * 0.8 ? keep : base;
      };
      let f = pick(true);
      const stripOn = n > f.per && f.tile >= STRIP_FROM;
      if (!stripOn) f = pick(false);
      const log = beside || h0 - (f.per > 1 ? footMany : footOne) - f.tile - (stripOn ? stripH : 0) >= CHAT_LOG_MIN;
      const next = { per: f.per, tile: f.tile, strip: stripOn, log, w: Math.floor(w) };
      setFit((o) => (o.per === next.per && o.tile === next.tile && o.strip === next.strip && o.log === next.log && o.w === next.w ? o : next));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    if (center) ro.observe(center);
    window.addEventListener('qw:theme', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('qw:theme', measure);
    };
  }, [mobile, n]);
  const { per, tile } = fit;
  const pages = Math.max(1, Math.ceil(n / per));
  // 보고 있는 그림(번호가 아니라 차례) — 한 쪽 장 수가 바뀌어도 같은 그림이 남는다
  const [at, setAt] = useState(0);
  const pg = Math.min(Math.floor(at / per), pages - 1);
  const first = pg * per;
  const shown = king.drawings.slice(first, first + per);
  const go = (to: number) => setAt(Math.max(0, Math.min(pages - 1, to)) * per);
  const goRef = useRef<(d: number) => void>(() => undefined);
  goRef.current = (d) => go(pg + d);
  // 키보드 ← → (쓰던 글이 있는 입력칸 · 열린 창에서는 원래 뜻 그대로)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.isComposing) return;
      const t = e.target as HTMLElement | null;
      if ((t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement) && t.value !== '') return;
      if (document.querySelector('.modal-back')) return;
      e.preventDefault();
      goRef.current(e.key === 'ArrowRight' ? 1 : -1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  // 쓸어 넘기기 — 넘긴 손가락이 그림 단추를 누른 것으로 치이지 않게 바로 뒤의 누름은 버린다
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(0);
  const onDown = (e: React.PointerEvent) => {
    if (pages > 1) swipe.current = { x: e.clientX, y: e.clientY };
  };
  const onUp = (e: React.PointerEvent) => {
    const s = swipe.current;
    swipe.current = null;
    if (!s) return;
    const dx = e.clientX - s.x;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(e.clientY - s.y)) {
      swiped.current = Date.now();
      go(pg + (dx < 0 ? 1 : -1));
    }
  };
  // 작은 그림 줄 — 보고 있는 그림이 늘 보이게 줄 안에서만 민다
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = strip.current;
    const b = box?.querySelector<HTMLElement>('[aria-current="true"]');
    if (box && b) box.scrollTo({ left: b.offsetLeft - (box.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' });
  }, [first, fit.strip, tile]);
  const mini = miniSize(fit.w, n, mobile);
  // 휴대폰에서 한 장씩 볼 때는 [건너뛰기]를 뽑기 단추 옆에 둔다(줄 하나를 아껴 그림에 준다) · 아래 줄은 진행 동그라미만
  const skipInRow = mobile && per === 1;
  const skip = (
    <button type="button" className={mine === null ? 'ghost king-skip on' : 'ghost king-skip'} data-king-skip disabled={!king.canVote} aria-pressed={mine === null} onMouseDown={(e) => e.preventDefault()} onClick={() => vote(null)}>
      <Icon icon={SkipForward} /> 건너뛰기
      <CornerCheck on={mine === null} />
    </button>
  );
  const arrow = (d: -1 | 1) => (
    <button type="button" className="ghost king-arrow" data-king-arrow={d} aria-label={d < 0 ? '앞 그림' : '다음 그림'} disabled={d < 0 ? pg === 0 : pg >= pages - 1} onMouseDown={(e) => e.preventDefault()} onClick={() => go(pg + d)}>
      <Icon icon={d < 0 ? ChevronLeft : ChevronRight} />
    </button>
  );

  return (
    <section ref={card} className={`card draw-card draw-king${mobile ? ' draw-compact' : ''}`} data-draw-phase="king" data-king-pages={pages} data-king-per={per} data-king-size={tile} data-king-log={fit.log ? undefined : 'off'} aria-live="polite">
      <header className="draw-head king-head">
        <span className="draw-head-l">
          {!mobile && <span className="mg-badge draw-badge">그림왕 투표</span>}
          {pages > 1 && (
            <span className="king-count mono" data-king-count>
              {per === 1 ? first + 1 : `${first + 1}~${Math.min(n, first + per)}`} / {n}
            </span>
          )}
        </span>
        <span className="draw-head-c">
          <strong className="king-title">최고의 그림은?</strong>
        </span>
        <span className="draw-head-r">
          <PlayClock sec={left} urgent={left <= 5 && left > 0} game="king" data-draw-left={left} />
        </span>
      </header>
      {/* ★★★ R142 E4 — 남은 시간은 머리 줄 숫자 하나(줄어드는 막대 뺌 · 캐치 판과 같게) */}
      <div className="king-area" onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={() => (swipe.current = null)}>
        {shown.map((d) => {
          const ai = d.drawer === BOT_ID; // ★ R179 — 도담 그림은 구경만
          const own = d.drawer === myAccountId || ai;
          const on = mine === d.no;
          const p = pl(d.drawer);
          return (
            <button
              key={d.no}
              type="button"
              className={['king-tile', own ? 'own' : '', on ? 'on' : ''].filter(Boolean).join(' ')}
              style={{ width: tile, height: tile }}
              data-king-tile={d.no}
              data-king-own={own ? '1' : undefined}
              disabled={own || !king.canVote}
              aria-pressed={on}
              aria-label={ai ? `${d.no}번째 그림 — AI 그림(뽑을 수 없음)` : own ? `${d.no}번째 그림 — 내 그림` : `${d.no}번째 그림 — ${p?.nickname ?? '나간 사람'}`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                if (Date.now() - swiped.current > 350) vote(d.no);
              }}
            >
              <Thumb ops={d.ops} size={tile - 4} />
              <span className="king-av" style={{ ['--king-av' as string]: `${Math.round(Math.min(36, Math.max(24, tile * 0.1)))}px`, ['--king-av-in' as string]: '8px' }}>
                <Avatar xs nickname={p?.nickname ?? '?'} colorIndex={p?.colorIndex ?? 0} accountId={d.drawer} avatarV={p?.avatarV ?? null} />
              </span>
              <CornerCheck on={on} />
            </button>
          );
        })}
      </div>
      <div className="king-picks" data-king-picks>
        {pages > 1 && arrow(-1)}
        {skipInRow && skip}
        {shown.map((d) => {
          const ai = d.drawer === BOT_ID;
          const own = d.drawer === myAccountId || ai;
          const on = mine === d.no;
          return (
            <button
              key={d.no}
              type="button"
              className={on ? 'king-pick on' : 'primary king-pick'}
              style={per > 1 ? { width: tile } : undefined}
              data-king-pick={d.no}
              disabled={own || !king.canVote}
              aria-pressed={on}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => vote(d.no)}
            >
              {ai ? 'AI 그림은 구경만' : own ? '내 그림' : on ? <><Icon icon={Check} /> 뽑았어요</> : '이 그림 뽑기'}
            </button>
          );
        })}
        {pages > 1 && arrow(1)}
      </div>
      {fit.strip && pages > 1 && (
        <div className="king-strip" ref={strip} data-king-strip style={{ gap: MINI_GAP }}>
          {king.drawings.map((d, i) => {
            const cur = i >= first && i < first + per;
            const own = d.drawer === myAccountId || d.drawer === BOT_ID;
            const on = mine === d.no;
            return (
              <button
                key={d.no}
                type="button"
                className={['king-mini', cur ? 'cur' : '', on ? 'on' : ''].filter(Boolean).join(' ')}
                style={{ width: mini, height: mini }}
                data-king-mini={d.no}
                aria-current={cur}
                aria-label={`${i + 1}번째 그림 보기${d.drawer === BOT_ID ? ' — AI 그림' : own ? ' — 내 그림' : on ? ' — 뽑은 그림' : ''}`}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  // 보고 있는 그림을 한 번 더 = 바로 뽑기(시간이 없을 때)
                  if (cur && per === 1 && !own) vote(d.no);
                  else setAt(i);
                }}
              >
                <Thumb ops={d.ops} size={mini - 6} />
                {on && (
                  <span className="king-mini-check" aria-hidden="true">
                    <Icon icon={Check} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
      <div className="king-foot">
        {!skipInRow && skip}
        {/* 투표 공통 꼴(B-4) — 진행 동그라미 */}
        <VoteDots total={king.voters.length} filled={voted} label={`${king.voters.length}명 중 ${voted}명 골랐어요`} />
      </div>
    </section>
  );
}

/** 작은 그림 한 변 — 다 들어가면 나눠 갖고(상한 휴대폰 48 · PC 56) · 안 들어가면 바닥(휴대폰 40 · PC 32)으로 두고 줄 안에서 민다 */
function miniSize(w: number, n: number, mobile: boolean): number {
  const each = Math.floor((w - MINI_GAP * (n - 1)) / Math.max(1, n));
  return mobile ? Math.max(40, Math.min(48, each)) : Math.max(32, Math.min(56, each));
}
