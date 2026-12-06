// =============================================================================
// ★★★ R142 G — 정렬 · 여백 기계 검사(게이트 A · docs/29 A1~A8 · 오차 1px) — `ui-check --align` · R142 검사들이 상태마다 부른다
//   ALIGN_JS(spec) = 화면 안에서 재는 식 하나. spec = { root: 선택자, checks: [...] } — 표시(data-col · data-align)가 붙은 요소는 저절로 재고,
//   표시가 없는 옛 빌드(고치기 전)도 같은 흠을 잡도록 검사마다 선택자를 줄 수 있다.
//   A1 줄 안 세로 가운데 { k:'A1', row, items }              — row 안의 items 중 세로로 겹치는 것끼리 세로 가운데 차 ≤ 1
//   A2 열 세로선       { k:'A2', rows, col, edge }            — rows(여러 줄) 각각의 col 의 왼쪽(edge 'left') · 오른쪽('right') 끝 차 ≤ 1
//   A3 가운데 맞춤     { k:'A3', el, within? }                — el 가운데 = 부모(within) 안쪽 가운데 ± 1
//   A4 덩어리 사이     { k:'A4', a, b }                       — a 아래 ↔ b 위 간격 > 0 이고 토큰(--gap-block · --pad-card) 중 하나 ± 1
//   A5 안쪽 여백       { k:'A5', el, input? }                 — 안 내용 상자 ↔ el 안쪽: 왼 = 오, 위 = 아래 ± 1(input = 계산된 padding 좌우 · 글 세로 가운데)
//   A6 폭 채움         { k:'A6', el, within? }                — el 오른쪽 끝 = 부모 안쪽 오른쪽 끝 ± 1
//   A7 화면 가장자리   { k:'A7', els }                        — 화면 왼쪽 여백 = 오른쪽 여백 ± 1
//   A8 잘림            { k:'A8', els }                        — 요소 상자가 넘침을 자르는 조상(overflow ≠ visible) 밖으로 나가지 않음 ± 0.5
//   저절로: root 안 [data-col] → 가장 가까운 [data-cols] 묶음 · 같은 이름끼리 A2(data-col-edge="right" 면 오른쪽) · [data-align="center"] → A3 · [data-align="fill"] → A6
// =============================================================================

