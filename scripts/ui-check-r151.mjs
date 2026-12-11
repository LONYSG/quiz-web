// =============================================================================
// ★★★ R151 B — 게임 화면 둘(R150 gpt 사진 검수 2 · 4)
//   `ui-check --r151=liar,lobby` · R151_TAG=before|after · R143_ENGINE=chromium|webkit|both · R151_ENVS=… · R151_THEMES=…
//   고치기 전 빌드 = CLIENT_DIST=tmp/r151/dist-before · 표 tmp/r151/<tag>-<part>.md · 사진 docs/design/r151/look/<tag>/…
//   liar  — B-1 라이어 "내 설명" 입력칸: 입력칸 · 안내 글(placeholder) · 단추 폭 + 같은 줄 꼴인 퀴즈 채팅 줄(입력칸 + 전송)
//           안내 글이 입력칸 글 자리 안에 다 들어가나(캔버스로 잰 글 폭 ≤ 입력칸 안쪽 폭 · scrollWidth ≤ clientWidth) — 빈 칸 · 키보드 뜸 · 입력 중
//   lobby — B-2 손님 대기 방 난이도 줄: 손님 = 고른 값만 글(칩 · 단추 0) · "문제 수" 줄과 같은 꼴(글자 · 굵기 · 색 · 세로선)
//           방장 = 단추 셋 그대로 · 방장이 바꾸면 손님 글이 따라감 · 방장이 나가 손님이 방장이 되는 전이 · 화면 스크롤 0 · 대기 방 카드 아래 빈 띠
//           + 노래 방 손님의 [방 설정] 창 분류 줄(같은 꼴이던 칩)
// =============================================================================
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { closeAll, kbUp, kbDown, shot, writeTable } from './ui-check-pw.mjs';
import { rig, goScene, engines } from './ui-check-r143.mjs';

export const TAG = () => process.env.R151_TAG ?? 'after';
const tdir = (ROOT) => path.join(ROOT, 'tmp', 'r151');
const sdir = (ROOT) => path.join(ROOT, 'docs', 'design', 'r151', 'look', TAG());
const listOr = (k, def) => (process.env[k] ? process.env[k].split(',') : def);
const THEME_JS = (th) => `(() => { try { localStorage.setItem('qw.theme.v1', '${th}'); } catch {} document.documentElement.dataset.theme = '${th}'; window.dispatchEvent(new CustomEvent('qw:theme', { detail: '${th}' })); return document.documentElement.dataset.theme; })()`;

// 입력 줄 재기 — 입력칸 · 안내 글 · 단추 · 줄
const ROW_JS = `JSON.stringify((() => {
  const i = [...document.querySelectorAll('[data-chat-input]')].find((e) => e.getClientRects().length);
  if (!i) return null;
  const row = i.closest('.chat-input-row');
  const b = row ? row.querySelector('.send-btn') : null;
  const cs = getComputedStyle(i);
  const cv = document.createElement('canvas').getContext('2d');
  cv.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
  const ph = i.placeholder || '';
  const textW = ph ? cv.measureText(ph).width : 0;
  const inner = i.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const R = (e) => e ? e.getBoundingClientRect() : null;
  const br = R(b), ir = R(i), rr = R(row);
  return { ph, val: i.value, inW: Math.round(ir.width * 10) / 10, inner: Math.round(inner * 10) / 10, textW: Math.round(textW * 10) / 10, fits: textW <= inner + 0.5,
    sw: i.scrollWidth, cw: i.clientWidth, btnW: br ? Math.round(br.width * 10) / 10 : null, btnTxt: b ? b.innerText.trim() : '', btnPad: b ? getComputedStyle(b).paddingLeft + '/' + getComputedStyle(b).paddingRight : '',
    btnFs: b ? getComputedStyle(b).fontSize : '', rowW: rr ? Math.round(rr.width) : null, wider: br && ir ? br.width > ir.width : null,
    pageV: document.scrollingElement.scrollHeight > innerHeight + 1, pageH: document.scrollingElement.scrollWidth > innerWidth + 1, fs: cs.fontSize };
})())`;
const fmt = (m) => m ? `${m.inW} (안쪽 ${m.inner}) | "${m.ph}" ${m.textW}${m.fits ? '' : ' ★ 잘림'} · sw ${m.sw}/${m.cw} | ${m.btnW} "${m.btnTxt}" ${m.btnPad} ${m.btnFs}${m.wider ? ' ★ 입력칸보다 넓음' : ''}` : '— | — | —';

