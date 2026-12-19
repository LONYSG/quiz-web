// =============================================================================
// ★★★ R157 1부 — 라이어 방장 [바로 투표] 화면 검사(ui-check-r157.mjs 의 방 차림 · 걸음 · 잼을 쓴다)
//   --r157=ui    : 역할(방장 · 비방장 · 구경꾼 방장 · 라이어 방장) × 단계(설명 · 토론 · 투표) × 크기 × 세 테마 × 키보드(휴대폰) × 엔진
//                  → 단추 있음/없음 · 정렬(A1 세로 가운데 · A2 높이 = 시계 · A3 틈 = 머리 줄 gap · A4 한 줄 · A5 줄어듦 0 · A6 스크롤 0) · 대비
//                  표 tmp/r157/<tag>-ui.md · 값 tmp/r157/<tag>-ui.json(고치기 전 ↔ 뒤 좌표 견주기 = --r157=cmp)
//   --r157=cmp   : tmp/r157/before-ui.json ↔ after-ui.json — 머리 줄 칸(단추 · 빈칸 빼고) · 카드 · 머리 줄 상자 1px
//   --r157=bot   : PC 방장이 진짜 단추를 누름 — 3명 · 10명 × (설명 첫 차례 뒤 · 토론) → 투표 → 끝까지(결과)
//   --r157=look  : 사진 docs/design/r157/look/<tag>/
// =============================================================================
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { shot, writeTable } from './ui-check-pw.mjs';
import { engines } from './ui-check-r143.mjs';
import { CONTRAST_JS } from './ui-check-r150.mjs';
import { TAG, tdir, sdir, SUF, listOr, sleep, within, room157, walkTo, HEAD_JS, LONGEST_JS, THEME_JS, sizesOf, sizeKb } from './ui-check-r157.mjs';

const ROOM_MS = 14 * 60 * 1000;
const NOTE = '방장이 바로 투표로 넘겼습니다.';
const isHostRole = (r) => r === 'host' || r === 'host-liar' || r === 'spec-host';

// 판 카드 · 머리 줄 상자(좌표 견주기)
const BOX_JS = `JSON.stringify((() => {
  const r1 = (v) => Math.round(v * 10) / 10;
  const bx = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return { l: r1(r.left), t: r1(r.top), w: r1(r.width), h: r1(r.height) }; };
  const card = document.querySelector('.center-main > .liar-card') || document.querySelector('.liar-card');
  return { card: bx(card), head: bx(card?.querySelector('.liar-head')), band: bx(card?.querySelector('.liar-band')), table: bx(card?.querySelector('.liar-table')) };
})())`;

