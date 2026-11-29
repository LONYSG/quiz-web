#!/usr/bin/env node
// =============================================================================
// G124 3절 — 영상 후보 장부(web-desk/vscript/영상후보.json) 갱신 + 7~14회 등급 표 + 모자란 등급(1 · 5) 후보
//   V122 를 거친 38장: cardId(새 카드 = 새 id) · grade(실음 = V122 등급 · 안 실음 = gradeV122 만) · worth · state · loadedAt
//   나머지: 실 DB 의 지금 difficulty_score · worth 를 다시 읽어 grade · worth 에(바뀐 것은 보고에)
//   후보: 실 DB 활성 등급 1 · 5 가운데 영상에 안 쓴 정답(장부 70 + 회차.json) · 알가치 높은 순 · 1~14회 분류(중)와 덜 겹치는 것 먼저
//   사용 node scripts/g124-ledger.mjs [--write]   (기본 = 표만 · tmp/g124/ledger-report.json)
// =============================================================================
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { normalizeAnswer } from '../shared/dist/index.js';
import { ROOT } from './g023-common.mjs';

try { process.loadEnvFile?.(path.join(ROOT, '.env')); } catch { /* 기본값 */ }
const write = process.argv.includes('--write');
const J = (f) => JSON.parse(readFileSync(path.join(ROOT, f), 'utf8').replace(/^﻿/, ''));
const key = (s) => normalizeAnswer(s).replace(/[^\p{L}\p{N}]/gu, '');
const LEDF = 'web-desk/vscript/영상후보.json';
const LED = J(LEDF);
const V = J('data/pipeline/audit/v122-videocards.json');
const P = J('data/pipeline/audit/g124-plan-quizweb.json');
const c = new pg.Client({ connectionString: process.env.DATABASE_URL }); await c.connect();
const cat = `(select string_agg(x.name_ko, ' > ' order by x.level) from categories x where x.id in (c3.id, c3.parent_id, (select parent_id from categories where id=c3.parent_id)))`;
const rowsOf = async (ids) => new Map((await c.query(`select q.id::int, q.display_answer, q.difficulty_score g, q.worth, q.is_active, ${cat} cat from questions q join categories c3 on c3.id=q.category_id where q.id = any($1)`, [ids])).rows.map((r) => [r.id, r]));

const rowByKey = new Map(P.rows.map((r) => [r.key, r]));
const ids = P.ids ?? {};
const loadedAt = P.writtenAt ?? null;
const changed = [];
// 새 id 먼저
for (const it of LED.items) if (!it.cardId && ids[it.key]) it.cardId = ids[it.key];
const DB = await rowsOf(LED.items.map((x) => x.cardId).filter(Boolean));
for (const it of LED.items) {
  const v = V.cards[it.key];
  const r = it.cardId ? DB.get(it.cardId) : null;
  if (v) {
    const pr = rowByKey.get(it.key);
    const st = pr?.state ?? v.verdict;
    it.cardState = st === '실음' || st === '실음(글 그대로)' ? '실음' : st; // state(올림 · 영상 · 대본)는 영상 쪽 뜻이라 그대로 둔다
    it.gradeV122 = v.grade; it.worthV122 = v.worth;
    if (it.cardState === '실음') { it.grade = r?.g ?? v.grade; it.worth = r?.worth ?? v.worth; it.loadedAt = loadedAt; it.gradeFrom = 'V122'; }
    else if (r) { it.grade = r.g; it.worth = r.worth; it.gradeFrom = 'DB'; }
    else { it.grade = null; it.worth = null; it.gradeFrom = null; }
    if (r?.cat) it.category = r.cat;
  } else if (r) {
    if (it.grade !== r.g || it.worth !== r.worth) changed.push({ key: it.key, answer: it.answer, grade: `${it.grade} → ${r.g}`, worth: `${it.worth} → ${r.worth}` });
    it.grade = r.g; it.worth = r.worth; it.gradeFrom = 'DB';
    if (it.cardId === 4848 || it.cardId === 8714) it.cardState = '설계 확인'; // 카드 ↔ 영상 대상 넓이가 다름
    if (!r.is_active) it.note = `${it.note ? it.note + ' · ' : ''}카드 꺼짐(G124 확인)`;
  }
}
LED.at = new Date().toISOString();
LED.note = `${String(LED.note ?? '').replace(/ · G124 갱신.*$/, '')} · G124 갱신(V122 등급 · 새 카드 id · cardState 실음/fix/drop/설계 확인 · state 는 영상 쪽 그대로 · gradeFrom V122|DB)`;

