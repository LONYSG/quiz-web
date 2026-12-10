// =============================================================================
// ★★★ R149 — V132 0부가 찾은 것 · 혼자 하기 긴 문제 · 노래 스크롤 원인
//   `ui-check --r149=fade[,…]` · R149_TAG=before|after · R143_ENGINE=chromium|webkit|both · R149_ENVS=…
//   고치기 전 빌드 = CLIENT_DIST=tmp/r149/dist-before · 표 tmp/r149/<tag>-<part>.md · 사진 docs/design/r149/look/<tag>/…
//   fade — E-1 채팅 기록 맨 위 흐림 × 세 테마(파스텔 · 밤 · 사무실) × 장면(방 대기 · 퀴즈 · 라이어 · 캐치 [채팅] 창 · 노래 · 미니게임)
//          칸 중간: 흐림 보임 + 흐림 그라데이션이 실제로 그려짐(background-image ≠ none) + 시작색 = 칸 바탕색(계산된 값) · 맨 위: 숨김
//          + 사무실 테마의 다른 ::before/::after 장식이 되살아나지 않았나(그림 · 둥글기 · 그림자 — 미니게임 판 밖 · 흐림 하나만 예외)
// =============================================================================
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { closeAll, kbUp, shot, writeTable } from './ui-check-pw.mjs';
import { openScene } from './ui-check-r146.mjs';
import { rig, goScene, engines } from './ui-check-r143.mjs';
import { longNick, toMinigame } from './ui-check-r145.mjs';

export const TAG = () => process.env.R149_TAG ?? 'after';
const tdir = (ROOT) => path.join(ROOT, 'tmp', 'r149');
const sdir = (ROOT) => path.join(ROOT, 'docs', 'design', 'r149', 'look', TAG());
const envsOr = (def) => (process.env.R149_ENVS ? process.env.R149_ENVS.split(',') : def);
const listOr = (k, def) => (process.env[k] ? process.env[k].split(',') : def);

// 테마는 앱과 같은 길(theme.ts setTheme — localStorage + html data-theme + qw:theme 알림)
const THEME_JS = (th) => `(() => { try { localStorage.setItem('qw.theme.v1', '${th}'); } catch {} document.documentElement.dataset.theme = '${th}'; window.dispatchEvent(new CustomEvent('qw:theme', { detail: '${th}' })); return document.documentElement.dataset.theme; })()`;
const LOG = "[...document.querySelectorAll('.chat-log')].filter((e) => e.getClientRects().length && e.scrollHeight > e.clientHeight + 4)[0]";
const MOVE_JS = (to) => `(() => { const l = ${LOG}; if (!l) return false;
  l.scrollTop = ${to === 'top' ? 0 : 'Math.round((l.scrollHeight - l.clientHeight) / 2)'};
  l.dispatchEvent(new WheelEvent('wheel', { deltaY: -120, bubbles: true })); return true; })()`;
const READ_JS = `JSON.stringify((() => { const l = ${LOG}; if (!l) return null;
  const ps = getComputedStyle(l, '::before'); const cs = getComputedStyle(l);
  const m = /rgba?\\([^)]*\\)/.exec(ps.backgroundImage);
  return { top: Math.round(l.scrollTop), attr: l.dataset.fadeTop ?? '', vis: ps.visibility, img: ps.backgroundImage.slice(0, 70),
    from: m ? m[0].replace(/\\s/g, '') : '', bg: cs.backgroundColor.replace(/\\s/g, ''), h: parseFloat(ps.height) || 0, theme: document.documentElement.dataset.theme }; })())`;
// 사무실 장식 0 — ::before/::after 에 그림 · 둥글기 · 그림자가 있는 요소(미니게임 판 · 채팅 흐림 빼고)
const DECO_JS = `JSON.stringify((() => { const out = []; let n = 0;
  for (const e of document.querySelectorAll('body *')) { if (e.closest('.mg-card')) continue;
    for (const p of ['::before', '::after']) { const s = getComputedStyle(e, p); if (s.content === 'none' || s.content === 'normal') continue; n += 1;
      const bad = [s.backgroundImage !== 'none' && 'img', parseFloat(s.borderTopLeftRadius) > 0 && 'radius', s.boxShadow !== 'none' && 'shadow'].filter(Boolean);
      if (!bad.length) continue;
      const ok = p === '::before' && e.classList.contains('chat-log') && bad.length === 1 && bad[0] === 'img';
      out.push({ el: (e.className && String(e.className).split(' ').slice(0, 2).join('.')) || e.tagName, p, bad: bad.join('+'), ok }); } }
  return { n, hits: out }; })())`;

