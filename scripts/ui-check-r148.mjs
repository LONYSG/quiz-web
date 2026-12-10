// =============================================================================
// ★★★ R148 2부 — R147 1부가 남긴 화면 흠 다섯(① 은 `--r145=sweep` 캐치 장면으로 · 여기는 ② ~ ⑤)
//   `ui-check --r148=fade,tap,g,photo [--parallel]` · R148_TAG=before|after · R143_ENGINE=chromium|webkit|both · R148_ENVS=…
//   고치기 전 빌드 = CLIENT_DIST=tmp/r148/dist-before · 표 tmp/r148/<tag>-<part>.md · 사진 docs/design/r148/look/<tag>/…
//   fade  — ② 채팅 기록 칸 맨 위 "위로 더 있다" 가림: 칸 중간 = 가림 보임 · 맨 위 = 없음 · 가림이 칸 높이 · 줄 자리를 바꾸지 않음 · 칸 맨 위에 붙음
//            장면: 방 대기 · 퀴즈 판 · 라이어 · 캐치 맞히는 사람 · 혼자 하기 없음(채팅 없음) × 아이폰 SE · 360×640 · PC
//   tap   — ③ 캐치 그리는 사람 머리 줄 제시어(가장 긴 제시어): … 로 줄었으면 밑줄 점선(.tap-more) · 안 줄었으면 없음 × 크기 다섯
//   g     — ④ 혼자 하기 + 키보드: 입력칸 아래 빈 띠 = 옆 여백(±2) · 문제 길이 셋(짧음 · 보통 · 가장 긺 — 글 바꿔 넣기) × 360×640 · 아이폰 SE
//   photo — ⑤ 아이패드 미니 가로 + 키보드(보이는 430): 사진 맞히기 · 가격 · 어느 쪽 · 사진 몇 년도 판 — 판 칸 안 남는 높이를 그림이 쓰나
// =============================================================================
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { closeAll, kb, kbUp, openPage, shot, signUpApi, writeTable } from './ui-check-pw.mjs';
import { rig, goScene, engines } from './ui-check-r143.mjs';
import { longNick, toMinigame } from './ui-check-r145.mjs';
import { openScene } from './ui-check-r146.mjs';

export const TAG = () => process.env.R148_TAG ?? 'after';
const tdir = (ROOT) => path.join(ROOT, 'tmp', 'r148');
const sdir = (ROOT) => path.join(ROOT, 'docs', 'design', 'r148', 'look', TAG());
const stamp = () => Date.now().toString(36).slice(-4);
const envsOr = (def) => (process.env.R148_ENVS ? process.env.R148_ENVS.split(',') : def);

// ② 채팅 기록 칸 가림 — 칸을 중간 · 맨 위로 옮기며 잰다(가림 = ::before 의 visibility · 자리 · 칸 높이 · 첫 줄 자리)
const FADE_JS = (to) => `JSON.stringify((() => {
  const logs = [...document.querySelectorAll('.chat-log')].filter((e) => e.getClientRects().length && e.scrollHeight > e.clientHeight + 4);
  const l = logs[0]; if (!l) return { none: true, n: document.querySelectorAll('.chat-log').length };
  const before = { h: Math.round(l.getBoundingClientRect().height), sh: l.scrollHeight };
  l.scrollTop = ${to === 'top' ? 0 : to === 'bottom' ? 'l.scrollHeight' : 'Math.round((l.scrollHeight - l.clientHeight) / 2)'};
  // 사람이 올린 것으로(Lobby 는 휠 · 손가락으로 올렸을 때만 새 글이 와도 맨 아래로 끌어내리지 않는다) — 맨 아래로 갈 때는 휠 없이
  ${to === 'bottom' ? '' : "l.dispatchEvent(new WheelEvent('wheel', { deltaY: -120, bubbles: true }));"}
  return { ok: true, before };
})())`;
const FADE_READ_JS = `JSON.stringify((() => {
  const l = [...document.querySelectorAll('.chat-log')].filter((e) => e.getClientRects().length && e.scrollHeight > e.clientHeight + 4)[0];
  if (!l) return null;
  const ps = getComputedStyle(l, '::before'); const lr = l.getBoundingClientRect(); const cs = getComputedStyle(l);
  return { top: Math.round(l.scrollTop), attr: l.dataset.fadeTop ?? '', vis: ps.visibility, pos: ps.position, h: Number.isFinite(parseFloat(ps.height)) ? parseFloat(ps.height) : 0, bg: ps.backgroundImage.slice(0, 60), logH: Math.round(lr.height), sh: l.scrollHeight, bt: parseFloat(cs.borderTopWidth) };
})())`;

