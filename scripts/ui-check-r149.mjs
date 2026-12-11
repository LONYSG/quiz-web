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
import { longNick, toMinigame, SWEEP_KEY_JS } from './ui-check-r145.mjs';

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
      const ok = ((p === '::before' && e.classList.contains('chat-log')) || e.classList.contains('q-text')) && bad.length === 1 && bad[0] === 'img'; // 흐림(채팅 맨 위 · R149 C 문제 글 위아래)만 예외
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
  } else if (scn.startsWith('mg-')) await toMinigame(ctx, r, scn.slice(3), 'play');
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
      // 문제 둘을 정답 공개까지(봇이 맞힘 — R143 과 같은 길) → 그 뒤 끝내기 · "이번 판 문제"는 공개된 문제만 담는다
      let prev = '';
      for (let qi = 0; qi < 2; qi += 1) {
        await r.P.waitFor(`(document.querySelector('.q-text')?.dataset.text ?? '') !== '' && document.querySelector('.q-text')?.dataset.text !== ${JSON.stringify('')} && !document.querySelector('.q-foot .next-dots')`, 20000);
        const text = await r.P.evaluate("document.querySelector('.q-text')?.dataset.text ?? ''");
        if (text === prev) { await sleep(1500); continue; }
        prev = text;
        const ans = await ctx.withPg(async (c) => (await c.query(`SELECT qa.answer_text FROM question_answers qa JOIN questions q ON q.id = qa.question_id WHERE q.question_text = $1 ORDER BY qa.is_primary DESC, qa.id LIMIT 1`, [text])).rows[0]?.answer_text ?? '');
        r.bots[1].emit('chat.send', { text: ans, epoch: r.bots[1].epoch ?? r.M.epoch });
        await r.P.waitFor("document.querySelector('.q-foot .next-dots') !== null", 12000);
        await sleep(qi === 0 ? 6000 : 800);
      }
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
      const pv0 = JSON.parse(await r.P.evaluate('JSON.stringify([document.documentElement.scrollHeight - innerHeight, document.documentElement.scrollWidth - innerWidth])'));
      // 가장 긴 상태 — 줄을 모두 펼침(줄마다 세 줄 + 정답) · 화면 스크롤 0 이어야(넘치면 카드 안 스크롤 — 뜻한 칸 result-)
      await r.P.evaluate("document.querySelectorAll('.fb-result .fb-row:not(.open) .fb-q').forEach((b) => b.click())"); await sleep(700);
      await shot(r.P, sdir(ROOT), `tapq-${eng}-${en}-allopen`);
      const pv1 = JSON.parse(await r.P.evaluate('JSON.stringify([document.documentElement.scrollHeight - innerHeight, document.documentElement.scrollWidth - innerWidth, (() => { const c = document.querySelector(".result-card"); return c ? [c.scrollHeight - c.clientHeight, getComputedStyle(c).overflowY] : null; })(), document.querySelector(".room")?.className])'));
      const pv = [Math.max(pv0[0], pv1[0]), Math.max(pv0[1], pv1[1])];
      n += 1;
      const ok = a.length > 0 && !badCut.length && !badUncut.length && (!cut.length || (openOk === '통과' && closeOk === '통과')) && pv[0] <= 0 && pv[1] <= 0;
      if (!ok) fail += 1;
      rows.push(`| ${eng} | ${en} | ${a.length} | ${cut.length}줄 · 걸림 ${badCut.length} | ${uncut.length}줄 · 걸림 ${badUncut.length} | ${openOk} | ${closeOk} | ${(cut[0] ?? a[0])?.deco ?? ''} | ${ok ? '통과' : '✗'} · 화면 스크롤 접힘 ${pv0.slice(0, 2)} · 모두 펼침 ${pv1.slice(0, 2)} · 카드 안 ${JSON.stringify(pv1[2])} · ${String(pv1[3]).replace(/room |room-/g, '').slice(0, 60)} |`);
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
  // ★ R150 B-2 — 채팅 카드 안 입력칸 위 빈 띠(채팅 기록이 0줄이거나 숨었을 때 카드 안쪽 위 ↔ 입력 줄 위) · 입력 줄 아래 ↔ 카드 안쪽 아래
  const cc = [...document.querySelectorAll('.chat-card')].find(vis); const ci = cc?.querySelector('[data-chat-input]'); const row = ci ? (ci.closest('form') ?? ci.parentElement) : null;
  const card = cc && row ? (() => { const r = cc.getBoundingClientRect(), k = getComputedStyle(cc), w = row.getBoundingClientRect(); const inT = r.top + parseFloat(k.borderTopWidth) + parseFloat(k.paddingTop), inB = r.bottom - parseFloat(k.borderBottomWidth) - parseFloat(k.paddingBottom);
    return { cardH: Math.round(r.height), pad: [k.paddingTop, k.paddingBottom].join('/'), minH: k.minHeight, rowH: Math.round(w.height), emptyAbove: Math.round(w.top - inT), belowRow: Math.round(inB - w.bottom), logShown: !!l, cover: Math.round(document.querySelector('.question-card .song-cover')?.getBoundingClientRect().width ?? 0), chat0: document.querySelector('.room')?.dataset.chat0 ?? '', page: Math.max(0, document.scrollingElement.scrollHeight - innerHeight) }; })() : null;
  if (!l) return { none: true, cls: html.className, roomCls: room?.className, card };
  const lr = l.getBoundingClientRect(); const cs = getComputedStyle(l);
  const lines = [...l.children].filter((c) => c.getClientRects().length);
  const lh = lines.length ? Math.round(lines.at(-1).getBoundingClientRect().height) : null;
  const full = lines.filter((c) => { const b = c.getBoundingClientRect(); return b.top >= lr.top - 0.5 && b.bottom <= lr.bottom + 0.5; }).length;
  const part = lines.filter((c) => { const b = c.getBoundingClientRect(); return b.bottom > lr.top + 0.5 && b.top < lr.bottom - 0.5 && !(b.top >= lr.top - 0.5 && b.bottom <= lr.bottom + 0.5); }).length;
  const inp = [...document.querySelectorAll('.chat-input-row, .chat-form, form.chat-input, .answer-row')].find(vis);
  const ir = inp?.getBoundingClientRect();
  const last = lines.at(-1)?.getBoundingClientRect();
  const chain = []; for (let e = l; e && e !== document.body && chain.length < 7; e = e.parentElement) { const c = getComputedStyle(e); chain.push([String(e.className).split(' ').slice(0, 2).join('.') || e.tagName, Math.round(e.getBoundingClientRect().height), c.flex, c.height, c.minHeight].join(' | ')); }
  return { card, h: Math.round(lr.height), clientH: l.clientHeight, padT: cs.paddingTop, padB: cs.paddingBottom, lh, full, part, gapLastToInput: ir && last ? Math.round(ir.top - Math.min(last.bottom, lr.bottom)) : null, gapLogToInput: ir ? Math.round(ir.top - lr.bottom) : null,
    padBottomInside: last ? Math.round(lr.bottom - last.bottom) : null, inputTop: ir ? Math.round(ir.top) : null, vh: innerHeight, docV: html.scrollHeight - innerHeight, html: html.className, room: room?.className, state: room?.dataset.state, chain };
})())`;
async function partDiag7(ctx) {
  const { ROOT, sleep } = ctx;
  const out = [`R149 E-7 진단(${TAG()})`, ''];
  const cases = (process.env.R149_D7 ?? 'song@m360s,quiz@m360s,mg-ox@m360s,song@m360,song@m390,mg-ox@ipadmini-l,quiz@ipadmini-l,draw-chat@ipadmini-l,song@ipadmini-l').split(',');
  for (const eng of engines()) for (const c of cases) {
    const [scn, en, kbFlag] = c.split('@');
    let r = null;
    try {
      const kind = scn.startsWith('draw') ? 'draw' : 'quiz';
      r = await rig(ctx, { kind, n: 3, engine: eng, env: en, tag: `d7${scn.slice(0, 2)}`, chat: 30 });
      await toScene(ctx, r, scn === 'draw-chat' ? 'draw-guess-only' : scn);
      if (scn === 'draw-chat') { await goScene(ctx, r, 'guesser'); await sleep(1200); }
      if (kbFlag === 'kb') { await kbUp(r.P, '[data-chat-input]'); await sleep(900); }
      const d = JSON.parse(await r.P.evaluate(CHAT_JS));
      out.push(`## ${eng} ${en} ${scn}${kbFlag ? ' 키보드' : ''}`, '```', JSON.stringify(d, null, 1), '```');
      await shot(r.P, sdir(ROOT), `diag7-${eng}-${en}-${scn}${kbFlag ? '-kb' : ''}`);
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
const QCUT_JS = (card) => /* R149 C */ `JSON.stringify((() => {
  const vv = visualViewport; const vt = vv.offsetTop, vb = vv.offsetTop + vv.height;
  const c = document.querySelector(${JSON.stringify(card)}); if (!c) return null;
  const q = c.querySelector('.q-text'); const qr = q.getBoundingClientRect(); const cs = getComputedStyle(q);
  const top = qr.top + q.clientTop, bot = qr.top + q.clientTop + q.clientHeight;
  const rects = []; const tw = document.createTreeWalker(q, NodeFilter.SHOW_TEXT); for (let t = tw.nextNode(); t; t = tw.nextNode()) { if (!t.data.trim()) continue; const rg = document.createRange(); rg.selectNodeContents(t); rects.push(...rg.getClientRects()); }
  const ls = []; for (const r of rects) { if (r.width < 1 || r.height < 1) continue; const l = ls.find((x) => Math.abs(x.t - r.top) < 3); if (l) { l.b = Math.max(l.b, r.bottom); } else ls.push({ t: r.top, b: r.bottom }); }
  ls.sort((a, b) => a.t - b.t);
  const full = ls.filter((l) => l.t >= top - 0.5 && l.b <= bot + 0.5).length;
  const cutBot = ls.filter((l) => l.t < bot - 0.5 && l.b > bot + 0.5).map((l) => Math.round(bot - l.t));
  const cutTop = ls.filter((l) => l.t < top - 0.5 && l.b > top + 0.5).map((l) => Math.round(l.b - top));
  const over = q.scrollHeight - q.clientHeight;
  const ps = getComputedStyle(q, '::after'), pb = getComputedStyle(q, '::before');
  const mark = { attr: q.dataset.fadeBottom ?? q.dataset.more ?? '', after: ps.content !== 'none' && ps.visibility !== 'hidden' && ps.backgroundImage.startsWith('linear-gradient') ? ps.backgroundImage.slice(0, 40) : '', before: pb.content !== 'none' && pb.visibility !== 'hidden' && pb.backgroundImage.startsWith('linear-gradient') ? pb.backgroundImage.slice(0, 40) : '' /* R149: 그라데이션이 실제로 그려질 때만(무효 값이면 none) */ };
  // ★ R150 B-1 — 흐림 띠(::after 아래 · ::before 위) ∩ 줄 상자: 띠에 걸친 줄은 "띠 안 흐림 칸에 통째로" 이거나 "꽉 찬 칸(칸 바탕) 아래" 여야 한다 — 띠 경계에 걸쳐 반쯤 보이는 줄 = 걸림
  //   꽉 찬 칸 = 그라데이션 끝 색 정지점(calc(100% - Npx) · 위 띠는 첫 정지점 Npx) · 정지점이 없으면 0(띠 전체가 흐림)
  const solidOf = (img, side) => { const i = img.indexOf(side === 'b' ? 'calc(100% - ' : ') '); if (side === 'b') return i < 0 ? 0 : parseFloat(img.slice(i + 12)) || 0; const m = img.match(/\\) ([0-9.]+)px/); return m ? parseFloat(m[1]) : 0; };
  const band = (pse, side) => { if (pse.content === 'none' || pse.visibility === 'hidden' || !pse.backgroundImage.startsWith('linear-gradient')) return null; const h = parseFloat(pse.height) || 0; const sol = solidOf(pse.backgroundImage, side);
    const b0 = side === 'b' ? bot - h : top, b1 = side === 'b' ? bot : top + h; const s0 = side === 'b' ? bot - sol : top, s1 = side === 'b' ? bot : top + sol;
    const half = ls.filter((l) => l.b > b0 + 0.5 && l.t < b1 - 0.5).filter((l) => { const inFade = side === 'b' ? l.t >= b0 - 0.5 && l.b <= s0 + 0.5 : l.t >= s1 - 0.5 && l.b <= b1 + 0.5; const inSolid = side === 'b' ? l.t >= s0 - 1 : l.b <= s1 + 1; return !inFade && !inSolid; }).map((l) => Math.round(l.t - b0));
    return { h: Math.round(h * 10) / 10, solid: sol, half }; };
  const bands = { b: band(ps, 'b'), t: band(pb, 't') };
  const inVis = (e) => { if (!e || !e.getClientRects().length) return null; const r = e.getBoundingClientRect(); return r.top >= vt - 0.5 && r.bottom <= vb + 0.5; };
  const input = c.closest('.solo-play, .room')?.querySelector('[data-solo-input], [data-chat-input]');
  const hints = [...(c.querySelectorAll('.q-hint, .q-hints') ?? [])].filter((e) => e.getClientRects().length);
  return { lines: ls.length, full, cutBot, cutTop, over, scrollT: Math.round(q.scrollTop), oy: cs.overflowY, h: Math.round(q.clientHeight), lh: ls.length ? Math.round(ls[0].b - ls[0].t) : 0, fs: cs.fontSize, pad: [cs.paddingTop, cs.paddingBottom].join('/'),
    mark, bands, half: (bands.b?.half.length ?? 0) + (bands.t?.half.length ?? 0), inputVis: inVis(input), hintsVis: hints.length ? hints.every(inVis) : null, cardTop: Math.round(c.getBoundingClientRect().top), cardBot: Math.round(c.getBoundingClientRect().bottom), inputTop: input ? Math.round(input.getBoundingClientRect().top) : null, vis: Math.round(vv.height), page: Math.max(0, document.scrollingElement.scrollHeight - innerHeight), fit: document.querySelector('.solo-play, .room')?.className.match(/(solo-fit|kb-fit|squeeze2?|fit-[a-z-]+)/g)?.join(' ') ?? '' };
})())`;
// 문제 글을 바꿔 넣는다 — 앱과 같은 꼴(문장마다 .q-line · 좁은 칸 글자 크기 = QuestionText narrowPx: 150자 넘음 15 · 120~150 17 · 그 밖 19)
const QSET_JS = (card, text) => `(() => { const q = document.querySelector(${JSON.stringify(card)} + ' .q-text'); if (!q) return false;
  const t = ${JSON.stringify(text)}; const parts = t.split(/(?<=[.?!])\\s+/);
  q.replaceChildren(...parts.map((p) => { const s = document.createElement('span'); s.className = 'q-line'; s.textContent = p; return s; }));
  if (q.dataset.narrow === '1') { const n = [...t].length; q.style.setProperty('--q-px', (n > 150 ? 15 : n >= 120 ? 17 : 19) + 'px'); q.dataset.wrap = '1'; }
  q.scrollTop = 0; window.dispatchEvent(new Event('resize'));
  /* R150 B-1 — 앱은 글이 바뀌면 QuestionText 가 잰 뒤 다음 그림에서 markFade(띠 높이 다시 잼) — 여기는 DOM 을 직접 바꾸므로 같은 때 같은 길(scroll 잡기 → markFade)을 부른다 */
  requestAnimationFrame(() => requestAnimationFrame(() => q.dispatchEvent(new Event('scroll')))); return true; })()`;
