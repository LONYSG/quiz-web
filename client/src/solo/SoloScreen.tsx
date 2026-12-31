// =============================================================================
// ★★★ R118 (docs/24 4절 · 5-4 · R114 시안 "솔로 진행 안 A" · 솔로 시작 · 끝 · 띠 받는 순간) — 혼자 하기 화면
//
//   시작: 내 띠(누르면 단계표) · 최고 · 규칙 세 줄 · ★ R123 아이템 고르기(값 = shared SOLO_ITEMS · R127 1 · 5 · 10P · 0~3개 · 포인트 버는 법 한 줄) · [시작]
//   진행(안 A): 목숨 · 맞힌 개수 / 문제 카드 / 입력칸 하나 / ★ R123 아이템 줄(Alt+1 · 2 · 3)
//   ★★ R123 (찬종 "템포가 너무 빨라서 지친다 · 숨 고르기") — 문제마다 정답 + 해설 → 점 셋 카운트(영상 nextCount 와 같다 — 1초에 하나 · 똑) → 다음.
//     해설 중 Enter(모바일 탭)면 바로 카운트로. 틀린 답은 보낸 순간 입력칸이 흔들리고 짧은 부저(시간 안이면 다시 친다).
//   끝: 기록 크게 · 최고 · 띠 · 얻은 포인트 · 쓴 아이템 · 틀린 문제(질문 짧게 + 정답) · [로비] [다시] — ★ R123 스크롤 없이 한 화면
//   띠 받는 순간: 끝 화면 위 짧은 그림 + 소리 하나 + "+40P"
//   ★ 앱 CSS · 지금 부품만 — 새 값은 R118 · R123 블록의 배치뿐.
//   ★ 화면을 벗어나면(visibilitychange · blur) 그 문제는 실패(4-5) — 시작 화면에 미리 알린다.
//   ★★ R123 B1 — 로비가 이미 들고 있는 내 기록(initialMe)으로 첫 그림부터 다 그린다 · 새로 받기는 판이 끝난 뒤 조용히.
//   ★★ R124 (찬종 "답 처리가 너무 느려" · "카운트다운 후에 시작" · "끝난 뒤 문제가 ... 로 생략") —
//     [시작] = 곧바로 3 · 2 · 1(같이 하기의 Countdown 부품 · tick 소리) → 첫 문제 · 분명히 틀린 답은 서버를 기다리지 않고 곧바로 흔든다 ·
//     끝 화면 틀린 문제 = 질문 · 정답 · 해설 전부(말줄임 없음 · 줄바꿈)
// =============================================================================

import HintTagChips from '../HintTagChips.js';
import NextDots from '../NextDots.js';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Socket } from 'socket.io-client';
import { createPortal } from 'react-dom';
import { ArrowRight, ChevronLeft, Crown, Eye, Heart, Home, Lightbulb, Lock, Minus, Pause, Play, Plus, RotateCcw, Send, SkipForward, TrendingUp, Type } from 'lucide-react';
import {
  BELT_COLORS,
  BELT_NAMES,
  BELT_ROMAN,
  BELT_STARTS,
  SOLO,
  SOLO_ITEMS,
  SOLO_POINTS_PER_CORRECT,
  SOLO_ITEM_MAX,
  SOLO_PAUSE_KEY,
  SOLO_GIVEUP_ARM_MS,
  SOLO_GIVEUP_KEY,
  SOLO_ROYAL_LABEL,
  SOLO_ROYAL_MIN_COLOR,
  NO_SOLO_ITEMS,
  BELT_BARE_TIP,
  beltColorOf,
  beltIsBare,
  beltLabel,
  soloItemsCost,
  soloRoyalFor,
  type SoloEndView,
  type SoloItemCounts,
  type SoloItemKind,
  type SoloMeView,
} from '@quiz/shared';
import type { LucideIcon } from 'lucide-react';
import ConfirmModal from '../ConfirmModal.js';
import Countdown from '../Countdown.js';
import Icon from '../Icon.js';
import Notice from '../Notice.js';
import PopupClose from '../PopupClose.js';
import QuestionText from '../QuestionText.js';
import { PictureText } from '../Emoji.js';
import type { PointBalance } from '../api.js';
import { MINE, loadPoints, warmPoints } from '../mine.js';
import { openInfo } from '../InfoHost.js';
import { useWarm } from '../warm.js';
import { sfx } from '../sound.js';
import { siteInfo } from '../site.js';
import { useShortcuts } from '../shortcuts.js';
import { isMobileUi } from '../uiMode.js';
import { BeltOf } from '../gongbang/Belt.js';
import { GuestResultLine } from '../GuestBits.js';
import { gateIfGuest, useIsGuest } from '../guest.js';
import { fetchSoloMe, useSolo } from './useSolo.js';
import SkipButton from '../SkipButton.js';
import GradeDots from '../GradeDots.js';
import { VideoBadge, VideoBurst, VideoLine } from '../VideoBits.js';
import { PlayClock } from '../PlayClock.js';
import { QReportButton } from '../AppReport.js';
import { isReportOpen } from '../reportGuard.js';

/** ★★★ R161 4-3 — PC 는 초점을 잃은 채 이만큼 넘게 이어져야 벗어남(검색하고 돌아오기는 2초 안에 못 한다) */
const SOLO_BLUR_GRACE_MS = 2000;
import { useViewportFit } from '../viewportFit.js';

interface Props {
  socket: Socket;
  serverNow: () => number;
  /** 도는 판을 이어받으며 열었다(새로 고침 · 새 탭) */
  resume: boolean;
  onClose: () => void;
  /** ★ R123 B1 — 로비가 들고 있는 내 기록(있으면 첫 그림부터 다 그린다) · 새로 받은 값을 로비에도 돌려준다 */
  initialMe?: SoloMeView | null;
  onMe?: (m: SoloMeView) => void;
  /** ★★★ R181 — 시작 화면 머리 줄: 제목 자리의 퀴즈 / 그림왕 고르기 */
  tabs?: ReactNode;
}

const ITEM_ICON: Record<SoloItemKind, LucideIcon> = { hint: Lightbulb, initial: Type, skip: SkipForward };
/** 아이템 고르기 — 판마다 남겨 둔다(다시 할 때 같은 것) */
let lastPick: SoloItemCounts = { ...NO_SOLO_ITEMS };
/** ★★ R129 — "왕도는 있다" 켬/끔도 판마다 남겨 둔다 */
let lastRoyal = false;
// ★★★ R169 — 다른 계정으로 바뀌면 고른 것을 잊는다(손님은 아이템을 못 산다 — 앞 계정이 고른 채면 시작이 막힌다)
if (typeof window !== 'undefined') window.addEventListener('qw:account-changed', () => {
  lastPick = { ...NO_SOLO_ITEMS };
  lastRoyal = false;
});

function Lives({ n }: { n: number }) {
  return (
    <span className="solo-lives" aria-label={`목숨 ${n}`} data-lives={n}>
      {Array.from({ length: SOLO.LIVES }, (_, i) => (
        <span key={i} className={i < n ? 'on' : 'off'}>
          <Icon icon={Heart} fill="currentColor" />
        </span>
      ))}
    </span>
  );
}

