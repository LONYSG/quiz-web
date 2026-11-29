// =============================================================================
// ★★★ R128 — 영상 장부 → DB(videos · video_questions · 0044) 맞추기. 설계 창 · GEN 이 돌린다. 멱등.
//
//   node scripts/video-sync.mjs [--db quizweb_dev] [--apply] [--check] [--write-ledger] [--ledger <회차.json>] [--video-root <quiz-video 폴더>]
//     기본 = 확인만(무엇을 넣고 · 고치고 · 지울지 표) · --apply = 씀 · --check = 장부와 DB 가 다른 줄만(다르면 끝 코드 1)
//     --db = DB 이름(기본 quizweb_dev · 실 DB 는 설계가 실 반영 때 --db quizweb) · DATABASE_URL 을 주면 그것
//     --write-ledger = 설명글(.txt)에서 읽은 문제 시각을 장부 문제마다 "t"(초)로 써 넣는다(장부의 다른 글은 그대로)
//
//   정본 = 장부 web-desk/vscript/회차.json(회차 · 날짜 · 제목 · 문제(id · answer) · 올린 주소 · 공개 시각 · 길이)
//          + 영상 설명글 quiz-video/완성/**/<file>.txt 의 "0:12 1번 셜록 홈스" 줄(문제가 시작되는 때 · 구\ 아래는 쓰지 않는다)
//   DB 는 사본 — 게임은 DB 만 읽는다. 사람이 표를 손으로 고치지 않는다(이 스크립트가 다시 맞춘다 · 장부에 없는 영상 줄은 지운다).
//
//   영상 번호 = 장부의 no(오늘의 상식 1회 = 영상 1) · 갈래 = 장부의 series(없으면 'daily') · 갈래 안 회차 = seriesNo(없으면 no)
//   문제 id = 장부의 id → 없으면 web-desk/vscript/영상후보.json(answer → cardId) → 없으면 띄어쓰기를 무시한 정답 · 인정 답으로 활성 글 카드
//            (둘 이상이면 이모지 카드가 아닌 쪽 · 그래도 둘이면 넣지 않고 경고) · 못 찾으면 비워 두고 목록에
//   시각 = 장부 문제의 t(초)가 있으면 그것 · 없으면 설명글 · 설명글이 없거나 문제 줄이 장부 문제 수보다 적으면 그 영상의 연결 줄은 만들지 않고 경고
//   영상에 표시한 난이도 · 주제 말 = 영상후보.json 의 script(quiz-video/data/questions-N.json#k)에 있으면
// =============================================================================

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (k) => args.includes(k);
const opt = (k, d) => {
  const i = args.indexOf(k);
  return i >= 0 && args[i + 1] ? args[i + 1] : d;
};
const APPLY = flag('--apply');
const CHECK = flag('--check');
const WRITE_LEDGER = flag('--write-ledger');
const LEDGER = path.resolve(ROOT, opt('--ledger', 'web-desk/vscript/회차.json'));
const CAND = path.resolve(ROOT, opt('--candidates', 'web-desk/vscript/영상후보.json'));
const VROOT = path.resolve(opt('--video-root', path.join(ROOT, '..', 'quiz-video')));
const DB = opt('--db', 'quizweb_dev');
const DATABASE_URL = process.env.DATABASE_URL ?? `postgresql://quiz:quizlocal@localhost:5434/${DB}`;
const QUIET = flag('--quiet');
const log = (...a) => {
  if (!QUIET) console.log(...a);
};

const { normalizeAnswer } = await import('../shared/dist/normalize.js');

// ── 장부 읽기 ───────────────────────────────────────────────────────────────
const ledgerText = fs.readFileSync(LEDGER, 'utf8');
const ledger = JSON.parse(ledgerText);
const cand = fs.existsSync(CAND) ? JSON.parse(fs.readFileSync(CAND, 'utf8')) : { items: [] };

