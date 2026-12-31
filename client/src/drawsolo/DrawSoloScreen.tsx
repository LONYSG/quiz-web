// =============================================================================
// ★★★ R181 — 솔로 그림왕 화면(찬종 12-31 "혼자서 그림을 계속 그리고 ai는 맞히기만 하는거야")
//   시작: 규칙 넷 · 내 최고 점수 · [시작]
//   그리기: 위 줄(목숨 · 단계 · 점수 · 그만하기) → 캐치마인드 그리는 사람 화면(DrawStage 그대로: 제시어 · 시계 · 그림판 · 도구 줄).
//           힌트 띠 자리에 아이템 둘과 [제출] — 도구 줄과 섞이지 않게. 보너스가 살아 있는 동안 시계 곁에 "+1"
//   판정: 도구 줄 자리에 "AI 가 보는 중" → 답 셋 · 통과/탈락 · [다음]. 그림판에는 서버가 받은 그 그림이 그대로 남는다(AI 가 본 그림)
//   끝: 점수 · 통과 · 단계 · 최고 / 그린 그림(그림왕 투표의 ◀ ▶ · 작은 그림 줄) · 탈락 그림은 [제보]
// =============================================================================
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { Socket } from 'socket.io-client';
import { Check, ChevronLeft, ChevronRight, Clock, Flag, Heart, Home, Pencil, Play, RefreshCw, RotateCcw, Send, Timer, TriangleAlert, Type, X } from 'lucide-react';
import { DRAW_SOLO_CLOSED, DRAW_SOLO_MEMO_MAX, type DrawSoloMe, type DrawSoloPic, type DrawSoloResult } from '@quiz/shared';
import ConfirmModal from '../ConfirmModal.js';
import DrawStage from '../DrawStage.js';
import { miniSize } from '../DrawKing.js';
import FitText from '../FitText.js';
import Icon from '../Icon.js';
import Sheet from '../Sheet.js';
import { Thumb } from '../Thumb.js';
import { VoteDots } from '../VoteParts.js';
import { MINE, loadPoints } from '../mine.js';
import type { PointBalance } from '../api.js';
import { usePopup } from '../popup.js';
import { sfx } from '../sound.js';
import { useUiMode } from '../uiMode.js';
import type { DrawView } from '../useRoom.js';
import { useWarm } from '../warm.js';
import { useDrawSolo, type SoloView } from './useDrawSolo.js';

interface Props {
  socket: Socket;
  serverNow: () => number;
  accountId: string;
  /** 도는 판을 이어받으며 열었다 */
  resume: boolean;
  /** 머리 줄의 퀴즈 / 그림왕 고르기 */
  tabs: ReactNode;
  me: DrawSoloMe | null;
  onMe: () => void;
  onClose: () => void;
}

const WHY: Record<NonNullable<DrawSoloResult['why']>, string> = {
  blank: '그린 것이 없어요',
  letters: '글자를 써서 탈락',
  miss: '셋 안에 정답이 없어요',
  void: 'AI가 답하지 못했어요. 이 그림은 없던 일로 할게요',
};

export default function DrawSoloScreen({ socket, serverNow, accountId, resume, tabs, me, onMe, onClose }: Props) {
  const g = useDrawSolo(socket, resume);
  const [reportN, setReportN] = useState<number | null>(null);
  const [reportOpen, setReportOpen] = usePopup('drawsolo-report');
  const report = (n: number) => {
    setReportN(n);
    setReportOpen(true);
  };
  const v = g.view;
  // 판이 끝나면 내 기록을 새로
  const ended = v?.phase === 'end';
  useEffect(() => {
    if (ended) onMe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ended]);
  const word = v?.phase === 'end' ? v.end?.pics.find((p) => p.n === reportN)?.word : v?.word;
  return (
    <>
      {!v ? (
        <StartView tabs={tabs} me={me} busy={g.waiting} onStart={g.start} onClose={onClose} />
      ) : v.phase === 'end' && v.end ? (
        <EndView view={v} onReport={report} onAgain={g.start} busy={g.waiting} onClose={() => { g.close(); onClose(); }} />
      ) : (
        <PlayView g={g} v={v} serverNow={serverNow} accountId={accountId} onReport={report} />
      )}
      {reportOpen && reportN !== null && <ReportSheet key={reportN} word={word ?? ''} result={g.reported?.n === reportN ? g.reported : null} onSend={(t) => g.report(reportN, t)} onClose={() => setReportOpen(false)} />}
    </>
  );
}