async function partFade(ctx) {
  const { ROOT, sleep } = ctx;
  const T = TAG();
  const rows = ['| 엔진 | 크기 | 장면 | 칸 중간: 가림 | 맨 위: 가림 | 맨 아래: 가림 | 칸 높이 · 내용 높이(가림 켬/끔) | 가림 높이 · 자리 | 판정 |', '|---|---|---|---|---|---|---|---|---|'];
  let n = 0, fail = 0;
  for (const eng of engines()) for (const en of envsOr(['m360s', 'm360', 'pc'])) for (const scn of ['lobby', 'quiz', 'liar', 'draw-guess']) {
    let r = null;
    try {
      const kind = scn.startsWith('draw') ? 'draw' : scn === 'liar' ? 'liar' : 'quiz';
      r = await rig(ctx, { kind, n: kind === 'liar' ? 4 : 3, engine: eng, env: en, tag: `f8${scn.slice(0, 2)}`, chat: 24, nicks: [longNick(), longNick(), longNick()], pNick: longNick() });
      if (scn === 'quiz') await goScene(ctx, r, 'quiz');
      else if (scn === 'liar') await goScene(ctx, r, 'liar-me');
      else if (scn === 'draw-guess') await goScene(ctx, r, 'guesser');
      await sleep(1200);
      // 캐치 맞히는 사람(휴대폰)은 기록이 아래 창(draw-chat-log) — 칸이 보이지 않으면 그 창을 연다
      let open = JSON.parse(await r.P.evaluate(FADE_JS('mid')));
      if (open.none && scn === 'draw-guess') {
        await r.P.evaluate("document.querySelector('#draw-chat-btn')?.click()");
        await sleep(600);
        open = JSON.parse(await r.P.evaluate(FADE_JS('mid')));
      }
      if (open.none) { rows.push(`| ${eng} | ${en} | ${scn} | 넘치는 기록 칸 없음(칸 ${open.n}) | | | | | 미측정 |`); continue; }
      await sleep(150); await r.P.evaluate(FADE_JS('mid'));
      await sleep(250);
      const mid = JSON.parse(await r.P.evaluate(FADE_READ_JS));
      await shot(r.P, sdir(ROOT), `fade-${eng}-${en}-${scn}-mid`);
      await r.P.evaluate(FADE_JS('top')); await sleep(150); await r.P.evaluate(FADE_JS('top')); await sleep(250);
      const top = JSON.parse(await r.P.evaluate(FADE_READ_JS));
      await shot(r.P, sdir(ROOT), `fade-${eng}-${en}-${scn}-top`);
      await r.P.evaluate(FADE_JS('bottom')); await sleep(250);
      const bot = JSON.parse(await r.P.evaluate(FADE_READ_JS));
      n += 1;
      const same = mid.logH === top.logH && mid.sh === top.sh;
      const ok = mid.vis === 'visible' && mid.attr === '1' && top.vis === 'hidden' && !top.attr && bot.vis === 'visible' && same && mid.pos === 'sticky';
      if (!ok) fail += 1;
      rows.push(`| ${eng} | ${en} | ${scn} | ${mid.vis}(${mid.top}) | ${top.vis}(${top.top}) | ${bot.vis} | ${mid.logH}·${mid.sh} / ${top.logH}·${top.sh}${same ? '' : ' ★ 다름'} | ${mid.h.toFixed(1)}px ${mid.pos} | ${ok ? '통과' : '✗'} |`);
    } catch (e) {
      n += 1; fail += 1;
      rows.push(`| ${eng} | ${en} | ${scn} | 오류 ${String(e.message).slice(0, 80)} | | | | | ✗ |`);
    } finally { await r?.close().catch(() => {}); }
  }
  rows.unshift(`R148 ② 채팅 기록 맨 위 가림(${T}) — 칸 ${n} · 걸림 ${fail} · 사진 ${path.relative(ROOT, sdir(ROOT))}/fade-*`, '');
  writeTable(tdir(ROOT), `${T}-fade${process.env.R148_SUFFIX ?? ''}.md`, rows);
  console.log(`[r148 fade] ${T} 칸 ${n} 걸림 ${fail}`);
}

