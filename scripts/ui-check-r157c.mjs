// =============================================================================
// ★★★ R157 2부 — 휴대폰 방장 [바로 투표] = ≡ 메뉴 안 "게임 종료" 바로 위(찬종 12-17) · ui-check-r157.mjs 의 방 차림 · 걸음 · 잼을 쓴다
//   --r157=menu  : 역할(방장 · 손님 · 구경꾼 방장 · 라이어 방장) × 단계(설명 · 토론 · 투표 · 결과) × 휴대폰 4꼴 × 키보드 × 세 테마 × 엔진
//                  + 아이패드 세로/가로 · PC(메뉴에 항목 없음 · 머리 줄 단추 그대로)
//                  → 항목 있음/없음 · 정렬(왼쪽 선 · 아이콘 세로 가운데 · 줄 높이 = 다른 항목 · 글 꼴 = 다른 항목) · 대비 · 메뉴가 화면 안 · 가려진 항목 · 전체 스크롤
//                  · 메뉴 닫은 화면 좌표(→ mcmp) · 표 tmp/r157/<tag>-menu.md · 값 <tag>-menu.json
//   --r157=mland : 휴대폰 가로(phone-land — "세로로 돌려 주세요" 화면) — 세로에서 메뉴를 연 채 돌림 → 메뉴 · 항목이 보이나 · 다시 세로
//   --r157=mcmp  : before-menu.json ↔ after-menu.json — 닫은 화면 좌표 1px · 메뉴 줄(바로 투표 빼고) 이름 · 차례 · 좌표 1px
//   --r157=mgone : 메뉴가 열린 채 단계가 투표로 바뀜 → 항목이 사라진 직후 300ms 안 그 자리 누름이 다른 줄로 가지 않는가 · 초점
//   --r157=mbot  : 휴대폰 방장이 ≡ → [바로 투표]를 진짜로 누름 — 3명 · 10명 × (설명 둘째 차례 중 · 토론) × 두 엔진 → 끝까지
//   --r157=mhelp : 게임 규칙(라이어) 줄 — 휴대폰 = "≡ 메뉴의 [바로 투표]" · 아이패드 · PC = "[바로 투표]" · 줄 꺾임 · 스크롤
//   --r157=mlook : 사진 docs/design/r157/look/menu/<tag>-…
// =============================================================================
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { kb, shot, writeTable } from './ui-check-pw.mjs';
import { engines } from './ui-check-r143.mjs';
import { CONTRAST_JS } from './ui-check-r150.mjs';
import { TAG, tdir, sdir, SUF, listOr, sleep, within, room157, walkTo, HEAD_JS, LONGEST_JS, THEME_JS, SIZES, sizeKb } from './ui-check-r157.mjs';
import { PAGE_JS, playOut } from './ui-check-r157b.mjs';

const ROOM_MS = 18 * 60 * 1000;
const isHostRole = (r) => r === 'host' || r === 'host-liar' || r === 'spec-host';
const r1 = (v) => Math.round(v * 10) / 10;

// 판 카드 · 머리 줄 · 띠 · 표 · 방 줄(닫은 화면 좌표)
const BOX_JS = `JSON.stringify((() => {
  const r1 = (v) => Math.round(v * 10) / 10;
  const bx = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return { l: r1(r.left), t: r1(r.top), w: r1(r.width), h: r1(r.height) }; };
  const card = document.querySelector('.center-main > .liar-card') || document.querySelector('.liar-card');
  const rh = document.querySelector('.room-head');
  return { card: bx(card), head: bx(card?.querySelector('.liar-head')), band: bx(card?.querySelector('.liar-band')), table: bx(card?.querySelector('.liar-table')), roomHead: bx(rh), menuBtn: bx(document.querySelector('#menu-btn')), chat: bx(document.querySelector('[data-chat-input]')) };
})())`;

// 열린 메뉴 잼
export const MENU_JS = `JSON.stringify((() => {
  const r1 = (v) => Math.round(v * 10) / 10;
  const vis = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden';
  const bx = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return { l: r1(r.left), t: r1(r.top), w: r1(r.width), h: r1(r.height), r: r1(r.right), b: r1(r.bottom), cy: r1(r.top + r.height / 2) }; };
  const m = document.querySelector('.menu-modal');
  const se = document.scrollingElement;
  const page = { pageV: Math.max(0, se.scrollHeight - innerHeight), pageH: Math.max(0, se.scrollWidth - innerWidth), ih: innerHeight, iw: innerWidth };
  const vvT = visualViewport ? visualViewport.offsetTop : 0, vvB = visualViewport ? visualViewport.offsetTop + visualViewport.height : innerHeight;
  if (!m || !vis(m)) return { open: false, ...page, vvT: r1(vvT), vvB: r1(vvB) };
  const key = (e) => e.dataset.menu || (e.dataset.manage ? 'm:' + e.dataset.manage : '') || (e.hasAttribute('data-menu-shop') ? 'shop' : '') || (e.hasAttribute('data-menu-report') ? 'report' : '') || (e.classList.contains('menu-group') ? 'g:' + e.textContent.trim() : '?');
  const rows = [...m.querySelectorAll('.menu-group, button.menu-item')].filter(vis).map((e) => ({ k: key(e), ...bx(e) }));
  // 가려짐: 화면(보이는 높이) 밖 · 창 안 스크롤 칸 밖
  let clipT = Math.max(0, vvT), clipB = Math.min(innerHeight, vvB);
  for (let p = m; p; p = p.parentElement) { const cs = getComputedStyle(p); if (/(auto|scroll|hidden)/.test(cs.overflowY) && p !== document.body && p !== document.documentElement) { const r = p.getBoundingClientRect(); clipT = Math.max(clipT, r.top); clipB = Math.min(clipB, r.bottom); } }
  const inner = [m, ...m.querySelectorAll('*')].filter((e) => { const cs = getComputedStyle(e); return /(auto|scroll)/.test(cs.overflowY) && e.scrollHeight > e.clientHeight + 1; }).map((e) => ({ k: (e.className || e.tagName).toString().split(' ')[0], sh: e.scrollHeight, ch: e.clientHeight, st: e.scrollTop }));
  const hidden = rows.filter((x) => x.t < clipT - 0.5 || x.b > clipB + 0.5).map((x) => x.k);
  const one = (e) => { if (!e) return null; const svg = e.querySelector('svg'); const tn = [...e.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim()); let tb = null; if (tn) { const rg = document.createRange(); rg.selectNodeContents(tn); const r = rg.getBoundingClientRect(); tb = { l: r1(r.left), cy: r1(r.top + r.height / 2) }; } const nm = e.querySelector('.manage-name'); if (!tb && nm) { const r = nm.getBoundingClientRect(); tb = { l: r1(r.left), cy: r1(r.top + r.height / 2) }; } const cs = getComputedStyle(e); return { ...bx(e), icon: svg ? bx(svg) : null, text: tb, fs: cs.fontSize, fw: cs.fontWeight, color: cs.color, bg: cs.backgroundColor, bd: cs.borderTopColor + ' ' + cs.borderTopWidth, rad: cs.borderTopLeftRadius, pl: cs.paddingLeft, gap: cs.columnGap, dis: e.disabled, txt: e.textContent.trim() }; };
  const hv = m.querySelector('[data-menu="host-vote"]');
  return { open: true, ...page, vvT: r1(vvT), vvB: r1(vvB), clipT: r1(clipT), clipB: r1(clipB), sheet: bx(m), rows, inner, hidden,
    hv: one(hv), ref: one(m.querySelector('[data-menu="invite"]')), end: one(m.querySelector('[data-manage="end"]')), leave: one(m.querySelector('[data-menu="leave"]')),
    next: hv ? key(hv.nextElementSibling || document.body) : null,
    focus: document.activeElement ? (document.activeElement.dataset?.menu || document.activeElement.dataset?.manage || document.activeElement.className || document.activeElement.tagName).toString().slice(0, 40) : null };
})())`;

const PHONES = ['fold-c', 'm360s', 'm360', 'm390'];
const phoneSizes = () => SIZES.filter((s) => listOr('R157_SIZES', PHONES).includes(s.n) && s.grp === 'phone');

