#!/usr/bin/env node
// =============================================================================
// ★★ R131 D-1 — 씨앗 싣기(실 서버 노트북 · 리눅스에서 DATABASE_URL 만으로 · 여러 번 돌려도 같은 결과)
//
//   옛 실 서버(작업 PC · scripts/play.mjs 메뉴 1)가 켤 때마다 하던 데이터 싣기를 한 곳으로 뗐다.
//   서버 노트북의 `quizdojang-deploy` 가 마이그레이션 뒤에 이것을 부른다(ops/server/07-deploy-install.sh).
//
//   싣는 것(셋 다 파일의 verified 만 · 멱등 · 파일은 쓰지 않는다):
//     1. 주제 세트       node scripts/topics-load.mjs --apply             (R080 · docs/18 §9  — 미니게임 '많이 말하기 · 겹치면 무효')
//     2. 노래 · OX       node scripts/minigame-load.mjs --game song,ox --apply (R084 · R085 · docs/18 §10~11 — exit 2 = 안전장치: 넣을 것 0 · DB 그대로)
//     3. 객관식 보기     node scripts/choice-load.mjs --apply             (R090 · 0035 — 객관식 5연속)
//   ★ 실패해도 서버는 뜬다(play.mjs 와 같은 원칙 — 그 미니게임만 빠진다). 이 명령은 하나라도 실패하면 exit 1(deploy 가 경고만 찍는다).
//
//   쓰는 법:  node scripts/live-seed.mjs            (.env 의 DATABASE_URL · 셸에 있으면 그것이 이긴다)
//            node scripts/live-seed.mjs --dry      (무엇을 부를지 목록만)
//   ★ shared/dist 가 있어야 한다(정규화) — 빌드 뒤에 부른다(deploy 는 release 가 빌드한 폴더에서 부른다).
// =============================================================================

import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
try {
  process.loadEnvFile?.(path.join(ROOT, '.env'));
} catch {
  /* .env 없음 — 셸의 DATABASE_URL */
}
if (!process.env.DATABASE_URL) {
  console.error('[seed] DATABASE_URL 이 없습니다(.env 또는 셸) — 멈춤');
  process.exit(1);
}
const dbWhere = (() => {
  try {
    const u = new URL(process.env.DATABASE_URL);
    return `${u.hostname}:${u.port || '5432'}${u.pathname}`;
  } catch {
    return '?';
  }
})();

export const SEEDS = [
  { name: '주제 세트', args: ['scripts/topics-load.mjs', '--apply'], line: (out) => out.find((l) => l.startsWith('주제 세트')) },
  {
    name: '노래 · OX',
    args: ['scripts/minigame-load.mjs', '--game', 'song,ox', '--apply'],
    line: (out) => [out.find((l) => l.startsWith('[active] song ')), out.find((l) => l.startsWith('[active] ox ')), out.find((l) => l.startsWith('[apply]'))].filter(Boolean).join(' · '),
    okCodes: [0, 2],
  },
  { name: '객관식 보기', args: ['scripts/choice-load.mjs', '--apply'], line: (out) => out.find((l) => l.startsWith('객관식 보기')) },
];

const DRY = process.argv.includes('--dry');
console.log(`[seed] 씨앗 싣기 · DB ${dbWhere}${DRY ? ' · --dry(부르지 않는다)' : ''}`);
let failed = 0;
for (const s of SEEDS) {
  if (DRY) {
    console.log(`[seed] ${s.name}: node ${s.args.join(' ')}`);
    continue;
  }
  const t0 = Date.now();
  const r = spawnSync(process.execPath, s.args, { cwd: ROOT, env: process.env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const out = `${r.stdout ?? ''}`.split('\n').map((l) => l.trim());
  const ok = (s.okCodes ?? [0]).includes(r.status ?? -1);
  const sec = ((Date.now() - t0) / 1000).toFixed(1);
  if (ok) {
    const note = r.status === 2 ? ' ★ 안전장치(넣을 것 0 인 게임 — DB 는 지난 적재 그대로)' : '';
    console.log(`[seed] ${s.name} OK ${sec}초 — ${s.line(out) || '(요약 줄 없음)'}${note}`);
  } else {
    failed += 1;
    const tail = `${r.stderr ?? ''}${r.stdout ?? ''}`.trim().split('\n').slice(-3).join(' / ');
    console.log(`[seed] ★ ${s.name} 실패(exit ${r.status}) ${sec}초 — ${tail.slice(0, 300)}`);
  }
}
if (!DRY) console.log(failed ? `[seed] ★ ${failed}개 실패 — 서버는 그대로 뜬다(그 미니게임만 빠진다)` : '[seed] 끝 — 셋 다 OK');
process.exit(failed ? 1 : 0);
