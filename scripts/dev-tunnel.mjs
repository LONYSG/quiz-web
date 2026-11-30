#!/usr/bin/env node
// =============================================================================
// 개발용 터널 실행기
//
// 게임 서버를 외부에 공개한다.
//   ★ R107 (D-364) — .env 에 TUNNEL_NAME · PUBLIC_HOSTNAME 이 둘 다 있으면 Cloudflare 이름 붙인 터널(고정 주소 https://<PUBLIC_HOSTNAME>).
//     설정 파일은 저장소 밖(%USERPROFILE%\.cloudflared\config.yml · 본보기 ops/cloudflared.example.yml) · 순서 docs/11 "도메인 연결 — 한 번만".
//   없으면 Cloudflare quick tunnel(TryCloudflare) — 계정도 도메인도 필요 없고 무료다. 대신 URL이 실행할 때마다 바뀐다.
//
// ★ URL이 바뀌는 것이 이 프로젝트에서는 문제가 되지 않는다.
//   초대 링크는 서버 환경 변수가 아니라 방장 브라우저의 window.location.origin 으로
//   만들기 때문이다. 방장은 이미 새 URL에 접속해 있으므로 항상 올바른 링크를 얻는다.
//   (R004 0장)
//
// 사용법
//   1) 터미널 A:  npm run dev        (서버)
//   2) 터미널 B:  npm run dev:tunnel (터널)
//   3) 출력된 https://... 주소를 친구들에게 공유
//
// 자세한 절차와 네트워크 단절 시 복구 방법은 docs/11-DEPLOY.md 를 본다.
// =============================================================================

import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { liveStartRefusal, refusalText } from './live-guard.mjs';
import { REGISTER_WAIT_MS, PROBE_MS, checkFriendHost, checkTunnelConfig, cloudflareResolve4, probeOnce, shouldOpen, tunnelPlan, waitOpen } from './tunnel-probe.mjs';

// ★ R107 — .env 의 TUNNEL_NAME · PUBLIC_HOSTNAME 을 읽는다(이미 환경에 있으면 그 값이 먼저)
try {
  process.loadEnvFile?.(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '.env'));
} catch { /* .env 없음 — 임시 주소 */ }

const PORT = process.env.PORT ?? '3000';
const TARGET = `http://localhost:${PORT}`;

// ★★ R107 (D-364) — 고정 주소(이름 붙인 터널) / 임시 주소 갈래 — 순수 로직은 tunnel-probe.mjs(tunnelPlan · checkTunnelConfig)
let plan = tunnelPlan(process.env, PORT);
if (plan.mode === 'named') {
  const text = existsSync(plan.config) ? readFileSync(plan.config, 'utf8') : null;
  const problems = checkTunnelConfig(text, { hostname: plan.hostname, port: PORT });
  if (problems.length) {
    console.log(`[tunnel] ★ 고정 주소 설정 파일(${plan.config})을 고쳐야 합니다 — 이번에는 임시 주소로 엽니다:`);
    for (const p of problems) console.log(`[tunnel]   · ${p}`);
    plan = tunnelPlan({}, PORT);
  } else {
    // ★ R109 — 베타 주소 줄(막지 않는다 · 경고만)
    for (const w of checkFriendHost(text, process.env.FRIEND_HOSTNAME)) console.log(`[tunnel] ★ ${w}`);
  }
} else if (plan.why) console.log(`[tunnel] ★ ${plan.why}`);
const NAMED = plan.mode === 'named';
console.log(NAMED ? `[tunnel] 고정 주소: ${plan.url} (터널 이름 ${plan.name})` : '[tunnel] 임시 주소(trycloudflare — 켤 때마다 바뀝니다)');

// ★★ R131 D-2 — 실 서버(3000 · 고정 주소)의 터널은 서버 노트북이 연다 → 작업 PC 에서는 켜지 않는다(되돌릴 때만 QUIZ_FALLBACK=1)
{
  const refusal = liveStartRefusal({ port: PORT, named: NAMED });
  if (refusal) {
    console.log(refusalText(refusal));
    process.exit(0);
  }
}

