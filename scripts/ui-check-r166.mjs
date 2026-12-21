// =============================================================================
// ★★★ R166 — 찬종 12-22 플레이 피드백(게임 2294~2299)
//   `ui-check --r166=color`  캐치 색 팝업: 글 든 단추가 세로로 꺾이나(PC 7 · 휴대폰 6 · 3테마 · 최근 색 0 · 1 · 4) + 최근 색 쌓임(끄는 동안 · 같은 색)
//   `ui-check --r166=seats`  정원별 참여자 칸(한쪽 칸 수 · 칸 높이 · 열 아래 남는 px) + 자리 이모티콘 크기(그림 · 자리 · 남는 px · 글자 겹침)
//   `ui-check --r166=shots`  1-2 · 3 전후 사진(5명 · 정원 8 · 1920 · 2560)
//   표 tmp/r166/<tag>-*.md · 사진 docs/design/r166/<tag>/
//   R166_TAG(기본 after) · CLIENT_DIST=tmp/r166/dist-before 로 고치기 전 빌드
// =============================================================================
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { rig, goScene } from './ui-check-r143.mjs';
import { longNick } from './ui-check-r145.mjs';
import { THEME_JS } from './ui-check-r157.mjs';
import { shot, writeTable } from './ui-check-pw.mjs';

export const TAG = () => process.env.R166_TAG ?? 'after';
const tdir = (ROOT) => path.join(ROOT, 'tmp', 'r166');
const sdir = (ROOT, sub = '') => path.join(ROOT, 'docs', 'design', 'r166', TAG(), sub);
const listOr = (k, def) => (process.env[k] ? process.env[k].split(',') : def);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const THEMES = ['pastel', 'night', 'office'];

const PCS = [
  ['1280', 1280, 720], ['1536', 1536, 864], ['q150', 1707, 960], ['fhd', 1920, 1080], ['q125', 2048, 1152], ['qhd', 2560, 1440], ['uhd', 3840, 2160],
];
const PHONES = ['m360s', 'm360', 'm390', 'fold-c', 'ipadmini-p', 'ipadmini-l'];

// ─────────────────────────────────────────────────────────────────────────────
// 2. 캐치 색 팝업
// ─────────────────────────────────────────────────────────────────────────────
/** 팝업 안 글 든 단추 · 최근 색 · 팝업 상자 */
const POP_JS = `JSON.stringify((() => {
  const pop = document.querySelector('[data-draw-color-pop]');
  if (!pop) return { pop: false };
  const r = (e) => e.getBoundingClientRect();
  const pr = r(pop);
  const lines = (el) => {
    // 글 조각의 줄 수(세로로 겹치는 글 사각형을 한 줄로 묶음)
    const rg = document.createRange(); rg.selectNodeContents(el);
    const rs = [...rg.getClientRects()].filter((x) => x.width > 0.5 && x.height > 0.5).sort((a, b) => a.top - b.top);
    const out = [];
    for (const x of rs) { const l = out[out.length - 1]; if (l && x.top < l.bottom - 2) { l.bottom = Math.max(l.bottom, x.bottom); } else out.push({ top: x.top, bottom: x.bottom }); }
    return out.length;
  };
  const texty = [...pop.querySelectorAll('button, label')].filter((b) => b.getClientRects().length && (b.innerText || '').trim());
  const tb = texty.map((b) => { const t = b.querySelector('span') ?? b; const lh = parseFloat(getComputedStyle(t).lineHeight) || parseFloat(getComputedStyle(t).fontSize) * 1.3; const br = r(b); return { txt: (b.innerText || '').trim(), w: Math.round(br.width * 10) / 10, h: Math.round(br.height * 10) / 10, lines: lines(t), textH: Math.round(r(t).height * 10) / 10, lh: Math.round(lh * 10) / 10, ws: getComputedStyle(t).whiteSpace }; });
  const recent = [...pop.querySelectorAll('[data-draw-recent]')].map((b) => b.dataset.drawRecent);
  const row = pop.querySelector('.draw-custom');
  const kids = row ? [...row.children].map((c) => r(c)) : [];
  const rowOver = row ? Math.round((Math.max(0, ...kids.map((k) => k.right)) - (r(row).right)) * 10) / 10 : 0;
  const vw = innerWidth, vh = innerHeight;
  return { pop: true, w: Math.round(pr.width * 10) / 10, h: Math.round(pr.height * 10) / 10, inView: pr.left >= -0.5 && pr.top >= -0.5 && pr.right <= vw + 0.5 && pr.bottom <= vh + 0.5, texty: tb, recent, rowOver, popOver: Math.round((pop.scrollWidth - pop.clientWidth) * 10) / 10, sw: document.scrollingElement.scrollWidth - innerWidth, sh: document.scrollingElement.scrollHeight - innerHeight };
})())`;