// ── 시작 ─────────────────────────────────────────────────────────────────────
function StartView({ tabs, me, busy, onStart, onClose }: { tabs: ReactNode; me: DrawSoloMe | null; busy: boolean; onStart: () => void; onClose: () => void }) {
  const r = me?.rules;
  const rule = (icon: typeof Heart, text: string, heart = false) => (
    <p>
      <span className={heart ? 'solo-rule-ic heart' : 'solo-rule-ic'}><Icon icon={icon} {...(heart ? { fill: 'currentColor' } : {})} /></span>
      <span>{text}</span>
    </p>
  );
  return (
    <div className="solo-screen solo-start" data-drawsolo="start">
      <header className="room-head solo-head">
        <div className="room-title">
          <button type="button" className="ghost tiny gb-back" aria-label="뒤로" onClick={onClose}>
            <Icon icon={ChevronLeft} />
          </button>
          {tabs}
        </div>
      </header>
      <section className="card solo-result">
        <div className="solo-stats dsolo-two">
          <div className="solo-stat">
            <small className="dim">내 최고 점수</small>
            <b className="mono" data-drawsolo-best>{me?.best ?? 0}</b>
          </div>
          <div className="solo-stat">
            <small className="dim">통과한 낱말</small>
            <b className="mono">{me?.words ?? 0}</b>
          </div>
        </div>
      </section>
      <section className="card solo-rules" aria-label="규칙">
        {rule(Pencil, '제시어를 그리면 AI가 답을 세 개 내요. 그 안에 정답이 있으면 통과예요')}
        {rule(Heart, `목숨은 ${r?.lives ?? 3}개, 탈락할 때마다 하나씩 줄어요`, true)}
        {(r?.bonus ?? 1) > 0 && rule(Timer, `시간을 ${r?.bonusPct === 50 || !r ? '절반' : `${r.bonusPct}%`} 넘게 남기고 통과하면 ${r?.bonus ?? 1}점 더 받아요`)}
        {rule(Type, '글자로 답을 알려 주면 탈락이에요. O X, 화살표, 숫자 같은 기호는 괜찮아요')}
      </section>
      <button type="button" className="primary big-btn solo-go" data-drawsolo-start disabled={busy} onClick={onStart}>
        시작
      </button>
    </div>
  );
}