async function toScene(ctx, r, scn) {
  const { sleep } = ctx;
  if (scn === 'quiz') await goScene(ctx, r, 'quiz');
  else if (scn === 'liar') await goScene(ctx, r, 'liar-me');
  else if (scn === 'draw-chat') {
    await goScene(ctx, r, 'guesser');
    await sleep(800);
    // 휴대폰 = 아래 [채팅] 창 · PC = 옆 칸(창 단추 없음)
    await r.P.evaluate("document.querySelector('#draw-chat-btn')?.click()");
  } else if (scn === 'song') {
    r.M.emit('lobby.updateSettings', { mode: 'song', questionCount: 5 });
    await sleep(500);
    r.M.emit('game.start', {});
    await r.P.waitFor("document.querySelector('.question-card') !== null", 25000);
  } else if (scn === 'mg-ox') await toMinigame(ctx, r, 'ox', 'play');
  await sleep(1300);
}

async function partFade(ctx) {
  const { ROOT, sleep } = ctx;
  const T = TAG();
  const rows = ['| 엔진 | 크기 | 장면 | 테마 | 중간: 보임 · 그림 | 흐림 시작색 / 칸 바탕 | 맨 위 | 판정 |', '|---|---|---|---|---|---|---|---|'];
  const deco = ['| 엔진 | 크기 | 장면 | 가상 요소 수 | 장식 있음(흐림 예외 빼고) | 판정 |', '|---|---|---|---|---|---|'];
  let n = 0, fail = 0, dn = 0, dfail = 0;
  const themes = listOr('R149_THEMES', ['pastel', 'night', 'office']);
  for (const eng of engines()) for (const en of envsOr(['m360s', 'pc'])) for (const scn of listOr('R149_SCENES', ['lobby', 'quiz', 'liar', 'draw-chat', 'song', 'mg-ox'])) {
    let r = null;
    try {
      const kind = scn.startsWith('draw') ? 'draw' : scn === 'liar' ? 'liar' : 'quiz';
      r = await rig(ctx, { kind, n: kind === 'liar' ? 4 : 3, engine: eng, env: en, tag: `e1${scn.slice(0, 2)}`, chat: 30, nicks: [longNick(), longNick(), longNick()], pNick: longNick() });
      await toScene(ctx, r, scn);
      if (!(await r.P.evaluate(MOVE_JS('mid')))) {
        for (const th of themes) { n += 1; fail += 1; rows.push(`| ${eng} | ${en} | ${scn} | ${th} | 넘치는 기록 칸 없음 | | | 미측정 |`); }
        continue;
      }
      for (const th of themes) {
        await r.P.evaluate(THEME_JS(th));
        await sleep(200);
        await r.P.evaluate(MOVE_JS('mid')); await sleep(150); await r.P.evaluate(MOVE_JS('mid')); await sleep(300);
        const mid = JSON.parse(await r.P.evaluate(READ_JS));
        if (th === 'office' || en === 'm360s') await shot(r.P, sdir(ROOT), `fade-${th}-${eng}-${en}-${scn}`);
        await r.P.evaluate(MOVE_JS('top')); await sleep(150); await r.P.evaluate(MOVE_JS('top')); await sleep(300);
        const top = JSON.parse(await r.P.evaluate(READ_JS));
        n += 1;
        const drawn = mid.img.startsWith('linear-gradient');
        const same = mid.from === mid.bg;
        const ok = mid.theme === th && mid.vis === 'visible' && mid.attr === '1' && drawn && same && mid.h > 0 && top.vis === 'hidden';
        if (!ok) fail += 1;
        rows.push(`| ${eng} | ${en} | ${scn} | ${th} | ${mid.vis} · ${drawn ? '그라데이션' : mid.img || '없음'} | ${mid.from || '—'} / ${mid.bg}${same ? '' : ' ★ 다름'} | ${top.vis} | ${ok ? '통과' : '✗'} |`);
        if (th === 'office') {
          await r.P.evaluate(MOVE_JS('mid')); await sleep(250);
          const d = JSON.parse(await r.P.evaluate(DECO_JS));
          const bad = d.hits.filter((h) => !h.ok);
          dn += 1; if (bad.length) dfail += 1;
          deco.push(`| ${eng} | ${en} | ${scn} | ${d.n} | ${bad.length ? bad.map((h) => `${h.el}${h.p} ${h.bad}`).join(' · ') : '0'}${d.hits.some((h) => h.ok) ? ' (흐림 1 = 예외)' : ''} | ${bad.length ? '✗' : '통과'} |`);
        }
      }
    } catch (e) {
      n += 1; fail += 1;
      rows.push(`| ${eng} | ${en} | ${scn} | — | 오류 ${String(e.message).split('\n')[0].slice(0, 90)} | | | ✗ |`);
    } finally { await r?.close().catch(() => {}); }
  }
  rows.unshift(`R149 E-1 채팅 흐림 × 세 테마(${T}) — 칸 ${n} · 걸림 ${fail} · 사진 ${path.relative(ROOT, sdir(ROOT))}/fade-*`, '');
  deco.unshift('', `사무실 테마 장식 0(R099) — 칸 ${dn} · 걸림 ${dfail}`, '');
  writeTable(tdir(ROOT), `${T}-fade${process.env.R149_SUFFIX ?? ''}.md`, [...rows, ...deco]);
  console.log(`[r149 fade] ${T} 칸 ${n} 걸림 ${fail} · 장식 ${dn} 걸림 ${dfail}`);
}


