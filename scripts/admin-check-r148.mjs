// =============================================================================
import * as __c from 'node:crypto';
globalThis.__qaCrypto = __c;
// ★ R148 1부 — 관리 페이지 "운영판" 끝 점검 조각(scripts/admin-check.mjs 가 부른다)
//   fakeDesk  — 데스크탑 일꾼이 보낸 꼴 그대로의 가짜 상태(가장 긴 상태: 창 넷 다 도는 중 · 가장 긴 판 이름 · 가장 긴 마지막 말 · 기록 200줄 ·
//               보고 20(본문 가장 긴 것 200KB · <script> 든 보고) · 할 일 표 가장 넓은 것 = 저장소 찬종-확인.md 00 절 그대로)
//   LAYOUT_JS — 화면 전체 스크롤 0 · 가로 스크롤 0(어디서도) · 뜻하지 않은 칸 안 스크롤 · 화면 밖 넘침 · 44 아래 단추
//   ALIGN_JS  — 정렬 게이트 A(docs/29): A1 줄 안 세로 가운데 · A2 열 세로선 · A7 칸 왼쪽 끝 · A8 상자 밖 잘림
//   DIM_JS    — 대비: 보이는 글 전부(글자색 ↔ 실제로 칠해진 바탕 · 조상을 올라가며) — 4.5(큰 글 3) 아래 = 실패 · 쓴 색 짝 전부 셈
// =============================================================================
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';

const pad = (n) => String(n).padStart(2, '0');
const kst = (ms) => {
  const k = new Date(ms + 9 * 3600_000);
  return `${k.getUTCFullYear()}-${pad(k.getUTCMonth() + 1)}-${pad(k.getUTCDate())}T${pad(k.getUTCHours())}:${pad(k.getUTCMinutes())}:${pad(k.getUTCSeconds())}`;
};

