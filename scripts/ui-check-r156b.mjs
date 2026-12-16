// =============================================================================
// ★★★ R156 B — 휴대폰 라이어 설명 단계: 키보드가 떠 있어도 참가자 표 전부(찬종 12-16 고름)
//   `ui-check --r156=b` · R156_TAG=before|after · R143_ENGINE · R156_N=3,4,6,7,10 · R156_ROLES=citizen,liar,spec · R156_CONTENT=full,mix
//   한 방(엔진 × 인원 × 역할 × 내용)에서 판을 두 바퀴 끝까지 걸어가며, 차례가 바뀔 때마다 네 크기(아이폰 SE 360×600 · 갤럭시 S25 360×640 · 아이폰 390×844 · 폴드 접은 344×882)
//   × 키보드 있음/없음으로 잰다(창 크기만 바꿈 — 같은 판 · 같은 내용). 사람(검사 페이지)은 늘 첫 차례(liar.testFirstSpeaker) → 1바퀴 첫 칸 = 설명 0개 · 2바퀴 첫 칸 = 전원 설명.
//   내용: full = 모두 40자 · mix = 차례 번호 % 3 → 40자 / 짧은 글 / 미제출. 닉네임 = 한글 10자(가장긴닉네임열글XY — 같은 길이).
//   표 tmp/r156/<tag>-b<suffix>.md · 잰 값 tmp/r156/<tag>-b<suffix>.json(전후 좌표 비교 — tmp/r156/cmp-b.mjs) · 사진 docs/design/r156/look/<tag>/b-*
// =============================================================================
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { ENVS, kb, openPage, shot, signUpApi, writeTable } from './ui-check-pw.mjs';
import { engines } from './ui-check-r143.mjs';
import { sockBot } from './ui-check-r139.mjs';
import { measure } from './ui-check-r146.mjs';
import { HALF_JS } from './ui-check-r147.mjs';

const TAG = () => process.env.R156_TAG ?? 'after';
const tdir = (ROOT) => path.join(ROOT, 'tmp', 'r156');
const sdir = (ROOT) => path.join(ROOT, 'docs', 'design', 'r156', 'look', TAG());
const SUF = () => (process.env.R156_SUFFIX ? `-${process.env.R156_SUFFIX}` : '');
const listOr = (k, def) => (process.env[k] ? process.env[k].split(',') : def);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// ★ 끝 4자리(Date.now 36진)는 28분마다 돌아 같은 실행 안에서 계정 이름이 겹쳤다(가입 409 · 앞 창 before 표 미측정 3) → 차례 번호 + 무작위
let stampN = 0;
const stamp = () => { stampN += 1; return `${stampN.toString(36)}${Math.random().toString(36).slice(2, 5)}`; };
// ★ 방 하나가 응답 없는 약속에 걸려 실행 전체가 몇 시간 멈췄다(앞 창 before chromium-7 · 10) → 방 하나에 시간 제한
const ROOM_MS = 14 * 60 * 1000;
const within = (p, ms, what) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(`${what} 시간 넘음`)), ms).unref?.())]);

