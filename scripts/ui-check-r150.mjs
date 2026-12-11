// =============================================================================
// ★★★ R150 C — 사무실 테마 글 · 점선 대비(V132-0 §6 "초급/고급 점선 · 흐린 글이 검은 바탕에 묻힘")
//   화면 목록(--catalog)에 붙는다: QW_THEME=office(ui-check-pw openPage 가 첫 그림 전에 테마를 넣음) + R150_CONTRAST=1
//   보이는 글 전부(바탕 ↔ 글 · 흐린 글 · 고른 것/안 고른 것 — 투명도로 흐리게 한 것은 바탕과 섞은 실제 색으로) 4.5:1(큰 글 3:1)
//   점선 · 점 테두리(dashed · dotted) ↔ 그 칸 바깥 바탕 3:1 · 꺼진 단추(:disabled 와 그 안)는 셈만(WCAG 예외) · 그라데이션 · 그림 바탕은 '잴 수 없음'
//   표 tmp/r149/<tag>-contrast-*.json(짝마다 가장 낮은 값) — catalog 표의 걸린 것 칸에도 '대비' 로 나온다
// =============================================================================
export const CONTRAST_JS = `JSON.stringify((() => {
  const parse = (c) => { const m = String(c).match(/rgba?\\(([^)]+)\\)/); if (!m) return null; const v = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: v[0], g: v[1], b: v[2], a: v.length > 3 ? v[3] : 1 }; };
  const lum = (c) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const hex = (c) => '#' + [c.r, c.g, c.b].map((x) => Math.round(x).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => ({ r: a.r * t + b.r * (1 - t), g: a.g * t + b.g * (1 - t), b: a.b * t + b.b * (1 - t) });
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return Math.round(((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)) * 100) / 100; };
  const bgOf = (e) => { const stack = []; for (let p = e; p; p = p.parentElement) { const cs = getComputedStyle(p); if (cs.backgroundImage && cs.backgroundImage !== 'none') return { img: true }; const c = parse(cs.backgroundColor); if (c && c.a > 0) { stack.push(c); if (c.a >= 0.99) break; } }
    let out = parse(getComputedStyle(document.body).backgroundColor) ?? { r: 255, g: 255, b: 255 }; if (out.a !== undefined && out.a < 0.99) out = { r: 255, g: 255, b: 255 };
    for (let i = stack.length - 1; i >= 0; i -= 1) out = mix(stack[i], out, stack[i].a); return { c: out }; };
  const name = (e) => (e.className && typeof e.className === 'string' && e.className.split(' ').filter(Boolean).slice(0, 2).join('.')) || e.tagName.toLowerCase();
  const vvT = visualViewport ? visualViewport.offsetTop : 0, vvB = visualViewport ? visualViewport.offsetTop + visualViewport.height : innerHeight;
  const out = { theme: document.documentElement.dataset.theme ?? '', n: 0, borders: 0, disabled: 0, img: 0, fails: [], pairs: {} };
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
        const fg0 = parse(cs.color); const fg = mix(fg0, bg.c, (fg0.a ?? 1) * o);
        const v = ratio(fg, bg.c); const fs = parseFloat(cs.fontSize); const large = fs >= 24 || (fs >= 18.66 && Number(cs.fontWeight) >= 700); const need = large ? 3 : 4.5;
        out.n += 1; pair('글 ' + hex(fg) + ' / ' + hex(bg.c), v, need, name(e) + " '" + e.textContent.trim().slice(0, 12) + "'");
        if (v < need) out.fails.push({ k: '글', ratio: v, need, fg: hex(fg), bg: hex(bg.c), el: name(e), text: e.textContent.trim().slice(0, 14), o: Math.round(o * 100) / 100, ...(inAnim(e) ? { anim: true } : {}) });
      }
    }
    if (dashed.length) {
      const outer = e.parentElement ? bgOf(e.parentElement) : { c: { r: 255, g: 255, b: 255 } };
      if (outer.img) { out.img += 1; continue; }
      const bc0 = parse(cs['border' + dashed[0] + 'Color']); const bc = mix(bc0, outer.c, (bc0.a ?? 1) * o);
      const v = ratio(bc, outer.c); out.borders += 1; pair('점선 ' + hex(bc) + ' / ' + hex(outer.c), v, 3, name(e));
      // 장식 점선(3:1 밖 · 따로 셈): 한 쪽만 그은 구분선(.q-foot 위 선 같은 것) · 글 없는 빈 자리 칸(.seat-card.empty) — 부품의 경계가 아니다(docs/31 R150 C)
      const deco = dashed.length === 1 || !(e.textContent || '').trim();
      if (deco) { out.deco = (out.deco ?? 0) + 1; continue; }
      if (v < 3) out.fails.push({ k: '점선', ratio: v, need: 3, fg: hex(bc), bg: hex(outer.c), el: name(e), text: (e.textContent || '').trim().slice(0, 14), o: Math.round(o * 100) / 100 });
    }
  }
  return out;
})())`;