export async function openMenu(P) {
  // 알림(토스트 — 방장 바뀜 등)이 ☰ 위를 덮으면 누름이 막힌다 → 잴 때는 비킨다(자리 · 크기는 그대로 · 사람은 닫고 누른다)
  await P.evaluate("document.querySelectorAll('.toast-layer, .toast').forEach((t) => { t.style.visibility = 'hidden'; t.style.pointerEvents = 'none'; })");
  await P.pw.click('#menu-btn', { timeout: 4000 });
  for (let i = 0; i < 20; i += 1) { if (await P.evaluate("!!document.querySelector('.menu-modal')")) break; await sleep(80); }
  await sleep(450); // 여는 움직임
}
export async function closeMenu(P) {
  if (!(await P.evaluate("!!document.querySelector('.menu-modal')"))) return;
  await P.pw.keyboard.press('Escape');
  for (let i = 0; i < 20; i += 1) { if (!(await P.evaluate("!!document.querySelector('.menu-modal')"))) break; await sleep(80); }
  await sleep(250);
}

/** 한 장면 판정 */
function judge(M, { expect, ref }) {
  const fails = [];
  const got = !!M.hv;
  if (!M.open) { fails.push('메뉴 안 열림'); return { fails, got }; }
  if (got !== expect) fails.push(got ? '항목 있으면 안 됨' : '항목 없음');
  if (M.hv) {
    const h = M.hv, e = M.end, f = M.ref;
    if (M.next !== 'm:end') fails.push(`바로 아래가 게임 종료 아님(${M.next})`);
    if (h.txt !== '바로 투표') fails.push(`글 ${h.txt}`);
    if (h.dis) fails.push('처음부터 꺼짐');
    if (e) {
      if (Math.abs(h.l - e.l) > 1 || Math.abs(h.w - e.w) > 1) fails.push('왼쪽 선 · 폭 ≠ 게임 종료');
      if (Math.abs(h.h - e.h) > 1) fails.push('높이 ≠ 게임 종료');
      const g = r1(e.t - h.b);
      if (Math.abs(g - 6) > 1) fails.push(`게임 종료와 틈 ${g}`);
    }
    if (f) {
      if (Math.abs(h.h - f.h) > 1) fails.push('높이 ≠ 다른 항목');
      if (h.icon && f.icon && Math.abs((h.icon.l - h.l) - (f.icon.l - f.l)) > 1) fails.push('아이콘 자리 ≠ 다른 항목');
      if (h.text && f.text && Math.abs((h.text.l - h.l) - (f.text.l - f.l)) > 1) fails.push('글 자리 ≠ 다른 항목');
      if (h.icon && f.icon && (Math.abs(h.icon.w - f.icon.w) > 0.5 || Math.abs(h.icon.h - f.icon.h) > 0.5)) fails.push('아이콘 크기');
      for (const k of ['fs', 'fw', 'color', 'bg', 'bd', 'rad', 'pl', 'gap']) if (h[k] !== f[k]) fails.push(`${k} ${h[k]}≠${f[k]}`);
    }
    if (!h.icon) fails.push('아이콘 없음');
    else if (Math.abs(h.icon.cy - h.cy) > 1) fails.push('아이콘 세로 가운데');
    if (h.text && Math.abs(h.text.cy - h.cy) > 1) fails.push('글 세로 가운데');
  }
  if (M.sheet && (M.sheet.t < M.vvT - 0.5 || M.sheet.b > M.vvB + 0.5 || M.sheet.l < -0.5 || M.sheet.r > M.iw + 0.5)) fails.push('메뉴가 화면 밖');
  if (M.pageV > 0 || M.pageH > 0) fails.push('전체 스크롤');
  if (ref && M.hidden.length) fails.push(`가려진 항목 ${M.hidden.join(',')}`);
  return { fails, got };
}

async function partMenu(ctx) {
  const { ROOT, record } = ctx;
  const tag = TAG();
  const rows = ['| 엔진 | 역할 | 크기 | 테마 | 단계 | 키보드 | 항목 | 기대 | 줄 수 | 메뉴 위/아래 · 보이는 위/아래 | 창 안 밀림 | 가려진 항목 | 높이 바로투표/게임종료/초대 | 아이콘 cy 차 | 대비 | 스크롤 | 판정 |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|'];
  const data = [];
  let bad = 0;
  const roles = listOr('R157_ROLES', ['host', 'guest', 'spec-host', 'host-liar']);
  const phases = listOr('R157_PHASES', ['describe', 'discuss', 'vote', 'reveal']);
  const themes = listOr('R157_THEMES', ['pastel', 'night', 'office']);
  const grps = listOr('R157_GRPS', ['phone', 'tablet', 'pc']);
  for (const eng of engines()) for (const grp of grps) for (const role of roles) {
    const sz = grp === 'phone' ? phoneSizes() : SIZES.filter((s) => s.grp === grp && (grp !== 'pc' || s.n === 'pc'));
    if (!sz.length) continue;
    if (grp !== 'phone' && role !== 'host') continue; // 아이패드 · PC 는 방장만(메뉴에 항목이 생기지 않는가)
    let R = null;
    try {
      await within((async () => {
        R = await room157(ctx, { eng, env: sz[0].env, N: 4, role, laps: 2, mode: 'fool' });
        for (const want of phases) {
          await walkTo(R, want);
          await sleep(1600);
          for (const th of grp === 'phone' ? themes : ['pastel']) {
            await R.P.evaluate(THEME_JS(th));
            for (const s of sz) for (const kbOn of grp === 'phone' ? [false, true] : [false]) {
              await sizeKb(R.P, s, kbOn);
              await R.P.evaluate(LONGEST_JS);
              await sleep(200);
              const H = JSON.parse(await R.P.evaluate(HEAD_JS));
              const B = JSON.parse(await R.P.evaluate(BOX_JS));
              const ph = H.phase;
              const expect = grp === 'phone' && isHostRole(role) && (ph === 'describe' || ph === 'spotlight' || ph === 'discuss');
              const fails = [];
              let M = null;
              if (grp === 'pc') {
                // PC 는 ☰ 메뉴가 없다 — 머리 줄 단추(1부) 그대로 · 메뉴 항목 없음
                const hvEl = await R.P.evaluate("!!document.querySelector('[data-menu=\"host-vote\"]')");
                if (hvEl) fails.push('PC 에 메뉴 항목');
                const expBtn = ph === 'describe' || ph === 'spotlight' || ph === 'discuss';
                if (!!H.btn !== expBtn) fails.push(H.btn ? '머리 줄 단추 있으면 안 됨' : '머리 줄 단추 없음');
                if (H.pageV > 0 || H.pageH > 0) fails.push('전체 스크롤');
              } else if (kbOn && !(await R.P.evaluate("(() => { const b = document.querySelector('#menu-btn'); return !!b && b.getClientRects().length > 0; })()"))) {
                // ★ 치는 동안(kb-open)은 방 줄(방 이름 · 참여자 · ☰)을 숨긴다(R146 · 옛 꼴) → 메뉴를 열 수 없다 — 닫은 화면 좌표만(mcmp)
                M = { open: false, kbHidden: true, pageV: H.pageV, pageH: H.pageH };
                if (H.pageV > 0 || H.pageH > 0) fails.push('전체 스크롤');
                await sizeKb(R.P, s, false);
              } else {
                const focusKept0 = kbOn;
                await openMenu(R.P);
                // 키보드: ☰ 를 누르면 입력칸 초점이 빠지는가(빠지면 진짜 기기는 키보드가 내려간다 → 흉내도 내림)
                const kept = await R.P.evaluate("document.activeElement?.matches?.('[data-chat-input]') ?? false");
                if (focusKept0 && !kept) { await kb(R.P, 0, 0); await sleep(350); }
                M = JSON.parse(await R.P.evaluate(MENU_JS));
                M.kbKept = focusKept0 ? kept : null;
                const J = judge(M, { expect, ref: true });
                fails.push(...J.fails);
                if (grp === 'tablet' && M.hv) fails.push('아이패드 메뉴에 항목');
                if (grp === 'tablet' && !H.btn && (ph === 'describe' || ph === 'discuss')) fails.push('아이패드 머리 줄 단추 없음');
                if (M.hv) {
                  const C = JSON.parse(await R.P.evaluate(CONTRAST_JS));
                  const cf = C.fails.filter((f) => /menu-item/.test(f.el) && !f.anim);
                  M.con = cf.length ? `걸림 ${cf.map((f) => `${f.el} ${f.ratio}<${f.need}`).join(',')}` : Object.entries(C.pairs).filter(([, v]) => /menu-item/.test(v[2])).map(([k, v]) => `${k.replace('글 ', '')} ${v[0]}`).slice(0, 2).join(' · ') || '—';
                  if (cf.length) fails.push('대비');
                }
                await closeMenu(R.P);
                if (kbOn) await sizeKb(R.P, s, false);
              }
              const ok = fails.length === 0;
              if (!ok) bad += 1;
              data.push({ eng, role, size: s.n, grp, theme: th, phase: ph, want, kb: kbOn, H, B, M, expect, ok, fails });
              rows.push(`| ${eng} | ${role} | ${s.n} | ${th} | ${ph} | ${kbOn ? (M?.kbHidden ? '○ ☰ 숨음(못 엶)' : M?.kbKept ? '○ 초점 남음' : '○→내림') : '×'} | ${M?.hv ? '○' : '×'} | ${expect ? '○' : '×'} | ${M?.rows?.length ?? '—'} | ${M?.sheet ? `${M.sheet.t}/${M.sheet.b} · ${M.vvT}/${M.vvB}` : '—'} | ${M?.inner?.map((x) => `${x.k} ${x.sh}/${x.ch}`).join(',') || '없음'} | ${M?.hidden?.join(',') || '0'} | ${M?.hv ? `${M.hv.h}/${M.end?.h}/${M.ref?.h}` : ''} | ${M?.hv?.icon ? r1(Math.abs(M.hv.icon.cy - M.hv.cy)) : ''} | ${M?.con ?? ''} | ${(M ?? H).pageV}/${(M ?? H).pageH} | ${ok ? 'ok' : `**${fails.join(' · ')}**`} |`);
            }
          }
          await R.P.evaluate(THEME_JS('pastel'));
        }
      })(), ROOM_MS, '방 하나');
    } catch (e) {
      bad += 1;
      console.log('[r157 menu] 오류', e.message);
      rows.push(`| ${eng} | ${role} | ${grp} | — | 오류 ${String(e.message).replace(/\s+/g, ' ').slice(0, 300)} | | | | | | | | | | | | **미측정** |`);
    } finally {
      await R?.close().catch(() => {});
    }
  }
  rows.unshift(`R157 2부 메뉴 검사(${tag}) — 칸 ${data.length} · 걸림 ${bad}`, '', '기대 = 휴대폰 · 방장(방장 · 구경꾼 방장 · 라이어 방장) · 설명/토론 단계에서만 ≡ 메뉴에 "바로 투표"(게임 종료 바로 위). 손님 · 투표 · 결과 · 아이패드 · PC = 항목 없음. 가장 긴 머리 줄로 바꿔 끼운 뒤 잼. 키보드 칸은 입력칸에 초점 + 키보드 흉내 뒤 ☰ 를 진짜로 누름(초점이 빠지면 흉내도 내림).', '');
  writeTable(tdir(ROOT), `${tag}-menu${SUF()}.md`, rows);
  mkdirSync(tdir(ROOT), { recursive: true });
  writeFileSync(path.join(tdir(ROOT), `${tag}-menu${SUF()}.json`), JSON.stringify(data));
  console.log(`[r157 menu] ${tag} 칸 ${data.length} · 걸림 ${bad}`);
  record?.(`R157 2부 메뉴 검사(${tag})`, bad === 0 && data.length > 0, `칸 ${data.length} · 걸림 ${bad}`);
}