/** "2026-11-24 07:00" → 한국 시각(+09:00) Date · 비면 null */
export function kstOf(s) {
  if (!s || typeof s !== 'string') return null;
  const m = s.trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
  if (!m) {
    const d = new Date(s);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return new Date(`${m[1]}-${m[2]}-${m[3]}T${(m[4] ?? '00').padStart(2, '0')}:${m[5] ?? '00'}:${m[6] ?? '00'}+09:00`);
}
/** "7:24" · "1:02:03" → 초 */
export function secOf(s) {
  if (typeof s === 'number') return Math.round(s);
  if (!s || typeof s !== 'string') return null;
  const p = s.trim().split(':').map(Number);
  if (p.some((x) => !Number.isFinite(x))) return null;
  return p.reduce((acc, x) => acc * 60 + x, 0);
}
/** 유튜브 주소 → 영상 id(youtu.be · watch?v= · shorts · embed) */
export function youtubeIdOf(url) {
  if (!url) return null;
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\.|^m\./, '');
    let id = null;
    if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0];
    else if (host.endsWith('youtube.com')) {
      if (u.searchParams.get('v')) id = u.searchParams.get('v');
      else {
        const m = u.pathname.match(/^\/(?:shorts|embed|live|v)\/([^/?#]+)/);
        id = m ? m[1] : null;
      }
    }
    return id && /^[A-Za-z0-9_-]{6,20}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}
const STATE = { 자료: 'draft', 완성: 'done', '완성(올리기 전)': 'done', 올림: 'uploaded' };
const stateOf = (s, hasUrl) => STATE[s] ?? (String(s ?? '').startsWith('완성') ? 'done' : hasUrl ? 'uploaded' : 'draft');

/** 설명글 찾기(완성/ 아래 · 구/ 는 빼고 · 같은 이름이 둘이면 올린 것/ 쪽) */
function findTxt(file) {
  const base = path.join(VROOT, '완성');
  if (!fs.existsSync(base)) return null;
  const hits = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (e.name === '구') continue;
        walk(p);
      } else if (e.name === `${file}.txt`) hits.push(p);
    }
  };
  walk(base);
  hits.sort((a, b) => (b.includes('올린 것') ? 1 : 0) - (a.includes('올린 것') ? 1 : 0));
  return hits[0] ?? null;
}
/** "0:12 1번 셜록 홈스" · "1:02:03.5 2번 …" → [{ pos, t, answer }] */
export function parseTimeline(text) {
  const out = [];
  for (const line of text.split(/\r?\n/)) {
    const m = line.trim().match(/^((?:\d+:)?\d{1,2}:\d{2})(?:\.(\d))?\s+(\d+)번\s+(.+)$/);
    if (!m) continue;
    const t = secOf(m[1]) + (m[2] ? Number(m[2]) / 10 : 0);
    out.push({ pos: Number(m[3]), t, answer: m[4].trim() });
  }
  return out;
}

function scriptInfo(item) {
  if (!item?.script) return {};
  const [file, hash] = item.script.split('#');
  const abs = file.startsWith('quiz-video/') ? path.join(VROOT, file.slice('quiz-video/'.length)) : path.join(ROOT, file);
  if (!fs.existsSync(abs)) return {};
  try {
    const j = JSON.parse(fs.readFileSync(abs, 'utf8'));
    const list = Array.isArray(j) ? j : (j.questions ?? null);
    const q = list ? list.find((x) => String(x.no) === String(hash)) ?? list[Number(hash) - 1] : j;
    if (!q) return {};
    const g = Number(q.difficulty ?? q.grade);
    return { grade: Number.isInteger(g) && g >= 1 && g <= 5 ? g : null, topic: typeof q.topic === 'string' && q.topic.trim() ? q.topic.trim() : null };
  } catch {
    return {};
  }
}