// ── 그리기 · 판정 ────────────────────────────────────────────────────────────
type Game = ReturnType<typeof useDrawSolo>;
function PlayView({ g, v, serverNow, accountId, onReport }: { g: Game; v: SoloView; serverNow: () => number; accountId: string; onReport: (n: number) => void }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const iv = setInterval(() => tick((n) => n + 1), 100);
    return () => clearInterval(iv);
  }, []);
  const mobile = useUiMode() === 'mobile';
  const now = serverNow();
  const drawing = v.phase === 'draw';
  const leftMs = v.endsAt - now;
  const left = Math.max(0, Math.ceil(leftMs / 1000));
  const flush = useRef<() => void>(() => undefined);
  const [quitOpen, setQuitOpen] = useState(false);
  const [changeOpen, setChangeOpen] = useState(false);
  const picKey = `${v.n}:${v.rerolls}`;

  // 시간 끝 — 긋던 선을 여기서 끊어 보내고 바로 낸다(서버도 제 시계로 끝낸다)
  const closed = drawing && leftMs <= 0;
  const [sent, setSent] = useState('');
  const submit = (auto: boolean) => {
    if (sent === picKey) return;
    flush.current();
    setSent(picKey);
    g.submit(v.n, auto);
  };
  const submitRef = useRef(submit);
  submitRef.current = submit;
  useEffect(() => {
    if (closed) submitRef.current(true);
  }, [closed, picKey]);
  // 낸 것이 받아들여지지 않았으면(시계가 어긋남) 다시 낼 수 있게
  useEffect(() => {
    if (!sent) return undefined;
    const t = setTimeout(() => setSent(''), 1500);
    return () => clearTimeout(t);
  }, [sent]);
  useEffect(() => {
    if (!drawing || closed) setChangeOpen(false);
  }, [drawing, closed]);

  // 소리 — 결과 한 번(다시 붙었을 때 지난 결과는 조용히)
  const heard = useRef(v.phase === 'result' ? v.n : 0);
  useEffect(() => {
    if (v.phase !== 'result' || !v.result || heard.current === v.n) return;
    heard.current = v.n;
    if (v.result.why !== 'void') sfx(v.result.pass ? 'correct' : 'timeout');
  }, [v.phase, v.n, v.result]);

  // ── 아이템: 모자라면 회색 → 누르면 흔들리고 "포인트 부족"(남은 포인트는 보이지 않는다)
  const points = useWarm<PointBalance>(MINE.points, loadPoints)?.balance ?? null;
  const [shake, setShake] = useState<{ kind: string; at: number } | null>(null);
  const itemBtn = (kind: 'change' | 'time', name: string, icon: typeof Clock, press: () => void) => {
    const { left: n, price } = v.items[kind];
    const short = points !== null && points < price;
    const out = n <= 0;
    const on = shake?.kind === kind && Date.now() - shake.at < 1500;
    return (
      <span className="dsolo-item-slot">
        <button
          key={on ? shake.at : 0}
          type="button"
          className={['dsolo-item', short || out ? 'short' : '', on && Date.now() - shake.at < 600 ? 'shake' : ''].filter(Boolean).join(' ')}
          data-drawsolo-item={kind}
          data-left={n}
          aria-disabled={short || out || undefined}
          disabled={!drawing || closed || g.buying || sent === picKey}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => (short || out ? setShake({ kind, at: Date.now() }) : press())}
        >
          <span className="dsolo-item-name"><Icon icon={icon} /> {name}</span>
          <small>{price > 0 ? `${price}P, ` : ''}{n}번 남음</small>
        </button>
        {on && (
          <span className="draw-short-note" role="status" data-draw-short>
            <Icon icon={TriangleAlert} /> {out ? '다 썼어요' : '포인트 부족'}
          </span>
        )}
      </span>
    );
  };
  const band = drawing ? (
    <div className="dsolo-band" data-drawsolo-band>
      {itemBtn('change', '제시어 변경', RefreshCw, () => setChangeOpen(true))}
      {itemBtn('time', `시간 +${v.timeSec}초`, Clock, () => {
        flush.current();
        g.item(v.n, 'time');
      })}
      <button type="button" className="primary dsolo-submit" data-drawsolo-submit disabled={closed || sent === picKey || g.buying} onMouseDown={(e) => e.preventDefault()} onClick={() => submit(false)}>
        제출
      </button>
    </div>
  ) : null;

  const bonusOn = drawing && v.bonusUntil !== null && now < v.bonusUntil;
  const view: DrawView = {
    round: v.n, rounds: v.n, phase: drawing ? 'draw' : 'reveal', phaseStartedAt: v.startedAt, phaseEndsAt: v.endsAt,
    topic: null, nameKo: null, keyword: v.word, hints: {}, hintsLeft: [], drawer: accountId, amDrawer: true, spectating: false, participants: [accountId],
    solved: [], mySolved: false, canReroll: false, strokes: v.strokes, hist: v.hist, scores: null, rerolls: v.rerolls,
  };
  return (
    <div className="solo-screen dsolo-play" data-drawsolo={v.phase} data-n={v.n}>
      <div className="solo-bar dsolo-bar">
        <span className="solo-lives" aria-label={`목숨 ${v.lives}`} data-lives={v.lives}>
          {Array.from({ length: v.maxLives }, (_, i) => (
            <span key={i} className={i < v.lives ? 'on' : 'off'}><Icon icon={Heart} fill="currentColor" /></span>
          ))}
        </span>
        <span className="dsolo-stage" data-stage={v.stage}>
          <b>{v.stage}단계</b>
          {v.need !== null && <VoteDots total={v.need} filled={v.win} label={`${v.need}장 가운데 ${v.win}장 통과`} />}
        </span>
        <span className="solo-sp" />
        <span className="solo-count">
          <small>점수</small>
          <b className="mono" data-drawsolo-score>{v.score}</b>
        </span>
        <button type="button" className="ghost tiny solo-quit" data-drawsolo-quit onClick={() => setQuitOpen(true)}>
          그만하기
        </button>
      </div>
      <DrawStage
        socket={g.board}
        view={view}
        players={[]}
        myAccountId={accountId}
        serverNow={serverNow}
        solo={{
          clock: drawing ? left : null,
          tag: drawing && v.bonus > 0 ? <span className={bonusOn ? 'dsolo-plus' : 'dsolo-plus gone'} aria-hidden={!bonusOn} data-drawsolo-bonus={bonusOn ? '1' : '0'} title="지금 내서 통과하면 점수를 더 받아요">+{v.bonus}</span> : null,
          band,
          foot: drawing ? null : <Foot v={v} g={g} mobile={mobile} onReport={() => onReport(v.n)} />,
          closed: closed || sent === picKey,
          flush,
        }}
      />
      {changeOpen && (
        <ConfirmModal
          kind="drawsolo-change"
          title={v.items.change.price > 0 ? `${v.items.change.price}P를 써서 제시어를 바꿀까요?` : '제시어를 바꿀까요?'}
          note="그리던 그림은 지워지고 시간은 처음부터 다시 가요"
          actions={[{ label: '바꾸기', tone: 'danger', onClick: () => { setChangeOpen(false); flush.current(); g.item(v.n, 'change'); } }]}
          onCancel={() => setChangeOpen(false)}
        />
      )}
      {quitOpen && (
        <ConfirmModal
          kind="drawsolo-quit"
          title="그만할까요?"
          note={drawing ? '그리던 그림은 빼고 지금까지의 점수로 끝나요.' : '지금까지의 점수로 끝나요.'}
          actions={[{ label: '그만하기', tone: 'danger', onClick: () => { setQuitOpen(false); g.quit(); } }]}
          onCancel={() => setQuitOpen(false)}
        />
      )}
    </div>
  );
}

