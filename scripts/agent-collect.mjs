#!/usr/bin/env node
// =============================================================================
// ★ R148 1부 B — 데스크탑 일꾼(desktop-agent.ps1)이 1분마다 부른다: 작업 화면에 보낼 것을 모아 JSON 한 줄로 낸다(읽기만 · 아무 파일도 고치지 않는다 — 캐시 한 개만)
//   node scripts/agent-collect.mjs            → {"extra":{…},"bodies":{…}|null}
//   node scripts/agent-collect.mjs --pretty   → 사람이 읽게(시험)
//   extra  = 창별 단계(tmp/main-remote/stage-<창>.json) · 지시서 머리 · 저장소(안 올린 커밋 · 커밋 안 한 파일) · 보고 요약 20 · 문항 흐름 · 할 일(찬종-확인 00) · gpt 줄
//            · 한도 지킴이 상태(tmp/main-remote/limit-watch-state.json — R150 · 읽기만)
//   bodies = 보고 본문 20 + 찬종-확인.md 전체 — 바뀌었을 때만(또는 60분마다 한 번) — 서버는 누를 때 화면에 준다
//   ★ GEN · VERIFY 가 같은 폴더에서 쓰는 파일(web-desk · data/pipeline/audit)은 읽기만. "쓰는 중"(done 표시 없음 · 깨진 JSON)은 세지 않는다.
//   ★ 어떤 일이 있어도 JSON 을 낸다(못 센 칸은 null + 까닭) — 일꾼을 멈추지 않게.
// =============================================================================
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = process.env.AGENT_COLLECT_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'tmp', 'main-remote');
// 시험은 AGENT_COLLECT_CACHE 로 다른 캐시 파일을 쓴다(진짜 일꾼의 "보냈다" 표시를 건드리지 않게 — R148)
const CACHE = process.env.AGENT_COLLECT_CACHE || path.join(DIR, 'collect-cache.json');
const WINDOWS = ['Main', 'Gen', 'Verify', 'Design'];
const REPORT_MAX = 200 * 1024; // 보고 하나 본문 한도(넘으면 앞부분 + 잘림 표시)
const TODO_MAX = 120 * 1024;
const one = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const readJson = (p) => {
  try {
    return JSON.parse(readFileSync(p, 'utf8').replace(/^﻿/, ''));
  } catch {
    return null;
  }
};
const ls = (d, re) => {
  try {
    return readdirSync(d).filter((f) => re.test(f)).sort();
  } catch {
    return [];
  }
};
const size = (p) => {
  try {
    return statSync(p).size;
  } catch {
    return -1;
  }
};
const mtime = (p) => {
  try {
    return statSync(p).mtimeMs;
  } catch {
    return 0;
  }
};
function git(args) {
  try {
    return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', timeout: 15000, stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 16 * 1024 * 1024 }).trim();
  } catch {
    return '';
  }
}

