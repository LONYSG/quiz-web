// =============================================================================
// ★★★ 캐치마인드 화면 (R083 · D-340) — 판 자리 = 정사각 캔버스
//
// ★ 출제자: 포인터로 그림(마우스 · 터치 · 펜) · 선 = 논리 좌표 0~1000 점 배열 · 그리는 중 DRAW.CHUNK_MS 마다 조각을 보내고 손을 떼면 마지막 조각
// ★ 나머지: op 조각(draw.stroke · draw.fill · draw.undo · draw.clear)을 받아 그린다 · 늦게 들어오면 view.strokes(op 목록)로 전부 · 정답은 채팅에 그대로
// ★★ R087 (D-344): 그림판 크게(PC 채팅 옆 · 정사각 최대) · 선 매끄럽게(50ms · coalesced · 2차 곡선 · rAF) · 힌트 버튼 셋 · 주제 기본 숨김
// ★★★ R089 (D-346 · 찬종 "펜 굵기 · 되돌리기 · 색 팔레트 + 세부 색 · 지우개 굵기 · 페인트통 · 스포이드")
//   · 그리기 모델 = **op 목록 → 공용 1000×1000 격자**(오프스크린 · 흰 바탕) — 모든 화면이 같은 순서로 같은 격자에 그리고 화면에는 확대해 보인다
//     (기기 크기 · 배율이 달라도 결과가 같다 · 페인트통이 이 격자에서 채운다)
//   · 마지막 op 가 선이면 "그리는 중" — 격자에 넣지 않고 화면 위에만 그린다 · 다음 op 가 오면 그 선을 통째로 격자에 넣는다(조각 도착 시점이 달라도 같은 결과)
//   · 되돌리기(draw.undo) · 전체 지우기 = 격자를 op 목록으로 다시 그림
//   · 도구: 펜 · 지우개(흰 선) · 페인트통 · 스포이드(EyeDropper 있으면 화면 어디든 — 없으면 그림 안에서) · 굵기 5 · 팔레트 12 + 세부 색 · 최근 4 · 되돌리기 · 전체 지우기
//   · 단축키(채팅 입력 중이 아닐 때 · 출제자만): P 펜 · E 지우개 · B 페인트통 · I 스포이드 · [ ] 굵기 · Ctrl+Z 되돌리기 · Ctrl+Y · Ctrl+Shift+Z 다시 실행(R090)
// ★ 상태는 글자 + 기호(사무실 흑백 — D-324): 맞힌 사람 ✓ · 출제자 ✎.
// ★★ R095 (D-352 · #116): 도구 · 되돌리기 줄 = 앱 아이콘(Lucide) · 이름은 aria-label/title · 팔레트 = 도구 줄 끝 "지금 색" 점 → 그 밑 팝업(12색 · 세부 색 · 최근 4)
// ★★ R134 A (찬종 "작은 휴대폰 … 대응 해야겠네" · 360×600 그리는 사람 −235px): 휴대폰은
//   ① (낮은 휴대폰 · 높이 ≤ 760 · styles) 머리 줄 한 줄(제시어 · 남은 시간은 늘 보임 · 배지 · 주제는 숨김 — 공개된 주제는 힌트 칸) ② 도구 한 줄 = 자주 쓰는 다섯(펜 · 지우개 · 색 · 굵기 · 되돌리기) + [⋯]
//   (페인트통 · 스포이드 · 다시 실행 · 전체 지우기 · 힌트 셋 · 포기 — docs/26 1 · 2절 "자주 바꾸는 것만 펼치고 나머지는 한 단추") ③ 캔버스 = 남는 높이의 정사각(styles R134 A)
//   좌표 · 굵기는 논리 1000 격자라 캔버스 크기가 서로 달라도 같은 자리 · 같은 비율(ui-check --r134 A-2)
// ★★★ R139 2-D (찬종 12-05 최종본 catch-final F1~F8):
//   머리 줄 = 왼쪽 판 수 · 가운데 제시어(정확히 한가운데 — 오른쪽 새로고침 단추와 같은 폭의 빈 자리를 왼쪽에) 또는 "○○ 그리는 중" · 오른쪽 남은 시간(PC 그리는 사람 [포기])
//   힌트 띠(늘 같은 높이 — 그리는 사람 = 같은 폭 단추 셋 · 맞히는 사람 = 칸 · 없으면 "힌트 없음") → 그림판(정사각) → 도구 줄(그림 아래 가운데 한 줄)
//   세로 간격 = 덩어리 사이 · 위아래 끝을 같은 비율(space-evenly — 그림판 한 변은 남는 높이에서 최소 간격을 뺀 값)
//   정답 알림 = 그림판 전체가 바뀜(누가 · 정답 · +1점 · 다음 차례 작게) · 차례 알림(내 차례 크게 · 남은 작게) · 다른 제시어(무료 · 3P … · 모자라면 회색 → 누르면 빨강 흔들림 + "포인트 부족")
//   휴대폰 그리는 사람 = 두 손가락 확대(100~400% · 그림판만) · 판 끝 = 그림왕 투표(DrawKing)
// =============================================================================

import { isGuestNow } from './guest.js';
import HintTagChips from './HintTagChips.js';
import NextDots, { NEXT_DOTS, dotsLeft } from './NextDots.js';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MutableRefObject, type ReactNode } from 'react';
import { normHex, pushRecent } from './drawRecent.js';
import type { Socket } from 'socket.io-client';
import { Check, ChevronRight, Ellipsis, Eraser, Flag, Lightbulb, Minimize2, PaintBucket, Pencil, Pipette, Redo2, RefreshCw, Trash2, TriangleAlert, Undo2, type LucideIcon } from 'lucide-react';
import { BOT_ID, BOT_NAME, DRAW, DRAW_ERASE_HEX, DRAW_HINT_KINDS, DRAW_HINT_LABEL, DRAW_PALETTE, DRAW_REROLL_STEPS, DRAW_REROLL_USED_TEXT, DRAW_WIDTH_STEPS, GUEST_REROLL_TEXT, drawRerollPrice, floodFill, gridHash, hexToRgb } from '@quiz/shared';
import Avatar from './Avatar.js';
import { BotBadge } from './BotSeat.js';
import Sheet from './Sheet.js';
import { usePopup } from './popup.js';
import { sfx } from './sound.js';
import DrawKing from './DrawKing.js';
import type { DrawStrokeView, DrawView, PlayerView } from './useRoom.js';
import Icon from './Icon.js';
import ConfirmModal from './ConfirmModal.js';
import { fetchPoints } from './api.js';
import { useDismiss } from './useDismiss.js';
import { useFormFactor, useUiMode } from './uiMode.js';
import { useHtmlClass } from './useHtmlClass.js';
import { PlayClock } from './PlayClock.js';
import { useViewportFit } from './viewportFit.js';

interface Props {
  socket: Socket;
  view: DrawView;
  players: PlayerView[];
  myAccountId: string;
  serverNow: () => number;
  /** ★★★ R139 2-D — 휴대폰: 그림판 모서리에 겹쳐 뜨는 새 채팅(맞히는 사람 4줄 · 그리는 사람 3줄 · 4초 뒤 0.4초 옅어짐) */
  bubbles?: { id: string; nickname: string; colorIndex: number; text: string; at: number; local?: boolean; ai?: boolean }[];
  /** 말풍선을 누르면 지난 채팅 창(Lobby 💬 창) */
  onBubbles?: () => void;
  /** ★★★ R181 — 솔로 그림왕: 같은 그림판 · 도구 줄에 이 모드의 것만 끼운다(없으면 같이 하기 그대로) */
  solo?: DrawSoloSlot;
}
export interface DrawSoloSlot {
  /** 남은 초(null = 시계 없음) · 시계 왼쪽(보너스 딱지) */
  clock: number | null;
  tag: ReactNode;
  /** 힌트 띠 자리(그리는 동안) · 도구 줄 자리(판정 · 결과) */
  band: ReactNode;
  foot: ReactNode;
  /** 시간이 다 됐다 — 서버가 받을 때까지 더 못 긋는다 */
  closed: boolean;
  /** 긋던 선을 끊어 보낸다(내기 바로 전에 부른다) */
  flush: MutableRefObject<() => void>;
}

type Tool = 'pen' | 'eraser' | 'fill' | 'pick';
/** ★ R095 (D-352 · #116 "페인트통 이런 식이 아니라 아이콘으로") — 도구 = 앱 아이콘 세트(Lucide · Icon.tsx) · 이름은 aria-label · title */
const TOOL_ICON: Record<Tool, LucideIcon> = { pen: Pencil, eraser: Eraser, fill: PaintBucket, pick: Pipette };
const G = DRAW.SIZE;
const isFill = (s: DrawStrokeView) => s.kind === 'fill';
const colorOfOp = (c: string) => (c === 'erase' ? DRAW_ERASE_HEX : c);
const typing = (el: EventTarget | null) => el instanceof HTMLElement && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
const hex2 = (n: number) => n.toString(16).padStart(2, '0');
type EyeDropperCtor = new () => { open: () => Promise<{ sRGBHex: string }> };
const eyeDropper = (): EyeDropperCtor | null => (typeof window !== 'undefined' && 'EyeDropper' in window ? ((window as unknown as { EyeDropper: EyeDropperCtor }).EyeDropper ?? null) : null);

/** ★ R087 — 선 하나 = 경로 하나 · 점 사이 2차 곡선(중점법) · k = 화면/격자 배율 */
function strokePath(ctx: CanvasRenderingContext2D, s: DrawStrokeView, k: number) {
  const p = s.pts;
  if (p.length < 2) return;
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = colorOfOp(s.color);
  ctx.lineWidth = s.width * k;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(p[0]! * k, p[1]! * k);
  const n = p.length / 2;
  if (n === 1) ctx.lineTo(p[0]! * k + 0.01, p[1]! * k);
  else if (n === 2) ctx.lineTo(p[2]! * k, p[3]! * k);
  else {
    for (let i = 1; i < n - 1; i += 1) {
      const x = p[i * 2]!;
      const y = p[i * 2 + 1]!;
      ctx.quadraticCurveTo(x * k, y * k, ((x + p[i * 2 + 2]!) / 2) * k, ((y + p[i * 2 + 3]!) / 2) * k);
    }
    ctx.lineTo(p[p.length - 2]! * k, p[p.length - 1]! * k);
  }
  ctx.stroke();
}

/** 공용 격자에 op 하나(선 = 경로 · 채우기 = 격자 픽셀에서 영역 채우기) */
function applyOp(g: CanvasRenderingContext2D, op: DrawStrokeView) {
  if (isFill(op)) {
    const img = g.getImageData(0, 0, G, G);
    floodFill(img.data, G, G, op.x ?? 0, op.y ?? 0, hexToRgb(op.color));
    g.putImageData(img, 0, 0);
  } else strokePath(g, op, 1);
}

export default function DrawStage(props: Props) {
  // ★★★ R139 2-D — 판 끝 그림왕 투표는 다른 화면(같은 카드 자리)
  if (props.view.phase === 'king' && props.view.king) return <DrawKing socket={props.socket} view={props.view} king={props.view.king} players={props.players} myAccountId={props.myAccountId} serverNow={props.serverNow} />;
  return <DrawBoard {...props} />;
}

