// G161 — 실 DB 읽기만: 2000년대 팝(pool pop · 2000~2009) 곡 + 판 기록(사람 판에 나온 횟수 · 맞힌 횟수)
//   사용 node scripts/g125-db.mjs 5435 quizweb -- node scripts/g161-pop2000.mjs  → tmp/g161-pop2000-db.json
//   사람 판 = minigame_runs 'song' · practice 아님 · 결과(minigame_results)에 계정이 하나라도 있는 판 · 맞힘 = 그 곡 줄에 points>0
import pg from 'pg'; import { writeFileSync, mkdirSync } from 'node:fs';
const c = new pg.Client({ connectionString: process.env.DATABASE_URL }); await c.connect();
const q = async (s, a) => (await c.query(s, a)).rows;
const songs = await q(`select item_id, payload from minigame_items where game='song' and active and payload->>'pool'='pop' and (payload->>'year')::int between 2000 and 2009 order by (payload->>'year')::int, item_id`);
const runs = await q(`select m.id from minigame_runs m where m.minigame_key='song' and not m.practice and exists (select 1 from minigame_results r where r.run_id=m.id and r.account_id is not null)`);
const runIds = runs.map((r) => r.id);
const rounds = await q(`select run_id, round_index, item_id, params->>'reason' reason from minigame_rounds where run_id = any($1)`, [runIds]);
const wins = await q(`select distinct run_id, round_index from minigame_results where run_id = any($1) and points>0`, [runIds]);
const winSet = new Set(wins.map((w) => w.run_id + ':' + w.round_index));
const stat = new Map();
for (const r of rounds) { const s = stat.get(r.item_id) ?? { played: 0, solved: 0, runs: [] }; s.played++; if (winSet.has(r.run_id + ':' + r.round_index)) s.solved++; s.runs.push(+r.run_id); stat.set(r.item_id, s); }
const totals = await q(`select payload->>'pool' pool, count(*)::int n from minigame_items where game='song' and active group by 1`);
const decades = await q(`select (((payload->>'year')::int)/10*10) d, count(*)::int n from minigame_items where game='song' and active and payload->>'pool'='pop' group by 1 order by 1`);
const run688 = await q(`select r.round_index, r.item_id, i.payload->>'pool' pool, i.payload->>'title' title, i.payload->>'artist' artist, (i.payload->>'year')::int yr, i.payload->>'category' cat from minigame_rounds r join minigame_items i on i.item_id=r.item_id where r.run_id=688 order by 1`);
const out = { at: new Date().toISOString(), humanRuns: runIds.length, totalRounds: rounds.length, totals, popDecades: decades, run688,
  songs: songs.map(({ item_id, payload: p }) => ({ id: item_id, title: p.title, artist: p.artist, year: p.year, chart: p.chart ?? null, sources: (p.sources ?? []).map((s) => s.note), tags: p.tags, ...(stat.get(item_id) ?? { played: 0, solved: 0, runs: [] }) })) };
mkdirSync('tmp', { recursive: true });
writeFileSync('tmp/g161-pop2000-db.json', JSON.stringify(out, null, 1));
console.log(`곡 ${out.songs.length} · 사람 판 ${runIds.length} · 곡 줄 ${rounds.length} · 2000년대 팝이 나온 줄 ${out.songs.reduce((a, s) => a + s.played, 0)}`);
await c.end();