/** 띠 한 줄(크게) — 시작 · 끝 화면 · ★ R123 onOpen 이면 누르는 단추(단계표) */
function BeltLine({ step, bare, sub, onOpen }: { step: number | null; bare: boolean; sub: string; onOpen?: () => void }) {
  const body = (
    <>
      <BeltOf step={step} width={64} bare={bare} />
      <div>
        <b>{beltLabel(step)}</b>
        <small className="dim">{sub}</small>
      </div>
    </>
  );
  return onOpen ? (
    <button type="button" className="solo-belt solo-belt-btn" data-solo-belt={step ?? 'none'} data-belt-table-open onClick={onOpen}>
      {body}
    </button>
  ) : (
    <div className="solo-belt" data-solo-belt={step ?? 'none'}>
      {body}
    </div>
  );
}

/** ★★★ R135 C-1 — 끝 화면 띠 한 줄(띠 그림 · 이름 ……… 다음 단계까지) · 누르면 단계표 */
function BeltStrip({ step, bare, sub, onOpen }: { step: number | null; bare: boolean; sub: string; onOpen?: () => void }) {
  const body = (
    <>
      <BeltOf step={step} width={44} bare={bare} />
      <b className="solo-strip-name">{beltLabel(step)}</b>
      <small className="dim solo-strip-sub">{sub}</small>
    </>
  );
  return onOpen ? (
    <button type="button" className="solo-strip" data-solo-belt={step ?? 'none'} data-belt-table-open onClick={onOpen}>
      {body}
    </button>
  ) : (
    <div className="solo-strip" data-solo-belt={step ?? 'none'}>
      {body}
    </div>
  );
}