/**
 * ★★★ R140 C — 말풍선 한 줄: 옅어지는 지연은 처음 그릴 때 한 번만 정한다(4초 − 이미 지난 시간).
 *   옛 꼴은 그릴 때마다 animationDelay 를 "4초 − 지난 시간"으로 다시 넣었다 — 이미 돌고 있는 애니메이션은 시작 시각이 그대로라
 *   다시 그릴 때마다 옅어짐이 앞당겨져(지난 시간이 두 번 빠짐) 4초가 아니라 약 2초 만에 옅어졌다.
 */
export function DrawBubble({ b }: { b: { id: string; nickname: string; colorIndex: number; text: string; at: number; local?: boolean; ai?: boolean } }) {
  const [delay] = useState(() => Math.max(0, 4000 - (Date.now() - b.at)));
  // ★★★ R142 E3 — 보낸 사람에게만 보이는 안내(정답이 든 말 거부)는 시스템 글 꼴(이름 없음)
  return (
    <span className={b.local ? 'draw-bubble sys' : 'draw-bubble'} data-draw-bubble-local={b.local ? '1' : undefined} style={{ animationDelay: `${delay}ms` }}>
      {!b.local && <b style={{ color: `var(--p${b.colorIndex})` }}>{b.nickname}</b>}{b.ai && <BotBadge className="bubble-ai" />} {b.text}
    </span>
  );
}