export const ALIGN_JS = (spec) => `JSON.stringify((() => {
  const spec = ${JSON.stringify(spec)};
  const root = spec.root ? document.querySelector(spec.root) : document.body;
  const out = { fails: [], n: 0, none: !root };
  // ★★★ R143 0-3 (docs/30 §0 첫 구멍) — 대상을 못 찾으면 빈 결과로 넘어가지 않는다: 뿌리 없음 · 검사마다 기대 개수(min · 기본 1)에 못 미치면 A0 실패(c.opt 면 뺌)
  if (!root) { out.fails.push({ k: 'A0', what: '뿌리 없음 ' + spec.root, d: 0 }); return out; }
  const vis = (e) => { if (!e || !e.getClientRects().length) return false; const cs = getComputedStyle(e); return cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.05; };
  const R = (e) => e.getBoundingClientRect();
  const r1 = (x) => Math.round(x * 10) / 10;
  const nm = (e) => (e.getAttribute('data-col') || e.getAttribute('aria-label') || (e.className && e.className.baseVal === undefined ? String(e.className) : '') || e.tagName).toString().split(' ')[0].slice(0, 24);
  const fail = (k, what, d) => out.fails.push({ k, what, d: r1(d) });
  const all = (sel, base = root) => sel ? [...base.querySelectorAll(sel)].filter(vis) : [];
  const inner = (e) => { const r = R(e); const cs = getComputedStyle(e); return { l: r.left + parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft), r: r.right - parseFloat(cs.borderRightWidth) - parseFloat(cs.paddingRight), t: r.top + parseFloat(cs.borderTopWidth) + parseFloat(cs.paddingTop), b: r.bottom - parseFloat(cs.borderBottomWidth) - parseFloat(cs.paddingBottom) }; };
  const contentBox = (e) => {
    // 안 내용(보이는 자식 요소 + 글 줄)의 합친 상자
    const rs = [];
    for (const c of e.childNodes) {
      if (c.nodeType === 3 && c.textContent.trim()) { const rg = document.createRange(); rg.selectNodeContents(c); const b = rg.getBoundingClientRect(); if (b.width) rs.push(b); }
      else if (c.nodeType === 1 && vis(c) && getComputedStyle(c).position !== 'absolute') rs.push(R(c));
    }
    if (!rs.length) return null;
    return { l: Math.min(...rs.map((b) => b.left)), r: Math.max(...rs.map((b) => b.right)), t: Math.min(...rs.map((b) => b.top)), b: Math.max(...rs.map((b) => b.bottom)) };
  };
  const tokens = (e) => { const cs = getComputedStyle(e); return ['--gap-block', '--pad-card'].map((v) => parseFloat(cs.getPropertyValue(v))).filter((x) => x > 0); };
  const found = (c) => {
    if (c.k === 'A1') return all(c.row).reduce((n, row) => n + all(c.items, row).length, 0);
    if (c.k === 'A2') return all(c.rows).filter((row) => row.matches(c.col) || row.querySelector(c.col)).length;
    if (c.k === 'A4') return all(c.a).length && all(c.b).length ? 1 : 0;
    return all(c.el || c.els).length;
  };
  const run = (c) => {
    const nf = found(c);
    if (!c.opt && nf < (c.min ?? 1)) out.fails.push({ k: 'A0', what: c.k + ' 대상 ' + nf + '/' + (c.min ?? 1) + ' ' + String(c.row || c.rows || c.el || c.els || c.a).slice(0, 40), d: 0 });
    if (c.k === 'A1') {
      for (const row of all(c.row)) {
        const its = all(c.items, row);
        for (let i = 0; i < its.length; i += 1) for (let j = i + 1; j < its.length; j += 1) {
          const a = R(its[i]), b = R(its[j]);
          if (Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) <= 2) continue;
          out.n += 1;
          const d = Math.abs((a.top + a.bottom) / 2 - (b.top + b.bottom) / 2);
          if (d > 1) fail('A1', nm(its[i]) + '↔' + nm(its[j]), d);
        }
      }
    } else if (c.k === 'A2') {
      const xs = [];
      for (const row of all(c.rows)) { const col = row.matches(c.col) ? row : row.querySelector(c.col); if (col && vis(col)) xs.push([row, R(col)]); }
      // sameLeft — 두 열 표에서 첫 열 줄만(줄의 왼쪽 끝이 가장 왼쪽 줄과 같은 것)
      if (c.sameRight && xs.length) { const r0 = Math.max(...xs.map(([row]) => R(row).right)); for (let i = xs.length - 1; i >= 0; i -= 1) if (r0 - R(xs[i][0]).right > 1) xs.splice(i, 1); }
      if (c.sameLeft && xs.length) { const l0 = Math.min(...xs.map(([row]) => R(row).left)); for (let i = xs.length - 1; i >= 0; i -= 1) if (R(xs[i][0]).left - l0 > 1) xs.splice(i, 1); }
      if (xs.length < 2) return;
      out.n += 1;
      const v = xs.map(([, b]) => (c.edge === 'right' ? b.right : b.left));
      const d = Math.max(...v) - Math.min(...v);
      if (d > 1) fail('A2', (c.name || c.col) + ' ' + c.edge + ' [' + xs.map(([row, b], i) => (row.className || row.tagName).toString().split(' ')[0] + ':' + r1(c.edge === 'right' ? b.right : b.left)).join(' ') + ']', d);
    } else if (c.k === 'A3') {
      for (const e of all(c.el)) {
        const p = c.within ? e.closest(c.within) : e.parentElement;
        if (!p) continue;
        const ib = inner(p); const b = R(e);
        out.n += 1;
        const d = Math.abs((b.left + b.right) / 2 - (ib.l + ib.r) / 2);
        if (d > 1) fail('A3', nm(e), d);
      }
    } else if (c.k === 'A4') {
      const a = all(c.a)[0], b = all(c.b)[0];
      if (!a || !b) return;
      out.n += 1;
      const gap = R(b).top - R(a).bottom;
      const tk = tokens(c.tokenOf ? (document.querySelector(c.tokenOf) || a.parentElement) : a.parentElement);
      const ok = gap > 0.5 && (!tk.length || tk.some((t) => Math.abs(gap - t) <= 1) || c.anyPositive);
      if (!ok) fail('A4', nm(a) + '→' + nm(b) + ' 간격 ' + r1(gap) + ' (토큰 ' + tk.join('/') + ')', gap);
    } else if (c.k === 'A5') {
      for (const e of all(c.el)) {
        out.n += 1;
        if (c.input || e.tagName === 'INPUT') {
          const cs = getComputedStyle(e);
          const d = Math.abs(parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight));
          if (d > 1) fail('A5', nm(e) + ' 좌우 안쪽', d);
          continue;
        }
        const ib = inner(e), cb = contentBox(e);
        if (!cb) continue;
        const dx = Math.abs((cb.l - ib.l) - (ib.r - cb.r));
        const dy = Math.abs((cb.t - ib.t) - (ib.b - cb.b));
        if (!c.yOnly && dx > 1) fail('A5', nm(e) + ' 좌우', dx);
        if (!c.xOnly && dy > 1) fail('A5', nm(e) + ' 위아래', dy);
      }
    } else if (c.k === 'A6') {
      for (const e of all(c.el)) {
        const p = c.within ? e.closest(c.within) : e.parentElement;
        if (!p) continue;
        out.n += 1;
        const d = Math.abs(inner(p).r - R(e).right);
        if (d > 1) fail('A6', nm(e) + ' 오른쪽 끝', d);
      }
    } else if (c.k === 'A7') {
      for (const e of all(c.els)) {
        const b = R(e);
        out.n += 1;
        const d = Math.abs(b.left - (innerWidth - b.right));
        if (d > 1) fail('A7', nm(e) + ' 좌우 여백', d);
      }
    } else if (c.k === 'A8') {
      for (const e of all(c.els)) {
        const b = R(e);
        out.n += 1;
        for (let p = e.parentElement; p && p !== document.documentElement; p = p.parentElement) {
          const cs = getComputedStyle(p);
          if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue;
          // 칸 안 스크롤(overflow auto · scroll 이고 실제로 넘침)은 된다(docs/27 §1) — 스크롤로 닿는 줄은 잘림이 아니다(docs/29 예외)
          if (/auto|scroll/.test(cs.overflowY + cs.overflowX) && (p.scrollHeight > p.clientHeight + 1 || p.scrollWidth > p.clientWidth + 1)) break;
          const pb = R(p);
          const d = Math.max(pb.left - b.left, b.right - pb.right, cs.overflowY === 'visible' ? 0 : pb.top - b.top, cs.overflowY === 'visible' ? 0 : b.bottom - pb.bottom);
          if (d > 0.5) { fail('A8', nm(e) + ' 잘림(' + nm(p) + ')', d); break; }
        }
      }
    }
  };
  for (const c of spec.checks || []) run(c);
  // ── 저절로(표시)
  const groups = new Map();
  for (const e of all('[data-col]')) {
    const box = e.closest('[data-cols]') || root;
    // 여러 열 표(PC 라이어 표 두 열 · 휴대폰 두 열 순위)는 같은 열의 줄끼리만 — 줄(li · [data-row])의 왼쪽 끝이 같은 것
    const row = e.closest('li, [data-row]');
    const key = box.__alignKey ?? (box.__alignKey = {});
    const ck = (row ? Math.round(R(row).left / 4) : 0) + ':' + (box === root ? 'root' : 'box');
    if (!key[ck]) key[ck] = {};
    const gk = key[ck];
    if (!groups.has(gk)) groups.set(gk, new Map());
    void gk;
    const g = groups.get(gk);
    const name = e.getAttribute('data-col');
    if (!g.has(name)) g.set(name, []);
    g.get(name).push(e);
  }
  for (const g of groups.values()) for (const [name, els] of g) {
    if (els.length < 2) continue;
    out.n += 1;
    const edge = els[0].getAttribute('data-col-edge') === 'right' ? 'right' : 'left';
    const v = els.map((e) => (edge === 'right' ? R(e).right : R(e).left));
    const d = Math.max(...v) - Math.min(...v);
    if (d > 1) fail('A2', 'data-col=' + name + ' ' + edge, d);
  }
  for (const e of all('[data-align="center"]')) { const p = e.parentElement; const ib = inner(p); const b = R(e); out.n += 1; const d = Math.abs((b.left + b.right) / 2 - (ib.l + ib.r) / 2); if (d > 1) fail('A3', nm(e) + ' (data-align)', d); }
  for (const e of all('[data-align="fill"]')) { const p = e.parentElement; out.n += 1; const d = Math.abs(inner(p).r - R(e).right); if (d > 1) fail('A6', nm(e) + ' (data-align fill)', d); }
  return out;
})())`;