const openPop = async (P) => {
  if (!(await P.evaluate("!!document.querySelector('[data-draw-color-pop]')"))) await P.evaluate("document.querySelector('[data-draw-color-dot]')?.click()");
  return P.waitFor("document.querySelector('[data-draw-color-pop]') !== null", 3000).catch(() => false);
};
/** 세부 색 창에서 고름 — 끄는 동안 = input 여러 번 · 닫음 = change 한 번 */
const customPick = (P, colors) => P.evaluate(`(() => {
  const el = document.querySelector('[data-draw-custom]'); if (!el) return false;
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  for (const c of ${JSON.stringify(colors)}) { set.call(el, c); el.dispatchEvent(new Event('input', { bubbles: true })); }
  el.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
})()`);

async function colorFlow(ctx) {
  const { ROOT } = ctx;
  const rows = [['기기', '크기', '테마', '최근 색 수', '팝업 w×h', '글 든 단추(글 · w×h · 줄 · ws)', '최근 줄 넘침', '화면 안', '판정']];
  const rec = [['기기', '한 일', '최근 색(뒤)', '판정']];
  let cells = 0, fails = 0;
  const envs = listOr('R166_ENVS', ['pc', ...PHONES]);
  for (const env of envs) {
    let r;
    try {
      r = await rig(ctx, { kind: 'draw', n: 5, engine: 'chromium', env, tag: `c${envs.indexOf(env)}`, chat: 2, nicks: Array.from({ length: 5 }, () => longNick()), pNick: longNick() });
      if (!(await goScene(ctx, r, 'drawer'))) throw new Error('그리는 차례 못 감');
      const P = r.P;
      const sizes = env === 'pc' ? PCS.filter((z) => listOr('R166_SIZES', PCS.map((x) => x[0])).includes(z[0])) : [[env, null, null]];
      const measure = async (nRecent) => {
        for (const [zn, w, h] of sizes) {
          if (w) { await P.pw.setViewportSize({ width: w, height: h }); await sleep(500); }
          for (const th of THEMES) {
            await P.evaluate(THEME_JS(th));
            await sleep(250);
            if (!(await openPop(P))) { rows.push([env, zn, th, nRecent, '팝업 못 엶', '', '', '', '★']); fails += 1; continue; }
            await sleep(350);
            const m = JSON.parse(await P.evaluate(POP_JS));
            const bad = m.texty.filter((t) => t.lines > 1 || t.h > t.lh * 1.6 + 16);
            const ok = bad.length === 0 && m.rowOver <= 0.5 && m.inView && m.popOver <= 0.5 && m.recent.length === nRecent;
            cells += 1;
            if (!ok) fails += 1;
            rows.push([env, zn, th, `${m.recent.length}/${nRecent}`, `${m.w}×${m.h}`, m.texty.map((t) => `${t.txt} ${t.w}×${t.h} ${t.lines}줄 ${t.ws}`).join(' · '), m.rowOver, m.inView ? '○' : '★×', ok ? 'OK' : '★꺾임/넘침']);
            if (!ok || (th === 'pastel' && (zn === 'qhd' || zn === 'fhd' || !w))) await shot(P, sdir(ROOT, 'color'), `${env}-${zn}-${th}-r${nRecent}${ok ? '' : '-bad'}`);
          }
        }
      };
      await measure(0);
      await openPop(P); await customPick(P, ['#123456']); await sleep(200);
      await measure(1);
      await openPop(P); await customPick(P, ['#654321']); await sleep(150);
      await openPop(P); await customPick(P, ['#a0b0c0']); await sleep(150);
      await openPop(P); await customPick(P, ['#c08040']); await sleep(150);
      await measure(4);
      // 2-2 쌓임 — 한 PC 페이지에서만(휴대폰도 같은 부품)
      if (env === 'pc' || env === 'm360') {
        const recNow = async () => JSON.parse(await P.evaluate(POP_JS)).recent ?? [];
        await openPop(P);
        const before = await recNow();
        // 끄는 동안 지나간 색 12개 → 닫으며 마지막 하나
        await customPick(P, Array.from({ length: 12 }, (_, i) => `#3a7b${(0xd0 + i).toString(16)}`));
        await sleep(200); await openPop(P);
        const a1 = await recNow();
        const drag = a1.filter((c) => !before.includes(c)).length;
        rec.push([env, '세부 색 창에서 끌며 지나간 색 12 → 닫음', a1.join(' '), drag <= 1 ? 'OK(하나)' : `★${drag}개 쌓임`]);
        if (drag > 1) fails += 1;
        // 같은 색 거듭(대소문자 · #rgb 꼴)
        for (const c of ['#AABBCC', '#aabbcc', '#ABC', '#aabbcc']) { await openPop(P); await customPick(P, [c]); await sleep(150); }
        await openPop(P);
        const a2 = await recNow();
        const same = a2.filter((c) => c.toLowerCase() === '#aabbcc').length;
        const dist = new Set(a2.map((c) => c.toLowerCase())).size === a2.length;
        rec.push([env, '같은 색 넷(#AABBCC · #aabbcc · #ABC · #aabbcc)', a2.join(' '), same === 1 && dist && a2[0] === '#aabbcc' ? 'OK(하나 · 맨 앞)' : `★같은 색 ${same}`]);
        if (!(same === 1 && dist)) fails += 1;
        // 최근 칸 누름 = 맨 앞으로(겹침 없음)
        await P.evaluate("(() => { const b = [...document.querySelectorAll('[data-draw-recent]')].at(-1); b?.click(); })()");
        await sleep(150); await openPop(P);
        const a3 = await recNow();
        rec.push([env, '최근 맨 뒤 칸 누름', a3.join(' '), new Set(a3).size === a3.length && a3[0] === a2.at(-1) ? 'OK(맨 앞으로)' : '★']);
        // 팔레트 색은 안 쌓임
        await P.evaluate("document.querySelector('[data-draw-color]')?.click()");
        await sleep(150); await openPop(P);
        const a4 = await recNow();
        rec.push([env, '팔레트 12색 하나 고름', a4.join(' '), a4.join() === a3.join() ? 'OK(그대로)' : '★']);
        // 그 색으로 그림 → 하나(세부 색 창을 닫지 않고 그림 — change 없이 input 만)
        await P.evaluate(`(() => { const el = document.querySelector('[data-draw-custom]'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, '#0f8f6f'); el.dispatchEvent(new Event('input', { bubbles: true })); })()`);
        await P.evaluate("document.querySelector('[data-draw-color-dot]')?.click()");
        await sleep(200);
        const cv = await P.evaluate("JSON.stringify((() => { const c = document.querySelector('[data-draw-canvas]'); const b = c.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; })())").then(JSON.parse);
        await P.pw.mouse.move(cv.x, cv.y); await P.pw.mouse.down(); await P.pw.mouse.move(cv.x + 40, cv.y + 10, { steps: 5 }); await P.pw.mouse.up();
        await sleep(200); await openPop(P);
        const a5 = await recNow();
        rec.push([env, '세부 색 고르고(닫기 전) 그 색으로 그림', a5.join(' '), a5[0] === '#0f8f6f' && new Set(a5).size === a5.length ? 'OK(그린 색 하나)' : '★']);
      }
    } catch (e) {
      rows.push([env, '오류', String(e.message).slice(0, 120)]);
      fails += 1;
    } finally { await r?.close().catch(() => {}); }
  }
  writeTable(tdir(ROOT), `${TAG()}-color.md`, [`잰 칸 ${cells} · 걸림 ${fails}`, '', ...rows.map((x) => `| ${x.join(' | ')} |`), '', '## 최근 색(2-2)', '', ...rec.map((x) => `| ${x.join(' | ')} |`)]);
  console.log(`[r166 color] 잰 칸 ${cells} · 걸림 ${fails}`);
}