// 7~14회 표
const t714 = LED.items.filter((x) => x.video >= 7 && x.state !== '뺌').map((x) => ({ key: x.key, answer: x.answer, cardId: x.cardId, category: x.category, grade: x.grade, gradeV122: x.gradeV122 ?? null, worth: x.worth, from: x.gradeFrom, state: x.cardState ?? x.state, slot: x.slot }));
const dist = {}; for (const x of t714) dist[x.grade ?? '없음'] = (dist[x.grade ?? '없음'] ?? 0) + 1;

// 후보(등급 1 · 5)
const used = new Set();
for (const it of LED.items) used.add(key(it.answer));
for (const m of JSON.stringify(J('web-desk/vscript/회차.json')).matchAll(/"answer":"([^"]+)"/g)) used.add(key(m[1]));
const usedIds = new Set(LED.items.flatMap((x) => [x.cardId, ...(x.also ?? [])]).filter(Boolean));
const midUsed = {}; for (const it of LED.items) { const m = String(it.category ?? '').split(' > ').slice(0, 2).join(' > '); if (m) midUsed[m] = (midUsed[m] ?? 0) + 1; }
const cand = {};
for (const g of [1, 5]) {
  const rows = (await c.query(`select q.id::int, q.display_answer, q.question_text, q.explanation, q.worth, ${cat} cat,
      (select array_agg(answer_text) from question_answers a where a.question_id=q.id) ans
    from questions q join categories c3 on c3.id=q.category_id
    where q.is_active and q.question_type='short_answer' and q.difficulty_score=$1 and coalesce(q.explanation,'')<>''`, [g])).rows;
  const pool = rows.filter((r) => !usedIds.has(r.id) && !(r.ans ?? [r.display_answer]).some((s) => used.has(key(s))))
    .map((r) => {
      const mid = String(r.cat).split(' > ').slice(0, 2).join(' > ');
      const first = String(r.explanation).split(/(?<=[.!?])\s+/)[0];
      // 이야기 냄새: 사람 · 해 · 일화 낱말(눈으로 고르기 전 거친 체)
      const story = (/\d{3,4}년|세기|처음|이름|발명|발견|붙였|전해|일화|사건|때문|덕분|우연/.test(r.explanation) ? 1 : 0) + (r.explanation.length >= 60 ? 1 : 0);
      return { id: r.id, answer: r.display_answer, cat: r.cat, mid, midUsed: midUsed[mid] ?? 0, worth: r.worth, story, question: r.question_text, first };
    })
    .filter((r) => r.story >= 1)
    .sort((x, y) => (y.worth ?? 0) - (x.worth ?? 0) || x.midUsed - y.midUsed || y.story - x.story || x.id - y.id);
  // 한 중분류에서 둘까지만(고루)
  const per = {}; const pick = [];
  for (const r of pool) { if ((per[r.mid] ?? 0) >= 2) continue; per[r.mid] = (per[r.mid] ?? 0) + 1; pick.push(r); if (pick.length >= 15) break; }
  cand[g] = { pool: pool.length, all: rows.length, pick };
}
mkdirSync(path.join(ROOT, 'tmp/g124'), { recursive: true });
writeFileSync(path.join(ROOT, 'tmp/g124/ledger-report.json'), JSON.stringify({ t714, dist, changed, cand }, null, 1) + '\n');
if (write) writeFileSync(path.join(ROOT, LEDF), JSON.stringify(LED, null, 1) + '\n');
console.log(`[G124 장부] ${write ? '썼다' : '표만'} · 7~14회 ${t714.length} · 분포 ${JSON.stringify(dist)} · 등급 바뀐 것(V122 밖) ${changed.length} · 후보 1=${cand[1].pick.length}/${cand[1].pool} 5=${cand[5].pick.length}/${cand[5].pool}`);
await c.end();