/** ★★★ R135 C-2 — 받은 포인트 내역 창(줄마다 이름 — 값 · 맨 아래 합) */
function PointsPop({ rows, total, onClose }: { rows: { k: string; name: string; val: string; yt?: number; royal?: number }[]; total: number; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);
  return createPortal(
    <div
      className="modal-back popup-back"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal solo-pts-pop" role="dialog" aria-label="받은 포인트" data-solo-pts-pop>
        <div className="pop-head">
          <p className="pop-title">받은 포인트</p>
          <PopupClose onClose={onClose} />
        </div>
        <div className="kv-list">
          {rows.map((r) => (
            <p key={r.k} className="kv-row" data-solo-pts-row={r.k} data-solo-earned-yt={r.yt} data-solo-royal-end={r.royal}>
              <span className="kv-name">{r.name}</span>
              <span className={`kv-val mono${r.k === 'yt' ? ' solo-pts-yt' : ''}`}>{r.val}</span>
            </p>
          ))}
          <p className="kv-row kv-total" data-solo-pts-row="total">
            <span className="kv-name">합계</span>
            <span className="kv-val mono">+{total}P</span>
          </p>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function nextText(next: { step: number; need: number } | null | undefined): string {
  if (!next) return '가장 높은 단계예요';
  if (next.step === 0) return '한 판이면 화이트벨트';
  const color = beltColorOf(next.step) !== beltColorOf(next.step - 1);
  return `${color ? '다음 띠' : '다음 단계'}까지 ${next.need}문제`;
}

/** ★★ R123 B3 — 띠 단계표(띠 다섯 × 숫자 다섯 · 칸마다 필요한 최고 기록 · 내 칸 · 다음 칸까지) — 스크롤 없이 한 화면 */
function BeltTable({ me, onClose }: { me: SoloMeView; onClose: () => void }) {
  const mine = me.belt ?? null;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);
  return createPortal(
    <div
      className="modal-back popup-back"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal belt-table-pop" role="dialog" aria-label="띠 단계" data-belt-table>
        <div className="pop-head">
          <p className="pop-title">띠 단계</p>
          <PopupClose onClose={onClose} />
        </div>
        <div className="belt-table" role="table">
          {BELT_COLORS.map((color, ci) => (
            <div key={color} className="belt-row" role="row">
              <span className="belt-row-name" role="rowheader">
                {BELT_NAMES[color].replace('벨트', '')}
              </span>
              {BELT_ROMAN.map((r, di) => {
                const step = ci * 5 + di;
                const on = mine === step;
                const got = mine !== null && step <= mine;
                return (
                  <span key={r} role="cell" className={`belt-cell${on ? ' mine' : ''}${got ? ' got' : ''}`} data-belt-cell={step} aria-label={`${BELT_NAMES[color]} ${r} 최고 ${BELT_STARTS[step]}문제`}>
                    <BeltOf step={step} width={30} bare={beltIsBare(step, me.bareStep)} />
                    <small className="mono">{BELT_STARTS[step]}</small>
                  </span>
                );
              })}
            </div>
          ))}
        </div>
        <p className="belt-table-foot">
          <span>
            지금 <b>{beltLabel(mine)}</b>
          </span>
          <span className="dim">{nextText(me.next)}</span>
        </p>
        <p className="dim belt-table-note">숫자는 그 칸에 필요한 최고 기록이에요<br />금실이 있으면 {BELT_BARE_TIP}예요</p>
      </div>
    </div>,
    document.body,
  );
}

export default function SoloScreen({ socket, serverNow, resume, onClose, initialMe = null, onMe, tabs }: Props) {
  const { s, start, answer, away, quit, item, giveup, next, reset, pause, resumePaused } = useSolo(socket, resume, serverNow);
  const belt = siteInfo().belt;
  const guest = useIsGuest();
  const [me, setMe] = useState<SoloMeView | null>(initialMe);
  const [draft, setDraft] = useState('');
  const [quitOpen, setQuitOpen] = useState(false);
  const [ptsOpen, setPtsOpen] = useState(false);
  const [tableOpen, setTableOpen] = useState(false);
  const [promo, setPromo] = useState<SoloEndView['belt'] | null>(null);
  const [now, setNow] = useState(() => serverNow());
  const [shake, setShake] = useState(false);
  const [pick, setPick] = useState<SoloItemCounts>(() => ({ ...lastPick }));
  const [royalPick, setRoyalPick] = useState(() => lastRoyal);
  // ★★★ R125 B1 — 잔액은 마지막에 안 값(mine)으로 바로 그리고 · 시작 화면 · 끝난 뒤 새로 받는다(쓰는 순간은 서버가 다시 센다)
  const points = useWarm<PointBalance>(MINE.points, loadPoints, false)?.balance ?? null;
  /** 마지막 문제의 해설을 다 봤다(Enter · 시간) — 그 뒤 끝 화면 */
  const [endSeen, setEndSeen] = useState(false);
  /** 이번 판에 아이템을 샀나 */
  const [bought, setBought] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const mobile = isMobileUi();
  // ★★★ R146 A4 — 키보드가 떴거나 낮은 화면이면 방과 같은 맞춤(보이는 영역에 딱 맞음 · viewportFit.ts 한 길)
  const vfit = useViewportFit();

  // ★ R123 B1 — 내 기록은 판이 끝난 뒤에만 다시 받는다(시작 화면은 로비의 값으로 이미 다 그려져 있다) · 처음 값이 없으면 그때만 받는다
  useEffect(() => {
    if (s.phase !== 'end' && !(s.phase === 'start' && me === null)) return;
    let live = true;
    void fetchSoloMe().then((m) => {
      if (!live || !m) return;
      setMe(m);
      onMe?.(m);
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.phase]);
  // 내 포인트(아이템 고르기) — 시작 화면에서 · 끝난 뒤(값이 바뀌었다)
  useEffect(() => {
    if (s.phase !== 'start' && s.phase !== 'end') return;
    void warmPoints();
  }, [s.phase]);

  // 남은 시간 · 해설 · 카운트 — 100ms 마다(보여 주기만 · 마감은 서버)
  useEffect(() => {
    if (s.phase !== 'play' && s.phase !== 'end' && s.phase !== 'starting') return;
    const id = window.setInterval(() => setNow(serverNow()), 100);
    return () => window.clearInterval(id);
  }, [s.phase, serverNow]);

  // 새 문제 — 입력칸 비우고 포커스 유지(휴대폰 키보드가 내려가지 않게)
  const qn = s.q?.n ?? 0;
  useEffect(() => {
    if (!qn) return;
    setDraft('');
    sfx('question');
    inputRef.current?.focus({ preventScroll: true });
  }, [qn]);
  // 결과 소리
  const lastKey = s.last ? `${s.last.n}:${s.last.end}` : '';
  useEffect(() => {
    if (!s.last) return;
    // ★★★ R128 — 기출 맞힘은 한 음 더(yt)
    sfx(s.last.ok ? (s.q?.video ? 'yt' : 'correct') : s.last.end === 'skip' ? 'skip' : 'timeout');
    setEndSeen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastKey]);
  // ★ R123 — 틀린 답 즉시: 입력칸 흔들림 + 짧은 부저
  useEffect(() => {
    if (!s.wrongSeq) return undefined;
    sfx('mg-foul');
    setShake(false);
    const raf = window.requestAnimationFrame(() => setShake(true));
    const id = window.setTimeout(() => setShake(false), 360);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(id);
    };
  }, [s.wrongSeq]);
  // ★ R123 — 점 카운트 소리(영상 nextCount — 1초에 하나 · 똑)
  const countAt = s.last?.countAt ?? null;
  const dots = countAt !== null && now >= countAt ? Math.min(3, Math.floor((now - countAt) / 1000) + 1) : 0;
  const dotsRef = useRef(0);
  useEffect(() => {
    if (dots > dotsRef.current && dots >= 1) sfx('nextCount');
    dotsRef.current = dots;
  }, [dots]);
  // ★★ R124 — 시작 카운트다운 소리(같이 하기와 같은 tick · 1초에 하나)
  const countEndsAt = s.q === null && s.phase !== 'end' ? s.countEndsAt : null;
  const startSec = countEndsAt !== null ? Math.max(0, Math.ceil((countEndsAt - now) / 1000)) : 0;
  useEffect(() => {
    if (startSec > 0) sfx('tick');
  }, [startSec]);
  // 마지막 문제(목숨 0): 해설 시간이 끝나면 끝 화면
  const explainUntil = s.last?.explainUntil ?? 0;
  const finalExplain = s.phase === 'end' && s.last !== null && s.last.nextAt === null && !endSeen;
  useEffect(() => {
    if (finalExplain && now >= explainUntil) setEndSeen(true);
  }, [finalExplain, now, explainUntil]);
  // 끝 — 띠가 올랐으면 그 순간(해설을 다 본 뒤)
  const showEnd = s.phase === 'end' && s.end !== null && !finalExplain;
  useEffect(() => {
    if (!showEnd || !s.end?.belt?.change) return;
    setPromo(s.end.belt);
    sfx('mg-final');
    const id = window.setTimeout(() => setPromo(null), 2600);
    return () => window.clearTimeout(id);
  }, [showEnd, s.end]);

  // 화면을 벗어나면 그 문제는 실패(4-5)
  // ★★★ R161 4-3(찬종 12-19 gidp 기록 "화면을 벗어난 적이 없는데 스킵") — 원인: 창 blur 한 번에 바로 벗어남이었다.
  //   Alt+1~3(아이템)을 누르고 Alt 를 떼면 윈도 크롬 · 엣지가 브라우저 메뉴로 초점을 옮겨 blur 가 났다(R161 재현 장치로 잰 것).
  //   → ⓐ Alt 를 떼도 메뉴로 안 감(chatFocus.installAltMenuGuard) ⓑ PC 는 blur 만으로 실패시키지 않는다 — 탭이 실제로 가려졌거나(hidden)
  //     초점을 잃은 채 2초가 넘을 때만(그 사이 돌아오면 답 칸 초점 복구 · 시간은 그대로 흐름) ⓒ 까닭(hidden / blur 지속 · 직전 키)을 서버 기록에.
  //   휴대폰은 지금 규칙 그대로(다른 앱으로 가면 hidden · blur 도 그대로 바로).
  const active = s.phase === 'play' && s.q !== null && s.last === null;
  useEffect(() => {
    if (!active || !s.q) return;
    const n = s.q.n;
    let lastKey = '';
    let blurT = 0;
    const onKey = (e: KeyboardEvent) => {
      lastKey = [e.altKey && e.key !== 'Alt' ? 'Alt+' : '', e.ctrlKey && e.key !== 'Control' ? 'Ctrl+' : '', e.key.length === 1 ? 'char' : e.key].join('');
    };
    const onVis = () => {
      if (document.visibilityState === 'hidden') away(n, 'hidden', lastKey);
    };
    const onBlur = () => {
      if (isMobileUi()) return away(n, 'blur', lastKey);
      window.clearTimeout(blurT);
      blurT = window.setTimeout(() => {
        if (!document.hasFocus()) away(n, 'blur2s', lastKey);
      }, SOLO_BLUR_GRACE_MS);
    };
    const onFocus = () => {
      window.clearTimeout(blurT);
      window.setTimeout(() => document.querySelector<HTMLInputElement>('[data-solo-input]')?.focus({ preventScroll: true }), 0);
    };
    document.addEventListener('visibilitychange', onVis);
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearTimeout(blurT);
      document.removeEventListener('visibilitychange', onVis);
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
    };
  }, [active, s.q, away]);

  // ★★★ R161 1-3 — PC 혼자 하기: 화면 안 누름은 답 칸 초점을 빼앗지 않는다(문제 글 · 목숨 줄 · 아이템 칸을 누르면 초점이 body 로 떨어져
  //   그다음 친 답이 아무 데도 안 들어갔다 — R161 재현 장치 os-board). 글 치는 칸 · 링크는 그대로 · 단추의 click 은 그대로.
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (isMobileUi() || e.button !== 0) return;
      const t = e.target as HTMLElement | null;
      if (!t || !t.closest('.solo-screen')) return;
      const a = document.activeElement as HTMLElement | null;
      if (!a || !a.matches('[data-solo-input]')) return;
      if (t.closest('input, textarea, [contenteditable="true"], select, label, a[href], [data-own-focus]')) return;
      e.preventDefault();
    };
    document.addEventListener('mousedown', onDown, true);
    return () => document.removeEventListener('mousedown', onDown, true);
  }, []);

  // ★★★ R128 D — 해설 단계(정답 + 해설 · 점 카운트 · 다음 문제 전)에서만 멈출 수 있다 · 멈춘 판 = last.pausedAt
  // ★★★ R168 — 또는 서버가 꺼져 문제 앞에서 멈춘 판(s.held · 해설 화면 없음)
  const pausedAt = s.last?.pausedAt ?? s.held?.pausedAt ?? null;
  const canPause = s.phase === 'play' && s.last !== null && s.last.nextAt !== null && pausedAt === null;
  const lastN = s.last?.n ?? 0;
  const [pauseSent, setPauseSent] = useState(0);
  useEffect(() => {
    if (!pauseSent) return undefined;
    const id = window.setTimeout(() => setPauseSent(0), 1500);
    return () => window.clearTimeout(id);
  }, [pauseSent]);
  const doPause = (why: 'button' | 'away' | 'link') => {
    if (!canPause || !lastN || pauseSent === lastN) return;
    setPauseSent(lastN);
    pause(lastN, why);
  };
  const pauseRef = useRef(doPause);
  pauseRef.current = doPause;
  // 화면 밖으로 나가면(탭 가림 · 초점 잃음 · 유튜브 새 탭 · 다른 앱) 저절로 멈춘다 — 문제 중에는 지금 그대로(그 문제는 실패)
  useEffect(() => {
    if (!canPause) return undefined;
    const onVis = () => {
      if (document.visibilityState === 'hidden') pauseRef.current('away');
    };
    const onBlur = () => pauseRef.current('away');
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('blur', onBlur);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('blur', onBlur);
    };
  }, [canPause, lastN]);
  useShortcuts([{ combo: SOLO_PAUSE_KEY, fkey: null, label: '일시정지', when: canPause, run: () => doPause('button'), hideInList: true }]);

  // 해설 중인가(카운트 전) — 모바일 탭이면 바로 카운트로(R123 그대로)
  const explaining = s.last !== null && (countAt === null ? finalExplain : now < countAt);
  const skipExplain = () => {
    if (!s.last) return;
    if (s.phase === 'end') setEndSeen(true);
    else if (countAt !== null && now < countAt) next(s.last.n);
  };
  // ★★ R126 — [다음 문제] 버튼 · PC Enter: 남은 해설 + 점 카운트를 건너뛰고 곧바로 다음 문제(마지막 문제면 곧바로 끝 화면)
  //   해설이 뜬 때부터 다음 문제가 올 때까지 보이고 눌린다 · 한 번 보내면 답이 올 때까지 다시 안 보낸다(1.5초 뒤 풀림 — 서버가 아직 판정 전이었을 때)
  const showNextBtn = s.held !== null || (s.last !== null && (s.last.nextAt !== null ? s.phase === 'play' : finalExplain));
  const [skipSent, setSkipSent] = useState(0);
  useEffect(() => {
    if (!skipSent) return undefined;
    const id = window.setTimeout(() => setSkipSent(0), 1500);
    return () => window.clearTimeout(id);
  }, [skipSent]);
  const skipNow = () => {
    if (s.held) {
      if (skipSent === s.held.n) return;
      setSkipSent(s.held.n);
      resumePaused();
      return;
    }
    if (!s.last) return;
    if (s.phase === 'end') {
      setEndSeen(true);
      return;
    }
    if (s.last.nextAt === null || skipSent === s.last.n) return;
    setSkipSent(s.last.n);
    // ★★★ R128 D-3 — 멈춘 판이면 이어 하기(3 · 2 · 1 뒤 새 문제 — 서버가 정한다)
    if (s.last.pausedAt) resumePaused();
    else next(s.last.n, true);
  };

  // ★ R123 — 해설 중 Enter 는 입력칸에 초점이 없어도 먹는다(문서 전체 · 입력칸의 Enter 는 입력칸이 처리)
  //   ★ R126 — 점 카운트 중에도 먹는다 · 키 반복(e.repeat)은 받지 않는다(정답을 맞힌 그 Enter 를 누르고 있어도 해설을 넘기지 않는다)
  const skipRef = useRef(skipNow);
  skipRef.current = skipNow;
  useEffect(() => {
    if (!showNextBtn) return undefined;
    const onKey = (e: KeyboardEvent) => {
      // ★★★ R172 — 제보 창에서 친 Enter 는 판을 넘기지 않는다
      if (e.key !== 'Enter' || isReportOpen() || e.isComposing || e.repeat || (e.target as HTMLElement | null)?.matches?.('[data-solo-input]')) return;
      e.preventDefault();
      skipRef.current();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [showNextBtn]);

  const send = () => {
    const t = draft.trim();
    if (!t || !active || !s.q) return;
    answer(s.q, t);
    setDraft('');
  };

  // ★ R123 — 아이템(판 중) · 단축키 Alt+1 · 2 · 3(입력 중에도 · 모바일 화면에서도 작동 · 안내는 PC 에서만)
  const q = s.q;
  const left = q?.items ?? NO_SOLO_ITEMS;
  const usedHere = q?.usedHere ?? [];
  const canItem = (k: SoloItemKind) => active && left[k] > 0 && (k === 'skip' || !usedHere.includes(k)) && (k !== 'hint' || q?.hasHint !== false);
  const fireItem = (k: SoloItemKind) => {
    if (!q || !canItem(k)) return;
    item(q.n, k);
    inputRef.current?.focus({ preventScroll: true });
  };
  // 산 것이 있는 판만 아이템 줄(이어받은 판은 남은 개수로)
  const anyBought = s.phase === 'play' && (bought || left.hint + left.initial + left.skip > 0);
  useShortcuts(
    SOLO_ITEMS.map((it) => ({ combo: `Alt+${it.key}`, fkey: null, label: it.label, when: s.phase === 'play', run: () => fireItem(it.kind), hideInList: true })),
  );

  // ★★★ R139 1-A — 포기(목숨 −1 · 바로 해설) — 실수로 목숨을 잃지 않게 두 번: 처음 누르면 2초 동안 "한 번 더 누르면 포기"(경고 색) · 그 안에 다시 눌러야 된다
  //   창을 띄우지 않는다(시간이 흐르는 판) · 마지막 목숨에서도 같다 · 단축키 = 같이 하기 넘기기와 같은 Alt+S
  const [giveArm, setGiveArm] = useState(0);
  const [giveSent, setGiveSent] = useState(0);
  useEffect(() => {
    if (!giveArm) return undefined;
    const id = window.setTimeout(() => setGiveArm(0), SOLO_GIVEUP_ARM_MS);
    return () => window.clearTimeout(id);
  }, [giveArm]);
  const pressGiveup = () => {
    if (!q || !active || giveSent === q.n) return;
    if (giveArm === q.n) {
      setGiveArm(0);
      setGiveSent(q.n);
      giveup(q.n);
    } else setGiveArm(q.n);
    inputRef.current?.focus({ preventScroll: true });
  };
  useShortcuts([{ combo: SOLO_GIVEUP_KEY, fkey: null, label: '포기', when: active, run: pressGiveup, hideInList: true }]);

  const remain = q ? Math.max(0, q.endsAt - now) : 0;
  const urgent = active && remain <= 3000;
  const sec = Math.ceil(remain / 1000);

  const head = (title: ReactNode, back: (() => void) | null) => (
    <header className="room-head solo-head">
      <div className="room-title">
        {back && (
          <button type="button" className="ghost tiny gb-back" aria-label="뒤로" onClick={back}>
            <Icon icon={ChevronLeft} />
          </button>
        )}
        {typeof title === 'string' ? <h1>{title}</h1> : title}
      </div>
    </header>
  );

  // ── 시작
  if (s.phase === 'start') {
    // ★★ R129 — 왕도는 있다: 내 띠(로비 · /api/solo/me 의 값)로 값 · 출발점 · 잠김(화이트 · 띠 없음) — 서버가 판 시작 때 DB 띠로 다시 정한다
    const royal = belt && me ? soloRoyalFor(me.belt ?? null) : null;
    const royalOn = royal !== null && royalPick;
    const cost = soloItemsCost(pick) + (royalOn ? royal.price : 0);
    const bal = points;
    const after = bal === null ? null : bal - cost;
    const setN = (k: SoloItemKind, d: number) => {
      const nextPick = { ...pick, [k]: Math.max(0, Math.min(SOLO_ITEM_MAX, pick[k] + d)) };
      lastPick = nextPick;
      setPick(nextPick);
    };
    return (
      <div className="solo-screen solo-start" data-solo="start">
        {head(tabs ?? '혼자 하기', onClose)}
        <section className="card solo-me">
          {belt && (
            <BeltLine
              step={me?.belt ?? null}
              bare={beltIsBare(me?.belt, me?.bareStep)}
              sub={
                // ★★★ R162 — 손님: 띠는 가입하면(본인 화면에만 "가입하면 블루벨트 II")
                guest && me && me.guestBelt !== null && me.guestBelt !== undefined
                  ? `최고 ${me.best}문제, 가입하면 ${beltLabel(me.guestBelt)}`
                  : me && me.runs > 0
                    ? `최고 ${me.best}문제, ${nextText(me.next)}`
                    : nextText(me?.next)
              }
              onOpen={me ? () => setTableOpen(true) : undefined}
            />
          )}
          {!belt && <p className="solo-best">최고 기록 <b className="mono">{me?.best ?? 0}</b></p>}
        </section>
        <section className="card solo-rules" aria-label="규칙">
          <p>
            <span className="solo-rule-ic heart"><Icon icon={Heart} fill="currentColor" /></span>
            목숨 셋, 시간 안에 못 맞히면 하나씩 줄어요
          </p>
          <p>
            <span className="solo-rule-ic"><Icon icon={TrendingUp} /></span>
            맞힐수록 어려워져요
          </p>
          <p>
            <span className="solo-rule-ic"><Icon icon={Eye} /></span>
            화면을 벗어나면 그 문제는 실패
          </p>
        </section>
        {/* ★★ R123 B6 — 아이템 고르기(판마다 · 0~3개 · 남은 것은 판이 끝나면 돌려받는다) */}
        <section className="card solo-items-pick" aria-label="아이템" data-solo-items-pick>
          {SOLO_ITEMS.map((it) => {
            const canUp = pick[it.kind] < SOLO_ITEM_MAX && (bal === null || cost + it.price <= bal);
            return (
              <div key={it.kind} className="solo-item-row" data-item-row={it.kind}>
                <span className="solo-rule-ic"><Icon icon={ITEM_ICON[it.kind]} /></span>
                <span className="solo-item-name">
                  <b>{it.label}</b> <small className="dim mono">{it.price}P</small>
                </span>
                <span className="solo-stepper">
                  <button type="button" className="ghost tiny" aria-label={`${it.label} 빼기`} data-item-minus={it.kind} disabled={pick[it.kind] <= 0} onClick={() => setN(it.kind, -1)}>
                    <Icon icon={Minus} />
                  </button>
                  <b className="mono" data-item-count={it.kind}>{pick[it.kind]}</b>
                  <button type="button" className="ghost tiny" aria-label={`${it.label} 더하기`} data-item-plus={it.kind} disabled={!guest && !canUp} onClick={() => (gateIfGuest('item') ? undefined : setN(it.kind, 1))}>
                    <Icon icon={Plus} />
                  </button>
                </span>
              </div>
            );
          })}
          {/* ★★ R129 — 왕도는 있다(켜고 끄는 단추 하나 · 값은 내 띠 색의 값만 · 화이트 · 띠 없음은 잠김 + 무엇을 하면 열리는지) */}
          {belt && me && (
            <div className={`solo-item-row solo-royal-row${royal ? '' : ' locked'}`} data-royal-row={royal ? royal.color : 'locked'}>
              <span className="solo-rule-ic"><Icon icon={Crown} /></span>
              {/* ★★ R130 A-3 ① — 다른 아이템 줄과 같은 높이 한 줄(이름 · 값 · 짧은 설명) · 긴 설명은 안내 창 혼자 하기 탭과 title(PC 마우스) */}
              <span
                className="solo-item-name"
                title={royal ? `내 띠보다 쉬운 구간을 건너뛰고 ${royal.from}개 맞힌 데서 시작해요. 건너뛴 문제는 포인트가 없어요.` : undefined}
              >
                <b>{SOLO_ROYAL_LABEL}</b> {royal && <small className="dim mono" data-royal-price={royal.price}>{royal.price}P</small>}{' '}
                {royal ? (
                  <small className="dim solo-royal-line" data-royal-from={royal.from}>
                    {royal.from}개 맞힌 데서 시작
                  </small>
                ) : (
                  <small className="dim solo-royal-line">{BELT_NAMES[SOLO_ROYAL_MIN_COLOR]}부터 살 수 있어요</small>
                )}
              </span>
              {royal ? (
                <button
                  type="button"
                  className={royalOn ? 'preset active solo-royal-btn' : 'preset solo-royal-btn'}
                  aria-pressed={royalOn}
                  data-royal-toggle={royalOn ? 'on' : 'off'}
                  disabled={!royalOn && bal !== null && cost + royal.price > bal}
                  onClick={() => {
                    lastRoyal = !royalOn;
                    setRoyalPick(!royalOn);
                  }}
                >
                  {royalOn ? '켬' : '끔'}
                </button>
              ) : (
                <span className="solo-royal-lock" data-royal-toggle="locked" aria-label="잠김">
                  <Icon icon={Lock} />
                </span>
              )}
            </div>
          )}
          {guest ? (
            // ★★★ R162 — 손님은 포인트를 못 쓴다(쌓인 것은 가입하면) — 같은 한 줄 자리
            <p className="solo-item-sum" data-item-sum="guest">
              <span className="dim">아이템은 가입하면 살 수 있어요</span>
            </p>
          ) : (
          <p className="solo-item-sum" data-item-sum={cost}>
            <span>
              쓸 포인트 <b className="mono">{cost}P</b>
            </span>
            <span className="dim">
              지금 <b className="mono">{bal ?? '?'}P</b>
            </span>
            <span className="dim">
              남을 포인트 <b className="mono">{after ?? '?'}P</b>
            </span>
          </p>
          )}
          {/* ★★ R127 A-3 (찬종 "아이템 판매 공간에 포인트 벌 수 있는 방법 안내") — 버는 법 두 가지 + 안내 창 포인트 탭
              · 작은 글 둘은 한 묶음(줄 사이 2px — 칸 사이 8px 를 두 번 쓰지 않는다 · 990×700 에서 큰 틀 스크롤 0) */}
          {/* ★★ R130 A-3 ② — 작은 글 둘 → 한 줄 + [더 보기](돌려받음 · 띠 보너스는 안내 창 혼자 하기 · 포인트 탭에 있다) */}
          <p className="dim solo-item-note solo-earn-note" data-solo-earn-note>
            혼자 하기도 같이 하기도 맞히면 {SOLO_POINTS_PER_CORRECT}P{' '}
            <button type="button" className="link-btn" data-info-open data-solo-earn-more onClick={() => openInfo('points')}>
              더 보기
            </button>
          </p>
        </section>
        {s.error && <Notice tone="bad" name="solo-start">{s.error}</Notice>}
        <button
          type="button"
          className="primary big-btn solo-go"
          data-solo-start
          onClick={() => {
            const itemCost = soloItemsCost(pick);
            setBought(itemCost > 0);
            start(itemCost > 0 ? pick : undefined, royalOn ? { from: royal.from, price: royal.price } : null);
          }}
          disabled={after !== null && after < 0}
        >
          시작
        </button>
        {tableOpen && me && <BeltTable me={me} onClose={() => setTableOpen(false)} />}
      </div>
    );
  }

  // ── 끝
  if (showEnd && s.end) {
    const e = s.end;
    // ★★ R127 — 얻은 포인트 = 맞힌 문제(1P씩) + 띠
    const soloPts = e.earned?.solo ?? 0;
    // ★★★ R128 — 맞힌 문제 nP 안의 유튜브 기출 덤
    const ytPts = e.earned?.video ?? 0;
    const beltPts = e.earned?.belt ?? e.belt?.change?.points ?? 0;
    const gotPts = soloPts + beltPts;
    const used = e.items?.used;
    const usedText = used ? SOLO_ITEMS.filter((it) => used[it.kind] > 0).map((it) => `${it.label} ${used[it.kind]}`).join(', ') : '';
    return (
      <div className="solo-screen solo-end" data-solo="end">
        {head('혼자 하기 끝', null)}
        {/* ★★★ R135 C(찬종 12-01 사진 6 — 샘플 C-1) — 세 칸(이번 기록 | 최고 | 받은 포인트) + 선 + 띠 한 줄 · 포인트 내역은 "+nP" 칸을 누르면 작은 창 */}
        <section className="card solo-result" data-solo-score={e.correct}>
          <div className="solo-stats">
            <div className="solo-stat">
              <small className="dim">이번 기록</small>
              <b className="mono">{e.correct}</b>
            </div>
            <div className="solo-stat">
              <small className="dim">최고</small>
              <b className="mono">{e.best}</b>
              {e.newBest && e.correct > 0 && <small className="solo-newbest">새 기록!</small>}
            </div>
            <button
              type="button"
              className="solo-stat solo-stat-pts"
              data-solo-pts-open
              data-solo-earned={gotPts}
              data-solo-earned-solo={soloPts}
              data-solo-earned-belt={beltPts}
              aria-label={`받은 포인트 ${gotPts}P — 내역 보기`}
              onClick={() => setPtsOpen(true)}
            >
              <small className="dim">받은 포인트</small>
              <b className="mono">+{gotPts}P</b>
            </button>
          </div>
          {/* ★★★ R162 3-4 — 손님: 띠 줄 자리에 "가입하면 ○○벨트 [가입하기]"(본인에게만) */}
          {guest ? (
            <GuestResultLine where="solo" belt={e.guestBelt ?? null} />
          ) : (
            e.belt && <BeltStrip step={e.belt.step} bare={e.belt.bare === true} sub={nextText(e.belt.next)} onOpen={me ? () => setTableOpen(true) : undefined} />
          )}
        </section>
        {/* ★ R123 B7 → ★★ R124 3-2(찬종 "... 로 생략되어 있고 눌러 봐도 안 나와") — 질문 · 정답 · 해설 전부(말줄임 없음 · 접지 않음) */}
        {e.wrongs.length > 0 && (
          <section className="card solo-wrongs" aria-label="틀린 문제" data-solo-wrongs>
            {e.wrongs.map((w) => (
              <div key={w.n} className="solo-wq" data-wq={w.n}>
                <p className="solo-wq-text"><PictureText text={w.text} /></p>
                <p className="solo-wq-ans">
                  <small className="dim">정답</small> <b>{w.answer}</b>
                  <VideoLine video={w.video} compact />
                  {w.questionId && <QReportButton questionId={w.questionId} questionIndex={w.n} solo />}
                </p>
                {w.explanation && <p className="solo-wq-expl dim"><PictureText text={w.explanation} /></p>}
              </div>
            ))}
          </section>
        )}
        <div className="solo-actions">
          <button type="button" data-solo-lobby onClick={onClose}>
            <Icon icon={Home} /> 로비
          </button>
          <button type="button" className="primary" data-solo-again onClick={() => {
            // 아이템을 고른 판이면 시작 화면에서 다시 확인(값이 든다) · 아니면 바로
            if (soloItemsCost(lastPick) > 0 || lastRoyal) reset();
            else {
              setBought(false);
              start();
            }
          }}>
            <Icon icon={RotateCcw} /> 다시
          </button>
        </div>
        {tableOpen && me && <BeltTable me={me} onClose={() => setTableOpen(false)} />}
        {ptsOpen && (
          <PointsPop
            onClose={() => setPtsOpen(false)}
            total={gotPts}
            rows={[
              ...(soloPts > 0 ? [{ k: 'solo', name: '맞힌 문제', val: `+${soloPts - ytPts}P` }] : []),
              ...(ytPts > 0 ? [{ k: 'yt', name: '유튜브 기출', val: `+${ytPts}P`, yt: ytPts }] : []),
              ...(beltPts > 0 ? [{ k: 'belt', name: '띠 보너스', val: `+${beltPts}P` }] : []),
              ...(usedText ? [{ k: 'used', name: '쓴 아이템', val: usedText }] : []),
              ...(e.items && e.items.refunded > 0 ? [{ k: 'refund', name: '돌려받음', val: `${e.items.refunded}P` }] : []),
              ...(e.royal ? [{ k: 'royal', name: SOLO_ROYAL_LABEL, val: `${e.royal.skipped}문제 건너뜀`, royal: e.royal.skipped }] : []),
            ]}
          />
        )}
        {promo?.change && (
          <div className="solo-promo-back" onPointerDown={() => setPromo(null)} data-solo-promo>
            <div className="solo-promo" role="status">
              <div className="solo-burst" aria-hidden="true" />
              <BeltOf step={promo.change.after} width={120} bare={promo.bare} />
              <b>{beltLabel(promo.change.after)}</b>
              <small>
                {promo.change.before === null
                  ? '첫 띠를 받았어요'
                  : beltColorOf(promo.change.after) !== beltColorOf(promo.change.before)
                    ? '새 띠를 받았어요'
                    : '단계가 올랐어요'}
              </small>
              {promo.change.points > 0 && <span className="solo-pts mono">+{promo.change.points}P</span>}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ── 진행(안 A) · 해설 · 카운트
  const last = s.last;
  // ★★★ R169 ⑤ — 키보드가 떠 보이는 높이가 280 아래(아이패드 미니 가로 214): 해설 · 멈춤 동안은 목숨 줄 · 카드 머리 줄을 접어 단추 줄이 입력칸 뒤로 밀리지 않게
  const tiny = mobile && vfit.kbOpen && (last !== null || !!s.held) && (window.visualViewport?.height ?? window.innerHeight) < 280;
  // ★★★ R168 — 멈춘 판의 단추 둘(해설 때 멈춤 · 서버 점검으로 멈춤이 같이 쓴다)
  const pausedButtons = (n: number) => (
    <>
      <button type="button" className="solo-side-btn" data-solo-paused-quit onClick={() => setQuitOpen(true)}>
        다시하기
      </button>
      <button type="button" className="primary solo-main-btn" data-solo-resume disabled={skipSent === n} onClick={skipNow}>
        <span className="solo-main-label" data-align="center">
          <Icon icon={Play} /> 이어 하기
        </span>
        {!mobile && (
          <span className="solo-main-tail">
            <kbd className="dim">Enter</kbd>
          </span>
        )}
      </button>
    </>
  );
  const verdict = last ? (last.ok ? '정답!' : last.end === 'skip' ? '넘겼어요' : last.end === 'away' ? '화면을 벗어났어요' : last.giveup ? '포기' : '시간 끝') : '';
  return (
    <div className={`solo-screen solo-play${mobile && (vfit.kbOpen || vfit.low) ? ' solo-fit' : ''}${mobile && vfit.low && !vfit.kbOpen && window.innerWidth >= 700 && window.innerHeight >= 440 ? ' solo-fit-wide' : ''}${tiny ? ' solo-fit-tiny' : ''}`} data-solo="play">
      <div className="solo-bar">
        <Lives n={s.lives} />
        <span className="solo-sp" />
        <span className="solo-count">
          <small>맞힌 개수</small>
          <b className="mono" data-solo-correct>{s.correct}</b>
        </span>
        <button type="button" className="ghost tiny solo-quit" onClick={() => setQuitOpen(true)} disabled={s.phase === 'end' || s.phase === 'starting'}>
          그만하기
        </button>
      </div>
      <section
        className={`card question-card solo-q${urgent ? ' urgent' : ''}${last && !last.ok && last.end !== 'skip' ? ' miss' : ''}${last ? ' revealed' : ''}`}
        data-solo-q={q?.n ?? 0}
        data-solo-phase={last ? (explaining ? 'explain' : 'count') : 'question'}
        onPointerDown={last && explaining ? skipExplain : undefined}
      >
        {q ? (
          <>
            <div className="q-head">
              <span className="q-progress mono">{q.n}번째</span>
              <span className="badge cat">{q.category}</span>
              <GradeDots grade={q.grade} />
              {/* ★★★ R128 — 유튜브 기출 딱지(맨 끝 · ×2 = 맞히면 2P) */}
              {q.video && <VideoBadge />}
              {active && <PlayClock sec={sec} urgent={urgent} game="solo" />}
              {/* ★★★ R172 — 해설 때 이 문제 제보(낸 답을 골라 붙인다) · 시계 자리 · 누르면 판은 일시정지 */}
              {last && <QReportButton questionId={last.questionId ?? null} questionIndex={q.n} solo disabled={!last.questionId} onOpen={() => doPause('button')} />}
            </div>
            {last ? (
              <div className={`solo-reveal-big${last.ok ? ' ok' : last.end === 'skip' ? ' skip' : ' bad'}${last.ok && q.video ? ' yt' : ''}`} data-solo-reveal={last.ok ? 'ok' : last.end}>
                {/* ★★★ R128 C-2 — 기출 맞힘 = 빨간 연출 + "+2P"(화면이 먼저 안다 — 문제와 같이 온 딱지 · 서버를 기다리지 않는다) */}
                {last.ok && q.video && <VideoBurst key={last.n} label={`+${last.points ?? 2}P`} />}
                <b className="solo-verdict">{verdict}</b>
                <p className="solo-answer">
                  <small className="dim">정답</small> <b>{last.answer}</b>
                </p>
                {last.explanation && <p className="solo-expl" data-solo-expl><PictureText text={last.explanation} /></p>}
                {/* ★★★ R128 B-2 — 영상 줄(누르면 새 탭 · 그 문제 시각 · 판은 일시정지 — 링크를 눌렀다고 목숨이 깎이거나 끝나지 않는다) */}
                <VideoLine video={last.video} onOpen={() => doPause('link')} />
              </div>
            ) : (
              <>
                <QuestionText text={q.text} />
                {(q.hint || q.initial) && (
                  <div className="q-hints solo-hints">
                    {q.hint && (
                      <p className="q-hint q-hint-general open" data-solo-hint>
                        <span className="hint-label">힌트</span> <span>{q.hint}</span>
                      </p>
                    )}
                    {q.initial && (
                      <p className="q-hint open" data-solo-initial>
                        <span className="hint-label">초성</span> <span className="mono">{q.initial}</span>
                        <HintTagChips tags={q.initialTags} />
                      </p>
                    )}
                  </div>
                )}
                {/* ★★★ R143 A — 남은 시간은 머리 줄 숫자 하나(줄어드는 막대 뺌 · 같이 하기와 같게) */}
                {/* ★★★ R139 1-A — 포기 = 같이 하기 넘기기 투표 자리(카드 맨 아래 줄 왼쪽) · 같은 부품 · 같은 아이콘 · 혼자라 표 동그라미 없음 */}
                {active && (
                  <div className="action-bar q-foot solo-q-foot" data-q-foot="active">
                    <div className="skip-box">
                      <SkipButton
                        icon={SkipForward}
                        label={giveArm === q.n ? '한 번 더 누르면 포기' : '포기'}
                        alt={['포기', '한 번 더 누르면 포기']}
                        tone={giveArm === q.n ? 'confirm' : 'normal'}
                        disabled={giveSent === q.n}
                        kbd={mobile ? null : SOLO_GIVEUP_KEY}
                        onClick={pressGiveup}
                        data={{ 'data-solo-giveup': giveArm === q.n ? 'armed' : 'idle' }}
                      />
                    </div>
                  </div>
                )}
              </>
            )}
            {/* ★★★ R135 B(찬종 12-01 사진 4 · 5 — 샘플 B-2 + B-멈춤) — 단추 줄 하나: 왼쪽 보조 · 오른쪽 주 단추(남은 폭) · 둘 다 44px.
                · 세는 중이면 [다음 문제] 안의 화살표 자리에 점 셋(옛 "곧 넘어가요" 상자 · 안내 문구는 없앰 — 뜻은 aria-label)
                · 멈춤 = 같은 줄 같은 자리의 단추만 바뀐다: [다시하기] · [▶ 이어 하기] · 그 아래 한 줄 "일시정지됨"(자리는 늘 잡아 둔다 — 줄이 움직이지 않게)
                · 단추 탭은 카드의 "아무 데나 탭"으로 번지지 않는다 */}
            {last && (showNextBtn || (pausedAt && last.nextAt !== null)) && (
              <div className="solo-explain-actions" data-solo-actions onPointerDown={(e) => e.stopPropagation()}>
                {pausedAt && last.nextAt !== null ? (
                  pausedButtons(last.n)
                ) : (
                  <>
                    {last.nextAt !== null && (
                      <button
                        type="button"
                        className="solo-side-btn solo-pause-btn kbd-tail"
                        data-solo-pause
                        disabled={!canPause || pauseSent === last.n}
                        onClick={() => doPause('button')}
                      >
                        <Icon icon={Pause} /> 일시정지 {!mobile && <kbd className="dim">{SOLO_PAUSE_KEY}</kbd>}
                      </button>
                    )}
                    <button
                      type="button"
                      className="solo-main-btn solo-next-btn"
                      data-solo-next-btn={last.nextAt === null ? 'end' : 'next'}
                      data-solo-next={last.nextAt !== null && countAt !== null && now >= countAt ? dots : undefined}
                      disabled={last.nextAt !== null && skipSent === last.n}
                      onPointerDown={(e) => e.preventDefault()}
                      onClick={skipNow}
                    >
                      {/* ★★★ R161 4-2(찬종 12-20 "다음 문제 넘어가기 버튼이 중앙 정렬이 아니더라") — 글은 카드 가운데 세로선에(1px) ·
                          점 · 화살표 · Enter 표시는 단추 오른쪽 끝 제자리(글을 밀지 않음 · 점이 켜져도 안 밀림) — css R161 4-2 */}
                      <span className="solo-main-label" data-align="center">{last.nextAt === null ? '결과 보기' : '다음 문제'}</span>
                      <span className="solo-main-tail">
                        {last.nextAt !== null && countAt !== null && now >= countAt ? (
                          <NextDots total={3} lit={dots} label="곧 넘어가요" className="solo-next-dots" />
                        ) : (
                          <Icon icon={ArrowRight} />
                        )}
                        {!mobile && <kbd className="dim">Enter</kbd>}
                      </span>
                    </button>
                  </>
                )}
              </div>
            )}
            {last && last.nextAt !== null && (
              <p className="solo-paused-line" data-solo-paused={pausedAt ? last.n : undefined} aria-live="polite">
                {pausedAt && (
                  <>
                    <Icon icon={Pause} /> {s.byRestart ? '서버 점검으로 잠시 멈췄어요' : '일시정지됨'}
                  </>
                )}
              </p>
            )}
          </>
        ) : s.held ? (
          // ★★★ R168 — 서버가 다시 켜져 문제 앞에서 멈춘 판(멈춤 화면과 같은 단추 줄 · 같은 한 줄)
          <>
            <div className="q-head">
              <span className="q-progress mono">{s.held.n}번째</span>
            </div>
            <p className="solo-held" data-solo-held={s.held.n}>
              {s.held.n}번째 문제부터 이어 해요
            </p>
            <div className="solo-explain-actions" data-solo-actions>
              {pausedButtons(s.held.n)}
            </div>
            <p className="solo-paused-line" data-solo-paused={s.held.n} aria-live="polite">
              <Icon icon={Pause} /> 서버 점검으로 잠시 멈췄어요
            </p>
          </>
        ) : countEndsAt !== null ? (
          <div className="solo-countdown" data-solo-countdown={startSec}>
            <Countdown socket={socket} endsAt={countEndsAt} serverNow={serverNow} isHost={false} />
            {/* ★★ R129 — 맞힌 개수가 0 이 아니라 15 인 까닭(시작 카운트다운 때 · 이어 하기 카운트다운에는 없음) */}
            {s.royalFrom > 0 && (
              <p className="solo-royal-start" data-solo-royal-start={s.royalFrom}>
                <Icon icon={Crown} /> {SOLO_ROYAL_LABEL} — {s.royalFrom}개 맞힌 데서 시작
              </p>
            )}
          </div>
        ) : (
          <p className="dim solo-wait">문제를 고르는 중…</p>
        )}
      </section>
      <div className="field-row chat-input-row solo-input">
        <input
          ref={inputRef}
          value={draft}
          className={shake ? 'input-shake' : undefined}
          maxLength={SOLO.ANSWER_MAX_LEN}
          placeholder={active ? '정답을 입력하세요' : ''}
          aria-label="정답"
          data-solo-input
          autoComplete="off"
          enterKeyHint="send"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
            e.preventDefault();
            if (!active && (s.last || s.held)) {
              if (!e.repeat) skipNow();
            } else send();
          }}
        />
        <button type="button" className="primary send-btn" aria-label="보내기" onMouseDown={(e) => e.preventDefault()} onClick={send} disabled={!active}>
          <Icon icon={Send} />
        </button>
      </div>
      {/* ★ R123 B6 — 아이템 줄(산 것이 있을 때만) · 남은 개수 · 단축키 안내는 PC 에서만 */}
      {anyBought && (
        <div className="solo-items" data-solo-items>
          {SOLO_ITEMS.map((it) => (
            <button
              key={it.kind}
              type="button"
              className="ghost tiny solo-item"
              data-solo-item={it.kind}
              data-left={left[it.kind]}
              disabled={!canItem(it.kind)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => fireItem(it.kind)}
            >
              <Icon icon={ITEM_ICON[it.kind]} />
              <span>{it.label}</span>
              <b className="mono">{left[it.kind]}</b>
              {/* R164 — 아이템 단추는 좁아(셋이 한 줄) 단축키까지 한 묶음으로 가운데(data-kbd-in — 단추 글 가운데 쓸기가 묶음에 넣는다) */}
              {!mobile && <kbd className="dim" data-kbd-in="">Alt+{it.key}</kbd>}
            </button>
          ))}
        </div>
      )}
      {quitOpen && (
        <ConfirmModal
          kind="solo-quit"
          // ★★ R135 B-5 — 멈춘 판의 [다시하기]: 제목 · 본문을 문장마다 줄로(F-4) · 단추 [취소] [다시하기](F-3) / 위 막대 [그만하기]는 뜻 그대로 · 꼴만 같게
          title={pausedAt ? '그만하고 다시 할까요?' : '그만할까요?'}
          note={
            pausedAt ? (
              <>
                <span className="line">지금까지 맞힌 개수로 끝나요.</span>
                <span className="line">안 쓴 아이템은 돌려받아요.</span>
              </>
            ) : (
              '지금까지 맞힌 개수로 끝나요.'
            )
          }
          actions={[{ label: pausedAt ? '다시하기' : '그만하기', tone: 'danger', onClick: () => { setQuitOpen(false); quit(); } }]} /* ★★★ R146 B — 빨강 */
          onCancel={() => setQuitOpen(false)}
        />
      )}
    </div>
  );
}