// 휴대폰 가로 — 세로에서 메뉴를 연 채 돌림(phone-land = "세로로 돌려 주세요")
async function partLand(ctx) {
  const { ROOT, record } = ctx;
  const tag = TAG();
  const rows = ['| 엔진 | 기기(세로 → 가로) | 키보드 | 세로 항목 | 가로: 돌려 달라는 화면 | 가로: 메뉴 보임 · 항목 자리에 무엇 | 가로 스크롤 | 다시 세로: 메뉴 · 항목 | 다시 세로 스크롤 | 판정 |', '|---|---|---|---|---|---|---|---|---|---|'];
  let bad = 0, n = 0;
  const devs = [{ env: 'galaxy-l', p: [360, 780], l: [780, 360], kb: 200 }, { env: 'iphone-l', p: [343, 734], l: [734, 343], kb: 200 }, { env: 'galaxy-l', p: [360, 600], l: [600, 360], kb: 200, nm: 'SE 꼴 600×360' }];
  for (const eng of engines()) for (const d of devs) for (const kbOn of [false, true]) {
    let R = null;
    const fails = [];
    try {
      await within((async () => {
        R = await room157(ctx, { eng, env: d.env, N: 4, role: 'host', laps: 1, mode: 'basic' });
        await R.P.pw.setViewportSize({ width: d.p[0], height: d.p[1] });
        await sleep(600);
        await walkTo(R, 'discuss');
        await sleep(1200);
        await openMenu(R.P);
        const M0 = JSON.parse(await R.P.evaluate(MENU_JS));
        if (!M0.hv) fails.push('세로 항목 없음');
        await R.P.pw.setViewportSize({ width: d.l[0], height: d.l[1] });
        await sleep(700);
        if (kbOn) { await kb(R.P, d.kb); await sleep(300); }
        const L = JSON.parse(await R.P.evaluate(`JSON.stringify((() => { const ra = document.querySelector('[data-rotate-ask]'); const vis = !!ra && ra.getClientRects().length > 0 && getComputedStyle(ra).display !== 'none'; const m = document.querySelector('.menu-modal'); const mv = !!m && m.getClientRects().length > 0 && getComputedStyle(m).visibility !== 'hidden'; const hv = document.querySelector('[data-menu="host-vote"]'); let at = '—'; if (hv) { const r = hv.getBoundingClientRect(); const e = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2))); at = e ? (e.closest('[data-rotate-ask]') ? '돌려 달라는 화면' : e.closest('[data-menu]')?.dataset.menu || e.className?.toString().split(' ')[0] || e.tagName) : '없음'; } const se = document.scrollingElement; return { form: document.documentElement.dataset.form, ra: vis, menu: mv, at, pageV: Math.max(0, se.scrollHeight - innerHeight), pageH: Math.max(0, se.scrollWidth - innerWidth) }; })())`));
        if (L.form !== 'phone-land') fails.push(`가로 꼴 아님(${L.form})`);
        if (!L.ra) fails.push('돌려 달라는 화면 없음');
        if (L.at !== '—' && L.at !== '돌려 달라는 화면') fails.push(`가로에서 항목 자리를 누를 수 있음(${L.at})`);
        if (L.pageV > 0 || L.pageH > 0) fails.push('가로 스크롤');
        if (kbOn) await kb(R.P, 0, 0);
        await R.P.pw.setViewportSize({ width: d.p[0], height: d.p[1] });
        await sleep(800);
        const M1 = JSON.parse(await R.P.evaluate(MENU_JS));
        const J = M1.open ? judge(M1, { expect: true, ref: true }) : { fails: [] };
        fails.push(...J.fails);
        await shot(R.P, sdir(ROOT, 'menu'), `${tag}-${eng}-land-${d.l[0]}x${d.l[1]}${kbOn ? '-kb' : ''}-back`).catch(() => {});
        rows.push(`| ${eng} | ${d.nm ?? d.env} ${d.p.join('×')} → ${d.l.join('×')} | ${kbOn ? '○' : '×'} | ${M0.hv ? '○' : '×'} | ${L.ra ? '○' : '×'}(${L.form}) | ${L.menu ? '보임' : '안 보임'} · ${L.at} | ${L.pageV}/${L.pageH} | ${M1.open ? '열린 채' : '닫힘'} · ${M1.hv ? '○' : '×'} | ${M1.pageV}/${M1.pageH} |`);
      })(), ROOM_MS, '방 하나');
    } catch (e) {
      fails.push(`오류 ${String(e.message).slice(0, 100)}`);
      rows.push(`| ${eng} | ${d.env} | ${kbOn ? '○' : '×'} | | | | | | |`);
    } finally {
      await R?.close().catch(() => {});
    }
    n += 1;
    if (fails.length) bad += 1;
    rows[rows.length - 1] += ` ${fails.length ? `**${fails.join(' · ')}**` : 'ok'} |`;
  }
  rows.unshift(`R157 2부 휴대폰 가로(${tag}) — ${n}칸 · 걸림 ${bad}`, '', '휴대폰 가로 = "휴대폰은 세로로 즐겨 주세요" 화면(R143 E — 입력이 막힘). 세로에서 방장 메뉴를 연 채(토론) 가로로 돌려 메뉴 · 항목이 그 화면 뒤에 있는지(누를 수 없는지) · 다시 세로로 오면 메뉴 · 항목이 온전한지.', '');
  writeTable(tdir(ROOT), `${tag}-mland${SUF()}.md`, rows);
  console.log(`[r157 mland] ${tag} ${n}칸 · 걸림 ${bad}`);
  record?.(`R157 2부 휴대폰 가로(${tag})`, bad === 0 && n > 0, `${n}칸 · 걸림 ${bad}`);
}