/** 답 셋(맞은 답은 초록 + 체크) */
function Answers({ r, slow = false }: { r: DrawSoloResult; slow?: boolean }) {
  return (
    <ol className={slow ? 'dsolo-answers slow' : 'dsolo-answers'} aria-label="AI가 낸 답" data-drawsolo-answers={r.guesses.length}>
      {r.guesses.map((a, i) => (
        <li key={i} className={a.ok ? 'ok' : undefined}>
          {a.ok && <Icon icon={Check} />}
          <FitText text={a.text} minPx={10} />
        </li>
      ))}
    </ol>
  );
}
const readLine = (r: DrawSoloResult) => r.read !== null && <span className="dsolo-read">AI가 읽은 글자: <b>{r.read}</b></span>;

/** 도구 줄 자리 — 보는 중 · 결과 · 멈춤이 같은 높이를 쓴다(그림판이 튀지 않게) */
function Foot({ v, g, mobile, onReport }: { v: SoloView; g: Game; mobile: boolean; onReport: () => void }) {
  const r = v.result;
  const nextRef = useRef<HTMLButtonElement>(null);
  const [went, setWent] = useState(0);
  useEffect(() => {
    if (!mobile && v.phase === 'result') nextRef.current?.focus({ preventScroll: true });
  }, [mobile, v.phase, v.n]);
  useEffect(() => {
    if (!went) return undefined;
    const t = setTimeout(() => setWent(0), 1500);
    return () => clearTimeout(t);
  }, [went]);
  if (v.phase === 'held')
    return (
      <div className="dsolo-foot" data-drawsolo-foot="held">
        <div className="dsolo-say">
          <p className="dsolo-verdict">서버 점검으로 잠시 멈췄어요</p>
          <p className="dim dsolo-line">누르면 남은 시간부터 이어 그려요</p>
        </div>
        <div className="dsolo-actions">
          <button type="button" className="primary" data-drawsolo-resume onClick={g.resume}>
            <Icon icon={Play} /> 이어 하기
          </button>
        </div>
      </div>
    );
  if (!r || v.phase !== 'result')
    return (
      <div className="dsolo-foot" data-drawsolo-foot="judge" aria-live="polite">
        <p className="dsolo-verdict">{v.again ? 'AI에게 다시 묻는 중' : 'AI가 보는 중'}</p>
        <span className="dsolo-looking" aria-hidden="true"><i /><i /><i /></span>
      </div>
    );
  return (
    <div className={`dsolo-foot ${r.pass ? 'ok' : r.why === 'void' ? '' : 'bad'}`} data-drawsolo-foot={r.pass ? 'pass' : (r.why ?? '')} aria-live="polite">
      {r.guesses.length > 0 && <Answers r={r} slow />}
      <div className="dsolo-say">
      <p className="dsolo-verdict">
        {r.pass ? '통과!' : r.why === 'void' ? '다시 그려 주세요' : '탈락'}
        {r.pass && <span className="dsolo-pts">+{r.points}점</span>}
      </p>
      <p className="dsolo-line">
        {r.pass ? (
          <span>{[r.bonus ? `빨리 그려서 ${v.bonus}점 더 받았어요` : '', r.up ? `${r.up}단계로 올라가요` : ''].filter(Boolean).join('. ') || '다음 그림으로 가요'}</span>
        ) : (
          (r.why === 'letters' && readLine(r)) || <span>{WHY[r.why!]}</span>
        )}
      </p>
      </div>
      <div className="dsolo-actions">
        {!r.pass && r.why !== 'void' && (
          <button type="button" className="ghost" data-drawsolo-report disabled={r.reported !== null} onClick={onReport}>
            <Icon icon={r.reported !== null ? Check : Flag} /> {r.reported !== null ? '제보했어요' : '제보'}
          </button>
        )}
        <button ref={nextRef} type="button" className="primary" data-drawsolo-next={v.over ? 'end' : 'next'} disabled={went === v.n} onClick={() => { setWent(v.n); g.next(v.n); }}>
          {v.over ? '결과 보기' : '다음 그림'}
        </button>
      </div>
    </div>
  );
}

