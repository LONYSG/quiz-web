// =============================================================================
// ★★★ R135 F-2 · F-7 — 창 하나의 움직임(찬종 12-01 "아래에서 슬라이드로 올라오게 할건지, 팝업을 띄울건지 … 이런것도 통일해야하지 않아?" · "통일성이 중요해")
//
//   ① 자판 높이(--kb): 휴대폰에서 글자 입력 창(방 코드 · 제보 · 잠금 숫자 · 닉네임 …)이 자판 바로 위에 붙도록
//      visualViewport 로 가려진 높이를 재서 html 의 --kb 에 둔다(창 CSS 가 bottom: var(--kb) 로 쓴다 · 자판이 없으면 0).
//   ② 닫힘 움직임: 창(.modal · .sheet-frame — 자리 칸 .seat-card 는 창이 아니다)은 저마다 조건부로 그려져 빠질 때 곧바로 DOM 에서 사라진다(닫힘 움직임 없음).
//      컴포넌트마다 늦게 지우게 고치지 않고, 빠지는 창을 한 곳(여기)에서 복제해 같은 자리에서 내려보낸다(휴대폰 = 아래로 · PC = 작아지며 옅게).
//      · 그림자(.r135-ghost)는 누름을 받지 않는다(아래 화면으로 통과 — 닫는 중에 누른 것이 씹히지 않는다) · 끝나면 지운다
//      · 같은 묶음에서 다른 창이 새로 열리면(창 → 창 · 뒤로) 그림자를 만들지 않는다(같은 자리에서 내용만 바뀐다 — R127)
//      · 움직임 줄이기(prefers-reduced-motion) · 사무실 테마는 그림자 없음
// =============================================================================

const WIN = '.modal, .sheet-frame';
const rects = new WeakMap<Element, DOMRect>();

function remember(el: Element): void {
  const r = el.getBoundingClientRect();
  if (r.width > 0 && r.height > 0) rects.set(el, r);
}

function windowsIn(node: Node): Element[] {
  if (!(node instanceof Element)) return [];
  if (node.classList.contains('r135-ghost') || node.classList.contains('r135-ghost-back')) return [];
  const out: Element[] = [];
  if (node.matches(WIN)) out.push(node);
  for (const w of node.querySelectorAll(WIN)) out.push(w);
  // 창 안의 창(창 틀 안 .modal 등)은 바깥 것 하나만
  return out.filter((w) => !out.some((o) => o !== w && o.contains(w)));
}

function quiet(): boolean {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return true;
  return document.documentElement.dataset.theme === 'office';
}

function durMs(): number {
  const v = getComputedStyle(document.documentElement).getPropertyValue('--win-dur').trim();
  const n = parseFloat(v);
  return Number.isFinite(n) ? (v.endsWith('s') && !v.endsWith('ms') ? n * 1000 : n) : 220;
}

function ghost(win: Element, hadBack: boolean): void {
  const r = rects.get(win);
  if (!r) return;
  const g = win.cloneNode(true) as HTMLElement;
  // 검사 · 보조 기술이 그림자를 창으로 알지 않게: id · data-* · role 을 지우고 숨긴다
  for (const e of [g, ...g.querySelectorAll('*')]) {
    e.removeAttribute('id');
    e.removeAttribute('role');
    for (const a of [...e.attributes]) if (a.name.startsWith('data-')) e.removeAttribute(a.name);
  }
  g.classList.remove('sheet-swap');
  g.classList.add('r135-ghost');
  g.setAttribute('aria-hidden', 'true');
  g.setAttribute('inert', '');
  const set = (k: string, v: string) => g.style.setProperty(k, v, 'important');
  set('position', 'fixed');
  set('inset', 'auto');
  set('left', `${r.left}px`);
  set('top', `${r.top}px`);
  set('right', 'auto');
  set('bottom', 'auto');
  set('width', `${r.width}px`);
  set('height', `${r.height}px`);
  set('max-width', 'none');
  set('max-height', 'none');
  set('margin', '0');
  set('box-sizing', 'border-box');
  let back: HTMLElement | null = null;
  if (hadBack) {
    back = document.createElement('div');
    back.className = 'r135-ghost-back';
    back.setAttribute('aria-hidden', 'true');
    document.body.appendChild(back);
  }
  document.body.appendChild(g);
  const done = () => {
    g.remove();
    back?.remove();
  };
  // 안쪽 요소의 움직임 끝(animationend 는 거품처럼 올라온다)은 무시 — 그림자 자기 것만
  g.addEventListener('animationend', (e) => {
    if (e.target === g) done();
  });
  window.setTimeout(done, durMs() + 120);
}

export function installWindowMotion(): void {
  // ① 자판 높이
  const vv = window.visualViewport;
  const setKb = () => {
    const kb = vv ? Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)) : 0;
    document.documentElement.style.setProperty('--kb', `${kb < 40 ? 0 : kb}px`);
  };
  if (vv) {
    vv.addEventListener('resize', setKb);
    vv.addEventListener('scroll', setKb);
  }
  window.addEventListener('resize', setKb);
  setKb();

  // ② 창이 들어오면 자리를 기억하고(크기가 바뀌면 다시) · 빠지면 그림자로 닫는다
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver((es) => es.forEach((e) => remember(e.target))) : null;
  const watch = (w: Element) => {
    window.requestAnimationFrame(() => remember(w));
    w.addEventListener('animationend', () => remember(w));
    ro?.observe(w);
  };
  const mo = new MutationObserver((muts) => {
    const added: Element[] = [];
    const removed: { w: Element; back: boolean }[] = [];
    for (const m of muts) {
      for (const n of m.addedNodes) added.push(...windowsIn(n));
      for (const n of m.removedNodes) {
        const back = n instanceof Element && (n.matches('.modal-back') || !!n.querySelector?.('.modal-back') || n.matches('.sheet-dim'));
        for (const w of windowsIn(n)) removed.push({ w, back: back || (n instanceof Element && n.matches(WIN) && m.target instanceof Element && m.target.matches('.modal-back')) });
      }
    }
    added.forEach(watch);
    if (!removed.length) return;
    // 검사용 기록(마지막 판단 — ui-check --r135=motion 이 읽는다)
    const why = added.length ? 'swap' : quiet() ? 'quiet' : 'ghost';
    (window as unknown as { __qwWinMotion?: unknown }).__qwWinMotion = { why, removed: removed.length, rects: removed.filter((x) => rects.has(x.w)).length, at: Date.now() };
    if (why !== 'ghost') return;
    for (const { w, back } of removed) ghost(w, back || document.documentElement.classList.contains('ui-mobile'));
  });
  mo.observe(document.body, { childList: true, subtree: true });
  for (const w of document.querySelectorAll(WIN)) watch(w);
}