function DrawBoard({ socket, view, players, myAccountId, serverNow, bubbles = [], onBubbles, solo }: Props) {
  const [, tick] = useState(0);
  useEffect(() => {
    const iv = setInterval(() => tick((n) => n + 1), 250);
    return () => clearInterval(iv);
  }, []);
  // ★ R180 — 도담이 그림을 떠올리는 동안은 처음 초에 멈춰 있다(서버도 첫 획부터 센다)
  const left = view.botHold ? DRAW.ROUND_MS / 1000 : Math.max(0, Math.ceil((view.phaseEndsAt - serverNow()) / 1000));
  const nameOf = (id: string | null) => (id ? (players.find((p) => p.accountId === id)?.nickname ?? '나간 사람') : '');
  const colorOf = (id: string) => `var(--p${players.find((p) => p.accountId === id)?.colorIndex ?? 0})`;
  const pl = (id: string | null) => (id ? players.find((p) => p.accountId === id) : undefined);
  const av = (id: string | null, size: 'xs' | 'md' | 'lg' = 'md') => (
    <Avatar nickname={nameOf(id) || '?'} colorIndex={pl(id)?.colorIndex ?? 0} accountId={id ?? undefined} avatarV={pl(id)?.avatarV ?? null} xs={size === 'xs'} large={size === 'lg'} />
  );
  const canDraw = view.amDrawer && view.phase === 'draw' && !solo?.closed;

  // ── op 목록 · 공용 격자(오프스크린 1000×1000 · 흰 바탕) · 격자에 넣은 op 수
  const ops = useRef<DrawStrokeView[]>([]);
  const grid = useRef<HTMLCanvasElement | null>(null);
  const done = useRef(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const gridCtx = () => {
    if (!grid.current) {
      const g = document.createElement('canvas');
      g.width = G;
      g.height = G;
      grid.current = g;
      done.current = -1;
    }
    return grid.current.getContext('2d', { willReadFrequently: true })!;
  };
  /** 격자를 op 목록에 맞춘다 — 마지막 선(그리는 중)은 빼고 · 되돌리기 · 지우기면 처음부터 */
  const sync = useCallback(() => {
    const g = gridCtx();
    const list = ops.current;
    const last = list[list.length - 1];
    const target = last && !isFill(last) && list.length - 1 >= Math.max(0, done.current) ? list.length - 1 : list.length;
    if (done.current < 0 || done.current > target) {
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, G, G);
      done.current = 0;
    }
    for (let i = done.current; i < target; i += 1) applyOp(g, list[i]!);
    done.current = target;
    return target;
  }, []);
  const redraw = useCallback(() => {
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const target = sync();
    ctx.globalCompositeOperation = 'source-over';
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(grid.current!, 0, 0, c.width, c.height);
    const open = ops.current[target];
    if (open && !isFill(open)) strokePath(ctx, open, c.width / G);
  }, [sync]);
  // ★ R087 — 한 프레임에 한 번
  const raf = useRef(0);
  const schedule = useCallback(() => {
    if (raf.current) return;
    raf.current = requestAnimationFrame(() => {
      raf.current = 0;
      redraw();
    });
  }, [redraw]);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  const roundKey = `${view.round}:${view.phase === 'reveal' ? 'r' : 'd'}`;
  // ★ R090 — 되돌리기 · 다시 실행 할 것 수(서버가 draw.hist 로 알림)
  const [hist, setHist] = useState(view.hist ?? { undo: 0, redo: 0 });
  // ★★★ R171 — 차례가 끝난 뒤 온 선 조각(끝나기 전에 긋던 선의 남은 점)이 있으면 정답 알림의 작은 그림을 다시 만든다
  const [lateN, setLateN] = useState(0);
  const phaseRef = useRef(view.phase);
  phaseRef.current = view.phase;
  // ★★★ R171 (찬종 12-23 "마지막 터치한 선들이 누락되어서 그림이 확정") — 누른 채 긋던 선은 여기서 마감해 남은 점을 보낸다(서버가 DRAW.TAIL_MS 동안 받는다).
  //   서버 사본으로 바꾸고 mine 을 비우므로, 그 점은 다른 사람과 똑같이 서버가 돌려준 조각으로 다시 그려진다 → 모든 화면이 같은 그림
  const adopt = (strokes: DrawStrokeView[]) => {
    flush(true);
    mine.current.clear();
    ops.current = strokes.map((s) => ({ ...s, pts: [...s.pts] }));
    done.current = -1;
  };
  const adoptRef = useRef(adopt);
  adoptRef.current = adopt;
  // 끝 신호(draw.state)를 받은 그 순간 이미 서버 사본으로 바꾼 차례 — 아래 효과는 화면을 그린 뒤에 돌아서, 그 사이 온 마지막 조각을 덮어 지운다(사파리 엔진에서 잡힘)
  const sealed = useRef<number | null>(null);
  useEffect(() => {
    if (view.phase !== 'reveal' || sealed.current !== view.round) adopt(view.strokes);
    if (view.phase !== 'reveal') sealed.current = null; // 다음 판의 같은 번호 차례에 남지 않게
    setHist(view.hist ?? { undo: 0, redo: 0 });
    redraw();
    // ★ 라운드 · 단계가 바뀔 때만 서버 사본으로(그리는 중 보낸 조각이 사라지지 않게) — 늦게 들어오면 처음 그릴 때 전부
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundKey]);
  useEffect(() => {
    const onStroke = (p: { round: number; id: string; color: string; width: number; pts: number[] }) => {
      if (p.round !== view.round) return;
      let s = ops.current.find((x) => x.id === p.id);
      if (!s) ops.current.push((s = { id: p.id, kind: 'stroke', color: p.color, width: p.width, pts: [] }));
      if (!mine.current.has(p.id)) s.pts.push(...p.pts);
      schedule();
      if (phaseRef.current === 'reveal' || sealed.current === p.round) setLateN((n) => n + 1);
    };
    const onFill = (p: { round: number; id: string; x: number; y: number; color: string }) => {
      if (p.round !== view.round || ops.current.some((x) => x.id === p.id)) return;
      ops.current.push({ id: p.id, kind: 'fill', color: p.color, width: 0, pts: [], x: p.x, y: p.y });
      schedule();
    };
    const onUndo = (p: { round: number; id: string }) => {
      if (p.round !== view.round) return;
      const i = ops.current.findIndex((x) => x.id === p.id);
      if (i < 0) return;
      ops.current.splice(i, 1);
      if (i < done.current) done.current = -1;
      if (cur.current?.id === p.id) cur.current = null;
      schedule();
    };
    const onClear = (p: { round: number; fresh?: boolean }) => {
      if (p.round !== view.round) return;
      // ★★★ R171 — 제시어를 바꿨다: 누르고 있던 선은 새 그림에 잇지 않는다(다시 눌러야 그어진다)
      if (p.fresh) {
        cur.current = null;
        mine.current.clear();
      }
      ops.current = [];
      done.current = -1;
      schedule();
    };
    // ★ R090 — 다시 실행(op 하나 끝에 다시) · 지우기 되돌리기(목록 통째) · 할 것 수
    const onRedo = (p: { round: number; op: DrawStrokeView }) => {
      if (p.round !== view.round || ops.current.some((x) => x.id === p.op.id)) return;
      ops.current.push({ ...p.op, pts: [...p.op.pts] });
      schedule();
    };
    const onOps = (p: { round: number; ops: DrawStrokeView[] }) => {
      if (p.round !== view.round) return;
      ops.current = p.ops.map((s) => ({ ...s, pts: [...s.pts] }));
      done.current = -1;
      cur.current = null;
      schedule();
    };
    const onHist = (p: { round: number; undo: number; redo: number }) => {
      if (p.round === view.round) setHist({ undo: p.undo, redo: p.redo });
    };
    const onSeal = (p: { draw: DrawView | null }) => {
      if (p.draw?.phase !== 'reveal' || p.draw.round !== view.round || sealed.current === view.round || phaseRef.current !== 'draw') return;
      sealed.current = view.round;
      adoptRef.current(p.draw.strokes);
      schedule();
    };
    socket.on('draw.state', onSeal);
    socket.on('draw.stroke', onStroke);
    socket.on('draw.fill', onFill);
    socket.on('draw.undo', onUndo);
    socket.on('draw.clear', onClear);
    socket.on('draw.redo', onRedo);
    socket.on('draw.ops', onOps);
    socket.on('draw.hist', onHist);
    return () => {
      socket.off('draw.redo', onRedo);
      socket.off('draw.ops', onOps);
      socket.off('draw.hist', onHist);
      socket.off('draw.state', onSeal);
      socket.off('draw.stroke', onStroke);
      socket.off('draw.fill', onFill);
      socket.off('draw.undo', onUndo);
      socket.off('draw.clear', onClear);
    };
  }, [socket, view.round, schedule]);
  // ★ 검사(ui-check r089) — 격자 해시(그리는 중인 마지막 선은 빼고 · 넣은 op 수와 함께)
  useEffect(() => {
    (window as unknown as { __drawGridHash?: () => string }).__drawGridHash = () => {
      const n = sync();
      return `${n}:${gridHash(gridCtx().getImageData(0, 0, G, G).data)}`;
    };
    return () => {
      delete (window as unknown as { __drawGridHash?: () => string }).__drawGridHash;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sync]);
  // ★★★ R139 2-D — 그림판 한 변 = 카드 안 남는 높이(다른 덩어리 높이 · 최소 간격 다섯을 뺀 값)와 카드 폭 중 작은 것 · 남는 높이는 space-evenly 가 같은 비율로 나눈다
  //   (옛 R087 — 자리(wrap)의 정사각 최대: 그림판이 남는 높이를 다 먹어 간격이 위에 몰렸다)
  // ★★★ R143 F — 태블릿 가로는 채팅 기록이 판 옆 열에 보인다 → 그림판 위 말풍선(휴대폰 꼴)은 끈다 · 도구 줄 · 머리 줄은 휴대폰 꼴(터치) 그대로
  const form = useFormFactor();
  const tabLand = form === 'tablet-land';
  // ★★★ R144 D (gpt 지적 01 · R143 못 한 것 4 · 찬종 12-07 "고침") — 태블릿 가로에서 키보드가 떠 있는 동안(보이는 높이 614 − 키보드)
  //   '힌트' 줄을 머리 줄 안으로 올려(한 줄) 그림판이 그 높이(띠 44 + 칸 사이)를 쓴다. 휴대폰 세로 · PC 머리 꼴은 그대로
  const kbOpen = useHtmlClass('kb-open');
  // ★★★ R147 A (찬종 12-09 고름) — 휴대폰 + 키보드가 떠 있는 동안도 같은 부품 · 같은 꼴: 힌트를 머리 줄 안 한 줄로(그림판이 그 높이를 쓴다) ·
  //   새 채팅 말풍선은 그림판 위가 아니라 입력칸 바로 위 한 줄(Lobby — data-draw-kbline). 키보드를 내리면 지금 꼴 그대로.
  const phoneKb = form === 'phone' && kbOpen;
  // ★★★ R146 A6 — 낮은 화면(키보드 없이 높이 600 아래 — 1280×720 의 브라우저 150% = 853×480 등)은 그림판이 작아(336) 말풍선 넷이 그림을 가렸다 → 둘만
  const vfitLow = useViewportFit().low;
  // ★★★ R148 2부 ① — 키보드 없이 낮은 휴대폰(360×360 ~ 390×400 · 화면 나누기 등)도 키보드 때와 같은 머리 줄 꼴(힌트 한 칸):
  //   힌트 띠가 따로 한 줄을 먹어 그리는 사람 힌트 단추가 머리 줄과 겹치고(34×11 · 55×13) 맞히는 사람 [n글자…] 단추가 5~7px 잘렸다(R147 못 한 것 1).
  //   판정은 viewportFit 한 길(low)로 — 따로 된 높이 판정을 만들지 않는다.
  const phoneHead = phoneKb || (form === 'phone' && vfitLow);
  const hintInHead = !solo && ((tabLand && kbOpen) || phoneHead);
  // ★★★ R146 C (찬종 12-08 · docs/27 §1 — D-325 의 하나뿐인 예외) — 태블릿 가로 + 키보드가 뜬 동안 **그리는 사람**이 그림판 · 도구 줄을 건드리면
  //   채팅 입력칸의 초점을 풀어 키보드를 내린다(그림판 101 → 373). 채팅을 치려면 입력칸을 다시 누르면 된다(그림은 그대로).
  //   그림판: 닿은 그 획은 **그리지 않는다** — 키보드가 내려가며 그림판이 커지는 동안 좌표(toLogical = 그 순간 그림판 상자)가 바뀌어 선이 엉뚱한 자리로 튄다(R146 C 표).
  //   도구 줄: 단추의 일(click)을 먼저 하고 그 뒤에 내린다(누르는 동안 줄이 움직이면 다른 단추가 눌린다).
  //   맞히는 사람 · 휴대폰 · 태블릿 세로 · PC 는 그대로(키보드를 내리지 않는다 · PC 의 채팅 초점 남김 R142 E1 도 그대로).
  const dropKbForBoard = (): boolean => {
    if (!tabLand || !document.documentElement.classList.contains('kb-open')) return false;
    const a = document.activeElement as HTMLElement | null;
    if (!a || !(a.tagName === 'INPUT' || a.tagName === 'TEXTAREA')) return false;
    a.blur();
    document.documentElement.dataset.kbBoardDrop = String(Number(document.documentElement.dataset.kbBoardDrop ?? 0) + 1);
    return true;
  };
  const card = useRef<HTMLElement>(null);
  const [side, setSide] = useState(0);
  // ★★★ R163 2 — 넓은 모니터 카드 맞춤의 바닥: 머리 줄이 [제시어 변경] 글 단추 그대로 들어가는 폭(아래 머리 줄 fit 이 잰다 · 2048×1152 에서 카드가 그림판에 맞춰 46px 좁아지자 가장 긴 제시어 + "제시어 변경 3P" 가 아이콘으로 접혔다)
  const headNeed = useRef(0);
  const cardFit = useRef<(() => void) | null>(null);
  useEffect(() => {
    const el = card.current;
    if (!el) return undefined;
    const fit = () => {
      const cs = getComputedStyle(el);
      const padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
      const padX = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
      const kids = [...el.children].filter((k) => k !== wrap.current && (k as HTMLElement).offsetParent !== null && getComputedStyle(k).position !== 'absolute');
      const others = kids.reduce((n, k) => n + k.getBoundingClientRect().height, 0);
      const minGap = Number(cs.getPropertyValue('--draw-min-gap').trim().replace('px', '')) || 8;
      const h = el.clientHeight - padY - others - minGap * (kids.length + 2);
      const w = el.clientWidth - padX;
      // ★★★ R143 D — 키보드가 뜬 태블릿 가로(보이는 높이 214)에서는 120 바닥이 도구 줄을 카드 밖으로 밀었다 → 키보드가 뜬 동안 바닥 48(머리 줄 · 도구 줄 · 입력칸이 먼저)
      //   ★★★ R148 2부 ① — 키보드 없이 낮은 휴대폰(html.vh-low — 360×360 등)도 같은 바닥 48(웹킷 360×360 그리는 사람 도구 줄이 카드 밖 2px)
      const rootCl = document.documentElement.classList;
      const floor = rootCl.contains('kb-open') || rootCl.contains('vh-low') ? 48 : 120;
      // ★★★ R163 2 — 넓은 모니터(PC · 폭 1921 이상) 안 가: 카드 폭 = 높이로 정해지는 그림판 한 변 + 안쪽 여백 · 테두리(styles "R163 2" 가 이 값으로 카드 폭을 둔다).
      //   높이만 보고 정하므로 폭과 맞물려 돌지 않는다 · 값을 바로 적어 다음 그리기 전에 맞춘다(깜박임 없음) · 그 밖의 크기에서는 지운다(1920 이하 그대로)
      if (document.documentElement.classList.contains('ui-pc') && window.matchMedia('(min-width: 1921px)').matches) {
        const fitW = Math.ceil(Math.max(Math.max(floor, Math.floor(h)) + padX + parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth), headNeed.current));
        if (el.style.getPropertyValue('--draw-fit-w') !== `${fitW}px`) el.style.setProperty('--draw-fit-w', `${fitW}px`);
      } else if (el.style.getPropertyValue('--draw-fit-w')) el.style.removeProperty('--draw-fit-w');
      const s = Math.max(floor, Math.floor(Math.min(w, h)));
      setSide((old) => (old === s ? old : s));
    };
    cardFit.current = fit;
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    for (const k of el.children) if (k !== wrap.current) ro.observe(k);
    return () => ro.disconnect();
    // ★★★ R144 D — 힌트 띠가 머리 줄로 오가면 카드 자식이 바뀐다(카드 크기는 그대로라 관찰자가 안 부른다) → 다시 잰다
  }, [view.phase, view.amDrawer, hintInHead]);
  useEffect(() => {
    const c = canvas.current;
    if (!c || side <= 0) return;
    const px = Math.round(side * (window.devicePixelRatio || 1));
    if (c.width !== px || c.height !== px) {
      c.width = px;
      c.height = px;
    }
    redraw();
  }, [side, redraw]);

  // ── 출제자 도구 ───────────────────────────────────────────────────────────
  const [tool, setTool] = useState<Tool>('pen');
  const [color, setColorRaw] = useState<string>(DRAW_PALETTE[0]);
  const [recent, setRecent] = useState<string[]>([]);
  // ★ R166 2-2 — 세부 색 창: React onChange = 끄는 동안(input) · 창을 닫으며 정한 값 = 진짜 change 이벤트에서만 최근에 넣는다
  const customRef = useRef<HTMLInputElement | null>(null);
  const commitRef = useRef<(c: string) => void>(() => {});
  // ★ R095 — 팔레트 = 지금 색 점 하나 → 누르면 그 밑 팝업(12색 · 세부 색 · 최근 4) · 바깥 · Esc 로 닫힘
  const [palOpen, setPalOpenRaw] = useState(false);
  // ★★ R134 A — 낮은 휴대폰의 굵기 칸 · [⋯] 칸(한 번에 하나만 열린다)
  const [widthOpen, setWidthOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const setPalOpen = (f: boolean | ((o: boolean) => boolean)) => {
    setWidthOpen(false);
    setMoreOpen(false);
    setPalOpenRaw(f);
  };
  const closePal = useCallback(() => {
    setPalOpenRaw(false);
    setWidthOpen(false);
    setMoreOpen(false);
  }, []);
  useDismiss(palOpen || widthOpen || moreOpen, closePal, '.draw-toolrow');
  // ★★ R134 A — 휴대폰은 늘 도구 한 줄 + [⋯](잰 값: 40px · 사이 8 로 도구 17개를 펼치면 390×844 에서도 4줄 184px — 캔버스가 338 → 약 240 으로 준다)
  const compact = useUiMode() === 'mobile';
  const [penW, setPenW] = useState(1);
  const [eraseW, setEraseW] = useState(3);
  // ★★★ R166 2-2 — 최근 4칸 = 서로 다른 색만(drawRecent.ts) · commit = false 는 세부 색 창을 끄는 동안(지나간 색은 안 쌓임 — 창을 닫거나 그 색으로 그릴 때 하나)
  const commitRecent = (c: string) => setRecent((r) => pushRecent(r, c, DRAW_PALETTE));
  const setColor = (c: string, commit = true) => {
    const h = normHex(c) ?? c.toLowerCase();
    setColorRaw(h);
    if (commit) commitRecent(h);
    setTool((t) => (t === 'eraser' || t === 'pick' ? 'pen' : t));
  };
  commitRef.current = commitRecent;
  useEffect(() => {
    const el = customRef.current;
    if (!palOpen || !el) return undefined;
    const onCommit = () => commitRef.current(el.value);
    el.addEventListener('change', onCommit);
    return () => el.removeEventListener('change', onCommit);
  }, [palOpen]);
  const widthIdx = tool === 'eraser' ? eraseW : penW;
  const setWidthIdx = (i: number) => (tool === 'eraser' ? setEraseW : setPenW)(Math.max(0, Math.min(DRAW_WIDTH_STEPS.length - 1, i)));
  const mine = useRef(new Set<string>());
  const cur = useRef<{ id: string; pending: number[]; last: number; lx: number; ly: number; color: string; width: number; sent: boolean; at: number; round: number; t0: number; rr: number; by: string } | null>(null);
  const toLogical = (e: { clientX: number; clientY: number }) => {
    const r = canvas.current!.getBoundingClientRect();
    const clamp = (v: number) => Math.max(0, Math.min(G, Math.round(v)));
    return [clamp(((e.clientX - r.left) / r.width) * G), clamp(((e.clientY - r.top) / r.height) * G)] as const;
  };
  const newId = () => `${view.round}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const flush = (final: boolean) => {
    const c = cur.current;
    if (!c) return;
    // ★★★ R139 2-D — 확대되는 휴대폰은 첫 조각을 손가락이 닿고 90ms 뒤에 보낸다(그 안에 두 번째 손가락이 오면 확대 — 점 하나가 찍히지 않게)
    if (!final && !c.sent && zoomable && performance.now() - c.at < 90) return;
    if (c.pending.length > 0) {
      c.sent = true;
      // ★★★ R171 — round · t0(긋기 시작한 서버 시각) · rr(제시어를 바꾼 횟수): 차례가 막 끝난 그림의 마지막 선인지 서버가 가린다 · 한 번에 보내는 점은 상한(MAX_CHUNK)씩 나눈다(넘으면 조각째 거절된다)
      for (let i = 0; i < c.pending.length; i += DRAW.MAX_CHUNK * 2) socket.emit('draw.stroke', { id: c.id, color: c.color, width: c.width, pts: c.pending.slice(i, i + DRAW.MAX_CHUNK * 2), round: c.round, t0: c.t0, rr: c.rr });
      c.pending = [];
      c.last = performance.now();
    }
    if (final) cur.current = null;
  };
  if (solo) solo.flush.current = () => flush(true);
  /** 격자 픽셀 색(그림 안 스포이드) */
  const pickAt = (x: number, y: number) => {
    sync();
    const d = gridCtx().getImageData(Math.min(G - 1, x), Math.min(G - 1, y), 1, 1).data;
    setColor(`#${hex2(d[0]!)}${hex2(d[1]!)}${hex2(d[2]!)}`);
    setTool('pen');
  };
  // ── ★★★ R139 2-D — 휴대폰 그리는 사람: 두 손가락 = 그림판만 확대 · 옮기기(100~400%) · 한 손가락 = 그리기
  //   선 좌표는 화면이 아니라 그림 기준(toLogical 이 변형된 캔버스 자리로 잼) · 두 번째 손가락이 닿으면 아직 안 보낸 선은 지운다(오작동)
  const [zoom, setZoom] = useState({ s: 1, x: 0, y: 0 });
  const touches = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; mx: number; my: number; s: number; x: number; y: number } | null>(null);
  const clampZoom = (z: { s: number; x: number; y: number }) => {
    const s2 = Math.max(1, Math.min(4, z.s));
    const min = side - side * s2;
    return { s: s2, x: Math.max(min, Math.min(0, z.x)), y: Math.max(min, Math.min(0, z.y)) };
  };
  const pinchStart = () => {
    const [a, b] = [...touches.current.values()];
    if (!a || !b) return;
    const r = wrap.current!.getBoundingClientRect();
    pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2 - r.left, my: (a.y + b.y) / 2 - r.top, s: zoom.s, x: zoom.x, y: zoom.y };
  };
  const pinchMove = () => {
    const p = pinch.current;
    const [a, b] = [...touches.current.values()];
    if (!p || !a || !b) return;
    const r = wrap.current!.getBoundingClientRect();
    const mx = (a.x + b.x) / 2 - r.left;
    const my = (a.y + b.y) / 2 - r.top;
    const s2 = Math.max(1, Math.min(4, (p.s * Math.hypot(a.x - b.x, a.y - b.y)) / Math.max(1, p.d)));
    // 처음 두 손가락 가운데 아래의 그림 점이 지금 가운데 아래에 오게
    const cx = (p.mx - p.x) / p.s;
    const cy = (p.my - p.y) / p.s;
    setZoom(clampZoom({ s: s2, x: mx - cx * s2, y: my - cy * s2 }));
  };
  const zoomable = canDraw && compact;
  const down = (e: React.PointerEvent) => {
    if (!canDraw || e.button > 0) return;
    e.preventDefault();
    if (dropKbForBoard()) return; // ★★★ R146 C — 키보드만 내린다(이 획은 그리지 않음)
    if (zoomable && e.pointerType === 'touch') {
      touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
      if (touches.current.size >= 2) {
        // 두 번째 손가락 — 그리던 선: 아직 안 보냈으면 지우고 · 보냈으면 거기서 끝
        const c = cur.current;
        if (c) {
          if (!c.sent) {
            ops.current = ops.current.filter((o) => o.id !== c.id);
            mine.current.delete(c.id);
            cur.current = null;
            schedule();
          } else flush(true);
        }
        pinchStart();
        return;
      }
      if (pinch.current) return; // 확대 중 남은 손가락 하나는 그리지 않는다(다 뗄 때까지)
    }
    const [x, y] = toLogical(e);
    if (tool === 'pick') {
      pickAt(x, y);
      return;
    }
    if (tool === 'fill') {
      const id = newId();
      flush(true);
      socket.emit('draw.fill', { id, x: Math.min(G - 1, x), y: Math.min(G - 1, y), color });
      commitRecent(color); // ★ R166 2-2 — 그 색으로 실제로 칠함
      return;
    }
    (e.target as Element).setPointerCapture?.(e.pointerId);
    const id = newId();
    const c = tool === 'eraser' ? 'erase' : color;
    if (tool !== 'eraser') commitRecent(color); // ★ R166 2-2 — 그 색으로 실제로 그림
    const w = DRAW_WIDTH_STEPS[widthIdx]!;
    mine.current.add(id);
    cur.current = { id, pending: [x, y], last: performance.now(), lx: x, ly: y, color: c, width: w, sent: false, at: performance.now(), round: view.round, t0: Math.floor(serverNow()), rr: view.rerolls ?? 0, by: e.pointerType };
    ops.current.push({ id, kind: 'stroke', color: c, width: w, pts: [x, y] });
    schedule();
  };
  const move = (e: React.PointerEvent) => {
    if (zoomable && e.pointerType === 'touch' && touches.current.has(e.pointerId)) {
      touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch.current) {
        pinchMove();
        return;
      }
    }
    const c = cur.current;
    if (!c || !canDraw) return;
    // ★ R087 — 브라우저가 한 프레임에 합친 점까지 전부
    const evs = (e.nativeEvent as PointerEvent).getCoalescedEvents?.() ?? [];
    const list = evs.length ? evs : [e.nativeEvent as PointerEvent];
    const s = ops.current.find((x) => x.id === c.id);
    for (const ev of list) {
      const [x, y] = toLogical(ev);
      if (Math.hypot(x - c.lx, y - c.ly) < 2) continue;
      c.lx = x;
      c.ly = y;
      c.pending.push(x, y);
      s?.pts.push(x, y);
    }
    schedule();
    if (performance.now() - c.last >= DRAW.CHUNK_MS || c.pending.length >= DRAW.MAX_CHUNK * 2 - 2) flush(false);
  };
  const up = (e?: React.PointerEvent) => {
    if (e && zoomable && e.pointerType === 'touch') {
      touches.current.delete(e.pointerId);
      if (pinch.current) {
        if (touches.current.size === 0) pinch.current = null;
        else if (touches.current.size === 1) pinch.current = { ...pinch.current, d: 0 };
        return;
      }
    }
    flush(true);
  };
  useEffect(() => {
    // 차례 · 단계가 바뀌면 원래 크기로
    setZoom({ s: 1, x: 0, y: 0 });
    touches.current.clear();
    pinch.current = null;
  }, [view.round, view.phase]);
  const undo = () => {
    flush(true);
    socket.emit('draw.undo', {});
  };
  const redo = () => {
    flush(true);
    socket.emit('draw.redo', {});
  };
  const ED = eyeDropper();
  const pick = async () => {
    if (!ED) {
      setTool('pick');
      return;
    }
    try {
      const r = await new ED().open();
      if (r?.sRGBHex) setColor(r.sRGBHex);
    } catch {
      /* Esc — 그대로 */
    }
  };
  // ★ 단축키(출제자 · 입력칸 밖): P · E · B · I · [ ] · Ctrl+Z
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e: KeyboardEvent) => {
    if (!canDraw) return;
    // ★★★ R161 2-1(찬종 12-20 "컨트롤 z 가 안 먹힐 때가 있음") — 원인: 이 처리가 typing(e.target)(입력칸에 초점이면 그만둠)로 시작했는데
    //   R142 E1 뒤로 PC 는 초점이 늘 채팅 칸에 있다 → 거의 매번 그만두고 그 키는 채팅 칸의 글 되돌리기로 갔다 · 글자 판정도 e.key('z' · 'ㅋ')라 조합 중('Process')엔 빠졌다.
    //   → 그리는 사람 · 그리는 단계(canDraw)면 초점이 어디든 그림 되돌리기 · 다시 실행이 먼저(자판 자리 e.code · 한글 · Caps Lock 무관 · 기본 동작 막음).
    //   맞히는 사람 · 다른 단계 · 다른 게임은 이 처리가 없다(채팅 칸 글 되돌리기 그대로). 한 글자 도구 키(아래)는 지금처럼 입력 중엔 받지 않는다.
    if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.code === 'KeyZ' || e.code === 'KeyY')) {
      e.preventDefault();
      if (e.code === 'KeyY' || e.shiftKey) redo();
      else undo();
      return;
    }
    if (typing(e.target)) return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const k = e.key.toLowerCase();
    const map: Record<string, () => void> = {
      p: () => setTool('pen'),
      ㅔ: () => setTool('pen'),
      e: () => setTool('eraser'),
      ㄷ: () => setTool('eraser'),
      b: () => setTool('fill'),
      ㅠ: () => setTool('fill'),
      i: () => void pick(),
      ㅑ: () => void pick(),
      '[': () => setWidthIdx(widthIdx - 1),
      ']': () => setWidthIdx(widthIdx + 1),
    };
    const f = map[k];
    if (f) {
      e.preventDefault();
      f();
    }
  };
  useEffect(() => {
    const on = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);

  // ★ R101 — 출제자 포기(확인 한 번)
  const [giveUpOpen, setGiveUpOpen] = useState(false);
  // ★★★ R170 — 제시어 변경: 한 차례에 최대 3번(무료 → 5P → 10P · 손님은 무료 한 번) · 남은 횟수와 이번 값이 단추에 늘 보인다 · 값이 붙으면 내 포인트를 한 번 읽는다(모자라면 회색 — 서버가 다시 센다 · 남은 포인트는 보이지 않는다)
  const rerollCost = view.rerollCost ?? 0;
  const rerollMax = view.rerollMax ?? 0;
  const rerollLeft = view.rerollLeft ?? 0;
  const rerollOn = view.amDrawer && view.phase === 'draw' && rerollMax > 0;
  const rerollOut = rerollOn && rerollLeft === 0;
  const [myPoints, setMyPoints] = useState<number | null>(null);
  useEffect(() => {
    if (!view.canReroll || rerollCost === 0) return undefined;
    let alive = true;
    void fetchPoints().then((p) => alive && setMyPoints(p?.balance ?? null));
    return () => {
      alive = false;
    };
  }, [view.canReroll, rerollCost, view.round]);
  const rerollShort = rerollCost > 0 && myPoints !== null && myPoints < rerollCost;
  const [shake, setShake] = useState(0);
  const [rerollAsk, setRerollAsk] = useState(false);
  const doReroll = () => {
    flush(true);
    socket.emit('draw.reroll', { cost: rerollCost });
    if (rerollCost > 0) setMyPoints((p) => (p === null ? p : p - rerollCost));
  };
  const onReroll = () => {
    if (rerollShort || rerollOut) {
      setShake(Date.now());
      return;
    }
    // ★★★ R162 6-2 — 값이 드는 변경(두 번째부터)은 빈 그림판에서도 묻는다(포인트가 나가는 결정) · 첫 번 무료 + 빈 그림판은 그대로 바로
    if (ops.current.length > 0 || rerollCost > 0) setRerollAsk(true);
    else doReroll();
  };
  useEffect(() => {
    if (view.phase !== 'draw') {
      setGiveUpOpen(false);
      setRerollAsk(false);
    }
  }, [view.phase, view.round]);
  const [moreOpen2, setMoreOpen2] = usePopup('draw-more');
  const [hintOpen, setHintOpen] = usePopup('draw-hint');
  const [giveOpen, setGiveOpen] = usePopup('draw-hint-give');
  const [kwFullOpen, setKwFullOpen] = usePopup('draw-kw-full');
  // ★★★ R148 2부 ③ — 제시어가 … 로 줄었을 때만 누를 수 있다는 표시(밑줄 점선 .tap-more) — 글자를 더 줄이지 않는다 · 칸 폭이 바뀔 때마다 다시 잰다
  const kwRef = useRef<HTMLElement>(null);
  const [kwCut, setKwCut] = useState(false);
  useEffect(() => {
    const el = kwRef.current;
    if (!el) {
      setKwCut(false);
      return;
    }
    const m = () => setKwCut(el.scrollWidth > el.clientWidth + 1);
    m();
    const ro = new ResizeObserver(m);
    ro.observe(el);
    return () => ro.disconnect();
  }, [view.keyword, view.amDrawer, view.phase]);

  // ★★★ R161 2-2 — 머리 줄 대칭 · [제시어 변경] 글 단추가 들어가는지(잰 것 — tmp/r161/before-draw.md · after-draw.md):
  //   ① 양쪽 칸이 minmax(max-content, 1fr) 라 좁을 때 왼쪽(캐치마인드 · 판 수 · 내 차례)과 오른쪽([포기] · 시계) 폭이 달라 제시어가 가운데에서 17~36px 벗어났다(옛 흠)
  //      → 두 칸의 바닥을 둘 중 큰 내용 폭으로 같게(--draw-side) — 제시어 = 머리 줄 가운데(1px)
  //   ② 1280×720 에서 가장 긴 제시어는 글 단추 둘(제시어 변경 + 왼쪽 같은 폭 빈 자리)을 넣으면 제시어 칸이 0px 가 됐다(2자 제시어도 안 들어감 — 머리 줄 529 중 양쪽 칸 172 씩)
  //      → 세 단: 들어가면 "제시어 변경" → 안 되면 짧은 "변경" → 그래도 제시어가 잘리면 아이콘(휴대폰 꼴 · 이름 "제시어 변경") — 제시어는 늘 온전히 · 가운데
  const headRef = useRef<HTMLElement>(null);
  // ★★★ R170 — 단추 꼴 넷: 0 글 단추 · 1 글 단추(딱지 숨김) · 2 좁은 글 단추(아이콘을 아랫줄 횟수 앞으로 — 1280×720 에서 옛 글 단추는 어떤 제시어로도 안 들어갔다 · tmp/r170/before-tier.md) · 3 알약(휴대폰 꼴)
  //   휴대폰과 힌트가 머리 줄에 든 때는 늘 알약 · PC · 아이패드는 들어가는 만큼 글
  const rerollPill = form === 'phone' || hintInHead;
  const [rerollTier, setRerollTier] = useState<0 | 1 | 2 | 3>(0);
  const tierW = useRef<[number, number]>([0, 0]);
  useLayoutEffect(() => {
    const head = headRef.current;
    if (!head) return undefined;
    // 칸의 제 내용 폭(줄지 않았을 때) — 칸이 이미 좁아져 글이 꺾였어도 참 폭을 잰다(잠깐 max-content 로 재고 되돌림 · 같은 틀 안이라 그려지지 않는다)
    const nat = (el: HTMLElement | null) => {
      if (!el) return 0;
      const prev = el.style.cssText;
      el.style.width = 'max-content';
      el.style.minWidth = 'max-content';
      const w = el.getBoundingClientRect().width;
      el.style.cssText = prev;
      return w;
    };
    const fit = () => {
      if (head.classList.contains('with-hint')) {
        head.style.removeProperty('--draw-side');
        return;
      }
      // ★★★ R162 6-1 — 둘째 단 = "캐치마인드" 딱지를 숨겨(윗줄 방 제목 옆에 게임 이름이 이미 있다) "제시어 변경" 글 그대로 · 옛 둘째 단 "변경"(무엇을 바꾸는지 모호)은 없앰
      //   딱지를 숨긴 왼쪽 칸 폭은 잠깐 notag 를 붙여 잰다(같은 틀 안 · 그려지지 않는다)
      const lEl = head.querySelector<HTMLElement>('.draw-head-l');
      const rW = nat(head.querySelector<HTMLElement>('.draw-head-r'));
      const had = head.classList.contains('notag');
      const sideOf = (hide: boolean) => {
        head.classList.toggle('notag', hide);
        const w = Math.ceil(Math.max(nat(lEl), rW));
        head.classList.toggle('notag', had);
        return w;
      };
      const sideFull = sideOf(false);
      const sideNoTag = sideOf(true);
      head.style.setProperty('--draw-side', `${rerollTier >= 1 ? sideNoTag : sideFull}px`);
      if (rerollPill) return;
      const btn = head.querySelector('.draw-reroll-slot.labelled:not(.ghost) > .draw-reroll');
      if (btn) {
        const wasTight = btn.classList.contains('tight');
        const wOf = (tight: boolean) => {
          btn.classList.toggle('tight', tight);
          return btn.getBoundingClientRect().width;
        };
        tierW.current = [wOf(false), wOf(true)];
        btn.classList.toggle('tight', wasTight);
      }
      const kw = kwRef.current;
      if (!kw) return;
      const cs = getComputedStyle(head);
      const inner = head.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const gap = parseFloat(cs.columnGap) || 0;
      const kgap = parseFloat(getComputedStyle(kw.parentElement ?? kw).columnGap) || 0;
      const fits = (w: number, side: number) => w > 0 && kw.scrollWidth + 2 * w + 2 * kgap + 1 <= inner - 2 * side - 2 * gap;
      // 잰 폭이 없으면 글 단추를 그려서 잰다(다음 틀에 다시) · 딱지 그대로 들어가면 0 · 딱지를 숨기면 들어가면 1 · 좁은 글 단추면 들어가면 2 · 그래도 안 되면 알약 3
      const [w, wTight] = tierW.current;
      // ★★★ R163 2 — 글 단추가 딱지를 숨기고라도 들어가는 머리 줄 폭(+ 카드 안쪽 여백 · 테두리) = 넓은 모니터 카드 맞춤의 바닥. 제시어 · 단추의 제 폭만 보므로 카드 폭과 맞물려 돌지 않는다
      const c = card.current;
      if (c && w > 0) {
        const ccs = getComputedStyle(c);
        const need = kw.scrollWidth + 2 * w + 2 * kgap + 1 + 2 * sideNoTag + 2 * gap + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight)
          + parseFloat(ccs.paddingLeft) + parseFloat(ccs.paddingRight) + parseFloat(ccs.borderLeftWidth) + parseFloat(ccs.borderRightWidth);
        if (Math.abs(need - headNeed.current) > 0.5) {
          headNeed.current = need;
          cardFit.current?.();
        }
      }
      const t: 0 | 1 | 2 | 3 = w === 0 ? 0 : fits(w, sideFull) ? 0 : fits(w, sideNoTag) ? 1 : fits(wTight, sideNoTag) ? 2 : 3;
      setRerollTier(t);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(head);
    for (const k of head.children) ro.observe(k);
    return () => ro.disconnect();
  }, [view.keyword, view.phase, view.amDrawer, view.round, rerollCost, rerollLeft, rerollShort, rerollTier, rerollPill, compact, hintInHead]);
  useLayoutEffect(() => {
    tierW.current = [0, 0];
    headNeed.current = 0;
    setRerollTier(0);
  }, [view.keyword, view.round, rerollCost, rerollLeft, rerollPill]);

  // ── 알림: 차례(내 차례 크게 · 남 작게) · 제시어 바꿈(맞히는 사람) · 효과음
  const sinceStart = serverNow() - view.phaseStartedAt;
  const turnAlert = !solo && view.phase === 'draw' && sinceStart < 2200 && sinceStart >= -500;
  const [rerollNote, setRerollNote] = useState(0);
  const lastRerolls = useRef<{ round: number; n: number }>({ round: view.round, n: view.rerolls ?? 0 });
  useEffect(() => {
    const n = view.rerolls ?? 0;
    const prev = lastRerolls.current;
    if (prev.round === view.round && n > prev.n && !view.amDrawer) setRerollNote(Date.now());
    lastRerolls.current = { round: view.round, n };
  }, [view.rerolls, view.round, view.amDrawer]);
  const showRerollNote = rerollNote > 0 && Date.now() - rerollNote < 2000;
  const soundKey = useRef('');
  const hintCount = DRAW_HINT_KINDS.filter((k) => view.hints[k]).length;
  const lastHints = useRef({ round: view.round, n: hintCount });
  useEffect(() => {
    const key = `${view.round}:${view.phase}`;
    if (soundKey.current === key) return;
    const first = soundKey.current === '';
    soundKey.current = key;
    if (first && sinceStart > 2500) return; // 늦게 들어온 사람은 지난 소리 없이
    if (view.phase === 'draw' && view.amDrawer) sfx('go'); // 내 차례
    else if (view.phase === 'reveal' && (view.solved.length > 0 || view.botSolved)) sfx('correct'); // 정답
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.round, view.phase]);
  useEffect(() => {
    const prev = lastHints.current;
    if (prev.round === view.round && hintCount > prev.n && !view.amDrawer && view.phase === 'draw') sfx('hint'); // 새 힌트
    lastHints.current = { round: view.round, n: hintCount };
  }, [hintCount, view.round, view.amDrawer, view.phase]);

  // ── 정답 알림의 작은 그림(그 순간의 격자)
  const [revealImg, setRevealImg] = useState<string | null>(null);
  useEffect(() => {
    if (view.phase !== 'reveal') {
      setRevealImg(null);
      return;
    }
    const t = setTimeout(() => {
      // ★★★ R171 — 격자(grid)에는 마지막 선이 없다(sync 가 "그리는 중"으로 보고 뺀다) → 화면과 같이 그 위에 마지막 선을 얹는다(옛: 알림의 그림에서 마지막 선이 통째로 빠졌다)
      const open = ops.current[sync()];
      const c = document.createElement('canvas');
      c.width = G;
      c.height = G;
      const x = c.getContext('2d');
      try {
        if (x && grid.current) {
          x.drawImage(grid.current, 0, 0);
          if (open && !isFill(open)) strokePath(x, open, 1);
        }
        setRevealImg(c.toDataURL('image/png'));
      } catch {
        setRevealImg(null);
      }
    }, 60);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.phase, view.round, lateN]);

  const TOOL_LABEL: Record<Tool, string> = { pen: '펜', eraser: '지우개', fill: '채우기', pick: '색 뽑기' };
  const KEY: Record<Tool, string> = { pen: 'P', eraser: 'E', fill: 'B', pick: 'I' };
  // ── 도구 단추(PC 한 줄 · 휴대폰 한 줄 + [⋯] 창이 같은 부품을 쓴다)
  const toolBtn = (t: Tool, labelled = false) => (
    <button
      key={t}
      type="button"
      className={['draw-tool draw-ico', tool === t ? 'on' : '', labelled ? 'labelled' : ''].filter(Boolean).join(' ')}
      data-draw-tool={t}
      aria-pressed={tool === t}
      aria-label={TOOL_LABEL[t]}
      title={`${TOOL_LABEL[t]} (${KEY[t]})`}
      onClick={() => {
        setTool(t);
        if (compact) {
          closePal();
          setMoreOpen2(false);
        }
      }}
    >
      <Icon icon={TOOL_ICON[t]} />
      {labelled && <span>{TOOL_LABEL[t]}</span>}
    </button>
  );
  const pickBtn = (labelled = false) => (
    <button
      key="pick"
      type="button"
      className={['draw-tool draw-ico', tool === 'pick' ? 'on' : '', labelled ? 'labelled' : ''].filter(Boolean).join(' ')}
      data-draw-tool="pick"
      data-eyedropper={ED ? 'system' : 'canvas'}
      aria-label="색 뽑기"
      title={ED ? '색 뽑기 — 화면 어디든 (I)' : '색 뽑기 — 그림 안에서 (I)'}
      onClick={() => {
        if (compact) {
          closePal();
          setMoreOpen2(false);
        }
        void pick();
      }}
    >
      <Icon icon={TOOL_ICON.pick} />
      {labelled && <span>색 뽑기</span>}
    </button>
  );
  const colorDot = (
    <button
      key="dot"
      type="button"
      className={palOpen ? 'draw-tool draw-ico draw-color-dot open' : 'draw-tool draw-ico draw-color-dot'}
      data-draw-color-dot={color}
      aria-label={`색 고르기 — 지금 ${color}`}
      aria-expanded={palOpen}
      title="색 고르기"
      onClick={() => setPalOpen((o) => !o)}
    >
      <span className="draw-palette-ico" aria-hidden="true">
        <i style={{ background: '#e5383b' }} />
        <i style={{ background: '#f6c90e' }} />
        <i style={{ background: '#16a34a' }} />
        <i style={{ background: '#2563eb' }} />
      </span>
      <span className="draw-now-color" style={{ background: color }} aria-hidden="true" />
    </button>
  );
  const colorPop = palOpen && (
    <div className="draw-color-pop" data-draw-color-pop role="dialog" aria-label="색">
      <div className="draw-palette" role="group" aria-label="색">
        {DRAW_PALETTE.map((c) => (
          <button
            key={c}
            type="button"
            className={color === c && tool !== 'eraser' ? 'draw-color on' : 'draw-color'}
            aria-label={c}
            title={c}
            data-draw-color={c}
            onClick={() => {
              setColor(c);
              setPalOpen(false);
            }}
          >
            <span className="draw-swatch" style={{ background: c }} />
          </button>
        ))}
      </div>
      <div className="draw-custom">
        <label className="draw-color draw-color-custom" title="다른 색">
          <input
            type="color"
            data-draw-custom
            value={color}
            ref={customRef}
            onChange={(e) => setColor(e.target.value, false)}
            aria-label="다른 색"
          />
          <span>다른 색</span>
        </label>
        {recent.map((c) => (
          <button
            key={c}
            type="button"
            className={color === c && tool !== 'eraser' ? 'draw-color on' : 'draw-color'}
            data-draw-recent={c}
            aria-label={`최근 ${c}`}
            title={`최근 ${c}`}
            onClick={() => {
              setColor(c);
              setPalOpen(false);
            }}
          >
            <span className="draw-swatch" style={{ background: c }} />
          </button>
        ))}
      </div>
    </div>
  );
  const widthDot = (w: number) => <span className="draw-width-dot" style={{ width: Math.max(3, Math.round(w * 0.7)), height: Math.max(3, Math.round(w * 0.7)) }} />;
  const widths = (
    <div className="draw-widths" role="group" aria-label={tool === 'eraser' ? '지우개 굵기' : '펜 굵기'}>
      {DRAW_WIDTH_STEPS.map((w, i) => (
        <button
          key={w}
          type="button"
          className={widthIdx === i ? 'draw-width on' : 'draw-width'}
          data-draw-width={w}
          aria-pressed={widthIdx === i}
          title={`굵기 ${w} ([ ])`}
          onClick={() => {
            setWidthIdx(i);
            if (compact) closePal();
          }}
        >
          {widthDot(w)}
        </button>
      ))}
    </div>
  );
  const undoBtn = (
    <button key="undo" type="button" className="draw-tool draw-ico" data-draw-undo aria-label="되돌리기" title="되돌리기 (Ctrl+Z)" disabled={hist.undo === 0 && !cur.current} onClick={undo}>
      <Icon icon={Undo2} />
    </button>
  );
  const redoBtn = (labelled = false) => (
    <button key="redo" type="button" className={labelled ? 'draw-tool draw-ico labelled' : 'draw-tool draw-ico'} data-draw-redo aria-label="다시 실행" title="다시 실행 (Ctrl+Y)" disabled={hist.redo === 0} onClick={() => { redo(); if (compact) setMoreOpen2(false); }}>
      <Icon icon={Redo2} />
      {labelled && <span>다시 실행</span>}
    </button>
  );
  const clearBtn = (labelled = false) => (
    <button
      key="clear"
      type="button"
      className={labelled ? 'draw-tool draw-ico labelled' : 'draw-tool draw-ico'}
      data-draw-clear
      aria-label="모두 지우기"
      title="모두 지우기"
      onClick={() => {
        if (compact) setMoreOpen2(false);
        socket.emit('draw.clear', {});
      }}
    >
      <Icon icon={Trash2} />
      {labelled && <span>모두 지우기</span>}
    </button>
  );
  const sep = (k: string) => <span key={k} className="draw-sep" aria-hidden="true" />;

  // ── 머리 줄 가운데: 제시어(그리는 사람 · 공개) — 오른쪽 새로고침 단추와 같은 폭의 빈 자리를 왼쪽에 둬 제시어가 정확히 한가운데
  const kwLen = [...(view.keyword ?? '')].length;
  const kwSize = kwLen >= 10 ? 'xl' : kwLen >= 6 ? 'l' : 's';
  // ★★★ R161 2-2(찬종 12-20 "아이콘만 있으니 제시어 변경 키라는 걸 못 알아본다 · PC 는 새로고침 아이콘과 설명이 든 단추") —
  //   PC(휴대폰 꼴이 아닐 때) = 아이콘 + "제시어 변경"(+ 두 번째부터 값) · [포기]와 같은 단추 꼴(ghost tiny · 높이 40) · 휴대폰 = 아이콘만 그대로(공간 없음).
  //   머리 줄 가운데 대칭: 왼쪽 빈 칸에 같은 단추를 보이지 않게 그려 폭을 똑같이(제시어가 판 가운데 세로선 — 1px)
  const rerollLabelled = !rerollPill && rerollTier < 3;
  const rerollClass = rerollLabelled ? `ghost tiny draw-reroll labelled${rerollTier === 2 ? ' tight' : ''}` : 'draw-reroll rr-pill';
  const rerollCount = `${rerollLeft}/${rerollMax}`;
  const rerollGuest = isGuestNow();
  const rerollName = `제시어 변경 — 남은 횟수 ${rerollCount}${rerollOut ? '' : ` · 이번 ${drawRerollPrice(rerollCost)}`}${rerollShort ? ' · 포인트 부족' : ''}`;
  // 올려놓으면(PC) · 묻는 창 작은 글(휴대폰) — 값이 오르는 것을 처음 보는 사람도 알게
  const rerollSteps = rerollGuest ? GUEST_REROLL_TEXT : DRAW_REROLL_STEPS;
  const rerollInner = (
    <>
      <Icon icon={RefreshCw} />
      {/* ★★★ R170 (찬종 12-23 "3/3 -> 2/3 처럼 … 처음엔 무료고 두세번째는 몇 포인트") — 남은 횟수 · 이번 값이 늘 보인다(옛 R142 E5 "무료는 글 없이"를 바꿈).
          PC · 아이패드 = "제시어 변경" 아래 작은 줄(단추 폭이 거의 그대로라 1280 에서도 글이 산다) · 휴대폰 = 윗줄 아이콘 + 횟수 · 아랫줄 값 */}
      <span className="draw-reroll-lines">
        {rerollLabelled && <span className="draw-reroll-text">제시어 변경</span>}
        <span className="draw-reroll-meta">
          <span className="draw-reroll-left" data-draw-reroll-left>{rerollCount}</span>
          {!rerollOut && (
            <>
              <span className="draw-reroll-dot" aria-hidden="true">·</span>
              <span className="draw-reroll-cost" data-draw-reroll-cost>{drawRerollPrice(rerollCost)}</span>
            </>
          )}
        </span>
      </span>
    </>
  );
  const rerollNoteOn = shake > 0 && Date.now() - shake < 1500;
  const rerollBtn = rerollOn && (
    <span className={[rerollLabelled ? 'draw-reroll-slot labelled' : 'draw-reroll-slot rr-pill', rerollOut && rerollNoteOn ? 'note-wide' : ''].filter(Boolean).join(' ')}>
      <button
        key={shake}
        type="button"
        className={[rerollClass, rerollShort || rerollOut ? 'short' : '', shake && Date.now() - shake < 600 ? 'shake' : ''].filter(Boolean).join(' ')}
        data-draw-reroll
        data-r134-skip=""
        data-cost={rerollCost}
        data-left={rerollLeft}
        data-max={rerollMax}
        data-short={rerollShort ? '1' : undefined}
        data-out={rerollOut ? '1' : undefined}
        aria-disabled={rerollShort || rerollOut || undefined}
        aria-label={rerollName}
        title={rerollSteps}
        onClick={onReroll}
      >
        {rerollInner}
      </button>
      {rerollNoteOn && (
        <span className="draw-short-note" role="status" data-draw-short>
          <Icon icon={TriangleAlert} /> {rerollOut ? (rerollGuest ? GUEST_REROLL_TEXT : DRAW_REROLL_USED_TEXT) : '포인트 부족'}
        </span>
      )}
    </span>
  );
  const rerollGhost =
    rerollBtn ? (
      <span className={rerollLabelled ? 'draw-reroll-slot labelled ghost' : 'draw-reroll-slot rr-pill ghost'} aria-hidden="true">
        <span className={[rerollClass, rerollShort || rerollOut ? 'short' : ''].filter(Boolean).join(' ')}>{rerollInner}</span>
      </span>
    ) : (
      <span className="draw-reroll-slot ghost" aria-hidden="true" />
    );
  const center =
    view.keyword && (view.amDrawer || view.phase === 'reveal') ? (
      <span className="draw-kw-center">
        {!solo && rerollGhost}
        {/* ★★★ R147 F — 제시어는 머리 줄 한 줄: 들어가는 만큼 보이고 넘치면 … · 잘렸을 때만 누르면 전체(아래 창) */}
        <strong
          ref={kwRef}
          className={`draw-keyword kw-${kwSize}${kwCut ? ' tap-more' : ''}`}
          data-draw-keyword
          data-tap-more={kwCut ? '1' : undefined}
          onClick={(e) => {
            const el = e.currentTarget;
            if (el.scrollWidth > el.clientWidth + 1) setKwFullOpen(true);
          }}
        >
          {view.keyword}
        </strong>
        {solo ? null : view.phase === 'draw' && view.amDrawer ? rerollBtn || <span className="draw-reroll-slot ghost" aria-hidden="true" /> : <span className="draw-reroll-slot ghost" aria-hidden="true" />}
      </span>
    ) : (
      <span className="draw-who" data-draw-who>
        <Icon icon={Pencil} /> <strong style={{ color: colorOf(view.drawer) }}>{nameOf(view.drawer)}</strong> <span className="draw-who-tail">그리는 중</span>
      </span>
    );

  // ── 힌트 띠(늘 같은 높이): 그리는 사람 = 같은 폭 단추 셋 · 맞히는 사람 = 칸(없으면 "힌트 없음")
  const lenPattern = (view.hints.length ?? '').split(' (')[0] ?? '';
  const initials = view.hints.initial ?? '';
  const boxSrc = initials || lenPattern;
  const boxChars = [...boxSrc];
  const letterN = boxChars.filter((c) => c !== ' ').length;
  const boxes = (all: boolean) => (
    <span className="draw-boxes" data-draw-boxes={letterN}>
      {(all ? boxChars : boxChars.slice(0, 8)).map((c, i) => (c === ' ' ? <span key={i} className="draw-box-gap" /> : <span key={i} className="draw-box">{initials && c !== '○' ? c : ''}</span>))}
    </span>
  );
  const topicChip = view.hints.topic ? (
    <span className="draw-topic-chip" data-draw-hint="topic">
      주제 <b>{view.hints.topic}</b>
    </span>
  ) : null;
  // ★★★ R144 D — 머리 줄 안(한 줄)에서는 칸 줄 대신 "n글자 초성… ›" 한 단추(말줄임 · 누르면 전체 = 힌트 창)
  const shortHint = (compact && letterN > 8) || (hintInHead && !!boxSrc);
  const hintBand = (
    <div className={['draw-hintband', view.amDrawer && view.phase === 'draw' ? 'giver' : '', hintInHead ? 'inhead' : ''].filter(Boolean).join(' ')} data-draw-hintband={hintInHead ? 'head' : ''} data-draw-hints={DRAW_HINT_KINDS.filter((k) => view.hints[k]).join(',')}>
      {view.amDrawer && view.phase === 'draw' && phoneHead ? (
        // ★★★ R147 A ③ — 휴대폰 + 키보드: 힌트 주기 단추 셋을 머리 줄 안 한 단추로(누르면 같은 단추 셋이 든 아래 창 — 그림판이 그 줄 높이를 쓴다)
        <button type="button" className="draw-hint-more draw-hint-give" data-draw-hint-give={view.hintsLeft.length} disabled={view.hintsLeft.length === 0} onClick={() => setGiveOpen(true)}>
          <Icon icon={Lightbulb} /> <b>힌트</b>
          <Icon icon={ChevronRight} />
        </button>
      ) : view.amDrawer && view.phase === 'draw' ? (
        DRAW_HINT_KINDS.map((k) => {
          const used = !view.hintsLeft.includes(k);
          // ★★★ R142 E2 — 초성을 공개하면 글자 수 힌트도 비활성(초성이 글자 수를 알려 준다 · 꼴은 기존 비활성 그대로 · 준 적은 없으니 체크 대신 전구)
          const blocked = used && !view.hints[k];
          return (
            <button key={k} type="button" className={used ? 'draw-hint-btn used' : 'draw-hint-btn'} data-draw-hint-btn={k} data-draw-hint-blocked={blocked ? '1' : undefined} disabled={used} title={blocked ? '초성에 글자 수가 이미 보여요' : used ? '이미 줬어요' : `${DRAW_HINT_LABEL[k]} 주기`} onClick={() => socket.emit('draw.hint', { kind: k })}>
              <Icon icon={used && !blocked ? Check : Lightbulb} /> {DRAW_HINT_LABEL[k]}
            </button>
          );
        })
      ) : phoneHead && !boxSrc && !topicChip ? (
        // ★★★ R147 A ① — 힌트가 없으면 자리만(힌트가 오면 그 자리에 — 머리 줄이 튀지 않게)
        <span className="draw-hint-slot" data-draw-hint-none aria-hidden="true" />
      ) : phoneHead && boxSrc ? (
        // ★★★ R147 A ① — 휴대폰 머리 줄은 좁다 → 한 단추만(주제 · 칸 · 초성 전부는 누르면 힌트 창)
        <button type="button" className="draw-hint-more" data-draw-hint-more onClick={() => setHintOpen(true)}>
          <b>{letterN}글자</b> {initials && <span className="draw-hint-ini">{boxChars.filter((c) => c !== ' ').join('')}</span>}
          <Icon icon={ChevronRight} />
        </button>
      ) : !boxSrc && !topicChip ? (
        <span className="draw-hint-none dim" data-draw-hint-none>
          <Icon icon={Lightbulb} /> 힌트 없음
        </span>
      ) : shortHint ? (
        <>
          {topicChip}
          <button type="button" className="draw-hint-more" data-draw-hint-more onClick={() => setHintOpen(true)}>
            <b>{letterN}글자</b> <span className="draw-hint-ini">{boxChars.filter((c) => c !== ' ').slice(0, 6).join('')}…</span>
            <Icon icon={ChevronRight} />
          </button>
        </>
      ) : (
        <>
          {topicChip}
          {boxSrc && boxes(true)}
          {initials && <HintTagChips tags={view.hints.initialTags} />}
        </>
      )}
    </div>
  );

  // ── 정답 알림(그림판 전체가 바뀜)
  const solver = view.botSolved ? BOT_ID : (view.solved[0]?.accountId ?? null);
  const last = view.round >= view.rounds && !view.nextDrawer;
  const alone = players.filter((p) => p.accountId !== BOT_ID).length === 1;
  const revealPane = !solo && view.phase === 'reveal' && (
    <div className={solver ? 'draw-reveal-pane ok' : 'draw-reveal-pane'} data-draw-reveal={solver ? 'solved' : view.gaveUp ? 'gaveup' : 'timeout'}>
      {revealImg && <img className="draw-reveal-img" src={revealImg} alt="" />}
      {solver ? (
        <>
          <span className="draw-reveal-av">{av(solver, 'lg')}</span>
          <p className="draw-reveal-title">
            <b style={{ color: colorOf(solver) }}>{nameOf(solver)}</b> 정답!
          </p>
        </>
      ) : (
        <p className="draw-reveal-title">{view.gaveUp ? '포기했어요' : '시간 끝!'}</p>
      )}
      <span className="draw-reveal-kw" data-draw-reveal-kw>
        {view.keyword}
      </span>
      {solver && view.scores?.[solver] ? <span className="draw-reveal-pt">+{view.scores[solver]}점</span> : null}
      {view.nextDrawer ? (
        <span className="draw-next" data-draw-next={view.nextDrawer}>
          다음 차례 {av(view.nextDrawer, 'xs')} <b style={{ color: colorOf(view.nextDrawer) }}>{nameOf(view.nextDrawer)}</b>
        </span>
      ) : last ? (
        <span className="draw-next" data-draw-next="king">
          {alone ? '결과로' : '그림왕 투표로'}
        </span>
      ) : null}
      <NextDots total={NEXT_DOTS} lit={dotsLeft(view.phaseEndsAt - serverNow())} label={`${left}초 후 넘어가요`} />
    </div>
  );
  const turnPane =
    turnAlert &&
    (view.amDrawer ? (
      <div className="draw-turn-pane mine" data-draw-turn="mine">
        <span className="draw-turn-card">
          {av(view.drawer, 'lg')}
          <b>내 차례!</b>
          <span className="draw-reveal-kw">{view.keyword}</span>
        </span>
      </div>
    ) : (
      <div className="draw-turn-pane other" data-draw-turn="other">
        <span className="draw-turn-pill">
          {/* ★★★ R145 E1 — 정해진 문장은 한 줄 · 판 안: 닉네임이 길면 닉네임만 … 로 줄인다("차례!"는 안 잘림) */}
          {av(view.drawer, 'xs')}
          <b className="draw-turn-name" style={{ color: colorOf(view.drawer) }}>
            {nameOf(view.drawer)}
          </b>
          <span className="draw-turn-tail">차례!</span>
        </span>
      </div>
    ));

  // ★★★ R179 — 도담: 첫 획을 기다리는 동안 · 알아챈 순간(2.5초)
  const [noticedAt, setNoticedAt] = useState(0);
  const wasNoticed = useRef(view.botNoticed ?? false);
  useEffect(() => {
    if (view.botNoticed && !wasNoticed.current) setNoticedAt(Date.now());
    wasNoticed.current = view.botNoticed ?? false;
  }, [view.botNoticed, view.round]);
  const botPane =
    view.phase !== 'draw' || turnAlert ? null : view.botNoticed && Date.now() - noticedAt < 2500 ? (
      <div className="draw-turn-pane other" data-draw-bot-noticed>
        <span className="draw-turn-pill">
          {av(BOT_ID, 'xs')} <span><b style={{ color: colorOf(BOT_ID) }}>{BOT_NAME}</b>이 정답을 알아챘다!</span>
        </span>
      </div>
    ) : view.drawer === BOT_ID && ops.current.length === 0 ? (
      <div className="draw-turn-pane other" data-draw-bot-thinking>
        <span className="draw-turn-pill">
          {av(BOT_ID, 'xs')} <span><b style={{ color: colorOf(BOT_ID) }}>{BOT_NAME}</b>이 그림을 떠올리는 중</span>
        </span>
      </div>
    ) : null;

  // 솔로 — 시간이 다 된 뒤 판정이 오기까지 도구 줄은 그대로(그림판 크기가 두 번 바뀌지 않게)
  const drawerSide = solo ? view.phase === 'draw' : canDraw;
  const cardClass = ['card', 'draw-card', `draw-${view.phase}`, compact ? 'draw-compact' : '', drawerSide ? 'giver' : 'guesser'].filter(Boolean).join(' ');
  return (
    <section ref={card} className={cardClass} data-draw-phase={view.phase} data-draw-solved={view.solved.length} data-draw-compact={compact ? '1' : undefined} aria-live="polite">
      <header ref={headRef} className={['draw-head', hintInHead ? 'with-hint' : '', !hintInHead && !compact && rerollTier >= 1 && rerollOn ? 'notag' : ''].filter(Boolean).join(' ')}>
        <span className="draw-head-l">
          {!compact && !solo && <span className="mg-badge draw-badge">캐치마인드</span>}
          {!solo && (
            <span className="mono draw-round">
              {view.round} / {view.rounds}
            </span>
          )}
          {!compact && !solo && view.amDrawer && view.phase === 'draw' && <span className="draw-mine-chip">내 차례</span>}
        </span>
        <span className="draw-head-c">{center}</span>
        {hintInHead && hintBand}
        <span className="draw-head-r">
          {!compact && canDraw && !solo && (
            <button type="button" className="ghost tiny draw-giveup" data-draw-giveup-btn data-draw-head-btn title="이 그림을 포기하고 다음 사람에게(점수 없음)" onClick={() => setGiveUpOpen(true)}>
              <Icon icon={Flag} /> 포기
            </button>
          )}
          {solo && <span className="dsolo-clock">{solo.tag}{solo.clock !== null && <PlayClock sec={solo.clock} urgent={left <= 5 && left > 0 && view.phase === 'draw'} game="drawsolo" data-draw-left={left} />}</span>}
          {!solo && <PlayClock sec={left} urgent={left <= 5 && left > 0 && view.phase === 'draw'} game="draw" data-draw-left={left} />}
        </span>
      </header>
      {/* ★★★ R142 E4 (찬종 12-06 "타이머가 위에도 있고 아래에도 있다 → 하나만") — 머리 줄의 남은 초만 남기고 그 아래 줄어드는 막대는 뺐다 */}
      {solo ? solo.band : !hintInHead && hintBand}
      <div className="draw-wrap" ref={wrap} style={side > 0 ? { width: side, height: side } : undefined} data-zoom={Math.round(zoom.s * 100)}>
        <canvas
          ref={canvas}
          className={canDraw ? `draw-canvas can tool-${tool}` : 'draw-canvas'}
          style={side > 0 ? { width: side, height: side, transform: zoom.s !== 1 ? `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.s})` : undefined } : undefined}
          data-draw-canvas
          data-side={side}
          data-strokes={ops.current.length}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onPointerLeave={(e) => e.buttons === 0 && e.pointerType !== 'touch' && (!cur.current || cur.current.by === e.pointerType) && up() /* ★ R171 — 펜으로 긋는 동안 가만히 있던 마우스의 나감이 선을 끊지 않게 */}
        />
        {zoomable && zoom.s > 1.001 && (
          <>
            <span className="draw-zoom-badge" data-draw-zoom-badge>
              {Math.round(zoom.s * 100)}%{zoom.s >= 3.99 ? <small> 최대</small> : null}
            </span>
            <button type="button" className="draw-zoom-reset" data-draw-zoom-reset onClick={() => setZoom({ s: 1, x: 0, y: 0 })}>
              <Icon icon={Minimize2} /> 원래대로
            </button>
          </>
        )}
        {compact && !tabLand && !phoneKb && bubbles.length > 0 && view.phase === 'draw' && (
          <div className={drawerSide ? 'draw-bubbles top' : 'draw-bubbles'} aria-live="polite" data-draw-bubbles={bubbles.length} onClick={drawerSide ? undefined : onBubbles}>
            {bubbles.slice(vfitLow ? -2 : drawerSide ? -3 : -4).map((b) => (
              <DrawBubble key={b.id} b={b} />
            ))}
          </div>
        )}
        {showRerollNote && view.phase === 'draw' && (
          <div className="draw-turn-pane other" data-draw-reroll-note>
            <span className="draw-turn-pill">
              {av(view.drawer, 'xs')} <b style={{ color: colorOf(view.drawer) }}>{nameOf(view.drawer)}</b> 제시어 바꿈
            </span>
          </div>
        )}
        {turnPane}
        {botPane}
        {revealPane}
      </div>
      {drawerSide && (
        <div className={compact ? 'draw-toolrow compact' : 'draw-toolrow'} data-draw-tools data-tool={tool} data-compact={compact ? '1' : undefined} onClick={() => { if (canDraw) dropKbForBoard(); }}>
          {toolBtn('pen')}
          {toolBtn('eraser')}
          {!compact && toolBtn('fill')}
          {!compact && pickBtn()}
          {sep('s1')}
          {colorDot}
          {compact ? (
            <button
              type="button"
              className={widthOpen ? 'draw-tool draw-ico draw-width-btn open' : 'draw-tool draw-ico draw-width-btn'}
              data-draw-width-btn={DRAW_WIDTH_STEPS[widthIdx]}
              aria-label={`${tool === 'eraser' ? '지우개' : '펜'} 굵기 — 지금 ${DRAW_WIDTH_STEPS[widthIdx]}`}
              aria-expanded={widthOpen}
              title="굵기"
              onClick={() => {
                const o = !widthOpen;
                closePal();
                setWidthOpen(o);
              }}
            >
              {widthDot(DRAW_WIDTH_STEPS[widthIdx]!)}
            </button>
          ) : (
            <>
              {sep('s2')}
              {widths}
            </>
          )}
          {sep('s3')}
          {undoBtn}
          {!compact && redoBtn()}
          {!compact && clearBtn()}
          {compact && (
            <button type="button" className="draw-tool draw-ico draw-more-btn" data-draw-more-btn aria-label={`도구 더 보기 — 채우기 · 색 뽑기 · 다시 실행 · 모두 지우기${solo ? '' : ' · 이 그림 포기'}`} aria-expanded={moreOpen2} title="더 보기" onClick={() => { closePal(); setMoreOpen2((o) => !o); }}>
              <Icon icon={Ellipsis} />
            </button>
          )}
          {colorPop}
          {compact && widthOpen && (
            <div className="draw-color-pop draw-width-pop" data-draw-width-pop role="dialog" aria-label="굵기">
              {widths}
            </div>
          )}
        </div>
      )}
      {solo?.foot}
      {compact && moreOpen2 && canDraw && (
        <Sheet id="draw-more" className="modal draw-more-sheet" title="" label="도구 더 보기" bare onClose={() => setMoreOpen2(false)} data={{ drawMore: '1' }}>
          <div className="draw-more-grid" data-draw-more-pop>
            {toolBtn('fill', true)}
            {pickBtn(true)}
            {redoBtn(true)}
            {clearBtn(true)}
          </div>
          {!solo && (
            <button
              type="button"
              className="ghost draw-giveup-wide"
              data-draw-giveup-btn
              onClick={() => {
                setMoreOpen2(false);
                setGiveUpOpen(true);
              }}
            >
              <Icon icon={Flag} /> 이 그림 포기
            </button>
          )}
        </Sheet>
      )}
      {phoneHead && giveOpen && view.amDrawer && view.phase === 'draw' && (
        <Sheet id="draw-hint-give" className="modal draw-hint-sheet" title="힌트 주기" onClose={() => setGiveOpen(false)} data={{ drawHintGive: '1' }}>
          <div className="draw-hintband giver" data-draw-hints={DRAW_HINT_KINDS.filter((k) => view.hints[k]).join(',')}>
            {DRAW_HINT_KINDS.map((k) => {
              const used = !view.hintsLeft.includes(k);
              const blocked = used && !view.hints[k];
              return (
                <button key={k} type="button" className={used ? 'draw-hint-btn used' : 'draw-hint-btn'} data-draw-hint-btn={k} data-draw-hint-blocked={blocked ? '1' : undefined} disabled={used} title={blocked ? '초성에 글자 수가 이미 보여요' : used ? '이미 줬어요' : `${DRAW_HINT_LABEL[k]} 주기`} onClick={() => { socket.emit('draw.hint', { kind: k }); setGiveOpen(false); }}>
                  <Icon icon={used && !blocked ? Check : Lightbulb} /> {DRAW_HINT_LABEL[k]}
                </button>
              );
            })}
          </div>
          <button type="button" className="ghost draw-giveup-wide" onClick={() => setGiveOpen(false)}>
            닫기
          </button>
        </Sheet>
      )}
      {kwFullOpen && view.keyword && (
        <Sheet id="draw-kw-full" className="modal draw-hint-sheet" title="제시어" onClose={() => setKwFullOpen(false)} data={{ drawKwFull: '1' }}>
          <div className="draw-hint-full">
            <span className="draw-reveal-kw">{view.keyword}</span>
          </div>
          <button type="button" className="ghost draw-giveup-wide" onClick={() => setKwFullOpen(false)}>
            닫기
          </button>
        </Sheet>
      )}
      {compact && hintOpen && (
        <Sheet id="draw-hint" className="modal draw-hint-sheet" title="힌트" onClose={() => setHintOpen(false)} data={{ drawHintSheet: '1' }}>
          <div className="draw-hint-full">
            {topicChip}
            {boxes(true)}
            {initials && <HintTagChips tags={view.hints.initialTags} />}
          </div>
          <button type="button" className="ghost draw-giveup-wide" onClick={() => setHintOpen(false)}>
            닫기
          </button>
        </Sheet>
      )}
      {rerollAsk && view.phase === 'draw' && view.amDrawer && (
        <ConfirmModal
          kind="draw-reroll"
          title={rerollCost > 0 ? `${rerollCost}P를 써서 제시어를 바꿀까요?` : '제시어를 바꿀까요?'}
          note={
            <>
              <span className="line">{ops.current.length > 0 ? `그림은 지워져요 (남은 횟수 ${rerollCount})` : `남은 횟수 ${rerollCount}`}</span>
              {!rerollGuest && <span className="line draw-reroll-steps">{DRAW_REROLL_STEPS}</span>}
            </>
          }
          actions={[
            {
              label: rerollCost > 0 ? `바꾸기 ${rerollCost}P` : '바꾸기',
              tone: 'calm',
              onClick: () => {
                setRerollAsk(false);
                doReroll();
              },
            },
          ]}
          onCancel={() => setRerollAsk(false)}
        />
      )}
      {giveUpOpen && view.phase === 'draw' && view.amDrawer && (
        <ConfirmModal
          kind="draw-giveup"
          title="이 그림을 포기할까요?"
          note="점수 없이 정답을 공개하고 다음 사람에게 넘어가요"
          actions={[
            {
              label: '포기',
              tone: 'danger', // ★★★ R146 B
              onClick: () => {
                setGiveUpOpen(false);
                socket.emit('draw.giveUp', {});
              },
            },
          ]}
          onCancel={() => setGiveUpOpen(false)}
        />
      )}
    </section>
  );
}