// ─────────────────────────────────────────────────────────────────────────────
// 1-2 · 3. 정원별 참여자 칸 · 자리 이모티콘 크기
// ─────────────────────────────────────────────────────────────────────────────
const SEATS_JS = `JSON.stringify((() => {
  const r = (e) => e.getBoundingClientRect();
  const side = (sel) => {
    const col = document.querySelector(sel); if (!col || !col.getClientRects().length) return null;
    const cr = r(col);
    const cards = [...col.querySelectorAll(':scope > .seat-card')].filter((c) => c.getClientRects().length);
    const hs = cards.map((c) => Math.round(r(c).height * 10) / 10);
    const last = cards.length ? r(cards[cards.length - 1]).bottom : cr.top;
    return { n: cards.length, colH: Math.round(cr.height), h: hs, minH: Math.min(...hs), maxH: Math.max(...hs), left: Math.round((cr.bottom - last) * 10) / 10 };
  };
  const mine = document.querySelector('.seat-card.mine');
  let emo = null;
  if (mine) {
    const slot = mine.querySelector('.seat-emoji');
    const img = mine.querySelector('.seat-emoji-pop img, .seat-emoji-pop .emoji, .seat-emoji-pop svg, .seat-emoji-pop');
    const sr = slot ? r(slot) : null, ir = img ? r(img) : null, cr = r(mine);
    const texts = [...mine.querySelectorAll('.seat-top, .seat-badges, .seat-rate, .seat-score, .seat-nick, .crown')].filter((e) => e.getClientRects().length).map(r);
    const hit = ir ? texts.some((t) => !(ir.right <= t.left + 0.5 || ir.left >= t.right - 0.5 || ir.bottom <= t.top + 0.5 || ir.top >= t.bottom - 0.5)) : false;
    const pop = mine.querySelector('.seat-emoji-pop');
    emo = { cardH: Math.round(cr.height * 10) / 10, cardW: Math.round(cr.width), slotH: sr ? Math.round(sr.height * 10) / 10 : null, slotW: sr ? Math.round(sr.width) : null, img: pop && ir ? Math.round(Math.min(ir.width, ir.height) * 10) / 10 : 0, leftH: sr && ir && pop ? Math.round((sr.height - ir.height) * 10) / 10 : null, leftW: sr && ir && pop ? Math.round((sr.width - ir.width) * 10) / 10 : null, hit, clipB: ir ? Math.round(Math.max(0, ir.bottom - cr.bottom + 1) * 10) / 10 : 0 };
  }
  const se = document.scrollingElement;
  return { L: side('.seats-left'), R: side('.seats-right'), emo, sh: se.scrollHeight - innerHeight, sw: se.scrollWidth - innerWidth };
})())`;