async function partUi(ctx) {
  const { ROOT, record } = ctx;
  const tag = TAG();
  const rows = ['| 엔진 | 역할 | 크기 | 테마 | 단계 | 키보드 | 단추 | 기대 | 글 | 단추 h / 시계 h | 세로 가운데 차 | 단추↔시계 틈 / gap | 줄 | 줄어듦 | 스크롤 세로/가로 | 대비(단추 글) | 판정 |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|'];
  const data = [];
  let bad = 0;
  const roles = listOr('R157_ROLES', ['host', 'guest', 'spec-host', 'host-liar']);
  const phases = listOr('R157_PHASES', ['describe', 'discuss', 'vote']);
  const themes = listOr('R157_THEMES', ['pastel', 'night', 'office']);
  for (const eng of engines()) for (const grp of ['phone', 'tablet', 'pc']) for (const role of roles) {
    const sz = sizesOf().filter((s) => s.grp === grp);
    if (!sz.length) continue;
    // 구경꾼 방장 · 라이어 방장은 머리 줄 꼴이 같다 — 휴대폰은 "없음"만 보면 되니 방장 · 비방장 두 역할만
    if (grp === 'phone' && (role === 'spec-host' || role === 'host-liar')) continue;
    let R = null;
    try {
      await within((async () => {
        R = await room157(ctx, { eng, env: sz[0].env, N: 4, role, laps: 2, mode: 'fool' });
        for (const want of phases) {
          await walkTo(R, want);
          await sleep(1800);
          for (const th of themes) {
            await R.P.evaluate(THEME_JS(th));
            for (const s of sz) for (const kbOn of grp === 'phone' ? [false, true] : [false]) {
              await sizeKb(R.P, s, kbOn);
              await R.P.evaluate(LONGEST_JS);
              await sleep(250);
              const H = JSON.parse(await R.P.evaluate(HEAD_JS));
              const B = JSON.parse(await R.P.evaluate(BOX_JS));
              const expect = isHostRole(role) && grp !== 'phone' && (want === 'describe' || want === 'discuss');
              const got = !!H.btn;
              const fails = [];
              if (got !== expect) fails.push(got ? '단추 있으면 안 됨' : '단추 없음');
              let a1 = '', a2 = '', a3 = '', con = '';
              if (H.btn && H.clock) {
                const dcy = Math.abs(H.btn.cy - H.clock.cy);
                a1 = String(Math.round(dcy * 10) / 10);
                a2 = `${H.btn.h} / ${H.clock.h}`;
                const g = Math.round((H.clock.l - H.btn.r) * 10) / 10;
                a3 = `${g} / ${H.gap}`;
                if (dcy > 1) fails.push('A1 세로 가운데');
                if (Math.abs(H.btn.h - H.clock.h) > 1) fails.push('A2 높이');
                if (Math.abs(g - H.gap) > 1) fails.push('A3 틈');
                if (!H.btn.label) fails.push('글 안 보임');
                if (H.btn.dis) fails.push('처음부터 꺼짐');
                // 대비 — 단추 글(.liar-hv-label)
                const C = JSON.parse(await R.P.evaluate(CONTRAST_JS));
                const cf = C.fails.filter((f) => /liar-hv-label|host-next/.test(f.el) && !f.anim);
                const pr = Object.entries(C.pairs).filter(([, v]) => /liar-hv-label/.test(v[2])).map(([k, v]) => `${k.replace('글 ', '')} ${v[0]}`);
                con = cf.length ? `걸림 ${cf.map((f) => `${f.ratio}<${f.need}`).join(',')}` : pr.join(' · ') || '—';
                if (cf.length) fails.push('대비');
              }
              // 머리 줄에 단추가 있는지 휴대폰 꼴(없음)에서도 머리 줄 · 스크롤은 그대로
              if (H.lines !== 1) fails.push('A4 두 줄');
              if (H.shrunk.length) fails.push(`A5 줄어듦 ${H.shrunk.join(',')}`);
              if (H.pageV > 0 || H.pageH > 0) fails.push('A6 스크롤');
              const ok = fails.length === 0;
              if (!ok) bad += 1;
              data.push({ eng, role, size: s.n, theme: th, phase: H.phase, want, kb: kbOn, H, B, ok, fails });
              rows.push(`| ${eng} | ${role} | ${s.n} | ${th} | ${H.phase} | ${kbOn ? '○' : '×'} | ${got ? '○' : '×'} | ${expect ? '○' : '×'} | ${H.btn ? (H.btn.label ? '글+아이콘' : '아이콘만') : ''} | ${a2} | ${a1} | ${a3} | ${H.lines} | ${H.shrunk.join(',') || 0} | ${H.pageV}/${H.pageH} | ${con} | ${ok ? 'ok' : `**${fails.join(' · ')}**`} |`);
            }
          }
          await R.P.evaluate(THEME_JS('pastel'));
        }
      })(), ROOM_MS, '방 하나');
    } catch (e) {
      bad += 1;
      rows.push(`| ${eng} | ${role} | ${grp} | — | 오류 ${String(e.message).slice(0, 120)} | | | | | | | | | | | | **미측정** |`);
    } finally {
      await R?.close().catch(() => {});
    }
  }
  rows.unshift(`R157 1부 화면 검사(${tag}) — 칸 ${data.length} · 걸림 ${bad}`, '', '기대 = 방장(방장 · 구경꾼 방장 · 라이어 방장) · 아이패드/PC · 설명/토론 단계에서만 단추. 휴대폰은 1부에서 단추 없음(2부). 가장 긴 머리 줄("10 / 10판" · 바보형 · 2바퀴 · 시계 세 자리)로 바꿔 끼운 뒤 잼.', '');
  writeTable(tdir(ROOT), `${tag}-ui${SUF()}.md`, rows);
  mkdirSync(tdir(ROOT), { recursive: true });
  writeFileSync(path.join(tdir(ROOT), `${tag}-ui${SUF()}.json`), JSON.stringify(data));
  console.log(`[r157 ui] ${tag} 칸 ${data.length} · 걸림 ${bad}`);
  record?.(`R157 화면 검사(${tag})`, bad === 0 && data.length > 0, `칸 ${data.length} · 걸림 ${bad}`);
}