async function partQCut(ctx) {
  const { ROOT, sleep } = ctx;
  const T = TAG();
  const rows = ['| 엔진 | 기기 | 장면 | 키보드 | 문제 길이 | 줄(온 줄/전체) | 아래 반 줄 걸림 | 칸 넘침 · 표시 | 흐림 띠 ∩ 줄(R150 B-1) | 문제 · 힌트 · 입력칸 보임 | 화면 스크롤 | 판정 |', '|---|---|---|---|---|---|---|---|---|---|---|---|'];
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
          if (!g) { n += 1; fail += 1; rows.push(`| ${eng} | ${en} | ${scn} | ${kbOn ? '뜸' : '없음'} | ${lab} | 카드 없음 | | | | | | ✗ |`); continue; }
          if (!kbOn) { geo.push(`| ${eng} | ${en} | ${scn} | ${lab} | ${g.cardTop} / ${g.cardBot} | ${g.h} | ${g.inputTop} |`); }
          n += 1;
          const marked = !!(g.mark.attr || g.mark.after || g.mark.before);
          // 걸친 줄(아래)은 "더 있다" 흐림(칸 바닥 sticky)이 덮어야 한다 · 넘치면 표시 · 입력칸 · 힌트 보임 · 화면 스크롤 0
          const bottomFade = !!g.mark.after && g.mark.attr !== '' ? true : !!g.mark.after;
          const ok = (!g.cutBot.length || bottomFade) && (g.over <= 1 || marked) && g.half === 0 && g.inputVis !== false && g.hintsVis !== false && g.page === 0;
          const bandTxt = !g.bands.b && !g.bands.t ? '띠 없음' : [g.bands.b && `아래 ${g.bands.b.h}px(꽉 ${g.bands.b.solid})${g.bands.b.half.length ? ` ★ 반쯤 ${g.bands.b.half.join(',')}` : ''}`, g.bands.t && `위 ${g.bands.t.h}px(꽉 ${g.bands.t.solid})${g.bands.t.half.length ? ` ★ 반쯤 ${g.bands.t.half.join(',')}` : ''}`].filter(Boolean).join(' · ');
          if (!ok) fail += 1;
          rows.push(`| ${eng} | ${en} | ${scn} | ${kbOn ? '뜸' : '없음'} | ${lab}(${text.length}자) | ${g.full}/${g.lines} · 칸 ${g.h}px · 줄 ${g.lh}px · ${g.fs} | ${g.cutBot.length ? `★ ${g.cutBot.join(',')}px 만 보임` : '없음'} | ${g.over > 1 ? `넘침 ${g.over}px · 표시 ${marked ? '있음' : '★ 없음'}` : '안 넘침'} | ${bandTxt} | ${g.inputVis}/${g.hintsVis}/${g.fit} | ${g.page} | ${ok ? '통과' : '✗'} |`);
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


// D — 노래 화면 사파리 엔진의 가끔 나오는 화면 스크롤(R146 · R148 전체 훑기에서만 390×600~680) 재현율
//   원래 훑기(R145 sweep 노래 · 터치 m360)와 같은 차례: 판 시작 → 2.5초 → 폭 360 높이 340→1080 → 폭 390 높이 340→720(20px · 한 칸 약 0.6초)
//   R149_REP(기본 100)번 되풀이 · 걸린 칸마다 그 순간 상태(판 시작부터 걸린 시간 · 문제 번호 · 힌트 열림 · 카드 높이 · 맞춤 꼴 · 화면 아래로 넘친 요소)를 남긴다
//   R149_REP_FRESH=1 이면 칸마다 새 창(같은 화면을 오래 다시 쓰는 것이 까닭인지 가르기)
const SONG_STATE_JS = `JSON.stringify((() => { const se = document.scrollingElement; const room = document.querySelector('.room'); const card = document.querySelector('.question-card');
  const over = [...document.querySelectorAll('body *')].filter((e) => { if (!e.getClientRects().length) return false; const r = e.getBoundingClientRect(); return r.bottom > innerHeight + 1 && getComputedStyle(e).position !== 'fixed'; }).slice(-4).map((e) => String(e.className).split(' ').slice(0, 2).join('.') + ':' + Math.round(e.getBoundingClientRect().bottom));
  return { pageV: Math.max(0, se.scrollHeight - innerHeight), pageH: Math.max(0, se.scrollWidth - innerWidth), w: innerWidth, h: innerHeight, vv: Math.round(visualViewport.height),
    t: Math.round(performance.now() - (window.__songT0 ?? 0)), q: document.querySelector('.q-progress, [data-q-index]')?.textContent?.trim().slice(0, 8) ?? '', hints: document.querySelectorAll('.q-hint.open').length,
    cardH: card ? Math.round(card.getBoundingClientRect().height) : null, room: room?.className.replace(/\s+/g, ' ') ?? '', html: document.documentElement.className, state: room?.dataset.state, focus: document.activeElement?.tagName, cover: !!document.querySelector('.song-cover img')?.complete, over }; })())`;
async function partSongRep(ctx) {
  const { ROOT, sleep } = ctx;
  const T = TAG();
  const N = Number(process.env.R149_REP ?? 100);
  const fresh = process.env.R149_REP_FRESH === '1';
  const steps = [...Array.from({ length: 38 }, (_, i) => [360, 340 + i * 20]), ...Array.from({ length: 20 }, (_, i) => [390, 340 + i * 20])];
  const rows = ['| 엔진 | 회 | 걸린 칸(크기 · 스크롤 · 시각 ms · 힌트 · 카드 · 맞춤 · 넘친 요소) | 무효 |', '|---|---|---|---|'];
  const sum = {};
  for (const eng of engines()) {
    let hit = 0, runs = 0, cellsAll = 0, failCells = 0;
    for (let i = 0; i < N; i += 1) {
      let r = null;
      const bad = [];
      let invalid = 0;
      try {
        r = await rig(ctx, { kind: 'quiz', n: 3, engine: eng, env: 'm360', tag: `sr${i % 10}`, chat: 8, nicks: [longNick(), longNick(), longNick()], pNick: longNick() });
        r.M.emit('lobby.updateSettings', { mode: 'song', questionCount: 5 });
        await sleep(500);
        r.M.emit('game.start', {});
        await r.P.waitFor("document.querySelector('.question-card') !== null", 25000);
        await r.P.evaluate('window.__songT0 = performance.now()');
        await sleep(2500);
        const k0 = await r.P.evaluate(SWEEP_KEY_JS);
        for (const [w, h] of steps) {
          await r.P.pw.setViewportSize({ width: w, height: h });
          await sleep(280);
          const k = await r.P.evaluate(SWEEP_KEY_JS);
          if (k !== k0) { invalid += 1; continue; }
          const s = JSON.parse(await r.P.evaluate(SONG_STATE_JS));
          if (w !== 390 || h < 560) continue;
          cellsAll += 1;
          if (s.pageV > 0 || s.pageH > 0) { failCells += 1; bad.push(`${w}×${h} 스크롤 ${s.pageV}/${s.pageH} · ${s.t}ms · ${s.q} · 힌트 ${s.hints} · 카드 ${s.cardH} · ${s.room.match(/(kb-fit|squeeze2?|fit-[a-z-]+)/g)?.join(' ') ?? '-'} · ${s.html} · 초점 ${s.focus} · 넘침 ${s.over.join(',')}`); }
        }
        runs += 1;
        if (bad.length) { hit += 1; await shot(r.P, sdir(ROOT), `songrep-${eng}-${i}`); }
      } catch (e) { bad.push(`오류 ${String(e.message).split('\n')[0].slice(0, 80)}`); }
      finally { await r?.close().catch(() => {}); }
      if (bad.length || invalid) rows.push(`| ${eng} | ${i + 1} | ${bad.join(' / ') || '-'} | ${invalid} |`);
      if (fresh) await closeAll().catch(() => {});
    }
    sum[eng] = `${eng}: 돈 회 ${runs}/${N} · 스크롤 난 회 ${hit} · 390×560~720 잰 칸 ${cellsAll} · 걸린 칸 ${failCells}`;
    console.log(`[r149 songrep] ${T} ${sum[eng]}`);
  }
  rows.unshift(`R149 D 노래 훑기 되풀이(${T}${fresh ? ' · 회마다 새 브라우저' : ''}) — ${Object.values(sum).join(' · ')}`, '', '차례 = 원래 훑기(R145 sweep 노래 터치)와 같음: 판 시작 → 2.5초 → 폭 360 높이 340→1080 → 폭 390 높이 340→720(한 칸 약 0.6초). 걸린 칸만 적음.', '');
  writeTable(tdir(ROOT), `${T}-songrep${fresh ? '-fresh' : ''}${process.env.R149_SUFFIX ?? ''}.md`, rows);
}


// D 결정적 재현 — 노래 판에서 힌트(초성)가 열리기 전 · 뒤를 크기별로(390 · 360 × 높이 600→720 · 터치 휴대폰 꼴 · 키보드 없음)
//   가설: 표지 = 40vh(높이에 비례) · 키보드 없는 휴대폰 맞춤은 표지를 못 줄인다(표지 줄이기는 kb-fit 에만) → 힌트가 열려 카드가 커지면 넘친다.
//   훑기가 느려질 때(전체 훑기 · 넷씩) 390 높이에 닿는 때가 힌트가 열린 뒤가 되어 "전체 훑기에서만" 보였다.
async function partSongHint(ctx) {
  const { ROOT, sleep } = ctx;
  const T = TAG();
  const rows = ['| 엔진 | 힌트 | 크기 | 화면 스크롤 | 카드 높이 · 표지 | 맞춤 꼴 | 넘친 요소 |', '|---|---|---|---|---|---|---|'];
  let n = 0, fail = 0;
  const sizes = [];
  for (const w of [360, 390]) for (let h = 560; h <= 740; h += 20) sizes.push([w, h]);
  for (const eng of engines()) {
    let r = null;
    try {
      r = await rig(ctx, { kind: 'quiz', n: 3, engine: eng, env: 'm360', tag: 'sh', chat: 8, nicks: [longNick(), longNick(), longNick()], pNick: longNick() });
      r.M.emit('lobby.updateSettings', { mode: 'song', questionCount: 5 });
      await sleep(500);
      r.M.emit('game.start', {});
      await r.P.waitFor("document.querySelector('.question-card') !== null", 25000);
      await r.P.evaluate('window.__songT0 = performance.now()');
      await sleep(1500);
      for (const phase of ['닫힘', '열림']) {
        if (phase === '열림') {
          const ok = await r.P.waitFor("document.querySelectorAll('.q-hint.open').length > 0", 45000);
          if (!ok) { rows.push(`| ${eng} | 열림 | 45초 안에 힌트가 안 열림 | | | | |`); continue; }
          await sleep(600);
        }
        for (const [w, h] of sizes) {
          await r.P.pw.setViewportSize({ width: w, height: h });
          await sleep(400);
          const s = JSON.parse(await r.P.evaluate(SONG_STATE_JS));
          const cov = await r.P.evaluate("(() => { const c = document.querySelector('.question-card .song-cover'); return c ? Math.round(c.getBoundingClientRect().width) : null; })()");
          n += 1;
          if (s.pageV > 0 || s.pageH > 0) fail += 1;
          rows.push(`| ${eng} | ${phase}(${s.hints} · ${s.t}ms) | ${w}×${h} | ${s.pageV}/${s.pageH}${s.pageV > 0 ? ' ★' : ''} | ${s.cardH} · ${cov} | ${s.room.match(/(kb-fit|squeeze2?|fit-[a-z-]+)/g)?.join(' ') ?? '-'} | ${s.over.join(',')} |`);
          if (s.pageV > 0 && w === 390) await shot(r.P, sdir(ROOT), `songhint-${eng}-${w}x${h}-${phase}`);
        }
      }
    } catch (e) { rows.push(`| ${eng} | 오류 ${String(e.message).split('\n')[0].slice(0, 90)} | | | | | |`); }
    finally { await r?.close().catch(() => {}); }
  }
  rows.unshift(`R149 D 노래 힌트 열림 전 · 뒤 × 크기(${T}) — 칸 ${n} · 화면 스크롤 칸 ${fail}`, '');
  writeTable(tdir(ROOT), `${T}-songhint${process.env.R149_SUFFIX ?? ''}.md`, rows);
  console.log(`[r149 songhint] ${T} 칸 ${n} 스크롤 ${fail}`);
}

export async function r149Flow(ctx, partArg) {
  const parts = partArg.split(',');
  mkdirSync(tdir(ctx.ROOT), { recursive: true });
  try {
    if (parts.includes('fade')) await partFade(ctx);
    if (parts.includes('tapq')) await partTapQ(ctx);
    if (parts.includes('diag7')) await partDiag7(ctx);
    if (parts.includes('qcut')) await partQCut(ctx);
    if (parts.includes('songrep')) await partSongRep(ctx);
    if (parts.includes('songhint')) await partSongHint(ctx);
  } finally {
    await closeAll();
  }
}