// ③ 제시어 … ↔ 밑줄 점선
const TAP_JS = `JSON.stringify((() => {
  const k = document.querySelector('[data-draw-keyword]'); if (!k) return null;
  const cs = getComputedStyle(k);
  return { cut: k.scrollWidth > k.clientWidth + 1, mark: k.dataset.tapMore === '1', deco: cs.textDecorationLine + ' ' + cs.textDecorationStyle, w: Math.round(k.clientWidth), sw: k.scrollWidth, text: k.textContent.slice(0, 20) };
})())`;
async function partTap(ctx) {
  const { ROOT, sleep } = ctx;
  const T = TAG();
  const rows = ['| 엔진 | 크기 | 제시어 | 줄었나(…) | 표시(밑줄 점선) | 글 꾸밈 | 판정 |', '|---|---|---|---|---|---|---|'];
  let n = 0, fail = 0;
  for (const eng of engines()) for (const en of envsOr(['fold-c', 'm360s', 'm390', 'ipadmini-p', 'pc'])) {
    let r = null;
    try {
      r = await rig(ctx, { kind: 'draw', n: 3, engine: eng, env: en, tag: 'tp8', chat: 4, nicks: [longNick(), longNick()], pNick: longNick() });
      await goScene(ctx, r, 'drawer');
      await sleep(800);
      for (const long of [false, true]) {
        if (long) { r.M.emit('draw.testLongWord', {}); await sleep(900); }
        const m = JSON.parse(await r.P.evaluate(TAP_JS));
        if (!m) { rows.push(`| ${eng} | ${en} | ${long ? '가장 긴 것' : '처음 것'} | 제시어 없음 | | | 미측정 |`); continue; }
        n += 1;
        const ok = m.cut === m.mark && (!m.mark || /underline dotted/.test(m.deco)) && (m.mark || !/underline/.test(m.deco));
        if (!ok) fail += 1;
        rows.push(`| ${eng} | ${en} | ${long ? '가장 긴 것' : '처음 것'} "${m.text}" | ${m.cut ? `예(${m.sw} > ${m.w})` : '아니오'} | ${m.mark ? '있음' : '없음'} | ${m.deco} | ${ok ? '통과' : '✗'} |`);
        if (long) await shot(r.P, sdir(ROOT), `tap-${eng}-${en}-long`);
      }
    } catch (e) {
      n += 1; fail += 1;
      rows.push(`| ${eng} | ${en} | 오류 ${String(e.message).slice(0, 80)} | | | | ✗ |`);
    } finally { await r?.close().catch(() => {}); }
  }
  rows.unshift(`R148 ③ 캐치 제시어 "누르면 전체" 표시(${T}) — 칸 ${n} · 걸림 ${fail}`, '');
  writeTable(tdir(ROOT), `${T}-tap${process.env.R148_SUFFIX ?? ''}.md`, rows);
  console.log(`[r148 tap] ${T} 칸 ${n} 걸림 ${fail}`);
}

