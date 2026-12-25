// merge.mjs review 를 돌리되, 이미 만든 1차 입력과 그 섞기 열쇠는 그대로 둔다(늦게 끝난 앞 번호가 뒤 번호의 섞기를 바꾸지 않게)
//   node tmp/v182/review.mjs batch-017
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const set = process.argv[2], R = 'data/pipeline/audit/recheck', d = `${R}/${set}/`;
const kf = d + 'review-key.json', oldKey = fs.existsSync(kf) ? JSON.parse(fs.readFileSync(kf, 'utf8')).key : {};
const old = new Map(fs.readdirSync(d + 'in').filter((x) => /^review-\d+-1\.json$/.test(x)).map((f) => [f, fs.readFileSync(d + 'in/' + f)]));
process.stdout.write(execFileSync('node', ['merge.mjs', '--set', set, 'review'], { cwd: R, encoding: 'utf8' }));
for (const [f, b] of old) fs.writeFileSync(d + 'in/' + f, b);
const now = JSON.parse(fs.readFileSync(kf, 'utf8'));
for (const f of old.keys()) for (const c of JSON.parse(old.get(f)).cards) now.key[c.id] = oldKey[c.id];
fs.writeFileSync(kf, JSON.stringify(now, null, 1));