async function partLiar(ctx) {
  const { ROOT, sleep } = ctx;
  const T = TAG();
  const rows = ['| 엔진 | 크기 | 테마 | 상태 | 입력칸 폭 | 안내 글 · 글 폭 · scroll/client | 단추 폭 · 글 · 안쪽 여백 · 글자 | 화면 스크롤 | 판정 |', '|---|---|---|---|---|---|---|---|---|'];
  const quiz = ['| 엔진 | 크기 | 퀴즈 채팅 줄: 입력칸 폭 | 안내 글 | 단추 폭 · 글 · 안쪽 여백 · 글자 |', '|---|---|---|---|---|'];
  let n = 0, fail = 0;
  const themes = listOr('R151_THEMES', ['pastel', 'night', 'office']);
  for (const eng of engines()) for (const en of listOr('R151_ENVS', ['m360s', 'm360', 'fold-c', 'm390', 'pc'])) {
    // 같은 줄 꼴(퀴즈 채팅 줄) — 견줄 값만
    let q = null;
    try {
      q = await rig(ctx, { kind: 'quiz', n: 3, engine: eng, env: en, tag: 'b1q', chat: 2 });
      await goScene(ctx, q, 'quiz');
      await sleep(800);
      const m = JSON.parse(await q.P.evaluate(ROW_JS));
      quiz.push(`| ${eng} | ${en} | ${fmt(m)} |`);
    } catch (e) { quiz.push(`| ${eng} | ${en} | 오류 ${String(e.message).split('\n')[0].slice(0, 80)} | | |`); }
    finally { await q?.close().catch(() => {}); }
    let r = null;
    try {
      r = await rig(ctx, { kind: 'liar', n: 4, engine: eng, env: en, tag: 'b1l', chat: 2 });
      if (!(await goScene(ctx, r, 'liar-me'))) throw new Error('내 설명 차례 안 옴');
      for (const th of themes) {
        await r.P.evaluate(THEME_JS(th));
        await sleep(300);
        const phone = en !== 'pc';
        const states = [['빈 칸', async () => {}], ...(phone ? [['키보드 뜸', async () => { await kbUp(r.P); }]] : [['초점', async () => { await r.P.evaluate("document.querySelector('[data-chat-input]')?.focus()"); await sleep(200); }]]), ['입력 중', async () => { await r.P.evaluate("(() => { const i = document.querySelector('[data-chat-input]'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, '빨갛고 둥근 과일인데 아삭아삭해요'); i.dispatchEvent(new Event('input', { bubbles: true })); })()"); await sleep(250); }]];
        for (const [st, go] of states) {
          await go();
          const m = JSON.parse(await r.P.evaluate(ROW_JS));
          n += 1;
          // 입력 중 = 안내 글이 안 보이는 상태 → 잘림은 빈 칸 · 키보드 상태에서만 셈 · 단추가 입력칸보다 넓으면 걸림(같은 줄 꼴 — 퀴즈 줄은 입력칸이 넓다)
          const bad = !m ? ['입력칸 없음'] : [...(st !== '입력 중' && !m.fits ? ['안내 글 잘림'] : []), ...(m.wider ? ['단추가 입력칸보다 넓음'] : []), ...(m.pageV || m.pageH ? ['화면 스크롤'] : [])];
          if (bad.length) fail += 1;
          rows.push(`| ${eng} | ${en} | ${th} | ${st} | ${fmt(m)} | ${m ? `${m.pageV ? '세로★' : '0'}/${m.pageH ? '가로★' : '0'}` : '-'} | ${bad.length ? '✗ ' + bad.join(' · ') : '통과'} |`);
          if (st !== '입력 중' && (en === 'm360s' || en === 'fold-c' || en === 'pc')) await shot(r.P, sdir(ROOT), `liar-${th}-${eng}-${en}-${st === '빈 칸' ? 'empty' : 'kb'}`);
        }
        await r.P.evaluate("(() => { const i = document.querySelector('[data-chat-input]'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, ''); i.dispatchEvent(new Event('input', { bubbles: true })); })()");
        if (phone) await kbDown(r.P); else await r.P.evaluate('document.activeElement?.blur()');
        await sleep(250);
      }
    } catch (e) {
      n += 1; fail += 1;
      rows.push(`| ${eng} | ${en} | — | — | 오류 ${String(e.message).split('\n')[0].slice(0, 90)} | | | | ✗ |`);
    } finally { await r?.close().catch(() => {}); }
  }
  rows.unshift(`R151 B-1 라이어 "내 설명" 입력칸(${T}) — 칸 ${n} · 걸림 ${fail} · 사진 ${path.relative(ROOT, sdir(ROOT))}/liar-*`, '');
  writeTable(tdir(ROOT), `${T}-liar.md`, [...rows, '', '## 같은 줄 꼴 — 퀴즈 채팅 줄(입력칸 + 전송)', '', ...quiz]);
  console.log(`[r151 liar] ${T} 칸 ${n} 걸림 ${fail}`);
}