// 고치기 전 ↔ 뒤
function partMcmp(ctx) {
  const { ROOT, record } = ctx;
  const load = (n) => { const f = path.join(tdir(ROOT), n); return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : []; };
  const files = (pre) => listOr('R157_CMP_SUFFIXES', ['']).flatMap((sx) => load(`${pre}-menu${sx ? `-${sx}` : ''}.json`));
  const before = files('before'), after = files('after');
  const key = (d) => [d.eng, d.role, d.size, d.theme, d.want, d.kb ? 'kb' : ''].join('|');
  const bm = new Map(before.map((d) => [key(d), d]));
  const rows = ['| 장면 | 항목 | 닫은 화면 가장 큰 차 | 메뉴 줄(바로 투표 빼고) | 메뉴 줄 좌표 가장 큰 차 | 판정 |', '|---|---|---|---|---|---|'];
  let n = 0, bad = 0, miss = 0;
  for (const a of after) {
    const b = bm.get(key(a));
    if (!b) { miss += 1; continue; }
    n += 1;
    const diffs = [];
    const cmpBox = (nm, x, y) => { if (!x || !y) { if (!!x !== !!y) diffs.push([nm + ' 있음/없음', 99]); return; } for (const k of ['l', 't', 'w', 'h']) diffs.push([nm + '.' + k, Math.abs((x[k] ?? 0) - (y[k] ?? 0))]); };
    for (const k of ['card', 'head', 'band', 'table', 'roomHead', 'menuBtn', 'chat']) cmpBox(k, a.B[k], b.B[k]);
    const ka = a.H.kids.filter((k) => k.k !== 'mg-spacer'), kb2 = b.H.kids.filter((k) => k.k !== 'mg-spacer');
    if (ka.length !== kb2.length) diffs.push(['머리 줄 칸 수', 99]);
    for (let i = 0; i < Math.min(ka.length, kb2.length); i += 1) { const x = ka[i], y = kb2[i]; const keys = x.k === 'q-timer' || x.k === 'play-clock' ? ['r', 't', 'h'] : ['l', 't', 'w', 'h']; for (const k of keys) diffs.push([`${x.k}.${k}`, Math.abs(x[k] - y[k])]); }
    const worst = diffs.reduce((m, d) => (d[1] > m[1] ? d : m), ['', 0]);
    const over = diffs.filter((d) => d[1] > 1);
    // 메뉴 줄 — 바로 투표 빼고 이름 · 차례 같음 · 좌표: 창은 아래 끝에 붙어 있다 → 게임 종료와 그 아래 줄은 그대로 · 위(머리 · "게임" 딱지)는 바로 투표 높이 + 틈만큼 위로
    let menuTxt = '—', mWorst = 0;
    const mOver = [];
    if (a.M?.open && b.M?.open) {
      const ra = a.M.rows.filter((r) => r.k !== 'host-vote'), rb = b.M.rows;
      const same = ra.length === rb.length && ra.every((r, i) => r.k === rb[i].k);
      menuTxt = same ? `같음 ${ra.length}` : `다름 ${ra.map((r) => r.k).join(',')} ↔ ${rb.map((r) => r.k).join(',')}`;
      if (!same) mOver.push('줄 이름 · 차례');
      const shift = a.M.hv ? a.M.hv.h + 6 : 0;
      const endI = rb.findIndex((r) => r.k === 'm:end');
      if (same) rb.forEach((r, i) => { const x = ra[i]; const above = a.M.hv && endI >= 0 && i < endI; const dt = Math.abs(x.t + (above ? shift : 0) - r.t); const d = Math.max(dt, Math.abs(x.l - r.l), Math.abs(x.w - r.w), Math.abs(x.h - r.h)); mWorst = Math.max(mWorst, d); if (d > 1) mOver.push(`${r.k} ${r1(d)}`); });
      if (a.M.sheet && b.M.sheet && Math.abs(a.M.sheet.b - b.M.sheet.b) > 1) mOver.push('창 아래 끝');
    } else if (!!a.M?.open !== !!b.M?.open) mOver.push('메뉴 열림 다름');
    const fail = over.length || mOver.length;
    if (fail) bad += 1;
    rows.push(`| ${key(a)} | ${a.M?.hv ? '○' : '×'} | ${r1(worst[1])} (${worst[0]}) ${over.map((d) => `${d[0]} ${r1(d[1])}`).join(' · ')} | ${menuTxt} | ${r1(mWorst)} ${mOver.join(' · ')} | ${fail ? '**다름**' : 'ok'} |`);
  }
  rows.unshift(`R157 2부 좌표 견주기(고치기 전 = 1부 빌드 ↔ 뒤) — 장면 ${n} · 1px 넘게 다름 ${bad} · 짝 없음 ${miss}`, '', '닫은 화면: 판 카드 · 머리 줄(칸마다) · 띠 · 표 · 방 줄 · ☰ 단추 · 입력칸. 메뉴: 줄 이름 · 차례(바로 투표 빼고) · 좌표(창이 아래 끝에 붙어 바로 투표가 있으면 그 위 줄은 50px 위로 — 그만큼 빼고 견줌) · 창 아래 끝.', '');
  writeTable(tdir(ROOT), `mcmp${SUF()}.md`, rows);
  console.log(`[r157 mcmp] 장면 ${n} · 다름 ${bad} · 짝 없음 ${miss}`);
  record?.('R157 2부 좌표 견주기', bad === 0 && n > 0, `장면 ${n} · 다름 ${bad} · 짝 없음 ${miss}`);
}

