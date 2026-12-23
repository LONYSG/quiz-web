// ★ R175 — 봇 묶음 하나를 자기 포트 · 자기 검사 DB 사본으로(ui-check --parallel 과 같은 길) — 여러 개를 나란히 돌려도 서로의 방을 닫지 않는다
//   node scripts/bot-parallel.mjs <봇 이름> [봇 인자 …]
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TEST_DATABASE_URL } from './test-db.mjs';
import { claimParallel } from './ui-check-parallel.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const slot = await claimParallel({ ROOT, candidates: [3101, 3301, 4101, 5101, 6101], templateUrl: TEST_DATABASE_URL, tag: 'bot' });
const code = await new Promise((r) =>
  spawn(process.execPath, [path.join(ROOT, 'scripts', 'bot.mjs'), ...process.argv.slice(2), '--url', `http://localhost:${slot.port}`], { cwd: ROOT, stdio: 'inherit', env: { ...process.env, DATABASE_URL: slot.dbUrl } }).once('exit', (c) => r(c ?? 1)),
);
await slot.release();
process.exit(code);
