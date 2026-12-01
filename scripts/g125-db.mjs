#!/usr/bin/env node
// G125 — 실 DB(서버 노트북 · 굴 5435)로 스크립트 돌리기: .env 의 DATABASE_URL 에서 포트(· --db 면 이름)만 바꿔 자식 프로세스에 넘긴다. 주소는 찍지 않는다.
//   사용 node scripts/g125-db.mjs <포트> <db이름> -- node scripts/xxx.mjs ...
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.loadEnvFile(path.join(ROOT, '.env'));
const [port, db, sep, cmd, ...rest] = process.argv.slice(2);
if (sep !== '--' || !cmd) { console.error('사용: g125-db.mjs <포트> <db> -- <명령> ...'); process.exit(2); }
const u = new URL(process.env.DATABASE_URL);
u.port = port; u.pathname = '/' + db;
const r = spawnSync(cmd, rest, { stdio: 'inherit', cwd: ROOT, env: { ...process.env, DATABASE_URL: u.toString() } });
process.exit(r.status ?? 1);
