// =============================================================================
// ★★★ R156 — A 키보드를 내렸는데 kb-open 이 남음(찬종 12-16 삼성 인터넷) · B 휴대폰 라이어 설명 단계 표 전부 보이기
//   `ui-check --r156=a[,b]` · R156_TAG=before|after · 고치기 전 빌드 = CLIENT_DIST=tmp/r156/dist-before · R143_ENGINE=chromium|webkit|both
//   표 tmp/r156/<tag>-a[-suffix].md · 사진 docs/design/r156/look/<tag>/…
//
// A — "아래 막대가 숨었다 나오는" 차례를 더한 키보드 흉내(옛 R146 · R147 흉내 = visualViewport 값만 바꿔 끼움 · 창 높이는 그대로 → 이 결함을 못 잡았다)
//   막대 = 창 높이(setViewportSize)를 막대만큼 키웠다 줄임 · 키보드 = 흉내(__kb — 보이는 높이만 줄임 · 겹침 꼴) 또는 창 높이 자체를 줄임(옛 안드로이드 꼴)
//   차례(꼴마다): 초점 → 키보드 오름(+ 막대 숨음) → 키보드만 내림(초점 남음 · 막대 나옴) → 재기 → 초점 뺌 → 다시 재기(= 키보드 없는 꼴) → 두 좌표 견줌
//   R156_SCENES=liar,quiz,song,draw-guess,mg-typing-play,mg-price-play,solo,lobby · R156_H(기본 638 = 사진) · R156_BARS=56,96,120
// =============================================================================
import path from 'node:path';
import { kb, shot, writeTable } from './ui-check-pw.mjs';
import { engines } from './ui-check-r143.mjs';
import { openScene } from './ui-check-r146.mjs';

export const TAG = () => process.env.R156_TAG ?? 'after';
const tdir = (ROOT) => path.join(ROOT, 'tmp', 'r156');
const sdir = (ROOT) => path.join(ROOT, 'docs', 'design', 'r156', 'look', TAG());
const SUF = () => (process.env.R156_SUFFIX ? `-${process.env.R156_SUFFIX}` : '');
const listOr = (k, def) => (process.env[k] ? process.env[k].split(',') : def);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const INPUT_SEL = '.mg-card input:not([type=range]):not([disabled]), [data-solo-input], [data-chat-input]';
const FOCUS_JS = `(() => { const i = [...document.querySelectorAll(${JSON.stringify(INPUT_SEL)})].find((e) => e.getClientRects().length && !e.disabled); i?.focus(); return i ? (i.dataset.chatInput !== undefined ? 'chat' : i.dataset.soloInput !== undefined ? 'solo' : 'mg') : null; })()`;
const STATE_JS = `JSON.stringify({ ih: innerHeight, vvh: Math.round(visualViewport.height), kb: document.documentElement.classList.contains('kb-open'), fit: !!document.querySelector('.room.kb-fit, .solo-fit'), focus: !!document.activeElement && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName), page: Math.max(0, document.scrollingElement.scrollHeight - innerHeight), pageH: Math.max(0, document.scrollingElement.scrollWidth - innerWidth), vvh0: getComputedStyle(document.documentElement).getPropertyValue('--vvh').trim(), liarRows: (() => { const c = document.querySelector('.liar-card.liar-describe'); if (!c) return null; const rows = [...c.querySelectorAll('.liar-row, [data-liar-row], li')].filter((e) => e.getClientRects().length && getComputedStyle(e).display !== 'none'); return rows.length; })() })`;
// 키보드 없는 꼴과 견줄 좌표 — 판 카드 · 머리 · 판 카드 직속 덩어리 · 채팅 칸 · 입력칸(보이는 것 전부 · 이름 + 순번)
const COORD_JS = `JSON.stringify((() => {
  const vis = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).display !== 'none';
  const out = {};
  const nm = (e) => String(e.className).split(' ').filter(Boolean)[0] || e.tagName.toLowerCase();
  const put = (k, e) => { if (!vis(e)) return; const r = e.getBoundingClientRect(); out[k] = [Math.round(r.left * 10) / 10, Math.round(r.top * 10) / 10, Math.round(r.width * 10) / 10, Math.round(r.height * 10) / 10]; };
  put('room', document.querySelector('.room'));
  put('head', document.querySelector('.room-head'));
  const card = [...document.querySelectorAll('.center-main > .card, .center-main > .question-card, .center-main > .liar-card, .center-main > .mg-card, .center-main > .draw-card, .center-main > .lobby-card, [data-solo-q]')].find(vis);
  put('card', card);
  if (card) [...card.children].filter(vis).forEach((k, i) => put('card>' + i + '.' + nm(k), k));
  put('chat', document.querySelector('.chat-card:not([hidden])'));
  put('chatlog', document.querySelector('.chat-card:not([hidden]) .chat-log, .chat-card:not([hidden]) [data-chat-log]'));
  put('input', [...document.querySelectorAll(${JSON.stringify(INPUT_SEL)})].find(vis));
  return out;
})())`;
const diffCoords = (a, b) => {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  const out = [];
  for (const k of keys) {
    if (!a[k] || !b[k]) { out.push(`${k} ${a[k] ? '있음→없음' : '없음→있음'}`); continue; }
    const d = Math.max(...a[k].map((v, i) => Math.abs(v - b[k][i])));
    if (d > 1) out.push(`${k} ${Math.round(d)}px`);
  }
  return out;
};

