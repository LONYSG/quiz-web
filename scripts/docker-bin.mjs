#!/usr/bin/env node
// =============================================================================
// docker 를 부르는 길 하나로 (2026-12-05 · docs/28-DESKTOP-DEV.md)
//
// 왜: 찬종의 데스크탑(Windows 10 IoT Enterprise LTSC 2021)은 Docker Desktop 이 깔리지 않는다.
//     WSL 2 안에 Docker 엔진을 직접 깔아 쓰므로 Windows 쪽에는 `docker` 실행 파일이 없다.
//     → DB 도구(backup · restore · db-test-init · db:up/down)가 `wsl --exec docker …` 로도 돌게 한다.
//
// 고르는 순서
//   ① DOCKER_VIA_WSL=1            → wsl --exec docker …   (강제 · 시험용)
//   ② DOCKER_VIA_WSL=0            → docker …              (강제)
//   ③ Windows 에 docker 가 있으면  → docker …              (지금까지와 같음 — 노트북)
//   ④ 없고 wsl 안에 docker 가 있으면 → wsl --exec docker …  (데스크탑)
//   ⑤ 둘 다 없으면                 → docker …              (그대로 부르고 그쪽 오류를 보여 준다)
//
// ★ `--exec` 는 리눅스 셸을 거치지 않고 인자를 그대로 넘긴다(따옴표 · | 가 든 인자가 안전).
// ★ 셸 없이 부른다(shell: false) — 인자는 배열 그대로.
//
// 직접 실행: node scripts/docker-bin.mjs compose up -d     (package.json 의 db:up · db:down)
// =============================================================================
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

let cached = null;

function works(cmd, args) {
  try {
    const r = spawnSync(cmd, args, { stdio: 'ignore', windowsHide: true, timeout: 20_000 });
    return r.status === 0;
  } catch {
    return false;
  }
}

/** [실행 파일, 앞에 붙일 인자] — 예: ['docker', []] 또는 ['wsl', ['--exec', 'docker']] */
export function dockerBin() {
  if (cached) return cached;
  const WSL = ['wsl', ['--exec', 'docker']];
  const NATIVE = ['docker', []];
  const force = process.env.DOCKER_VIA_WSL;
  if (force === '1') cached = WSL;
  else if (force === '0' || process.platform !== 'win32') cached = NATIVE;
  else if (works('docker', ['--version'])) cached = NATIVE;
  else if (works('wsl', ['--exec', 'docker', '--version'])) cached = WSL;
  else cached = NATIVE;
  return cached;
}

/** spawn 에 넘길 [명령, 인자] — dockerArgs 는 docker 뒤에 오는 인자 배열 */
export function dockerSpawnArgs(dockerArgs) {
  const [cmd, pre] = dockerBin();
  return [cmd, [...pre, ...dockerArgs]];
}

export const dockerVia = () => (dockerBin()[0] === 'wsl' ? 'wsl' : 'native');

// 직접 실행 — 인자를 그대로 docker 에 넘긴다
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [cmd, args] = dockerSpawnArgs(process.argv.slice(2));
  const p = spawn(cmd, args, { stdio: 'inherit' });
  p.on('error', (e) => {
    console.error(`Docker 를 찾지 못했어요(${e.code ?? e.message}) — docs/28-DESKTOP-DEV.md 를 보세요.`);
    process.exit(1);
  });
  p.on('exit', (code) => process.exit(code ?? 1));
}
