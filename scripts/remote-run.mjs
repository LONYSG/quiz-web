#!/usr/bin/env node
// =============================================================================
// ★★ R137 — ops.bat 이 ssh 로 서버 노트북의 운영 스크립트를 부르는 문(서버 노트북에서 돈다)
//
//   ssh quizdojang 'cd /srv/quizdojang/current && sudo -u quiz node --env-file=.env scripts/remote-run.mjs <base64>'
//   <base64> = JSON {"script":"stat-exclude.mjs","args":["--find","カイジ"]} 를 UTF-8 → base64 로.
//
// ★ 왜 base64: 한글 · 일본어 · 따옴표 · 띄어쓰기가 든 인자(닉네임 · 메모)가 윈도우 cmd(chcp 65001) → ssh → 원격 셸을 지나며
//   깨지거나 셸 글자로 읽히지 않게 — base64 글자(A–Z a–z 0–9 + / =)는 어느 셸에서도 그대로 간다.
// ★ 부를 수 있는 스크립트는 아래 목록뿐(운영 메뉴가 쓰는 것). 자식은 이 프로세스의 env(--env-file=.env)를 물려받는다.
// =============================================================================
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const REMOTE_SCRIPTS = new Set([
  'stat-exclude.mjs',
  'accounts-list.mjs',
  'points-grant.mjs',
  'reset-password.mjs',
  'reports-report.mjs',
  'reports-handle.mjs',
  'feedback-report.mjs',
  'feedback-adopt.mjs',
  'friend-set.mjs',
  'activity-report.mjs',
]);

/** 작업 PC 쪽(ops.mjs)이 만드는 인자 */
export function encodeRemote(script, args = []) {
  return Buffer.from(JSON.stringify({ script, args: args.map(String) }), 'utf8').toString('base64');
}

export function decodeRemote(b64) {
  const o = JSON.parse(Buffer.from(String(b64 ?? ''), 'base64').toString('utf8'));
  if (!o || typeof o.script !== 'string' || !Array.isArray(o.args) || o.args.some((a) => typeof a !== 'string')) throw new Error('모양이 틀린 인자');
  if (!REMOTE_SCRIPTS.has(o.script)) throw new Error(`부를 수 없는 스크립트: ${o.script}`);
  return o;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let job;
  try {
    job = decodeRemote(process.argv[2]);
  } catch (e) {
    console.error(`[remote] ✘ ${e.message}`);
    process.exit(64);
  }
  const r = spawnSync(process.execPath, [path.join(HERE, job.script), ...job.args], { stdio: 'inherit', env: process.env });
  process.exit(r.status ?? 1);
}
