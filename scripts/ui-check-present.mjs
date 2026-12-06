// =============================================================================
// ★★★ R143 0-3 (docs/30 §2) — "있다 · 보인다 · 쓸 수 있다"를 따로 재는 공통 함수(모든 엔진 · 모든 부분이 같은 것을 부른다)
//
//   PRESENT_JS(spec) = 화면 안에서 재는 식 하나. spec = { items: [...], scrollAllow?: [선택자] }
//   item = { name, sel, count?(정확히) | min?(이상), size?: { w?, h?, min? }, contrast?: true, solid?: true }
//     있다     — 선택자에 맞는 요소 수(display · visibility · 상자 크기 > 0 인 것만 "보이는 것"으로 따로 셈) · 기대 개수에 못 미치면 실패
//     보인다   — 칠해지는 크기(폭 · 높이 > 0 · size 를 주면 그 값 ± 1) · 투명도 · 가려짐(가운데 + 가장자리 안쪽 네 점의 elementFromPoint 가 자기/자식)
//               · 잘림(넘침을 자르는 조상 · 화면 · 보이는 영역 밖) · 대비(contrast — 글 색 ↔ 실제로 칠해진 바탕 색 4.5:1 · 그라데이션 · 그림 바탕은 '잴 수 없음')
//     solid    — 안쪽 색 점처럼 "칠한 바탕"이 있어야 하는 것: 계산된 바탕 색이 투명이 아니고 그 칸이 0×0 이 아님
//   화면 스크롤 — 문서 · 창(innerWidth/Height) · 허용한 칸(scrollAllow) 밖의 칸 안 스크롤
//   반환: { items: [{ name, n, vis, fails: [..] }], page: { sh, ih, sw, iw, ok }, inner: [...], fails: n }
//   ★ 게이트 A(ui-check-align)와 달리 **대상을 못 찾으면 실패**다(빈 결과로 넘어가지 않는다 — docs/30 §0 첫 구멍).
// =============================================================================

