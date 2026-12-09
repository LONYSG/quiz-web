// web-desk/newq 검사 — 받은것/결과-NN.json → web-desk/tone/보낼것/새재료-(59+NN).json (설계 창이 "web-desk 확인" 때 돌린다)
//   node web-desk/newq/_도구/_check.mjs 01 [02 …] [--dry] [--no-fetch]
//   G111 check.mjs 와 같은 검사(겹침 · 이름 · 출처 · 등급 · hintRisk · 표기) + ★ quote 원문 대조(주소를 열어 글자 그대로 있는지)
//   core quote 가 안 맞으면 뺀다 · story 줄은 안 맞는 줄만 빼고 2줄 아래면 뺀다 · hintIdea 안 맞으면 null
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
// 이 PC 는 회사 VPN 이 켜지면 TLS 를 가로챈다(SELF_SIGNED_CERT_IN_CHAIN) — Windows 인증서 저장소를 쓰도록 다시 띄운다
if (!process.execArgv.includes('--use-system-ca')) {
  process.exit(spawnSync(process.execPath, ['--use-system-ca', ...process.argv.slice(1)], { stdio: 'inherit' }).status ?? 1);
}
import { normalizeAnswer } from '../../../shared/dist/normalize.js';
import { dictCheck } from '../../../scripts/dict-check.mjs';
process.chdir('C:/work/quiz-web');
const H = 'web-desk/newq/';
const OUT = process.env.NEWQ_OUT || 'web-desk/tone/보낼것/'; // NEWQ_OUT = 다른 곳에 써 보기(되살린 것만 뽑을 때)
const CACHE = H + '_도구/_cache/'; mkdirSync(CACHE, { recursive: true });
const DRY = process.argv.includes('--dry'), NOFETCH = process.argv.includes('--no-fetch');
const args = process.argv.slice(2).filter((x) => !x.startsWith('--'));
const n = (s) => normalizeAnswer(String(s ?? ''));
const taken = new Map();
for (const l of readFileSync(H + '_도구/_taken.tsv', 'utf8').split('\n')) {
  if (!l) continue; const [s, , f] = l.split('\t');
  if (args.some((x) => s.startsWith(`새재료-${59 + +x}/`))) continue; // 지금 다시 돌리는 조각이 이미 _taken 에 들어가 있으면 제 자신과 겹친다고 나온다(12-09)
  for (const x of (f || '').split('|')) if (x && !taken.has(n(x))) taken.set(n(x), s);
}
const mineOut = new Set(args.map((x) => `새재료-${59 + +x}.json`));
for (const f of readdirSync(OUT).filter((f) => /^새재료-\d+\.json$/.test(f) && mineOut.has(f) === false && +f.match(/\d+/)[0] >= 60)) {
  const j = JSON.parse(readFileSync(OUT + f, 'utf8'));
  if (args.some((x) => new RegExp(`조각 ${x} `).test(j.made || ''))) continue; // 지금 다시 돌리는 조각이 다른 번호로 저장된 것(153~)
  for (const it of j.items) for (const s of [it.answer, ...(it.also || [])]) if (!taken.has(n(s))) taken.set(n(s), `${j.chunk}/${it.key}`);
}
const MAJ = new Set(['기술·의학', '문화·예술', '생활·상식', '스포츠·게임', '인문·사회', '자연과학', '한국']);
const MID = new Set(readFileSync('data/pipeline/audit/g107-raw/categories.txt', 'utf8').split('\n').filter(Boolean).map((l) => l.replace(/ \(\d+\)$/, '')));
const bad = /namu\.wiki|blog\.|tistory|brunch|dcinside|fandom\.com|fandom\.wiki|velog|cafe\.naver|kin\.naver/i;
const risky = (a) => /\s/.test(a.trim()) || /(효과|현상|법칙|의 ?날|증후군|역설|원리|이론|주의|딜레마|오류|편향|실험)$/.test(a.trim());