// E-4 — 결과 화면 "이번 판 문제" 줄(.tap-more · QuestionFeedback): 줄었을 때만 밑줄 점선 · 누르면 전체(표시 없어짐) · 다시 누르면 접힘 · 캐치 제시어와 같은 꼴
const FB_JS = `JSON.stringify([...document.querySelectorAll('.fb-result .fb-row')].map((li) => { const t = li.querySelector('.fb-text'); const cs = getComputedStyle(t);
  return { id: li.dataset.fbQuestion, txt: t.textContent, ell: /…$/.test(t.textContent.trim()), tap: t.dataset.tapMore ?? '', cls: t.classList.contains('tap-more'), open: li.classList.contains('open'),
    deco: [cs.textDecorationLine, cs.textDecorationStyle, cs.textDecorationThickness, cs.textUnderlineOffset, cs.cursor].join(' ') }; }))`;
async function partTapQ(ctx) {
  const { ROOT, sleep } = ctx;
  const T = TAG();
  const rows = ['| 엔진 | 크기 | 줄 수 | 줄인 줄 → 표시 | 안 줄인 줄 → 표시 없음 | 누름 → 전체 · 표시 없음 | 다시 누름 → 접힘 · 표시 | 꼴(밑줄 · 점선 · 굵기 · 띄움 · 손가락) | 판정 |', '|---|---|---|---|---|---|---|---|---|'];
  let n = 0, fail = 0;
  for (const eng of engines()) for (const en of envsOr(['m360s', 'pc'])) {
    let r = null;
    try {
      r = await rig(ctx, { kind: 'quiz', n: 3, engine: eng, env: en, tag: 'e4', chat: 0 });
      await goScene(ctx, r, 'quiz');
      await sleep(2500);
      r.M.emit('host.forceEnd', {});
      if (!(await r.P.waitFor("document.querySelector('.result-card') !== null", 12000))) throw new Error('결과 화면 안 뜸');
      await sleep(900);
      await r.P.evaluate("document.querySelectorAll('.toast-layer .ghost').forEach((b) => b.textContent.trim() === '닫기' && b.click())");
      if (!(await r.P.evaluate("document.querySelector('.fb-result')?.classList.contains('open')"))) await r.P.evaluate("document.querySelector('.fb-result-head')?.click()");
      await r.P.waitFor("document.querySelectorAll('.fb-result .fb-row').length > 0", 8000);
      await sleep(500);
      const a = JSON.parse(await r.P.evaluate(FB_JS));
      await shot(r.P, sdir(ROOT), `tapq-${eng}-${en}-closed`);
      const cut = a.filter((x) => x.ell);
      const uncut = a.filter((x) => !x.ell);
      const badCut = cut.filter((x) => !(x.tap === '1' && x.cls && /underline dotted/.test(x.deco)));
      const badUncut = uncut.filter((x) => x.tap || x.cls || /underline/.test(x.deco));
      let openOk = '줄인 줄 없음', closeOk = '—';
      if (cut.length) {
        const id = cut[0].id;
        await r.P.evaluate(`document.querySelector('.fb-row[data-fb-question="${id}"] .fb-q').click()`); await sleep(400);
        const b = JSON.parse(await r.P.evaluate(FB_JS)).find((x) => x.id === id);
        openOk = b.open && !b.ell && !b.tap && !b.cls && !/underline/.test(b.deco) ? '통과' : `✗ ${JSON.stringify(b).slice(0, 90)}`;
        await shot(r.P, sdir(ROOT), `tapq-${eng}-${en}-open`);
        await r.P.evaluate(`document.querySelector('.fb-row[data-fb-question="${id}"] .fb-q').click()`); await sleep(400);
        const c = JSON.parse(await r.P.evaluate(FB_JS)).find((x) => x.id === id);
        closeOk = !c.open && c.ell && c.tap === '1' ? '통과' : `✗ ${JSON.stringify(c).slice(0, 90)}`;
      }
      const pv = JSON.parse(await r.P.evaluate('JSON.stringify([document.documentElement.scrollHeight - innerHeight, document.documentElement.scrollWidth - innerWidth])'));
      n += 1;
      const ok = a.length > 0 && !badCut.length && !badUncut.length && (!cut.length || (openOk === '통과' && closeOk === '통과')) && pv[0] <= 0 && pv[1] <= 0;
      if (!ok) fail += 1;
      rows.push(`| ${eng} | ${en} | ${a.length} | ${cut.length}줄 · 걸림 ${badCut.length} | ${uncut.length}줄 · 걸림 ${badUncut.length} | ${openOk} | ${closeOk} | ${(cut[0] ?? a[0])?.deco ?? ''} | ${ok ? '통과' : '✗'}${pv[0] > 0 || pv[1] > 0 ? ` 화면 스크롤 ${pv}` : ''} |`);
    } catch (e) {
      n += 1; fail += 1;
      rows.push(`| ${eng} | ${en} | 오류 ${String(e.message).split('\n')[0].slice(0, 90)} | | | | | | ✗ |`);
    } finally { await r?.close().catch(() => {}); }
  }
  rows.unshift(`R149 E-4 결과 화면 "이번 판 문제" 줄임 표시(${T}) — 칸 ${n} · 걸림 ${fail} · 캐치 제시어 꼴 = .tap-more 한 규칙(styles.css) · 사진 ${path.relative(ROOT, sdir(ROOT))}/tapq-*`, '');
  writeTable(tdir(ROOT), `${T}-tapq.md`, rows);
  console.log(`[r149 tapq] ${T} 칸 ${n} 걸림 ${fail}`);
}