// cloudflared 는 진행 로그를 stderr로 낸다.
const child = spawn('cloudflared', plan.args, {
  stdio: ['ignore', 'pipe', 'pipe'],
  shell: process.platform === 'win32',
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const p2 = (n) => String(n).padStart(2, '0');
const hms = (d = new Date()) => `${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
const say = (m) => console.log(`[tunnel ${hms()}] ${m}`);

// ★ R070 (D-312) — 주소가 찍히자마자 브라우저를 열면 연결 등록 전이라 Cloudflare 오류 페이지가 떴다.
//   ① 'Registered tunnel connection' 줄을 기다리고(최대 30초) ② 밖에서 <주소>/healthz 를 2초 간격으로 쳐서
//   ③ 200 이 오면 그때 크게 · 클립보드 · 브라우저 ④ 안 되면 주소는 찍되 마지막 응답과 로컬 /healthz 를 같이 찍는다(터널 탓인지 서버 탓인지).
// ★ R072 (D-316) — 2026-11-05 등록 5초 뒤에도 45초 내내 ENOTFOUND(Windows DNS 음수 캐시) → 브라우저 안 열림.
//   ① 주소를 받으면 바로 크게 한 번 + 클립보드 ② 확인은 최대 5분 · "등록 대기" 줄은 10초마다(응답 종류가 바뀌면 바로)
//   ③ DNS 는 1.1.1.1 에 직접 · OS 만 못 풀면 ipconfig /flushdns 한 번 ④ 200 이 오는 순간 브라우저 · 5분 넘으면 열지 않고 안내

const t0 = Date.now();
let url = null;
let registered = false;
const recent = []; // 마지막 stderr 20줄 — cloudflared 가 죽으면 보여 준다
const secs = (ms) => `${(ms / 1000).toFixed(1)}초`;

function scan(chunk) {
  const text = chunk.toString();
  process.stderr.write(text);
  for (const l of text.split(/\r?\n/)) if (l.trim()) { recent.push(l); if (recent.length > 20) recent.shift(); }
  if (/Registered tunnel connection/i.test(text)) registered = true;
  if (url) return;
  if (NAMED) {
    // ★ 고정 주소는 처음부터 안다 — 첫 출력에서 확인을 시작한다(등록 줄은 confirm 이 기다린다)
    url = plan.url;
    banner(['고정 주소 — 밖에서 열리는지 확인합니다 (주소는 바뀌지 않습니다)'], false);
    confirm().catch((e) => say(`확인 중 오류: ${e.message}`));
    return;
  }
  const match = text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i);
  if (!match) return;
  url = match[0];
  say(`주소 받음 (${secs(Date.now() - t0)})`);
  banner(['주소 받음 — DNS 가 퍼지면 자동으로 엽니다 (보통 10초~3분 · 최대 5분 뒤에서 확인)'], false);
  confirm().catch((e) => say(`확인 중 오류: ${e.message}`));
}

async function probeLocal() {
  return probeOnce(`${TARGET}/healthz`, { log: say }, 2000);
}

async function confirm() {
  const r0 = Date.now();
  while (!registered && Date.now() - r0 < REGISTER_WAIT_MS) await sleep(250);
  say(registered ? `연결 등록됨 (${secs(Date.now() - t0)})` : '30초 안에 연결 등록 줄이 안 보임 — 그래도 밖에서 쳐 봅니다');
  const state = { flushed: false };
  const resolve4 = cloudflareResolve4();
  const res = await waitOpen(`${url}/healthz`, {
    probe: (target) => probeOnce(target, { resolve4, state, log: say }),
    onReport: (el, r) => say(`등록 대기 ${Math.round(el / 1000)}초 · 밖에서 /healthz → ${r.what}`),
  });
  if (res.ok) return announce(true);
  const local = await probeLocal();
  announce(false, [
    `★ 주소는 맞습니다(터널 ${registered ? '등록됨' : '등록 줄 못 봄'}) — ${Math.round(PROBE_MS / 60000)}분 동안 밖에서 안 열림 · 마지막 응답 ${res.last.what}`,
    `  DNS 가 늦게 퍼지는 중일 수 있으니 잠시 뒤 아래 주소를 직접 열어 보세요 · 서버 로컬 /healthz ${local.ok ? 'ok' : `실패(${local.what})`}`,
  ]);
}

function copyToClipboard() {
  if (process.platform !== 'win32') return false;
  // ★ 2026-10-24 — 주소를 클립보드에도 넣는다(play.bat 원터치 · 그대로 붙여넣기)
  try {
    const clip = spawn('clip', { stdio: ['pipe', 'ignore', 'ignore'], shell: true });
    clip.stdin.end(url);
    return true;
  } catch { return false; } // 복사 실패는 무시 — 주소는 위에 있다
}

/** 주소를 크게 찍는다. final=false 는 주소 받은 직후 한 번(클립보드만) */
function banner(heads, final) {
  const line = '='.repeat(Math.max(46, url.length + 10));
  // ★ 건우가 복사하기 쉽도록 크게, 그리고 단독 줄로 출력한다.
  console.log('');
  console.log(line);
  for (const h of heads) console.log(`  ${h}`);
  console.log('');
  console.log(`      ${url}`);
  console.log('');
  if (final) {
    console.log(`  로컬:   ${TARGET}`);
    console.log('  종료:   Ctrl+C  (터널만 닫힙니다. 서버와 게임은 그대로 살아 있습니다)');
  }
  if (copyToClipboard()) console.log('  복사:   주소를 클립보드에 넣었습니다 — 그대로 붙여넣기(Ctrl+V)');
  if (!final) { console.log(line); console.log(''); }
  return line;
}

function announce(open, warn = null) {
  const line = banner(open ? [`외부 접속 주소${NAMED ? '(고정 — 늘 같은 주소)' : ''} (친구들에게 이 주소를 공유하세요) — 밖에서 열림 확인 ${secs(Date.now() - t0)}`] : warn, true);
  if (!open) console.log('  다음:   서버 로컬이 실패면 서버 창 · tmp/ops/server.log 마지막 줄 / ok 면 잠시 뒤 주소를 직접 열어 보고, 안 되면 메뉴 3 → 1');
  // ★ 기본 브라우저로 바로 연다(찬종 2026-10-24) — NO_OPEN=1 이면 안 연다(검사 · 봇) · R070: 밖에서 열림을 확인한 때만
  if (process.platform === 'win32' && shouldOpen(open)) {
    try {
      spawn(`start "" "${url}"`, { shell: true, detached: true, stdio: 'ignore' }).unref();
      console.log('  열기:   기본 브라우저로 열었습니다');
    } catch { /* 못 열어도 주소는 위에 있다 */ }
  } else if (open && process.env.NO_OPEN) console.log('  열기:   NO_OPEN=1 — 브라우저는 열지 않았습니다');
  console.log(line);
  console.log('');
}

child.stdout.on('data', scan);
child.stderr.on('data', scan);

child.on('error', (err) => {
  if (err.code === 'ENOENT') {
    console.error('');
    console.error('cloudflared 를 찾을 수 없습니다.');
    console.error('설치:  winget install --id Cloudflare.cloudflared');
    console.error('');
  } else {
    console.error('[tunnel] 오류:', err.message);
  }
  process.exit(1);
});

child.on('exit', (code) => {
  console.log(`\n[tunnel ${hms()}] cloudflared 종료 (code=${code}). 서버 프로세스는 영향을 받지 않습니다.`);
  if (code) {
    console.log(`[tunnel] 마지막 출력 ${recent.length}줄:`);
    for (const l of recent) console.log(`  ${l}`);
  }
  process.exit(code ?? 0);
});

const stop = () => child.kill();
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