/** 가짜 데스크탑 상태 — variant: long(가장 긴 상태) · mixed(상태 낱말 다섯 · 단계 표 없음 · 한도) · off(소식 끊김 10분) */
export function fakeDesk(root, dataDir, variant = 'long') {
  const now = Date.now();
  const SAY = '끝 점검 표를 채우는 중 — 관리 페이지 전 화면 10크기 × 두 엔진 · 정렬 게이트 A · 가로 스크롤 0 · 대비 4.5(흰 · 크림 · surface-2 바탕 위 흐린 글 · 초록 · 빨강 · 경고 글) 를 재고, 걸린 칸은 원인을 재서 고친 뒤 처음부터 다시 돌린다. 기록이 아주 길게 남는 경우를 보려는 문장이다 — 끝까지';
  const STAGE = '관리 페이지 전 화면 끝 점검(10크기 두 엔진)';
  const table = [
    [1, '참고'],
    [2, '틀'],
    [3, '작업 화면 보는 것'],
    [4, '누르는 것'],
    [5, '알림'],
    [6, STAGE],
    [7, '2부 흠 다섯'],
    [8, '2부 끝 점검'],
  ].map(([n, name]) => ({ n, name }));
  const hist = (upto) => table.filter((t) => t.n <= upto).map((t) => ({ ...t, at: kst(now - (9 - t.n) * 3600_000) }));
  const W = ['Design', 'Main', 'Gen', 'Verify', 'Video']; // R151 D — 영상 창(다섯째 줄 · 판 없음)
  const rounds = { Design: '-', Main: 'R148', Gen: 'G136', Verify: 'V132', Video: '-' };
  const ev = [];
  for (let i = 0; i < 200; i += 1) {
    const w = W[i % 4];
    const t = kst(now - (200 - i) * 90_000);
    const k = i % 9;
    if (k === 0) ev.push(`${t} [${w}] 시작 · 세션 ab12cd34 · 커밋 ${(0xa000 + i).toString(16)}0000 설계(데스크탑 첫 턴 12-10): gen.md G136 · gpt 고침-19 · 21차 지시`);
    else if (k === 1) ev.push(`${t} [${w}] 말 받음 · ai-out/briefs/${w.toLowerCase()}.md 읽고 진행`);
    else if (k === 2) ev.push(`${t} [${w}] 말 받음 · <task-notification> <task-id>b4ue4bv3a</task-id> <output-file>C:\\Users\\x\\tasks\\a.output</output-file>`);
    else if (k === 3) ev.push(`${t} [${w}] 단계 ${(i % 8) + 1} / 8 ${table[i % 8].name} · ${rounds[w]}`);
    else if (k === 4) ev.push(`${t} [${w}] 멈춤 · 커밋 ${(0xb000 + i).toString(16)}0000 R148 1부: 관리 페이지 운영판 · 안 올린 커밋 1 · 커밋 안 한 파일 3 · 마지막 말: ${SAY.slice(0, 200)}`);
    else if (k === 5) ev.push(`${t} [Gpt] 줄 세움 · --brief web-desk/tone/지시-고침-${i}.md --out web-desk/tone/받은것/새카드-고침-${i}.json --label 고침-${i} · ok`);
    else if (k === 6) ev.push(`${t} [Push] 경로 3개 · 커밋: [main ${i}] gpt 결과 올림 · push: ok · 지금 abc1234 · 안 올린 커밋 0`);
    else if (k === 7) ev.push(`${t} [${w}] 창 뜸 · claude 1개`);
    else ev.push(`${t} [Agent] 모르는 일 버림: format c:`);
  }
  // 마지막은 창마다 "도는 중"(멈춤 뒤 말 받음) — 가장 긴 마지막 말이 보이게 멈춤 → 말 받음 순
  for (const w of W) {
    ev.push(`${kst(now - 120_000)} [${w}] 멈춤 · 커밋 c0ffee12 R148 1부 · 안 올린 커밋 0 · 커밋 안 한 파일 2 · 마지막 말: ${SAY}`);
    ev.push(`${kst(now - 60_000)} [${w}] 말 받음 · 계속`);
  }
  const windows = W.map((w) => ({ name: w, alive: true, since: new Date(now - 3 * 3600_000 - 14 * 60_000).toISOString(), procs: 1 }));
  if (variant === 'mixed') {
    windows[1].alive = true; // Main 도는 중
    windows[2].alive = false; // Gen 끝남
    windows[3].alive = true; // Verify 한도
    windows[0] = { name: 'Design', alive: false, procs: 0 }; // 안 떠 있음
    ev.push(`${kst(now - 50_000)} [Gen] 멈춤 · 커밋 d00d0001 G136 새 카드 20차 161 + 고침-18 46 싣기(실 207) · 안 올린 커밋 0 · 커밋 안 한 파일 0 · 마지막 말: G136 끝 — 실 207장 · dev 207장`);
    ev.push(`${kst(now - 40_000)} [Verify] 멈춤 · 커밋 d00d0002 V132 · 안 올린 커밋 0 · 커밋 안 한 파일 0 · 마지막 말: You've hit your usage limit · resets 3pm (Asia/Seoul)`);
  }
  const stages = Object.fromEntries(
    W.map((w) => [
      w,
      {
        brief: { round: rounds[w] === '-' ? '' : rounds[w], title: `${w.toUpperCase()} ${rounds[w]} — ★ 1부 = 관리 페이지를 "운영판" 꼴(시안 B 구성 · 밝은 파스텔)로 + [작업] 화면 키우기(폰만으로 작업 상태 관리) · 2부 = R147 1부가 남긴 화면 흠 다섯` },
        stage: variant === 'mixed' && w === 'Verify' ? { round: 'V132', n: 0, m: 0, name: '-', at: kst(now - 3600_000), table: [], history: [] } : { round: w === 'Design' ? '-' : rounds[w], n: 6, m: 8, name: STAGE, at: kst(now - 3 * 3600_000), table, history: hist(6) },
      },
    ]),
  );
  let todo = '';
  try {
    todo = readFileSync(path.join(root, '찬종-확인.md'), 'utf8');
  } catch {
    todo = '## 00. 지금 하실 것\n\n**하실 것**\n1. 시험';
  }
  const lines = todo.split(/\r?\n/);
  const s = lines.findIndex((l) => /^##\s+00\./.test(l));
  const e = lines.findIndex((l, i) => i > s && /^##\s/.test(l));
  const section = lines.slice(Math.max(0, s), e < 0 ? lines.length : e).join('\n');
  const LONG_TOP = `STATUS: 끝 — 1부(684c79ab + 덧 3cd70c7c) · 2부(관리 페이지 287b2a45) — 실 반영 = 설계 창(2부는 아래 "설계가 실 반영 때 할 것") · 가장 긴 맨 위 한 줄을 보려고 덧붙인 글 ${'가나다라'.repeat(20)}`.slice(0, 240);
  const reports = Array.from({ length: 20 }, (_, i) => ({ name: i === 0 ? 'R147' : i === 1 ? 'V131-2' : `${'RGV'[i % 3]}${140 - i}${i % 4 === 0 ? '-2' : ''}`, at: new Date(now - i * 5 * 3600_000).toISOString(), top: i === 0 ? LONG_TOP : `STATUS: 완료 — 시험 보고 ${i}`, bytes: 1000 + i }));
  const bodies = { reports: {}, todo };
  for (const r of reports) bodies.reports[r.name] = `${r.top}\n\n<script>window.__xss = 1</script><img src=x onerror="window.__xss=2">\n${'━'.repeat(60)}\n본문 시험 줄 — 고정폭 · 칸 안 스크롤\n`;
  bodies.reports.R147 = `${LONG_TOP}\n${'긴 보고 본문 한 줄 — 가장 긴 것(200KB) · 고정폭으로 그대로 · 줄 바꿈 · 공백 유지 · <b>굵게 아님</b>\n'.repeat(1600)}`.slice(0, 200 * 1024);
  const work = {
    at: new Date(now - 30_000).toISOString(),
    stages,
    repo: { ahead: 2, dirty: 7, head: 'c0ffee12 R148 1부: 관리 페이지 운영판' },
    reports,
    todo: { title: lines[s]?.replace(/^##\s+/, '') ?? '', count: 4, section, bytes: todo.length },
    flow: { web: { n: 6, of: 25, chunks: ['352', '353', '354', '355', '356', '357'] }, material: { n: 136, chunks: ['398', '399', '400', '401'] }, judge: { n: 49, chunks: ['392', '393', '394', '395', '396', '397'] }, fix: { n: 54, judgeN: 42, chunks: ['고침-19'] } },
    gpt: { jobs: [{ id: '20261210-144258427-고침-19', label: '고침-19', state: 'done', startedAt: '2026-12-10 14:42:58', endedAt: '2026-12-10 14:45:23', min: '2.4', last: '42장 저장을 마쳤습니다' }], running: 1, queued: 0, limited: variant === 'mixed' },
  };
  // R149 A-3 — 일꾼이 남기는 가장 긴 "창 꺼짐 · 까닭" 줄(기록 줄이 무너지지 않는지 — 맨 끝 = 가장 새 줄)
  ev.push(`${kst(now - 20_000)} [Gen] 창 꺼짐 · 까닭: 터미널 프로세스 끝남(pid 33680 · 같이 든 창 Main·Verify·Design) · 끝난 때 15:46:00~15:47:00 · 그 사이 새로 뜬 것 chrome-headless-shell.exe×4, node.exe×3, powershell.exe×2, conhost.exe×2, SearchFilterHost.exe, sleep.exe · 오류 기록 Application Error 1000(WindowsTerminal.exe), Windows Error Reporting 1001`);
  const status = { uptimeSec: 52_000, memUsedPct: 44, memUsedGb: 14.1, memTotalGb: 32, diskFreeGb: 512, db: 'healthy', windows, events: ev.slice(-200), gpt: '대기 0줄' };
  mkdirSync(dataDir, { recursive: true });
  const at = variant === 'off' ? new Date(now - 10 * 60_000).toISOString() : new Date(now).toISOString();
  writeFileSync(path.join(dataDir, 'desktop-status.json'), JSON.stringify({ at, data: status, work }));
  writeFileSync(path.join(dataDir, 'desktop-bodies.json'), JSON.stringify({ at, hash: 'fake', ...bodies }));
  return { status, work, bodies };
}

/** 화면 전체 · 칸 안 스크롤 · 가로 스크롤 · 넘침 · 작은 단추 — 뜻한 칸(세로)만: qa-main(내용 칸) · qa-sheet-body · qa-pre · qa-side · qa-plan · qa-modal · qa-log-short · modal */
export const LAYOUT_JS = `JSON.stringify((() => {
  const se = document.scrollingElement;
  const pageV = Math.max(0, se.scrollHeight - innerHeight), pageH = Math.max(0, se.scrollWidth - innerWidth);
  const OKV = /^(qa-main|qa-sheet-body|qa-pre|qa-side|qa-plan|qa-modal|qa-log|modal|confirm-)/;
  const scrollers = [], hscroll = [], clip = [];
  for (const e of document.querySelectorAll('body *')) {
    const cs = getComputedStyle(e);
    if (!e.getClientRects().length || cs.display === 'none' || cs.visibility === 'hidden') continue;
    const nm = String(e.className && e.className.baseVal === undefined ? e.className : e.tagName).trim().split(/\\s+/)[0] || e.tagName;
    if (/(auto|scroll)/.test(cs.overflowX) && e.scrollWidth > e.clientWidth + 1) hscroll.push(nm);
    if (/(auto|scroll)/.test(cs.overflowY) && e.scrollHeight > e.clientHeight + 1 && !OKV.test(nm)) scrollers.push(nm);
    const r = e.getBoundingClientRect();
    if ((r.right > innerWidth + 1 || r.left < -1) && cs.position !== 'fixed' && r.width > 0) {
      let cut = false; for (let p = e.parentElement; p; p = p.parentElement) { const s = getComputedStyle(p); if (/(auto|scroll|hidden|clip)/.test(s.overflowX)) { cut = true; break; } }
      if (!cut) clip.push(nm);
    }
  }
  const small = [...document.querySelectorAll('button, a.qa-nav-item, a.qa-tab, select, input:not([type=checkbox]):not([type=hidden])')].filter((b) => b.getClientRects().length && getComputedStyle(b).visibility !== 'hidden').filter((b) => { const r = b.getBoundingClientRect(); const min = b.matches('.qa-pills button') ? 35.5 : b.matches('a.qa-nav-item') ? 39.5 : 43.5; return r.height < min && r.width > 0; }).map((b) => (b.textContent || b.getAttribute('aria-label') || b.className).trim().slice(0, 12));
  const wrap = [...document.querySelectorAll('.qa-table-wrap:not(.stack) .qa-table td')].filter((td) => td.getClientRects().length).filter((td) => { const bs = []; const tw = document.createTreeWalker(td, NodeFilter.SHOW_TEXT); for (let t = tw.nextNode(); t; t = tw.nextNode()) { if (!t.textContent.trim()) continue; const rg = document.createRange(); rg.selectNodeContents(t); for (const r of rg.getClientRects()) if (r.width > 0 && r.height > 0) bs.push(r.top + r.height / 2); } bs.sort((x, y) => x - y); const lh = parseFloat(getComputedStyle(td).fontSize) * 1.2; let lines = bs.length ? 1 : 0; for (let i = 1; i < bs.length; i += 1) if (bs[i] - bs[i - 1] > lh * 0.6) lines += 1; return lines > 1; }).map((td) => td.textContent.trim().slice(0, 12));
  const stacked = document.querySelectorAll('.qa-table-wrap.stack').length;
  return { pageV, pageH, scrollers: [...new Set(scrollers)], hscroll: [...new Set(hscroll)], clip: [...new Set(clip)].slice(0, 5), small: [...new Set(small)].slice(0, 6), wrap: [...new Set(wrap)].slice(0, 4), stacked, xss: window.__xss ?? 0 };
})())`;

/** 정렬 게이트 A(관리 페이지) — 허용 1px */
export const ALIGN_JS = `JSON.stringify((() => {
  const vis = (e) => e && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).display !== 'none';
  const R = (e) => e.getBoundingClientRect();
  const out = [];
  const add = (k, what, d) => out.push(k + ' ' + what + ' ' + Math.round(d * 10) / 10);
  // A1 — 가운데 맞춤 줄(.qa-r · .qa-head · .qa-sec-head · .qa-win 첫 줄 · .qa-flow-row · 아래 탭 · 왼쪽 메뉴 줄)의 직속 칸 세로 가운데 차
  for (const row of document.querySelectorAll('.qa-r, .qa-head, .qa-sec-head, .qa-flow-row, .qa-nav-item, .qa-steps li')) {
    if (!vis(row)) continue;
    const kids = [...row.children].filter((c) => vis(c) && !c.matches('.qa-prog, .qa-dot, .qa-side-sep'));
    if (kids.length < 2) continue;
    const cs = getComputedStyle(row);
    if (cs.display.includes('flex') && cs.flexWrap === 'wrap') continue;
    // 글끼리 기준선으로 맞춘 줄(기록 · 끝난 판 · 덧 줄)은 기준선을 본다 — 세로 가운데가 아니다(docs/29 A1 "글끼리는 기준선")
    if (/baseline/.test(cs.alignItems)) continue;
    const cy = kids.map((c) => { const r = R(c); return r.top + r.height / 2; });
    const d = Math.max(...cy) - Math.min(...cy);
    if (d > 1.01) add('A1', (row.className || row.tagName).split(' ')[0] + ':' + (row.textContent || '').trim().slice(0, 10), d);
  }
  for (const w of document.querySelectorAll('.qa-win')) {
    if (!vis(w)) continue;
    // 휴대폰 꼴(R148 gpt 1순위)은 판 · 단계 이름이 둘째 줄 — 첫 줄(이름 ↔ 단추)만 본다(둘째 줄은 A7 왼쪽 끝 · A2 세로선이 본다)
    const nm = w.querySelector('.qa-win-name'), mn = w.querySelector('.qa-win-main'), bt = w.querySelector('.qa-win-btn');
    const ownLine = vis(mn) && vis(nm) && R(mn).top >= Math.max(R(nm).bottom, vis(bt) ? R(bt).bottom : 0) - 1;
    const a = (ownLine ? [nm, bt] : [nm, mn, bt]).filter(vis);
    const cy = a.map((c) => { const r = R(c); return r.top + r.height / 2; });
    const d = Math.max(...cy) - Math.min(...cy);
    if (d > 1.01) add('A1', 'qa-win:' + w.dataset.qaWin, d);
  }
  // A2 — 같은 역할 칸 세로선(같은 상자 안 줄끼리)
  const cols = [['.qa-win', ['.qa-win-name:L', '.qa-win-main:L', '.qa-win-btn:R']], ['.qa-feed-row', ['.t:L', '.who:L', '.msg:L']], ['.qa-flow-row', ['.lab:L', '.qa-hbar:L', '.qa-hbar:R', '.n:R']], ['.qa-repline', ['.nm:L', '.dt:L', '.tp:L']], ['.qa-r', ['.k:L', '.v:R']], ['.qa-strip > a', []], ['.qa-tab', []], ['.qa-nav-item', []]];
  const groups = new Map();
  for (const [sel, parts] of cols) {
    for (const row of document.querySelectorAll(sel)) {
      if (!vis(row)) continue;
      const box = row.parentElement;
      const key = sel + '|' + (groups.has(box) ? '' : '');
      if (!groups.has(box)) groups.set(box, {});
      const g = groups.get(box);
      for (const p of parts) {
        const [cs, side] = p.split(':');
        const c = row.querySelector(':scope > ' + cs) || row.querySelector(cs);
        if (!vis(c)) continue;
        // 줄의 왼쪽 끝에서 잰 거리(줄이 같은 왼쪽 끝을 쓰는 것은 A7)
        const v = side === 'L' ? R(c).left - R(row).left : R(row).right - R(c).right;
        (g[sel + p] = g[sel + p] || []).push(v);
      }
      if (!parts.length && (sel === '.qa-strip > a' || sel === '.qa-tab')) (g[sel + 'w'] = g[sel + 'w'] || []).push(R(row).width);
      if (sel === '.qa-nav-item') (g[sel + 'L'] = g[sel + 'L'] || []).push(R(row).left);
    }
  }
  for (const [box, g] of groups) for (const [k, vs] of Object.entries(g)) { if (vs.length < 2) continue; const d = Math.max(...vs) - Math.min(...vs); if (d > 1.01) add('A2', k, d); }
  // A7 — 같은 열(.qa-col · .qa-page-body · .qa-grid-auto 의 한 열) 칸들의 왼쪽 · 오른쪽 끝
  for (const col of document.querySelectorAll('.qa-col, .qa-page')) {
    const secs = [...col.children].filter((c) => vis(c) && c.matches('.qa-sec, .qa-box, .qa-table-wrap'));
    if (secs.length < 2) continue;
    const L = secs.map((s) => R(s).left), Rr = secs.map((s) => R(s).right);
    if (Math.max(...L) - Math.min(...L) > 1.01) add('A7', 'left ' + (col.className || '').split(' ')[0], Math.max(...L) - Math.min(...L));
    if (Math.max(...Rr) - Math.min(...Rr) > 1.01) add('A7', 'right ' + (col.className || '').split(' ')[0], Math.max(...Rr) - Math.min(...Rr));
  }
  // A9 (R149 E-5) — 본문(.qa-main > .qa-page)이 내용 칸(메뉴 뺀 폭 · 스크롤 막대 뺀 안쪽)의 가운데: 왼쪽 여백 ↔ 오른쪽 여백 차 ≤ 1px(docs/27 §1 가운데 · 좌우 대칭)
  for (const pg of document.querySelectorAll('.qa-main > .qa-page')) {
    if (!vis(pg)) continue;
    const m = pg.parentElement; const mr = R(m); const pr = R(pg);
    const l = pr.left - mr.left - m.clientLeft, rr = mr.left + m.clientLeft + m.clientWidth - pr.right;
    if (Math.abs(l - rr) > 1.01) add('A9', 'qa-page 좌 ' + Math.round(l) + ' · 우 ' + Math.round(rr), Math.abs(l - rr));
  }
  // A8 — overflow hidden 상자(.qa-box · .qa-table-wrap · .qa-hbar · .qa-prog) 밖으로 나간 자식(… 줄임 글은 뺌 — 뜻한 줄임)
  for (const box of document.querySelectorAll('.qa-box, .qa-table-wrap, .qa-sheet, .qa-strip, .qa-tabs')) {
    if (!vis(box)) continue;
    const b = R(box);
    for (const c of box.querySelectorAll('*')) {
      if (!vis(c)) continue;
      const cs = getComputedStyle(c);
      if (cs.position === 'fixed') continue;
      let sc = false; for (let p = c.parentElement; p && p !== box; p = p.parentElement) { const s = getComputedStyle(p); if (/(auto|scroll)/.test(s.overflowY + s.overflowX) || (s.textOverflow === 'ellipsis' && /hidden/.test(s.overflowX))) { sc = true; break; } }
      if (sc || cs.textOverflow === 'ellipsis') continue;
      const r = R(c);
      if (r.width === 0 || r.height === 0) continue;
      const o = Math.max(b.left - r.left, r.right - b.right, b.top - r.top, r.bottom - b.bottom);
      if (o > 1.01) { add('A8', (box.className || '').split(' ')[0] + '>' + (c.className || c.tagName).toString().split(' ')[0], o); break; }
    }
  }
  return out.slice(0, 12);
})())`;

/** 대비 — 보이는 글 마디의 글자색 ↔ 칠해진 바탕(조상을 올라가며 처음 만난 불투명 바탕 · 투명도 섞음) · 큰 글(24px · 굵은 18.66px) 3 */
export const DIM_JS = `JSON.stringify((() => {
  const parse = (c) => { const m = c.match(/rgba?\\(([^)]+)\\)/); if (!m) return null; const p = m[1].split(/[ ,\\/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const L = (c) => 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
  const mix = (f, b) => ({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 });
  const hex = (c) => '#' + [c.r, c.g, c.b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  const bgOf = (e) => { const stack = []; for (let p = e; p; p = p.parentElement) { const cs = getComputedStyle(p); if (cs.backgroundImage && cs.backgroundImage !== 'none') return null; const c = parse(cs.backgroundColor); if (c && c.a > 0) { stack.push(c); if (c.a >= 0.999) break; } } let b = { r: 255, g: 255, b: 255, a: 1 }; for (let i = stack.length - 1; i >= 0; i -= 1) b = mix(stack[i], b); return b; };
  const fadedOf = (e) => { let o = 1; for (let p = e; p; p = p.parentElement) o *= Number(getComputedStyle(p).opacity); return o; };
  const pairs = new Map(); const fails = []; let n = 0, skip = 0;
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let t = tw.nextNode(); t; t = tw.nextNode()) {
    if (!t.textContent.trim()) continue;
    const e = t.parentElement; if (!e || !e.getClientRects().length) continue;
    const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    if (fadedOf(e) < 0.95) { skip += 1; continue; }
    const bg = bgOf(e); if (!bg) { skip += 1; continue; }
    const fg0 = parse(cs.color); if (!fg0) continue;
    const fg = mix(fg0, bg);
    const a = L(fg), b = L(bg); const cr = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    const size = parseFloat(cs.fontSize), bold = Number(cs.fontWeight) >= 700; const big = size >= 24 || (bold && size >= 18.66);
    const need = big ? 3 : 4.5; n += 1;
    const k = hex(fg) + ' / ' + hex(bg); const old = pairs.get(k); if (!old || old.min > cr) pairs.set(k, { min: cr, need, ex: t.textContent.trim().slice(0, 14) });
    if (cr < need - 0.005) fails.push(k + ' ' + cr.toFixed(2) + ' "' + t.textContent.trim().slice(0, 12) + '"');
  }
  return { n, skip, fails: [...new Set(fails)].slice(0, 8), pairs: [...pairs.entries()].map(([k, v]) => [k, Math.round(v.min * 100) / 100, v.need, v.ex]) };
})())`;

export const SIZES148 = {
  m360s: [360, 600, true, 2, '아이폰 SE · 옛 갤럭시 360×600'],
  m360: [360, 640, true, 3, '갤럭시 S25 360×640'],
  m390: [390, 844, true, 3, '아이폰 390×844'],
  'fold-c': [344, 882, true, 2.625, '폴드 접은 바깥 344×882'],
  'ipadmini-p': [744, 1003, true, 2, '아이패드 미니 세로 744×1003'],
  'ipadmini-l': [1133, 614, true, 2, '아이패드 미니 가로 1133×614'],
  pc: [1280, 720, false, 1, 'PC 1280×720'],
  fhd: [1920, 1080, false, 1, 'PC 1920×1080'],
  'pc-z125': [1024, 576, false, 1.25, '1280×720 브라우저 125%'],
  'pc-z150': [853, 480, false, 1.5, '1280×720 브라우저 150%'],
};

// ── 화면 — 운영판 전 화면 × 10크기 × 두 엔진(파스텔 한 테마) · admin-check.mjs 의 shots 가 부른다
export const SCREENS = [
  ['login', '/', null],
  ['setup', '/setup#nope', null],
  ['work', '/', 'auth'],
  ['work-win', '/', 'auth', 'win'],
  ['work-report', '/', 'auth', 'report'],
  ['work-todo', '/', 'auth', 'todo'],
  ['work-open', '/', 'auth', 'open'],
  ['work-close', '/', 'auth', 'close'],
  ['work-power', '/', 'auth', 'power'],
  ['work-flow', '/', 'auth', 'flow'],
  ['work-mixed', '/', 'auth', 'mixed'],
  ['work-off', '/', 'auth', 'off'],
  ['dashboard', '/dashboard', 'auth'],
  ['accounts', '/accounts', 'auth'],
  ['accounts-filter', '/accounts', 'auth', 'filter'], // R150 B-4 — 휴대폰 거르기 창(PC 는 펼친 꼴 그대로라 누를 것 없음)
  ['account', '/accounts/{acc}', 'auth'],
  ['account-suspend', '/accounts/{acc}', 'auth', '정지'],
  ['account-grant', '/accounts/{acc}', 'auth', '포인트 주기'],
  ['reports', '/reports?all=1', 'auth'],
  ['questions', '/questions', 'auth'],
  ['question', '/questions/{q}', 'auth'],
  ['stats', '/stats', 'auth'],
  ['stats-hint', '/stats', 'auth', 'hint'], // R172 — 약한 힌트 카드 표를 편 꼴
  ['notice', '/ops/notice', 'auth'],
  ['rooms', '/ops/rooms', 'auth'],
  ['server', '/ops/server', 'auth'],
  ['server-ask', '/ops/server', 'auth', 'ask'], // R151 A — 휴대폰은 "게임 서버 다시 켜기 ›" 줄 → 창 → [게임 서버 다시 켜기] → 확인 물음 · PC 는 단추 바로
  ['server-sheet', '/ops/server', 'auth', 'restartsheet'], // R151 A — 휴대폰 다시 켜기 창(PC 는 누를 것 없음)
  ['server-plan', '/ops/server', 'auth'], // R151 A — 예약이 걸린 상태(restart-plan.json · 공지 후 5분)
  ['server-plan-sheet', '/ops/server', 'auth', 'restartsheet'],
  ['server-down', '/ops/server', 'auth'], // R151 A — 서버 응답 없음(가짜 /api/server 응답)
  ['server-down-sheet', '/ops/server', 'auth', 'restartsheet'],
  ['server-long', '/ops/server', 'auth'], // R151 A — 가장 긴 상태: 서비스 둘 안 켜짐(이름 · 상태 글) + 예약 30분 + 가장 긴 버전 글
  ['server-long-sheet', '/ops/server', 'auth', 'restartsheet'],
  ['server-real', '/ops/server', 'auth'], // R152 D-2 — 실제로 올 수 있는 가장 긴 값(버전 8자 + 날짜 · 접속/방/혼자 하기 세 자리 · 서비스 둘 deactivating + 예약 30분)
  ['server-real-sheet', '/ops/server', 'auth', 'restartsheet'],
  ['server-svc', '/ops/server', 'auth', 'svcsheet'], // R152 D-2 — 휴대폰 서비스 줄 → 창(서비스마다 한 줄 · 모두 active)
  ['server-real-svc', '/ops/server', 'auth', 'svcsheet'], // R152 D-2 — 실제 가장 긴 값에서 서비스 창
  ['server-sheet-closed', '/ops/server', 'auth', 'restartclose'], // R151 A — 창 열고 [닫기] → 첫 화면 그대로(줄 · 좌표 · 스크롤 0)
  ['server-sheet-esc', '/ops/server', 'auth', 'restartesc'], // R151 A — 창 열고 Esc
  ['backups', '/ops/backups', 'auth'],
  ['logs', '/ops/logs', 'auth'],
  ['alerts', '/alerts', 'auth'],
  ['audit', '/audit', 'auth'],
  ['settings', '/settings', 'auth'],
  ['more', '/more', 'auth', 'mobile'],
];
async function act148(c, P, act) {
  if (act === 'hint') {
    await P.click('[data-qa-hint-open]');
    await P.waitForTimeout(300);
    await P.evaluate("document.querySelector('[data-qa-hints]').scrollIntoView({ block: 'start' })");
  } else if (act === 'win') await P.click('[data-qa-win="Main"]');
  else if (act === 'report') await P.click('[data-qa-report="R147"]');
  else if (act === 'todo') await P.click('[data-qa-todo-more]');
  else if (act === 'restartclose' || act === 'restartesc') {
    if (await P.$('[data-qa-row="restart"]')) {
      await P.click('[data-qa-row="restart"]');
      await P.waitForTimeout(400);
      if (act === 'restartesc') await P.keyboard.press('Escape');
      else await P.click('[data-qa-sheet="restart"] [data-qa-sheet-close]');
    }
  } else if (act === 'svcsheet') { if (await P.$('[data-qa-row="services"]')) await P.click('[data-qa-row="services"]'); // R152 D-2
  } else if (act === 'restartsheet') { if (await P.$('[data-qa-row="restart"]')) await P.click('[data-qa-row="restart"]'); }
  else if (act === 'ask') {
    if (await P.$('[data-qa-row="restart"]')) { await P.click('[data-qa-row="restart"]'); await P.waitForTimeout(300); }
    await P.click('[data-qa-restart]');
  } else if (act === 'filter') { if (await P.$('.qa-filter-sum button')) await P.click('.qa-filter-sum button'); }
  else if (act === 'open') {
    fakeDesk(c.ROOT, c.dataDir, 'mixed');
    await P.reload();
    await P.waitForTimeout(900);
    await P.click('[data-qa-open="Gen"]');
    await P.click('[data-qa-say="resume"]').catch(() => {});
  } else if (act === 'close') await P.click('[data-qa-close="Design"]');
  else if (act === 'power') await P.click('[data-qa-power="shutdown"]');
  else if (act === 'flow') await P.click('[data-qa-flow="judge"]');
  else if (act === 'mixed' || act === 'off') {
    fakeDesk(c.ROOT, c.dataDir, act);
    await P.reload();
  } else if (act !== 'mobile') await P.getByRole('button', { name: act }).first().click();
}
// ★ R150 — 휴대폰 첫 화면: 보이는 바닥 = 아래 탭(.qa-tabs) 위 · 없으면 창 높이
const R150_FIRST_JS = `JSON.stringify((() => {
  const tabs = [...document.querySelectorAll('.qa-tabbar, .qa-tabs, nav.qa-bottom')].find((e) => e.getClientRects().length);
  const visBot = Math.round(tabs ? tabs.getBoundingClientRect().top : innerHeight);
  const btnE = document.querySelector('[data-qa-restart]');
  const btn = btnE ? (() => { const r = btnE.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), fits: r.bottom <= visBot + 0.5 }; })() : null;
  const rows = [...document.querySelectorAll('.qa-box > .qa-r')].filter((e) => e.getClientRects().length).map((e) => Math.round(e.getBoundingClientRect().height));
  const items = [...document.querySelectorAll('[data-qa-acc-row], .qa-acc-card, .qa-table-wrap tbody tr, .qa-stack > *')].filter((e) => e.getClientRects().length);
  const firstItem = items[0] ? Math.round(items[0].getBoundingClientRect().top) : null;
  const fullItems = items.filter((e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= visBot + 0.5; }).length;
  const filt = document.querySelector('[data-qa-filters]');
  // ★ R151 A — 휴대폰 "게임 서버 다시 켜기 ›" 한 줄(있으면) · 그 오른쪽 값 · 창(열렸으면)의 안 스크롤
  const rowE = document.querySelector('[data-qa-row="restart"]');
  const row = rowE && rowE.getClientRects().length ? (() => { const r = rowE.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), fits: r.bottom <= visBot + 0.5, v: (rowE.querySelector('.v')?.textContent ?? '').trim() }; })() : null;
  const sh = document.querySelector('[data-qa-sheet="restart"] .qa-sheet-body');
  // [예약 취소]가 제 줄 값 칸(.v — 넘치면 … 로 자르는 칸) 안에 다 보이나(R151 사진: 폴드 접은 344 에서 긴 날짜에 밀려 잘렸다)
  const cancelE = sh ? [...sh.querySelectorAll('button')].find((b) => b.textContent.includes('예약 취소')) : null;
  const cancel = cancelE ? (() => { const r = cancelE.getBoundingClientRect(); const v = cancelE.closest('.v') || cancelE.parentElement; const vr = v.getBoundingClientRect(); return { ok: r.width > 0 && r.right <= vr.right + 0.5 && r.left >= vr.left - 0.5 && v.scrollWidth <= v.clientWidth + 1, r: Math.round(r.right), vr: Math.round(vr.right) }; })() : null;
  const sheet = sh ? { scroll: sh.scrollHeight - sh.clientHeight, top: Math.round(sh.closest('.qa-sheet').getBoundingClientRect().top), bottom: Math.round(sh.closest('.qa-sheet').getBoundingClientRect().bottom), cancel } : null;
  return { row, sheet, visBot, btn, rowH: rows.length ? [Math.min(...rows), Math.max(...rows)] : null, nItems: items.length, firstItem, fullItems, filtH: filt ? Math.round(filt.getBoundingClientRect().height) : null };
})())`;
// ★★★ R152 D — "언제" 묶음(공지 후 5분이 든 .seg): 줄마다 단추 수 · 폭 → 한 줄(4) 또는 2 × 2(줄마다 둘 · 같은 폭 ±1 · 두 칸이 묶음 폭을 반씩) · 3 + 1 같은 꼴은 걸림
//   서버 칸 값(.qa-detail .qa-r > .v): … 로 잘림(scrollWidth > clientWidth) · 줄 수(높이 ÷ 줄 높이)
const R152_JS = `JSON.stringify((() => {
  const segE = [...document.querySelectorAll('.seg')].find((s) => s.getClientRects().length && s.textContent.includes('공지 후 5분'));
  let seg = null;
  if (segE) {
    const bs = [...segE.querySelectorAll('.seg-btn')].map((b) => b.getBoundingClientRect());
    const rows = []; for (const r of bs) { const row = rows.find((x) => Math.abs(x.top - r.top) < 4); if (row) row.w.push(r.width); else rows.push({ top: r.top, w: [r.width] }); }
    const layout = rows.map((x) => x.w.length).join('+');
    const flat = rows.length === 1;
    const grid = rows.length === 2 && rows.every((x) => x.w.length === 2) && Math.max(...bs.map((r) => r.width)) - Math.min(...bs.map((r) => r.width)) <= 1;
    const sr = segE.getBoundingClientRect();
    const inside = bs.every((r) => r.left >= sr.left - 0.5 && r.right <= sr.right + 0.5);
    const cut = [...segE.querySelectorAll('.seg-btn')].some((b) => b.scrollWidth > b.clientWidth + 1);
    // 칸 꼴(2 × 2)이면 펼친 꼴처럼 제 줄 전체 폭(부모 줄 안쪽 폭) · 이름("언제") 옆에 붙지 않음 — R152 사진으로 찾음
    const pr = segE.parentElement.getBoundingClientRect(); const lab = segE.parentElement.querySelector('.qa-label');
    const narrow = rows.length === 2 && (sr.width < pr.width - 1 || (lab && Math.abs(lab.getBoundingClientRect().top - sr.top) < 8));
    seg = { layout, w: bs.map((r) => Math.round(r.width * 10) / 10).join('/'), segW: Math.round(sr.width), ok: (flat || grid) && inside && !cut && !narrow, why: [!(flat || grid) ? '한 줄도 2×2 도 아님' : '', !inside ? '묶음 밖' : '', cut ? '단추 글 잘림' : '', narrow ? '칸 꼴이 줄 폭보다 좁음/이름 옆 ' + Math.round(sr.width) + '<' + Math.round(pr.width) : ''].filter(Boolean).join(' ') };
  }
  const vs = [...document.querySelectorAll('.qa-detail .qa-r > .v, .qa-sheet .qa-r > .v')].filter((v) => v.getClientRects().length);
  const kOf = (v) => (v.parentElement.querySelector('.k')?.textContent ?? '').trim();
  // 글 줄 수 = 값 칸 안 글(단추 · 그림 빼고)의 줄 상자 윗변 가짓수 — 높이 ÷ 줄 높이는 [예약 취소] 단추(44px)가 든 줄을 두 줄로 셌다
  const lines = (v) => { const tops = []; const w = document.createTreeWalker(v, NodeFilter.SHOW_TEXT); for (let t = w.nextNode(); t; t = w.nextNode()) { if (!t.textContent.trim() || t.parentElement.closest('button')) continue; const rg = document.createRange(); rg.selectNodeContents(t); for (const r of rg.getClientRects()) if (r.width > 0 && !tops.some((x) => Math.abs(x - r.top) < 6)) tops.push(r.top); } return tops.length; };
  const trunc = vs.filter((v) => v.scrollWidth > v.clientWidth + 1 || v.scrollHeight > v.clientHeight + 1).map(kOf);
  const multi = vs.filter((v) => lines(v) >= 2).map((v) => kOf(v) + ' ' + lines(v));
  const over = vs.filter((v) => lines(v) >= 3).map((v) => kOf(v) + ' ' + lines(v));
  const svcS = document.querySelector('[data-qa-sheet="services"] .qa-sheet-body');
  const svc = svcS ? { scroll: svcS.scrollHeight - svcS.clientHeight, rows: svcS.querySelectorAll('.qa-r').length } : null;
  return { seg, trunc, multi, over, svc };
})())`;
/** c = { ROOT, dataDir, OUT, SHOTS, ADMIN_PORT, cookie, acc, q, args } */
export async function shots148(c) {
  const { chromium, webkit } = await import('playwright');
  const arg = (k) => c.args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
  const only = arg('only')?.split(',');
  const onlySize = arg('size')?.split(',');
  const onlyEng = arg('engine');
  mkdirSync(c.SHOTS, { recursive: true });
  const rows = ['| 엔진 | 크기 | 화면 | 화면 스크롤(세로/가로) | 가로 스크롤 칸 | 뜻하지 않은 칸 스크롤 | 화면 밖 넘침 | 작은 단추 | 표 칸 줄바뀜 | 쌓인 표 | 정렬 A | 대비 실패 | 판정 | 사진 |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|'];
  const pairs = new Map();
  let n = 0;
  let fail = 0;
  let dimN = 0;
  for (const [engName, eng] of [['chromium', chromium], ['webkit', webkit]]) {
    if (onlyEng && onlyEng !== engName) continue;
    // ★ R148 이어 하기: WebKit(윈도용 Playwright)은 한 화면(page)을 여러 번 다시 읽으면 가끔 멈춘다(앱이 아니라 도구 — 같은 누르기를 새 화면에서 하면 1.5초에 끝남 · tmp/r148/wk-click.mjs)
    //   → 화면마다 새 창(context) · 한 칸 45초 감시 — 넘으면 "엔진 멈춤(시험 도구)"으로 적고 브라우저를 새로 띄워 다음 칸으로(시험 전체가 멈추지 않게)
    let browser = await eng.launch({ headless: true });
    for (const [sz, [w, h, touch, dpr]] of Object.entries(SIZES148)) {
      if (onlySize && !onlySize.includes(sz)) continue;
      for (const [name, url, auth, act] of SCREENS) {
        if (only && !only.some((o) => name === o || name.startsWith(`${o}-`))) continue;
        if (act === 'mobile' && w >= 760) continue;
        const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: touch, isMobile: false, ...(/^server-(down|long|real|svc)/.test(name) ? { serviceWorkers: 'block' } : {}) }); // R151: 가짜 응답(route)은 서비스 워커가 낸 요청을 못 본다
        let stuck = false;
        const watch = new Promise((r) => setTimeout(() => { stuck = true; r('stuck'); }, 45_000));
        const one = (async () => {
        const P = await ctx.newPage();
        fakeDesk(c.ROOT, c.dataDir, 'long');
        if (auth) await ctx.addCookies([{ name: 'qa', value: c.cookie, domain: 'localhost', path: '/', httpOnly: true, sameSite: 'Strict' }]);
        // ★ R151 A — [서버] 세 상태: 예약 걸림(진짜 관리 서버가 읽는 restart-plan.json) · 응답 없음(가짜 /api/server 응답 — 시험 서버 · 실 서버 안 건드림) · 보통
        const planF = path.join(c.dataDir, 'restart-plan.json');
        if (name.startsWith('server-plan')) writeFileSync(planF, JSON.stringify({ at: new Date(Date.now() + 5 * 60_000).toISOString(), minutes: 5 }));
        else rmSync(planF, { force: true });
        if (name.startsWith('server-long')) {
          const nowL = Date.now();
          await P.route('**/api/server', (r) => r.fulfill({ json: { status: { uptimeSec: 352000, release: 'a10a4255-hotfix-longest', releaseAt: new Date(nowL - 86400_000).toISOString(), memTotal: 16e9, memUsed: 15.9e9, diskTotal: 4.8e11, diskUsed: 4.79e11, autoRestarts: 12345, rebootRequired: true, services: { postgresql: 'active', quizdojang: 'activating', cloudflared: 'failed', 'quizdojang-admin': 'inactive' } }, healthy: false, live: { online: 12345, rooms: 999, soloActive: 888 }, lastBackup: null, restartPlan: { at: new Date(nowL + 30 * 60_000).toISOString(), minutes: 30 } } }));
        }
        if (name === 'server-svc') { // R152 D-2 — 보통 상태(서비스 넷 active · 응답 함) — 시험 서버에는 도우미가 없어 서비스 줄이 안 나온다
          await P.route('**/api/server', (r) => r.fulfill({ json: { status: { uptimeSec: 3600, release: '054b67c8', releaseAt: new Date(Date.now() - 3600_000).toISOString(), memTotal: 16e9, memUsed: 3e9, diskTotal: 4.8e11, diskUsed: 9e10, autoRestarts: 0, rebootRequired: false, services: { postgresql: 'active', quizdojang: 'active', cloudflared: 'active', 'quizdojang-admin': 'active' } }, healthy: true, live: { online: 3, rooms: 1, soloActive: 0 }, lastBackup: null, restartPlan: null } }));
        }
        if (name.startsWith('server-real')) {
          // ★ R152 D-2 — 실제 값의 가장 긴 꼴: 버전 = 04-release.sh 의 git 8자 · 날짜(stat 시각) · 지금 = 세 자리 수 셋 · 서비스 = 관리 페이지가 열려 있으면 관리(quizdojang-admin) · 터널(cloudflared)은 active —
          //   안 켜질 수 있는 둘(postgresql · quizdojang)이 가장 긴 상태 낱말(deactivating)일 때
          const nowR = Date.now();
          await P.route('**/api/server', (r) => r.fulfill({ json: { status: { uptimeSec: 352000, release: '054b67c8', releaseAt: new Date(nowR - 86400_000).toISOString(), memTotal: 16e9, memUsed: 15.9e9, diskTotal: 4.8e11, diskUsed: 4.79e11, autoRestarts: 999, rebootRequired: true, services: { postgresql: 'deactivating', quizdojang: 'deactivating', cloudflared: 'active', 'quizdojang-admin': 'active' } }, healthy: false, live: { online: 999, rooms: 999, soloActive: 999 }, lastBackup: null, restartPlan: { at: new Date(nowR + 30 * 60_000).toISOString(), minutes: 30 } } }));
        }
        if (name.startsWith('server-down')) await P.route('**/api/server', (r) => r.fulfill({ json: { status: null, healthy: false, live: null, lastBackup: null, restartPlan: null } }));
        await P.goto(`http://localhost:${c.ADMIN_PORT}${url.replace('{acc}', c.acc).replace('{q}', c.q)}`);
        await P.waitForTimeout(1100);
        let actErr = '';
        if (act) {
          await act148(c, P, act).catch((e) => (actErr = String(e.message).split('\n')[0].slice(0, 60)));
          await P.waitForTimeout(700);
        }
        const m = JSON.parse(await P.evaluate(LAYOUT_JS));
        const al = JSON.parse(await P.evaluate(ALIGN_JS));
        const dm = JSON.parse(await P.evaluate(DIM_JS));
        dimN += dm.n;
        for (const [k, v, need, ex] of dm.pairs) {
          const o = pairs.get(k);
          if (!o || o[0] > v) pairs.set(k, [v, need, ex, `${engName} ${sz} ${name}`]);
        }
        const bad = [];
        if (m.pageV || m.pageH) bad.push(`스크롤 ${m.pageV}/${m.pageH}`);
        if (m.hscroll.length) bad.push(`가로 ${m.hscroll.join(',')}`);
        if (m.scrollers.length) bad.push(`칸 스크롤 ${m.scrollers.join(',')}`);
        if (m.clip.length) bad.push(`넘침 ${m.clip.join(',')}`);
        if (m.small.length) bad.push(`작은 단추 ${m.small.join(',')}`);
        if (m.wrap.length) bad.push(`표 칸 줄바뀜 ${m.wrap.join(',')}`);
        if (al.length) bad.push(`정렬 ${al.join(' ; ')}`);
        if (dm.fails.length) bad.push(`대비 ${dm.fails.join(' ; ')}`);
        if (m.xss) bad.push(`★ 스크립트 실행됨 ${m.xss}`);
        if (actErr) bad.push(`누르기 실패 ${actErr}`);
        n += 1;
        // ★ R150 B-3 · B-4 — 휴대폰 첫 화면(아래 탭 위까지): [서버] 다시 켜기 단추가 다 보이나 · [계정] 목록 첫 줄 위치 · 다 보이는 줄 수 · 거르기 칸 높이
        if (w < 760 && (name.startsWith('server') || name === 'accounts')) {
          try {
            const f = JSON.parse(await P.evaluate(R150_FIRST_JS));
            (c.r150 ??= []).push([engName, sz, name, f]);
            // ★ R151 A — 휴대폰(폭 760 아래 · 높이 상관없이) [서버] 첫 화면에 다시 켜기(줄이든 단추든)가 다 보여야 한다 · 창이 열렸으면 창 안 스크롤 0 · 창이 보이는 바닥 안
            if (name.startsWith('server') && !name.endsWith('-ask')) {
              const ok = (f.row && f.row.fits) || (f.btn && f.btn.fits && !f.row);
              if (!name.endsWith('-sheet') && !ok) bad.push(`R151 다시 켜기 첫 화면 밖 ${f.row ? f.row.bottom : f.btn ? f.btn.bottom : '-'}>${f.visBot}`);
              if (name.endsWith('-sheet') && f.row && !f.sheet) bad.push('R151 다시 켜기 창 안 열림');
              if (/-(closed|esc)$/.test(name) && f.sheet) bad.push('R151 창이 안 닫힘');
              if (f.sheet && f.sheet.scroll > 0) bad.push(`R151 창 안 스크롤 ${f.sheet.scroll}`);
              if (f.sheet && /^server-(plan|long|real)-sheet$/.test(name) && !(f.sheet.cancel && f.sheet.cancel.ok)) bad.push(`R151 [예약 취소] 안 보임 ${f.sheet.cancel ? f.sheet.cancel.r + '>' + f.sheet.cancel.vr : '없음'}`);
              const planned = name.startsWith('server-plan') || name.startsWith('server-long') || name.startsWith('server-real');
              if (planned && f.row && !/\d+분 · \d\d:\d\d/.test(f.row.v)) bad.push(`R151 예약 값 없음 "${f.row.v}"`);
              if (!planned && f.row && f.row.v) bad.push(`R151 예약 없는데 값 "${f.row.v}"`);
            }
          } catch (e) { bad.push(`R150 첫 화면 재기 실패 ${String(e.message).split(String.fromCharCode(10))[0].slice(0, 50)}`); }
        }
        // ★ R152 D-1 같은 부품 — 모든 화면의 보이는 묶음 단추(.seg): 감겼으면 줄마다 단추 수가 같아야(3 + 1 같은 꼴 = 걸림)
        try {
          const sg = JSON.parse(await P.evaluate(`JSON.stringify([...document.querySelectorAll('.seg')].filter((s) => s.getClientRects().length).map((s) => { const rows = []; for (const b of s.querySelectorAll('.seg-btn')) { const t = b.getBoundingClientRect().top; const r = rows.find((x) => Math.abs(x.t - t) < 4); if (r) r.n++; else rows.push({ t, n: 1 }); } return rows.map((r) => r.n).join('+'); }).filter((l) => new Set(l.split('+')).size > 1))`));
          if (sg.length) bad.push(`R152 묶음 단추 감김 ${sg.join(',')}`);
        } catch {}
        // ★★★ R152 D — [서버] 다시 켜기 "언제" 묶음 단추 꼴(한 줄 넷 · 아니면 2 × 2 같은 폭 — 3 + 1 은 걸림) · 서버 칸 값이 … 로 잘리는지(실제 가장 긴 값에서는 걸림 · 가짜 값은 셈만)
        if (name.startsWith('server')) {
          try {
            const g = JSON.parse(await P.evaluate(R152_JS));
            (c.r152 ??= []).push([engName, sz, name, g]);
            if (g.seg && !g.seg.ok) bad.push(`R152 언제 묶음 ${g.seg.layout}${g.seg.why ? ' ' + g.seg.why : ''}`);
            if (name.startsWith('server-real') && g.trunc.length) bad.push(`R152 실제 값 잘림 ${g.trunc.join(',')}`);
            if (g.over.length) bad.push(`R152 값 세 줄 이상 ${g.over.join(',')}`);
            if (name.endsWith('-svc') && w < 760 && !g.svc) bad.push('R152 서비스 창 안 열림');
            if (g.svc && g.svc.scroll > 0) bad.push(`R152 서비스 창 안 스크롤 ${g.svc.scroll}`);
          } catch (e) { bad.push(`R152 재기 실패 ${String(e.message).split(String.fromCharCode(10))[0].slice(0, 50)}`); }
        }
        if (bad.length) fail += 1; // R150: 첫 화면 재기 뒤에 센다(그 걸림도 판정에)
        const file = `${engName}-${sz}-${name}.png`;
        // ★ R149 — 칸마다 주요 부품 좌표(쪽 제목 · 칸 · 상자 · 줄 · 메뉴 · 요약 띠 · 아래 탭)를 남긴다 → 고치기 전 ↔ 뒤 견줌(고친 것 말고 다른 것이 움직였나)
        try {
          const geo = JSON.parse(await P.evaluate(`JSON.stringify([...document.querySelectorAll('.qa-page-title, .qa-sec, .qa-box, .qa-r, .qa-nav-item, .qa-strip > a, .qa-tab, .qa-sheet, .qa-table-wrap')].filter((e) => e.getClientRects().length).slice(0, 400).map((e) => { const r = e.getBoundingClientRect(); return [String(e.className).split(' ').slice(0, 2).join('.'), Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; }))`));
          (c.geo ??= {})[`${engName}|${sz}|${name}`] = geo;
        } catch { /* 좌표는 덤 */ }
        await P.screenshot({ path: path.join(c.SHOTS, file) });
        const cell = (x) => String(x).replace(/\|/g, '/');
        rows.push(`| ${engName} | ${sz} | ${name} | ${m.pageV}/${m.pageH} | ${cell(m.hscroll.join(',') || '-')} | ${cell(m.scrollers.join(',') || '-')} | ${cell(m.clip.join(',') || '-')} | ${cell(m.small.join(',') || '-')} | ${cell(m.wrap.join(',') || '-')} | ${m.stacked} | ${cell(al.join(' ; ') || '-')} | ${cell(dm.fails.join(' ; ') || '-')}${actErr ? ` · 누르기 실패 ${cell(actErr)}` : ''} | ${bad.length ? '✗' + (bad.filter((b) => /^R15/.test(b)).length ? ' ' + cell(bad.filter((b) => /^R15/.test(b)).join(' ; ')) : '') : '통과'} | ${file} |`); // R152: 첫 화면 · 묶음 · 잘림 걸림(R150~R152)은 다른 칸에 없어서 판정 칸에 까닭을 적는다
        })();
        const res = await Promise.race([one.then(() => 'ok', (e) => 'err:' + String(e?.message ?? e).split('\n')[0].slice(0, 80)), watch]);
        if (res !== 'ok') {
          n += 1;
          fail += 1;
          const why = res === 'stuck' ? '엔진 멈춤 45초(시험 도구)' : res;
          rows.push(`| ${engName} | ${sz} | ${name} | - | - | - | - | - | - | - | - | - | ✗ ${why.replace(/\|/g, '/')} | - |`);
          if (stuck) {
            // 멈춘 브라우저는 닫기도 멈출 수 있다 — 기다리지 않고 새로 띄운다(남은 프로세스는 시험 끝에 이 시험이 띄운 것만 정리)
            browser.close().catch(() => {});
            browser = await eng.launch({ headless: true });
            continue;
          }
        }
        await Promise.race([ctx.close().catch(() => {}), new Promise((r) => setTimeout(r, 5000))]);
      }
    }
    await Promise.race([browser.close().catch(() => {}), new Promise((r) => setTimeout(r, 10_000))]);
  }
  rows.unshift(`R148 관리 화면(운영판) — 칸 ${n} · 걸림 ${fail} · 잰 글 ${dimN} · 가장 긴 상태(창 넷 도는 중 · 가장 긴 판 이름 · 마지막 말 260자 · 기록 200줄 · 보고 본문 200KB · 할 일 표 = 찬종-확인 00 · 계정 200 · 방 30 · 로그 300자) · 사진 docs/design/r148/look/admin/`, '');
  const r152 = c.r152?.length ? ['', '## R152 D — [서버] "언제" 묶음 꼴 · 서버 칸 값 잘림', '| 엔진 | 크기 | 화면 | 언제 묶음(줄마다 단추 수 · 폭 · 묶음 폭) | 판정 | 잘린 값(… ) | 두 줄 값 |', '|---|---|---|---|---|---|---|',
    ...c.r152.map(([e, z, nm, g]) => `| ${e} | ${z} | ${nm} | ${g.seg ? `${g.seg.layout} · ${g.seg.w} · ${g.seg.segW}` : '-'} | ${g.seg ? (g.seg.ok ? '통과' : '✗ ' + g.seg.why) : '-'} | ${g.trunc.join(', ') || '0'} | ${g.multi.join(', ') || '0'}${g.svc ? ` · 서비스 창 ${g.svc.rows}줄 · 안 스크롤 ${g.svc.scroll}` : ''} |`)] : [];
  const r150 = c.r150?.length ? ['', '## R150 B-3 · B-4 — 휴대폰 첫 화면(아래 탭 위까지)', '| 엔진 | 크기 | 화면 | 보이는 바닥 | R151 다시 켜기 줄 위/아래(다 보임) · 값 | R151 창 위/아래 · 안 스크롤 | 다시 켜기 단추 위/아래(다 보임) | 줄 높이 최소/최대 | 목록 첫 줄 위 | 다 보이는 목록 줄 / 전체 | 거르기 칸 높이 |', '|---|---|---|---|---|---|---|---|---|---|---|',
    ...c.r150.map(([e, z, nm, f]) => `| ${e} | ${z} | ${nm} | ${f.visBot} | ${f.row ? `${f.row.top}/${f.row.bottom}(${f.row.fits ? '다 보임' : '★ 밖'}) · "${f.row.v}"` : '-'} | ${f.sheet ? `${f.sheet.top}/${f.sheet.bottom} · ${f.sheet.scroll}` : '-'} | ${f.btn ? `${f.btn.top}/${f.btn.bottom}(${f.btn.fits ? '다 보임' : '★ 밖'})` : '-'} | ${f.rowH ? f.rowH.join('/') : '-'} | ${f.firstItem ?? '-'} | ${f.fullItems} / ${f.nItems} | ${f.filtH ?? '-'} |`)] : [];
  const pr = [...r150, ...r152, '', '## 쓴 색 짝(글자 / 바탕) — 가장 낮은 대비', '| 글자 / 바탕 | 가장 낮은 대비 | 기준 | 예 | 처음 본 곳 |', '|---|---|---|---|---|', ...[...pairs.entries()].sort((a, b) => a[1][0] - b[1][0]).map(([k, [v, need, ex, where]]) => `| ${k} | ${v.toFixed(2)} | ${need} | ${String(ex).replace(/\|/g, '/')} | ${where} |`)];
  const out = path.join(c.OUT, `admin-shots${only ? '-' + only.join('_') : ''}${onlySize ? '-' + onlySize.join('_') : ''}${onlyEng ? '-' + onlyEng : ''}.md`);
  writeFileSync(out, rows.concat(pr).join('\n') + '\n');
  if (c.geo) writeFileSync(out.slice(0, -3) + '-geo.json', JSON.stringify(c.geo));
  console.log(rows[0], '→', out);
  return { n, fail };
}

/** 시험용 받는 쪽(브라우저가 하는 일) — RFC 8291 aes128gcm 풀기 */
export function decryptForTest(body, ecdh, auth) {
  const crypto = globalThis.__qaCrypto;
  const salt = body.subarray(0, 16);
  const idlen = body[20];
  const asPub = body.subarray(21, 21 + idlen);
  const ct = body.subarray(21 + idlen);
  const hm = (k, d) => crypto.createHmac('sha256', k).update(d).digest();
  const shared = ecdh.computeSecret(asPub);
  const ikm = hm(hm(auth, shared), Buffer.concat([Buffer.from('WebPush: info\0'), ecdh.getPublicKey(), asPub, Buffer.from([1])]));
  const prk = hm(salt, ikm);
  const cek = hm(prk, Buffer.from('Content-Encoding: aes128gcm\0\x01', 'binary')).subarray(0, 16);
  const nonce = hm(prk, Buffer.from('Content-Encoding: nonce\0\x01', 'binary')).subarray(0, 12);
  const d = crypto.createDecipheriv('aes-128-gcm', cek, nonce);
  d.setAuthTag(ct.subarray(ct.length - 16));
  const out = Buffer.concat([d.update(ct.subarray(0, ct.length - 16)), d.final()]);
  if (out[out.length - 1] !== 2) throw new Error('끝 표시(0x02) 없음');
  return out.subarray(0, out.length - 1);
}