const ALL_SIZES = [
  { n: 'm360s', w: 360, h: 600, k: ENVS.m360s.kb },
  { n: 'm360', w: 360, h: 640, k: ENVS.m360.kb },
  { n: 'm390', w: 390, h: 844, k: ENVS.m390.kb },
  { n: 'fold-c', w: 344, h: 882, k: ENVS['fold-c'].kb },
];
export const SIZES = process.env.R156_SIZES ? ALL_SIZES.filter((x) => process.env.R156_SIZES.split(',').includes(x.n)) : ALL_SIZES;
// 40자 설명(SAY_MAX_CHARS) · 짧은 설명
export const S40 = '빨갛고 둥근데 여름에 시원하게 잘라 먹는 과일이고 씨가 많아서 뱉어야 해요'.padEnd(40, '요').slice(0, 40);
const SHORT = '달아요';
const HANGUL = '가나다라마바사아자차카타파하';
let nickN = 0;
// ★ 옛 꼴은 끝 두 글자(196가지)를 시각으로 골라 한 실행 안에서 닉네임이 겹쳤다(가입 409 — 앞 창 · 이 창 before 표 미측정) → 한글 10자 그대로 · 끝 세 글자를 차례로(2,744가지 · 시작은 무작위)
const NICK0 = Math.floor(Math.random() * 2744);
const nick10 = () => { const L = HANGUL.length; const t = (NICK0 + nickN) % (L * L * L); nickN += 1; return `가장긴닉네임열${HANGUL[Math.floor(t / (L * L))]}${HANGUL[Math.floor(t / L) % L]}${HANGUL[t % L]}`; };
const THEME_JS = (th) => `(() => { try { localStorage.setItem('qw.theme.v1', '${th}'); } catch {} document.documentElement.dataset.theme = '${th}'; window.dispatchEvent(new CustomEvent('qw:theme', { detail: '${th}' })); return document.documentElement.dataset.theme; })()`;

// 표 · 채팅 · 머리 · 띠 · 입력칸 잼(좌표는 소수 한 자리)
const B_JS = `JSON.stringify((() => {
  const vis = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden';
  const bx = (e) => { if (!vis(e)) return null; const r = e.getBoundingClientRect(); return [Math.round(r.left * 10) / 10, Math.round(r.top * 10) / 10, Math.round(r.width * 10) / 10, Math.round(r.height * 10) / 10]; };
  const card = document.querySelector('.center-main > .liar-card');
  const ol = document.querySelector('.liar-card .liar-table');
  if (!card || !ol) return { ok: false, phase: document.querySelector('[data-liar-phase]')?.dataset.liarPhase ?? null };
  const lis = [...ol.children];
  const hidden = lis.filter((li) => getComputedStyle(li).display === 'none').length;
  const or = ol.getBoundingClientRect();
  const top = or.top + ol.clientTop, bot = top + ol.clientHeight;
  // 줄 = 세로 자리가 같은 칸 묶음(두 열 격자 — 한 줄에 둘)
  const lines = [];
  for (const li of lis) { if (!vis(li)) continue; const r = li.getBoundingClientRect(); const l = lines.find((x) => Math.abs(x.t - r.top) < 2); if (l) l.b = Math.max(l.b, r.bottom); else lines.push({ t: r.top, b: r.bottom }); }
  const full = lines.filter((l) => l.t >= top - 1 && l.b <= bot + 1).length;
  const part = lines.filter((l) => !(l.t >= top - 1 && l.b <= bot + 1) && l.b > top + 1 && l.t < bot - 1).length;
  const turnLi = ol.querySelector('.liar-cell.turn')?.closest('li') ?? null;
  const tr = turnLi && vis(turnLi) ? turnLi.getBoundingClientRect() : null;
  const turnFull = tr ? tr.top >= top - 1 && tr.bottom <= bot + 1 : null;
  const vv = visualViewport;
  const inp = document.querySelector('[data-chat-input]');
  const ir = inp && vis(inp) ? inp.getBoundingClientRect() : null;
  const se = document.scrollingElement;
  return {
    ok: true,
    phase: document.querySelector('[data-liar-phase]')?.dataset.liarPhase ?? null,
    myTurn: !!document.querySelector('[data-liar-chat-mode="say"]'),
    kbOpen: document.documentElement.classList.contains('kb-open'), fit: !!document.querySelector('.room.kb-fit'),
    rows: lis.length, hidden, lines: lines.length, full, part,
    tableH: Math.round(ol.clientHeight), scroll: Math.max(0, ol.scrollHeight - ol.clientHeight), scrollTop: Math.round(ol.scrollTop),
    turn: !!turnLi, turnFull, fadeB: ol.dataset.fadeBottom === '1', fadeT: ol.dataset.fadeTop === '1',
    many: ol.classList.contains('many'),
    inputIn: ir ? ir.top >= vv.offsetTop - 1 && ir.bottom <= vv.offsetTop + vv.height + 1 : false,
    pageV: Math.max(0, se.scrollHeight - innerHeight), pageH: Math.max(0, se.scrollWidth - innerWidth), winY: Math.round(scrollY),
    box: {
      head: bx(card.querySelector('.liar-head')), band: bx(card.querySelector('.liar-band')), card: bx(card), table: bx(ol),
      chat: bx(document.querySelector('.chat-card:not([hidden])')), input: bx(inp), roomHead: bx(document.querySelector('.room-head')),
      // 채팅 칸 안쪽(여백 · 자식 칸 · 넘침) — 입력칸 자리가 달라질 때 까닭을 본다
      chatIn: (() => { const c = document.querySelector('.chat-card:not([hidden])'); if (!c) return null; const cs = getComputedStyle(c); return { pt: cs.paddingTop, pb: cs.paddingBottom, gap: cs.rowGap, ch: c.clientHeight, sh: c.scrollHeight, flex: cs.flex, minH: cs.minHeight, kids: [...c.children].filter(vis).map((k) => [k.className.split(' ')[0], bx(k)]) }; })(),
      cells: lis.map((li) => bx(li)),
    },
  };
})())`;