// ── DB ──────────────────────────────────────────────────────────────────────
const client = new pg.Client({ connectionString: DATABASE_URL });
await client.connect();
const dbName = (await client.query('SELECT current_database() AS d')).rows[0].d;
const has = (await client.query(`SELECT to_regclass('videos') IS NOT NULL AS v, to_regclass('video_questions') IS NOT NULL AS q`)).rows[0];
if (!has.v || !has.q) {
  console.error(`[video-sync] ★ ${dbName} 에 videos · video_questions 표가 없다(0044 전) — 먼저 마이그레이션`);
  await client.end();
  process.exit(2);
}

// 활성 글 카드 찾기(띄어쓰기를 무시한 정답 · 인정 답)
const cardRows = (
  await client.query(
    `SELECT q.id::text AS id, q.display_answer, q.question_text, coalesce(array_agg(a.answer_norm) FILTER (WHERE a.answer_norm IS NOT NULL), '{}') AS norms
       FROM questions q LEFT JOIN question_answers a ON a.question_id = q.id
      WHERE q.status = 'approved' AND q.is_active AND q.question_type = 'short_answer'
      GROUP BY q.id`,
  )
).rows;
const squash = (s) => normalizeAnswer(String(s ?? '')).replace(/\s+/g, '');
const byNorm = new Map();
for (const r of cardRows) {
  const keys = new Set([squash(r.display_answer), ...r.norms.map((n) => String(n).replace(/\s+/g, ''))]);
  for (const k of keys) {
    if (!k) continue;
    if (!byNorm.has(k)) byNorm.set(k, new Map());
    byNorm.get(k).set(r.id, r);
  }
}
const isEmojiCard = (r) => /이모지가 나타내는/.test(r.question_text ?? '');
const existsIds = new Set(cardRows.map((r) => r.id));
const allIds = new Set((await client.query(`SELECT id::text AS id FROM questions`)).rows.map((r) => r.id));

function findQuestionId(ep, pos, q) {
  if (q.id !== null && q.id !== undefined) {
    const id = String(q.id);
    return allIds.has(id) ? { id, from: '장부' } : { id: null, from: '장부', warn: `장부 id #${id} 가 DB 에 없다` };
  }
  const items = cand.items ?? [];
  const it = items.find((x) => x.video === ep.no && x.slot === pos && squash(x.answer) === squash(q.answer)) ?? items.find((x) => squash(x.answer) === squash(q.answer) && x.cardId);
  if (it?.cardId) {
    const id = String(it.cardId);
    if (allIds.has(id)) return { id, from: '영상후보' };
  }
  const hit = [...(byNorm.get(squash(q.answer))?.values() ?? [])];
  if (hit.length === 1) return { id: hit[0].id, from: 'DB 정답' };
  if (hit.length > 1) {
    const text = hit.filter((r) => !isEmojiCard(r));
    if (text.length === 1) return { id: text[0].id, from: 'DB 정답(글 카드)' };
    return { id: null, from: 'DB 정답', warn: `"${q.answer}" 활성 카드가 둘 이상(${hit.map((r) => '#' + r.id).join(' ')}) — 넣지 않음` };
  }
  return { id: null, from: '없음' };
}

