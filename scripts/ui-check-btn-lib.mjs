// =============================================================================
// ★★★ R164 0-1 — 단추 글 가운데 재기(공통 함수 · 어느 판의 끝 점검에도 넣는다)
//   찬종 12-20: "이어하기도 텍스트 중앙정렬이 안되어있는데? … 내가 정렬은 제발 꼼꼼히 보라고 했잖아"
//
//   BTN_JS — 지금 화면에 보이는 모든 단추(button · [role=button] · a.btn · a.link-btn · label.btn 꼴)에서
//     off = 보이는 내용 묶음(아이콘 + 글 + 흐름 안 kbd)의 좌우 가운데 − 단추 상자(테두리 상자)의 좌우 가운데
//     · 묶음에서 빼는 것: 절대/고정 자리 자손(꼬리 화살표 · 점 · 알림 딱지) · 숨은 것(visibility · display · 투명 0 · sr-only 1px 꼴)
//     · out  = 묶음이 단추 상자 밖으로 나간 px(아이콘이 삐져나감 · 넘침) — 잘라 보이는(overflow hidden + 말줄임) 글은 clip 으로 따로
//     · 뜻(intent): 가운데(기본) · left(왼쪽 맞춤이 뜻 — justify start/normal 의 flex 이거나 text-align left/start) · spread(space-between 꼴)
//       → 걸림 = 뜻이 가운데인데 |off| > 1 · 또는 out > 1 · (뜻 left/spread 는 표에만)
//   ROW_JS(같은 반환 안 rows) — 한 줄(부모)에 보이는 자식이 그 단추 하나뿐인데 부모가 단추보다 16px 넘게 넓은 곳: 단추 가운데 − 부모 안쪽 가운데
//     (오른쪽 끝 닫기 단추 같은 뜻도 있어 걸림이 아니라 표에만 — 눈으로 가른다)
// =============================================================================

