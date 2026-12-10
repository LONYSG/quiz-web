// ★★★ R147 2부 — 관리 화면 공통 부품(게임 부품 · 토큰 그대로: .card · button.primary · .ghost · .tiny · .badge · 묻는 창 ConfirmModal)
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import ConfirmModal, { type ConfirmTone } from '../../../client/src/ConfirmModal.js';

export function usePoll<T>(load: () => Promise<T>, everyMs = 30_000, deps: unknown[] = []): { data: T | null; error: string | null; reload: () => void; loading: boolean } {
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
      actions={[{ label, tone, disabled: !!need, onClick: () => (need ? undefined : onOk()) }]}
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

/** 칸 안 스크롤 표 — 머리 줄 고정 · 몸통만 스크롤 */
/** 숫자 칸인가(숫자 · 퍼센트 · 초 · "a / b" · 맞춤 .num) — 숫자 열은 머리 · 칸 모두 오른쪽(docs/29 1번 세로선) */
const isNumCell = (c: ReactNode): boolean => {
  if (typeof c === 'number') return true;
  if (typeof c === 'string') return /^[-+−]?[\d,.]+(%|초|P)?$|^[\d,]+ \/ [\d,]+$|^-$/.test(c.trim());
  const el = c as { props?: { className?: string } } | null;
  return !!el?.props?.className && /num/.test(el.props.className);
};
export function Table({ head, rows, empty, onRow, cols }: { head: ReactNode[]; rows: ReactNode[][]; empty?: string; onRow?: (i: number) => void; cols?: string }) {
  const numCol = head.map((_, j) => rows.length > 0 && rows.every((r) => isNumCell(r[j])) && rows.some((r) => r[j] !== '-'));
  return (
    <div className="qa-table-wrap qa-scroll" data-qa-scroll>
      <table className="qa-table" style={cols ? ({ '--qa-cols': cols } as React.CSSProperties) : undefined}>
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
              <tr key={i} className={onRow ? 'qa-click' : undefined} onClick={onRow ? () => onRow(i) : undefined} tabIndex={onRow ? 0 : undefined} onKeyDown={onRow ? (e) => e.key === 'Enter' && onRow(i) : undefined}>
                {r.map((c, j) => (
                  <td key={j} className={numCol[j] ? 'r' : undefined}>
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
};
export function A({ to, children, className }: { to: string; children: ReactNode; className?: string }) {
  return (
    <a
      href={to}
      className={className}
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