async function sizeKb(P, s, kbOn) {
  await kb(P, 0, 0);
  const vp = P.pw.viewportSize();
  if (vp.width !== s.w || vp.height !== s.h) await P.pw.setViewportSize({ width: s.w, height: s.h });
  await sleep(250);
  if (kbOn) {
    await P.pw.evaluate("(() => { const i = document.querySelector('[data-chat-input]'); if (i && !i.disabled) i.focus(); })()");
    await sleep(100);
    await kb(P, s.k);
  } else {
    await P.pw.evaluate('document.activeElement?.blur()');
  }
  await sleep(500);
}

/** 방 차림 — citizen · liar = 사람이 참가자 · spec = 판이 시작된 뒤 들어온 구경꾼 */
async function setup(ctx, { eng, N, role }) {
  const { BASE, ACCOUNT_PREFIX } = ctx;
  const st = stamp();
  const M = await sockBot(ctx, `b6m${st}`, nick10());
  const room = await within(new Promise((r) => { M.once('room.state', (s) => r(s.room)); M.emit('room.create', { title: 'R156 B', kind: 'liar', maxPlayers: 10 }); }), 15000, '방 만들기');
  const bots = [M];
  // ★ 구경꾼도 방 정원(10)에 든다(registry room_full) → 구경꾼 10명 = 참가 9 + 구경꾼 1
  const nb = role === 'spec' ? Math.min(N - 1, 8) : N - 2;
  for (let i = 0; i < nb; i += 1) { const b = await sockBot(ctx, `b6${i}${st}`, nick10()); b.emit('room.join', { roomId: room.code }); bots.push(b); await sleep(60); }
  for (const b of bots) b.on('liar.state', (p) => (b.lv = p?.liar));
  const P = await openPage(eng, 'm360', `r156b-${eng}`, { base: BASE });
  await signUpApi(P, BASE, `${ACCOUNT_PREFIX}_b6h${st}`.toLowerCase(), nick10());
  // ★ 판 중에 들어오는 구경꾼은 가끔 첫 시도에 방 화면이 안 떴다(10명 · 3명 spec 미측정) → 한 번 더
  const go = async () => { for (let k = 0; k < 2; k += 1) { await P.goto(`${BASE}/r/${room.code}`); if (await P.waitFor("document.querySelector('.stage') !== null", 12000)) { await sleep(400); return; } } throw new Error('방에 못 들어감'); };
  if (role !== 'spec') await go();
  const hId = role !== 'spec' ? await P.evaluate("fetch('/api/auth/me').then((r) => r.json()).then((j) => j?.account?.accountId ?? null)") : null;
  for (let i = 0; i < 8; i += 1) { bots[1 + (i % (bots.length - 1))].emit('chat.send', { text: `채팅 ${i + 1} 라이어 표 확인`, epoch: null }); await sleep(60); }
  M.emit('lobby.updateSettings', { questionCount: 5, mode: 'liar', minigameRounds: 2, liarMode: 'basic', liarLaps: 2 });
  await sleep(400);
  M.emit('game.start', {});
  // ★ 검사 지정(라이어 · 첫 차례)은 방이 LIAR 일 때만 받는다(allowedStates) — 옛 300ms 뒤 보내기는 판이 열리기 전이라 먹히지 않았다(앞 창 표: 사람이 1번째가 아님)
  { const t0 = Date.now(); while (!M.lv && Date.now() - t0 < 8000) await sleep(100); }
  const liar = role === 'liar' ? hId : bots.at(-1).snap?.me?.accountId;
  M.emit('liar.testNextLiar', { target: liar });
  M.emit('liar.testFirstSpeaker', { target: role === 'spec' ? bots[1].snap?.me?.accountId : hId });
  if (role === 'spec') await go();
  if (!(await P.waitFor("document.querySelector('.liar-card') !== null", 15000))) throw new Error('라이어 판 안 열림');
  return { M, bots, P, hId, close: async () => { for (const b of bots) b.close(); await P.close(); } };
}

