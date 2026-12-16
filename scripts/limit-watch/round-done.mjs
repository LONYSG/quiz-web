// R158 3 - limit-watch helper: did this window's round finish (end commit) since the window started?
//   node scripts/limit-watch/round-done.mjs <prefix R|G|V> <since iso> [git dir]
//   prints "done <hash> <subject>" when a commit "<prefix><n> 끝" was made at/after <since>, else "open".
//   (limit-watch.ps1 is ASCII-only and PowerShell 5 garbles Korean git output - so the subject check lives here.)
import { execFileSync } from 'node:child_process';

const [prefix, since, dir = process.cwd()] = process.argv.slice(2);
if (!/^[A-Z]$/.test(prefix ?? '') || !since) {
  console.log('open');
  process.exit(0);
}
let out = '';
try {
  out = execFileSync('git', ['-C', dir, 'log', `--since=${since}`, '--format=%h %s', '-n', '200'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
} catch {
  console.log('open');
  process.exit(0);
}
const re = new RegExp(`^[0-9a-f]+ ${prefix}\\d+ 끝`);
const hit = out.split('\n').find((l) => re.test(l));
console.log(hit ? `done ${hit.slice(0, 120)}` : 'open');