// 열린 채 항목이 사라짐 — 300ms 안 그 자리 누름
async function partGone(ctx) {
  const { ROOT, record } = ctx;
  const tag = TAG();
  const rows = ['| 엔진 | 크기 | 초점 | 사라진 뒤 누른 때(ms) | 누른 자리에 있던 것(사라진 뒤) | 300ms 안 누름 결과 | 메뉴 | 다른 창 | 초점(뒤) | 창 아래 끝 전/뒤 | 400ms 뒤 누름 | 판정 |', '|---|---|---|---|---|---|---|---|---|---|---|---|'];
  let bad = 0, n = 0;
  for (const eng of engines()) for (const sn of listOr('R157_GONE_SIZES', ['m360s', 'fold-c', 'm390'])) for (const how of ['tap', 'focus']) {
    let R = null;
    const fails = [];
    let row = '';
    try {
      await within((async () => {
        const s = SIZES.find((x) => x.n === sn);
        R = await room157(ctx, { eng, env: s.env, N: 4, role: 'host', laps: 1, mode: 'basic' });
        await sizeKb(R.P, s, false);
        await walkTo(R, 'discuss');
        await sleep(1200);
        await openMenu(R.P);
        const M0 = JSON.parse(await R.P.evaluate(MENU_JS));
        if (!M0.hv) throw new Error('항목 없음(사라짐 시험 못 함)');
        const x = M0.hv.l + M0.hv.w / 2, y = M0.hv.cy;
        if (how === 'focus') await R.P.evaluate("document.querySelector('[data-menu=\"host-vote\"]').focus()");
        // 사라진 때를 페이지 안에서 적는다 + 누름(click)이 어디에 닿았는지
        await R.P.evaluate(`(() => { window.__gone = null; window.__clicks = []; const mo = new MutationObserver(() => { if (window.__gone === null && !document.querySelector('[data-menu="host-vote"]')) window.__gone = performance.now(); }); mo.observe(document.body, { childList: true, subtree: true }); window.__mo = mo;
          document.addEventListener('click', (e) => { window.__clicks.push({ t: performance.now(), k: e.target.closest?.('[data-menu]')?.dataset.menu || e.target.closest?.('[data-manage]')?.dataset.manage || e.target.className?.toString().split(' ')[0] || e.target.tagName }); }, true); })()`);
        await R.hostEmit('liar.testStep', {}); // 토론 → 투표(시간 끝과 같은 길)
        let gone = null;
        for (let i = 0; i < 300 && gone === null; i += 1) gone = await R.P.evaluate('window.__gone');
        if (gone === null) throw new Error('항목이 안 사라짐');
        const at = await R.P.evaluate(`(() => { const e = document.elementFromPoint(${x}, ${y}); return e ? (e.closest('[data-menu]')?.dataset.menu || e.closest('[data-manage]')?.dataset.manage || e.className?.toString().split(' ')[0] || e.tagName) : '없음'; })()`);
        const tapAt = [];
        for (const wait of [0, 120, 230]) {
          const now = await R.P.evaluate('performance.now()');
          const target = gone + wait;
          if (now < target) await sleep(target - now);
          const t1 = await R.P.evaluate('performance.now()');
          if (t1 - gone > 295) break;
          if (s.grp === 'phone') await R.P.pw.touchscreen.tap(x, y); else await R.P.pw.mouse.click(x, y);
          tapAt.push(Math.round(t1 - gone));
        }
        await sleep(350);
        const S = JSON.parse(await R.P.evaluate(`JSON.stringify({ menu: !!document.querySelector('.menu-modal'), others: [...document.querySelectorAll('[data-sheet]')].map((e) => e.dataset.sheet).filter((k) => k !== 'menu'), focus: (document.activeElement?.dataset?.menu || document.activeElement?.dataset?.manage || document.activeElement?.className || document.activeElement?.tagName || '').toString().slice(0, 30), clicks: window.__clicks.map((c) => ({ dt: Math.round(c.t - window.__gone), k: c.k })) })`));
        const M1 = JSON.parse(await R.P.evaluate(MENU_JS));
        if (!S.menu) fails.push('메뉴가 닫힘');
        if (S.others.length) fails.push(`다른 창 ${S.others.join(',')}`);
        if (/end|leave/.test(S.focus)) fails.push(`초점이 ${S.focus}`);
        if (R.M.lv?.phase !== 'vote') fails.push(`단계 ${R.M.lv?.phase}`);
        if (M1.sheet && Math.abs(M1.sheet.b - M0.sheet.b) > 1) fails.push('창 아래 끝 튐');
        if (!tapAt.length) fails.push('300ms 안에 못 누름(잴 수 없음)');
        // 400ms 뒤 누름(막지 않는 때) — 무엇에 닿는지 적기만
        await R.P.evaluate('window.__clicks = []');
        const late = at;
        await R.P.evaluate('window.__mo?.disconnect()');
        row = `| ${eng} | ${sn} | ${how === 'focus' ? '항목에 초점' : '누름만'} | ${tapAt.join(' · ')} | ${at} | ${S.clicks.length ? S.clicks.map((c) => `${c.dt}ms ${c.k}`).join(', ') + ' — 막힘' : '누름 없음'} | ${S.menu ? '열린 채' : '닫힘'} | ${S.others.join(',') || '없음'} | ${S.focus} | ${M0.sheet.b} / ${M1.sheet?.b} | (그 자리 = ${late}) |`;
      })(), ROOM_MS, '방 하나');
    } catch (e) {
      fails.push(`오류 ${String(e.message).slice(0, 100)}`);
      row = `| ${eng} | ${sn} | ${how} | | | | | | | | |`;
    } finally {
      await R?.close().catch(() => {});
    }
    n += 1;
    if (fails.length) bad += 1;
    rows.push(`${row} ${fails.length ? `**${fails.join(' · ')}**` : 'ok'} |`);
  }
  rows.unshift(`R157 2부 항목 사라짐(${tag}) — ${n}칸 · 걸림 ${bad}`, '', '방장 메뉴를 연 채(토론) 단계가 투표로 넘어감(검사 손잡이 = 시간 끝과 같은 길) → 항목이 사라진 직후 0 · 120 · 230ms 에 그 자리를 진짜로 누름 → 메뉴가 열린 채 · 다른 창(게임 종료 확인 · 나가기 확인) 안 뜸 · 초점이 게임 종료 · 나가기로 안 감 · 창 아래 끝 그대로.', '');
  writeTable(tdir(ROOT), `${tag}-mgone${SUF()}.md`, rows);
  console.log(`[r157 mgone] ${tag} ${n}칸 · 걸림 ${bad}`);
  record?.(`R157 2부 항목 사라짐(${tag})`, bad === 0 && n > 0, `${n}칸 · 걸림 ${bad}`);
}

// 봇 한 판 — 휴대폰 방장이 ≡ → [바로 투표]
async function partMbot(ctx) {
  const { ROOT, record } = ctx;
  const rows = ['| 엔진 | 인원 | 누른 때 | 누르기 전 단계 | 메뉴 항목(전) | 누른 뒤 메뉴 | 누른 뒤 단계 | 다시 연 메뉴 항목 | 안내 줄 | 빈칸 / 미제출 | 끝 | 판정 |', '|---|---|---|---|---|---|---|---|---|---|---|---|'];
  let bad = 0, n = 0;
  for (const eng of listOr('R157_BOT_ENGINES', ['chromium', 'webkit'])) for (const N of [3, 10]) for (const when of ['describe2', 'discuss']) {
    let R = null;
    const fails = [];
    let row = '';
    try {
      await within((async () => {
        R = await room157(ctx, { eng, env: 'm360s', N, role: 'host', laps: 1, mode: 'basic', rounds: 1, first: 'human' });
        if (when === 'describe2') { R.wantTurn = 1; await walkTo(R, 'describe'); delete R.wantTurn; } else await walkTo(R, 'discuss');
        await sleep(900);
        await openMenu(R.P);
        const M0 = JSON.parse(await R.P.evaluate(MENU_JS));
        if (!M0.hv) fails.push('항목 없음');
        await R.P.pw.tap('[data-menu="host-vote"]', { timeout: 4000 }).catch(() => fails.push('누르기 실패'));
        await sleep(350);
        const closed = !(await R.P.evaluate("!!document.querySelector('.menu-modal')"));
        if (!closed) fails.push('메뉴 안 닫힘');
        // ★★★ R161 3-1 — 바로 투표는 묻는 창을 거친다 → [넘기기]를 누른다(창이 없으면 걸림)
        if (!(await R.P.waitFor("!!document.querySelector('[data-kind=\"liar-host-vote\"]')", 3000))) fails.push('묻는 창 없음');
        await R.P.pw.tap('[data-kind="liar-host-vote"] button.tone-calm', { timeout: 4000 }).catch(() => fails.push('[넘기기] 누르기 실패'));
        await sleep(350);
        // 연타 흉내 — 곧장 다시 열어 본다(항목이 없어야)
        await openMenu(R.P);
        const M1 = JSON.parse(await R.P.evaluate(MENU_JS));
        await closeMenu(R.P);
        await sleep(1200);
        const post = JSON.parse(await R.P.evaluate(PAGE_JS));
        const v = R.M.lv;
        if (v?.phase !== 'vote') fails.push(`투표로 안 감(${v?.phase})`);
        if (M1.hv) fails.push('다시 연 메뉴에 항목');
        if (post.notes !== 1) fails.push(`안내 줄 ${post.notes}`);
        const said = new Set((v?.says ?? []).filter((x) => x.kind === 'say').map((x) => x.accountId));
        const emptyN = post.cells.filter((c) => !c.say && !c.missing).length;
        const missN = post.cells.filter((c) => c.missing).length;
        const expectEmpty = (v?.order ?? []).filter((a) => !said.has(a)).length;
        if (missN) fails.push(`미제출 ${missN}`);
        if (emptyN !== expectEmpty) fails.push(`빈칸 ${emptyN}≠${expectEmpty}`);
        const end = await playOut(R);
        if (end !== 'result') fails.push(end);
        row = `| ${eng} | ${N} | ${when === 'describe2' ? '설명 둘째 차례 중' : '토론'} | ${M0.rows ? (when === 'discuss' ? 'discuss' : 'describe') : ''} | ${M0.hv ? '○' : '×'} | ${closed ? '닫힘' : '열림'} | ${v?.phase} | ${M1.hv ? '○' : '×'} | ${post.notes} | ${emptyN} / ${missN} | ${end} |`;
      })(), ROOM_MS, '방 하나');
    } catch (e) {
      fails.push(`오류 ${String(e.message).slice(0, 100)}`);
      row = `| ${eng} | ${N} | ${when} | | | | | | | | |`;
    } finally {
      await R?.close().catch(() => {});
    }
    n += 1;
    if (fails.length) bad += 1;
    rows.push(`${row} ${fails.length ? `**${fails.join(' · ')}**` : 'ok'} |`);
  }
  rows.unshift(`R157 2부 봇 한 판(휴대폰 방장 · ≡ 메뉴) — ${n}판 · 걸림 ${bad}`, '', '휴대폰(아이폰 SE 360×600) 방장이 ≡ → [바로 투표]를 진짜로 누른다(손가락 누름) → 메뉴 닫힘 · 투표 단계 · 곧장 다시 연 메뉴에 항목 없음 · 안내 줄 하나 · 차례 없던 사람 칸 빈칸(미제출 0) → 봇이 라이어를 찍어 끝(결과)까지.', '');
  writeTable(tdir(ROOT), `mbot${SUF()}.md`, rows);
  console.log(`[r157 mbot] ${n}판 · 걸림 ${bad}`);
  record?.('R157 2부 봇 한 판', bad === 0 && n > 0, `${n}판 · 걸림 ${bad}`);
}