// ── 바랄 모습 만들기 ───────────────────────────────────────────────────────
const warns = [];
const missingIds = [];
const noTime = [];
const want = new Map(); // id → { video, rows: [] }
let ledgerChanged = false;
for (const ep of ledger.episodes ?? []) {
  const no = Number(ep.no);
  if (!Number.isInteger(no) || no <= 0) {
    warns.push(`장부 회차 번호가 이상함: ${JSON.stringify(ep.no)}`);
    continue;
  }
  const url = ep.uploaded?.url ?? ep.url ?? null;
  const title = String(ep.title ?? '').trim() || String(ep.file ?? `영상 ${no}`);
  const video = {
    id: no,
    series: ep.series ?? 'daily',
    series_no: Number.isInteger(ep.seriesNo) ? ep.seriesNo : no,
    video_date: ep.date ?? null,
    title,
    file_name: ep.file ?? null,
    youtube_url: url || null,
    youtube_id: youtubeIdOf(url),
    publish_at: kstOf(ep.publishAt)?.toISOString() ?? null,
    uploaded_at: kstOf(ep.uploaded?.at)?.toISOString() ?? null,
    length_sec: secOf(ep.length) || null,
    state: stateOf(ep.state, Boolean(url)),
  };
  if (url && !video.youtube_id) warns.push(`영상 ${no}: 주소에서 영상 id 를 못 뽑음 (${url})`);
  const qs = ep.questions ?? [];
  const needTxt = qs.some((q) => typeof q.t !== 'number');
  let tl = null;
  let txtPath = null;
  if (needTxt) {
    txtPath = ep.file ? findTxt(ep.file) : null;
    tl = txtPath ? parseTimeline(fs.readFileSync(txtPath, 'utf8')) : null;
  }
  const rows = [];
  let timeOk = true;
  if (needTxt && (!tl || tl.length < qs.length)) {
    timeOk = false;
    noTime.push(`영상 ${no} (${ep.file ?? '파일 이름 없음'}): ${!txtPath ? '설명글 없음' : `문제 줄 ${tl.length}개 < ${qs.length}`} — 연결 줄을 만들지 않음`);
  }
  if (timeOk) {
    qs.forEach((q, i) => {
      const pos = i + 1;
      let t = typeof q.t === 'number' ? q.t : null;
      if (t === null) {
        const line = tl.find((x) => x.pos === pos);
        if (!line) {
          warns.push(`영상 ${no} ${pos}번: 설명글에 ${pos}번 줄이 없다`);
          return;
        }
        if (squash(line.answer) !== squash(q.answer)) warns.push(`영상 ${no} ${pos}번: 설명글 "${line.answer}" ≠ 장부 "${q.answer}" (시각은 설명글 것을 씀)`);
        t = line.t;
        if (WRITE_LEDGER) {
          q.t = t;
          ledgerChanged = true;
        }
      }
      const f = findQuestionId(ep, pos, q);
      if (f.warn) warns.push(`영상 ${no} ${pos}번: ${f.warn}`);
      if (!f.id) missingIds.push(`영상 ${no} ${pos}번 "${q.answer}"`);
      else if (!existsIds.has(f.id)) warns.push(`영상 ${no} ${pos}번: #${f.id} 는 지금 활성 카드가 아니다(꺼짐 · 다른 꼴) — 연결은 둔다`);
      const item = (cand.items ?? []).find((x) => x.video === no && x.slot === pos) ?? null;
      const si = scriptInfo(item);
      rows.push({
        video_id: no,
        position: pos,
        question_id: f.id,
        answer_text: String(q.answer ?? ''),
        t_question: Math.round(t * 10) / 10,
        t_hint: typeof q.tHint === 'number' ? q.tHint : null,
        t_answer: typeof q.tAnswer === 'number' ? q.tAnswer : null,
        t_explain: typeof q.tExplain === 'number' ? q.tExplain : null,
        shown_grade: si.grade ?? null,
        topic: si.topic ?? null,
      });
    });
  }
  want.set(no, { video, rows, timeOk });
}
// 같은 문제가 daily 영상 둘에
const dailyBy = new Map();
for (const { video, rows } of want.values()) {
  if (video.series !== 'daily') continue;
  for (const r of rows) {
    if (!r.question_id) continue;
    if (!dailyBy.has(r.question_id)) dailyBy.set(r.question_id, []);
    dailyBy.get(r.question_id).push(`${video.id}-${r.position}`);
  }
}
const dailyDup = [...dailyBy.entries()].filter(([, v]) => v.length > 1).map(([id, v]) => `#${id} → 영상 ${v.join(' · ')}`);

