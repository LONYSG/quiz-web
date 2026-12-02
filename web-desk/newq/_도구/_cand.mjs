// web-desk/newq — 후보 미리 거르기(2026-12-02 시범 · 찬종 고름): gpt 가 뽑은 이름 → 있는 정답과 기계 대조 → 남은 것만 조각에
//   node web-desk/newq/_도구/_cand.mjs 150        후보/후보-150.json → 후보/거름-150.json(남은 것 · 지운 것 · 까닭)
//   대조 = _check.mjs 와 같은 normalizeAnswer · 대상 = _taken.tsv(실 DB 정답 · 인정 답) + 새재료-*.json(아직 안 실은 재료)
//   ★ "한쪽이 다른 쪽을 품음"(정규화 3글자 이상)은 지우지 않고 near 로 표시 — 조각에 "비슷한 이름이 있음 · 다른 대상이면 써도 됨"으로.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { normalizeAnswer } from '../../../shared/dist/normalize.js';
const H = 'C:/work/quiz-web/web-desk/newq/';
const T = 'C:/work/quiz-web/web-desk/tone/보낼것/';
const nn = process.argv[2];
const n = (s) => normalizeAnswer(String(s ?? ''));

const taken = new Map();
for (const l of readFileSync(H + '_도구/_taken.tsv', 'utf8').split('\n')) {
  const [s, , f] = l.trimEnd().split('\t');
  for (const x of (f || '').split('|')) if (x && !taken.has(n(x))) taken.set(n(x), `${s}(${x})`);
}
for (const f of readdirSync(T).filter((f) => /^새재료-\d+\.json$/.test(f))) {
  let j; try { j = JSON.parse(readFileSync(T + f, 'utf8')); } catch { continue; }
  for (const it of j.items || []) for (const s of [it.answer, ...(it.also || [])]) if (s && !taken.has(n(s))) taken.set(n(s), `${f.slice(0, -5)}/${it.key}(${s})`);
}
const keys = [...taken.keys()].filter((k) => k.length >= 3);

const cand = JSON.parse(readFileSync(`${H}_도구/후보/후보-${nn}.json`, 'utf8'));
const out = { from: `후보-${nn}.json`, subs: {} };
let all = 0, kept = 0;
const seen = new Map();
for (const [sub, list] of Object.entries(cand.subs)) {
  const keep = [], cut = [];
  for (const c of list) {
    all++;
    const forms = [c.name, ...(c.also || [])].filter(Boolean);
    const why = [];
    for (const s of forms) {
      const k = n(s); if (!k) continue;
      if (taken.has(k)) why.push(`같음 ${taken.get(k)}`);
      else if (seen.has(k)) why.push(`후보 안 같음 ${seen.get(k)}`);
      else if (k.length >= 3 && /[가-힣]/.test(s)) {
        const hit = keys.find((t) => t !== k && (t.includes(k) || k.includes(t)) && Math.min(t.length, k.length) >= 3);
        if (hit) why.push(`품음 ${taken.get(hit)}`);
      }
    }
    // 같음(정규화 같음)만 지운다 · 품음만 걸린 것은 남기되 near 를 붙인다(시범 150: 피브린 ↔ 식이섬유소 · 지중해빈혈 ↔ 지중해 같은 헛걸림이 반)
    const hard = why.filter((w) => !w.startsWith('품음'));
    if (hard.length) cut.push({ name: c.name, why: [...new Set(hard)].slice(0, 3) });
    else { keep.push(why.length ? { ...c, near: [...new Set(why)].slice(0, 2).map((w) => w.replace(/^품음 /, '')) } : c); kept++; }
    for (const s of forms) if (n(s)) seen.set(n(s), c.name);
  }
  out.subs[sub] = { keep, cut };
}
out.count = { all, kept, cut: all - kept };
writeFileSync(`${H}_도구/후보/거름-${nn}.json`, JSON.stringify(out, null, 1));
console.log(`후보 ${all} → 남음 ${kept} · 지움 ${all - kept}`);
for (const [sub, o] of Object.entries(out.subs)) console.log(`  ${sub}: 남음 ${o.keep.length} · 지움 ${o.cut.length}`);