// E-7 진단 — ① 노래 · 퀴즈 · 미니게임 × 휴대폰 크기: 채팅 기록 칸 높이 · 줄 높이 · 온 줄 수 · 맞춤 꼴(kb-fit · vh-low) · 조상 높이 사슬
//            ② 아이패드 미니 가로: 미니게임 · 퀴즈 · 캐치의 오른쪽 채팅 마지막 줄 ↔ 입력칸 사이(같은 꼴이어야 한다)
const CHAT_JS = `JSON.stringify((() => {
  const vis = (e) => e && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden';
  const l = [...document.querySelectorAll('.chat-log')].find(vis); const room = document.querySelector('.room'); const html = document.documentElement;
  if (!l) return { none: true, cls: html.className, roomCls: room?.className };
  const lr = l.getBoundingClientRect(); const cs = getComputedStyle(l);
  const lines = [...l.children].filter((c) => c.getClientRects().length);
  const lh = lines.length ? Math.round(lines.at(-1).getBoundingClientRect().height) : null;
  const full = lines.filter((c) => { const b = c.getBoundingClientRect(); return b.top >= lr.top - 0.5 && b.bottom <= lr.bottom + 0.5; }).length;
  const part = lines.filter((c) => { const b = c.getBoundingClientRect(); return b.bottom > lr.top + 0.5 && b.top < lr.bottom - 0.5 && !(b.top >= lr.top - 0.5 && b.bottom <= lr.bottom + 0.5); }).length;
  const inp = [...document.querySelectorAll('.chat-input-row, .chat-form, form.chat-input, .answer-row')].find(vis);
  const ir = inp?.getBoundingClientRect();
  const last = lines.at(-1)?.getBoundingClientRect();
  const chain = []; for (let e = l; e && e !== document.body && chain.length < 7; e = e.parentElement) { const c = getComputedStyle(e); chain.push([String(e.className).split(' ').slice(0, 2).join('.') || e.tagName, Math.round(e.getBoundingClientRect().height), c.flex, c.height, c.minHeight].join(' | ')); }
  return { h: Math.round(lr.height), clientH: l.clientHeight, padT: cs.paddingTop, padB: cs.paddingBottom, lh, full, part, gapLastToInput: ir && last ? Math.round(ir.top - Math.min(last.bottom, lr.bottom)) : null, gapLogToInput: ir ? Math.round(ir.top - lr.bottom) : null,
    padBottomInside: last ? Math.round(lr.bottom - last.bottom) : null, inputTop: ir ? Math.round(ir.top) : null, vh: innerHeight, docV: html.scrollHeight - innerHeight, html: html.className, room: room?.className, state: room?.dataset.state, chain };
})())`;
async function partDiag7(ctx) {
  const { ROOT, sleep } = ctx;
  const out = [`R149 E-7 진단(${TAG()})`, ''];
  const cases = (process.env.R149_D7 ?? 'song@m360s,quiz@m360s,mg-ox@m360s,song@m360,song@m390,mg-ox@ipadmini-l,quiz@ipadmini-l,draw-chat@ipadmini-l,song@ipadmini-l').split(',');
  for (const eng of engines()) for (const c of cases) {
    const [scn, en] = c.split('@');
    let r = null;
    try {
      const kind = scn.startsWith('draw') ? 'draw' : 'quiz';
      r = await rig(ctx, { kind, n: 3, engine: eng, env: en, tag: `d7${scn.slice(0, 2)}`, chat: 30 });
      await toScene(ctx, r, scn === 'draw-chat' ? 'draw-guess-only' : scn);
      if (scn === 'draw-chat') { await goScene(ctx, r, 'guesser'); await sleep(1200); }
      const d = JSON.parse(await r.P.evaluate(CHAT_JS));
      out.push(`## ${eng} ${en} ${scn}`, '```', JSON.stringify(d, null, 1), '```');
      await shot(r.P, sdir(ROOT), `diag7-${eng}-${en}-${scn}`);
    } catch (e) { out.push(`${eng} ${en} ${scn} 오류 ${String(e.message).split('\n')[0]}`); }
    finally { await r?.close().catch(() => {}); }
  }
  writeTable(tdir(ROOT), `${TAG()}-diag7.md`, out);
  console.log('[r149 diag7]');
}