// ── DB 와 견주기 ─────────────────────────────────────────────────────────────
const VCOLS = ['series', 'series_no', 'video_date', 'title', 'file_name', 'youtube_url', 'youtube_id', 'publish_at', 'uploaded_at', 'length_sec', 'state'];
const QCOLS = ['question_id', 'answer_text', 't_question', 't_hint', 't_answer', 't_explain', 'shown_grade', 'topic'];
const curV = new Map(
  (
    await client.query(
      `SELECT id, series, series_no, to_char(video_date, 'YYYY-MM-DD') AS video_date, title, file_name, youtube_url, youtube_id, publish_at, uploaded_at, length_sec, state FROM videos`,
    )
  ).rows.map((r) => [r.id, r]),
);
const curQ = new Map(
  (await client.query(`SELECT video_id, position, question_id::text AS question_id, answer_text, t_question::text, t_hint::text, t_answer::text, t_explain::text, shown_grade, topic FROM video_questions`)).rows.map((r) => [
    `${r.video_id}-${r.position}`,
    r,
  ]),
);
const norm = (k, v) => {
  if (v === null || v === undefined || v === '') return null;
  if (k === 'publish_at' || k === 'uploaded_at') return new Date(v).toISOString();
  if (k.startsWith('t_')) return Number(v).toFixed(1);
  if (k === 'series_no' || k === 'length_sec' || k === 'shown_grade') return Number(v);
  return String(v);
};
const diffCols = (cols, a, b) => cols.filter((k) => norm(k, a?.[k]) !== norm(k, b?.[k]));
const plan = { vIns: [], vUpd: [], vDel: [], qIns: [], qUpd: [], qDel: [] };
for (const [id, w] of want) {
  const cur = curV.get(id);
  if (!cur) plan.vIns.push(w.video);
  else {
    const d = diffCols(VCOLS, w.video, cur);
    if (d.length) plan.vUpd.push({ v: w.video, d });
  }
  const keep = new Set();
  for (const r of w.rows) {
    const k = `${r.video_id}-${r.position}`;
    keep.add(k);
    const c = curQ.get(k);
    if (!c) plan.qIns.push(r);
    else {
      const d = diffCols(QCOLS, r, c);
      if (d.length) plan.qUpd.push({ r, d });
    }
  }
  // 장부에서 빠진 차례 · 시각을 못 읽은 영상의 옛 줄은 지운다(장부가 정본) — 시각을 못 읽어 만들지 않은 영상은 옛 줄을 둔다
  if (w.timeOk) for (const k of curQ.keys()) if (k.startsWith(`${id}-`) && !keep.has(k)) plan.qDel.push(k);
}
for (const id of curV.keys()) if (!want.has(id)) plan.vDel.push(id);

const changes = plan.vIns.length + plan.vUpd.length + plan.vDel.length + plan.qIns.length + plan.qUpd.length + plan.qDel.length;

if (CHECK) {
  log(`[video-sync --check] ${dbName} — 장부와 다른 줄 ${changes}`);
  for (const v of plan.vIns) log(`  + 영상 ${v.id} (DB 에 없음)`);
  for (const { v, d } of plan.vUpd) log(`  ~ 영상 ${v.id}: ${d.map((k) => `${k} ${JSON.stringify(curV.get(v.id)[k])} → ${JSON.stringify(v[k])}`).join(' · ')}`);
  for (const id of plan.vDel) log(`  - 영상 ${id} (장부에 없음)`);
  for (const r of plan.qIns) log(`  + 연결 ${r.video_id}-${r.position} ${r.answer_text}`);
  for (const { r, d } of plan.qUpd) log(`  ~ 연결 ${r.video_id}-${r.position}: ${d.map((k) => `${k} ${JSON.stringify(curQ.get(`${r.video_id}-${r.position}`)[k])} → ${JSON.stringify(r[k])}`).join(' · ')}`);
  for (const k of plan.qDel) log(`  - 연결 ${k} (장부에 없음)`);
  await client.end();
  process.exit(changes ? 1 : 0);
}

