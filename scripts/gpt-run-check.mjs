// gpt 러너의 계정 둘(G193) — 가짜 폴더 · 가짜 codex 로만(진짜 gpt 를 부르지 않는다 · 진짜 tmp/gpt-run 을 안 건드린다)
//   node scripts/gpt-run-check.mjs      (전부 차례로 40초쯤) · 뒤에 번호를 주면 그 조각만 — 여섯 조각은 서로 안 얽혀 동시에 돌려도 된다:
//   for i in 1 2 3 4 5 6; do node scripts/gpt-run-check.mjs $i & done; wait      일꾼 창이 최소화로 떴다 사라진다
import { spawnSync } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..'), sleep = (ms) => new Promise((r) => setTimeout(r, ms)), sl = (p) => p.split(path.sep).join('/');
const only = process.argv.slice(2).map(Number), want = (n, t) => { const y = !only.length || only.includes(n); if (y) console.log(t); return y; };
let bad = 0; const ok = (c, m) => { console.log(`${c ? '  ok ' : '★ 틀림'} ${m}`); if (!c) bad++; };
function world(accounts) {
  const w = sl(fs.mkdtempSync(path.join(os.tmpdir(), 'gptrun-'))), homes = [`${w}/h1`, `${w}/h2`];
  homes.forEach((h, i) => { fs.mkdirSync(h); if (accounts.includes(i + 1)) fs.writeFileSync(`${h}/auth.json`, 'x'); });
  // 가짜 codex: 집에 LIMIT 파일이 있으면 한도 말을 내고 죽는다 · 아니면 2.5초 뒤 -o 파일을 쓴다 · 부른 것마다 calls 에 한 줄
  fs.writeFileSync(`${w}/fake.mjs`, `import fs from 'node:fs'; const h = process.env.CODEX_HOME, o = process.argv[process.argv.indexOf('-o') + 1], t0 = Date.now(), put = (s) => fs.appendFileSync('${w}/calls', [o.split('/').pop(), h.slice(-1), s, t0, Date.now()].join(' ') + '\\n');
if (fs.existsSync(h + '/LIMIT')) { put('limit'); console.error("You've hit your usage limit"); process.exit(1); }
await new Promise((r) => setTimeout(r, 2500)); fs.writeFileSync(o, 'ok'); put('ok');`);
  fs.writeFileSync(`${w}/b.md`, '시험');
  const env = { ...process.env, GPT_RUN_DIR: `${w}/run`, GPT_RUN_HOMES: homes.join(','), GPT_RUN_CODEX: `node ${w}/fake.mjs` };
  const run = (...a) => { const r = spawnSync('node', ['scripts/gpt-run.mjs', ...a], { cwd: ROOT, env, encoding: 'utf8' }); return { code: r.status, out: r.stdout.trim(), err: r.stderr.trim() }; };
  const add = (name, ...a) => run('--brief', `${w}/b.md`, '--out', `${w}/${name}`, '--read', '--label', name, ...a).out;
  const st = (id) => JSON.parse(fs.readFileSync(`${w}/run/${id}.json`, 'utf8'));
  const calls = () => { try { return fs.readFileSync(`${w}/calls`, 'utf8').trim().split('\n').map((l) => { const [o, acc, s, a, b] = l.split(' '); return { o, acc: +acc, s, a: +a, b: +b }; }); } catch { return []; } };
  const until = async (ids, states = ['done', 'failed', 'limit']) => { for (let i = 0; i < 120; i++) { if (ids.every((x) => states.includes(st(x).state))) return true; await sleep(250); } return false; };
  const idle = async () => { for (let i = 0; i < 80 && ['', '-2'].some((x) => fs.existsSync(`${w}/run/gpt-run${x}.lock`)); i++) await sleep(250); };
  return { w, homes, run, add, st, calls, until, idle, limit: (n, on) => (on ? fs.writeFileSync(`${homes[n - 1]}/LIMIT`, '') : fs.rmSync(`${homes[n - 1]}/LIMIT`)), log: () => fs.readFileSync(`${w}/run/gpt-run.log`, 'utf8') };
}
const both = (c) => c.some((x) => c.some((y) => x.acc !== y.acc && x.a < y.b && y.a < x.b)), sameClash = (c) => c.some((x, i) => c.some((y, j) => i !== j && x.acc === y.acc && x.a < y.b && y.a < x.b));

