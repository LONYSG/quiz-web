#!/usr/bin/env node
// =============================================================================
// ★★ 앱 제보 처리 표시 (R061 · D-255) — handled_at + note · ★★★ R177 — 채택(--adopt)이면 제보마다 5P 도 같이
//   npm run reports:handle -- --id 12[,13,14] --note "R062 반영" --yes            (처리만 · 포인트 없음 — 거절 · 이미 고침)
//   npm run reports:handle -- --id 12[,13,14] --adopt --note "G188 반영" --yes    (채택 — 처리 + 제보마다 5P · 한 트랜잭션)
//   npm run reports:handle -- --id 12 --undo --yes                                (처리 표시 지우기 · 채택으로 준 포인트도 되돌림)
// ★ --yes 가 없으면 계정별 건수 · 합계만 찍고 멈춘다(exit 2).
// ★ 섞인 목록: 봇 딱지 · 이미 채택 = 그 건만 거부(손대지 않음 · exit 1) · 로그인 없이 온 제보 = 처리만 · 나머지는 그대로 채택
// ★ --undo: 이미 써서 잔액이 모자란 사람이 있으면 전부 멈춘다(음수 없음) · 규칙 한 곳 = shared/src/reportAdopt.ts(관리 페이지와 같음)
// =============================================================================
import pg from 'pg';
import { adminDb, die, short } from './points-admin-lib.mjs';

const args = process.argv.slice(2);
const opt = (n, d) => (args.includes(n) && args[args.indexOf(n) + 1] !== undefined ? args[args.indexOf(n) + 1] : d);
const ids = String(opt('--id', '')).split(',').filter(Boolean);
const note = opt('--note', null);
const undo = args.includes('--undo');
const adopt = args.includes('--adopt');
if (!ids.length || ids.some((x) => !/^\d{1,18}$/.test(x))) die('--id N (여러 개는 쉼표)');
if (undo && adopt) die('--adopt 와 --undo 는 같이 쓰지 않는다');
// ★★★ R147 2부 — 메모 규칙은 관리 페이지와 한 곳(shared/src/adminRules.ts)
const { requiredNoteProblem } = await import('../shared/dist/adminRules.js');
const R = await import('../shared/dist/reportAdopt.js');
if (!undo) {
  const prob = requiredNoteProblem(note);
  if (prob) die(prob === '메모를 적어 주세요' ? '--note "R0xx 반영" 이 필요하다' : prob);
}

const { url, isTest } = adminDb();
const allowBot = isTest && args.includes('--allow-bot');
const db = new pg.Client({ connectionString: url });
await db.connect();
let code = 0;
try {
  const { rows, missing } = await R.readReports(db, ids);
  if (missing.length) die(`없는 제보: ${missing.join(', ')}`);
  const plan = adopt ? R.planAdopt(rows, allowBot) : null;
  const back = undo ? await R.planUndo(db, rows) : null;
  for (const r of rows) {
    const what = undo
      ? r.own_amount !== null ? `처리 · 채택 지움 −${r.own_amount}P` : back.bundled.includes(r.id) ? `처리 지움(채택 · 지급 #${r.adopted_grant_id} 은 묶음이라 그대로)` : '처리 지움'
      : plan ? R.ADOPT_STATE_LABEL[plan.items.find((x) => x.row.id === r.id).state] : `✔ ${note}`;
    console.log(`[handle] #${r.id} ${r.kind} — ${short(r.text.replace(/\n/g, ' '), 50)}${r.handled_at ? ' (이미 처리됨)' : ''} → ${what}`);
  }
  if (plan) console.log(`[handle] ${R.adoptSummary(plan)}`);
  if (back?.points) console.log(`[handle] 되돌릴 포인트 ${back.points}P — ${back.byAccount.map((x) => `${x.who} ${x.n}건 ${x.points}P`).join(', ')}`);
  if (back?.short.length) die(R.undoShortText(back));
  if (!args.includes('--yes')) {
    console.log('[handle] ★ 맞으면 --yes 를 붙여 다시(지금은 쓰지 않았다)');
    code = 2;
  } else {
    await db.query('BEGIN');
    if (undo) {
      const done = await R.undoReports(db, ids);
      if (done.short.length) die(R.undoShortText(done));
    } else if (adopt) {
      const done = await R.adoptReports(db, ids, note, allowBot);
      console.log(`[handle] ✔ ${R.adoptSummary(done)}`);
      if (done.items.some((x) => x.state === 'bot' || x.state === 'already')) code = 1;
    } else await R.handleReports(db, ids, note);
    await db.query('COMMIT');
    if (!adopt) console.log(`[handle] ✔ ${rows.length}건`);
  }
} finally {
  await db.end();
}
process.exit(code);
