// =============================================================================
// ★★★ R139 3-B — 업적 화면(`ui-check --r139=ach`): 내 전적 창 업적 탭 · 전체 업적 창 × 다섯 크기
//   한 줄 = 한 묶음(docs/27 §11 순서) · 두 단계 "10 → 20" · 못 딴 줄 흐림 + 내 값 "n / 목표" · 지운 업적 안 보임 · 화면 스크롤 0(목록 칸 안 스크롤은 됨)
// =============================================================================
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { GATE_SIZES, SCROLL_JS } from './ui-check-r139.mjs';

const LIST_JS = (sel) => `JSON.stringify((() => { const l = document.querySelector('${sel} .ach-list'); if (!l) return null; const rows = [...l.querySelectorAll(':scope > li')]; const box = l.closest('.stats-modal, .ach-all-modal'); const br = box?.getBoundingClientRect(); return { rows: rows.length, series: rows.map((r) => r.dataset.ach), on: rows.filter((r) => r.classList.contains('on')).map((r) => r.dataset.ach), steps: rows.find((r) => r.dataset.ach === 'streak')?.querySelector('[data-ach-steps]')?.innerText.trim() ?? '', prog: rows.find((r) => r.dataset.ach === 'total')?.querySelector('[data-ach-progress]')?.innerText.trim() ?? '', retired: !!l.querySelector('[data-ach="first-correct"], [data-ach-got*="first-correct"]'), inner: l.scrollHeight > l.clientHeight + 1 || (box ? box.scrollHeight > box.clientHeight + 1 : false), boxIn: br ? br.top >= -1 && br.bottom <= innerHeight + 1 && br.left >= -1 && br.right <= innerWidth + 1 : false }; })())`;

export async function achFlow(ctx) {
  const { browser, BASE, ROOT, sleep, record, newPage, signUp, touchDevice, snap, realClick, withPg } = ctx;
  const dir = path.join(ROOT, 'tmp', 'r139');
  mkdirSync(dir, { recursive: true });
  const rows = ['| 창 | 크기 | 화면 스크롤 | 줄(묶음) | 딴 줄 | 연속 정답 단계 | 총 정답 내 값 | 지운 업적 | 창 화면 안 |', '|---|---|---|---|---|---|---|---|---|'];
  const fails = [];
  const stamp = Date.now().toString(36).slice(-3);
  const H = await newPage(browser, 'r139ach', true);
  await touchDevice(H, 1280, 720, false);
  await signUp(H, `ah${stamp}`, `업적${stamp}`);
  const hId = await H.evaluate("fetch('/api/auth/me').then((r) => r.ok ? r.json() : null).then((j) => j?.account?.accountId ?? null).catch(() => null)");
  // 딴 업적(셋) + 지운 업적 한 줄(옛 DB 행 — 보이지 않아야 한다)
  await withPg((c) => c.query(`INSERT INTO achievements (account_id, key, value) SELECT $1, k, 1 FROM unnest($2::text[]) k ON CONFLICT DO NOTHING`, [hId, ['streak-10', 'topic-science-100', 'reaction-200', 'first-correct']]));
  const open = async (which) => {
    await H.evaluate("document.querySelectorAll('.popup-close, [data-popup-close]').forEach((b) => b.click())");
    await H.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await sleep(200);
    await realClick(H, '#gb-menu-btn');
    await sleep(350);
    await realClick(H, '[data-menu="profile"]');
    await H.waitFor("document.querySelector('.rename-pop') !== null", 5000).catch(() => false);
    if (which === 'stats') {
      await realClick(H, '.rename-pop .stats-open');
      await H.waitFor("document.querySelector('.stats-modal') !== null", 5000).catch(() => false);
      await H.evaluate("document.querySelector('.stats-modal [data-tab=\"ach\"]')?.click()");
      await H.waitFor("document.querySelector('.stats-modal .ach-list') !== null", 5000).catch(() => false);
    } else {
      await realClick(H, '.rename-pop .ach-all-open');
      await H.waitFor("document.querySelector('.ach-all-modal .ach-list') !== null", 5000).catch(() => false);
    }
    await sleep(400);
  };
  for (const [label, which, sel] of [['내 전적 · 업적 탭', 'stats', '.stats-modal'], ['전체 업적', 'all', '.ach-all-modal']]) {
    for (const sz of GATE_SIZES) {
      await touchDevice(H, sz.w, sz.h, !sz.pc);
      await sleep(300);
      await open(which);
      const sc = JSON.parse(await H.evaluate(SCROLL_JS));
      const m = JSON.parse(await H.evaluate(LIST_JS(sel)));
      if (!m) {
        fails.push({ label, sz: sz.n, none: true });
        rows.push(`| ${label} | ${sz.w}×${sz.h} | ${sc.ok ? '✓' : `✗ ${sc.sh}`} | 목록 없음 | | | | | |`);
        continue;
      }
      const ok = sc.ok && m.rows === 18 && m.on.join() === 'streak,topic-science,reaction' && /10\s*→\s*20/.test(m.steps) && !m.retired && m.boxIn && (which === 'all' || /\/\s*500/.test(m.prog));
      rows.push(`| ${label} | ${sz.w}×${sz.h} | ${sc.ok ? '✓' : `✗ ${sc.sh}`} | ${m.rows} | ${m.on.join(' · ')} | ${m.steps} | ${m.prog || '—'} | ${m.retired ? '✗ 보임' : '0'} | ${m.boxIn ? '✓' : '✗'}${m.inner ? ' (칸 안 스크롤)' : ''} |`);
      if (!ok) fails.push({ label, sz: sz.n, sc, m });
      if (['pc', 'm360g'].includes(sz.n)) await snap(H, `ach-after-${which}-${sz.n}`);
    }
  }
  await touchDevice(H, 1280, 720, false);
  H.close();
  writeFileSync(path.join(dir, 'after-ach.md'), rows.join('\n') + '\n');
  record('★★★ R139 3-B 업적 화면 — 두 창 × 다섯 크기: 화면 스크롤 0 · 묶음 18줄(docs/27 §11 순서) · 딴 줄 셋 · 연속 정답 "10 → 20" · 내 값 "0 / 500" · 지운 업적 안 보임 · 창이 화면 안', fails.length === 0, JSON.stringify(fails.slice(0, 3)).slice(0, 1200));
}