if (want(1, '1. 계정 2 없음 → 1 로만')) { const t = world([1]), ids = [t.add('a'), t.add('b')]; ok(await t.until(ids, ['done']), '둘 다 끝남'); ok(t.calls().length === 2 && t.calls().every((c) => c.acc === 1), '둘 다 계정 1'); ok(!sameClash(t.calls()), '한 번에 하나'); ok(t.run('--brief', `${t.w}/b.md`, '--out', `${t.w}/x`, '--account', '2').code === 69, '--account 2 는 거절(69)'); ok(t.run('--account', '3', '--brief', `${t.w}/b.md`, '--out', 'x').code === 64, '--account 3 은 거절(64)'); }
if (want(2, '2. 둘 다 있음 → 나뉘고 동시에')) { const t = world([1, 2]), ids = ['a', 'b', 'c', 'd'].map((x) => t.add(x)), c = (await t.until(ids, ['done']), t.calls()); ok(c.length === 4 && new Set(c.map((x) => x.o)).size === 4, '넷 다 한 번씩'); ok(c.some((x) => x.acc === 1) && c.some((x) => x.acc === 2), '두 계정에 나뉨'); ok(both(c), '두 일꾼이 동시에 돎'); ok(!sameClash(c), '같은 계정은 한 번에 하나'); ok(/계정1/.test(t.log()) && /계정2/.test(t.log()), '기록에 계정 번호');
  await t.idle(); const p = t.add('e', '--account', '2'); await t.until([p], ['done']); ok(t.st(p).account === 2 && t.calls().at(-1).acc === 2, '--account 2 못박기'); }
if (want(3, '3. 같은 --out 은 같은 계정에 차례로')) { const t = world([1, 2]), ids = [t.add('a'), t.add('a')]; await t.until(ids, ['done']); ok(new Set(ids.map((i) => t.st(i).account)).size === 1 && !both(t.calls()) && t.calls().length === 2, '같은 계정 · 안 겹침'); }
if (want(4, '4. 한도 → 다른 계정으로 옮김')) { const t = world([1, 2]); t.limit(1, true); const ids = [t.add('a'), t.add('b'), t.add('c')]; ok(await t.until(ids, ['done']), '셋 다 끝남'); const c = t.calls(); ok(['a', 'b', 'c'].every((o) => c.filter((x) => x.o === o && x.s === 'ok').length === 1), '일마다 성공은 한 번'); ok(c.filter((x) => x.s === 'ok').every((x) => x.acc === 2), '모두 계정 2 에서 끝남'); ok(/moved/.test(t.log()), '기록 moved'); ok(fs.readdirSync(`${t.w}/run/queue`).length + fs.readdirSync(`${t.w}/run/queue-2`).length === 0, '남은 줄 없음');
  await t.idle(); const d = t.add('d'); ok(t.st(d).account === 2, '한도인 계정 1 을 피함'); await t.until([d], ['done']); const s = t.run('--status').out; ok(/계정 1: .*한도/.test(s), '--status 에 한도'); }
if (want(5, '5. 둘 다 한도 → 멈춤 · 지킴이')) { const t = world([1, 2]); t.limit(1, true); t.limit(2, true); const a = t.add('a'); ok(await t.until([a], ['limit']), 'limit 로 멈춤'); await t.idle(); const n0 = t.calls().length; ok(n0 === 2, `계정마다 한 번씩만 부름(${n0})`);
  let k = JSON.parse(t.run('--kick').out); ok(k.state === 'waiting' && k.job === a && k.next && k.accounts.length === 2, '--kick waiting'); ok(JSON.parse(t.run('--kick', '--dry', '--min', '0').out).state === 'kicked' && t.calls().length === n0, '--dry 는 안 띄움');
  t.limit(1, false); t.limit(2, false); k = JSON.parse(t.run('--kick', '--min', '0').out); ok(k.state === 'kicked', '--kick 다시 띄움'); ok(await t.until([a], ['done']) && t.calls().filter((x) => x.s === 'ok').length === 1, '이어서 끝남 · 한 번'); }
if (want(6, '6. 옛 멈춤(계정 1) 뒤에 계정 2 가 로그인 → 기다리지 않고 옮김 · 못박은 일은 안 옮김')) { const t = world([1]); t.limit(1, true); const a = t.add('a'); await t.until([a], ['limit']); await t.idle(); const pin = t.add('p', '--account', '1'); await sleep(2500); await t.idle(); fs.writeFileSync(`${t.homes[1]}/auth.json`, 'x'); const k = JSON.parse(t.run('--kick').out); ok(k.state === 'kicked' && k.moved === 2, '--kick moved 2'); ok(await t.until([a], ['done']) && t.st(a).account === 2, '계정 2 에서 끝남'); ok(fs.existsSync(`${t.w}/run/queue/${pin}.json`), '못박은 일은 계정 1 줄에'); await t.idle(); }
console.log(bad ? `★ 틀림 ${bad}` : '모두 맞음'); process.exit(bad ? 1 : 0);