/** 꼴 — steps: [이름, 창 높이 더함(막대), 키보드 흉내 높이, 사파리 밀림, 초점] */
const patterns = (H, bars, K) => {
  const out = [];
  for (const b of bars) {
    out.push({ id: `겹침-막대${b}`, note: `삼성 · 새 크롬: 키보드 ${K} 오름 때 막대 ${b} 숨음 → 뒤로 가기(키보드만 내림 · 막대 나옴)`, up: [[H + b, K, 0]], down: [H, 0, 0] });
    out.push({ id: `겹침-밀어숨김${b}`, note: `글 치기 전 밀어서 막대 ${b} 숨음 → 키보드 오름 → 내림 + 막대 나옴`, pre: [H + b, 0, 0], up: [[H + b, K, 0]], down: [H, 0, 0] });
    out.push({ id: `줄임-막대${b}`, note: `옛 안드로이드(창이 줄어듦): 키보드 ${K} 오름 + 막대 ${b} 숨음 → 내림 + 막대 나옴`, up: [[H + b - K, 0, 0]], down: [H, 0, 0] });
  }
  out.push({ id: '사파리', note: `사파리: 창 그대로 · 보이는 높이만 ${K} 줄고 위로 밀림 · 주소창 50 접힘/펴짐(초점 있음)`, up: [[H, K, 120]], down: [H + 50, 0, 0], after: [H, 0, 0] });
  return out;
};

async function setVp(P, h, k, top) {
  const sz = P.pw.viewportSize();
  if (sz.height !== h) await P.pw.setViewportSize({ width: sz.width, height: h });
  await kb(P, k, top);
}