export const PRESENT_JS = (spec) => `JSON.stringify((() => {
  const spec = ${JSON.stringify(spec)};
  const vv = window.visualViewport;
  const VT = vv ? vv.offsetTop : 0, VB = vv ? vv.offsetTop + vv.height : innerHeight;
  const R = (e) => e.getBoundingClientRect();
  const r1 = (x) => Math.round(x * 10) / 10;
  const shown = (e) => { if (!e.getClientRects().length) return false; const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') return false; let o = 1; for (let p = e; p && p !== document.documentElement; p = p.parentElement) o *= Number(getComputedStyle(p).opacity); return o > 0.05; };
  const parse = (c) => { const m = String(c).match(/rgba?\\(([^)]+)\\)/); if (!m) return null; const v = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: v[0], g: v[1], b: v[2], a: v.length > 3 ? v[3] : 1 }; };
  const lum = (c) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const bgOf = (e) => {
    // 실제로 칠해진 바탕(투명이면 조상으로) — 그라데이션 · 그림 바탕을 만나면 잴 수 없음
    const stack = [];
    for (let p = e; p; p = p.parentElement) {
      const cs = getComputedStyle(p);
      if (cs.backgroundImage && cs.backgroundImage !== 'none') return { img: true };
      const c = parse(cs.backgroundColor);
      if (c && c.a > 0) { stack.push(c); if (c.a >= 0.99) break; }
    }
    let out = { r: 255, g: 255, b: 255 };
    for (let i = stack.length - 1; i >= 0; i -= 1) { const c = stack[i]; out = { r: c.r * c.a + out.r * (1 - c.a), g: c.g * c.a + out.g * (1 - c.a), b: c.b * c.a + out.b * (1 - c.a) }; }
    return out;
  };
  const contrast = (e) => {
    const fg = parse(getComputedStyle(e).color); const bg = bgOf(e);
    if (!fg || bg.img) return null;
    const a = lum(fg), b = lum(bg);
    return r1((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05));
  };
  // 큰 글(WCAG 1.4.3 — 굵은 18.66px 이상 · 24px 이상)은 3:1 · 일반 글 4.5:1
  const isLarge = (e) => { const cs = getComputedStyle(e); const fs = parseFloat(cs.fontSize); return fs >= 24 || (fs >= 18.66 && Number(cs.fontWeight) >= 700); };
  // 칸 안 스크롤 목록에서 지금 보이는 범위 밖에 있는 줄(스크롤로 닿음) — 가려짐 · 잘림이 아니다(docs/29 예외)
  const scrolledOut = (e) => { const b = R(e); for (let p = e.parentElement; p && p !== document.documentElement; p = p.parentElement) { const cs = getComputedStyle(p); if (/auto|scroll/.test(cs.overflowY + cs.overflowX) && (p.scrollHeight > p.clientHeight + 1 || p.scrollWidth > p.clientWidth + 1)) { const pb = R(p); return b.bottom > pb.bottom + 1 || b.top < pb.top - 1 || b.right > pb.right + 1 || b.left < pb.left - 1; } } return false; };
  // fan: 펼친 카드 손(블랙잭) — 옆 카드에 덮이는 것은 그린 그대로다. 왼쪽 위 글자 자리(0.2,0.2)만 자기여야 한다.
  const hidBy = (e, fan) => {
    const b = R(e);
    const pts = [[0.5, 0.5], [0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8]].map(([fx, fy]) => [b.left + b.width * fx, b.top + b.height * fy]);
    const bad = [];
    for (const [x, y] of pts) {
      if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) { bad.push('화면밖'); continue; }
      const t = document.elementFromPoint(x, y);
      if (fan && t && !(x === pts[1][0] && y === pts[1][1])) { const o = t.closest(fan); if (o && o !== e && o.parentElement === e.parentElement) continue; }
      if (!t || !(t === e || e.contains(t) || t.contains(e))) bad.push(t ? (String(t.className || t.tagName).split(' ')[0]).slice(0, 24) : '없음');
    }
    return bad;
  };
  const clipOf = (e) => {
    const b = R(e);
    if (b.bottom > VB + 1 || b.top < VT - 1 || b.left < -1 || b.right > innerWidth + 1) return '보이는 영역 밖';
    for (let p = e.parentElement, q = e; p && p !== document.documentElement; q = p, p = p.parentElement) {
      if (getComputedStyle(q).position === 'fixed') break; // 화면에 붙은 칸은 조상의 넘침 자르기를 받지 않는다(변형 조상 없을 때)
      const cs = getComputedStyle(p);
      if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue;
      if (/auto|scroll/.test(cs.overflowY + cs.overflowX) && (p.scrollHeight > p.clientHeight + 1 || p.scrollWidth > p.clientWidth + 1)) return null; // 칸 안 스크롤로 닿음
      const pb = R(p);
      const d = Math.max(pb.left - b.left, b.right - pb.right, pb.top - b.top, b.bottom - pb.bottom);
      if (d > 1) return '잘림(' + String(p.className || p.tagName).split(' ')[0].slice(0, 20) + ' ' + r1(d) + 'px)';
    }
    return null;
  };
  const items = [];
  let nf = 0;
  for (const it of spec.items || []) {
    // ownText: 자기 글(자식 요소 글 빼고)이 이 식에 맞는 요소만 · not: 이 선택자 안쪽은 뺀다(R143 A — 판 안 두 번째 초 숫자)
    const own = (e) => [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
    const all = [...document.querySelectorAll(it.sel)].filter((e) => (!it.ownText || new RegExp(it.ownText).test(own(e))) && (!it.not || !e.closest(it.not)));
    const vis = all.filter(shown);
    const fails = [];
    const warns = [];
    const want = it.count ?? it.min ?? 1;
    if (it.count !== undefined ? vis.length !== it.count : vis.length < want) fails.push('있다 ' + vis.length + '/' + (it.count ?? '≥' + want) + (all.length !== vis.length ? ' (DOM ' + all.length + ')' : ''));
    const sample = vis.slice(0, it.sampleAll ? vis.length : 12);
    for (const e of sample) {
      const b = R(e);
      const tag = (it.name || it.sel) + (vis.length > 1 ? '#' + vis.indexOf(e) : '');
      if (b.width < 0.5 || b.height < 0.5) { fails.push(tag + ' 0×0'); continue; }
      if (it.size) {
        if (it.size.min && (b.width < it.size.min || b.height < it.size.min)) fails.push(tag + ' 작음 ' + r1(b.width) + '×' + r1(b.height));
        if (it.size.w && Math.abs(b.width - it.size.w) > 1) fails.push(tag + ' 폭 ' + r1(b.width) + '≠' + it.size.w);
        if (it.size.h && Math.abs(b.height - it.size.h) > 1) fails.push(tag + ' 높이 ' + r1(b.height) + '≠' + it.size.h);
      }
      if (it.solid) { const c = parse(getComputedStyle(e).backgroundColor); if (!c || c.a < 0.05) fails.push(tag + ' 바탕 없음'); }
      if (scrolledOut(e)) continue;
      if (!it.noHit) { const h = hidBy(e, it.fan ? it.sel : null); if (h.length >= 3) fails.push(tag + ' 가려짐(' + h.slice(0, 2).join(',') + ')'); }
      if (!it.noClip) { const c = clipOf(e); if (c) fails.push(tag + ' ' + c); }
      if (it.contrast) { const c = contrast(e); const need = it.contrast === true ? (isLarge(e) ? 3 : 4.5) : it.contrast; if (c !== null && c < need) (it.knownLow ? warns : fails).push(tag + ' 대비 ' + c + '<' + need + (it.knownLow ? ' (' + it.knownLow + ')' : '')); }
    }
    if (fails.length) nf += 1;
    items.push({ name: it.name || it.sel, n: all.length, vis: vis.length, fails: fails.slice(0, 6), warns: [...new Set(warns)].slice(0, 2) });
  }
  const se = document.scrollingElement;
  const page = { sh: se.scrollHeight, ih: innerHeight, sw: se.scrollWidth, iw: innerWidth, ok: se.scrollHeight <= innerHeight + 1 && se.scrollWidth <= innerWidth + 1 };
  if (!page.ok) nf += 1;
  // 칸 안 스크롤 — 허용한 칸 밖에서 스크롤 막대가 생기면(창 · 팝업 안 포함 · docs/29 13)
  const allow = (spec.scrollAllow || []).concat(['.chat-log', '.emoji-grid', '.draw-chat-log']);
  const inner = [];
  for (const el of document.querySelectorAll('body *')) {
    if (!shown(el)) continue;
    const cs = getComputedStyle(el);
    if (!/(auto|scroll)/.test(cs.overflowY + cs.overflowX)) continue;
    if (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1) {
      if (allow.some((a) => el.matches(a) || el.closest(a))) continue;
      inner.push(String(el.className || el.tagName).split(' ').slice(0, 2).join('.') + ' ' + el.scrollHeight + '/' + el.clientHeight);
    }
  }
  // 창(팝업) 안 스크롤 막대는 흠(docs/29 13) — 허용 목록에 없으면 실패 · 판 칸 안 스크롤은 된다(docs/27 §1 — 기록만)
  const winScroll = inner.filter((x) => false);
  for (const el of document.querySelectorAll('.modal *, .sheet-frame *, [role=dialog] *')) {
    if (!shown(el)) continue;
    const cs = getComputedStyle(el);
    if (!/(auto|scroll)/.test(cs.overflowY)) continue;
    if (el.scrollHeight > el.clientHeight + 1 && !allow.some((a) => el.matches(a) || el.closest(a)) && !(spec.winScrollAllow || []).some((a) => el.matches(a))) winScroll.push(String(el.className || el.tagName).split(' ')[0] + ' ' + el.scrollHeight + '/' + el.clientHeight);
  }
  if (winScroll.length) nf += 1;
  return { items, page, inner: inner.slice(0, 6), winScroll: winScroll.slice(0, 4), fails: nf };
})())`;

export async function presentAt(P, spec) {
  return JSON.parse(await P.evaluate(PRESENT_JS(spec)));
}
export const presentLine = (m) => `${m.items.map((i) => (i.fails.length ? `✗ ${i.name}: ${i.fails.join(' · ')}` : `✓ ${i.name} ${i.vis}${i.warns?.length ? ` ⚠ ${i.warns.join(' · ')}` : ''}`)).join('<br>')}${m.page.ok ? '' : `<br>✗ 화면 스크롤 ${m.page.sh - m.page.ih}`}${m.winScroll?.length ? `<br>✗ 창 안 스크롤 ${m.winScroll.join(' / ')}` : ''}`;