// ── 창별 단계 · 지시서 머리
export function briefHead(text) {
  const head = String(text || '').split(/\r?\n/).find((l) => l.trim()) || '';
  const m = head.match(/^\[(?:MAIN|GEN|VERIFY|설계)\s+([RGV]\d+)/);
  return { round: m ? m[1] : '', title: one(head.replace(/^\[|\]$/g, ''), 160) };
}
function stages() {
  const out = {};
  for (const w of WINDOWS) {
    const st = readJson(path.join(DIR, `stage-${w}.json`));
    let brief = { round: '', title: '' };
    if (w !== 'Design') {
      try {
        brief = briefHead(readFileSync(path.join(ROOT, 'ai-out', 'briefs', `${w.toLowerCase()}.md`), 'utf8'));
      } catch {
        /* 지시서 없음 */
      }
    }
    out[w] = {
      brief,
      stage: st && typeof st === 'object' ? { round: one(st.round, 30), n: Number(st.n) || 0, m: Number(st.m) || 0, name: one(st.name, 40), at: one(st.at, 19), table: Array.isArray(st.table) ? st.table.slice(0, 30).map((t) => ({ n: Number(t.n) || 0, name: one(t.name, 40) })) : [], history: Array.isArray(st.history) ? st.history.slice(-40).map((t) => ({ n: Number(t.n) || 0, name: one(t.name, 40), at: one(t.at, 19) })) : [] } : null,
    };
  }
  return out;
}

// ── 보고(ai-out/R*·G*·V*.txt) — git 에 올라온 것 · 마지막 커밋 시각 순 20
export function topLine(text) {
  const lines = String(text || '').split(/\r?\n/);
  const st = lines.find((l) => /^STATUS:/.test(l.trim()));
  if (st) return one(st.trim(), 240);
  const star = lines.find((l) => /★\s*한 줄[:：]/.test(l));
  if (star) return one(star.replace(/^.*?★\s*한 줄[:：]\s*/, ''), 240);
  const first = lines.find((l) => l.trim() && !/^[=━─-]{3,}/.test(l.trim()));
  return one(first, 240);
}
function reports() {
  const log = git(['log', '--format=@%cI', '--name-only', '-n', '400', '--', 'ai-out']);
  const seen = new Map();
  let at = '';
  for (const ln of log.split('\n')) {
    if (ln.startsWith('@')) {
      at = ln.slice(1);
      continue;
    }
    const m = ln.match(/^ai-out\/([RGV]\d+[^/]*\.txt)$/);
    if (m && !seen.has(m[1]) && existsSync(path.join(ROOT, 'ai-out', m[1]))) seen.set(m[1], at);
    if (seen.size >= 20) break;
  }
  const list = [];
  const bodies = {};
  for (const [file, when] of seen) {
    let text = '';
    try {
      text = readFileSync(path.join(ROOT, 'ai-out', file), 'utf8').replace(/^﻿/, '');
    } catch {
      continue;
    }
    const name = file.replace(/\.txt$/, '');
    list.push({ name, at: when, top: topLine(text), bytes: Buffer.byteLength(text) });
    bodies[name] = Buffer.byteLength(text) > REPORT_MAX ? `${Buffer.from(text).subarray(0, REPORT_MAX).toString('utf8')}\n\n… (보고가 ${Math.round(Buffer.byteLength(text) / 1024)}KB 라 앞 ${REPORT_MAX / 1024}KB 만 보냈어요 — 전체는 저장소 ai-out/${file})` : text;
  }
  return { list, bodies };
}

// ── 할 일(찬종-확인.md 의 "## 00." 절)
export function todoOf(text) {
  const t = String(text || '').replace(/^﻿/, '');
  const lines = t.split(/\r?\n/);
  const s = lines.findIndex((l) => /^##\s+00\./.test(l));
  if (s < 0) return { section: '', count: 0, title: '' };
  let e = lines.findIndex((l, i) => i > s && /^##\s/.test(l));
  if (e < 0) e = lines.length;
  const sec = lines.slice(s, e);
  // 할 일 수 = "하실 것" 아래 번호 줄(없으면 절 안 번호 줄 전부)
  const h = sec.findIndex((l) => /하실 것/.test(l));
  let count = 0;
  if (h >= 0) {
    for (let i = h + 1; i < sec.length; i += 1) {
      if (/^\d+\.\s/.test(sec[i])) count += 1;
      else if (count && !sec[i].trim()) break;
      else if (count && /^\*\*/.test(sec[i])) break;
    }
  } else count = sec.filter((l) => /^\d+\.\s/.test(l)).length;
  return { section: sec.join('\n').trim().slice(0, 40 * 1024), count, title: one(sec[0].replace(/^##\s+/, ''), 160) };
}

// ── 문항 흐름(docs/32 "문항 흐름판" 표 — 어느 파일의 어느 칸을 세나)
export function flow(root = ROOT) {
  const T = path.join(root, 'web-desk', 'tone');
  const N = path.join(root, 'web-desk', 'newq');
  const A = path.join(root, 'data', 'pipeline', 'audit');
  const num = (f) => (f.match(/(\d+)/) || [])[1] || '';
  const out = {};
  // ① web 대기 — newq/받은것/결과-N.json 가운데 0바이트(아직 안 받음) / newq/보낼것/조각-N.txt 수
  try {
    const pieces = ls(path.join(N, '보낼것'), /^조각-\d+\.txt$/);
    const empty = ls(path.join(N, '받은것'), /^결과-\d+\.json$/).filter((f) => size(path.join(N, '받은것', f)) === 0);
    out.web = { n: empty.length, of: pieces.length, chunks: empty.map(num) };
  } catch (e) {
    out.web = { n: null, why: String(e.message).slice(0, 80) };
  }
  // ② 재료 — tone/보낼것/새재료-N.json(done) 가운데 tone/받은것/새카드-N.json(done) 이 없는 것의 items 장수
  const cardsDone = new Map(); // N → cards
  for (const f of ls(path.join(T, '받은것'), /^새카드-\d+\.json$/)) {
    const j = readJson(path.join(T, '받은것', f));
    if (j && j.done === true && Array.isArray(j.cards)) cardsDone.set(num(f), j.cards);
  }
  {
    let n = 0;
    const chunks = [];
    for (const f of ls(path.join(T, '보낼것'), /^새재료-\d+\.json$/)) {
      const k = num(f);
      if (cardsDone.has(k)) continue;
      const j = readJson(path.join(T, '보낼것', f));
      if (!j || j.done !== true || !Array.isArray(j.items)) continue;
      n += j.items.length;
      chunks.push(k);
    }
    out.material = { n, chunks };
  }
  // 판정 모으기 — v*-newcards*.json(카드 판정) · v*-fixN.json(고침-N 판정) · 판 번호 순(같은 판이면 fix 가 뒤) — 늦은 것이 이긴다
  //   (파일 시각은 쓰지 않는다 — git 으로 받은 PC 는 모든 파일 시각이 같다)
  const verdict = new Map(); // key → { v, fixN }  fixN = 그 판정이 고침-N 판정이면 N · 아니면 0
  const judgedKeys = new Set();
  const fixJudged = new Set(); // 판정된 고침 묶음 N
  const order = (f) => {
    const m = f.match(/^v(\d+)-(newcards|fix)(\d*)\.json$/);
    return m ? Number(m[1]) * 1000 + (m[2] === 'fix' ? 500 : 0) + (Number(m[3]) || 0) : 0;
  };
  const vf = [...ls(A, /^v\d+-newcards\d*\.json$/), ...ls(A, /^v\d+-fix\d+\.json$/)].sort((a, b) => order(a) - order(b));
  for (const f of vf) {
    const j = readJson(path.join(A, f));
    const list = j && j.done === true ? (['cards', 'results', 'items'].map((k) => j[k]).find((x) => Array.isArray(x)) ?? null) : null;
    if (!list) continue;
    const fm = f.match(/-fix(\d+)\.json$/);
    if (fm) fixJudged.add(Number(fm[1]));
    for (const c of list) {
      if (!c || !c.key) continue;
      judgedKeys.add(String(c.key));
      if (c.verdict) verdict.set(String(c.key), { v: String(c.verdict), fixN: fm ? Number(fm[1]) : 0 });
    }
  }
  // ③ 카드 — 판정 대기: 새카드-N(done) 의 카드(status 가 있으면 ready 만) 가운데 어느 판정 파일에도 없는 장수
  {
    let n = 0;
    const chunks = [];
    for (const [k, cards] of cardsDone) {
      const w = cards.filter((c) => c && c.key && (c.status === undefined || c.status === 'ready') && !judgedKeys.has(String(c.key))).length;
      if (w) {
        n += w;
        chunks.push(k);
      }
    }
    out.judge = { n, chunks };
  }
  // ④ 고침 대기
  //   (가) 마지막 판정이 fix 인데 고침 결과가 아직 없는 장수 — 고침 결과 = 받은것/새카드-고침-N.json(done) 에 그 key 가 있고 N 이 그 판정의 고침 번호보다 큼
  //   (나) 고침 결과는 왔는데 판정이 없는 장수 — 고침-N 의 판정 파일 v*-fixN 이 없고 N 이 판정된 고침 번호 가운데 가장 큰 것보다 큼
  //        (고침-2 ~ 고침-11 무렵은 판정이 v*-newcards 안에 들어가 fixN 파일이 없다 — 그래서 "가장 큰 것보다 큼"으로 가른다)
  {
    const fixOut = new Map(); // key → 그 key 가 든 가장 큰 고침 번호
    let waitJudge = 0;
    const waitJudgeChunks = [];
    const maxJudged = Math.max(0, ...fixJudged);
    for (const f of ls(path.join(T, '받은것'), /^새카드-고침-\d+\.json$/)) {
      const j = readJson(path.join(T, '받은것', f));
      if (!j || j.done !== true || !Array.isArray(j.cards)) continue;
      const k = Number(num(f));
      for (const c of j.cards) if (c && c.key) fixOut.set(String(c.key), Math.max(fixOut.get(String(c.key)) ?? 0, k));
      if (!fixJudged.has(k) && k > maxJudged) {
        waitJudge += j.cards.length;
        waitJudgeChunks.push(`고침-${k}`);
      }
    }
    let waitFix = 0;
    for (const [key, x] of verdict) if (x.v === 'fix' && !((fixOut.get(key) ?? 0) > x.fixN)) waitFix += 1;
    out.fix = { n: waitFix, judgeN: waitJudge, chunks: waitJudgeChunks };
  }
  return out;
}

// ── gpt 줄(tmp/gpt-run/*.json) — 최근 10 · 도는 것 · 한도 글
export const LIMIT_RE = /(hit your (usage )?limit|usage limit|rate limit|limit reached|limit exceeded|quota|사용량 한도|한도에 (걸|도달))/i;
function gpt() {
  const d = path.join(ROOT, 'tmp', 'gpt-run');
  const all = ls(d, /\.json$/)
    .map((f) => readJson(path.join(d, f)))
    .filter((s) => s && s.id)
    .sort((a, b) => (a.id < b.id ? 1 : -1))
    .slice(0, 10)
    .map((s) => ({ id: one(s.id, 80), label: one(s.label, 40), state: one(s.state, 12), startedAt: one(s.startedAt, 19), endedAt: one(s.endedAt, 19), min: one(s.min, 8), last: one(s.last, 200) }));
  const recent = all.filter((s) => s.endedAt && Date.now() - new Date(s.endedAt.replace(' ', 'T') + '+09:00').getTime() < 2 * 3600_000);
  // ★ R150 A-2 — gpt-run 은 한도를 state "limit" 로 적는다(failed 가 아님 — 예전 판단은 이것을 못 봤다) · 줄에 아직 남은 일만(지킴이가 다시 세우는 일)
  const queued = new Set(['queue', 'queue-2'].flatMap((q) => ls(path.join(d, q), /\.json$/)).map((f) => f.replace(/\.json$/, '')));
  const held = all.some((s) => s.state === 'limit' && queued.has(s.id));
  return { jobs: all, running: all.filter((s) => s.state === 'running').length, queued: all.filter((s) => s.state === 'queued').length, limited: held || recent.some((s) => s.state === 'failed' && LIMIT_RE.test(s.last)) };
}

// ── ★ R150 A-3 — 한도 지킴이(scripts/limit-watch.ps1)의 상태 파일(읽기만) — 창마다 지금 한 일 · 다음 재시도
export function watchOf(j) {
  if (!j || typeof j !== 'object') return null;
  const t = (v) => (typeof v === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(v) ? v.slice(0, 19) : null);
  const out = { at: t(j._at) };
  for (const k of [...WINDOWS, 'Gpt']) {
    const v = j[k];
    if (!v || typeof v !== 'object') continue;
    out[k] = { status: one(v.status, 20), retryAt: t(v.retryAt), resetAt: t(v.resetAt), lastRestart: t(v.lastRestart), armed: !!v.armed, pending: !!v.pending, job: one(v.job, 80) };
  }
  return out;
}

function main() {
  const t0 = Date.now();
  const extra = { at: new Date().toISOString(), stages: stages() };
  const ahead = git(['rev-list', '--count', '@{u}..HEAD']);
  const dirty = git(['status', '--porcelain', '-uno']).split('\n').filter(Boolean).length;
  extra.repo = { ahead: ahead === '' ? null : Number(ahead), dirty, head: one(git(['log', '-1', '--format=%h %s']), 160) };
  const rep = reports();
  extra.reports = rep.list;
  let todoText = '';
  try {
    todoText = readFileSync(path.join(ROOT, '찬종-확인.md'), 'utf8');
  } catch {
    /* 없음 */
  }
  const td = todoOf(todoText);
  extra.todo = { title: td.title, count: td.count, section: td.section, bytes: Buffer.byteLength(todoText) };
  try {
    extra.flow = flow();
  } catch (e) {
    extra.flow = { error: one(e.message, 120) };
  }
  extra.gpt = gpt();
  extra.watch = watchOf(readJson(path.join(DIR, 'limit-watch-state.json')));
  // 본문 — 바뀌었거나 60분 지났을 때만
  const bodies = { reports: rep.bodies, todo: todoText.slice(0, TODO_MAX) };
  const hash = createHash('sha256').update(JSON.stringify(bodies)).digest('hex').slice(0, 16);
  const cache = readJson(CACHE) || {};
  const send = cache.hash !== hash || !cache.sentAt || Date.now() - cache.sentAt > 60 * 60_000 || process.argv.includes('--bodies');
  extra.bodiesHash = hash;
  extra.ms = Date.now() - t0;
  // "보냈다" 표시는 일꾼이 보내기에 성공한 뒤에 따로 부른다(--sent <해시>) — 보내다 실패하면 다음 번에 다시 보낸다
  return { extra, bodies: send ? { hash, ...bodies } : null };
}

if (process.argv[1] && /agent-collect\.mjs$/.test(process.argv[1]) && process.argv.includes('--sent')) {
  // 일꾼이 보내기에 성공한 뒤에만 부른다: node scripts/agent-collect.mjs --sent <해시>
  const h = String(process.argv[process.argv.indexOf('--sent') + 1] ?? '')
    .replace(/[^0-9a-f]/g, '')
    .slice(0, 16);
  try {
    mkdirSync(path.dirname(CACHE), { recursive: true });
    if (h) writeFileSync(CACHE, JSON.stringify({ hash: h, sentAt: Date.now() }));
  } catch {
    /* 못 씀 — 다음에 또 보냄 */
  }
} else if (process.argv[1] && /agent-collect\.mjs$/.test(process.argv[1])) {
  let out;
  try {
    out = main();
  } catch (e) {
    out = { extra: { error: one(e?.message, 200) }, bodies: null };
  }
  process.stdout.write(process.argv.includes('--pretty') ? JSON.stringify(out.extra, null, 1) : JSON.stringify(out));
}
