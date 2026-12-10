// ★ R148 1부 B-4 — 찬종-확인.md 를 화면에: 글 그대로 + 꾸밈은 마크다운 표 · 굵은 글 · 링크 · 번호/점 목록 · 제목만
//   ★ HTML 로 넣지 않는다(dangerouslySetInnerHTML 없음) — 모든 글은 React 글 마디 → 보고 · 할 일에 <script> 가 들어 있어도 글자로만 보인다
//   링크는 http(s) 만 a 로(그 밖 — javascript: · 파일 경로 — 은 글자 그대로)
import { Fragment, type ReactNode } from 'react';

const SAFE_URL = /^https?:\/\/[^\s<>"']+$/;

/** 한 줄 안 꾸밈: **굵게** · `코드` · [글](주소) · 맨 주소 */
export function inline(text: string, key = 'i'): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\*\*([^*]+)\*\*|`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)|(https?:\/\/[^\s<>()"']+)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const k = `${key}-${i++}`;
    if (m[1] !== undefined) out.push(<b key={k}>{inline(m[1], k)}</b>);
    else if (m[2] !== undefined) out.push(<code key={k}>{m[2]}</code>);
    else if (m[3] !== undefined) {
      const url = m[4]!;
      out.push(
        SAFE_URL.test(url) ? (
          <a key={k} href={url} target="_blank" rel="noopener noreferrer">
            {m[3]}
          </a>
        ) : (
          <span key={k}>{m[3]}</span>
        ),
      );
    } else if (m[5] !== undefined) {
      out.push(
        <a key={k} href={m[5]} target="_blank" rel="noopener noreferrer">
          {m[5]}
        </a>,
      );
    }
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

const cells = (l: string): string[] =>
  l
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());

export function Markdown({ text }: { text: string }) {
  const lines = String(text ?? '')
    .replace(/\r/g, '')
    .split('\n');
  const blocks: ReactNode[] = [];
  let i = 0;
  let b = 0;
  while (i < lines.length) {
    const l = lines[i]!;
    const key = `b${b++}`;
    if (!l.trim()) {
      i += 1;
      continue;
    }
    const h = /^(#{1,4})\s+(.*)$/.exec(l);
    if (h) {
      const lvl = Math.min(4, h[1]!.length + 1);
      const Tag = `h${lvl}` as 'h2' | 'h3' | 'h4';
      blocks.push(<Tag key={key}>{inline(h[2]!, key)}</Tag>);
      i += 1;
      continue;
    }
    if (/^\s*\|/.test(l)) {
      const rows: string[][] = [];
      while (i < lines.length && /^\s*\|/.test(lines[i]!)) {
        if (!/^\s*\|?\s*:?-{2,}/.test(lines[i]!)) rows.push(cells(lines[i]!));
        i += 1;
      }
      const head = rows[0] ?? [];
      const n = Math.max(1, ...rows.map((r) => r.length));
      blocks.push(
        <div key={key} className="qa-mdt" role="table" style={{ ['--n' as string]: n }}>
          {rows.map((r, ri) => (
            <div key={ri} className={ri === 0 ? 'qa-mdt-row h' : 'qa-mdt-row'} role="row">
              {Array.from({ length: n }, (_, ci) => (
                <span key={ci} role={ri === 0 ? 'columnheader' : 'cell'} data-h={ri === 0 ? undefined : (head[ci] ?? '')}>
                  {inline(r[ci] ?? '', `${key}-${ri}-${ci}`)}
                </span>
              ))}
            </div>
          ))}
        </div>,
      );
      continue;
    }
    if (/^\s*(\d+\.|[-*])\s+/.test(l)) {
      const ordered = /^\s*\d+\./.test(l);
      const items: string[] = [];
      while (i < lines.length && /^\s*(\d+\.|[-*])\s+/.test(lines[i]!) && /^\s*\d+\./.test(lines[i]!) === ordered) {
        items.push(lines[i]!.replace(/^\s*(\d+\.|[-*])\s+/, ''));
        i += 1;
      }
      const List = ordered ? 'ol' : 'ul';
      blocks.push(
        <List key={key}>
          {items.map((t, ti) => (
            <li key={ti}>{inline(t, `${key}-${ti}`)}</li>
          ))}
        </List>,
      );
      continue;
    }
    const para: string[] = [];
    while (i < lines.length && lines[i]!.trim() && !/^(#{1,4}\s|\s*\||\s*(\d+\.|[-*])\s+)/.test(lines[i]!)) {
      para.push(lines[i]!);
      i += 1;
    }
    blocks.push(
      <p key={key}>
        {para.map((t, ti) => (
          <Fragment key={ti}>
            {ti > 0 && <br />}
            {inline(t, `${key}-${ti}`)}
          </Fragment>
        ))}
      </p>,
    );
  }
  return <div className="qa-md">{blocks}</div>;
}