// ── B-2 대기 방 난이도 줄
const LEVEL_JS = `JSON.stringify((() => {
  const R = (e) => e ? e.getBoundingClientRect() : null;
  const lv = document.querySelector('.settings .level-row');
  const ct = document.querySelector('.settings .count-row');
  const look = (e) => { if (!e) return null; const cs = getComputedStyle(e); const r = R(e); return { l: Math.round(r.left * 10) / 10, top: Math.round(r.top), h: Math.round(r.height), fs: cs.fontSize, fw: cs.fontWeight, c: cs.color, ff: cs.fontFamily.slice(0, 20) }; };
  const card = document.querySelector('.lobby-card') || document.querySelector('.settings')?.closest('.card');
  const chat = [...document.querySelectorAll('.chat-card')].find((e) => e.getClientRects().length);
  const cr = R(card), hr = R(chat);
  return {
    host: !!document.querySelector('.settings:not(.readonly)'),
    btns: lv ? lv.querySelectorAll('button[data-level]').length : -1,
    chips: lv ? lv.querySelectorAll('.chip').length : -1,
    val: lv?.querySelector('[data-level-value]')?.textContent.trim() ?? '',
    lvLabel: look(lv?.querySelector('.set-label')), lvVal: look(lv?.querySelector('[data-level-value]')),
    ctLabel: look(ct?.querySelector('.set-label')), ctVal: look(ct?.querySelector('.set-value')),
    lvRowH: lv ? Math.round(R(lv).height) : null, ctRowH: ct ? Math.round(R(ct).height) : null,
    cardH: cr ? Math.round(cr.height) : null, cardBot: cr ? Math.round(cr.bottom) : null, chatTop: hr ? Math.round(hr.top) : null, chatBot: hr ? Math.round(hr.bottom) : null, chatH: hr ? Math.round(hr.height) : null,
    vh: Math.round(visualViewport ? visualViewport.height : innerHeight),
    pageV: document.scrollingElement.scrollHeight > innerHeight + 1, pageH: document.scrollingElement.scrollWidth > innerWidth + 1,
  };
})())`;
const LV = { beginner: '초급', intermediate: '중급', advanced: '고급' };