// 게임 규칙 글
async function partHelp(ctx) {
  const { ROOT, record } = ctx;
  const tag = TAG();
  const rows = ['| 엔진 | 크기 | 줄 글 | 줄 높이(꺾임) | 규칙 창 안 밀림 | 스크롤 | 판정 |', '|---|---|---|---|---|---|---|'];
  let bad = 0, n = 0;
  // ★ R173 — R157_RULES=draw 면 캐치마인드 규칙의 순서 줄을 본다
  const draw = process.env.R157_RULES === 'draw', game = draw ? 'draw' : 'liar', word = draw ? '그리는 순서' : '바로 투표';
  const want = draw ? { phone: '그리는 순서는 시작할 때 한 번만 섞어요.', other: '그리는 순서는 시작할 때 한 번만 섞어요.' } : { phone: '방장은 설명 · 토론 중에 ≡ 메뉴 [바로 투표]로 넘겨요.', other: '방장은 설명 · 토론 중에 [바로 투표]로 넘길 수 있어요.' };
  for (const eng of engines()) for (const grp of ['phone', 'tablet', 'pc']) {
    const sz = (grp === 'phone' ? phoneSizes() : SIZES.filter((s) => s.grp === grp && (grp !== 'pc' || s.n === 'pc'))).filter((s) => !process.env.R157_SIZES || process.env.R157_SIZES.split(',').includes(s.n));
    if (!sz.length) continue;
    let R = null;
    try {
      await within((async () => {
        R = await room157(ctx, { eng, env: sz[0].env, N: 3, role: 'host', laps: 1, mode: 'basic' });
        for (const s of sz) {
          const fails = [];
          await sizeKb(R.P, s, false);
          if (grp === 'pc') { await R.P.evaluate("document.querySelectorAll('.toast-layer, .toast').forEach((t) => { t.style.visibility = 'hidden'; t.style.pointerEvents = 'none'; })"); await R.P.pw.click('[data-gear-btn]', { timeout: 4000 }); await sleep(400); await R.P.pw.click('[data-gear-tab="info"]', { timeout: 3000 }); }
          else { await openMenu(R.P); await R.P.pw.click('[data-menu="info"]', { timeout: 3000 }); }
          await sleep(500);
          await R.P.evaluate("document.querySelector('[data-info-rules]')?.click()");
          await sleep(300);
          await R.P.evaluate(`document.querySelector('[data-rules-tab="${game}"]')?.click()`);
          await sleep(300);
          const L = JSON.parse(await R.P.evaluate(`JSON.stringify((() => { const li = [...document.querySelectorAll('[data-rules-list="${game}"] li')].find((e) => e.textContent.includes('${word}')); const one = [...document.querySelectorAll('[data-rules-list="${game}"] li')].at(${draw ? -1 : 0}); const sh = document.querySelector('[data-sheet="info"]'); const inner = sh ? [sh, ...sh.querySelectorAll('*')].filter((e) => /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 1).map((e) => e.scrollHeight + '/' + e.clientHeight).join(',') : ''; const se = document.scrollingElement; return { txt: li?.textContent ?? null, h: li ? Math.round(li.getBoundingClientRect().height) : null, h1: one ? Math.round(one.getBoundingClientRect().height) : null, inner, pageV: Math.max(0, se.scrollHeight - innerHeight), pageH: Math.max(0, se.scrollWidth - innerWidth) }; })())`));
          const exp = grp === 'phone' ? want.phone : want.other;
          if (L.txt !== exp) fails.push(`글 ${L.txt}`);
          if (L.pageV > 0 || L.pageH > 0) fails.push('전체 스크롤');
          if (L.h1 && L.h > L.h1 + 2) fails.push('두 줄로 꺾임');
          if (grp === 'phone' && s.n === 'm360s') await shot(R.P, sdir(ROOT, 'menu'), `${tag}-${eng}-${s.n}-help-${game}`).catch(() => {});
          if (grp === 'pc') await shot(R.P, sdir(ROOT, 'menu'), `${tag}-${eng}-pc-help-${game}`).catch(() => {});
          await R.P.pw.keyboard.press('Escape'); await sleep(300); await closeMenu(R.P);
          n += 1;
          if (fails.length) bad += 1;
          rows.push(`| ${eng} | ${s.n} | ${L.txt} | ${L.h} (첫 줄 ${L.h1}) | ${L.inner || '없음'} | ${L.pageV}/${L.pageH} | ${fails.length ? `**${fails.join(' · ')}**` : 'ok'} |`);
        }
      })(), ROOM_MS, '방 하나');
    } catch (e) {
      bad += 1;
      rows.push(`| ${eng} | ${grp} | 오류 ${String(e.message).slice(0, 100)} | | | | **미측정** |`);
    } finally {
      await R?.close().catch(() => {});
    }
  }
  rows.unshift(`R157 2부 게임 규칙 줄(${tag}) — ${n}칸 · 걸림 ${bad}`, '', '안내 → 게임 규칙 → 라이어. 휴대폰 = "≡ 메뉴의 [바로 투표]" · 아이패드 · PC = "[바로 투표]"(1부 글).', '');
  writeTable(tdir(ROOT), `${tag}-mhelp${SUF()}.md`, rows);
  console.log(`[r157 mhelp] ${tag} ${n}칸 · 걸림 ${bad}`);
  record?.(`R157 2부 규칙 줄(${tag})`, bad === 0 && n > 0, `${n}칸 · 걸림 ${bad}`);
}

// 사진
async function partMlook(ctx) {
  const { ROOT, record } = ctx;
  const tag = TAG();
  let k = 0;
  for (const eng of engines()) for (const role of ['host', 'guest']) {
    let R = null;
    try {
      await within((async () => {
        R = await room157(ctx, { eng, env: 'm360s', N: 4, role, laps: 1, mode: 'basic' });
        for (const want of ['describe', 'discuss', 'vote']) {
          if (role === 'guest' && want === 'vote') continue;
          await walkTo(R, want);
          await sleep(1400);
          for (const sn of ['m360s', 'fold-c', 'm390']) {
            const s = SIZES.find((x) => x.n === sn);
            await sizeKb(R.P, s, false);
            await R.P.evaluate(LONGEST_JS);
            await openMenu(R.P);
            await shot(R.P, sdir(ROOT, 'menu'), `${tag}-${eng}-${sn}-${role}-${want}-menu`); k += 1;
            await closeMenu(R.P);
          }
        }
      })(), ROOM_MS, '방 하나');
    } catch (e) {
      console.log(`[r157 mlook] ${eng} ${role} 오류 ${e.message}`);
    } finally {
      await R?.close().catch(() => {});
    }
  }
  console.log(`[r157 mlook] ${tag} 사진 ${k}`);
  record?.(`R157 2부 사진(${tag})`, k > 0, `사진 ${k}`);
}

