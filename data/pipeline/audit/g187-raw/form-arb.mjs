// 합친 것 가운데 아직 가름에 안 준 장을 arb-N 으로: node form-arb.mjs <한 파일의 장 수>
import fs from 'node:fs'; const H = new URL('form/', import.meta.url), R = (f) => JSON.parse(fs.readFileSync(new URL(f, H), 'utf8')), size = Number(process.argv[2] ?? 40);
const M = R('merged.json'), old = fs.readdirSync(new URL('in/', H)).filter((f) => /^arb-/.test(f)), given = new Set(old.flatMap((f) => R('in/' + f).map((c) => c.id))), NEVER = { 10307: ['컨베이어 시스템'], 12661: ['블랙아웃'] };
const l = [...M.both, ...M.split].filter((c) => !given.has(c.id)).sort((a, b) => a.id - b.id).map(({ v, ...c }) => ({ ...c, ...(NEVER[c.id] ? { never: NEVER[c.id] } : {}) })); const N = Math.max(1, Math.ceil(l.length / size)); let k = old.length;
for (let i = 0; i < N; i++) { const p = l.filter((_, j) => j % N === i); if (!p.length) continue; k++; fs.writeFileSync(new URL(`in/arb-${k}.json`, H), JSON.stringify(p, null, 1)); console.log(`arb-${k}`, p.length); }