// 고치기 전 ↔ 뒤 좌표(같은 장면 열쇠) — 머리 줄 칸(단추 · 빈칸 빼고) · 머리 줄 상자 · 카드 상자 1px
function partCmp(ctx) {
  const { ROOT, record } = ctx;
  const load = (n) => { const f = path.join(tdir(ROOT), n); return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : []; };
  const files = (pre) => listOr('R157_CMP_SUFFIXES', ['']).flatMap((sx) => load(`${pre}-ui${sx ? `-${sx}` : ''}.json`));
  const before = files('before'), after = files('after');
  const key = (d) => [d.eng, d.role, d.size, d.theme, d.want, d.kb ? 'kb' : ''].join('|');
  const bm = new Map(before.map((d) => [key(d), d]));
  const rows = ['| 장면 | 견준 칸 | 가장 큰 차(px) | 걸린 칸 | 판정 |', '|---|---|---|---|---|'];
  let n = 0, bad = 0, miss = 0;
  for (const a of after) {
    const b = bm.get(key(a));
    if (!b) { miss += 1; continue; }
    n += 1;
    const diffs = [];
    const cmpBox = (nm, x, y) => { if (!x || !y) return; for (const k of ['l', 't', 'w', 'h']) { const d = Math.abs((x[k] ?? 0) - (y[k] ?? 0)); diffs.push([nm + '.' + k, d]); } };
    cmpBox('card', a.B.card, b.B.card);
    cmpBox('head', a.B.head, b.B.head);
    const skip = new Set(['mg-spacer', 'host-next']);
    const ka = a.H.kids.filter((k) => !skip.has(k.k)), kb2 = b.H.kids.filter((k) => !skip.has(k.k));
    if (ka.length !== kb2.length) diffs.push(['칸 수', 99]);
    // 시계(q-timer)는 자리(오른쪽 끝)와 높이만 — 숫자는 시간마다 달라 폭이 1~2px 흔들린다(tabular 이지만 '1197초' ↔ '600초' 자리 수)
    for (let i = 0; i < Math.min(ka.length, kb2.length); i += 1) {
      const x = ka[i], y = kb2[i];
      const keys = x.k === 'q-timer' || x.k === 'play-clock' ? ['r', 't', 'h'] : ['l', 't', 'w', 'h'];
      for (const k of keys) diffs.push([`${x.k}.${k}`, Math.abs(x[k] - y[k])]);
    }
    const worst = diffs.reduce((m, d) => (d[1] > m[1] ? d : m), ['', 0]);
    const over = diffs.filter((d) => d[1] > 1);
    if (over.length) bad += 1;
    rows.push(`| ${key(a)} | ${diffs.length} | ${Math.round(worst[1] * 10) / 10} (${worst[0]}) | ${over.map((d) => `${d[0]} ${Math.round(d[1] * 10) / 10}`).join(' · ') || '—'} | ${over.length ? '**다름**' : 'ok'} |`);
  }
  rows.unshift(`R157 좌표 견주기(고치기 전 ↔ 뒤) — 장면 ${n} · 1px 넘게 다름 ${bad} · 짝 없음 ${miss}`, '', '머리 줄 칸 중 단추(host-next)와 빈칸(mg-spacer)만 빼고 견준다 — 단추가 빈칸 자리를 가져가므로 다른 칸 · 머리 줄 상자 · 카드는 그대로여야 한다(머리 줄 상자가 같으면 그 아래 표 · 띠 · 채팅도 그대로).', '');
  writeTable(tdir(ROOT), `cmp${SUF()}.md`, rows);
  console.log(`[r157 cmp] 장면 ${n} · 다름 ${bad} · 짝 없음 ${miss}`);
  record?.('R157 좌표 견주기', bad === 0 && n > 0, `장면 ${n} · 다름 ${bad} · 짝 없음 ${miss}`);
}

// 봇 한 판 — PC 방장(검사 페이지)이 진짜 단추를 누른다
export const PAGE_JS = `JSON.stringify((() => {
  const btn = document.querySelector('[data-liar-host-vote]');
  const card = document.querySelector('.liar-card');
  const notes = [...document.querySelectorAll('.chat-system')].filter((e) => e.getClientRects().length > 0).map((e) => e.textContent || '').filter((t) => t.includes(${JSON.stringify(NOTE)})).length;
  const cells = [...document.querySelectorAll('[data-liar-cell]')].map((c) => ({ id: c.dataset.liarCell, say: (c.querySelector('.liar-cell-say')?.textContent || '').trim(), missing: !!c.querySelector('[data-liar-missing]') }));
  return { btn: !!btn, dis: btn ? btn.disabled : null, phase: card?.dataset.liarPhase ?? null, notes, cells };
})())`;

export async function playOut(R, ms = 150_000) {
  const { M, bots, hostEmit } = R;
  const until = Date.now() + ms;
  while (Date.now() < until) {
    if (bots.some((b) => b.result)) return 'result';
    const v = M.lv;
    if (!v) { await sleep(200); continue; }
    if (v.phase === 'vote' || v.phase === 'revote') {
      for (const b of bots) { const me = b.snap?.me?.accountId; const t = v.participants.find((a) => a !== me && a === R.liarId) ?? v.participants.find((a) => a !== me); if (me && v.participants.includes(me)) b.emit('liar.vote', { target: t }); }
      await sleep(700);
    } else if (v.phase === 'final') {
      for (const b of bots) b.emit('liar.final', { yes: true });
      await sleep(500);
    }
    await hostEmit('liar.testStep', {});
    await sleep(450);
  }
  return `시간 넘음(${M.lv?.phase})`;
}