// ── 원문 받기(위키백과는 raw · 나머지는 html 을 글자로) · 캐시
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const page = new Map();
async function getText(url) {
  if (page.has(url)) return page.get(url);
  // ★ 2026-11-27: 위키는 보이는 그대로의 HTML(rest_v1) — 전에는 wikitext 의 {{…}} 틀을 통째로 지워 '9 metres (30 ft)' 같은 글자가 사라져 맞는 인용이 떨어졌다. 캐시 이름도 h- 로 새로.
  const key = CACHE + (/wikipedia\.(org|com)\/wiki\//i.test(url) ? 'h-' : '') + Buffer.from(url).toString('base64url').slice(0, 150) + '.txt';
  if (existsSync(key)) { const t = readFileSync(key, 'utf8'); page.set(url, t); return t; }
  let u = url, t = null;
  // 언어 없는 위키 주소(www.wikipedia.org · wikipedia.com — web 이 가끔 이렇게 적는다)는 영어판으로 본다
  const url2 = url.replace(/^https?:\/\/(?:(www|[a-z-]{2,12})\.)?(?:m\.)?wikipedia\.(?:org|com)\/wiki\//i, (m, l) => `https://${!l || /^www$/i.test(l) ? 'en' : l.toLowerCase()}.wikipedia.org/wiki/`);
  const w = url2.match(/^https?:\/\/([a-z-]+)\.(?:m\.)?wikipedia\.org\/wiki\/([^#?]+)/);
  if (w) u = `https://${w[1]}.wikipedia.org/api/rest_v1/page/html/${w[2]}`;
  for (let i = 0; i < 3 && t === null; i++) {
    try {
      const r = await fetch(u, { headers: { 'User-Agent': 'quiz-research/1.0' }, redirect: 'follow', signal: AbortSignal.timeout(20000) });
      if (r.status === 429) { await sleep(30000); continue; }
      if (!r.ok) { t = ''; break; }
      t = await r.text();
    } catch { await sleep(2000); }
  }
  t ??= '';
  if (w) t = t.replace(/<sup[^>]*class="[^"]*reference[^"]*"[\s\S]*?<\/sup>/gi, '');
  t = t.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;|&#039;/g, "'").replace(/&#(\d+);/g, (m, d) => String.fromCodePoint(+d)).replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCodePoint(parseInt(h, 16)));
  if (t) writeFileSync(key, t);
  page.set(url, t); await sleep(400);
  return t;
}
const sq = (s) => String(s ?? '').normalize('NFC').replace(/&lt;|&gt;|&#\d+;/g, '').replace(/[\s"'“”‘’「」『』《》〈〉<>()\[\]·.,:;!?…—–\-]/g, '').toLowerCase();
async function quoteOk(o) {
  if (!o?.url || !o?.quote || bad.test(o.url)) return false;
  if (NOFETCH) return true;
  const t = await getText(o.url); if (!t) return null; // 못 엶(사이트가 막음) — 사람이 본다
  const q = sq(o.quote), T = sq(t);
  if (T.includes(q)) return true;
  // 긴 인용은 앞 · 뒤 반씩이라도
  if (q.length > 40 && (T.includes(q.slice(0, Math.floor(q.length / 2))) && T.includes(q.slice(Math.floor(q.length / 2))))) return true;
  return false;
}

for (const nn of args) {
  const p = `${H}받은것/결과-${nn}.json`;
  if (!existsSync(p) || !readFileSync(p, 'utf8').trim()) { console.log(nn, '비었음'); continue; }
  let raw = readFileSync(p, 'utf8').replace(/^﻿/, '').trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
  let j; try { j = JSON.parse(raw); } catch (e) { console.log(nn, 'JSON 깨짐', e.message); continue; }
  const keep = [], cut = []; let qStat = { ok: 0, bad: 0, closed: 0 };
  const inChunk = new Map();
  for (const it of j.items || []) {
    const why = [];
    const forms = [it.answer, ...(it.also || [])].filter(Boolean);
    for (const s of forms) { const o = taken.get(n(s)); if (o) why.push(`겹침 ${o}(${s})`); const c = inChunk.get(n(s)); if (c) why.push(`조각 안 겹침 ${c}`); }
    if (!MAJ.has(it.major)) why.push('대분류 이름 ' + it.major);
    else if (it.mid && !MID.has(`${it.major} > ${it.mid}`)) why.push('중분류 이름 ' + it.mid);
    const g = +it.gradeGuess;
    // ★ 12-07 찬종 OK: 등급 5 조각에서 web 이 4 로 본 것은 살린다(등급 4 도 모자란다) — 3 이하만 뺀다. 그 밖의 조각은 그대로.
    if (j.grade && g !== +j.grade && !(+j.grade === 5 && g === 4)) why.push(`등급 ${j.grade} 조각인데 ${g}`);
    if (!why.length) {
      const c = await quoteOk(it.core); qStat[c === true ? 'ok' : c === null ? 'closed' : 'bad']++;
      // v1.5(찬종 12-01 "너무 출처에 빡빡하게 하지 말고") — core 글자 대조가 틀려도 빼지 않는다: 표시만 하고 VERIFY 가 주소를 열어 뜻으로 본다. 막힌 사이트(나무위키 · 블로그)가 core 면 그대로 뺀다.
      if (c === false && (!it.core?.url || !it.core?.quote || bad.test(it.core.url))) why.push('core 출처 없음/막힌 사이트');
      else if (c === false) { it.coreUnverified = true; it.coreMismatch = true; }
      if (c === null) it.coreUnverified = true;
      const st = [];
      for (const s of it.story || []) {
        const r = await quoteOk(s); qStat[r === true ? 'ok' : r === null ? 'closed' : 'bad']++;
        // v1.5 — 설(legend: true) 줄은 주소만 있으면 남긴다(블로그 · 칼럼도 됨 · 글자 대조 틀려도 됨) — 카드에서 "이런 이야기도 있습니다"로 쓴다
        if (r === false && s?.legend === true && s.url) st.push({ ...s, unverified: true });
        else if (r !== false) st.push(r === null ? { ...s, unverified: true } : s);
      }
      it.storyDropped = (it.story || []).length - st.length; it.story0 = it.story || []; it.story = st;
      // 2026-12-02 — 찬종 11-30 "이야기 약한 건 영상에나 · 알 가치 높으면 중복만 아니면 다 수집": story 가 한 줄도 안 남아도 빼지 않는다.
      //   대조가 틀린 줄은 표시(unverified · mismatch)하고 남겨 VERIFY 가 주소를 열어 본다 · 줄이 아예 없으면 core 만으로 낸다(storyThin — gpt 가 짧게 쓰거나 need).
      if (st.length < 1) { it.story = (it.story0 || []).filter((s) => s?.url && !bad.test(s.url)).map((s) => ({ ...s, unverified: true, mismatch: true })); it.storyThin = true; }
      delete it.story0;
      if (it.hintIdea) { const r = await quoteOk(it.hintIdea); if (r === false) it.hintIdea = null; }
    }
    if (why.length) { cut.push({ key: it.key, answer: it.answer, why }); continue; }
    if (risky(it.answer)) it.hintRisk = true; else if (it.hintRisk !== true) delete it.hintRisk;
    keep.push(it); for (const s of forms) { inChunk.set(n(s), it.key); taken.set(n(s), `web${nn}/${it.key}`); }
  }
  let r = [];
  try { r = keep.length ? await dictCheck(keep.map((it) => it.answer)) : []; } catch (e) { console.log('   (사전 조회 실패 — 표기는 wiki/none 으로만:', e.cause?.code || e.message, ')'); }
  const hit = new Map(r.map((x) => [x.word, x]));
  for (const it of keep) { const x = hit.get(it.answer); it.spelling = x?.found ? 'dict' : (/wikipedia\.org/.test(it.core.url) ? 'wiki' : 'none'); }
  // 12-09 찬종: 정답 = 표준국어대사전 표기 · 위키 표기는 인정 답. 정답이 사전에 없으면 인정 답(한글)도 사전에 물어,
  //   ★ 기계로는 절대 맞바꾸지 않는다(글자가 비슷해도 다른 개념일 수 있다 · 찬종 12-09) — dictAlso 로 표시만 하고 VERIFY 가 사전 뜻풀이를 읽고 같은 대상일 때만 바꾼다
  const lev = (a, b) => { const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let k = 1; k <= b.length; k++) d[0][k] = k; for (let i = 1; i <= a.length; i++) for (let k = 1; k <= b.length; k++) d[i][k] = Math.min(d[i - 1][k] + 1, d[i][k - 1] + 1, d[i - 1][k - 1] + (a[i - 1] === b[k - 1] ? 0 : 1)); return d[a.length][b.length]; };
  const sq = (s) => String(s).replace(/[-^\s]/g, '');
  const need = keep.filter((it) => it.spelling !== 'dict' && (it.also || []).some((s) => /^[가-힣\s]+$/.test(s)));
  let r2 = [];
  try { const ws = [...new Set(need.flatMap((it) => it.also.filter((s) => /^[가-힣\s]+$/.test(s))))]; r2 = ws.length ? await dictCheck(ws) : []; } catch (e) { console.log('   (인정 답 사전 조회 실패:', e.cause?.code || e.message, ')'); }
  const hit2 = new Map(r2.map((x) => [x.word, x]));
  for (const it of need) {
    const inDict = it.also.filter((s) => hit2.get(s)?.found); if (!inDict.length) continue;
    it.dictAlso = inDict; console.log('   인정 답이 사전에 있음(안 바꿈 · VERIFY 가 뜻을 보고 정함)', it.key, it.answer, '←', inDict.join(' · '));
  }
  // 번호 = 59+NN 이 원칙이지만, 그 자리에 다른 조각의 파일이 이미 있으면(되살림 묶음 123 · 124 · 조각 64 · 65 → 153 · 154) 155 부터 빈 번호를 쓴다 — 덮어쓰지 않는다
  let no = 59 + +nn;
  const mine = (k) => { const f = `${OUT}새재료-${k}.json`; if (!existsSync(f)) return true; try { return new RegExp(`조각 ${nn} `).test(JSON.parse(readFileSync(f, 'utf8')).made || ''); } catch { return false; } };
  if (!mine(no)) { const old = readdirSync(OUT).find((f) => /^새재료-\d+\.json$/.test(f) && new RegExp(`조각 ${nn} `).test((() => { try { return JSON.parse(readFileSync(OUT + f, 'utf8')).made || ''; } catch { return ''; } })())); no = old ? +old.match(/\d+/)[0] : 155; while (!mine(no)) no++; }
  const out = { done: true, chunk: `새재료-${no}`, lane: j.lane, grade: j.grade, made: `web newq 조각 ${nn} · ${new Date().toISOString().slice(0, 10)}`, items: keep };
  if (!DRY) {
    writeFileSync(`${OUT}새재료-${no}.json`, JSON.stringify(out, null, 1) + '\n');
    writeFileSync(`${H}받은것/검사-${nn}.json`, JSON.stringify({ cut, quote: qStat, dropped: j.dropped, opened: j.opened }, null, 1) + '\n');
  }
  console.log(`${nn} → 새재료-${no} · ${j.lane} ${j.grade} · 받음 ${(j.items || []).length} · 냄 ${keep.length} · 뺌 ${cut.length} · quote 맞음 ${qStat.ok} 틀림 ${qStat.bad} 못엶 ${qStat.closed} · 표기 dict ${keep.filter((x) => x.spelling === 'dict').length}`);
  for (const c of cut) console.log('   뺌', c.key, c.answer, c.why.join(' / '));
}