if (APPLY && changes) {
  await client.query('BEGIN');
  try {
    for (const id of plan.vDel) await client.query(`DELETE FROM videos WHERE id = $1`, [id]);
    for (const v of [...plan.vIns, ...plan.vUpd.map((x) => x.v)]) {
      await client.query(
        `INSERT INTO videos (id, series, series_no, video_date, title, file_name, youtube_url, youtube_id, publish_at, uploaded_at, length_sec, state)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         ON CONFLICT (id) DO UPDATE SET series = EXCLUDED.series, series_no = EXCLUDED.series_no, video_date = EXCLUDED.video_date, title = EXCLUDED.title,
           file_name = EXCLUDED.file_name, youtube_url = EXCLUDED.youtube_url, youtube_id = EXCLUDED.youtube_id, publish_at = EXCLUDED.publish_at,
           uploaded_at = EXCLUDED.uploaded_at, length_sec = EXCLUDED.length_sec, state = EXCLUDED.state, updated_at = now()`,
        [v.id, v.series, v.series_no, v.video_date, v.title, v.file_name, v.youtube_url, v.youtube_id, v.publish_at, v.uploaded_at, v.length_sec, v.state],
      );
    }
    for (const k of plan.qDel) {
      const [vid, pos] = k.split('-').map(Number);
      await client.query(`DELETE FROM video_questions WHERE video_id = $1 AND position = $2`, [vid, pos]);
    }
    for (const r of [...plan.qIns, ...plan.qUpd.map((x) => x.r)]) {
      await client.query(
        `INSERT INTO video_questions (video_id, position, question_id, answer_text, t_question, t_hint, t_answer, t_explain, shown_grade, topic)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         ON CONFLICT (video_id, position) DO UPDATE SET question_id = EXCLUDED.question_id, answer_text = EXCLUDED.answer_text, t_question = EXCLUDED.t_question,
           t_hint = EXCLUDED.t_hint, t_answer = EXCLUDED.t_answer, t_explain = EXCLUDED.t_explain, shown_grade = EXCLUDED.shown_grade, topic = EXCLUDED.topic, updated_at = now()`,
        [r.video_id, r.position, r.question_id, r.answer_text, r.t_question, r.t_hint, r.t_answer, r.t_explain, r.shown_grade, r.topic],
      );
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  }
}

if (WRITE_LEDGER && ledgerChanged) {
  // 장부 꼴 그대로(1칸 들여쓰기 · 끝 줄바꿈) — 바뀐 것은 문제마다 "t" 뿐
  const trailing = ledgerText.endsWith('\n') ? '\n' : '';
  fs.writeFileSync(LEDGER, JSON.stringify(ledger, null, 1) + trailing, 'utf8');
}

// ── 표 ──────────────────────────────────────────────────────────────────────
const nRows = [...want.values()].reduce((s, w) => s + w.rows.length, 0);
const aired = [...want.values()].filter((w) => w.video.youtube_url).length;
log(`[video-sync] ${dbName} · ${APPLY ? '★ 씀(--apply)' : '확인만(--apply 를 붙이면 씀)'}`);
log(`  영상 ${want.size} (주소 있음 ${aired}) · 연결 줄 ${nRows} · 문제 id 빈 줄 ${missingIds.length} · 시각 못 읽은 영상 ${noTime.length} · daily 중복 ${dailyDup.length}`);
log(`  바꿀 것: 영상 +${plan.vIns.length} ~${plan.vUpd.length} -${plan.vDel.length} · 연결 +${plan.qIns.length} ~${plan.qUpd.length} -${plan.qDel.length}${APPLY ? ' → 썼다' : ''}`);
if (missingIds.length) log(`  문제 id 빈 줄: ${missingIds.join(' · ')}`);
for (const x of noTime) log(`  ★ 시각: ${x}`);
for (const x of dailyDup) log(`  ★ 경고 — 같은 문제가 오늘의 상식 두 편에: ${x}`);
for (const x of warns) log(`  · ${x}`);
if (WRITE_LEDGER) log(`  장부: ${ledgerChanged ? '문제 시각 t 를 써 넣음' : '바꿀 것 없음'}`);
if (flag('--json')) console.log(JSON.stringify({ db: dbName, videos: want.size, rows: nRows, missing: missingIds, noTime, dailyDup, warns, plan: Object.fromEntries(Object.entries(plan).map(([k, v]) => [k, v.length])) }));
await client.end();