// C — 혼자 하기 · 같이 하기 퀴즈 + 키보드: 문제 글 칸의 마지막 보이는 줄이 온 줄인가 · 넘치면 "더 있다" 표시가 있나 · 문제 · 힌트 · 입력칸이 보이나
//   가장 긴 문제 = 실 DB 에서 가장 긴 문항(200자 · 2026-12-11 quizweb_dev 읽기만) · 보통 = 99백분위(167자) 근처 · 짧음
const QC_LEN = {
  짧음: '태양계에서 가장 큰 행성은 무엇일까요?',
  보통: '1942년 군용 총의 조준기용 투명 플라스틱 재료를 찾다가 어떤 물질이 발견되었는데, 너무 끈적여 쓰지 못했습니다. 1951년 코닥의 해리 쿠버 팀이 다시 시험했지만 쓰지 못했습니다. 이것은 무엇일까요?',
  가장긺: "영어로 같은 이름인 두 가지 그림이 있습니다. 하나는 라파엘로가 1516년 무렵 태피스트리(천에 짜 넣는 그림)를 만들려고 그린 실물 크기 밑그림들입니다. 다른 하나는 1843년 영국 잡지 '펀치'가 'No. 1'이라는 번호를 붙여 실은 존 리치의 그림 '실체와 그림자'로, 새 웨스트민스터 궁전 역사 벽화의 밑그림들을 비꼰 것입니다. 이 이름은 무엇일까요?",
};
const QCUT_JS = (card) => `JSON.stringify((() => {
  const vv = visualViewport; const vt = vv.offsetTop, vb = vv.offsetTop + vv.height;
  const c = document.querySelector(${JSON.stringify(card)}); if (!c) return null;
  const q = c.querySelector('.q-text'); const qr = q.getBoundingClientRect(); const cs = getComputedStyle(q);
  const top = qr.top + q.clientTop, bot = qr.top + q.clientTop + q.clientHeight;
  const rg = document.createRange(); rg.selectNodeContents(q);
  const ls = []; for (const r of rg.getClientRects()) { if (r.width < 1 || r.height < 1) continue; const l = ls.find((x) => Math.abs(x.t - r.top) < 3); if (l) { l.b = Math.max(l.b, r.bottom); } else ls.push({ t: r.top, b: r.bottom }); }
  ls.sort((a, b) => a.t - b.t);
  const full = ls.filter((l) => l.t >= top - 0.5 && l.b <= bot + 0.5).length;
  const cutBot = ls.filter((l) => l.t < bot - 0.5 && l.b > bot + 0.5).map((l) => Math.round(bot - l.t));
  const cutTop = ls.filter((l) => l.t < top - 0.5 && l.b > top + 0.5).map((l) => Math.round(l.b - top));
  const over = q.scrollHeight - q.clientHeight;
  const ps = getComputedStyle(q, '::after'), pb = getComputedStyle(q, '::before');
  const mark = { attr: q.dataset.fadeBottom ?? q.dataset.more ?? '', after: ps.content !== 'none' && ps.visibility !== 'hidden' ? ps.backgroundImage.slice(0, 40) : '', before: pb.content !== 'none' && pb.visibility !== 'hidden' ? pb.backgroundImage.slice(0, 40) : '' };
  const inVis = (e) => { if (!e || !e.getClientRects().length) return null; const r = e.getBoundingClientRect(); return r.top >= vt - 0.5 && r.bottom <= vb + 0.5; };
  const input = c.closest('.solo-play, .room')?.querySelector('[data-solo-input], [data-chat-input]');
  const hints = [...(c.querySelectorAll('.q-hint, .q-hints') ?? [])].filter((e) => e.getClientRects().length);
  return { lines: ls.length, full, cutBot, cutTop, over, scrollT: Math.round(q.scrollTop), oy: cs.overflowY, h: Math.round(q.clientHeight), lh: ls.length ? Math.round(ls[0].b - ls[0].t) : 0, fs: cs.fontSize, pad: [cs.paddingTop, cs.paddingBottom].join('/'),
    mark, inputVis: inVis(input), hintsVis: hints.length ? hints.every(inVis) : null, cardTop: Math.round(c.getBoundingClientRect().top), cardBot: Math.round(c.getBoundingClientRect().bottom), inputTop: input ? Math.round(input.getBoundingClientRect().top) : null, vis: Math.round(vv.height), page: Math.max(0, document.scrollingElement.scrollHeight - innerHeight), fit: document.querySelector('.solo-play, .room')?.className.match(/(solo-fit|kb-fit|squeeze2?|fit-[a-z-]+)/g)?.join(' ') ?? '' };
})())`;
// 문제 글을 바꿔 넣는다 — 앱과 같은 꼴(문장마다 .q-line · 좁은 칸 글자 크기 = QuestionText narrowPx: 150자 넘음 15 · 120~150 17 · 그 밖 19)
const QSET_JS = (card, text) => `(() => { const q = document.querySelector(${JSON.stringify(card)} + ' .q-text'); if (!q) return false;
  const t = ${JSON.stringify(text)}; const parts = t.split(/(?<=[.?!])\\s+/);
  q.replaceChildren(...parts.map((p) => { const s = document.createElement('span'); s.className = 'q-line'; s.textContent = p; return s; }));
  if (q.dataset.narrow === '1') { const n = [...t].length; q.style.setProperty('--q-px', (n > 150 ? 15 : n >= 120 ? 17 : 19) + 'px'); q.dataset.wrap = '1'; }
  q.scrollTop = 0; window.dispatchEvent(new Event('resize')); return true; })()`;