// ── 끝 ───────────────────────────────────────────────────────────────────────
function EndView({ view, onReport, onAgain, busy, onClose }: { view: SoloView; onReport: (n: number) => void; onAgain: () => void; busy: boolean; onClose: () => void }) {
  const e = view.end!;
  const stat = (name: string, val: ReactNode, extra?: ReactNode) => (
    <div className="solo-stat">
      <small className="dim">{name}</small>
      <b className="mono">{val}</b>
      {extra}
    </div>
  );
  return (
    <div className="solo-screen solo-end dsolo-end" data-drawsolo="end">
      <section className="card solo-result" data-drawsolo-end={e.reason}>
        {e.reason === 'closed' && <p className="dsolo-closed">{DRAW_SOLO_CLOSED}. 여기까지의 점수는 남았어요</p>}
        <div className="solo-stats dsolo-four">
          {stat('점수', e.score, e.record && <small className="solo-newbest" data-drawsolo-record>새 기록!</small>)}
          {stat('최고 점수', e.best)}
          {stat('통과한 그림', e.passed)}
          {stat('도달 단계', e.stage)}
        </div>
      </section>
      {e.pics.length > 0 && <Gallery pics={e.pics} onReport={onReport} />}
      <div className="solo-actions">
        <button type="button" data-drawsolo-lobby onClick={onClose}>
          <Icon icon={Home} /> 로비
        </button>
        <button type="button" className="primary" data-drawsolo-again disabled={busy} onClick={onAgain}>
          <Icon icon={RotateCcw} /> 다시 하기
        </button>
      </div>
    </div>
  );
}

