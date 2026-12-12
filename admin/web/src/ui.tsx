// ★★★ R147 2부 — 관리 화면 공통 부품(게임 부품 · 토큰 그대로: .card · button.primary · .ghost · .tiny · .badge · 묻는 창 ConfirmModal)
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import Icon from '../../../client/src/Icon.js';
import ConfirmModal, { type ConfirmTone } from '../../../client/src/ConfirmModal.js';

export function usePoll<T>(
  load: () => Promise<T>,
  everyMs = 30_000,
  deps: unknown[] = [],
): {
  data: T | null;
  error: string | null;
  reload: () => void;
  loading: boolean;
} {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const seq = useRef(0);
  const reload = useCallback(() => {
    const my = ++seq.current;
    setLoading(true);
    load()
      .then((v) => {
        if (my === seq.current) {
          setData(v);
          setError(null);
        }
      })
      .catch((e: Error) => {
        if (my === seq.current) setError(e.message);
      })
      .finally(() => {
        if (my === seq.current) setLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => {
    reload();
    if (!everyMs) return undefined;
    // 화면이 보일 때만 새로
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') reload();
    }, everyMs);
    return () => clearInterval(t);
  }, [reload, everyMs]);
  return { data, error, reload, loading };
}

/** 휴대폰 꼴인가(main.tsx 가 창 폭 760 으로 html.ui-mobile 을 단다) — 크기가 바뀌면 다시 그린다 */
export function useIsMobile(): boolean {
  const get = () => document.documentElement.classList.contains('ui-mobile');
  const [m, setM] = useState(get);
  useEffect(() => {
    const on = () => setM(get());
    window.addEventListener('resize', on);
    window.addEventListener('qa:form', on);
    return () => {
      window.removeEventListener('resize', on);
      window.removeEventListener('qa:form', on);
    };
  }, []);
  return m;
}

export function Page({ title, sub, tools, children }: { title: ReactNode; sub?: ReactNode; tools?: ReactNode; children: ReactNode }) {
  return (
    <section className="qa-page" data-qa-page>
      <header className="qa-page-head">
        <div className="qa-page-title">
          <h1>{title}</h1>
          {sub && <p className="qa-sub dim">{sub}</p>}
        </div>
        {tools && <div className="qa-tools">{tools}</div>}
      </header>
      <div className="qa-page-body">{children}</div>
    </section>
  );
}

/** 결과 한 줄(성공 보라 · 실패 빨강) */
export function Result({ msg }: { msg: { ok: boolean; text: string } | null }) {
  if (!msg) return null;
  return (
    <p className={msg.ok ? 'qa-result ok' : 'qa-result bad'} role="status" data-qa-result={msg.ok ? 'ok' : 'bad'}>
      {msg.text}
    </p>
  );
}

/** 묻는 창 — [취소] [하는 일] (잃는 일 빨강 · 그 밖 보라) · 확인 창 안 표 · 글 쳐야 눌리는 단추 */
export function Ask({
  title,
  note,
  label,
  tone = 'calm',
  typeToConfirm,
  onOk,
  onCancel,
  kind,
}: {
  title: string;
  note?: ReactNode;
  label: string;
  tone?: ConfirmTone;
  typeToConfirm?: string | null;
  onOk: () => void;
  onCancel: () => void;
  kind?: string;
}) {
  const [typed, setTyped] = useState('');
  const need = typeToConfirm && typed.trim() !== typeToConfirm;
  return (
    <ConfirmModal
      kind={kind ?? 'qa'}
      title={title}
      note={
        <>
          {note}
          {typeToConfirm && (
            <label className="qa-type-confirm">
              <span className="dim">계속하려면 "{typeToConfirm}" 를 쳐 주세요</span>
              <input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" data-qa-type-confirm />
            </label>
          )}
        </>
      }
      actions={[
        {
          label,
          tone,
          disabled: !!need,
          onClick: () => (need ? undefined : onOk()),
        },
      ]}
      onCancel={onCancel}
    />
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="qa-empty dim">{children}</p>;
}

export function Badge({ k, children }: { k: string; children: ReactNode }) {
  return (
    <span className={`badge qa-tag qa-tag-${k}`} data-qa-tag={k}>
      {children}
    </span>
  );
}

/** 숫자 칸인가(숫자 · 퍼센트 · 초 · "a / b" · 맞춤 .num) — 숫자 열은 머리 · 칸 모두 오른쪽(docs/29 1번 세로선) */
const isNumCell = (c: ReactNode): boolean => {
  if (typeof c === 'number') return true;
  if (typeof c === 'string') return /^[-+−]?[\d,.]+(%|초|P)?$|^[\d,]+ \/ [\d,]+$|^-$/.test(c.trim());
  const el = c as { props?: { className?: string } } | null;
  return !!el?.props?.className && /num/.test(el.props.className);
};
const labelOf = (h: ReactNode): string => (typeof h === 'string' || typeof h === 'number' ? String(h) : '');
/** 표 — 머리 줄 · 줄 구분선. ★ R148: 가로 스크롤 0 — 칸이 자리보다 넓으면 줄 카드로 쌓는다(.stack · 칸마다 data-label 이 작은 이름)
 *  잰 값: 펼친 표의 본래 폭(scrollWidth)을 기억 → 상자 폭이 그보다 좁으면 쌓고, 넓어지면 다시 편다(ResizeObserver) */
export function Table({
  head,
  rows,
  empty,
  onRow,
  wide,
}: {
  head: ReactNode[];
  rows: ReactNode[][];
  empty?: string;
  onRow?: (i: number) => void;
  cols?: string;
  wide?: number[];
}) {
  const numCol = head.map((_, j) => rows.length > 0 && rows.every((r) => isNumCell(r[j])) && rows.some((r) => r[j] !== '-'));
  const wrap = useRef<HTMLDivElement>(null);
  const natural = useRef(0);
  const [stack, setStack] = useState(false);
  const [, setTick] = useState(0);
  // 그릴 때마다 잰다: 펼친 꼴이면 표의 본래 폭(scrollWidth)을 기억하고 상자보다 넓으면 쌓는다 · 쌓인 꼴이면 상자가 본래 폭만큼 넓어졌을 때 편다
  useLayoutEffect(() => {
    const w = wrap.current;
    const t = w?.querySelector('table');
    if (!w || !t) return;
    if (!stack) {
      natural.current = t.scrollWidth;
      if (natural.current > w.clientWidth + 1) setStack(true);
    } else if (natural.current && natural.current <= w.clientWidth + 1) setStack(false);
  });
  useEffect(() => {
    const w = wrap.current;
    if (!w || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => setTick((x) => x + 1));
    ro.observe(w);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={wrap} className={stack ? 'qa-table-wrap stack' : 'qa-table-wrap'} data-qa-table={stack ? 'stack' : 'table'}>
      <table className="qa-table">
        <thead>
          <tr>
            {head.map((h, i) => (
              <th key={i} className={numCol[i] ? 'r' : undefined}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={head.length} className="qa-empty dim">
                {empty ?? '없어요'}
              </td>
            </tr>
          ) : (
            rows.map((r, i) => (
              <tr
                key={i}
                className={onRow ? 'qa-click' : undefined}
                onClick={onRow ? () => onRow(i) : undefined}
                tabIndex={onRow ? 0 : undefined}
                onKeyDown={onRow ? (e) => e.key === 'Enter' && onRow(i) : undefined}
              >
                {r.map((c, j) => (
                  <td key={j} data-label={labelOf(head[j])} className={[numCol[j] ? 'r' : '', wide?.includes(j) ? 'wide' : ''].filter(Boolean).join(' ') || undefined}>
                    {c}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

/** 칸(섹션) — 작은 굵은 흐린 제목 + 오른쪽 도구 · 내용은 .qa-box(흰 상자 안 줄들) */
export function Sec({
  title,
  tools,
  children,
  id,
  box = true,
  className,
}: {
  title: ReactNode;
  tools?: ReactNode;
  children: ReactNode;
  id?: string;
  box?: boolean;
  className?: string;
}) {
  return (
    <section className={className ? `qa-sec ${className}` : 'qa-sec'} id={id} data-qa-sec={id}>
      <div className="qa-sec-head">
        <h2>{title}</h2>
        {tools && <div className="qa-sec-tools">{tools}</div>}
      </div>
      {box ? <div className="qa-box">{children}</div> : children}
    </section>
  );
}

/** 이름 · 값 한 줄 · ★ R152 D-2 wrap = 값이 길면 두 줄까지(넘치면 …) — 실제로 올 수 있는 가장 긴 값이 한 줄에 안 들어가는 줄만(서버 칸 버전 · 지금 · 서비스) */
export function Row({ k, children, to, onClick, chev, qa, wrap }: { k: ReactNode; children?: ReactNode; to?: string; onClick?: () => void; chev?: boolean; qa?: string; wrap?: boolean }) {
  const inner = (
    <>
      <span className="k">{k}</span>
      <span className="v">{children}</span>
      {chev && (
        <span className="qa-chev" aria-hidden="true">
          ›
        </span>
      )}
    </>
  );
  if (to)
    return (
      <A to={to} className="qa-r">
        {inner}
      </A>
    );
  if (onClick)
    return (
      <button type="button" className="qa-r" onClick={onClick} data-qa-row={qa}>
        {inner}
      </button>
    );
  return <div className={wrap ? 'qa-r wrap2' : 'qa-r'}>{inner}</div>;
}

/** 묶음 단추(.seg) — ★ R152 D-1(R151 gpt 사진 검수 4): 한 줄에 안 들어가면 같은 폭 칸 둘씩(.seg.grid2 — 넷이면 2 × 2) · 3 + 1 처럼 감기지 않게
 *  잰 값: 펼친 꼴에서 첫 단추와 끝 단추의 윗변이 다르면(감김) 그때 상자 폭을 기억하고 칸 꼴로 · 상자가 그보다 넓어지면 다시 펴 본다(ResizeObserver — Table 과 같은 길)
 *  단추 수가 홀수면 칸 꼴로 바꾸지 않는다(2 × 2 가 안 됨) */
export function Seg({ children, label }: { children: ReactNode; label?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const wrapW = useRef(0);
  const [grid, setGrid] = useState(false);
  const [, setTick] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const bs = el.querySelectorAll<HTMLElement>(':scope > .seg-btn');
    if (!grid) {
      if (bs.length < 4 || bs.length % 2 !== 0) return;
      const a = bs[0]!.getBoundingClientRect();
      const b = bs[bs.length - 1]!.getBoundingClientRect();
      if (b.top > a.top + 2) {
        wrapW.current = el.clientWidth;
        setGrid(true);
      }
    } else if (el.clientWidth > wrapW.current + 1) setGrid(false);
  });
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => setTick((x) => x + 1));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={ref} className={grid ? 'seg grid2' : 'seg'} data-qa-seg={grid ? 'grid' : 'line'} role="group" aria-label={label}>
      {children}
    </div>
  );
}

/** 상태 낱말 — 점(색) + 글자(색만으로 가르지 않는다) */
export function State({ k, children }: { k: string; children: ReactNode }) {
  return (
    <span className={`qa-state ${k}`} data-qa-state={k}>
      <i className="qa-dot" aria-hidden="true" />
      <span className="qa-state-t">{children}</span>
    </span>
  );
}

/** 창 — 휴대폰 = 아래에서 올라옴 · PC = 가운데(게임 창 부품 .modal-back · .modal 위) · [닫기] 단추 */
export function Sheet({ title, onClose, children, kind }: { title: ReactNode; onClose: () => void; children: ReactNode; kind?: string }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="modal-back popup-back qa-sheet-back" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal qa-sheet" role="dialog" aria-modal="true" data-qa-sheet={kind ?? 'sheet'}>
        <div className="qa-sheet-head">
          <h2>{title}</h2>
          <button type="button" className="ghost" onClick={onClose} data-qa-sheet-close>
            <Icon icon={X} /> 닫기
          </button>
        </div>
        <div className="qa-sheet-body">{children}</div>
      </div>
    </div>
  );
}

/** 작은 막대(숫자가 주인공 · 색은 토큰만) */
export function Bar({ v, max, tone = 'accent' }: { v: number; max: number; tone?: 'accent' | 'ok' | 'bad' | 'dim' }) {
  const w = max > 0 ? Math.max(0, Math.min(100, (v / max) * 100)) : 0;
  return (
    <span className={`qa-bar qa-bar-${tone}`} aria-hidden="true">
      <i style={{ width: `${w}%` }} />
    </span>
  );
}

export const go = (to: string): void => {
  window.history.pushState(null, '', to);
  window.dispatchEvent(new Event('qa:nav'));
  // "/#todo" 같은 칸 주소 — 그려진 뒤 그 칸으로(내용 칸 안에서만 움직인다 — 화면 전체는 스크롤 0)
  const h = to.split('#')[1];
  const main = document.querySelector('[data-qa-main]');
  if (h && /^[a-z]+$/.test(h)) setTimeout(() => document.getElementById(h)?.scrollIntoView({ block: 'start' }), 120);
  else if (main) main.scrollTop = 0;
};
export function A({ to, children, className, ...rest }: { to: string; children: ReactNode; className?: string } & Record<`data-${string}`, string | undefined>) {
  return (
    <a
      href={to}
      className={className}
      {...rest}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.button !== 0) return;
        e.preventDefault();
        go(to);
      }}
    >
      {children}
    </a>
  );
}
