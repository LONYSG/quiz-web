// ★★★ R145 — 시계 표 묶음 합치기: tmp/r145/<tag>-clock-<엔진>-*.json → 게임 · 검사별 실패 수(보고 한눈 표용)
//   node scripts/r145-sum.mjs before|after
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const tag = process.argv[2] ?? 'after';
const dir = path.join(ROOT, 'tmp', 'r145');
const rec = [];
for (const f of readdirSync(dir).filter((x) => x.startsWith(`${tag}-clock-`) && x.endsWith('.json'))) rec.push(...JSON.parse(readFileSync(path.join(dir, f), 'utf8')));
const STYLE = ['fs', 'fw', 'color', 'bg', 'radius', 'pad'];
const sd = (a, b) => (!a || !b ? ['없음'] : [...STYLE.filter((k) => a[k] !== b[k]), ...(Math.abs(a.h - b.h) > 1 ? ['h'] : [])]);
const game = (sc) => sc.replace(/-kb$/, '').replace(/^(liar|mg-play|draw)-.*/, '$1').replace(/^mg-rules$/, 'mg');
const by = new Map();
let cells = 0, fails = 0, na = 0, err = 0;
const tot = { style: 0, theme: 0, urgent: 0, y: 0, right: 0, head: 0, brk: 0, gate: 0 };
const ys = [];
for (const x of rec) {
  if (x.skip) continue;
  if (x.err) { err += 1; continue; }
  const kb = x.scene.endsWith('-kb');
  const q = rec.find((y) => y.eng === x.eng && y.en === x.en && y.scene === (kb ? 'quiz-kb' : 'quiz') && y.m?.n);
  if (!x.m.n) { if (x.m.dots) na += 1; else { cells += 1; fails += 1; } continue; }
  cells += 1;
  const bad = {
    style: q ? sd(x.m.style, x.m.had ? q.m.urgent : q.m.style).length > 0 : true,
    theme: q && x.th && q.th ? ['night', 'office'].some((t) => sd(x.th[t].style, q.th[t].style).length > 0) : false,
    urgent: q ? sd(x.m.urgent, q.m.urgent).length > 0 : true,
    y: !q || Math.abs(x.m.cy - q.m.cy) > 1,
    right: !q || Math.abs(x.m.right - q.m.right) > 1,
    head: x.m.headSpread > 1,
    brk: x.m.over.length + x.m.wrapped.length + x.m.clipped.length > 0,
    gate: x.al.fails.length > 0,
  };
  if (q) ys.push({ k: `${x.eng}/${x.en}/${x.scene}`, d: Math.round((x.m.cy - q.m.cy) * 10) / 10 });
  const g = game(x.scene) + (kb ? '(키보드)' : '');
  if (!by.has(g)) by.set(g, { n: 0, f: 0, ...Object.fromEntries(Object.keys(tot).map((k) => [k, 0])) });
  const b = by.get(g);
  b.n += 1;
  let any = false;
  for (const k of Object.keys(bad)) if (bad[k]) { b[k] += 1; tot[k] += 1; any = true; }
  if (any) { b.f += 1; fails += 1; }
}
console.log(`${tag}: 칸 ${cells} · 실패 ${fails} · 넘김 점(시계 없음) ${na} · 오류(미측정) ${err} · 엔진 ${[...new Set(rec.map((x) => x.eng))].join('+')} · 크기 ${new Set(rec.map((x) => x.en)).size}`);
console.log(`| 게임 | 칸 | 실패 | 꼴 | 밤·사무실 | 5초 꼴 | 세로 자리 | 오른쪽 끝 | 머리 줄 세로 차 | 겹침·줄바뀜·잘림 | 게이트 A |`);
console.log('|---|---|---|---|---|---|---|---|---|---|---|');
for (const [g, b] of by) console.log(`| ${g} | ${b.n} | ${b.f} | ${b.style} | ${b.theme} | ${b.urgent} | ${b.y} | ${b.right} | ${b.head} | ${b.brk} | ${b.gate} |`);
console.log(`| 합 | ${cells} | ${fails} | ${tot.style} | ${tot.theme} | ${tot.urgent} | ${tot.y} | ${tot.right} | ${tot.head} | ${tot.brk} | ${tot.gate} |`);
const big = ys.filter((y) => Math.abs(y.d) > 1);
if (big.length) console.log(`세로 자리 1px 넘는 칸 ${big.length}: ${big.slice(0, 12).map((y) => `${y.k} ${y.d}`).join(' · ')}`);
if (process.argv.includes('--errs')) for (const x of rec.filter((y) => y.err)) console.log(`  오류 ${x.eng}/${x.en}/${x.scene}: ${x.err}`);
