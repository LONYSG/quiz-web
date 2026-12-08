// ★★★ R145 정렬 ③ — 고치기 전 ↔ 고친 뒤 머리 줄 좌표 견주기: 시계 말고 움직이면 안 되는 것(판 수 딱지 · 제시어 · 단추 · 딱지)이 움직였는가
//   node scripts/r145-cmp-clock.mjs  → tmp/r145/cmp-clock.md (tmp/r145/before-clock-<엔진>-*.json ↔ after-clock-<엔진>-*.json)
//   두 가지로 잰다: ① 머리 줄 안 자리(머리 줄 왼쪽 위 기준 — 머리 줄이 통째로 움직인 것은 빼고) ② 화면 자리(절대 — 머리 줄이 통째로 움직인 양)
//   시계(시계 자리 · 꼴이 바뀐 것) · 시간이 흘러 글이 바뀐 것은 빼지 않고 따로 적는다. 오차 1px.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const dir = path.join(ROOT, 'tmp', 'r145');
const load = (tag) => {
  const out = [];
  for (const f of readdirSync(dir).filter((x) => x.startsWith(`${tag}-clock-`) && x.endsWith('.json'))) out.push(...JSON.parse(readFileSync(path.join(dir, f), 'utf8')));
  return out;
};
const B = load(process.argv[2] ?? 'before');
const A = load(process.argv[3] ?? 'after');
const key = (x) => `${x.eng}|${x.en}|${x.scene}`;
const bm = new Map(B.filter((x) => x.m?.atoms).map((x) => [key(x), x]));
const rows = ['| 엔진 | 크기 | 장면 | 머리 줄 통째 움직임(세로 · 가로) | 머리 줄 안에서 움직인 것(시계 밖 · > 1px) | 화면에서 움직인 것(시계 밖 · > 1px) | 판정 |', '|---|---|---|---|---|---|---|'];
let n = 0, moved = 0;
for (const a of A.filter((x) => x.m?.atoms)) {
  const b = bm.get(key(a));
  if (!b) continue;
  n += 1;
  const ha = a.m.head, hb = b.m.head;
  const dy = ha && hb ? Math.round((ha.y - hb.y) * 10) / 10 : null;
  const dx = ha && hb ? Math.round((ha.x - hb.x) * 10) / 10 : null;
  const inHead = [];
  const abs = [];
  // 같은 이름 낱 요소끼리(순서대로) — 시계는 뺀다
  const pool = new Map();
  for (const x of b.m.atoms.filter((t) => t.k !== '시계' && !/^(draw-left|liar-left|mg-left|q-timer)$/.test(t.k))) { if (!pool.has(x.k)) pool.set(x.k, []); pool.get(x.k).push(x); }
  for (const x of a.m.atoms.filter((t) => t.k !== '시계')) {
    const y = pool.get(x.k)?.shift();
    if (!y) { inHead.push(`${x.k} 새로 생김`); continue; }
    // 세로 = 머리 줄 가운데에서 낱 요소 가운데까지(머리 줄 높이가 알약에 맞춰 바뀐 것은 빼고 "줄 안 세로 맞춤"만) · 가로 = 맨 왼쪽 낱 요소(왼쪽 기준선)만
    //   (그 뒤 낱 요소의 가로는 앞 글 폭 — 무작위 문제의 분야 · 등급 글 · 제시어 — 에 따라 바뀐다)
    const rx = Math.round(((x.x - ha.x) - (y.x - hb.x)) * 10) / 10;
    const ry = Math.round(((x.y + x.h / 2 - (ha.y + ha.h / 2)) - (y.y + y.h / 2 - (hb.y + hb.h / 2))) * 10) / 10;
    const first = a.m.atoms[0] === x;
    const txt = x.t !== y.t ? ` (글 ${y.t}→${x.t})` : '';
    if (Math.abs(ry) > 1 || (first && Math.abs(rx) > 1)) inHead.push(`${x.k} ${first ? rx : '-'},${ry}${txt}`);
    const ax = Math.round((x.x - y.x) * 10) / 10, ay = Math.round((x.y - y.y) * 10) / 10;
    if (Math.abs(ay) > 1 || Math.abs(ax) > 1) abs.push(`${x.k} ${ax},${ay}`);
  }
  for (const [k, left] of pool) for (const y of left) inHead.push(`${k} 없어짐`);
  const bad = inHead.length > 0;
  if (bad) moved += 1;
  rows.push(`| ${a.eng} | ${a.en} | ${a.scene} | ${dy},${dx} | ${inHead.join(' · ') || '0'} | ${abs.slice(0, 4).join(' · ') || '0'} | ${bad ? '✗ 확인' : '통과'} |`);
}
rows.unshift(`R145 정렬 ③ — 고치기 전 ↔ 고친 뒤 머리 줄 좌표 · 장면 ${n} · 머리 줄 안에서 움직인 것이 있는 장면 ${moved}`, '', '머리 줄 통째 움직임 = 시계 세로 자리를 퀴즈에 맞추며 카드 위 여백이 바뀐 양(의도). "머리 줄 안"은 그 움직임을 뺀 상대 자리 — 시계 말고는 0 이어야 한다.', '');
writeFileSync(path.join(dir, process.argv[4] ?? 'cmp-clock.md'), // ★ R146 — 넷째 인자 = 표 이름
   rows.join('\n') + '\n');
console.log(rows[0]);