/** 상태 하나를 재서 표 줄 · 실패 목록에 넣는다 */
export async function alignAt(H, screen, size, spec, rows, bad) {
  const m = JSON.parse(await H.evaluate(ALIGN_JS(spec)));
  // ★★★ R143 — 잰 것이 하나도 없으면(빈 스펙 · 표시 없음) 통과가 아니라 A0 실패(docs/30 §0 — R142 라이어 토론 · 변론 · 2명 끝 25줄이 잰 수 0 으로 ✓ 였다)
  if (!m.n && !m.fails.length) m.fails.push({ k: 'A0', what: '잰 것 0', d: 0 });
  const by = {};
  for (const f of m.fails) by[f.k] = (by[f.k] ?? 0) + 1;
  const cell = (k) => (by[k] ? `✗${by[k]}` : '✓');
  rows.push(`| ${screen} | ${size} | ${['A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8'].map(cell).join(' | ')} | ${m.n} | ${m.fails.slice(0, 4).map((f) => `${f.k} ${f.what} ${f.d}`).join('<br>') || '—'} |`);
  if (m.fails.length) bad.push({ screen, size, fails: m.fails });
  return m;
}
export const ALIGN_HEAD = ['| 화면 | 크기 | A0(대상) | A1 | A2 | A3 | A4 | A5 | A6 | A7 | A8 | 잰 수 | 걸린 것 |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|'];