async function partLobby(ctx) {
  const { ROOT, sleep } = ctx;
  const T = TAG();
  const rows = ['| 엔진 | 크기 | 테마 | 누구 | 난이도 줄(단추 · 칩 · 글) | 이름 칸 왼쪽 · 값 왼쪽(문제 수 줄과) | 값 글자 · 굵기 · 색(문제 수 줄과) | 줄 높이(난이도/문제 수) | 대기 방 카드 높이 · 아래 · 채팅 위/아래 · 보이는 높이 | 화면 스크롤 | 판정 |', '|---|---|---|---|---|---|---|---|---|---|---|'];
  const trans = ['| 엔진 | 크기 | 방장이 바꿈 → 손님 글 | 방장 나감 → 손님이 방장(단추 셋 · 글 없음) | 판정 |', '|---|---|---|---|---|'];
  const song = ['| 엔진 | 크기 | 노래 방 손님 [방 설정] 창 분류 줄 | 칩 수 | 판정 |', '|---|---|---|---|---|'];
  let n = 0, fail = 0;
  const themes = listOr('R151_THEMES', ['pastel', 'night', 'office']);
  const after = T !== 'before';
  for (const eng of engines()) for (const en of listOr('R151_ENVS', ['m360s', 'm360', 'fold-c', 'pc', 'ipadmini-p', 'ipadmini-l'])) {
    let r = null;
    try {
      // 손님(사람 P) + 방장(봇 M) — n=2: M 이 나가면 P 가 방장
      r = await rig(ctx, { kind: 'quiz', n: 2, engine: eng, env: en, tag: `b2${n % 10}`, chat: 8 });
      r.M.emit('lobby.updateSettings', { mode: 'quiz', level: 'intermediate', questionCount: 20 });
      await sleep(700);
      for (const th of themes) {
        await r.P.evaluate(THEME_JS(th));
        await sleep(300);
        const m = JSON.parse(await r.P.evaluate(LEVEL_JS));
        n += 1;
        const bad = [];
        if (m.host) bad.push('손님인데 방장 화면');
        if (after) {
          if (m.btns !== 0 || m.chips !== 0) bad.push(`단추 ${m.btns} · 칩 ${m.chips}`);
          if (m.val !== '중급') bad.push(`글 "${m.val}"`);
          if (m.lvLabel && m.ctLabel && Math.abs(m.lvLabel.l - m.ctLabel.l) > 1) bad.push('이름 칸 세로선');
          if (m.lvVal && m.ctVal && Math.abs(m.lvVal.l - m.ctVal.l) > 1) bad.push(`값 세로선 ${m.lvVal.l}/${m.ctVal.l}`);
          if (m.lvVal && m.ctVal && (m.lvVal.fs !== m.ctVal.fs || m.lvVal.fw !== m.ctVal.fw || m.lvVal.c !== m.ctVal.c)) bad.push('값 꼴 다름');
        } else if (m.chips !== 3) bad.push(`(전) 칩 ${m.chips}`);
        if (m.pageV || m.pageH) bad.push('화면 스크롤');
        if (bad.length) fail += 1;
        const v = (x) => x ? `${x.fs} ${x.fw} ${x.c}` : '-';
        rows.push(`| ${eng} | ${en} | ${th} | 손님 | 단추 ${m.btns} · 칩 ${m.chips} · "${m.val}" | ${m.lvLabel?.l ?? '-'}/${m.ctLabel?.l ?? '-'} · ${m.lvVal?.l ?? '-'}/${m.ctVal?.l ?? '-'} | ${v(m.lvVal)} / ${v(m.ctVal)} | ${m.lvRowH}/${m.ctRowH} | ${m.cardH} · ${m.cardBot} · ${m.chatTop}/${m.chatBot} · ${m.vh} | ${m.pageV ? '세로★' : '0'}/${m.pageH ? '가로★' : '0'} | ${bad.length ? '✗ ' + bad.join(' · ') : '통과'} |`);
        await shot(r.P, sdir(ROOT), `lobby-guest-${th}-${eng}-${en}`);
      }
      await r.P.evaluate(THEME_JS('pastel'));
      // 방장이 바꿈 → 손님 글
      const seen = [];
      for (const lv of ['advanced', 'beginner']) {
        r.M.emit('lobby.updateSettings', { level: lv, questionCount: 20 }); // 서버는 문제 수를 같이 받아야 바꾼다(보낸 것만 바꾸되 문제 수는 늘 검사)
        await r.P.waitFor(`document.querySelector('.settings .level-row')?.textContent.includes('${LV[lv]}')`, 4000).catch(() => false);
        await sleep(300);
        const m = JSON.parse(await r.P.evaluate(LEVEL_JS));
        seen.push([lv, after ? m.val : `칩 on=${await r.P.evaluate("document.querySelector('.settings .level-row .chip.on')?.textContent.trim() ?? ''")}`]);
      }
      const follows = seen.every(([lv, v]) => v.includes(LV[lv]));
      // 방장 나감 → P 가 방장
      r.M.emit('room.leave', {});
      await r.P.waitFor("document.querySelector('.settings:not(.readonly)') !== null", 8000).catch(() => false);
      await sleep(500);
      const h = JSON.parse(await r.P.evaluate(LEVEL_JS));
      const hostOk = h.host && h.btns === 3 && !h.val && !h.pageV && !h.pageH;
      n += 1;
      if (!follows || !hostOk) fail += 1;
      trans.push(`| ${eng} | ${en} | ${seen.map(([lv, v]) => `${LV[lv]} → "${v}"`).join(' · ')} | 방장 ${h.host ? '○' : '×'} · 단추 ${h.btns} · 글 "${h.val}" · 카드 ${h.cardH} · 채팅 ${h.chatTop}/${h.chatBot} · 스크롤 ${h.pageV || h.pageH ? '★' : '0'} | ${follows && hostOk ? '통과' : '✗'} |`);
      await shot(r.P, sdir(ROOT), `lobby-host-pastel-${eng}-${en}`);
    } catch (e) {
      n += 1; fail += 1;
      rows.push(`| ${eng} | ${en} | — | — | 오류 ${String(e.message).split('\n')[0].slice(0, 90)} | | | | | | ✗ |`);
    } finally { await r?.close().catch(() => {}); }
    // 노래 방 손님 [방 설정] 창 — 분류 줄
    let s = null;
    try {
      s = await rig(ctx, { kind: 'quiz', n: 2, engine: eng, env: en, tag: `s${n % 10}`, chat: 2 });
      s.M.emit('lobby.updateSettings', { mode: 'song', questionCount: 5, songCategories: ['kr', 'pop'] });
      await s.P.waitFor("document.querySelector('[data-sum=\"song\"]') !== null", 6000).catch(() => false);
      await s.P.evaluate("document.querySelector('[data-sum=\"song\"]')?.click()");
      await sleep(700);
      const g = JSON.parse(await s.P.evaluate("JSON.stringify({ ro: document.querySelector('.set-sheet [data-song-ro=\"cat\"]')?.textContent.trim() ?? '', chips: document.querySelectorAll('.set-sheet .chip').length, btns: document.querySelectorAll('.set-sheet button[data-song-cat]').length, open: !!document.querySelector('.set-sheet'), pageV: document.scrollingElement.scrollHeight > innerHeight + 1 })"));
      n += 1;
      const ok = !after ? g.open : g.open && g.ro === '한국 · 팝' && g.chips === 0 && g.btns === 0 && !g.pageV; // R151 B-2 통일성: 같은 창의 방식 · 대결도 칩이 아니라 글
      if (!ok) fail += 1;
      song.push(`| ${eng} | ${en} | ${g.open ? `"${g.ro}"` : '창 안 열림'} | ${g.chips} | ${ok ? '통과' : '✗'} |`);
      if (en === 'm360s' || en === 'pc') await shot(s.P, sdir(ROOT), `song-guest-sheet-${eng}-${en}`);
    } catch (e) {
      n += 1; fail += 1;
      song.push(`| ${eng} | ${en} | 오류 ${String(e.message).split('\n')[0].slice(0, 80)} | | ✗ |`);
    } finally { await s?.close().catch(() => {}); }
  }
  rows.unshift(`R151 B-2 손님 대기 방 난이도 줄(${T}) — 칸 ${n} · 걸림 ${fail} · 사진 ${path.relative(ROOT, sdir(ROOT))}/lobby-*`, '');
  writeTable(tdir(ROOT), `${T}-lobby.md`, [...rows, '', '## 전이 — 방장이 바꿈 · 방장 넘어감', '', ...trans, '', '## 같은 꼴(안 고른 것까지 보이는 칩) — 노래 방 손님 [방 설정] 창', '', ...song]);
  console.log(`[r151 lobby] ${T} 칸 ${n} 걸림 ${fail}`);
}

export async function r151Flow(ctx, partArg) {
  const parts = partArg.split(',');
  mkdirSync(tdir(ctx.ROOT), { recursive: true });
  try {
    if (parts.includes('liar')) await partLiar(ctx);
    if (parts.includes('lobby')) await partLobby(ctx);
  } finally {
    await closeAll();
  }
}