async function partBot(ctx) {
  const { ROOT, record } = ctx;
  const rows = ['| 엔진 | 인원 | 누른 때 | 누르기 전 단계 | 단추(전) | 누른 뒤 단계 | 안내 줄(연타 둘) | 기록 hostVote | 빈칸 / 미제출 | 투표 뒤 | 끝 | 판정 |', '|---|---|---|---|---|---|---|---|---|---|---|---|'];
  let bad = 0, n = 0;
  for (const eng of listOr('R157_BOT_ENGINES', ['chromium', 'webkit'])) for (const N of [3, 10]) for (const when of ['describe2', 'discuss']) {
    let R = null;
    const fails = [];
    let row = '';
    try {
      await within((async () => {
        R = await room157(ctx, { eng, env: 'pc', N, role: 'host', laps: 1, mode: 'basic', rounds: 1, first: 'human' });
        if (when === 'describe2') {
          // 첫 차례(사람)가 설명을 내고 → 둘째 차례 설명 중일 때 누른다
          R.wantTurn = 1;
          await walkTo(R, 'describe');
          delete R.wantTurn;
        } else await walkTo(R, 'discuss');
        await sleep(900);
        const pre = JSON.parse(await R.P.evaluate(PAGE_JS));
        if (!pre.btn) fails.push('단추 없음');
        // 연타(두 번 빠르게) — 진짜 누름
        await R.P.pw.click('[data-liar-host-vote]', { timeout: 4000 }).catch(() => fails.push('누르기 실패'));
        // ★★★ R161 3-1 — 바로 투표는 묻는 창을 거친다(옛 "연타 두 번"의 둘째 누름은 이제 창 바깥 = 취소라 뺐다) → 창 하나 · [넘기기] 연타(두 번) → 한 번만 넘어감
        if (!(await R.P.waitFor("document.querySelectorAll('[data-kind=\"liar-host-vote\"]').length === 1", 3000))) fails.push('묻는 창 없음(또는 둘)');
        await R.P.pw.click('[data-kind="liar-host-vote"] button.tone-calm', { timeout: 4000 }).catch(() => fails.push('[넘기기] 누르기 실패'));
        await R.P.pw.click('[data-kind="liar-host-vote"] button.tone-calm', { timeout: 500, force: true }).catch(() => {});
        await sleep(1500);
        const post = JSON.parse(await R.P.evaluate(PAGE_JS));
        const v = R.M.lv;
        if (v?.phase !== 'vote') fails.push(`투표로 안 감(${v?.phase})`);
        if (post.btn) fails.push('단추 남음');
        if (post.notes !== 1) fails.push(`안내 줄 ${post.notes}`);
        const said = new Set((v?.says ?? []).filter((s) => s.kind === 'say').map((s) => s.accountId));
        const emptyN = post.cells.filter((c) => !c.say && !c.missing).length;
        const missN = post.cells.filter((c) => c.missing).length;
        const expectEmpty = (v?.order ?? []).filter((a) => !said.has(a)).length;
        if (missN) fails.push(`미제출 ${missN}`);
        if (emptyN !== expectEmpty) fails.push(`빈칸 ${emptyN}≠${expectEmpty}`);
        // 빈칸 사람 창(see 는 투표 단계에서 vote 꼴) — 창 안이 [미제출]이 아니어야
        const emptyId = post.cells.find((c) => !c.say && !c.missing && c.id !== R.hId)?.id;
        let popMiss = '';
        if (emptyId) {
          await R.P.pw.click(`[data-liar-cell="${emptyId}"]`, { timeout: 3000 }).catch(() => {});
          await sleep(500);
          popMiss = await R.P.evaluate("document.querySelector('[data-liar-pop] .liar-missing') ? '창 미제출' : document.querySelector('[data-liar-pop] .liar-saybox') ? '창 설명 상자 있음' : document.querySelector('[data-liar-pop]') ? '창 설명 없음' : '창 안 뜸'");
          if (popMiss !== "창 설명 없음") fails.push(popMiss);
          await R.P.evaluate("document.querySelector('[data-liar-pop-cancel], [data-liar-pop-ok]')?.click()");
          await sleep(300);
        }
        const end = await playOut(R);
        if (end !== 'result') fails.push(end);
        const hv = '서버 기록은 vitest(voteLog)'; // DB 기록은 판 끝에 liar_rounds.votes — 여기서는 소켓 결과만
        row = `| ${eng} | ${N} | ${when === 'describe2' ? '설명 둘째 차례 중' : '토론'} | ${pre.phase} | ${pre.btn ? '○' : '×'} | ${post.phase} | ${post.notes} | ${hv} | ${emptyN} / ${missN} (${popMiss || '—'}) | 끝까지 | ${end} |`;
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
  rows.unshift(`R157 봇 한 판 — ${n}판 · 걸림 ${bad}`, '', 'PC 방장(검사 페이지)이 머리 줄 [바로 투표]를 진짜로 두 번 빠르게 누른다 → 투표 단계 · 안내 줄 하나 · 차례 없던 사람 칸 빈칸(미제출 0) · 그 사람 창에 설명 상자 없음(미제출 · 빈 딱지 없음) → 봇이 라이어를 찍어 끝(결과)까지.', '');
  writeTable(tdir(ROOT), `bot${SUF()}.md`, rows);
  console.log(`[r157 bot] ${n}판 · 걸림 ${bad}`);
  record?.('R157 봇 한 판', bad === 0 && n > 0, `${n}판 · 걸림 ${bad}`);
}

// 사진 — 같은 장면 · 시험 닉네임 · 가장 긴 머리 줄
async function partLook(ctx) {
  const { ROOT, record } = ctx;
  const tag = TAG();
  let k = 0;
  const plan = [
    { grp: 'pc', sizes: ['pc'], roles: ['host', 'guest'] },
    { grp: 'tablet', sizes: ['ipadmini-p', 'ipadmini-l'], roles: ['host'] },
    { grp: 'phone', sizes: ['m360s', 'fold-c', 'm390'], roles: ['host'] },
  ];
  for (const eng of engines()) for (const p of plan) for (const role of p.roles) {
    let R = null;
    try {
      await within((async () => {
        const first = (await import('./ui-check-r157.mjs')).SIZES.find((s) => s.n === p.sizes[0]);
        R = await room157(ctx, { eng, env: first.env, N: 4, role, laps: 1, mode: 'basic' });
        for (const want of ['describe', 'discuss']) {
          await walkTo(R, want);
          await sleep(1500);
          for (const sn of p.sizes) {
            const s = (await import('./ui-check-r157.mjs')).SIZES.find((x) => x.n === sn);
            await sizeKb(R.P, s, false);
            await R.P.evaluate(LONGEST_JS);
            await sleep(200);
            await shot(R.P, sdir(ROOT, tag), `${eng}-${sn}-${role}-${want}`); k += 1;
          }
        }
        // 넘어간 뒤 투표 + 빈 설명 사람 창(방장 PC · 아이패드만 — 단추가 있는 곳)
        if (role === 'host' && p.grp !== 'phone' && tag === 'after') {
          await R.hostEmit('liar.hostVote', {});
          await sleep(2200);
          for (const sn of p.sizes) {
            const s = (await import('./ui-check-r157.mjs')).SIZES.find((x) => x.n === sn);
            await sizeKb(R.P, s, false);
            await shot(R.P, sdir(ROOT, tag), `${eng}-${sn}-${role}-vote`); k += 1;
          }
        }
      })(), ROOM_MS, '방 하나');
    } catch (e) {
      console.log(`[r157 look] ${eng} ${p.grp} ${role} 오류 ${e.message}`);
    } finally {
      await R?.close().catch(() => {});
    }
  }
  // 빈 설명 사람 창 — 설명 첫 차례 뒤 바로 투표 → 차례 없던 사람 칸을 누름(PC · 휴대폰 SE)
  if (tag === 'after') for (const eng of engines()) for (const sn of ['pc', 'm360s']) {
    let R = null;
    try {
      await within((async () => {
        const s = (await import('./ui-check-r157.mjs')).SIZES.find((x) => x.n === sn);
        R = await room157(ctx, { eng, env: s.env, N: 4, role: 'host', laps: 1, mode: 'basic' });
        R.wantTurn = 1; await walkTo(R, 'describe'); delete R.wantTurn;
        await R.hostEmit('liar.hostVote', {});
        await sleep(2200);
        const post = JSON.parse(await R.P.evaluate(PAGE_JS));
        const id = post.cells.find((c) => !c.say && !c.missing && c.id !== R.hId)?.id;
        if (id) { await R.P.pw.click(`[data-liar-cell="${id}"]`, { timeout: 3000 }); await sleep(600); await shot(R.P, sdir(ROOT, tag), `${eng}-${sn}-host-vote-emptypop`); k += 1; }
      })(), ROOM_MS, '방 하나');
    } catch (e) {
      console.log(`[r157 look] 빈 창 ${eng} ${sn} 오류 ${e.message}`);
    } finally {
      await R?.close().catch(() => {});
    }
  }
  console.log(`[r157 look] ${tag} 사진 ${k}`);
  record?.(`R157 사진(${tag})`, k > 0, `사진 ${k}`);
}


// ── 덤 — 웹킷 노래 화면 넘침: 원인 재기(칸마다 · 두 엔진 같은 크기) → tmp/r157/song-<tag>.md
export const SONG_JS = `JSON.stringify((() => {
  const r1 = (v) => Math.round(v * 10) / 10;
  const h = (e) => (e ? r1(e.getBoundingClientRect().height) : null);
  const w = (e) => (e ? r1(e.getBoundingClientRect().width) : null);
  const room = document.querySelector('.room');
  const card = document.querySelector('.question-card');
  const sp = card?.querySelector('.song-play');
  const cover = sp?.querySelector('.song-cover');
  const t = document.createElement('div'); t.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:40vh;visibility:hidden'; document.body.appendChild(t); const vh40 = r1(t.getBoundingClientRect().height); t.style.height = '100svh'; const svh = r1(t.getBoundingClientRect().height); t.style.height = '100lvh'; const lvh = r1(t.getBoundingClientRect().height); t.remove();
  const cs = room ? getComputedStyle(room) : null;
  const se = document.scrollingElement;
  const kids = (e) => (e ? [...e.children].filter((c) => c.getClientRects().length).map((c) => (c.className && typeof c.className === 'string' ? c.className.split(' ')[0] : c.tagName.toLowerCase()) + ':' + h(c) + (c.className && String(c.className).includes('song-cover') ? '×' + w(c) : '')) : []);
  const ccs = card ? getComputedStyle(card) : null;
  return {
    cls: room?.className, ih: innerHeight, vvh: visualViewport ? r1(visualViewport.height) : null, vh40, svh, lvh,
    over: Math.max(0, se.scrollHeight - innerHeight), fit: JSON.stringify(room?.dataset ?? {}),
    fitCut: cs?.getPropertyValue('--fit-cut').trim(), fitArt: cs?.getPropertyValue('--fit-art').trim(), chatFree: cs?.getPropertyValue('--chat-free').trim(),
    coverCss: cover ? getComputedStyle(cover).width : null, cardInner: card ? r1(card.clientWidth - parseFloat(ccs.paddingLeft) - parseFloat(ccs.paddingRight)) : null,
    room: kids(room), card: kids(card), sp: kids(sp), sound: kids(sp?.querySelector('.song-sound')),
    hints: !!card?.querySelector('.q-hints')?.textContent.trim(),
  };
})())`;
async function partSong(ctx) {
  const { ROOT, record } = ctx;
  const { rig } = await import('./ui-check-r143.mjs');
  const tag = TAG();
  const sizes = listOr('R157_SONG_SIZES', ['360x638', '390x600', '360x600', '320x600', '390x844']).map((x) => x.split('x').map(Number));
  const rows = ['| 엔진 | 크기 | 힌트 | 넘침 | 40vh · svh · lvh | 표지 css 폭 · 카드 안 폭 | fit-cut · fit-art · chat-free | 방 칸 | 카드 칸 | song-play 칸 | 소리 줄 칸 | 방 꼴 · 맞춤 |', '|---|---|---|---|---|---|---|---|---|---|---|---|'];
  const out = [];
  let worst = 0;
  for (const eng of engines()) {
    let r = null;
    try {
      await within((async () => {
        r = await rig(ctx, { kind: 'quiz', n: 3, engine: eng, env: 'm360', tag: `s7${eng[0]}` });
        r.M.emit('lobby.updateSettings', { mode: 'song', questionCount: 5 });
        // R157_SONG_FAIL=1 — 미리듣기 못 불러옴(실패 글 + [다시 듣기]) 꼴을 일부러 만든다(a5 대기열에서 우연히 나온 꼴 · before 에도 있는지)
        // R157 2부 — R157_SONG_FAIL=play: 재생 거절(막힘 말고)을 페이지에 넣어 실패 꼴을 만든다(웹킷은 주소 막기가 소리에 안 걸린다 · 두 엔진 같은 길)
        if (process.env.R157_SONG_FAIL === 'play') await r.P.evaluate("HTMLMediaElement.prototype.play = function () { return Promise.reject(new DOMException('검사 — 재생 거절', 'NotSupportedError')); }");
        else if (process.env.R157_SONG_FAIL) await r.P.pw.route(/audio-ssl|\.m4a(\?|$)|\.aac(\?|$)/, (rt) => rt.abort());
        await sleep(500);
        r.M.emit('game.start', {});
        if (!(await r.P.waitFor("document.querySelector('.question-card .song-play') !== null", 25000))) throw new Error('노래 판 안 열림');
        // 힌트 줄이 생길 때까지(최대 60초) 2초마다 — 크기마다 힌트 전 · 뒤 둘
        const seen = new Set();
        const t0 = Date.now();
        while (Date.now() - t0 < 70_000 && seen.size < sizes.length * 2) {
          for (const [W, Hh] of sizes) {
            await r.P.pw.setViewportSize({ width: W, height: Hh });
            await sleep(700);
            const S = JSON.parse(await r.P.evaluate(SONG_JS));
            const k = `${W}x${Hh}|${S.hints ? 1 : 0}`;
            if (seen.has(k)) continue;
            seen.add(k);
            out.push({ eng, W, H: Hh, ...S });
            worst = Math.max(worst, S.over);
            if (process.env.R157_SONG_SHOT) await shot(r.P, sdir(ROOT, 'song'), `${tag}${SUF()}-${eng}-${W}x${Hh}-${S.hints ? 'hint' : 'rev'}`).catch(() => {});
            rows.push(`| ${eng} | ${W}×${Hh} | ${S.hints ? '○' : '×'} | ${S.over} | ${S.vh40} · ${S.svh} · ${S.lvh} | ${S.coverCss} · ${S.cardInner} | ${S.fitCut || '—'} · ${S.fitArt || '—'} · ${S.chatFree || '—'} | ${S.room.join(' ')} | ${S.card.join(' ')} | ${S.sp.join(' ')} | ${S.sound.join(' ')} | ${S.cls} · ${S.fit} |`);
          }
          await sleep(1500);
        }
      })(), ROOM_MS, '노래 방');
    } catch (e) {
      rows.push(`| ${eng} | — | 오류 ${String(e.message).slice(0, 100)} |`);
    } finally {
      await r?.close().catch(() => {});
    }
  }
  writeTable(tdir(ROOT), `song-${tag}${SUF()}.md`, [`R157 덤 — 노래 화면(${tag}) 칸마다 높이 · 넘침 가장 큰 ${worst}`, '', ...rows]);
  writeFileSync(path.join(tdir(ROOT), `song-${tag}${SUF()}.json`), JSON.stringify(out));
  console.log(`[r157 song] ${tag} 칸 ${out.length} · 넘침 최대 ${worst}`);
  record?.(`R157 노래 화면(${tag})`, worst === 0, `칸 ${out.length} · 넘침 최대 ${worst}`);
}


// 정답 공개 순간 시간별(크기마다 새 방) — 넘침이 잠깐(움직임 · 늦게 온 줄)인지 남는지
async function partSongRev(ctx) {
  const { ROOT, record } = ctx;
  const { rig } = await import('./ui-check-r143.mjs');
  const tag = TAG();
  const sizes = listOr('R157_SONG_SIZES', ['390x600', '360x638', '360x600']).map((x) => x.split('x').map(Number));
  const rows = ['| 엔진 | 크기 | 공개 뒤(초) 넘침 · fitOver |', '|---|---|---|'];
  let worstEnd = 0;
  for (const eng of engines()) for (const [W, Hh] of sizes) {
    let r = null;
    try {
      await within((async () => {
        r = await rig(ctx, { kind: 'quiz', n: 3, engine: eng, env: 'm360', tag: `v7${eng[0]}` });
        await r.P.pw.setViewportSize({ width: W, height: Hh });
        r.M.emit('lobby.updateSettings', { mode: 'song', questionCount: 5 });
        await sleep(500);
        r.M.emit('game.start', {});
        if (!(await r.P.waitFor("document.querySelector('.room')?.dataset.state === 'QUESTION_RESOLVED' || document.querySelector('.question-card .reveal') !== null", 60000))) throw new Error('공개 안 옴');
        const seq = [];
        const t0 = Date.now();
        while (Date.now() - t0 < 6000) {
          const S = JSON.parse(await r.P.evaluate(SONG_JS));
          seq.push(`${((Date.now() - t0) / 1000).toFixed(1)}s ${S.over}·${JSON.parse(S.fit).fitOver ?? '-'}`);
          await sleep(400);
        }
        const last = JSON.parse(await r.P.evaluate(SONG_JS)).over;
        worstEnd = Math.max(worstEnd, last);
        rows.push(`| ${eng} | ${W}×${Hh} | ${seq.join(' · ')} · 끝 ${last} |`);
      })(), ROOM_MS, '노래 방');
    } catch (e) {
      rows.push(`| ${eng} | ${W}×${Hh} | 오류 ${String(e.message).slice(0, 80)} |`);
    } finally {
      await r?.close().catch(() => {});
    }
  }
  writeTable(tdir(ROOT), `songrev-${tag}${SUF()}.md`, [`R157 덤 — 노래 공개 순간 시간별(${tag}) · 6초 뒤 넘침 최대 ${worstEnd}`, '', ...rows]);
  console.log(`[r157 songrev] ${tag} 끝 넘침 최대 ${worstEnd}`);
  record?.(`R157 노래 공개 시간별(${tag})`, worstEnd === 0, `끝 넘침 최대 ${worstEnd}`);
}


// ── 2부 준비 — 휴대폰에서 단추를 둘 수 있는 자리 후보(잰 값) → tmp/r157/cand.md
const CAND_JS = (title, topic, word) => `JSON.stringify((() => {
  const r1 = (v) => Math.round(v * 10) / 10;
  const vis = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).display !== 'none';
  const out = {};
  // ① 방 줄: 방 이름(가장 긴 30자 / 짧은 것) ~ 사람 수 · ≡ 단추 사이 빈 폭
  const head = document.querySelector('.room-head'); const ttl = head?.querySelector('.room-title'); const tools = head?.querySelector('.room-tools'); const h1 = ttl?.querySelector('h1');
  if (h1 && ${JSON.stringify(title)} !== null) h1.textContent = ${JSON.stringify(title)};
  if (ttl && tools) { const kids = [...ttl.children].filter(vis); const right = Math.max(...kids.map((k) => k.getBoundingClientRect().right)); const tk = [...tools.children].filter(vis); const left = Math.min(...tk.map((k) => k.getBoundingClientRect().left));
    out.roomFree = r1(left - right); out.h1Cut = h1 ? h1.scrollWidth > h1.clientWidth + 1 : null; out.h1W = h1 ? r1(h1.getBoundingClientRect().width) : null; out.tools = tk.map((k) => (k.id || k.className.split(' ').pop()) + ' ' + r1(k.getBoundingClientRect().width)).join(' · '); }
  // ③ 주제 띠 오른쪽 끝 빈 폭
  const band = document.querySelector('.liar-card .liar-band');
  if (band) { const tp = band.querySelector('[data-liar-topic]'); if (tp && ${JSON.stringify(topic)}) tp.textContent = ${JSON.stringify(topic)}; const wd = band.querySelector('.liar-band-word'); if (wd && ${JSON.stringify(word)}) wd.textContent = ${JSON.stringify(word)};
    const cs = getComputedStyle(band); const inner = band.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); const kids = [...band.children].filter(vis); const br = band.getBoundingClientRect(); const rightEdge = br.right - parseFloat(cs.paddingRight) - parseFloat(cs.borderRightWidth);
    const maxR = Math.max(...kids.map((k) => { const rg = document.createRange(); rg.selectNodeContents(k); return rg.getBoundingClientRect().right; }));
    out.band = { w: r1(br.width), h: r1(br.height), inner: r1(inner), freeRight: r1(rightEdge - maxR), kids: kids.map((k) => k.className.split(' ')[0] + ' ' + r1(k.getBoundingClientRect().width)).join(' · '), lines: Math.round(br.height) };
  }
  // ④ 표 — 지금 보이는 높이 · 내용 높이 · 한 줄(칸) 높이
  const tb = document.querySelector('.liar-card .liar-table'); const cell = tb?.querySelector('.liar-cell');
  if (tb) out.table = { h: r1(tb.clientHeight), sh: tb.scrollHeight, cellH: cell ? r1(cell.getBoundingClientRect().height) : null, n: tb.children.length };
  const card = document.querySelector('.liar-card'); out.gapBlock = card ? parseFloat(getComputedStyle(card).rowGap) || 0 : 0;
  out.pageV = Math.max(0, document.scrollingElement.scrollHeight - innerHeight);
  return out;
})())`;
async function partCand(ctx) {
  const { ROOT, record } = ctx;
  const phones = sizesOf().filter((s) => s.grp === 'phone');
  const T30 = '가장긴방이름가장긴방이름가장긴방이름가장긴방이름가장긴방이름';
  const rows = [];
  const r1 = ['| 엔진 | 크기 | 방 이름 | 방 이름 폭 · 잘림 | 방 줄 빈 폭(이름 끝 ~ 오른쪽 단추) | 오른쪽 단추(폭) |', '|---|---|---|---|---|---|'];
  const r3 = ['| 엔진 | 크기 | 역할 | 주제 · 낱말 | 띠 폭 · 높이 | 띠 오른쪽 끝 빈 폭 | 칸(폭) |', '|---|---|---|---|---|---|---|'];
  const r4 = ['| 엔진 | 크기 | 키보드 | 인원 | 표 보이는 높이 / 내용 높이 | 칸 높이 | 새 줄(단추 44 + 틈) 뒤 표 높이 | 잃는 비율 |', '|---|---|---|---|---|---|---|---|'];
  let menu = '';
  for (const eng of engines()) for (const role of ['host', 'host-liar']) {
    let R = null;
    try {
      await within((async () => {
        R = await room157(ctx, { eng, env: phones[0].env, N: 10, role, laps: 1, mode: 'basic' });
        await walkTo(R, 'describe');
        await sleep(1500);
        for (const s of phones) {
          await sizeKb(R.P, s, false);
          if (role === 'host') for (const t of ['R157', T30]) {
            const C = JSON.parse(await R.P.evaluate(CAND_JS(t, null, null)));
            r1.push(`| ${eng} | ${s.n} ${s.w}×${s.h} | ${t.length}자 | ${C.h1W} · ${C.h1Cut ? '…잘림' : '안 잘림'} | **${C.roomFree}** | ${C.tools} |`);
          }
          const words = role === 'host-liar' ? [['영화와 드라마', null]] : [['영화와 드라마', '센과 치히로의 행방불명'], ['음식', '김밥']];
          for (const [tp, wd] of words) {
            const C = JSON.parse(await R.P.evaluate(CAND_JS(null, tp, wd)));
            r3.push(`| ${eng} | ${s.n} | ${role === 'host-liar' ? '라이어' : '시민'} | ${tp} · ${wd ?? '당신은 라이어입니다.'} | ${C.band?.w} · ${C.band?.h} | **${C.band?.freeRight}** | ${C.band?.kids} |`);
          }
          if (role === 'host') for (const kbOn of [false, true]) {
            await sizeKb(R.P, s, kbOn);
            const C = JSON.parse(await R.P.evaluate(CAND_JS(null, null, null)));
            const after = C.table ? Math.max(0, C.table.h - 44 - C.gapBlock) : null;
            r4.push(`| ${eng} | ${s.n} | ${kbOn ? '○' : '×'} | 10 | ${C.table?.h} / ${C.table?.sh} | ${C.table?.cellH} | ${after} | ${C.table ? Math.round(((C.table.h - after) / C.table.h) * 100) : ''}% |`);
          }
        }
        if (role === 'host' && !menu) {
          await sizeKb(R.P, phones[1], false);
          await R.P.pw.click('#menu-btn', { timeout: 3000 }).catch(() => {});
          await sleep(500);
          menu = await R.P.evaluate("JSON.stringify([...document.querySelectorAll('.menu-modal button, .menu-modal .menu-group')].filter((e) => e.getClientRects().length).map((e) => e.innerText.trim().replace(/\\s+/g, ' ')).filter(Boolean))");
          await shot(R.P, sdir(ROOT, 'cand'), `${eng}-m360s-menu`);
        }
      })(), ROOM_MS, '방 하나');
    } catch (e) {
      rows.push(`오류 ${eng} ${role}: ${String(e.message).slice(0, 120)}`);
    } finally {
      await R?.close().catch(() => {});
    }
  }
  const out = ['R157 1부 — 휴대폰 [바로 투표] 자리 후보(잰 값 · 2부 설계용)', '', ...rows,
    '① 맨 위 방 줄 — 방 이름 끝 ~ 오른쪽 단추(사람 수 · ≡) 사이 빈 폭(방 이름 최대 30자 · 짧은 이름 "R157")', '', ...r1, '',
    '② ≡ 메뉴 안 항목(아이폰 SE · 방장 · 설명 단계) — 사진 docs/design/r157/look/cand/', '', menu || '(못 읽음)', '',
    '③ 주제 띠 오른쪽 끝 빈 폭(가장 긴 주제 "영화와 드라마" · 가장 긴 낱말 "센과 치히로의 행방불명"(12자) · 라이어 "당신은 라이어입니다.")', '', ...r3, '',
    '④ 표 아래에 새 줄(단추 44 + 덩어리 틈)을 만들 때 표가 잃는 높이(10명)', '', ...r4];
  writeTable(tdir(ROOT), `cand${SUF()}.md`, out);
  console.log('[r157 cand] 끝');
  record?.('R157 휴대폰 자리 후보 재기', rows.length === 0, rows.join(' / ') || 'ok');
}

export async function run(ctx, part) {
  if (['menu', 'mland', 'mcmp', 'mgone', 'mbot', 'mhelp', 'mlook', 'srev', 'mother', 'shost'].includes(part)) return (await import('./ui-check-r157c.mjs')).run(ctx, part);
  if (part === 'ui') return partUi(ctx);
  if (part === 'cmp') return partCmp(ctx);
  if (part === 'bot') return partBot(ctx);
  if (part === 'look') return partLook(ctx);
  if (part === 'song') return partSong(ctx);
  if (part === 'songrev') return partSongRev(ctx);
  if (part === 'cand') return partCand(ctx);
  console.log(`[r157] 모르는 칸 ${part}`);
}