export const BTN_JS = `JSON.stringify((() => {
  const SEL = 'button, [role="button"], a.btn, a.link-btn, label.btn, a.button';
  const vw = innerWidth, vh = innerHeight;
  const hidden = (e) => {
    for (let x = e; x && x.nodeType === 1; x = x.parentElement) {
      const cs = getComputedStyle(x);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) return true;
      if (x.getAttribute('aria-hidden') === 'true' && x.classList.contains('sr-only')) return true;
    }
    return false;
  };
  const srOnly = (e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); if (cs.display === 'contents') return false; /* R170 — 상자가 없는 묶음(0×0)은 숨긴 글이 아니다 */ return (r.width <= 1.5 && r.height <= 1.5) || cs.clip === 'rect(0px, 0px, 0px, 0px)' || (cs.clipPath && cs.clipPath.includes('inset(50%')); };
  const desc = (b) => {
    const t = (b.innerText || b.getAttribute('aria-label') || b.title || '').replace(/\\s+/g, ' ').trim().slice(0, 24);
    const cls = String(b.className || '').split(' ').filter(Boolean).slice(0, 3).join('.');
    const da = [...b.attributes].map((a) => a.name).filter((n) => n.startsWith('data-')).slice(0, 2).join(',');
    return b.tagName.toLowerCase() + (cls ? '.' + cls : '') + (da ? '[' + da + ']' : '') + (t ? ' "' + t + '"' : '');
  };
  // 단추 안 보이는 내용 묶음(절대 자리 자손은 통째로 뺀다)
  const groupOf = (b) => {
    let L = Infinity, Rr = -Infinity, T = Infinity, B = -Infinity, clip = false, n = 0, hasKbd = false;
    // cl = 단추 안 잘림 칸(overflow hidden · 말줄임)들의 겹친 상자 — 그 밖의 글은 안 보이므로 잘라서 센다
    const add = (r, cl) => {
      let l = r.left, rr = r.right, t = r.top, bb = r.bottom;
      if (cl) { l = Math.max(l, cl.l); rr = Math.min(rr, cl.r); t = Math.max(t, cl.t); bb = Math.min(bb, cl.b); }
      if (rr - l <= 0.5 || bb - t <= 0.5) return;
      L = Math.min(L, l); Rr = Math.max(Rr, rr); T = Math.min(T, t); B = Math.max(B, bb); n += 1;
    };
    const walk = (el, cl = null) => {
      for (const c of el.childNodes) {
        if (c.nodeType === 3) {
          if (!c.textContent.trim()) continue;
          const rg = document.createRange(); rg.selectNodeContents(c);
          for (const r of rg.getClientRects()) add(r, cl);
          continue;
        }
        if (c.nodeType !== 1) continue;
        const cs = getComputedStyle(c);
        if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) continue;
        if (cs.position === 'absolute' || cs.position === 'fixed') continue;
        if (srOnly(c)) continue;
        // ★ kbd(단축키 표시)는 꼬리 — 글 묶음에서 뺀다(사람 눈엔 오른쪽 끝 따로 붙은 표 · gpt 검수 R164)
        if (c.tagName.toLowerCase() === 'kbd' && !c.hasAttribute('data-kbd-in')) { hasKbd = true; continue; }
        let ccl = cl;
        if (/hidden|clip/.test(cs.overflowX)) {
          if (c.scrollWidth > c.clientWidth + 1) clip = true;
          const r = c.getBoundingClientRect();
          ccl = cl ? { l: Math.max(cl.l, r.left), r: Math.min(cl.r, r.right), t: Math.max(cl.t, r.top), b: Math.min(cl.b, r.bottom) } : { l: r.left, r: r.right, t: r.top, b: r.bottom };
        }
        const tag = c.tagName.toLowerCase();
        if (tag === 'svg' || tag === 'img' || tag === 'canvas' || tag === 'video' || tag === 'input' || tag === 'picture') { add(c.getBoundingClientRect(), cl); continue; }
        // 그림만 있는 칸(배경 그림 · 동그라미 꼴) — 자식이 없고 크기가 있으면 칸 자체
        // 테두리 · 바탕이 보이는 칸(kbd · 딱지 · 동그라미)은 상자째(글자 상자만 재면 안쪽 여백 · 테두리만큼 짧다 — kbd 7px)
        const boxed = cs.backgroundImage !== 'none' || parseFloat(cs.borderTopWidth) > 0 || parseFloat(cs.borderBottomWidth) > 0 || (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent');
        if (boxed) add(c.getBoundingClientRect(), cl);
        if (!c.childNodes.length) continue;
        walk(c, ccl);
      }
    };
    walk(b);
    return n ? { L, R: Rr, T, B, clip, kbd: hasKbd } : null;
  };
  const out = [], rows = [];
  let n = 0;
  const seen = new Set();
  for (const b of document.querySelectorAll(SEL)) {
    if (seen.has(b)) continue;
    // 단추 안 단추(겹친 부품)는 바깥 하나만
    if (b.parentElement?.closest(SEL)) continue;
    seen.add(b);
    if (!b.getClientRects().length || hidden(b)) continue;
    const r = b.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) continue;
    if (r.right < 0 || r.bottom < 0 || r.left > vw || r.top > vh) continue;
    // 가려진 뒤 화면(묻는 창 뒤)은 빼지 않는다 — 보이는 단추는 다 잰다(가운데 흠은 가려져도 흠)
    const g = groupOf(b);
    if (!g) continue;
    n += 1;
    const cs = getComputedStyle(b);
    const flex = /flex|grid/.test(cs.display);
    const jc = cs.justifyContent, ta = cs.textAlign;
    let intent = 'center';
    if (flex) {
      if (/space-between|space-around|space-evenly/.test(jc)) intent = 'spread';
      else if (/^(normal|flex-start|start|left|stretch)$/.test(jc) && cs.display.includes('flex')) intent = 'left';
      else if (/^(flex-end|end|right)$/.test(jc)) intent = 'right';
    } else if (/^(left|start|-webkit-left)$/.test(ta)) intent = 'left';
    else if (/^(right|end)$/.test(ta)) intent = 'right';
    const bc = r.left + r.width / 2, gc = (g.L + g.R) / 2;
    const off = Math.round((gc - bc) * 10) / 10;
    const ov = Math.round(Math.max(0, r.left - g.L, g.R - r.right) * 10) / 10;
    // flex 인데 justify 가 start 꼴이어도 내용이 꽉 차(남는 폭 ≤ 2) 가운데와 다를 바 없으면 가운데로 본다
    const slack = r.width - (g.R - g.L) - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - parseFloat(cs.borderLeftWidth) - parseFloat(cs.borderRightWidth);
    if (intent === 'left' && slack <= 2) intent = 'center';
    const pad = [parseFloat(cs.paddingLeft), parseFloat(cs.paddingRight)].map((x) => Math.round(x));
    const rec = { kbd: g.kbd, b: desc(b), x: Math.round(r.left), w: Math.round(r.width), off, out: ov, intent, clip: g.clip, pad: pad.join('/'), jc: flex ? jc : ta, dis: b.disabled || b.getAttribute('aria-disabled') === 'true' };
    const bad = (intent === 'center' && Math.abs(off) > 1) || (ov > 1 && !g.clip);
    if (bad || intent !== 'center' || g.clip) out.push({ ...rec, bad });
    // 한 줄 단추 하나
    const p = b.parentElement;
    if (p) {
      const kids = [...p.children].filter((k) => k.getClientRects().length && !hidden(k) && getComputedStyle(k).position !== 'absolute' && getComputedStyle(k).position !== 'fixed');
      const pr = p.getBoundingClientRect(), pcs = getComputedStyle(p);
      if (kids.length === 1 && kids[0] === b && pr.width > r.width + 16 && !/inline/.test(pcs.display)) {
        const inL = pr.left + parseFloat(pcs.borderLeftWidth) + parseFloat(pcs.paddingLeft), inR = pr.right - parseFloat(pcs.borderRightWidth) - parseFloat(pcs.paddingRight);
        const d = Math.round(((r.left + r.right) / 2 - (inL + inR) / 2) * 10) / 10;
        if (Math.abs(d) > 1) rows.push({ b: desc(b), parent: p.tagName.toLowerCase() + '.' + String(p.className || '').split(' ').filter(Boolean).slice(0, 2).join('.'), d, pw: Math.round(inR - inL), w: Math.round(r.width) });
      }
    }
  }
  return { n, items: out, rows, vw, vh };
})())`;

/** 표 줄로 — 걸림만(bad) · 뜻 왼쪽/퍼짐 · 한 줄 하나 */
export function btnLines(scene, env, m) {
  const fails = m.items.filter((x) => x.bad);
  const intent = m.items.filter((x) => !x.bad && x.intent !== 'center');
  return {
    fails: fails.map((x) => [scene, env, x.b, x.off, x.out, x.pad, x.jc, x.dis ? 'disabled' : ''].map(String)),
    intent: intent.map((x) => [scene, env, x.b, x.intent, x.off, x.jc].map(String)),
    rows: m.rows.map((x) => [scene, env, x.b, x.parent, x.d, `${x.w}/${x.pw}`].map(String)),
  };
}