// ── ② 노래 — 공개 순간 시간표(프레임마다 · 50ms 칸으로 묶음) · 0 ~ 6초 → tmp/r157/<tag>-srev.md
//   공개(표지에 .done 이 붙는 때)를 페이지 안에서 t0 로 잡고 requestAnimationFrame 마다: 화면 넘침 · 표지 상자(배치) · 표지 보이는 상자(변형 포함) · 카드 아래 끝 ·
//   공개 글 위 끝 · 맞춤 꼴(qs · squeeze · fitOver) · 채팅 입력칸 아래 끝 — 원인(표지 전환 620ms 기다림 + 320ms 줄어듦 ↔ 공개 글은 0초에)을 확인
const REV_JS = `(() => {
  window.__rev = []; window.__rev0 = null;
  const r1 = (v) => Math.round(v * 10) / 10;
  const tick = () => {
    const cov = document.querySelector('.question-card .song-cover');
    if (window.__rev0 === null && cov && cov.classList.contains('done')) window.__rev0 = performance.now();
    if (window.__rev0 !== null) {
      const t = performance.now() - window.__rev0;
      const se = document.scrollingElement; const room = document.querySelector('.room'); const card = document.querySelector('.center-main > .question-card');
      const rv = card?.querySelector('.reveal'); const inp = document.querySelector('[data-chat-input]');
      const cr = cov?.getBoundingClientRect();
      window.__rev.push({ t: Math.round(t), over: Math.max(0, se.scrollHeight - innerHeight), covW: cov ? r1(cov.offsetWidth) : null, covVis: cr ? r1(cr.height) : null, covB: cr ? r1(cr.bottom) : null,
        cardB: card ? r1(card.getBoundingClientRect().bottom) : null, revT: rv ? r1(rv.getBoundingClientRect().top) : null, revB: rv ? r1(rv.getBoundingClientRect().bottom) : null, inpB: inp ? r1(inp.getBoundingClientRect().bottom) : null,
        qs: room?.dataset.qs, fit: ['fit-snug', 'squeeze', 'squeeze2'].filter((c) => room?.classList.contains(c)).map((c) => c.replace('fit-', '').replace('squeeze', 'sq')).join('+') || '-', fo: room?.dataset.fitOver });
      if (t > 6200) return;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return true;
})()`;
async function partSrev(ctx) {
  const { ROOT, record } = ctx;
  const { rig } = await import('./ui-check-r143.mjs');
  const tag = TAG();
  const sizes = listOr('R157_SONG_SIZES', ['390x600', '360x638', '360x600', '320x600', '390x844']).map((x) => x.split('x').map(Number));
  const out = [];
  const rows = [];
  let worst = 0, worstLate = 0;
  for (const eng of engines()) for (const [W, Hh] of sizes) {
    let r = null;
    try {
      await within((async () => {
        r = await rig(ctx, { kind: 'quiz', n: 3, engine: eng, env: 'm360', tag: `w7${eng[0]}` });
        await r.P.pw.setViewportSize({ width: W, height: Hh });
        r.M.emit('lobby.updateSettings', { mode: 'song', questionCount: 5 });
        await sleep(500);
        r.M.emit('game.start', {});
        if (!(await r.P.waitFor("document.querySelector('.question-card .song-play') !== null", 25000))) throw new Error('노래 판 안 열림');
        await sleep(4500);
        await r.P.evaluate(REV_JS);
        let ep = null;
        for (let i = 0; i < 40 && ep === null; i += 1) { ep = r.M.snap?.question?.epoch ?? r.M.snap?.room?.question?.epoch ?? null; if (ep === null) await sleep(100); }
        r.M.emit('host.forceSkip', { epoch: ep });
        if (!(await r.P.waitFor('window.__rev0 !== null', 60000))) throw new Error('공개 안 옴');
        if (W === 360 && Hh === 600) { await shot(r.P, sdir(ROOT, 'song'), `${tag}-${eng}-360x600-rev-early`).catch(() => {}); await sleep(900); await shot(r.P, sdir(ROOT, 'song'), `${tag}-${eng}-360x600-rev-1s`).catch(() => {}); }
        await sleep(6500);
        const seq = JSON.parse(await r.P.evaluate('JSON.stringify(window.__rev)'));
        // 50ms 칸(0 ~ 1초) · 그 뒤 250ms 칸 — 칸마다 가장 큰 넘침
        const bins = [];
        for (let b = 0; b < 1000; b += 50) bins.push([b, b + 50]);
        for (let b = 1000; b < 6000; b += 250) bins.push([b, b + 250]);
        const cells = bins.map(([a, z]) => { const xs = seq.filter((f) => f.t >= a && f.t < z); if (!xs.length) return null; const m = xs.reduce((p, f) => (f.over > p.over ? f : p), xs[0]); return { a, ...m }; }).filter(Boolean);
        const mx = Math.max(0, ...seq.map((f) => f.over));
        const late = Math.max(0, ...seq.filter((f) => f.t >= 1500).map((f) => f.over));
        worst = Math.max(worst, mx); worstLate = Math.max(worstLate, late);
        out.push({ eng, W, H: Hh, seq });
        rows.push(`### ${eng} ${W}×${Hh} — 넘침 최대 ${mx} · 1.5초 뒤 최대 ${late} · 프레임 ${seq.length}`, '', '| 칸(ms) | 넘침 | 표지 폭(배치) | 표지 보이는 높이 · 아래 끝 | 공개 글 위/아래 | 카드 아래 | 입력칸 아래 | 맞춤 qs · 꼴 · fitOver |', '|---|---|---|---|---|---|---|---|',
          ...cells.map((c) => `| ${c.a} | ${c.over} | ${c.covW} | ${c.covVis} · ${c.covB} | ${c.revT}/${c.revB} | ${c.cardB} | ${c.inpB} | ${c.qs} · ${c.fit} · ${c.fo} |`), '');
      })(), ROOM_MS, '노래 방');
    } catch (e) {
      worst = 999;
      rows.push(`### ${eng} ${W}×${Hh} — 오류 ${String(e.message).slice(0, 120)}`, '');
    } finally {
      await r?.close().catch(() => {});
    }
  }
  writeTable(tdir(ROOT), `${tag}-srev${SUF()}.md`, [`R157 2부 노래 공개 순간 시간표(${tag}) — 넘침 최대 ${worst} · 1.5초 뒤 최대 ${worstLate}`, '', '공개(표지 .done) = 0ms · 프레임마다 재서 0~1초는 50ms 칸 · 그 뒤 250ms 칸마다 가장 큰 넘침의 프레임. 방장 봇이 [넘기기](host.forceSkip)로 공개.', '', ...rows]);
  writeFileSync(path.join(tdir(ROOT), `${tag}-srev${SUF()}.json`), JSON.stringify(out));
  console.log(`[r157 srev] ${tag} 넘침 최대 ${worst} · 1.5초 뒤 ${worstLate}`);
  record?.(`R157 2부 노래 공개 시간표(${tag})`, worst === 0, `넘침 최대 ${worst} · 1.5초 뒤 ${worstLate}`);
}

