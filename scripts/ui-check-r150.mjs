// =============================================================================
// ★★★ R150 C — 사무실 테마 글 · 점선 대비(V132-0 §6 "초급/고급 점선 · 흐린 글이 검은 바탕에 묻힘")
//   화면 목록(--catalog)에 붙는다: QW_THEME=office(ui-check-pw openPage 가 첫 그림 전에 테마를 넣음) + R150_CONTRAST=1
//   보이는 글 전부(바탕 ↔ 글 · 흐린 글 · 고른 것/안 고른 것 — 투명도로 흐리게 한 것은 바탕과 섞은 실제 색으로) 4.5:1(큰 글 3:1)
//   점선 · 점 테두리(dashed · dotted) ↔ 그 칸 바깥 바탕 3:1 · 꺼진 단추(:disabled 와 그 안)는 셈만(WCAG 예외) · 그라데이션 · 그림 바탕은 '잴 수 없음'
//   표 tmp/r149/<tag>-contrast-*.json(짝마다 가장 낮은 값) — catalog 표의 걸린 것 칸에도 '대비' 로 나온다
// =============================================================================
export const CONTRAST_JS = `JSON.stringify((() => {
  const parse = (c) => { const s = String(c); let m = s.match(/rgba?\\(([^)]+)\\)/); if (m) { const v = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: v[0], g: v[1], b: v[2], a: v.length > 3 ? v[3] : 1 }; }
    m = s.match(/color\\(srgb ([^)]+)\\)/); if (m) { const v = m[1].split(/[ /]+/).filter(Boolean).map(Number); return { r: v[0] * 255, g: v[1] * 255, b: v[2] * 255, a: v.length > 3 ? v[3] : 1 }; } // color-mix 의 계산 값
    if (s === 'transparent') return { r: 0, g: 0, b: 0, a: 0 }; return null; };
  const lum = (c) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const hex = (c) => '#' + [c.r, c.g, c.b].map((x) => Math.round(x).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => ({ r: a.r * t + b.r * (1 - t), g: a.g * t + b.g * (1 - t), b: a.b * t + b.b * (1 - t) });
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return Math.round(((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)) * 100) / 100; };
  // ★★★ R152 C — 그라데이션 바탕도 잰다: 그 글 상자 자리에서의 색 끝점 둘(가장 밝은 · 가장 어두운)을 구해 낮은 쪽 대비로 판정
  //   linear = 글 상자 네 모서리를 그라데이션 선에 비춰 그 구간의 색(양 끝 + 구간 안 멈춤 색) · radial · conic = 멈춤 색 전부(보수적)
  //   그림(url) 바탕만 지금처럼 '잴 수 없음'(img) · 겹친 층은 아래에서 위로 섞고 층마다 밝은 끝 · 어두운 끝만 남긴다
  //   padding-box 로 덮인 border-box 층(테두리 그라데이션 · .ceremony)은 글 아래가 아니라서 뺀다
  const splitTop = (s) => { const out = []; let d = 0, cur = ''; for (const ch of s) { if (ch === '(') d++; if (ch === ')') d--; if (ch === ',' && d === 0) { out.push(cur.trim()); cur = ''; } else cur += ch; } if (cur.trim()) out.push(cur.trim()); return out; };
  const colorRe = /(rgba?\\([^)]*\\)|color\\(srgb[^)]*\\)|transparent)/;
  const gradStops = (args, L) => { const stops = []; for (const a of args) { const cm = a.match(colorRe); if (!cm) continue; const c = parse(cm[1]); const rest = a.replace(cm[1], '').trim().split(/\\s+/).filter(Boolean); const pos = rest.map((x) => (x.endsWith('%') ? parseFloat(x) / 100 : x.endsWith('px') && L ? parseFloat(x) / L : NaN)).filter((x) => !Number.isNaN(x)); if (!pos.length) stops.push({ c, p: null }); else for (const p of pos) stops.push({ c, p }); }
    if (!stops.length) return stops; if (stops[0].p === null) stops[0].p = 0; if (stops[stops.length - 1].p === null) stops[stops.length - 1].p = 1;
    for (let i = 1; i < stops.length; i++) { if (stops[i].p !== null) { stops[i].p = Math.max(stops[i].p, stops[i - 1].p); continue; } let j = i; while (stops[j].p === null) j++; const a0 = stops[i - 1].p, a1 = stops[j].p; for (let k = i; k < j; k++) stops[k].p = a0 + ((a1 - a0) * (k - i + 1)) / (j - i + 1); }
    return stops; };
  const lerp = (a, b, t) => ({ r: a.r + (b.r - a.r) * t, g: a.g + (b.g - a.g) * t, b: a.b + (b.b - a.b) * t, a: (a.a ?? 1) + ((b.a ?? 1) - (a.a ?? 1)) * t });
  const at = (stops, t) => { if (t <= stops[0].p) return stops[0].c; for (let i = 1; i < stops.length; i++) if (t <= stops[i].p) { const s0 = stops[i - 1], s1 = stops[i]; return s1.p > s0.p ? lerp(s0.c, s1.c, (t - s0.p) / (s1.p - s0.p)) : s1.c; } return stops[stops.length - 1].c; };
  const layerColors = (g, box, tr) => { // 한 그라데이션 층 → 글 상자 자리에서 나올 수 있는 색들
    const m = g.match(/^(repeating-)?(linear|radial|conic)-gradient\\((.*)\\)$/); if (!m) return null; const args = splitTop(m[3]);
    if (m[2] !== 'linear' || m[1]) return gradStops(args.filter((a) => colorRe.test(a)), 0).map((s) => s.c);
    let ang = Math.PI; const first = args[0]; let rest = args;
    if (!colorRe.test(first)) { rest = args.slice(1); const dm = first.match(/^(-?[\\d.]+)(deg|turn|rad|grad)$/); if (dm) { const v = parseFloat(dm[1]); ang = dm[2] === 'deg' ? (v * Math.PI) / 180 : dm[2] === 'turn' ? v * 2 * Math.PI : dm[2] === 'grad' ? (v * Math.PI) / 200 : v; }
      else if (/^to /.test(first)) { const w = box.width, h = box.height; const has = (k) => first.includes(k); const dx = has('right') ? 1 : has('left') ? -1 : 0, dy = has('bottom') ? 1 : has('top') ? -1 : 0; ang = dx && dy ? Math.atan2(dx * h, -dy * w) : Math.atan2(dx, -dy); } }
    const sx = Math.sin(ang), sy = -Math.cos(ang); const Lg = Math.abs(box.width * sx) + Math.abs(box.height * sy) || 1; const cx = box.left + box.width / 2, cy = box.top + box.height / 2;
    const ts = [[tr.left, tr.top], [tr.right, tr.top], [tr.left, tr.bottom], [tr.right, tr.bottom]].map(([x, y]) => Math.min(1, Math.max(0, ((x - cx) * sx + (y - cy) * sy) / Lg + 0.5)));
    const t0 = Math.min(...ts), t1 = Math.max(...ts); const stops = gradStops(rest, Lg); if (!stops.length) return null;
    return [at(stops, t0), at(stops, t1), ...stops.filter((s) => s.p > t0 && s.p < t1).map((s) => s.c)]; };
  const ends = (cs) => { if (cs.length <= 2) return cs; let lo = cs[0], hi = cs[0]; for (const c of cs) { if (lum(c) < lum(lo)) lo = c; if (lum(c) > lum(hi)) hi = c; } return [lo, hi]; };
  const bgOf = (e, tr0) => { const tr = tr0 ?? e.getBoundingClientRect(); const stack = []; let grad = false;
    for (let p = e; p; p = p.parentElement) { const cs = getComputedStyle(p);
      if (cs.backgroundImage && cs.backgroundImage !== 'none') { if (/url\\(/.test(cs.backgroundImage)) return { img: true };
        const layers = splitTop(cs.backgroundImage); const clips = splitTop(cs.backgroundClip || 'border-box'); const box = p.getBoundingClientRect(); const lay = [];
        layers.forEach((g, i) => { const clip = clips[i % clips.length]; if (clip === 'border-box' && layers.some((g2, j) => j < i && clips[j % clips.length] === 'padding-box')) return; const cols = layerColors(g, box, tr); if (!cols) return; lay.push(cols); });
        if (lay.length) { grad = true; for (const cols of lay) stack.push({ cols }); } }
      const c = parse(cs.backgroundColor); if (c && c.a > 0) stack.push({ cols: [c] });
      if ((c && c.a >= 0.99) || stack.some((s) => s.cols.every((x) => (x.a ?? 1) >= 0.99))) break; }
    let base = parse(getComputedStyle(document.body).backgroundColor) ?? { r: 255, g: 255, b: 255 }; if (base.a !== undefined && base.a < 0.99) base = { r: 255, g: 255, b: 255 };
    let cands = [base];
    for (let i = stack.length - 1; i >= 0; i -= 1) { const nx = []; for (const s of stack[i].cols) for (const u of cands) nx.push(mix(s, u, s.a ?? 1)); cands = ends(nx); }
    return { c: cands[0], cs: cands, grad }; };
  const name = (e) => (e.className && typeof e.className === 'string' && e.className.split(' ').filter(Boolean).slice(0, 2).join('.')) || e.tagName.toLowerCase();
  const vvT = visualViewport ? visualViewport.offsetTop : 0, vvB = visualViewport ? visualViewport.offsetTop + visualViewport.height : innerHeight;
  const out = { theme: document.documentElement.dataset.theme ?? '', n: 0, borders: 0, disabled: 0, img: 0, grad: 0, fails: [], pairs: {} };
  // ★ R151 C — 아직 도는 움직임(끝없는 것 · 재기 전에 끝나는 것은 기다렸다)이 걸린 요소와 그 아래 = anim(따로 셈)
  const animEls = new Set(document.getAnimations().filter((a) => a.playState === 'running' && a.effect && a.effect.target).map((a) => a.effect.target));
  const inAnim = (e) => { for (let p = e; p; p = p.parentElement) if (animEls.has(p)) return true; return false; };
  const pair = (k, v, need, ex) => { const o = out.pairs[k]; if (!o || o[0] > v) out.pairs[k] = [v, need, ex]; };
  for (const e of document.querySelectorAll('body *')) {
    if (e.closest('.mg-card')) continue; // 미니게임 판 그림은 사무실에서도 제 색(R075 · 대비 규칙 밖)
    const cs = getComputedStyle(e);
    if (!e.getClientRects().length || cs.visibility === 'hidden' || cs.display === 'none') continue;
    const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1 || r.bottom < vvT || r.top > vvB || r.right < 0 || r.left > innerWidth) continue;
    let o = 1; for (let p = e; p && p !== document.documentElement; p = p.parentElement) o *= Number(getComputedStyle(p).opacity);
    if (o < 0.05) continue;
    const off = !!e.closest(':disabled, [aria-disabled="true"]');
    const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    const dashed = ['Top', 'Right', 'Bottom', 'Left'].filter((s) => /dashed|dotted/.test(cs['border' + s + 'Style']) && parseFloat(cs['border' + s + 'Width']) > 0);
    if (!own && !dashed.length) continue;
    if (off) { out.disabled += 1; continue; }
    if (own) {
      const bg = bgOf(e); if (bg.img) { out.img += 1; } else {
        const fg0 = parse(cs.color);
        // R152 C — 바탕 후보(그라데이션이면 밝은 끝 · 어두운 끝) 중 낮은 쪽
        let v = 99, fg = null; for (const bc of bg.cs) { const f1 = mix(fg0, bc, (fg0.a ?? 1) * o); const v1 = ratio(f1, bc); if (v1 < v) { v = v1; fg = f1; bg.c = bc; } }
        if (bg.grad) out.grad += 1;
        const fs = parseFloat(cs.fontSize); const large = fs >= 24 || (fs >= 18.66 && Number(cs.fontWeight) >= 700); const need = large ? 3 : 4.5;
        out.n += 1; pair('글 ' + hex(fg) + ' / ' + hex(bg.c), v, need, name(e) + " '" + e.textContent.trim().slice(0, 12) + "'");
        if (v < need) out.fails.push({ k: '글', ratio: v, need, fg: hex(fg), bg: hex(bg.c), el: name(e), text: e.textContent.trim().slice(0, 14), o: Math.round(o * 100) / 100, ...(inAnim(e) ? { anim: true } : {}), ...(bg.grad ? { grad: true } : {}) });
      }
    }
    if (dashed.length) {
      const outer = e.parentElement ? bgOf(e.parentElement) : { c: { r: 255, g: 255, b: 255 } };
      if (outer.img) { out.img += 1; continue; }
      const bc0 = parse(cs['border' + dashed[0] + 'Color']);
      let v = 99, bc = null; for (const oc of outer.cs ?? [outer.c]) { const b1 = mix(bc0, oc, (bc0.a ?? 1) * o); const v1 = ratio(b1, oc); if (v1 < v) { v = v1; bc = b1; outer.c = oc; } }
      if (outer.grad) out.grad += 1;
      out.borders += 1; pair('점선 ' + hex(bc) + ' / ' + hex(outer.c), v, 3, name(e));
      // 장식 점선(3:1 밖 · 따로 셈): 한 쪽만 그은 구분선(.q-foot 위 선 같은 것) · 글 없는 빈 자리 칸(.seat-card.empty) — 부품의 경계가 아니다(docs/31 R150 C)
      const deco = dashed.length === 1 || !(e.textContent || '').trim();
      if (deco) { out.deco = (out.deco ?? 0) + 1; continue; }
      if (v < 3) out.fails.push({ k: '점선', ratio: v, need: 3, fg: hex(bc), bg: hex(outer.c), el: name(e), text: (e.textContent || '').trim().slice(0, 14), o: Math.round(o * 100) / 100 });
    }
  }
  return out;
})())`;