// ④ 혼자 하기 + 키보드 — 입력칸 아래 빈 띠(보이는 영역 바닥 − 입력 줄 바닥) ↔ 옆 여백 · 문제 길이 셋
const G_JS = `JSON.stringify((() => { const vv = visualViewport; const i = document.querySelector('[data-solo-input]').closest('.solo-input') || document.querySelector('[data-solo-input]'); const r = i.getBoundingClientRect(); const play = document.querySelector('.solo-play'); const c = document.querySelector('[data-solo-q]'); const cr = c.getBoundingClientRect(); const q = c.querySelector('.q-text'); return { below: Math.round(vv.offsetTop + vv.height - r.bottom), left: Math.round(r.left), right: Math.round(innerWidth - r.right), cardH: Math.round(cr.height), cardGap: Math.round(r.top - cr.bottom), qCut: q ? q.scrollHeight - q.clientHeight : null, page: Math.max(0, document.scrollingElement.scrollHeight - innerHeight), fit: play.className.includes('solo-fit') }; })())`;
const Q_LEN = {
  short: '태양계에서 가장 큰 행성은?',
  long: '1443년에 세종대왕이 만들고 1446년에 반포한 우리 고유의 글자로, 처음 이름은 "백성을 가르치는 바른 소리"라는 뜻이었으며 오늘날에는 과학적인 짜임새로 세계 여러 언어학자에게서 높은 평가를 받고, 해마다 10월 9일을 이 글자를 기리는 날로 정해 기념하는 이 글자의 이름은 무엇일까요? 가장 긴 문제 글을 흉내 내려고 덧붙인 문장이 이어집니다 — 끝까지 보이거나 칸 안에서 올려 볼 수 있어야 합니다.',
};
async function partG(ctx) {
  const { ROOT, sleep } = ctx;
  const T = TAG();
  const rows = ['| 엔진 | 기기 | 문제 길이 | 입력칸 아래 빈 띠 | 왼쪽 · 오른쪽 여백 | 문제 카드 높이 · 카드와 입력칸 사이 | 문제 글 칸 안 넘침 | 화면 스크롤 | 판정(빈 띠 = 옆 여백 ±2) |', '|---|---|---|---|---|---|---|---|---|'];
  let n = 0, fail = 0;
  for (const eng of engines()) for (const en of envsOr(['m360', 'm360s'])) {
    let S = null;
    try {
      S = await openScene(ctx, eng, en, 'solo');
      await kbUp(S.P, '[data-solo-input]');
      await sleep(800);
      const orig = await S.P.evaluate("document.querySelector('[data-solo-q] .q-text')?.textContent ?? ''");
      for (const [lab, text] of [['짧음', Q_LEN.short], ['보통(그 문제)', null], ['가장 긺', Q_LEN.long]]) {
        await S.P.evaluate(`(() => { const q = document.querySelector('[data-solo-q] .q-text'); if (q) q.textContent = ${JSON.stringify(text ?? orig)}; })()`);
        await sleep(450);
        const g = JSON.parse(await S.P.evaluate(G_JS));
        n += 1;
        const ok = Math.abs(g.below - g.left) <= 2 && g.page === 0;
        if (!ok) fail += 1;
        rows.push(`| ${eng} | ${en} | ${lab} | ${g.below} | ${g.left} · ${g.right} | ${g.cardH} · ${g.cardGap} | ${g.qCut ?? '-'} | ${g.page} | ${ok ? '통과' : '✗'} |`);
        await shot(S.P, sdir(ROOT), `g-${eng}-${en}-${lab.split('(')[0]}`);
      }
    } catch (e) {
      n += 1; fail += 1;
      rows.push(`| ${eng} | ${en} | 오류 ${String(e.message).slice(0, 80)} | | | | | | ✗ |`);
    } finally { await S?.close().catch(() => {}); }
  }
  rows.unshift(`R148 ④ 혼자 하기 + 키보드 입력칸 아래 빈 띠(${T}) — 칸 ${n} · 걸림 ${fail}`, '');
  writeTable(tdir(ROOT), `${T}-g${process.env.R148_SUFFIX ?? ''}.md`, rows);
  console.log(`[r148 g] ${T} 칸 ${n} 걸림 ${fail}`);
}