// ── 끝 점검 — ≡ 메뉴를 쓰는 다른 화면(대기실 · 퀴즈 · 노래 · 캐치) × 방장/손님 × 휴대폰 3꼴 × 두 엔진 → <tag>-mother.json · R157_MOTHER_CMP=1 이면 before ↔ after 견줌
async function partMother(ctx) {
  const { ROOT, record } = ctx;
  const tag = TAG();
  const { rig, goScene } = await import('./ui-check-r143.mjs');
  const scenes = listOr('R157_MOTHER_SCENES', ['lobby', 'quiz', 'song', 'guesser']);
  const data = [];
  let err = 0;
  for (const eng of engines()) for (const sc of scenes) for (const role of ['host', 'guest']) {
    let r = null;
    try {
      await within((async () => {
        r = await rig(ctx, { kind: 'quiz', n: 3, engine: eng, env: 'fold-c', tag: `o7${eng[0]}` });
        if (sc === 'song') { r.M.emit('lobby.updateSettings', { mode: 'song', questionCount: 5 }); await sleep(400); r.M.emit('game.start', {}); if (!(await r.P.waitFor("document.querySelector('.question-card .song-play') !== null", 25000))) throw new Error('노래 판 안 열림'); }
        else if (sc !== 'lobby') { if (!(await goScene(ctx, r, sc))) throw new Error(`${sc} 안 감`); }
        // 방장 = 판이 열린 뒤 넘김(봇 방장이 판을 연다)
        if (role === 'host') { r.M.emit('host.transfer', { accountId: r.hId }); await sleep(900); }
        await sleep(1200);
        for (const sn of ['m360s', 'fold-c', 'm390']) {
          const s = SIZES.find((x) => x.n === sn);
          await r.P.pw.setViewportSize({ width: s.w, height: s.h });
          await sleep(500);
          const B = JSON.parse(await r.P.evaluate(BOX_JS));
          await openMenu(r.P);
          const M = JSON.parse(await r.P.evaluate(MENU_JS));
          await closeMenu(r.P);
          data.push({ eng, sc, role, size: sn, B: { roomHead: B.roomHead, menuBtn: B.menuBtn }, rows: M.rows ?? null, sheet: M.sheet ?? null, hv: !!M.hv, pageV: M.pageV, pageH: M.pageH });
        }
      })(), ROOM_MS, '방 하나');
    } catch (e) {
      err += 1;
      data.push({ eng, sc, role, err: String(e.message).slice(0, 120) });
    } finally {
      await r?.close().catch(() => {});
    }
  }
  mkdirSync(tdir(ROOT), { recursive: true });
  writeFileSync(path.join(tdir(ROOT), `${tag}-mother${SUF()}.json`), JSON.stringify(data));
  const rows = ['| 장면 | 줄 수 전/뒤 | 줄 이름 · 차례 | 줄 좌표 가장 큰 차 | 창 위/아래 | 방 줄 · ☰ | 바로 투표 | 스크롤 | 판정 |', '|---|---|---|---|---|---|---|---|---|'];
  let n = 0, bad = err;
  const bf = path.join(tdir(ROOT), `before-mother${SUF()}.json`);
  if (tag === 'after' && existsSync(bf)) {
    const before = JSON.parse(readFileSync(bf, 'utf8'));
    const key = (d) => [d.eng, d.sc, d.role, d.size].join('|');
    const bm = new Map(before.map((d) => [key(d), d]));
    for (const a of data.filter((d) => !d.err)) {
      const b = bm.get(key(a));
      if (!b || b.err) { bad += 1; rows.push(`| ${key(a)} | 짝 없음 | | | | | | | **미측정** |`); continue; }
      n += 1;
      const fails = [];
      const same = a.rows && b.rows && a.rows.length === b.rows.length && a.rows.every((x, i) => x.k === b.rows[i].k);
      if (!same) fails.push('줄 이름 · 차례');
      let w = 0;
      if (same) a.rows.forEach((x, i) => { const y = b.rows[i]; w = Math.max(w, ...['l', 't', 'w', 'h'].map((k) => Math.abs(x[k] - y[k]))); });
      if (w > 1) fails.push('줄 좌표');
      const sh = a.sheet && b.sheet ? Math.max(Math.abs(a.sheet.t - b.sheet.t), Math.abs(a.sheet.b - b.sheet.b)) : 99;
      if (sh > 1) fails.push('창 자리');
      const hb = Math.max(...['roomHead', 'menuBtn'].flatMap((k) => (a.B[k] && b.B[k] ? ['l', 't', 'w', 'h'].map((q) => Math.abs(a.B[k][q] - b.B[k][q])) : [99])));
      if (hb > 1) fails.push('방 줄 · ☰');
      if (a.hv) fails.push('바로 투표 있음');
      if (a.pageV || a.pageH) fails.push('스크롤');
      if (fails.length) bad += 1;
      rows.push(`| ${key(a)} | ${b.rows?.length}/${a.rows?.length} | ${same ? '같음' : '다름'} | ${r1(w)} | ${a.sheet?.t}/${a.sheet?.b} | ${r1(hb)} | ${a.hv ? '○' : '×'} | ${a.pageV}/${a.pageH} | ${fails.length ? `**${fails.join(' · ')}**` : 'ok'} |`);
    }
    for (const a of data.filter((d) => d.err)) rows.push(`| ${a.eng}|${a.sc}|${a.role} | 오류 ${a.err} | | | | | | | **미측정** |`);
    writeTable(tdir(ROOT), `mother${SUF()}.md`, [`R157 2부 끝 점검 — ≡ 메뉴를 쓰는 다른 화면(고치기 전 1부 빌드 ↔ 뒤) · 장면 ${n} · 걸림 ${bad}`, '', '대기실 · 퀴즈 · 노래 · 캐치(맞히는 사람) × 방장/손님 × 아이폰 SE · 폴드 · 390 × 두 엔진: 메뉴 줄 이름 · 차례 · 좌표 · 창 자리 · 방 줄 · ☰ 가 전과 같고 "바로 투표"가 없음.', '', ...rows]);
  }
  console.log(`[r157 mother] ${tag} 칸 ${data.length} · 오류 ${err} · 견줌 ${n} · 걸림 ${bad}`);
  record?.(`R157 2부 다른 화면 메뉴(${tag})`, bad === 0 && data.length > 0, `칸 ${data.length} · 견줌 ${n} · 걸림 ${bad}`);
}

// 사람이 방장인 노래 화면(아이폰 SE) — 시간별 넘침 · 칸 높이(끝 점검에서 34px 이 보여 원인 재기)
async function partShost(ctx) {
  const { ROOT, record } = ctx;
  const { rig } = await import('./ui-check-r143.mjs');
  const { SONG_JS } = await import('./ui-check-r157b.mjs');
  const tag = TAG();
  const rows = ['| 엔진 | 크기 | 초 | 넘침 | 방장 | 카드 칸 | song-play 칸 | 방 꼴 · 맞춤 |', '|---|---|---|---|---|---|---|---|'];
  let worst = 0;
  for (const eng of engines()) for (const [W, Hh] of listOr('R157_SONG_SIZES', ['360x600', '360x638']).map((x) => x.split('x').map(Number))) for (const host of [true, false]) {
    let r = null;
    try {
      await within((async () => {
        r = await rig(ctx, { kind: 'quiz', n: 3, engine: eng, env: 'm360s', tag: `h7${eng[0]}` });
        await r.P.pw.setViewportSize({ width: W, height: Hh });
        r.M.emit('lobby.updateSettings', { mode: 'song', questionCount: 5 });
        await sleep(400);
        r.M.emit('game.start', {});
        if (!(await r.P.waitFor("document.querySelector('.question-card .song-play') !== null", 25000))) throw new Error('노래 판 안 열림');
        if (host) { r.M.emit('host.transfer', { accountId: r.hId }); }
        const t0 = Date.now();
        while (Date.now() - t0 < 30000) {
          const S = JSON.parse(await r.P.evaluate(SONG_JS));
          worst = Math.max(worst, S.over);
          rows.push(`| ${eng} | ${W}×${Hh} | ${((Date.now() - t0) / 1000).toFixed(0)} | ${S.over} | ${host ? '사람' : '봇'} | ${S.card.join(' ')} | ${S.sp.join(' ')} | ${S.cls} · ${S.fit} |`);
          if (S.over > 0) await shot(r.P, sdir(ROOT, 'song'), `shost-${tag}-${eng}-${W}x${Hh}-${host ? 'h' : 'g'}-${Date.now() - t0}`).catch(() => {});
          await sleep(3000);
        }
      })(), ROOM_MS, '노래 방');
    } catch (e) {
      rows.push(`| ${eng} | ${W}×${Hh} | 오류 ${String(e.message).slice(0, 100)} |`);
    } finally {
      await r?.close().catch(() => {});
    }
  }
  writeTable(tdir(ROOT), `${tag}-shost${SUF()}.md`, [`R157 2부 — 사람 방장 노래 화면 시간별(${tag}) · 넘침 최대 ${worst}`, '', ...rows]);
  console.log(`[r157 shost] ${tag} 넘침 최대 ${worst}`);
  record?.(`R157 2부 사람 방장 노래(${tag})`, worst === 0, `넘침 최대 ${worst}`);
}

export async function run(ctx, part) {
  if (part === 'menu') return partMenu(ctx);
  if (part === 'mland') return partLand(ctx);
  if (part === 'mcmp') return partMcmp(ctx);
  if (part === 'mgone') return partGone(ctx);
  if (part === 'mbot') return partMbot(ctx);
  if (part === 'mhelp') return partHelp(ctx);
  if (part === 'mlook') return partMlook(ctx);
  if (part === 'srev') return partSrev(ctx);
  if (part === 'mother') return partMother(ctx);
  if (part === 'shost') return partShost(ctx);
  console.log(`[r157c] 모르는 칸 ${part}`);
}
