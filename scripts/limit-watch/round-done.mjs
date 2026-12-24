// limit-watch helper: did THIS window's round finish? (R158 3 · 12-24 고침)
//   node scripts/limit-watch/round-done.mjs <window> [git dir]     window = Main | Gen | Gen2 | Verify | Verify2 | Verify3
//   prints "done <tags>" when every "<TAG> 끝" named in the first line of that window's brief (ai-out/briefs/<window>.md) is committed
//   (last 5 days), else "open". No brief / no tag in it = "open" (wake it: the resume text tells it to stop if nothing is left).
//   ★ 12-24: it used to accept any "V<n> 끝" commit since the window started. Verify · Verify2 · Verify3 all use V, so Verify2's
//   "V174 끝" (10:53) made Verify's unfinished V175 look done and nobody woke it for five hours.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const [win, dir = process.cwd()] = process.argv.slice(2);
let tags = [], log = '';
try {
  const head = readFileSync(path.join(dir, 'ai-out', 'briefs', `${String(win).toLowerCase()}.md`), 'utf8').split('\n')[0];
  tags = [...new Set([...head.matchAll(/["“]([A-Z][A-Z0-9-]*) 끝["”]/g)].map((m) => m[1]))];
  log = execFileSync('git', ['-C', dir, 'log', '--since=5 days ago', '--format=%s', '-n', '5000'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 });
} catch {
  tags = [];
}
const subjects = log.split('\n');
const done = tags.length > 0 && tags.every((t) => subjects.some((s) => s.startsWith(`${t} 끝`)));
console.log(done ? `done ${tags.join(' ')}` : 'open');