async function partA(ctx) {
  const { ROOT } = ctx;
  const T = TAG();
  const H = Number(process.env.R156_H ?? 638);
  const bars = listOr('R156_BARS', ['56', '96', '120']).map(Number);
  const K = Number(process.env.R156_K ?? 260);
  const scenes = listOr('R156_SCENES', ['liar', 'quiz', 'song', 'draw-guess', 'mg-typing-play', 'mg-price-play', 'solo', 'lobby']);
  const rows = [`| 엔진 | 장면 | 꼴 | 초점 | 오름: 창 · 보이는 · kb-open | 내림(초점 남음): 창 · 보이는 · kb-open | 초점 뺀 뒤 kb-open | 내림 좌표 = 키보드 없는 꼴 | 화면 스크롤(내림) | 판정 |`, '|---|---|---|---|---|---|---|---|---|---|'];
  let n = 0, fail = 0, unm = 0;
  for (const eng of engines()) for (const scn of scenes) {
    let S = null;
    try {
      S = await openScene(ctx, eng, 'm360', scn, { n: scn === 'liar' ? 4 : 3 });
      if (!S.ok) { rows.push(`| ${eng} | ${scn} | — | | | | | | | 미측정(장면 못 엶) |`); unm += 1; continue; }
      await S.P.pw.setViewportSize({ width: 360, height: H });
      await sleep(600);
      // 키보드를 한 번도 쓰기 전(초점 없음) 화면 스크롤 — 키보드와 상관없는 옛 넘침을 가려 적는다(판정은 그대로)
      const base0 = JSON.parse(await S.P.evaluate(STATE_JS));
      for (const p of patterns(H, bars, K)) {
        n += 1;
        await setVp(S.P, H, 0, 0);
        await S.P.evaluate('document.activeElement?.blur()');
        await sleep(300);
        if (p.pre) { await setVp(S.P, ...p.pre); await sleep(250); }
        const f = await S.P.evaluate(FOCUS_JS);
        await sleep(200);
        for (const st of p.up) await setVp(S.P, ...st);
        await sleep(500);
        const up = JSON.parse(await S.P.evaluate(STATE_JS));
        await setVp(S.P, ...p.down);
        if (p.after) { await sleep(300); await setVp(S.P, ...p.after); }
        await sleep(900);
        const dn = JSON.parse(await S.P.evaluate(STATE_JS));
        const cDown = JSON.parse(await S.P.evaluate(COORD_JS));
        if (dn.kb && p.id === '겹침-막대96' && (scn === 'liar' || scn === 'quiz')) await shot(S.P, path.join(sdir(ROOT), 'a'), `a-${eng}-${scn}-${p.id}-내림`);
        await S.P.evaluate('document.activeElement?.blur()');
        await sleep(700);
        const bl = JSON.parse(await S.P.evaluate(STATE_JS));
        const cFree = JSON.parse(await S.P.evaluate(COORD_JS));
        // 화면 스크롤이 남으면 무엇이 창 아래로 나갔는지(방 상태 · 넘친 칸)를 적는다 — 키보드와 상관없는 넘침을 가린다
        const why = dn.page || bl.page ? await S.P.evaluate(`JSON.stringify((() => { const r = document.querySelector('.room'); const out = []; for (const e of document.querySelectorAll('body *')) { const b = e.getBoundingClientRect(); if (b.height && b.bottom > innerHeight + 1 && e.getClientRects().length && !(e.parentElement && e.parentElement.getBoundingClientRect().bottom > innerHeight + 1)) out.push((e.className && String(e.className).split(' ')[0]) + ' ' + Math.round(b.bottom - innerHeight)); } return { st: r?.dataset.state ?? null, cls: r ? String(r.className) : null, phase: document.querySelector('[data-song-phase], [data-phase]')?.getAttribute('data-song-phase') ?? document.querySelector('[data-phase]')?.getAttribute('data-phase') ?? null, out: out.slice(0, 6), body: Math.round(document.body.scrollHeight), html: Math.round(document.documentElement.scrollHeight), room: r ? Math.round(r.getBoundingClientRect().bottom) : null, roomH: r ? Math.round(r.getBoundingClientRect().height) : null, ih: innerHeight, vvh: document.documentElement.style.getPropertyValue('--vvh'), sy: Math.round(scrollY), kids: r ? [...r.querySelectorAll(':scope > *, :scope > * > *, .center-main > * > *')].filter((e) => e.getClientRects().length).map((e) => String(e.className).split(' ')[0] + ':' + Math.round(e.getBoundingClientRect().height) + '/' + Math.round(e.scrollHeight) + (getComputedStyle(e).minHeight !== '0px' && getComputedStyle(e).minHeight !== 'auto' ? ' min' + getComputedStyle(e).minHeight : '')).slice(0, 30) : null, fit: r ? JSON.stringify(r.dataset) : null, app: (() => { const a = document.querySelector('#root > *'); return a ? String(a.className).slice(0, 60) + ' ' + Math.round(a.getBoundingClientRect().height) : null; })() }; })())`) : null;
        let dd = diffCoords(cDown, cFree);
        // 좌표가 다르면 판 내용이 그 사이 바뀌었을 수 있다(퀴즈 힌트 열림 · 노래 정답 공개 끝 · 타자 판 넘어감 — 문제 시작 뒤 같은 시각이라 같은 꼴에서 되풀이)
        //   → 그 자리에서 초점 줌(키보드 없음) → 잼 → 초점 뺌 → 잼: 둘이 같으면 초점이 배치를 바꾸지 않는다 = 앞 차이는 내용 탓(표에 적고 통과) · 다르면 걸림
        let recheck = '';
        if (dd.length) {
          await S.P.evaluate(FOCUS_JS);
          await sleep(500);
          const st2 = JSON.parse(await S.P.evaluate(STATE_JS));
          const cF2 = JSON.parse(await S.P.evaluate(COORD_JS));
          await S.P.evaluate('document.activeElement?.blur()');
          await sleep(500);
          const cB2 = JSON.parse(await S.P.evaluate(COORD_JS));
          const dd2 = diffCoords(cF2, cB2);
          recheck = dd2.length || st2.kb ? ` · 다시 잼(초점 ↔ 뺌) ✗ ${dd2.slice(0, 3).join(', ')}${st2.kb ? ' kb-open' : ''}` : ` · 내용 바뀜(${dd.slice(0, 2).join(', ')}) — 다시 잼(초점 ↔ 뺌) 같음`;
          if (!dd2.length && !st2.kb) dd = [];
        }
        const upOk = up.kb === true || f === null;
        const ok = upOk && !dn.kb && !bl.kb && dd.length === 0 && dn.page === 0 && dn.pageH === 0;
        if (!ok) fail += 1;
        rows.push(`| ${eng} | ${scn} | ${p.id} | ${f ?? '없음'} | ${up.ih} · ${up.vvh} · ${up.kb ? '○' : '×'}${upOk ? '' : ' ✗(열림 못 잡음)'} | ${dn.ih} · ${dn.vvh} · ${dn.kb ? '○ ✗ 남음' : '×'}${dn.focus ? '' : ' (초점 빠짐?)'} | ${bl.kb ? '○ ✗' : '×'} | ${dd.length ? '✗ ' + dd.slice(0, 4).join(', ') : '같음'}${recheck} | ${dn.page}/${dn.pageH}${dn.page || dn.pageH ? ` (처음 ${base0.page}/${base0.pageH} · 초점 뺀 뒤 ${bl.page}/${bl.pageH})` : ''} ${why ? ` · 넘친 것 ${why}` : ''} | ${ok ? '통과' : '✗'} |`);
      }
    } catch (e) {
      rows.push(`| ${eng} | ${scn} | — | 오류 ${String(e.message).slice(0, 90)} | | | | | | 미측정 |`);
      unm += 1;
    } finally {
      await S?.close().catch(() => {});
    }
  }
  const pl = patterns(H, bars, K).map((p) => `- ${p.id}: ${p.note}`);
  rows.unshift(`R156 A(${T}) — 창 360×${H}(찬종 사진) · 키보드 ${K} · 칸 ${n} · 걸림 ${fail} · 미측정 ${unm}`, '', ...pl, '');
  writeTable(tdir(ROOT), `${T}-a${SUF()}.md`, rows);
  console.log(`[r156 a] ${T} 칸 ${n} 걸림 ${fail} 미측정 ${unm}`);
  ctx.record?.(`R156 A ${T} — 키보드 내린 뒤 kb-open 남음 · 좌표 다름 0`, fail === 0 && unm === 0, `칸 ${n} 걸림 ${fail} 미측정 ${unm}`);
}

export async function r156Flow(ctx, part) {
  const parts = part.split(',');
  if (parts.includes('a')) await partA(ctx);
  if (parts.includes('b')) await (await import('./ui-check-r156b.mjs')).partB(ctx);
}