async function partQCut(ctx) {
  const { ROOT, sleep } = ctx;
  const T = TAG();
  const rows = ['| 엔진 | 기기 | 장면 | 키보드 | 문제 길이 | 줄(온 줄/전체) | 아래 반 줄 걸림 | 칸 넘침 · 표시 | 문제 · 힌트 · 입력칸 보임 | 화면 스크롤 | 판정 |', '|---|---|---|---|---|---|---|---|---|---|---|'];
  const geo = ['', '## 키보드 없을 때 배치(전 ↔ 후 견줌용) — 카드 위 · 아래 · 문제 글 칸 높이 · 입력칸 위', '| 엔진 | 기기 | 장면 | 문제 길이 | 카드 위 / 아래 | 문제 글 칸 높이 | 입력칸 위 |', '|---|---|---|---|---|---|---|'];
  let n = 0, fail = 0;
  for (const eng of engines()) for (const en of envsOr(['m360s', 'm360', 'm390'])) for (const scn of listOr('R149_QSCENES', ['solo', 'quiz'])) {
    let S = null;
    try {
      const card = scn === 'solo' ? '[data-solo-q]' : '.question-card';
      if (scn === 'solo') S = await openScene(ctx, eng, en, 'solo');
      else { const r = await rig(ctx, { kind: 'quiz', n: 3, engine: eng, env: en, tag: 'qc', chat: 8 }); await goScene(ctx, r, 'quiz'); S = { P: r.P, close: () => r.close() }; }
      await sleep(900);
      for (const kbOn of [false, true]) {
        if (kbOn) { await kbUp(S.P, scn === 'solo' ? '[data-solo-input]' : '[data-chat-input]'); await sleep(800); }
        for (const [lab, text] of Object.entries(QC_LEN)) {
          await S.P.evaluate(QSET_JS(card, text));
          await sleep(500);
          const g = JSON.parse(await S.P.evaluate(QCUT_JS(card)));
          if (!g) { n += 1; fail += 1; rows.push(`| ${eng} | ${en} | ${scn} | ${kbOn ? '뜸' : '없음'} | ${lab} | 카드 없음 | | | | | ✗ |`); continue; }
          if (!kbOn) { geo.push(`| ${eng} | ${en} | ${scn} | ${lab} | ${g.cardTop} / ${g.cardBot} | ${g.h} | ${g.inputTop} |`); }
          n += 1;
          const marked = !!(g.mark.attr || g.mark.after || g.mark.before);
          const ok = !g.cutBot.length && (g.over <= 1 || marked) && g.inputVis !== false && g.hintsVis !== false && g.page === 0;
          if (!ok) fail += 1;
          rows.push(`| ${eng} | ${en} | ${scn} | ${kbOn ? '뜸' : '없음'} | ${lab}(${text.length}자) | ${g.full}/${g.lines} · 칸 ${g.h}px · 줄 ${g.lh}px · ${g.fs} | ${g.cutBot.length ? `★ ${g.cutBot.join(',')}px 만 보임` : '없음'} | ${g.over > 1 ? `넘침 ${g.over}px · 표시 ${marked ? '있음' : '★ 없음'}` : '안 넘침'} | ${g.inputVis}/${g.hintsVis}/${g.fit} | ${g.page} | ${ok ? '통과' : '✗'} |`);
          if (kbOn && lab !== '짧음') await shot(S.P, sdir(ROOT), `qcut-${eng}-${en}-${scn}-${lab}`);
        }
      }
    } catch (e) {
      n += 1; fail += 1;
      rows.push(`| ${eng} | ${en} | ${scn} | 오류 ${String(e.message).split('\n')[0].slice(0, 80)} | | | | | | | ✗ |`);
    } finally { await S?.close().catch(() => {}); }
  }
  rows.unshift(`R149 C 문제 글 칸 반 줄 걸림(${T}) — 칸 ${n} · 걸림 ${fail} · 판정 = 아래 반 줄 걸림 없음 + 넘치면 표시 + 입력칸 · 힌트 보임 + 화면 스크롤 0`, '');
  writeTable(tdir(ROOT), `${T}-qcut.md`, [...rows, ...geo]);
  console.log(`[r149 qcut] ${T} 칸 ${n} 걸림 ${fail}`);
}

export async function r149Flow(ctx, partArg) {
  const parts = partArg.split(',');
  mkdirSync(tdir(ctx.ROOT), { recursive: true });
  try {
    if (parts.includes('fade')) await partFade(ctx);
    if (parts.includes('tapq')) await partTapQ(ctx);
    if (parts.includes('diag7')) await partDiag7(ctx);
    if (parts.includes('qcut')) await partQCut(ctx);
  } finally {
    await closeAll();
  }
}
