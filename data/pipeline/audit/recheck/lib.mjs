// 재검수(docs/33 · 판 r3) 공용 — G182
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { normalizeAnswer, flexCanon, flexMatch, flexAnswerSet, looseAnswerSet } from '../../../../shared/dist/index.js';
export const REV = 'r3';
export const DIR = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(DIR, '../../../..');
/** 어느 base 로 읽나(G189) — 묶음 001~006 · 시험은 base.json(12-23) · 묶음 007~014 는 base-1224.json · 015~023 은 base-1225.json(G191) · 024 부터는 base-0101.json(G194). 부른 줄의 묶음 이름(batch-NNN · j-NNN-…)으로 정하고, RECHECK_BASE 가 있으면 그것이 먼저 */
export const tagOfNo = (n) => (n >= 24 && n < 900 ? '0101' : n >= 15 && n < 900 ? '1225' : n >= 7 ? '1224' : '');
export const BASE_TAG = process.env.RECHECK_BASE ?? tagOfNo(Math.max(0, ...process.argv.slice(2).map((x) => Number(/(?:batch-|(?:^|[\\/])j-)(\d{3})/.exec(x)?.[1] ?? 0))));
const pickBase = (p) => (BASE_TAG && /^(base|flags)\.json$/.test(p) ? p.replace('.json', `-${BASE_TAG}.json`) : p);
export const J = (p) => JSON.parse(fs.readFileSync(path.isAbsolute(p) ? p : path.join(DIR, pickBase(p)), 'utf8'));
export const tagged = (f) => (BASE_TAG ? f.replace('.json', `-${BASE_TAG}.json`) : f);
export const W = (p, v, sp = 1) => { const f = path.isAbsolute(p) ? p : path.join(DIR, p); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(v, null, sp) + '\n'); };
/** 줄마다 한 장(고친 장만 diff 에 뜨게) */
export const WL = (p, head, key, rows) => { const h = JSON.stringify(head).slice(0, -1); fs.writeFileSync(path.join(DIR, p), `${h}${h.length > 1 ? ',' : ''}"${key}":[\n${rows.map((r) => JSON.stringify(r)).join(',\n')}\n]}\n`); };
export const norm = (s) => normalizeAnswer(String(s ?? ''));
export const canon = (s) => flexCanon(String(s ?? ''));
export const hashOf = (c) => crypto.createHash('sha1').update(JSON.stringify([c.q, c.a, [...c.also].sort(), c.hint, c.exp])).digest('hex').slice(0, 16);
/** 진짜 판정 코드(정규화 → 표준형 → 너그러운 꼴) — answers[0] = 대표 */
export function judge(answers) {
  const n = new Set(answers.map(norm)), f = flexAnswerSet(answers, n), l = looseAnswerSet(answers, n, f), all = new Set([...f, ...l]);
  const ok = (s) => n.has(norm(s)) || flexMatch(String(s), n, all);
  ok.keys = [...new Set([...n, ...f, ...l])];
  return ok;
}
export function rng(seed) { let s = seed; return () => ((s = (s * 48271) % 2147483647) / 2147483647); }
export function shuffle(a, rnd) { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }
/** 재시험 뒤의 판(docs/33 6절) — REV(r3)는 시범 V169 의 파일이 쓴다 */
export const REV31 = 'r3.1';
/** 찾는 눈 ↔ 바꾸는 눈(docs/33 7절) — 첫 묶음부터 */
export const REV4 = 'r4';
