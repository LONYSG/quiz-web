// G187 ① A(문장 · 구절형 정답) 쉬게 하기
//   node scripts/g125-db.mjs 5435 quizweb -- node data/pipeline/audit/g187-raw/rest.mjs [--apply --real | --verify | --undo --real]
//   dev: node scripts/g125-db.mjs 5434 quizweb_dev -- node data/pipeline/audit/g187-raw/rest.mjs [--apply | --verify | --undo]
//   아무 말도 안 붙이면 셈만. 목록 = g187-answer-form.json 의 v "A" · todo "rest". 되돌리기 = g187-raw/undo-<db>.json(쉬게 하기 전 값)
import fs from 'node:fs'; import { createRequire } from 'node:module';
const pg = createRequire(new URL('../../../../server/package.json', import.meta.url))('pg'), H = (f) => new URL(f, import.meta.url), arg = (x) => process.argv.includes(x), REASON = 'g187 정답이 문장 · 구절형(찬종 12-23)';
const u = new URL(process.env.DATABASE_URL), db = u.pathname.slice(1), L = JSON.parse(fs.readFileSync(H('../g187-answer-form.json'), 'utf8')).cards.filter((c) => c.v === 'A' && c.do === 'rest').map((c) => (db !== 'quizweb' && c.id === 13082 ? { ...c, id: 13076 } : c)) /* 개발 DB 에서는 같은 카드가 13076 */, ids = L.map((c) => c.id), UF = H(`undo-${db}.json`), write = arg('--apply') || arg('--undo');
if (write && db === 'quizweb' && !arg('--real')) throw new Error('실 DB 에 쓰려면 --real'); if (!ids.length) throw new Error('목록이 빔');
const c = new pg.Client({ connectionString: process.env.DATABASE_URL }); await c.connect();
try {
  await c.query('begin'); if (!write) await c.query('set transaction read only');
  const now = (await c.query('select id::int id, display_answer a, is_active act, inactive_reason ir from questions where id = any($1) order by id' + (write ? ' for update' : ''), [ids])).rows, by = new Map(now.map((r) => [r.id, r])), diff = L.filter((x) => by.get(x.id) && by.get(x.id).a !== x.a);
  console.log(db, { 목록: ids.length, 있음: now.length, 켜짐: now.filter((r) => r.act).length, '정답이 그사이 바뀜': diff.map((x) => x.id), 없음: ids.filter((i) => !by.has(i)) });
  if (arg('--apply')) { const go = now.filter((r) => r.act && !diff.some((x) => x.id === r.id)), old = fs.existsSync(UF) ? JSON.parse(fs.readFileSync(UF, 'utf8')).rows : [], have = new Set(old.map((r) => r.id)); fs.writeFileSync(UF, JSON.stringify({ db, at: new Date().toISOString(), rows: [...old, ...go.filter((r) => !have.has(r.id))] }, null, 1)); const r = await c.query('update questions set is_active = false, inactive_reason = $2, updated_at = now() where id = any($1) and is_active', [go.map((x) => x.id), REASON]); if (r.rowCount !== go.length) throw new Error('수가 다름'); console.log('쉬게 함', r.rowCount); }
  if (arg('--undo')) { const U = JSON.parse(fs.readFileSync(UF, 'utf8')).rows; let n = 0; for (const r of U) n += (await c.query('update questions set is_active = $2, inactive_reason = $3, updated_at = now() where id = $1 and inactive_reason = $4', [r.id, r.act, r.ir, REASON])).rowCount; console.log('되돌림', n, '/', U.length); if (n === U.length) fs.renameSync(UF, H(`undo-${db}.undone-${Date.now()}.json`)); }
  if (arg('--verify')) { const on = now.filter((r) => r.act); console.log(on.length ? '★ 아직 켜짐 ' + on.map((r) => r.id) : '틀림 0', '· 켜진 카드', (await c.query('select count(*)::int n from questions where is_active')).rows[0].n); }
  await c.query(write ? 'commit' : 'rollback');
} catch (e) { await c.query('rollback').catch(() => {}); throw e; } finally { await c.end(); }