const SEAT_SCENES = { lobby: 'lobby', quiz: 'quiz', liar: 'liar-me', draw: 'guesser' };
async function pressAlt(P, k) {
  await P.pw.evaluate("document.querySelector('[data-chat-input]')?.focus()");
  await P.pw.keyboard.press(`Alt+${k}`);
}

async function seatsFlow(ctx) {
  const { ROOT } = ctx;
  const rows = [['정원', '인원', '장면', '크기', '왼쪽 칸 수', '오른쪽 칸 수', '칸 높이', '열 높이', '열 아래 남는 px(왼/오)', '내 칸 h×w', '이모티콘 자리 h', '그림 px', '자리 남는 h / w', '글자 겹침', '스크롤', '판정']];
  let cells = 0, fails = 0;
  const confs = listOr('R166_CONFS', ['2:2', '4:4', '6:5', '8:2', '8:5', '8:8', '10:10']).map((x) => x.split(':').map(Number));
  const scenes = listOr('R166_SCENES', Object.keys(SEAT_SCENES));
  const sizes = [['1280', 1280, 720], ['1536', 1536, 864], ['fhd', 1920, 1080], ['qhd', 2560, 1440]].filter((z) => listOr('R166_SIZES', ['1280', '1536', 'fhd', 'qhd']).includes(z[0]));
  const th = process.env.R166_THEME ?? 'pastel';
  for (const [cap, n] of confs) for (const scn of scenes) {
    if (scn === 'liar' && n < 3) { rows.push([cap, n, scn, '-', '-', '-', '-', '-', '-', '-', '-', '-', '-', '-', '-', '해당 없음(라이어 3명 이상)']); continue; }
    let r;
    try {
      r = await rig(ctx, { kind: scn === 'draw' ? 'draw' : scn === 'liar' ? 'liar' : 'quiz', n, engine: 'chromium', env: 'pc', tag: `s${cap % 10}${n % 10}${scn[0]}`, chat: 3, nicks: Array.from({ length: n }, () => longNick()), pNick: longNick() });
      r.M.emit('room.updateAccess', { maxPlayers: cap });
      await sleep(400);
      if (!(await goScene(ctx, r, SEAT_SCENES[scn]))) throw new Error('장면 못 감');
      const P = r.P;
      await P.evaluate(THEME_JS(th));
      for (const [zn, w, h] of sizes) {
        await P.pw.setViewportSize({ width: w, height: h });
        await sleep(700);
        await pressAlt(P, '1');
        await sleep(900); // 튀어 오름(650ms) 끝난 뒤
        const m = JSON.parse(await P.evaluate(SEATS_JS));
        const half = Math.ceil(cap / 2);
        const L = m.L ?? {}, R = m.R ?? {};
        const e = m.emo ?? {};
        const okN = L.n === half && R.n === cap - half ? true : L.n === half && R.n === half; // 홀수 정원은 오른쪽이 하나 적다(빈 자리 없음)
        // 정원 2 · 4 = 줄 수 바닥 3(Lobby SEAT_ROWS_MIN) — 남는 줄(칸 + 틈 8)만큼 열 아래가 빔이 맞는 꼴 · 고치기 전 빌드(5줄)는 그대로 걸림
        const want = TAG() === 'before' ? 0 : Math.max(0, 3 - half) * ((L.maxH ?? 0) + 8);
        const okFill = Math.abs((L.left ?? 99) - want) <= 1 && Math.abs((R.left ?? 99) - want) <= 1;
        const ok = okN && okFill && !e.hit && (e.clipB ?? 0) <= 0.5 && m.sh <= 0 && m.sw <= 0 && (e.img ?? 0) >= 24;
        cells += 1;
        if (!ok) fails += 1;
        rows.push([cap, n, scn, zn, L.n, R.n, `${L.minH}~${L.maxH}`, L.colH, `${L.left} / ${R.left}`, `${e.cardH}×${e.cardW}`, e.slotH, e.img, `${e.leftH} / ${e.leftW}`, e.hit ? '★겹침' : '0', `${m.sh}/${m.sw}`, ok ? 'OK' : `★${!okN ? '칸 수 ' : ''}${!okFill ? '아래 남음 ' : ''}${e.hit ? '겹침 ' : ''}${(e.img ?? 0) < 24 ? '그림 작음 ' : ''}`]);
        if ((process.env.R166_SHOT === '1' || (n === 5 && cap === 8)) && (zn === 'fhd' || zn === 'qhd' || zn === '1280')) await shot(P, sdir(ROOT, 'seats'), `cap${cap}-n${n}-${scn}-${zn}-${th}`);
        await sleep(2600); // 이모티콘이 사라진 뒤 다음 크기
      }
    } catch (err) {
      rows.push([cap, n, scn, '오류', String(err.message).slice(0, 120)]);
      fails += 1;
    } finally { await r?.close().catch(() => {}); }
  }
  writeTable(tdir(ROOT), `${TAG()}-seats-${th}.md`, [`잰 칸 ${cells} · 걸림 ${fails}`, '', ...rows.map((x) => `| ${x.join(' | ')} |`)]);
  console.log(`[r166 seats] 잰 칸 ${cells} · 걸림 ${fails}`);
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. 1280 결과 화면 흔들림(R165 다음 판에 1) — 가만히 둔 채 80ms 마다 결과 카드 · 맞춤 값 · 반 줄 칸
// ─────────────────────────────────────────────────────────────────────────────
const FL_JS = `JSON.stringify((() => {
  const room = document.querySelector('.room'); const rc = document.querySelector('.result-card'); const chat = document.querySelector('.center > .chat-card');
  const half = [...document.querySelectorAll('[data-fit-half]')].map((e) => ({ k: e.className.split(' ')[0], mh: e.style.maxHeight, mb: e.style.marginBottom, ch: e.clientHeight, sh: e.scrollHeight }));
  return { rc: rc ? Math.round(rc.getBoundingClientRect().height * 10) / 10 : null, chat: chat ? Math.round(chat.getBoundingClientRect().height * 10) / 10 : null, tight: room?.classList.contains('fit-tight') ? 1 : 0, cut: room?.dataset.fitCut, lines: room?.dataset.fitLines, over: room?.dataset.fitOver, half };
})())`;
async function flickerFlow(ctx) {
  const { ROOT } = ctx;
  const out = [];
  const ns = listOr('R166_FL_N', ['6', '10']).map(Number);
  const sizes = listOr('R166_FL_SIZES', ['1280x720', '1536x864']).map((x) => x.split('x').map(Number));
  for (const n of ns) for (const th of listOr('R166_FL_THEMES', ['pastel'])) {
    let r;
    try {
      r = await rig(ctx, { kind: 'quiz', n, engine: 'chromium', env: 'pc', tag: `f${n % 10}`, chat: 8, nicks: Array.from({ length: n }, () => longNick()), pNick: longNick() });
      if (!(await goScene(ctx, r, 'quiz'))) throw new Error('퀴즈 못 감');
      await sleep(600);
      r.M.emit('host.forceEnd', {});
      if (!(await r.P.waitFor("document.querySelector('.room')?.dataset.state === 'GAME_RESULT'", 10000))) throw new Error('결과 못 감');
      await r.P.evaluate(THEME_JS(th));
      for (const [w, h] of sizes) {
        await r.P.pw.setViewportSize({ width: w, height: h });
        await sleep(1500);
        const seq = [];
        const t0 = Date.now();
        while (Date.now() - t0 < 4000) { seq.push(JSON.parse(await r.P.evaluate(FL_JS))); await sleep(80); }
        const hs = [...new Set(seq.map((x) => x.rc))];
        out.push(`## ${n}명 ${th} ${w}×${h} — 결과 카드 높이 ${hs.length}가지: ${hs.join(' / ')}`);
        let last = '';
        for (const x of seq) { const k = JSON.stringify(x); if (k !== last) out.push('- ' + k); last = k; }
      }
    } catch (e) { out.push(`## ${n}명 오류 ${e.message}`); } finally { await r?.close().catch(() => {}); }
  }
  writeTable(tdir(ROOT), `${TAG()}-flicker.md`, out);
  console.log(out.filter((l) => l.startsWith('##')).join('\n'));
}

// 3. 휴대폰 · 아이패드 참여자 줄은 안 바뀜 — 같은 장면 · 같은 크기에서 칸 좌표를 적어 두고(전 · 후 빌드) 견줌
const MOB_JS = `JSON.stringify([...document.querySelectorAll('.seat-card, .seats, .room-head, .stage, .center, .center-main > *, .chat-card, .chat-log, .chat-foot, .lobby-card, .question-card')].filter((e) => e.getClientRects().length).map((e) => { const r = e.getBoundingClientRect(); return [e.className.split(' ').slice(0, 2).join('.'), Math.round(r.left * 10) / 10, Math.round(r.top * 10) / 10, Math.round(r.width * 10) / 10, Math.round(r.height * 10) / 10]; }))`;
async function mobFlow(ctx) {
  const { ROOT } = ctx;
  const out = {};
  for (const env of listOr('R166_MOB_ENVS', PHONES)) for (const scn of ['lobby', 'quiz']) {
    let r;
    try {
      r = await rig(ctx, { kind: 'quiz', n: 5, engine: 'chromium', env, tag: `m${PHONES.indexOf(env)}${scn[0]}`, chat: 2, nicks: Array.from({ length: 5 }, (_, i) => `칸${TAG() === 'before' ? '가' : '나'}${PHONES.indexOf(env)}${scn[0]}${i}`), pNick: `칸${TAG() === 'before' ? '가' : '나'}${PHONES.indexOf(env)}${scn[0]}p` });
      r.M.emit('room.updateAccess', { maxPlayers: 8 });
      await sleep(400);
      if (!(await goScene(ctx, r, scn))) throw new Error('장면 못 감');
      await sleep(900);
      out[`${env}/${scn}`] = JSON.parse(await r.P.evaluate(MOB_JS));
    } catch (e) { out[`${env}/${scn}`] = `오류 ${e.message}`; } finally { await r?.close().catch(() => {}); }
  }
  writeTable(tdir(ROOT), `${TAG()}-mob.json`, [JSON.stringify(out, null, 1)]);
}

export async function r166Flow(ctx, partArg) {
  const parts = partArg.split(',');
  mkdirSync(tdir(ctx.ROOT), { recursive: true });
  if (parts.includes('color')) await colorFlow(ctx);
  if (parts.includes('seats')) await seatsFlow(ctx);
  if (parts.includes('flicker')) await flickerFlow(ctx);
  if (parts.includes('mob')) await mobFlow(ctx);
}