/** 그린 그림 — 큰 그림 한 장 + ◀ ▶(쓸어 넘기기 · 키보드 ← →) + 작은 그림 줄. 그림왕 투표와 같은 부품 · 몇 장이든 화면은 안 길어진다 */
function Gallery({ pics, onReport }: { pics: DrawSoloPic[]; onReport: (n: number) => void }) {
  const mobile = useUiMode() === 'mobile';
  const [at, setAt] = useState(() => Math.max(0, pics.findIndex((p) => !p.pass)));
  const p = pics[Math.min(at, pics.length - 1)]!;
  const go = (d: number) => setAt((i) => Math.max(0, Math.min(pics.length - 1, i + d)));
  const area = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0, strip: 0 });
  useLayoutEffect(() => {
    const el = area.current;
    if (!el) return undefined;
    const fit = () => {
      const next = { w: el.clientWidth, h: el.clientHeight, strip: strip.current?.clientWidth ?? 0 };
      setBox((o) => (o.w === next.w && o.h === next.h && o.strip === next.strip ? o : next));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    if (strip.current) ro.observe(strip.current);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.altKey || e.ctrlKey || e.metaKey || document.querySelector('.modal-back, [data-sheet]')) return;
      e.preventDefault();
      go(e.key === 'ArrowRight' ? 1 : -1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pics.length]);
  // 보고 있는 그림이 늘 보이게 줄 안에서만 민다
  useEffect(() => {
    const s = strip.current, b = s?.querySelector<HTMLElement>('[aria-current="true"]');
    if (s && b) s.scrollTo({ left: b.offsetLeft - (s.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' });
  }, [at, box.strip]);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const tile = Math.max(0, Math.floor(Math.min(box.w, box.h)));
  const mini = miniSize(box.strip, pics.length, mobile);
  const arrow = (d: -1 | 1) => (
    <button type="button" className="ghost king-arrow" data-king-arrow={d} aria-label={d < 0 ? '앞 그림' : '다음 그림'} disabled={d < 0 ? at === 0 : at >= pics.length - 1} onClick={() => go(d)}>
      <Icon icon={d < 0 ? ChevronLeft : ChevronRight} />
    </button>
  );
  return (
    <section className="card dsolo-gallery" data-drawsolo-gallery={pics.length}>
      <div className="dsolo-look">
        <div className="dsolo-turn">
        {pics.length > 1 && arrow(-1)}
        <div
          className="dsolo-pic"
          ref={area}
          onPointerDown={(e) => (swipe.current = { x: e.clientX, y: e.clientY })}
          onPointerUp={(e) => {
            const s = swipe.current;
            swipe.current = null;
            if (s && Math.abs(e.clientX - s.x) > 40 && Math.abs(e.clientX - s.x) > Math.abs(e.clientY - s.y)) go(e.clientX < s.x ? 1 : -1);
          }}
          onPointerCancel={() => (swipe.current = null)}
        >
          {tile > 8 && (
            <span className="king-tile" style={{ width: tile, height: tile }}>
              <Thumb ops={p.ops} size={tile - 8} />
            </span>
          )}
        </div>
        {pics.length > 1 && arrow(1)}
        </div>
        <div className="dsolo-info" data-drawsolo-pic={p.n}>
          <div className="dsolo-nav">
            <p className="dsolo-word">
              <b>{p.word}</b>
              <span className={p.pass ? 'dsolo-mark ok' : 'dsolo-mark bad'}>
                <Icon icon={p.pass ? Check : X} /> {p.pass ? `통과 +${p.points}점` : '탈락'}
              </span>
            </p>
            <button type="button" className="ghost dsolo-report" style={{ visibility: p.pass ? 'hidden' : undefined }} data-drawsolo-report disabled={p.reported !== null} onClick={() => onReport(p.n)}>
              <Icon icon={p.reported !== null ? Check : Flag} /> {p.reported !== null ? '제보했어요' : '제보'}
            </button>
          </div>
          {p.guesses.length > 0 ? <Answers r={p} /> : <p className="dim dsolo-line">{WHY.blank}</p>}
          <p className="dsolo-line">{readLine(p)}</p>
        </div>
      </div>
      {pics.length > 1 && (
        <div className="king-strip" ref={strip} data-king-strip style={{ gap: 4 }}>
          {pics.map((x, i) => (
            <button key={x.n} type="button" className={['king-mini', i === at ? 'cur' : '', x.pass ? '' : 'dsolo-miss'].filter(Boolean).join(' ')} style={{ width: mini, height: mini }} aria-current={i === at} aria-label={`${x.word} 그림, ${x.pass ? '통과' : '탈락'}`} onClick={() => setAt(i)}>
              <Thumb ops={x.ops} size={mini - 6} />
              {!x.pass && <span className="king-mini-check dsolo-x" aria-hidden="true"><Icon icon={X} /></span>}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

// ── 제보 ─────────────────────────────────────────────────────────────────────
function ReportSheet({ word, result, onSend, onClose }: { word: string; result: { error: string | null } | null; onSend: (t: string) => void; onClose: () => void }) {
  const [t, setT] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!result) return;
    setBusy(false);
    if (result.error === null) onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);
  const send = () => {
    if (busy) return;
    setBusy(true);
    onSend(t.trim());
  };
  return (
    <div className="modal-back popup-back" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <Sheet id="drawsolo-report" className="modal dsolo-report-pop" title="판정 제보" onClose={onClose}>
        <p className="dsolo-line dsolo-report-note">"{word}" 그림과 AI의 답을 함께 보내요. 목숨은 돌아오지 않아요</p>
        <input type="text" value={t} maxLength={DRAW_SOLO_MEMO_MAX} placeholder="왜 억울한지 한 줄 (안 적어도 돼요)" aria-label="제보 글" autoComplete="off" autoFocus data-drawsolo-memo onChange={(e) => setT(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && send()} />
        {result?.error && <p className="error" role="alert">{result.error}</p>}
        <button type="button" className="primary" data-drawsolo-send disabled={busy} onClick={send}>
          <Icon icon={Send} /> 보내기
        </button>
      </Sheet>
    </div>
  );
}