// ⑤ 아이패드 미니 가로 + 키보드(보이는 430) — 미니게임 판의 그림이 판 칸 안 남는 높이를 쓰나
//   판 칸(.mg-card) 안: 그림 상자 높이 · 그림 아닌 자식 높이 합 · 남는 빈 높이(카드 안쪽 바닥 − 마지막 자식 바닥) — 빈 높이가 크면 그림이 덜 큰 것
const PHOTO_JS = `JSON.stringify((() => {
  const c = document.querySelector('.mg-card'); if (!c) return null;
  const vv = visualViewport; const cr = c.getBoundingClientRect(); const cs = getComputedStyle(c);
  const wraps = [...c.querySelectorAll('.img-wrap')].filter((e) => e.getClientRects().length).map((e) => ({ e, r: e.getBoundingClientRect() })).sort((a, b) => b.r.width * b.r.height - a.r.width * a.r.height);
  // 사진 판은 4:3 사진 칸(.photo-frame)이 그림 상자다(안의 확대 층은 transform 으로 커 보인다)
  const fr = c.querySelector('.photo-frame');
  const w0 = fr && fr.getClientRects().length ? { e: fr, r: fr.getBoundingClientRect() } : wraps[0]; if (!w0) return { noimg: true, cardH: Math.round(cr.height) };
  const kids = [...c.children].filter((k) => k.getClientRects().length && getComputedStyle(k).position !== 'absolute');
  const innerTop = cr.top + parseFloat(cs.paddingTop) + parseFloat(cs.borderTopWidth), innerBot = cr.bottom - parseFloat(cs.paddingBottom) - parseFloat(cs.borderBottomWidth);
  const innerW = cr.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const holder = kids.find((k) => k.contains(w0.e));
  const hr = holder.getBoundingClientRect();
  // 그림을 든 덩어리 안에서 그림 아닌 높이(이름 · 초성 줄 등) = 덩어리 높이 − 그림 높이
  const holderOther = Math.max(0, hr.height - w0.r.height);
  const others = kids.filter((k) => k !== holder).reduce((s, k) => s + k.getBoundingClientRect().height, 0);
  const gaps = kids.length - 1;
  const avail = innerBot - innerTop - others - holderOther - gaps * 8;
  const iw = w0.e.querySelector('img'); const ar = iw && iw.naturalWidth ? iw.naturalWidth / iw.naturalHeight : null;
  // 그림 상자의 칸 폭(그리드 칸 · 부모) = 상자를 잠깐 width:100% 로 두고 잰 폭 — 이 폭에 닿았으면 높이를 더 쓸 수 없다(옆 글 칸이 있는 판)
  const sw0 = w0.e.style.width; const smw = w0.e.style.maxWidth; w0.e.style.width = '100%'; w0.e.style.maxWidth = 'none'; const pw = w0.e.getBoundingClientRect().width; w0.e.style.width = sw0; w0.e.style.maxWidth = smw;
  const widthCap = w0.r.width >= Math.min(innerW, hr.width, pw) - 4;
  const ws = getComputedStyle(w0.e); const vars = ['--img-maxh', '--fit-cut', '--arn', '--mg-fit'].map((v) => v.slice(2) + '=' + ws.getPropertyValue(v).trim()).join(' ');
  return { cardH: Math.round(cr.height), cardW: Math.round(cr.width), imgW: Math.round(w0.r.width), imgH: Math.round(w0.r.height), nat: iw ? iw.naturalWidth + '×' + iw.naturalHeight : '', avail: Math.round(avail), lost: Math.round(avail - w0.r.height), widthCap, vars, kids: kids.map((k) => String(k.className).split(' ')[0] + ':' + Math.round(k.getBoundingClientRect().height)).join(' '), visH: Math.round(vv.height), page: Math.max(0, document.scrollingElement.scrollHeight - innerHeight) };
})())`;
async function partPhoto(ctx) {
  const { ROOT, sleep } = ctx;
  const T = TAG();
  const rows = ['| 엔진 | 판 | 판 칸 폭×높이 | 그림 상자 폭×높이(원본) | 그림이 쓸 수 있는 높이(덩어리 사이 8 빼고) | 덜 쓴 높이 | 폭에 막힘 | 판 칸 덩어리 | 화면 스크롤 | 판정(덜 쓴 높이 ≤ 8 또는 폭에 막힘) |', '|---|---|---|---|---|---|---|---|---|---|'];
  let n = 0, fail = 0;
  for (const eng of engines()) for (const key of (process.env.R148_MG ?? 'photo,price,which,photoyear').split(',')) {
    let r = null;
    try {
      const en = 'ipadmini-l';
      r = await rig(ctx, { kind: 'quiz', n: 3, engine: eng, env: en, tag: `ph${key.slice(0, 2)}`, chat: 6, nicks: [longNick(), longNick()], pNick: longNick() });
      const ok0 = await toMinigame(ctx, r, key, 'play');
      if (!ok0) { rows.push(`| ${eng} | ${key} | 판에 못 감 | | | | | 미측정 |`); continue; }
      await kbUp(r.P, '[data-chat-input]', 614 - 430);
      await sleep(1200);
      const m = JSON.parse(await r.P.evaluate(PHOTO_JS));
      n += 1;
      const ok = m && !m.noimg && (m.lost <= 8 || m.widthCap) && m.page === 0;
      if (!ok) fail += 1;
      rows.push(`| ${eng} | ${key} | ${m?.cardW}×${m?.cardH} | ${m?.noimg ? '그림 없음' : `${m.imgW}×${m.imgH}(${m.nat})`} | ${m?.avail} | ${m?.lost} | ${m?.widthCap ? '예' : '아니오'} | ${m?.kids} · ${m?.vars} | ${m?.page} | ${ok ? '통과' : '✗'} |`);
      await shot(r.P, sdir(ROOT), `photo-${eng}-${key}`);
      await kb(r.P, 0, 0).catch(() => {});
    } catch (e) {
      n += 1; fail += 1;
      rows.push(`| ${eng} | ${key} | 오류 ${String(e.message).slice(0, 80)} | | | | | ✗ |`);
    } finally { await r?.close().catch(() => {}); }
  }
  rows.unshift(`R148 ⑤ 아이패드 미니 가로 + 키보드(보이는 430) 미니게임 판 그림(${T}) — 칸 ${n} · 걸림 ${fail} · 덜 쓴 높이 = 판 칸 안쪽 높이 − 다른 덩어리 − 그림 덩어리의 그림 아닌 높이 − 덩어리 사이 8px × 수 − 그림 높이`, '');
  writeTable(tdir(ROOT), `${T}-photo${process.env.R148_SUFFIX ?? ''}.md`, rows);
  console.log(`[r148 photo] ${T} 칸 ${n} 걸림 ${fail}`);
}

