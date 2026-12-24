#!/usr/bin/env node
// 나무위키 제목 확인(찬종 12-24) — 카드의 대표 정답으로 나무위키 문서가 있는지 · 진짜 제목이 무엇인지 본다. DB 안 씀 · 사실의 근거로는 쓰지 않는다(제목만).
//   node namu.mjs fetch batch-006 batch-007 …   대표 정답 → 없으면 인정 답(넷까지)을 차례로 연다. 한 번에 하나 · 3초 간격 · namu/cache.jsonl 에 쌓임(이어 하기 됨)
//   node namu.mjs input batch-006               에이전트 입력 batch-006/in/namu-NN.json(장 40) — role-namu.md 와 함께 준다
//   node namu.mjs list  batch-006 …             out/namu-NN.json 을 모아 namu/list.json · 셈
import fs from 'node:fs';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const R = path.dirname(fileURLToPath(import.meta.url)), at = (...p) => path.join(R, ...p), rd = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const [cmd, ...sets] = process.argv.slice(2), CACHE = at('namu', 'cache.jsonl');
const arr = (j) => (Array.isArray(j) ? j : j.cards ?? j.items ?? Object.values(j));
const seen = new Map(fs.existsSync(CACHE) ? fs.readFileSync(CACHE, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).map((x) => [x.t, x]) : []);
const base = new Map([...arr(rd(at('base.json'))), ...arr(rd(at('base-1224.json')))].map((c) => [c.id, c]));
const cards = (set) => arr(rd(at('r4', `${set}.json`))).map((x) => base.get(x.id)).filter(Boolean);
const names = (c) => [c.a, ...(c.also ?? [])].map((s) => String(s).trim()).filter((s, i, l) => s.length > 1 && l.indexOf(s) === i);
const tryAlso = (c) => names(c).slice(1).filter((s) => /[가-힣]/.test(s)).slice(0, 4);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// robots.txt 가 /w/ 를 모두에게 열어 둔다. 브라우저인 척하지 않는다 · 천천히(3초에 하나) · 막히면 쉬고, 계속 막히면 멈춘다(돌아가지 않는다)
const UA = 'title-check/1.0 (low-rate)';
const get = (u) => new Promise((ok, no) => execFile('curl', ['-s', '-L', '-m', '25', '-A', UA, '-w', '\n%{http_code}', u], { encoding: 'utf8', maxBuffer: 1 << 26, windowsHide: true }, (e, o) => { if (e) return no(e); const k = o.lastIndexOf('\n'); ok({ status: Number(o.slice(k + 1)), h: o.slice(0, k) }); }));
const dec = (s) => s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(n)).replace(/&quot;/g, '"').replace(/&#x27;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
async function look(t) {
  if (seen.has(t)) return seen.get(t);
  for (let k = 0; ; k++) {
    await sleep(3000);
    let r, h;
    try { ({ status: r, h } = await get('https://namu.wiki/w/' + encodeURIComponent(t))); } catch { if (k > 4) throw new Error(`열리지 않음: ${t}`); await sleep(20000); continue; }
    // 막히면(403 · 429 · 확인 화면) 쉬었다가 다시 — 계속 막히면 멈춘다. "없음"으로 적지 않는다
    if (![200, 404].includes(r) || !/<title>[^<]* - 나무위키<\/title>/.test(h)) { if (k > 4) throw new Error(`막힘 ${r}: ${t}`); await sleep(60000 * (k + 1)); continue; }
    const title = dec(h.match(/<title>([^<]*) - 나무위키<\/title>/)[1]), desc = dec(h.match(/<meta[^>]+(?:property|name)="(?:og:)?description"[^>]+content="([^"]*)"/)?.[1] ?? '').slice(0, 260);
    const x = r === 200 ? { t, ok: true, title, ...(title !== t ? { moved: true } : {}), desc } : { t, ok: false };
    fs.appendFileSync(CACHE, JSON.stringify(x) + '\n'); seen.set(t, x);
    return x;
  }
}
if (cmd === 'fetch') {
  for (const set of sets) {
    let none = 0, n = 0; const L = cards(set);
    for (const c of L) { let x = await look(String(c.a).trim()); if (!x.ok) for (const s of tryAlso(c)) { x = await look(s); if (x.ok) break; } if (!x.ok) none++; if (++n % 50 === 0) console.log(`${set} ${n}/${L.length}`); }
    console.log(`${set} 끝 ${L.length}장 · 문서 못 찾음 ${none}`);
  }
} else if (cmd === 'input') {
  for (const set of sets) {
    const L = cards(set).map((c) => { const m = seen.get(String(c.a).trim()); if (!m) throw new Error(`${set} #${c.id} 아직 안 열어 봄 — fetch 먼저`); return { id: c.id, path: c.path, grade: c.grade, q: c.q, a: c.a, also: c.also, namu: m, ...(m.ok ? {} : { also_namu: tryAlso(c).map((s) => seen.get(s)).filter(Boolean) }) }; });
    // 대표 정답과 글자까지 같은 문서가 있고 갈래 문서(동음이의)도 아니면 볼 것이 없다
    const need = L.filter((x) => !(x.namu.ok && !x.namu.moved && !/동음이의어|다음 뜻|여러 뜻/.test(x.namu.desc)));
    fs.mkdirSync(at(set, 'in'), { recursive: true });
    let k = 0; for (let i = 0; i < need.length; i += 40) fs.writeFileSync(at(set, 'in', `namu-${String(++k).padStart(2, '0')}.json`), JSON.stringify({ set, cards: need.slice(i, i + 40) }, null, 1));
    console.log(`${set}: ${L.length}장 가운데 볼 것 ${need.length} → 입력 ${k}`);
  }
} else if (cmd === 'list') {
  const all = [];
  for (const set of sets) for (const f of fs.readdirSync(at(set, 'out')).filter((x) => /^namu-\d+\.json$/.test(x))) for (const x of rd(at(set, 'out', f)).cards) { const c = base.get(x.id); all.push({ set, a: c?.a, q: c?.q, grade: c?.grade, ...x }); }
  fs.writeFileSync(at('namu', 'list.json'), JSON.stringify(all, null, 1));
  const n = {}; for (const x of all) n[x.verdict] = (n[x.verdict] ?? 0) + 1; console.log(all.length, n);
} else console.error('fetch | input | list <batch-NNN …>');