export async function partB(ctx) {
  const { ROOT } = ctx;
  const T = TAG();
  const Ns = listOr('R156_N', ['3', '4', '6', '7', '10']).map(Number);
  const roles = listOr('R156_ROLES', ['citizen', 'liar', 'spec']);
  const contents = listOr('R156_CONTENT', ['full', 'mix']);
  const photoOn = (process.env.R156_PHOTO ?? '1') === '1';
  const rows = ['| 엔진 | 인원 | 역할 | 내용 | 바퀴 · 차례(번째) | 크기 | 키보드 | 칸(보임/전체) | 표 높이 · 온 줄/줄 · 걸친 줄 | 표 안 스크롤(양 · 자리) | 흐림 아래/위 | 채팅 기록(높이 · 온 줄) | 지금 차례 칸 온전 | 화면 스크롤 | 걸린 것 |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|'];
  const data = [];
  let n = 0, fail = 0, unm = 0;
  for (const eng of engines()) for (const N of Ns) for (const role of roles) for (const content of contents) {
    let R = null;
    let expect = N * 2;
    try {
      await within((async () => {
      R = await setup(ctx, { eng, N, role });
      const { M, bots, P, hId } = R;
      const seen = new Set();
      const until = Date.now() + 8 * 60 * 1000;
      while (Date.now() < until) {
        const v = M.lv;
        if (!v) { await sleep(200); continue; }
        if (v.phase === 'assign' || v.phase === 'spotlight') { M.emit('liar.testStep', {}); await sleep(500); continue; }
        if (v.phase !== 'describe') break;
        expect = v.order.length * 2; // 봇 하나가 못 들어오면 순서가 N 보다 짧다(앞 창 표 "18/20" 미측정 — 실제로는 다 걸었음)
        const idx = v.order.indexOf(v.turn);
        const key = `${v.lap}:${idx}`;
        if (!seen.has(key)) {
          seen.add(key);
          // 화면이 같은 차례를 그릴 때까지
          await P.waitFor(`document.querySelector('.liar-cell.turn')?.dataset.liarCell === ${JSON.stringify(v.turn)}`, 8000);
          await sleep(v.turn === hId ? 1900 : 700); // "내 차례!" 가운데 알림(1.5초)이 걷힌 뒤
          const me = v.turn === hId;
          for (const s of SIZES) for (const kbOn of [true, false]) {
            await sizeKb(P, s, kbOn);
            const B = JSON.parse(await P.evaluate(B_JS));
            const H = JSON.parse(await P.evaluate(HALF_JS));
            const bad = [];
            if (!B.ok) bad.push(`표 없음(${B.phase})`);
            else {
              if (B.hidden) bad.push(`지운 칸 ${B.hidden}`);
              if (B.full < Math.min(2, B.lines)) bad.push(`온 줄 ${B.full}(<2)`);
              if (!B.turnFull) bad.push('지금 차례 칸 온전 ✗');
              if (B.pageV || B.pageH || B.winY) bad.push(`화면 스크롤 ${B.pageV}/${B.pageH}/${B.winY}`);
              if (kbOn && !B.inputIn) bad.push('입력칸 안 보임');
              if (T !== 'before' && B.scroll > 1 && B.scrollTop + B.tableH < B.tableH + B.scroll - 1 && !B.fadeB) bad.push('아래 더 있는데 흐림 없음');
            }
            const mm = await measure(P, kbOn);
            const other = mm.bad.filter((b) => !/^스크롤 /.test(b));
            bad.push(...other);
            n += 1;
            if (bad.length) fail += 1;
            const cell = { eng, N, role, content, lap: v.lap, idx, me, size: s.n, kb: kbOn, ...B, chatH: H.h ?? 0, chatFull: H.full ?? 0, chatHalf: H.half ?? 0, bad };
            data.push(cell);
            rows.push(`| ${eng} | ${N} | ${role} | ${content} | ${v.lap} · ${idx + 1}${me ? '(나)' : ''} | ${s.n} | ${kbOn ? '○' : '×'} | ${B.ok ? `${B.rows - B.hidden}/${B.rows}` : '-'} | ${B.ok ? `${B.tableH} · ${B.full}/${B.lines} · ${B.part}` : '-'} | ${B.ok ? `${B.scroll} · ${B.scrollTop}` : '-'} | ${B.fadeB ? '○' : '×'}/${B.fadeT ? '○' : '×'} | ${H.log ? `${H.h} · ${H.full}${H.half ? ' 반' + H.half : ''}` : '없음'} | ${B.turnFull ? '○' : '✗'} | ${B.pageV}/${B.pageH} | ${bad.join(' · ') || '통과'} |`);
            // 사진 — 시민 · 전원 40자 · 4 · 7 · 10명 · 2바퀴 첫 칸(나) · 2바퀴 둘째 칸(남) · chromium
            // ★ 사람 자리를 찾아 고름(첫 차례 지정이 안 먹혀도 내 차례 · 내 다음 차례가 찍히게)
            const hIdx = v.order.indexOf(hId);
            const pick = photoOn && eng === 'chromium' && role === 'citizen' && content === 'full' && [4, 7, 10].includes(N) && v.lap === 2 && (idx === hIdx || idx === (hIdx + 1) % v.order.length);
            if (pick) {
              await P.evaluate(`(() => { document.querySelectorAll('.liar-table .liar-cell-nick').forEach((e, i) => { if (e.firstChild && e.firstChild.nodeType === 3) e.firstChild.data = '시험닉네임열글자' + String.fromCharCode(0xAC00 + i * 588) + '나'; }); })()`);
              await shot(P, sdir(ROOT), `b-${s.n}-${kbOn ? 'kb' : 'nokb'}-${N}-${me ? 'me' : 'other'}`);
            }
          }
          // 세 테마 — 대표 크기 둘(SE · 390) · 키보드 · 시민 전원 40자 4 · 10명 · 2바퀴 첫 칸(나)
          if (role === 'citizen' && content === 'full' && [4, 10].includes(N) && v.lap === 2 && me) {
            for (const th of ['pastel', 'night', 'office']) {
              await P.evaluate(THEME_JS(th));
              for (const s of SIZES.filter((x) => x.n === 'm360s' || x.n === 'm390')) {
                await sizeKb(P, s, true);
                const B = JSON.parse(await P.evaluate(B_JS));
                const bad = [];
                if (B.hidden) bad.push(`지운 칸 ${B.hidden}`);
                if (B.full < Math.min(2, B.lines)) bad.push(`온 줄 ${B.full}`);
                if (!B.turnFull) bad.push('지금 차례 칸 ✗');
                if (B.pageV || B.pageH) bad.push('화면 스크롤');
                n += 1;
                if (bad.length) fail += 1;
                data.push({ eng, N, role, content, lap: v.lap, idx, me: true, size: s.n, kb: true, theme: th, ...B, bad });
                rows.push(`| ${eng} | ${N} | ${role} | ${content} | ${v.lap} · ${idx + 1}(나) 테마 ${th} | ${s.n} | ○ | ${B.rows - B.hidden}/${B.rows} | ${B.tableH} · ${B.full}/${B.lines} · ${B.part} | ${B.scroll} · ${B.scrollTop} | ${B.fadeB ? '○' : '×'}/${B.fadeT ? '○' : '×'} | - | ${B.turnFull ? '○' : '✗'} | ${B.pageV}/${B.pageH} | ${bad.join(' · ') || '통과'} |`);
                if (photoOn && eng === 'chromium') await shot(P, sdir(ROOT), `b-theme-${th}-${s.n}-kb-${N}-me`);
              }
            }
            await P.evaluate(THEME_JS('pastel'));
          }
          // 손으로 표를 밀어 본 뒤 다음 차례가 오면 다시 그 칸으로 — 표를 끝까지 밀어 둔다(다음 차례 잼이 그 칸을 찾는지 본다)
          await sizeKb(P, SIZES[0], true);
          await P.evaluate("(() => { const o = document.querySelector('.liar-table'); if (o) o.scrollTop = o.scrollHeight; })()");
        }
        // 이 차례를 끝낸다
        const sayIt = content === 'full' ? S40 : [S40, SHORT, null][idx % 3];
        if (v.turn === hId) {
          if (sayIt) {
            await P.evaluate("document.querySelector('[data-chat-input]')?.focus()");
            await P.pw.keyboard.insertText(sayIt);
            await P.pw.keyboard.press('Enter');
          } else M.emit('liar.testStep', {});
        } else {
          const b = bots.find((x) => x.snap?.me?.accountId === v.turn);
          if (sayIt && b) b.emit('chat.send', { text: sayIt, epoch: null });
          else M.emit('liar.testStep', {});
        }
        const prev = `${v.lap}:${v.turn}:${v.phase}`;
        const t0 = Date.now();
        while (Date.now() - t0 < 6000) { const w = M.lv; if (w && `${w.lap}:${w.turn}:${w.phase}` !== prev) break; await sleep(150); }
      }
      if (seen.size < expect) { unm += 1; rows.push(`| ${eng} | ${N} | ${role} | ${content} | 걸은 차례 ${seen.size}/${expect} | | | | | | | | | | 미측정(덜 걸음) |`); }
      else if (expect < N * 2) rows.push(`| ${eng} | ${N} | ${role} | ${content} | (순서 ${expect / 2}명 — 봇 ${N - expect / 2} 못 들어옴 · 다 걸음) | | | | | | | | | | 참고 |`);
      })(), ROOM_MS, '방 하나');
    } catch (e) {
      unm += 1;
      rows.push(`| ${eng} | ${N} | ${role} | ${content} | 오류 ${String(e.message).slice(0, 90)} | | | | | | | | | | 미측정 |`);
    } finally {
      await R?.close().catch(() => {});
    }
  }
  rows.unshift(`R156 B(${T}) — 칸 ${n} · 걸림 ${fail} · 미측정 ${unm}`, '');
  writeTable(tdir(ROOT), `${T}-b${SUF()}.md`, rows);
  mkdirSync(tdir(ROOT), { recursive: true });
  writeFileSync(path.join(tdir(ROOT), `${T}-b${SUF()}.json`), JSON.stringify(data));
  console.log(`[r156 b] ${T} 칸 ${n} 걸림 ${fail} 미측정 ${unm}`);
  ctx.record?.(`R156 B ${T} — 라이어 표 전부 · 온 줄 2 · 지금 차례 · 스크롤 0`, fail === 0 && unm === 0, `칸 ${n} 걸림 ${fail} 미측정 ${unm}`);
}