// 진단 — 캐치 휴대폰 채팅 창(#draw-chat-btn)의 기록 칸 높이 · 조상 꼴
async function partDiagDrawChat(ctx) {
  const { ROOT, sleep } = ctx;
  const out = [];
  for (const eng of engines()) for (const en of envsOr(['m360'])) {
    let r = null;
    try {
      r = await rig(ctx, { kind: 'draw', n: 3, engine: eng, env: en, tag: 'dc8', chat: 24, nicks: [longNick(), longNick()], pNick: longNick() });
      await goScene(ctx, r, 'guesser');
      await sleep(800);
      await r.P.evaluate("document.querySelector('#draw-chat-btn')?.click()");
      await sleep(1800);
      const d = await r.P.evaluate(`JSON.stringify((() => { const l = document.querySelector('.draw-chat-log'); if (!l) return null; const chain = []; for (let e = l; e && e !== document.body; e = e.parentElement) { const cs = getComputedStyle(e); const rr = e.getBoundingClientRect(); chain.push([String(e.className).split(' ').slice(0, 3).join('.') || e.tagName, Math.round(rr.height), cs.display, cs.flex, cs.height, cs.maxHeight, cs.minHeight, cs.overflowY].join(' | ')); if (String(e.className).includes('modal')) break; } return { sh: l.scrollHeight, ch: l.clientHeight, chain }; })())`);
      out.push(`## ${eng} ${en}`, '```', JSON.stringify(JSON.parse(d), null, 1), '```');
      await shot(r.P, sdir(ROOT), `diag-drawchat-${eng}-${en}`);
    } catch (e) { out.push(`${eng} ${en} 오류 ${e.message}`); }
    finally { await r?.close().catch(() => {}); }
  }
  writeTable(tdir(ROOT), `${TAG()}-diag-drawchat.md`, out);
  console.log('[r148 diag-drawchat]');
}

export async function r148Flow(ctx, partArg) {
  const parts = partArg.split(',');
  mkdirSync(tdir(ctx.ROOT), { recursive: true });
  try {
    if (parts.includes('fade')) await partFade(ctx);
    if (parts.includes('tap')) await partTap(ctx);
    if (parts.includes('g')) await partG(ctx);
    if (parts.includes('photo')) await partPhoto(ctx);
    if (parts.includes('diag-drawchat')) await partDiagDrawChat(ctx);
  } finally {
    await closeAll();
  }
}
void openPage; void signUpApi; void stamp;
