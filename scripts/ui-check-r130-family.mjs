// =============================================================================
// ★★ R130 D — 패밀리룩: 창 · 요소의 계산된 꼴이 정본(메인 화면 + 게임 진행 중 화면)과 같은가
//   `node scripts/ui-check.mjs --r130=family` (GONGBANG=1 SOLO=1 BELT=1 SOLO_TEST_TIME_MS=20000)
//   · R130_FAMILY=probe — 정본 화면 · 창마다 요소 꼴을 모아 표만(tmp/r130/family-<tag>.json · .md) — 게이트 없음
//   · 기본 — 창마다 대표 요소(제목 · 칸 제목 · 주 단추 · 보조 단추 · 아이콘 단추 · 탭 · 고르기 · 목록 줄 · 입력칸 · 창 틀)의 값이
//     FAMILY 표(정본에서 뽑은 값)와 같은지 — 어긋나면 FAIL(앞으로 새 창이 어긋나도 걸린다)
// =============================================================================
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

/** 요소 역할(먼저 맞는 것) — 창 안 · 정본 화면 안 같은 규칙 */
export const ROLES = [
  ['title', '.sheet-head .pop-title, .pop-head .pop-title, .gb-head h1, .solo-head h1'],
  ['section', 'h2, .prefs-title, .info-sub, .settings-label, .prefs-sub, .pop-sub, .fam-section'],
  ['icon-btn', 'button.popup-close, button.pop-back, .gb-tools > button, .room-tools > button, button.gb-back'],
  ['primary', 'button.primary'],
  ['tab', '[role=tab], .info-tab, .gear-tab-row .seg-btn'],
  ['choice', '.seg .seg-btn, button.preset'],
  ['row', '.menu-item, .report-menu-item'],
  ['link', '.link-btn'],
  ['button', 'button'],
  ['input', 'input[type=text], input[type=password], input[type=search], input:not([type]), textarea'],
  ['check', 'input[type=checkbox]'],
  ['frame', '.sheet-frame, .card, .modal'],
];

const SIG_JS = (rootSel) => `JSON.stringify((() => {
  const ROLES = ${JSON.stringify(ROLES)};
  const roots = ${rootSel ? `[...document.querySelectorAll(${JSON.stringify(rootSel)})].filter((e) => e.getClientRects().length > 0)` : '[document.body]'};
  const out = [];
  const seen = new Set();
  const px = (v) => Math.round(parseFloat(v) * 10) / 10;
  // 지금 테마의 --text-dim 이 실제로 그려지는 색(테마마다 다르다 — 밤 #a3a3a3)
  const probe = document.createElement('span');
  probe.style.color = 'var(--text-dim)';
  document.body.appendChild(probe);
  const dimRef = getComputedStyle(probe).color;
  probe.remove();
  for (const root of roots) {
    const all = [root, ...root.querySelectorAll('*')];
    for (const el of all) {
      if (seen.has(el) || el.getClientRects().length === 0) continue;
      const role = ROLES.find(([, sel]) => el.matches(sel));
      if (!role) continue;
      seen.add(el);
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden') continue;
      const r = el.getBoundingClientRect();
      out.push({
        role: role[0],
        cls: (typeof el.className === 'string' ? el.className : '').trim().split(/\\s+/).slice(0, 3).join('.') || el.tagName.toLowerCase(),
        text: (el.innerText || el.value || el.getAttribute('aria-label') || '').replace(/\\s+/g, ' ').trim().slice(0, 14),
        fs: px(cs.fontSize), fw: Number(cs.fontWeight), h: Math.round(r.height), w: Math.round(r.width),
        rad: cs.borderTopLeftRadius, pad: [cs.paddingTop, cs.paddingRight].map(px).join('/'),
        bg: cs.backgroundColor, bd: px(cs.borderTopWidth) + ' ' + cs.borderTopColor, color: cs.color, sh: cs.boxShadow === 'none' ? '-' : 'y',
        dim: cs.color === dimRef,
        iconOnly: el.tagName === 'BUTTON' && !(el.innerText || '').trim(),
        active: el.matches('.active, .on, [aria-selected=true], [aria-pressed=true]'),
      });
    }
  }
  return out;
})())`;

export async function sigOf(page, rootSel) {
  return JSON.parse(await page.evaluate(SIG_JS(rootSel)));
}

export async function familyPart(ctx) {
  const mode = process.env.R130_FAMILY ?? 'gate';
  const m = await import('./ui-check-r130-family-run.mjs');
  await m.run(ctx, mode, { sigOf, SIG_JS });
}

export function writeTable(ROOT, tag, data) {
  const dir = path.join(ROOT, 'tmp', 'r130');
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, `family-${tag}.json`), JSON.stringify(data, null, 1));
  const lines = [];
  for (const [where, list] of Object.entries(data)) {
    lines.push(`\n### ${where}\n`, '| 역할 | 클래스 | 글 | 글자 | 굵기 | 높이 | 둥근 | 여백 | 바탕 | 테두리 | 글색 | 그림자 |', '|---|---|---|---|---|---|---|---|---|---|---|---|');
    for (const s of list) lines.push(`| ${s.role}${s.active ? '(고름)' : ''} | ${s.cls} | ${s.text} | ${s.fs} | ${s.fw} | ${s.h} | ${s.rad} | ${s.pad} | ${s.bg} | ${s.bd} | ${s.color} | ${s.sh} |`);
  }
  writeFileSync(path.join(dir, `family-${tag}.md`), lines.join('\n') + '\n');
}
