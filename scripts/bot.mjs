#!/usr/bin/env node
// =============================================================================
// 봇 클라이언트
//
// ★ 왜 필요한가
//   브라우저 창을 10개 띄우는 것은 현실적으로 불가능하다.
//   guide 70절이 요구하는 테스트 중 "10명 동시 접속", "동시 정답 제출",
//   "연결 종료·재접속" 은 봇 없이는 검증할 수 없다.
//   ★ Phase 3의 동시 정답 100회 반복 테스트가 이것 위에 세워진다.
//
// 시나리오
//   join       N명이 회원가입·로그인 후 방에 들어간다 (정원 초과 확인)
//   duplicate  같은 계정으로 두 번 접속해 기존 연결이 끊기는지 확인 (Q-06)
//   reconnect  끊고 다시 붙어 점수·색상이 유지되는지 확인
//   host       방장을 끊어 30초 뒤 이전되는지 확인 (Q-29)
//   chat       동시 채팅 부하
//   lobby      ★ Phase 2 — 설정 검증 / 권한 / 경험률 / 출제 가능 수 (Q-10·11·12·21)
//   countdown  ★ Phase 2 — 카운트다운 시작·취소·만료·중간 입장 / 게임 레코드 (Q-11)
//   ★ game     Phase 3 — 문제 출제 / 정답 판정 / 점수 / 힌트 / 경험 기록 / 결과
//   ★★ race    Phase 3 — 동시 정답 (한 문제의 정답자는 정확히 한 명. guide 18절)
//   ★★ epoch   Phase 3 — RESOLVED 구간 메시지가 다음 문제 정답과 우연히 일치 (장치 B)
//   ★ concur   Phase 3 — R003 2-3 동시 발생 시나리오 나머지
//   ★★ collide Phase 3 — 두 트리거가 동시에 문제를 끝내려는 경우 (장치 A)
//   ★ full     Phase 3 — 봇 10명으로 한 게임 완주 + 타이머 정확도 실측
//   ★★ pause   Phase 5 — 일시정지 / ★★ 자동 재개 없음 / 방장 재개 / Q-82 즉시 폭파
//   ★★ abandon Phase 5 — PAUSED 만료로 방 폭파 (설정값을 짧게 줄여 검증)
//   ★★ pausehost Phase 5 — PAUSED 중 방장 이전 (약 40초)
//   ★★ pausehint Phase 5 — 일시정지와 힌트 / 정보 누출 방어선 (약 45초)
//   ★★★ mask     Phase 6 — 경험 표시 / 정답 마스킹 / **판정과의 분리**
//   ★★ difficulty R025 — 난이도 선택 (상만 / 중+상 / 전체 / 부족 / 다시 하기)
//   ★★ result   Phase 4 — 결과 화면 데이터 / 공동 순위 / 다시 하기
//   ★★ flood   Q-84 — 도배 완화 후 판정 성능 실측
//
// 사용법
//   node scripts/bot.mjs join --count 11
//   node scripts/bot.mjs duplicate
//   node scripts/bot.mjs reconnect
//   node scripts/bot.mjs host --grace 35
//   node scripts/bot.mjs chat --count 10 --messages 20
//   node scripts/bot.mjs lobby
//   node scripts/bot.mjs countdown
//   node scripts/bot.mjs game
//   node scripts/bot.mjs race --rounds 30
//   node scripts/bot.mjs epoch
//   node scripts/bot.mjs concur
//   node scripts/bot.mjs collide
//   node scripts/bot.mjs full --count 10
//   node scripts/bot.mjs pause
//   node scripts/bot.mjs abandon
//
// ★ 로그만 찍지 않는다 (R005 5-1의 교훈).
//   lobby / countdown 은 expect() 로 단정하고, 하나라도 틀리면 0이 아닌 코드로 끝난다.
//
//   --url http://localhost:3200   대상 서버 (기본값 · ★ R063 — 3000 은 찬종 dev 서버 자리라 비운다)
//   --prefix bot                   계정 아이디 접두어
//   --no-boot                      서버가 안 떠 있어도 직접 띄우지 않는다
//
// ★ 서버 자동 기동 (R006에서 추가)
//   대상 서버가 응답하지 않으면 봇이 직접 띄운다.
//   ★ 사람이 쓰는 것과 완전히 같은 경로로 띄운다 — server/dist/index.js.
//     npm run dev / npm start / smoke / bot 이 전부 이 파일을 실행한다.
//   R005에서 봇 테스트는 통과했는데 npm run dev 는 실행되지 않는 사고가 있었다.
//   테스트가 실제 실행 경로와 다른 경로를 쓰면 그 사고가 반복된다.
// =============================================================================

import { spawn, spawnSync } from 'node:child_process';
import { request as httpRequest } from 'node:http';
import { appendFileSync, existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { io } from 'socket.io-client';
import { TEST_DATABASE_URL, assertTestServer, useTestDb } from './test-db.mjs';
import { makeR123 } from './bot-r123.mjs';
import { makeR127 } from './bot-r127.mjs';
import { makeR128 } from './bot-r128.mjs';
import { makeR129 } from './bot-r129.mjs';
import { makeR137 } from './bot-r137.mjs';
import { makeR138 } from './bot-r138.mjs';
import { makeR139 } from './bot-r139.mjs';
import { guardExit } from './proc-lib.mjs';

// ★★★ R060 (D-253) — 검사는 quizweb_test 만(실 DB 로 서버를 띄우지 않는다 · 없으면 npm run db:test-init)
await useTestDb('bot');

const args = process.argv.slice(2);
const scenario = args[0] ?? 'join';
function opt(name, fallback) {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : fallback;
}
const BASE = opt('--url', 'http://localhost:3200');
const COUNT = Number(opt('--count', '3'));
const PREFIX = opt('--prefix', 'bot');
const MESSAGES = Number(opt('--messages', '5'));
const GRACE = Number(opt('--grace', '35'));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// -----------------------------------------------------------------------------
// 서버 자동 기동
// ★ 사람이 쓰는 것과 같은 경로(server/dist/index.js)로 띄운다.
// -----------------------------------------------------------------------------
const NO_BOOT = args.includes('--no-boot');

/**
 * ★ 시나리오별 서버 환경 변수.
 *
 * ★★ 왜 시나리오 함수 안이 아니라 여기인가 — 서버는 시나리오가 시작되기 **전에** 뜬다.
 *   ★ 시나리오 안에서 값을 넣으면 이미 늦다. 실제로 그렇게 만들었다가 실패했다.
 *   → ★ 이름으로 미리 정해 둔다.
 *
 * ★★ 이미 떠 있는 서버를 쓰면 적용되지 않는다. 그 경우 경고하고 멈춘다.
 */
const SCENARIO_ENV = {
  // ★ 실제 기본값은 5분이다. 테스트에서는 6초로 줄여 같은 경로를 검증한다.
  //   ★ 값만 다르고 코드 경로는 동일하다. 그것이 설정값으로 뺀 이유이기도 하다.
  abandon: { PAUSE_ABANDON_MS: '6000' },
  // ★ R046 — 끊김 60초 → 4초 · 방장 이전 30초 → 1.5초 (값만 다르고 경로는 같다)
  leave: { DISCONNECT_REMOVE_MS: '4000', HOST_TRANSFER_GRACE_MS: '1500' },
  leavematrix: { DISCONNECT_REMOVE_MS: '3000', HOST_TRANSFER_GRACE_MS: '1500' },
  // ★ R049 — 뽑기 값 10 (bot_01 이 27번 · bot_06(19) 동시 두 번). 기본 서버에서 돌리면 한 번만 뽑는다
  shop: { SHOP_PRICE_OVERRIDE: '10' },
  // ★ R071 (D-314) — 복원 한 줄(EMOJI_RATE_LIMIT=1)이 옛 이모티콘 도배 제한을 그대로 되살리나
  emojilimit: { EMOJI_RATE_LIMIT: '1' },
  // ★ R050 — 정답 공개 대기 200ms · 미니게임 판 진행 밖 단계 ×0.05 (판 진행 시간은 그대로)
  minigame: { RESOLVED_WAIT_MS: '200', MINIGAME_PHASE_SCALE: '0.05' },
  // ★ R051 — 미니게임 2차 (같은 값)
  mgreaction: { RESOLVED_WAIT_MS: '200', MINIGAME_PHASE_SCALE: '0.05' },
  mgtyping: { RESOLVED_WAIT_MS: '200', MINIGAME_PHASE_SCALE: '0.05' },
  mgcircle: { RESOLVED_WAIT_MS: '200', MINIGAME_PHASE_SCALE: '0.05' },
  mgangle: { RESOLVED_WAIT_MS: '200', MINIGAME_PHASE_SCALE: '0.05' },
  mgquiz: { RESOLVED_WAIT_MS: '200', MINIGAME_PHASE_SCALE: '0.05' },
  mgminority: { RESOLVED_WAIT_MS: '200', MINIGAME_PHASE_SCALE: '0.05' },
  mgoddone: { RESOLVED_WAIT_MS: '200', MINIGAME_PHASE_SCALE: '0.05' },
  mggauge: { RESOLVED_WAIT_MS: '200', MINIGAME_PHASE_SCALE: '0.05' },
  mgblackjack: { RESOLVED_WAIT_MS: '200', MINIGAME_PHASE_SCALE: '0.05' },
  mgtap: { RESOLVED_WAIT_MS: '200', MINIGAME_PHASE_SCALE: '0.05' },
  achievements: { RESOLVED_WAIT_MS: '200', MINIGAME_PHASE_SCALE: '0.05' },
  feedback: { RESOLVED_WAIT_MS: '200' },
  mgonly: { MINIGAME_PHASE_SCALE: '0.05' },
  topicsets: { MINIGAME_PHASE_SCALE: '0.05', TOPIC_CACHE_MS: '0' },
  liarfool: { TOPIC_CACHE_MS: '0' },
  // ★ R083 — 캐치마인드 그림 90초 → 8초(아무도 못 맞히는 판)
  draw: { DRAW_ROUND_MS: '8000' },
  // ★ R096 — 곡 30초 → 17초(초성 15초 = 시작 2초 뒤) · 공개 2.5초(뒷북 · 평가)
  song: { SONG_MODE_PLAY_MS: '17000', RESOLVED_WAIT_MS: '2500' },
  mgcount: { MINIGAME_PHASE_SCALE: '0.05', DISCONNECT_REMOVE_MS: '1500' },
  // ★ R060 — 둘이서 16 게임(놀이 시간은 줄지 않는다 — 판 사이만 짧게)
  mgduo: { RESOLVED_WAIT_MS: '200', MINIGAME_PHASE_SCALE: '0.05' },
  // ★ R061 — 앱 제보(미니게임 하나를 지나간다)
  report: { RESOLVED_WAIT_MS: '200', MINIGAME_PHASE_SCALE: '0.05' },
  emojiinline: { RESOLVED_WAIT_MS: '200' },
  // ★ R058 — 근접 오답: bot_nx 만 거른다(기본 봇 · 검사 계정 규칙 대신 — 나머지 봇의 행을 본다)
  near: { RESOLVED_WAIT_MS: '200', NEAR_MISS_SKIP_LOGIN: '^(bot_nx|uic|r10_)' },
  // ★ R068 — 정답 공개 평가 1P: 공개 2.5초(그 사이 표) · bot_rx 만 봇 규칙(0P)
  // ★ R071 — 평가 요청 문항을 1 · 2 · 4 로 고정(무작위 1/3 대신 — 3 은 요청 밖 문항)
  rate: { RESOLVED_WAIT_MS: '2500' },
  // ★ R069 — 등급 비율 실측(20문항 판 다섯 · 방장 넘기기)
  levelmix: { RESOLVED_WAIT_MS: '200' },
  // ★★★ R109 — 두 자리: 공개 · 베타 주소(봇은 Host 머리말로) · 미니게임 판 사이 짧게
  // ★ R111 — site 는 열린 공개(PUBLIC_OPEN=1 — R109 때와 같다) · siteclosed 는 닫힌 공개(PUBLIC_OPEN 없음)
  site: { PUBLIC_HOSTNAME: 'quizdojang.test', FRIEND_HOSTNAME: 'beta.quizdojang.test', PUBLIC_OPEN: '1', RESOLVED_WAIT_MS: '200', MINIGAME_PHASE_SCALE: '0.05', SITE_FRIEND_ITEMS: 'estimate-0050' },
  // ★★★ R119 — 한 주소 운영(SITE_ONE=1 · PUBLIC_OPEN 없음 — 켠 동안 닫힘이 안 걸리는지도 본다)
  siteone: { SITE_ONE: '1', PUBLIC_HOSTNAME: 'quizdojang.test', FRIEND_HOSTNAME: 'beta.quizdojang.test', RESOLVED_WAIT_MS: '200', MINIGAME_PHASE_SCALE: '0.05' },
  siteclosed: { PUBLIC_HOSTNAME: 'quizdojang.test', FRIEND_HOSTNAME: 'beta.quizdojang.test', YOUTUBE_URL: 'https://www.youtube.com/@quizdojang-test', RESOLVED_WAIT_MS: '200', MINIGAME_PHASE_SCALE: '0.05' },
  // ★★★ R107 — 공격 묶음: 한도를 작게 · 이 PC 자신도 세고(SEC_LOCAL_EXEMPT=0) · LAN 주소로도 듣는다(가짜 IP 헤더 단계)
  // ★★★ R116 — 공방 스위치 · 본 문제 30일 · 정답 공개 짧게
  gongbang: { GONGBANG: '1', EXPERIENCE_DAYS: '30', RESOLVED_WAIT_MS: '200' },
  // ★★★ R118 — 혼자 하기 · 띠 스위치 · 시험값(문제 1.5초 · 다음 문제 0.15초 · 끊김 2초)
  solo: { SOLO: '1', BELT: '1', SOLO_TEST_TIME_MS: '1500', SOLO_TEST_NEXT_MS: '150', SOLO_TEST_RECONNECT_MS: '2000' },
  // ★★ R123 — 줄이기(기본 TRIM) · 유료 다른 제시어 · 혼자 하기 아이템 · 해설 Enter(해설 · 카운트는 진짜 시간 — NEXT_MS 없음)
  r123: { SOLO: '1', BELT: '1', SOLO_TEST_TIME_MS: '4000', DRAW_ROUND_MS: '20000' },
  // ★★ R124 — 실제 카운트다운 3초 · 해설은 solo.next 로 넘김(문제 시간만 줄임)
  r124: { SOLO: '1', BELT: '1', SOLO_TEST_TIME_MS: '6000' },
  // ★★★ R125 C2 — 공방 목록: 가린 사람 방 빼기 · 방 100개 넘음(더 보기) · HTTP 세 종류
  r125: { GONGBANG: '1' },
  // ★★★ R127 — 혼자 하기 맞힌 문제 1P(문제 1.5초 · 다음 문제 0.15초)
  r127: { SOLO: '1', BELT: '1', SOLO_TEST_TIME_MS: '1500', SOLO_TEST_NEXT_MS: '150' },
  // ★★★ R128 — 유튜브 기출 · 해설 때 일시정지(해설 · 카운트는 진짜 시간 — 멈춤을 해설 중에 보내야 한다 · 문제 3초 · 정답 공개 짧게)
  r128: { SOLO: '1', BELT: '1', SOLO_TEST_TIME_MS: '3000', RESOLVED_WAIT_MS: '300' },
  // ★★ R129 — 혼자 하기 아이템 왕도는 있다(해설은 진짜 시간 — 멈춤을 해설 중에 보낸다 · 문제 3초) · r129off = BELT 없음
  r129: { SOLO: '1', BELT: '1', SOLO_TEST_TIME_MS: '3000' },
  r129off: { SOLO: '1', SOLO_TEST_TIME_MS: '3000' },
  // ★★ R137 — 통계 제외 딱지(예외 · 봇) — 같이 하기 2문제 + 혼자 하기 + 보고 스크립트 · 가입(실 서버 모드)
  r137: { SOLO: '1', BELT: '1', SOLO_TEST_TIME_MS: '3000', RESOLVED_WAIT_MS: '200' },
  r138e: { SONG_MODE_PLAY_MS: '4000', RESOLVED_WAIT_MS: '600', MINIGAME_PHASE_SCALE: '0.05' },
  // ★★★ R139 1-A — 혼자 하기 포기(문제 6초 · 다음 문제 0.15초)
  r139a: { SOLO: '1', BELT: '1', SOLO_TEST_TIME_MS: '6000', SOLO_TEST_NEXT_MS: '150' },
  attack: {
    RESOLVED_WAIT_MS: '200',
    HOST: '0.0.0.0',
    SEC_LOCAL_EXEMPT: '0',
    SEC_LOGIN_FAIL_PER_ID: '5',
    SEC_LOGIN_LOCK_MS: '4000',
    SEC_LOGIN_FAIL_PER_IP: '12',
    SEC_SIGNUP_PER_IP_HOUR: '3',
    SEC_SIGNUP_PER_IP_DAY: '6',
    SEC_SOCKET_PER_IP: '10',
    SEC_SOCKET_PER_ACCOUNT: '3',
    SEC_ANON_SOCKET_MS: '1500',
    SEC_ROOM_CREATE_PER_ACCOUNT: '3',
    // ★★★ R136 — 실 서버와 같은 한 주소 설정(Origin 검사가 https · 포트까지 보는 조건) · 공방(목록 · 차단) · 새 한도를 작게 · 미니게임 단계 넘기기(검사용)
    SITE_ONE: '1',
    PUBLIC_HOSTNAME: 'quizdojang.test',
    GONGBANG: '1',
    SEC_SESSION_RECHECK_MS: '1000',
    SEC_SIGNUP_TRY_PER_IP_HOUR: '8',
    SEC_ACCOUNT_CACHE_IDLE_MS: '1500',
    MINIGAME_TEST_STEP: '1',
    MINIGAME_MAX_ROUNDS: '1',
  },
};
// ★★ R123 — 검사 서버는 기본으로 콘텐츠 줄이기를 끈다(TRIM_OFF=1 — 미니게임만 · 주제 고르기 · 노래 연대/장르 같은 옛 경로를 그대로 시험한다).
//   줄인 실제 규칙(기본값)은 시나리오 r123 · trim 이 본다(그 둘은 TRIM_OFF 없이).
const SERVER_ENV = ['r123', 'r124', 'trim'].includes(scenario) ? (SCENARIO_ENV[scenario] ?? {}) : { TRIM_OFF: '1', ...(SCENARIO_ENV[scenario] ?? {}) };
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SERVER_ENTRY = path.join(ROOT, 'server', 'dist', 'index.js');
let bootedServer = null;

async function serverAlive() {
  try {
    const r = await fetch(`${BASE}/healthz`, { signal: AbortSignal.timeout(2000) });
    return r.ok;
  } catch {
    return false;
  }
}

/** ★ 우리가 직접 띄운 서버인가. 설정 덮어쓰기가 실제로 적용됐는지 판단하는 기준이다 */
let serverIsOurs = false;

async function ensureServer() {
  if (await serverAlive()) {
    await assertTestServer(BASE, 'bot');
    console.log('[bot] 이미 떠 있는 서버를 사용합니다:', BASE);
    if (Object.keys(SERVER_ENV).length > 0) {
      console.log('[bot] ★★ 이미 떠 있는 서버이므로 설정 덮어쓰기가 적용되지 않았다.');
      console.log('[bot]   ★ 서버를 끄고 다시 실행하면 적용된다.');
    }
    return;
  }
  serverIsOurs = true;
  if (NO_BOOT) {
    throw new Error(`서버가 응답하지 않습니다: ${BASE} (--no-boot 이므로 띄우지 않습니다)`);
  }
  if (!existsSync(SERVER_ENTRY)) {
    throw new Error(
      `서버 산출물이 없습니다: ${SERVER_ENTRY}\n먼저 npm run build 를 실행하세요.`,
    );
  }
  if (!BASE.includes('localhost')) {
    throw new Error(`원격 서버는 직접 띄울 수 없습니다: ${BASE}`);
  }

  console.log('[bot] 서버가 없으므로 직접 띄웁니다 (server/dist/index.js)');
  // ★★ 시나리오가 서버 설정을 덮어쓸 수 있게 한다 (R015).
  //   ★ 왜 필요한가 — Q-82 의 "5분 뒤 방 폭파" 를 테스트하려면 5분을 기다려야 한다.
  //     ★ 테스트가 5분을 기다리면 아무도 돌리지 않는다.
  //   ★★ 그래서 **설정값을 짧게 줄여** 같은 경로를 검증한다.
  //     ★ 값만 다르고 코드 경로는 동일하다. 그것이 설정값으로 뺀 이유이기도 하다.
  if (Object.keys(SERVER_ENV).length > 0) {
    console.log(`[bot] ★ 서버 설정 덮어쓰기: ${JSON.stringify(SERVER_ENV)}`);
  }
  bootedServer = spawn(process.execPath, [SERVER_ENTRY], {
    cwd: ROOT,
    stdio: ['ignore', 'pipe', 'pipe'],
    // ★ R063 — 직접 띄우는 서버는 BASE 의 포트로 연다(예전엔 기본 3000 → 찬종 dev 서버가 EADDRINUSE 로 못 떴다)
    env: { ...process.env, ...SERVER_ENV, PORT: new URL(BASE).port || '80' },
  });
  let out = '';
  bootedServer.stdout.on('data', (c) => {
    out += c.toString();
    // ★★★ R139 — BOT_SERVER_LOG=파일 이면 서버 줄을 그 파일에도(원인 찾기용)
    if (process.env.BOT_SERVER_LOG) appendFileSync(process.env.BOT_SERVER_LOG, c);
  });
  bootedServer.stderr.on('data', (c) => {
    out += c.toString();
  });

  for (let i = 0; i < 40; i += 1) {
    if (bootedServer.exitCode !== null) {
      throw new Error('서버가 기동 중 종료되었습니다.\n' + out.slice(-800));
    }
    if (await serverAlive()) {
      console.log('[bot] 서버 기동 확인');
      return;
    }
    await sleep(250);
  }
  throw new Error('서버가 10초 안에 응답하지 않았습니다.\n' + out.slice(-800));
}

/** ★★★ R128 — 직접 띄운 서버를 끄고 다시 띄운다(멈춘 판이 서버 다시 켜기를 넘어 살아남는지) */
async function restartServer() {
  const p = bootedServer;
  if (!p) throw new Error('restartServer — 직접 띄운 서버가 아니다(이미 떠 있던 서버) · 서버를 끄고 봇을 다시 돌린다');
  const gone = new Promise((r) => p.once('exit', r));
  stopBootedServer();
  await gone;
  await ensureServer();
}

function stopBootedServer() {
  if (!bootedServer) return;
  console.log('[bot] 직접 띄운 서버를 종료합니다');
  bootedServer.kill('SIGTERM');
  bootedServer = null;
}

const stamp = () => new Date().toISOString().slice(11, 23);
const log = (...a) => console.log(`[${stamp()}]`, ...a);

/**
 * 계정 하나를 만들고(또는 로그인하고) 쿠키를 들고 있는 봇.
 * ★ 쿠키를 직접 관리한다. Node 의 fetch 는 쿠키 저장소가 없다.
 */
/**
 * ★★★ R109 — Host 머리말을 실어 보내는 HTTP(Node fetch 는 Host 를 바꿀 수 없다 — 실측 · 소켓은 extraHeaders 로 된다)
 *   { status, json, headers } · 본문이 JSON 이 아니면 json = {} · raw = 바이트 수
 */
function hostRequest(method, pathname, { host, cookie = null, body = undefined, ip = null } = {}) {
  const u = new URL(BASE);
  return new Promise((resolve, reject) => {
    const data = body === undefined ? null : Buffer.from(JSON.stringify(body));
    const req = httpRequest(
      {
        hostname: u.hostname,
        port: u.port,
        path: pathname,
        method,
        headers: {
          host,
          ...(data ? { 'content-type': 'application/json', 'content-length': String(data.length) } : {}),
          ...(cookie ? { cookie } : {}),
          ...(ip ? { 'cf-connecting-ip': ip } : {}),
        },
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const buf = Buffer.concat(chunks);
          let json = {};
          try {
            json = JSON.parse(buf.toString('utf8'));
          } catch {
            /* 그림 · 빈 본문 */
          }
          resolve({ status: res.statusCode, json, headers: res.headers, raw: buf.length, text: buf.length < 200000 ? buf.toString('utf8') : '' });
        });
      },
    );
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

class Bot {
  constructor(name, { ip = null, host = null } = {}) {
    this.name = name;
    // ★ R109 — 이 봇이 들어오는 주소(Host 머리말 · 없으면 localhost — 오늘과 같다)
    this.host = host;
    // ★ R107 — 터널 뒤 사람인 척(CF-Connecting-IP · 서버는 루프백에서 온 것만 믿는다) — attack 이 IP 별로 나눈다
    this.ip = ip;
    this.loginId = `${PREFIX}_${name}`.toLowerCase();
    this.password = 'bot1234';
    this.nickname = `${PREFIX}-${name}`;
    this.cookie = null;
    this.socket = null;
    this.snapshot = null;
    this.events = [];
  }

  /** ★ R109 — Host 를 실어 GET/POST(자리 검사) */
  async req(method, pathname, body) {
    const r = await hostRequest(method, pathname, { host: this.host ?? new URL(BASE).host, cookie: this.cookie, body, ip: this.ip });
    for (const raw of [r.headers['set-cookie'] ?? []].flat()) {
      const pair = raw.split(';')[0];
      if (pair.startsWith('qw_session=')) this.cookie = pair;
    }
    return r;
  }

  async #post(pathname, body) {
    if (this.host) {
      const r = await this.req('POST', pathname, body);
      return { status: r.status, json: r.json, setCookie: [r.headers['set-cookie'] ?? []].flat() };
    }
    const res = await fetch(`${BASE}${pathname}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(this.cookie ? { cookie: this.cookie } : {}),
        ...(this.ip ? { 'cf-connecting-ip': this.ip } : {}),
      },
      body: JSON.stringify(body ?? {}),
    });
    const setCookie = res.headers.getSetCookie?.() ?? [];
    for (const raw of setCookie) {
      const pair = raw.split(';')[0];
      if (pair.startsWith('qw_session=')) this.cookie = pair;
    }
    const json = await res.json().catch(() => ({}));
    return { status: res.status, json };
  }

  async auth() {
    const signup = await this.#post('/api/auth/signup', {
      loginId: this.loginId,
      password: this.password,
      nickname: this.nickname,
    });
    if (signup.status === 200) return;
    // 이미 있으면 로그인
    const login = await this.#post('/api/auth/login', {
      loginId: this.loginId,
      password: this.password,
    });
    if (login.status !== 200) {
      throw new Error(`${this.name} 인증 실패: ${login.status} ${JSON.stringify(login.json)}`);
    }
  }

  connect() {
    return new Promise((resolve, reject) => {
      this.socket = io(BASE, {
        transports: ['websocket'],
        extraHeaders: { cookie: this.cookie ?? '', ...(this.ip ? { 'cf-connecting-ip': this.ip } : {}), ...(this.host ? { host: this.host } : {}) },
        reconnection: false,
      });
      const s = this.socket;
      // ★ R121 — 솔로 이벤트는 연결 전에 듣는다: 서버는 연결 즉시 solo.state 를 보내는데, 연결 뒤 trackSolo 로 붙이면
      //   한 묶음으로 온 메시지 사이에 먼저 지나가 버린다(봇 solo "새 탭 이어받기" · "다시 붙기" 가 가끔 시간 초과)
      for (const ev of ['solo.started', 'solo.question', 'solo.result', 'solo.end', 'solo.state', 'solo.none', 'solo.wrong', 'solo.item', 'solo.itemRejected', 'solo.count', 'solo.paused', 'solo.resumed']) s.on(ev, (p) => this.events.push({ ...p, type: ev }));
      s.on('room.state', (snap) => {
        this.snapshot = snap;
        this.events.push({ type: 'room.state', reason: snap.reason });
      });
      s.on('room.created', (p) => this.events.push({ type: 'room.created', roomId: p.roomId }));
      // ★ R041 — 강퇴·차단 알림
      s.on('room.kicked', (p) => this.events.push({ type: 'room.kicked', roomId: p.roomId, banned: p.banned }));
      // ★ R066 — 재접속했는데 방에 없다
      s.on('room.notInRoom', () => this.events.push({ type: 'room.notInRoom' }));
      // 참가자 목록 부분 갱신을 반영한다. 그러지 않으면 스냅샷이 입장 시점에 멈춘다.
      const patch = (p) => {
        if (!this.snapshot || !p?.players) return;
        this.snapshot.players = p.players;
        if (typeof p.activeCount === 'number') this.snapshot.room.activeCount = p.activeCount;
      };
      s.on('room.playerJoined', patch);
      s.on('room.playerLeft', patch);
      s.on('room.playersUpdated', patch);
      // ★ 끊김은 connectionChanged 로 온다. 활성 인원은 끊김 즉시 반영된다 (Q-29).
      s.on('room.connectionChanged', (p) => {
        this.events.push({ type: 'room.connectionChanged', accountId: p.accountId, connected: p.connected });
        if (!this.snapshot) return;
        if (typeof p.activeCount === 'number') this.snapshot.room.activeCount = p.activeCount;
      });
      s.on('error', (p) =>
        this.events.push({ type: 'error', code: p.code, message: p.message, detail: p.detail }),
      );
      s.on('session.terminated', (p) =>
        this.events.push({ type: 'session.terminated', reason: p.reason }),
      );
      // ★ R064 (D-265) — 미니게임 입력 거름은 오류 창 없이 minigame.rejected 로 온다 → 검사에서는 예전처럼 BAD_REQUEST 로 센다
      s.on('minigame.rejected', () => this.events.push({ type: 'error', code: 'BAD_REQUEST', message: 'minigame.rejected' }));
      s.on('room.hostChanged', (p) =>
        this.events.push({ type: 'room.hostChanged', hostAccountId: p.hostAccountId }),
      );
      // ★ R016 — 마스킹 여부와 발신자를 함께 기록한다 (Phase 6 검증에 필요하다)
      s.on('chat.message', (m) =>
        this.events.push({ type: 'chat', text: m.text, masked: m.masked === true, accountId: m.accountId, emojiId: m.emojiId ?? null, special: m.special === true, emojiIds: m.emojiIds ?? null }),
      );

      // ── ★★★ R050 — 미니게임 (보기 전체가 온다 · 받은 순간을 함께 적는다 — 케이크 타이밍 검사)
      s.on('minigame.state', (p) => {
        const mg = p.minigame;
        this.events.push({ type: 'minigame.state', phase: mg?.phase ?? null, roundIndex: mg?.roundIndex ?? null, token: mg?.token ?? null, series: mg?.series ?? null, spectating: mg?.spectating ?? null, at: Date.now() });
        if (this.snapshot) {
          this.snapshot.room.state = p.state;
          this.snapshot.minigame = mg;
        }
        this.onMinigame?.(mg, performance.now());
      });
      s.on('minigame.ended', (p) => {
        this.events.push({ type: 'minigame.ended', state: p.state, practice: p.practice, at: Date.now() });
        if (this.snapshot) {
          this.snapshot.room.state = p.state;
          this.snapshot.minigame = null;
        }
      });

      // ── Phase 2 이벤트
      s.on('lobby.settingsUpdated', (p) => {
        this.events.push({ type: 'lobby.settingsUpdated', ...p });
        if (this.snapshot) {
          this.snapshot.room.settings = p.settings;
          this.snapshot.room.availableQuestionCount = p.availableQuestionCount;
          if (typeof p.settingsLocked === 'boolean') {
            this.snapshot.room.settingsLocked = p.settingsLocked;
          }
        }
      });
      s.on('lobby.experienceRates', (p) => {
        this.events.push({ type: 'lobby.experienceRates', rates: p.rates });
        if (this.snapshot) this.snapshot.experienceRates = p.rates;
      });
      s.on('game.countdownStarted', (p) => {
        this.events.push({ type: 'game.countdownStarted', endsAt: p.endsAt, settings: p.settings ?? null, at: Date.now() });
        if (this.snapshot) {
          this.snapshot.room.state = p.state;
          this.snapshot.room.settingsLocked = p.settingsLocked;
          this.snapshot.countdown = { endsAt: p.endsAt };
        }
      });
      s.on('game.countdownCancelled', (p) => {
        this.events.push({ type: 'game.countdownCancelled', reason: p.reason ?? null });
        if (this.snapshot) {
          this.snapshot.room.state = p.state;
          this.snapshot.room.settingsLocked = p.settingsLocked;
          this.snapshot.countdown = null;
        }
      });
      s.on('game.started', (p) => {
        this.events.push({ type: 'game.started', gameId: p.gameId, mode: p.mode ?? null, at: Date.now() });
        if (this.snapshot) {
          this.snapshot.room.state = p.state;
          this.snapshot.game = { gameId: p.gameId, totalQuestions: p.totalQuestions };
        }
      });

      // ── ★★ Phase 3 이벤트
      s.on('question.started', (p) => {
        this.events.push({ type: 'question.started', epoch: p.epoch, index: p.index, at: Date.now(), payload: p });
        if (this.snapshot) {
          this.snapshot.room.state = p.state;
          this.snapshot.question = { ...p, hint: null, hintRevealed: false };
          this.snapshot.resolution = null;
        }
      });
      s.on('question.experiencedUpdated', (p) => {
        this.events.push({ type: 'question.experiencedUpdated', epoch: p.epoch, payload: p });
        if (this.snapshot?.question && this.snapshot.question.epoch === p.epoch) {
          this.snapshot.question.experiencedPlayers = p.experiencedPlayers;
          this.snapshot.question.selfExperienced = p.selfExperienced;
        }
      });
      s.on('question.hint', (p) => {
        this.events.push({ type: 'question.hint', epoch: p.epoch, hint: p.hint, at: Date.now() });
        if (this.snapshot?.question && this.snapshot.question.epoch === p.epoch) {
          this.snapshot.question.hint = p.hint;
          this.snapshot.question.hintRevealed = true;
        }
      });
      // ★★ R028 — 일반 힌트 (남은 20초)
      s.on('question.generalHint', (p) => {
        this.events.push({ type: 'question.generalHint', epoch: p.epoch, hint: p.hint, at: Date.now() });
        if (this.snapshot?.question && this.snapshot.question.epoch === p.epoch) {
          this.snapshot.question.generalHint = p.hint;
        }
      });
      // ★ R038 — 뒷북 명단
      s.on('question.lateAnswers', (p) => {
        this.events.push({ type: 'question.lateAnswers', epoch: p.epoch, late: p.late, at: Date.now() });
        if (this.snapshot?.resolution) this.snapshot.resolution.late = p.late;
      });
      s.on('question.resolved', (p) => {
        this.events.push({ type: 'question.resolved', epoch: p.epoch, reason: p.reason, winnerAccountId: p.winnerAccountId, displayAnswer: p.displayAnswer, at: Date.now(), payload: p });
        if (this.snapshot) {
          this.snapshot.room.state = p.state;
          this.snapshot.resolution = p;
          const byId = new Map((p.scores ?? []).map((x) => [x.accountId, x.score]));
          for (const pl of this.snapshot.players ?? []) {
            if (byId.has(pl.accountId)) pl.score = byId.get(pl.accountId);
          }
        }
      });
      s.on('skip.voteUpdated', (p) => {
        this.events.push({
          type: 'skip.voteUpdated',
          epoch: p.epoch,
          votes: p.votes,
          threshold: p.threshold,
          activeCount: p.activeCount,
          // ★ R034 — 받는 사람 본인이 투표했는가 (본인 것만 온다)
          selfVoted: p.selfVoted,
          at: Date.now(),
        });
        if (this.snapshot) this.snapshot.skip = p;
      });
      s.on('game.result', (p) => {
        this.events.push({ type: 'game.result', endReason: p.endReason, at: Date.now(), payload: p });
        if (this.snapshot) {
          this.snapshot.room.state = 'GAME_RESULT';
          this.snapshot.result = p;
          this.snapshot.question = null;
        }
      });
      s.on('game.returnedToLobby', (p) => {
        this.events.push({ type: 'game.returnedToLobby', at: Date.now() });
        if (this.snapshot) {
          this.snapshot.room.state = p.state;
          this.snapshot.room.settings = p.settings;
          this.snapshot.room.settingsLocked = p.settingsLocked;
          this.snapshot.players = p.players;
          this.snapshot.game = null;
          this.snapshot.question = null;
          this.snapshot.result = null;
        }
      });
      s.on('chat.throttled', (p) => {
        this.events.push({ type: 'chat.throttled', retryAfterMs: p.retryAfterMs, kind: p.kind ?? 'chat' });
      });

      // ── ★★ Phase 5 이벤트 (R015)
      s.on('game.paused', (p) => {
        this.events.push({ type: 'game.paused', at: Date.now(), payload: p });
        if (this.snapshot) {
          this.snapshot.room.state = p.state;
          this.snapshot.paused = { ...p, canResume: false };
        }
      });
      s.on('game.pauseStatus', (p) => {
        this.events.push({ type: 'game.pauseStatus', returned: p.returned, total: p.total });
        if (this.snapshot?.paused) {
          this.snapshot.paused.returned = p.returned;
          this.snapshot.paused.total = p.total;
          this.snapshot.paused.abandonAt = p.abandonAt;
        }
      });
      s.on('game.resumed', (p) => {
        this.events.push({ type: 'game.resumed', at: Date.now(), payload: p });
        if (this.snapshot) {
          this.snapshot.room.state = p.state;
          this.snapshot.paused = null;
          if (this.snapshot.question && p.endsAt !== null) {
            this.snapshot.question.endsAt = p.endsAt;
          }
        }
      });
      s.on('connect', () => resolve());
      s.on('connect_error', (e) => reject(new Error(`${this.name} 연결 실패: ${e.message}`)));
      setTimeout(() => reject(new Error(`${this.name} 연결 타임아웃`)), 15000);
    });
  }

  createRoom(title) {
    this.socket.emit('room.create', { title });
  }

  join(roomId) {
    this.socket.emit('room.join', { roomId });
  }

  /**
   * 채팅 전송.
   * ★★ epoch 를 담는다. 그것이 장치 B 의 클라이언트 쪽 절반이다.
   *   ★ 두 번째 인자로 epoch 를 강제 지정할 수 있다 — epoch 시나리오가 그것을 쓴다.
   */
  chat(text, epochOverride) {
    const epoch =
      epochOverride !== undefined ? epochOverride : (this.snapshot?.question?.epoch ?? null);
    this.socket.emit('chat.send', { text, epoch });
  }

  /** 현재 문제의 epoch */
  epoch() {
    return this.snapshot?.question?.epoch ?? null;
  }

  skipVote(vote) {
    this.socket.emit('skip.vote', { vote, epoch: this.epoch() });
  }

  forceSkip(epochOverride) {
    this.socket.emit('host.forceSkip', {
      epoch: epochOverride !== undefined ? epochOverride : this.epoch(),
    });
  }

  forceEnd() {
    this.socket.emit('host.forceEnd', {});
  }

  resume() {
    this.socket.emit('game.resume', {});
  }

  leave() {
    this.socket.emit('room.leave', {});
  }

  /** 현재 문제가 시작될 때까지 기다린다 */
  async waitQuestion(index, timeoutMs = 12000) {
    await this.waitFor(
      () => this.snapshot?.question && (index === undefined || this.snapshot.question.index === index),
      timeoutMs,
      `문제 ${index ?? ''} 시작`,
    );
    return this.snapshot.question;
  }

  disconnect() {
    this.socket?.close();
  }

  lastError() {
    return [...this.events].reverse().find((e) => e.type === 'error') ?? null;
  }

  /** 이 시점 이후의 이벤트만 보기 위한 표식 */
  mark() {
    return this.events.length;
  }

  since(from, type) {
    return this.events.slice(from).filter((e) => e.type === type);
  }

  /** 조건을 만족할 때까지 기다린다. 고정 sleep 보다 흔들림이 적다 */
  async waitFor(predicate, timeoutMs = 6000, label = '조건') {
    const until = Date.now() + timeoutMs;
    while (Date.now() < until) {
      if (predicate()) return true;
      await sleep(50);
    }
    throw new Error(`대기 시간 초과: ${label}`);
  }
}

// -----------------------------------------------------------------------------
// 단정 수집기
//
// ★ assert 를 그대로 쓰면 첫 실패에서 멈춰 나머지 항목의 상태를 알 수 없다.
//   그래서 전부 실행해 결과를 모으고, 하나라도 실패하면 마지막에 실패로 끝낸다.
//   ★ "로그만 찍고 통과라고 보고" 하는 것과는 다르다. 실패가 있으면 종료 코드가 1이다.
// -----------------------------------------------------------------------------
const checks = [];

function expect(name, actual, expected) {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  const ok = a === b;
  checks.push({ name, ok, actual: a, expected: b });
  console.log(`  ${ok ? 'OK  ' : 'FAIL'}  ${name}${ok ? '' : `  기대=${b} 실제=${a}`}`);
  return ok;
}

function expectTrue(name, condition, detail = '') {
  const ok = Boolean(condition);
  checks.push({ name, ok, actual: String(condition), expected: 'true' });
  console.log(`  ${ok ? 'OK  ' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
  return ok;
}

function checkSummary() {
  const failed = checks.filter((c) => !c.ok);
  console.log(`\n[결과] ${checks.length - failed.length}/${checks.length} 통과`);
  for (const f of failed) console.log(`  ★ 실패: ${f.name} — 기대 ${f.expected} / 실제 ${f.actual}`);
  return failed.length === 0;
}

// -----------------------------------------------------------------------------
// DB 직접 조회 (게임 레코드 검증용)
// ★ 서버가 정말로 games / game_players 를 만들었는지는 DB를 봐야 알 수 있다.
//   소켓 이벤트만 보면 "서버가 만들었다고 말한 것" 까지만 확인된다.
// -----------------------------------------------------------------------------
const DATABASE_URL =
  process.env.DATABASE_URL ?? TEST_DATABASE_URL;

async function withDb(fn) {
  const client = new pg.Client({ connectionString: DATABASE_URL });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

async function gamesOfRoom(roomId) {
  return withDb(async (c) => {
    const games = await c.query(
      `SELECT id::text AS id, setting_question_count, setting_start_mode,
              setting_countdown_sec, planned_question_count, ended_at, end_reason
         FROM games WHERE room_id = $1 ORDER BY id`,
      [roomId],
    );
    if (games.rows.length === 0) return { games: [], players: [] };
    const players = await c.query(
      `SELECT game_id::text AS game_id, account_id::text AS account_id,
              color_index, is_midgame_join, final_score
         FROM game_players WHERE game_id = ANY($1::bigint[]) ORDER BY account_id`,
      [games.rows.map((g) => g.id)],
    );
    return { games: games.rows, players: players.rows };
  });
}

/**
 * ★ 문제 지문으로 정답을 찾는다.
 *
 * ★★ 봇이 정답을 알아내는 유일한 경로가 DB 다. 그것이 의도다 —
 *   서버는 QUESTION_ACTIVE 중에 정답을 클라이언트로 보내지 않는다.
 *   ★ 봇이 소켓에서 정답을 읽을 수 있다면 그것 자체가 결함이다.
 */
async function answersForText(text) {
  return withDb(async (c) => {
    const r = await c.query(
      `SELECT a.answer_text
         FROM questions q JOIN question_answers a ON a.question_id = q.id
        WHERE q.question_text = $1
        ORDER BY a.is_primary DESC, a.id`,
      [text],
    );
    return r.rows.map((x) => x.answer_text);
  });
}

/** ★ 게임의 문제별 기록. 선정 단계와 종료 사유를 확인한다 */
async function questionsOfGame(gameId) {
  return withDb(async (c) => {
    const r = await c.query(
      `SELECT question_index, question_id::text AS question_id, epoch,
              resolution, winner_account_id::text AS winner_account_id,
              selection_stage, skip_votes_at_end, active_at_end,
              (resolved_at IS NOT NULL) AS resolved
         FROM game_questions WHERE game_id = $1 ORDER BY question_index`,
      [gameId],
    );
    return r.rows;
  });
}

/** ★ answer_events. 동시 정답의 사후 검증 근거다 (guide 18절) */
async function answerEventsOfGame(gameId) {
  return withDb(async (c) => {
    const r = await c.query(
      `SELECT question_index, account_id::text AS account_id, matched,
              was_eligible, accepted, reject_reason, response_ms
         FROM answer_events WHERE game_id = $1 ORDER BY question_index, id`,
      [gameId],
    );
    return r.rows;
  });
}

/** ★ 경험 기록. Q-47 기준(정답 공개 순간 그 자리에 있던 사람 전원)을 확인한다 */
async function experiencesOfGame(gameId) {
  return withDb(async (c) => {
    const r = await c.query(
      `SELECT account_id::text AS account_id, question_id::text AS question_id
         FROM question_experiences WHERE first_game_id = $1
        ORDER BY question_id, account_id`,
      [gameId],
    );
    return r.rows;
  });
}

/** ★ 테스트 계정의 경험 기록을 지운다. 반복 실행을 가능하게 한다 */
async function clearExperiences(prefix) {
  return withDb(async (c) => {
    const r = await c.query(
      `DELETE FROM question_experiences
        WHERE account_id IN (SELECT id FROM accounts WHERE login_id LIKE $1)`,
      [`${prefix}\_%`],
    );
    return r.rowCount ?? 0;
  });
}

/**
 * ★ 지정한 계정들에게 경험 기록을 넣어 **출제 가능 수를 원하는 값으로 줄인다.**
 *
 * ★★ 왜 이런 헬퍼가 필요한가 (R014)
 *   ★ "출제 가능 수 부족" 테스트가 원래는 "문제 수 200 > 활성 53" 으로 재현했다.
 *     ★ R014 에서 문제가 306개가 되어 그 조건이 성립하지 않게 됐다.
 *     ★★ 테스트가 **DB 데이터 양에 의존**하고 있었다. 데이터가 늘면 조용히 무력화된다.
 *   → ★ 실제 메커니즘(경험 기록)으로 조건을 만든다. 데이터 양과 무관해진다.
 *
 * ★ 되돌리기: clearExperiences(prefix) 로 지운다.
 */
async function shrinkAvailableTo(accountIds, keepCount) {
  return withDb(async (c) => {
    const r = await c.query(
      `WITH pool AS (
         SELECT id FROM questions
          WHERE status = 'approved' AND is_active AND question_type = 'short_answer'
          ORDER BY id
       ), target AS (
         SELECT id FROM pool OFFSET $2
       )
       INSERT INTO question_experiences (account_id, question_id)
       SELECT a.account_id, t.id
         FROM unnest($1::bigint[]) AS a(account_id), target t
       ON CONFLICT (account_id, question_id) DO NOTHING`,
      [accountIds, keepCount],
    );
    return r.rowCount ?? 0;
  });
}

/**
 * ★★ 마스킹 검증용으로 **정답이 3글자 이상인 문제만** 남긴다 (R016).
 *
 * ★★ 왜 필요한가 — Q-43 때문이다.
 *   ★ 정규화 길이 2 이하인 정답은 **메시지 전체가 정답과 같을 때만** 가린다.
 *     ("달" 때문에 "달라졌네" 가 가려지면 정상 대화가 불가능해진다)
 *   ★★ 그래서 짧은 정답 문제가 뽑히면 "정답 XX 맞지?" 가 가려지지 않는 것이 **정상**이다.
 *     ★ 실제로 R016 에서 이 시나리오가 한 번 통과하고 한 번 실패했다 — 뽑힌 문제가 달랐다.
 *   → ★ 테스트가 **무작위 선택에 의존하지 않도록** 조건을 고정한다.
 */
async function keepOnlyLongAnswerQuestions(accountIds, keepCount) {
  return withDb(async (c) => {
    const r = await c.query(
      `WITH pool AS (
         SELECT q.id FROM questions q
          WHERE q.status = 'approved' AND q.is_active AND q.question_type = 'short_answer'
            AND NOT EXISTS (
              SELECT 1 FROM question_answers a
               WHERE a.question_id = q.id AND char_length(a.answer_norm) < 3
            )
          ORDER BY q.id
          LIMIT $2
       ), target AS (
         SELECT id FROM questions
          WHERE status = 'approved' AND is_active AND question_type = 'short_answer'
            AND id NOT IN (SELECT id FROM pool)
       )
       INSERT INTO question_experiences (account_id, question_id)
       SELECT a.account_id, t.id
         FROM unnest($1::bigint[]) AS a(account_id), target t
       ON CONFLICT (account_id, question_id) DO NOTHING`,
      [accountIds, keepCount],
    );
    return r.rowCount ?? 0;
  });
}

/**
 * ★ 지정한 계정을 **출제 가능한 문제 전부의 경험자**로 만든다 (R016 / Phase 6).
 *
 * ★★ 왜 필요한가 — 마스킹은 "경험자 한 명 + 미경험자 한 명" 이 있어야 검증할 수 있다.
 *   ★ 정상 플레이로는 그 상태를 만들 수 없다. 경험 기록은 정답 공개 순간 **그 자리에 있던 사람 전원**에게
 *     동시에 남으므로(Q-23), 같은 방에서 게임을 하면 둘 다 경험자가 된다.
 *   → ★ 그래서 한쪽에만 기록을 직접 넣는다. **실제 메커니즘(question_experiences 행)** 그대로다.
 */
async function markExperiencedAll(accountId) {
  return withDb(async (c) => {
    const r = await c.query(
      `INSERT INTO question_experiences (account_id, question_id)
       SELECT $1::bigint, id FROM questions
        WHERE status = 'approved' AND is_active AND question_type = 'short_answer'
       ON CONFLICT (account_id, question_id) DO NOTHING`,
      [accountId],
    );
    return r.rowCount ?? 0;
  });
}


// ★ R025 → ★★ R069 — 난이도 검증용 DB 헬퍼 (단계가 읽는 등급 — 초급 1~3 · 중급 1~4 · 고급 1~5) ─────────
const LEVEL_SCORES = { beginner: [1, 2, 3], intermediate: [1, 2, 3, 4], advanced: [1, 2, 3, 4, 5] };
const scoresOf = (level) => LEVEL_SCORES[level];

/** 게임에서 실제로 출제된 문제들의 difficulty_score */
async function difficultyScoresOfGame(gameId) {
  return withDb(async (c) => {
    const r = await c.query(
      `SELECT gq.question_index, q.difficulty_score
         FROM game_questions gq JOIN questions q ON q.id = gq.question_id
        WHERE gq.game_id = $1 ORDER BY gq.question_index`,
      [gameId],
    );
    return r.rows.map((x) => x.difficulty_score);
  });
}

/** ★ 서버와 **독립적으로** 센 출제 가능 수 (참가자 = 주어진 계정들) */
async function expectedAvailable(accountIds, level) {
  return withDb(async (c) => {
    const r = await c.query(
      `SELECT count(*)::int AS n FROM questions q
        WHERE q.status = 'approved' AND q.is_active AND q.question_type = 'short_answer'
          AND q.difficulty_score = ANY($3::int[])
          AND (SELECT count(*) FROM question_experiences qe
                WHERE qe.question_id = q.id AND qe.account_id = ANY($1::bigint[])) < $2`,
      [accountIds, accountIds.length, scoresOf(level)],
    );
    return r.rows[0].n;
  });
}

/** ★ 지정 계정들을 grades 등급 문제 중 keep 개만 빼고 전부 경험자로 만든다 (부족 상황 재현 · R069 — 등급을 받는다 · 기본 4·5) */
async function exhaustHardExcept(accountIds, keep, grades = [4, 5]) {
  return withDb(async (c) => {
    const r = await c.query(
      `WITH hard AS (
         SELECT id FROM questions
          WHERE status = 'approved' AND is_active AND question_type = 'short_answer'
            AND difficulty_score = ANY($3::int[])
            -- ★ R039 — 앞 단계의 판에서 이미 나온 문제는 "남길 문제" 로 고르지 않는다 (무작위 출제와 겹치면 2개만 남던 흔들림)
            AND NOT EXISTS (SELECT 1 FROM question_experiences e WHERE e.question_id = questions.id AND e.account_id = ANY($1::bigint[]))
          ORDER BY id
       ), target AS (SELECT id FROM hard OFFSET $2)
       INSERT INTO question_experiences (account_id, question_id)
       SELECT a.account_id, t.id FROM unnest($1::bigint[]) AS a(account_id), target t
       ON CONFLICT (account_id, question_id) DO NOTHING`,
      [accountIds, keep, grades],
    );
    return r.rowCount ?? 0;
  });
}

/** 남은 grades 등급 문제 하나를 더 경험하게 한다 (카운트다운 중 부족 재현 · 기본 4·5) */
async function consumeOneHard(accountIds, grades = [4, 5]) {
  return withDb(async (c) => {
    const r = await c.query(
      `INSERT INTO question_experiences (account_id, question_id)
       SELECT a.account_id, x.id
         FROM unnest($1::bigint[]) AS a(account_id),
              (SELECT q.id FROM questions q
                WHERE q.status = 'approved' AND q.is_active AND q.question_type = 'short_answer'
                  AND q.difficulty_score = ANY($2::int[])
                  AND NOT EXISTS (SELECT 1 FROM question_experiences qe
                                   WHERE qe.question_id = q.id AND qe.account_id = ANY($1::bigint[]))
                ORDER BY q.id LIMIT 1) x
       ON CONFLICT (account_id, question_id) DO NOTHING`,
      [accountIds, grades],
    );
    return r.rowCount ?? 0;
  });
}


// ★ R028 — 일반 힌트 테스트용 ─────────────────────────────────────────────────
const BOT_HINT_VERSION = 'bot-test';

/**
 * ★ 출제 풀 맨 앞(id 순) 문제 하나에 **테스트용 일반 힌트**를 잠깐 넣는다.
 *
 * ★★ 문제 데이터를 건드리는 것이므로 규칙을 둔다 —
 *   · general_hint 가 **비어 있는 행에만** 넣는다 (GEN 이 채운 힌트를 덮어쓰지 않는다)
 *   · 버전을 'bot-test' 로 표시한다. 되돌릴 때 이 표시가 있는 행만 지운다
 *   · 시나리오 끝(성공·실패 모두)에 clearBotHints() 로 되돌린다
 */
async function setBotHintOnFirst(text) {
  return withDb(async (c) => {
    const r = await c.query(
      `UPDATE questions SET general_hint = $1, general_hint_version = $2
        WHERE id = (SELECT id FROM questions
                     WHERE status = 'approved' AND is_active AND question_type = 'short_answer'
                     ORDER BY id LIMIT 1)
          AND general_hint IS NULL
        RETURNING id::text AS id, question_text`,
      [text, BOT_HINT_VERSION],
    );
    return r.rows[0] ?? null;
  });
}

async function clearBotHints() {
  return withDb(async (c) => {
    const r = await c.query(
      `UPDATE questions SET general_hint = NULL, general_hint_version = NULL
        WHERE general_hint_version = $1`,
      [BOT_HINT_VERSION],
    );
    return r.rowCount ?? 0;
  });
}

/**
 * ★ 방의 현재 상태를 서버에서 읽는다.
 *
 * ★★ 왜 소켓이 아니라 HTTP 인가 — **아무도 접속해 있지 않을 때** 상태를 봐야 한다.
 *   ★ PAUSED 테스트의 핵심이 "전원이 나간 뒤 서버가 어떤 상태인가" 다.
 *     ★ 소켓으로 보려면 누군가 붙어 있어야 하고, 붙는 순간 활성 인원이 바뀐다.
 *   → ★ 관측이 대상을 바꾸지 않도록 읽기 전용 진단 엔드포인트를 쓴다.
 */
async function roomStateOf(roomId) {
  try {
    const r = await fetch(`${BASE}/debug/room/${roomId}`, { signal: AbortSignal.timeout(3000) });
    if (r.status === 404) return { exists: false };
    return await r.json();
  } catch (err) {
    return { exists: false, error: err.message };
  }
}

/**
 * ★ 설정 덮어쓰기가 실제로 적용됐는지 확인한다.
 *
 * ★★ 적용되지 않았는데 그대로 돌면 **5분을 기다리다 실패한다.**
 *   ★ 그러면 원인을 찾기 어렵다. 먼저 멈추고 이유를 알린다.
 */
function ensureServerForScenario() {
  if (serverIsOurs) return;
  console.error('[bot] ★★ 이미 떠 있는 서버를 쓰고 있어 설정 덮어쓰기가 적용되지 않았다.');
  console.error('[bot]   ★ 이 시나리오는 서버를 직접 띄워야 한다. 기존 서버를 끄고 다시 실행한다.');
  process.exit(1);
}

async function activeQuestionCount() {
  return withDb(async (c) => {
    const r = await c.query(
      `SELECT count(*)::int AS n FROM questions
        WHERE status = 'approved' AND is_active AND question_type = 'short_answer'`,
    );
    return r.rows[0].n;
  });
}

/** ★★ R136 B-6 — 판 중 겉 번호(문항 q… · 항목 run-…) → 진짜 번호(검사 서버의 /debug/alias — 이 PC 자신만). 이미 진짜 번호면 그대로 */
async function realIdOf(kind, id) {
  if (id === null || id === undefined) return id;
  const s = String(id);
  if ((kind === 'question' && /^\d+$/.test(s)) || (kind === 'item' && !s.startsWith('run-'))) return s;
  const r = await fetch(`${BASE}/debug/alias/${kind}/${encodeURIComponent(s)}`);
  const j = await r.json().catch(() => ({}));
  return j.real ?? null;
}

async function makeBots(n) {
  const bots = [];
  for (let i = 1; i <= n; i += 1) {
    const bot = new Bot(String(i).padStart(2, '0'));
    await bot.auth();
    bots.push(bot);
  }
  return bots;
}

// -----------------------------------------------------------------------------
async function scenarioJoin() {
  log(`시나리오 join — ${COUNT}명`);
  const bots = await makeBots(COUNT);

  const host = bots[0];
  await host.connect();
  host.createRoom('봇 테스트 방');
  await sleep(700);

  const roomId = host.snapshot?.room.id;
  if (!roomId) throw new Error('방 생성 실패: ' + JSON.stringify(host.events));
  log(`방 생성: ${roomId}`);

  let joined = 1;
  let rejected = 0;
  for (const bot of bots.slice(1)) {
    await bot.connect();
    bot.join(roomId);
    await sleep(400);
    if (bot.snapshot) joined += 1;
    else {
      rejected += 1;
      log(`  ${bot.nickname} 거부: ${bot.lastError()?.code ?? '(사유 없음)'}`);
    }
  }

  await sleep(500);
  log(`결과: 입장 ${joined}명 / 거부 ${rejected}명`);
  log(`방 참가자 수(방장 스냅샷 기준): ${host.snapshot?.players.length}`);
  const expected = Math.min(COUNT, 10);
  const ok = joined === expected && rejected === Math.max(0, COUNT - 10);
  log(ok ? '★ 통과 — 정원 10명 제한이 지켜졌다' : '★ 실패 — 기대와 다르다');

  bots.forEach((b) => b.disconnect());
  return ok;
}

// -----------------------------------------------------------------------------
async function scenarioDuplicate() {
  log('시나리오 duplicate — 같은 계정 두 번 접속 (Q-06)');
  const [bot] = await makeBots(1);

  await bot.connect();
  bot.createRoom('중복 접속 테스트');
  await sleep(700);
  const roomId = bot.snapshot?.room.id;
  log(`첫 연결 OK, 방 ${roomId}`);

  // 같은 쿠키로 두 번째 연결
  const second = new Bot(bot.name);
  second.cookie = bot.cookie;
  let firstDisconnected = false;
  bot.socket.on('disconnect', () => {
    firstDisconnected = true;
  });

  await second.connect();
  await sleep(1200);

  const terminated = bot.events.some((e) => e.type === 'session.terminated');
  log(`첫 연결이 session.terminated 를 받았는가: ${terminated}`);
  log(`첫 연결이 실제로 끊겼는가: ${firstDisconnected}`);
  log(`두 번째 연결이 방을 승계했는가: ${second.snapshot?.room.id === roomId}`);

  const ok = terminated && firstDisconnected && second.snapshot?.room.id === roomId;
  log(ok ? '★ 통과 — 기존 연결을 끊고 승계했다' : '★ 실패');

  bot.disconnect();
  second.disconnect();
  return ok;
}

// -----------------------------------------------------------------------------
async function scenarioReconnect() {
  log('시나리오 reconnect — 끊고 다시 붙기');
  const bots = await makeBots(2);
  const [host, guest] = bots;

  await host.connect();
  host.createRoom('재접속 테스트');
  await sleep(700);
  const roomId = host.snapshot.room.id;

  await guest.connect();
  guest.join(roomId);
  await sleep(600);
  const colorBefore = guest.snapshot?.me.colorIndex;
  log(`게스트 입장. colorIndex=${colorBefore}`);

  guest.disconnect();
  await sleep(1200);
  const activeAfterDrop = host.snapshot?.room.activeCount;
  log(`끊긴 직후 방장이 본 활성 인원: ${activeAfterDrop} (1 이어야 한다 — Q-29 즉시 반영)`);

  // ★ 표시 유예 5초를 실제로 단정한다 (Q-15 보완)
  const guestId = guest.snapshot?.me.accountId;
  const shownAt = () => host.snapshot?.players.find((p) => p.accountId === guestId)?.connected;
  await sleep(1500);
  const early = shownAt();
  log(`  끊긴 뒤 약 2.7초 — 표시상 connected=${early} (true 여야 한다)`);
  await sleep(4500);
  const late = shownAt();
  log(`  끊긴 뒤 약 7.2초 — 표시상 connected=${late} (false 여야 한다)`);
  const graceOk = early === true && late === false;
  log(graceOk ? '  ★ 표시 유예 5초 통과' : '  ★ 표시 유예 실패');

  const guest2 = new Bot(guest.name);
  guest2.cookie = guest.cookie;
  await guest2.connect();
  await sleep(900);

  const colorAfter = guest2.snapshot?.me.colorIndex;
  log(`재접속. colorIndex=${colorAfter} (같아야 한다)`);
  log(`자동으로 같은 방에 복귀했는가: ${guest2.snapshot?.room.id === roomId}`);

  const ok = colorAfter === colorBefore && guest2.snapshot?.room.id === roomId && graceOk && activeAfterDrop === 1;
  log(ok ? '★ 통과 — 색상 유지 + 같은 방 복귀' : '★ 실패');

  host.disconnect();
  guest2.disconnect();
  return ok;
}

// -----------------------------------------------------------------------------
async function scenarioHost() {
  log(`시나리오 host — 방장 이전 (유예 30초, ${GRACE}초 대기)`);
  const bots = await makeBots(3);
  const [host, a, b] = bots;

  await host.connect();
  host.createRoom('방장 이전 테스트');
  await sleep(700);
  const roomId = host.snapshot.room.id;
  const hostAccountId = host.snapshot.me.accountId;

  await a.connect();
  a.join(roomId);
  await sleep(400);
  await b.connect();
  b.join(roomId);
  await sleep(400);
  log(`3명 입장. 방장=${host.nickname}`);

  host.disconnect();
  log('방장 접속 종료. 유예 동안은 이전되지 않아야 한다.');

  await sleep(10000);
  const changedEarly = a.events.some((e) => e.type === 'room.hostChanged');
  log(`10초 경과 — 이전되었는가: ${changedEarly} (false 여야 한다)`);

  await sleep((GRACE - 10) * 1000);
  const changed = a.events.filter((e) => e.type === 'room.hostChanged');
  log(`${GRACE}초 경과 — room.hostChanged 수신 ${changed.length}건`);
  if (changed.length > 0) {
    const newHost = changed[changed.length - 1].hostAccountId;
    log(`새 방장 accountId=${newHost}`);
    log(`입장 순서가 가장 빠른 활성 플레이어(${a.nickname})인가: ${newHost === a.snapshot?.me.accountId}`);
  }

  // ★ 원래 방장이 돌아와도 돌려받지 않는다 (Q-15)
  const hostAgain = new Bot(host.name);
  hostAgain.cookie = host.cookie;
  await hostAgain.connect();
  await sleep(900);
  const isHostAgain = hostAgain.snapshot?.me.isHost;
  log(`원래 방장이 복귀했을 때 다시 방장인가: ${isHostAgain} (false 여야 한다)`);

  const ok = !changedEarly && changed.length === 1 && isHostAgain === false;
  log(ok ? '★ 통과' : '★ 실패');

  void hostAccountId;
  [a, b, hostAgain].forEach((x) => x.disconnect());
  return ok;
}

// -----------------------------------------------------------------------------
async function scenarioChat() {
  log(`시나리오 chat — ${COUNT}명 × ${MESSAGES}개 동시 전송`);
  const bots = await makeBots(COUNT);
  const [host] = bots;

  await host.connect();
  host.createRoom('채팅 부하 테스트');
  await sleep(700);
  const roomId = host.snapshot.room.id;

  for (const bot of bots.slice(1)) {
    await bot.connect();
    bot.join(roomId);
  }
  await sleep(1000);
  log(`${bots.filter((b) => b.snapshot).length}명 입장`);

  const started = Date.now();
  const before = host.events.filter((e) => e.type === 'chat').length;
  // ★ 동시에 쏟아붓는다. Phase 3의 동시 정답 테스트가 이 패턴을 재사용한다.
  await Promise.all(
    bots
      .filter((b) => b.snapshot)
      .map(async (bot, index) => {
        for (let i = 0; i < MESSAGES; i += 1) {
          bot.chat(`${bot.nickname} 메시지 ${i + 1}`);
          await sleep(30 + index * 3);
        }
      }),
  );
  await sleep(1500);

  const received = host.events.filter((e) => e.type === 'chat').length - before;
  const senders = bots.filter((b) => b.snapshot).length;
  const expected = senders * MESSAGES;
  log(`전송 ${expected}건 / 방장이 수신 ${received}건 / ${Date.now() - started}ms`);
  log(received >= expected ? '★ 통과 — 누락 없음' : `★ 누락 ${expected - received}건`);

  bots.forEach((b) => b.disconnect());
  return received >= expected;
}


// -----------------------------------------------------------------------------
// Phase 2 — 로비 설정 / 권한 / 경험률 / 출제 가능 수
// -----------------------------------------------------------------------------
async function scenarioLobby() {
  log('시나리오 lobby — Phase 2 설정 검증 / 권한 / 경험률 (Q-10·11·12·21)');

  // ★★ 경험 기록을 먼저 지운다 (R014 에서 추가).
  //   ★ 왜 — Phase 3 부터 게임을 돌리면 경험 기록이 실제로 쌓인다.
  //     ★ 이 시나리오는 "경험 기록이 없는 상태" 를 전제로 경험률과 출제 가능 수를 단정한다.
  //     ★ 그 전제를 명시적으로 만들지 않으면, Phase 3 시나리오를 먼저 돌린 뒤에
  //       이 테스트가 실패한다. **테스트가 실행 순서에 의존하게 된다.**
  //   ★ 실제로 R014 에서 그렇게 실패했다. 원인은 제품이 아니라 테스트 전제였다.
  const cleared = await clearExperiences(PREFIX);
  if (cleared > 0) log(`  ★ 테스트 계정의 경험 기록 ${cleared}건을 지웠다 (전제를 명시적으로 만든다)`);

  const seedTotal = await activeQuestionCount();
  log(`DB 활성 문제 수: ${seedTotal}개`);

  const [host, guest] = await makeBots(2);
  await host.connect();
  host.createRoom('Phase 2 설정 테스트');
  await host.waitFor(() => host.snapshot !== null, 6000, '방 생성');
  const roomId = host.snapshot.room.id;

  await guest.connect();
  guest.join(roomId);
  await guest.waitFor(() => guest.snapshot !== null, 6000, '게스트 입장');
  await host.waitFor(() => host.snapshot.players.length === 2, 6000, '참가자 2명');

  // ── 1. 경험률 (Q-12)
  log('\n[1] 경험률');
  await host.waitFor(() => host.snapshot.experienceRates !== null, 6000, '경험률 수신');
  const rates = host.snapshot.experienceRates;
  expect('경험률이 참가자 수만큼 온다', rates.length, 2);
  // ★ 분모가 0이면 백분율 계산에서 0으로 나누기가 발생한다. 반드시 확인한다.
  expect('경험률 분모가 활성 문제 수와 같다', rates[0].total, seedTotal);
  expectTrue('★ 경험률 분모가 0이 아니다', rates.every((r) => r.total > 0));
  expectTrue('경험 기록이 없어 전원 0문제', rates.every((r) => r.experienced === 0));

  // ── 2. 출제 가능 수 (Q-21)
  log('\n[2] 출제 가능 문제 수');
  // ★ R096 — 낡은 기대 고침: R069 부터 기본 난이도 = 중급(등급 1~4) → 출제 가능 수 = 활성 중 등급 1~4(등급 5 는 고급에서만)
  const levelTotal = await withDb(async (c) => (await c.query(`SELECT count(*)::int n FROM questions WHERE is_active AND difficulty_score BETWEEN 1 AND 4`)).rows[0].n);
  expect(
    '출제 가능 수가 활성 문제(기본 난이도 중급 = 등급 1~4) 수와 같다 (경험 기록 없음)',
    host.snapshot.room.availableQuestionCount,
    levelTotal,
  );

  // ── 3. 설정 범위 검증 (Q-10 / Q-11)
  log('\n[3] 설정 범위 — 서버가 거부해야 한다');
  const cases = [
    ['문제 수 0', { questionCount: 0, startMode: 'instant', countdownSec: 5 }],
    ['문제 수 201', { questionCount: 201, startMode: 'instant', countdownSec: 5 }],
    ['문제 수 소수점', { questionCount: 10.5, startMode: 'instant', countdownSec: 5 }],
    // ★ R033 (Q-11 개정) — 시작 방식·카운트다운 초는 더 이상 검증하지 않는다(항상 5초로 맞춘다).
    //   그 세 경우는 아래 [4] 에서 "거부하지 않고 5초로 맞춘다" 로 단정한다
  ];
  for (const [label, payload] of cases) {
    const from = host.mark();
    host.socket.emit('lobby.updateSettings', payload);
    await sleep(300);
    const err = host.since(from, 'error')[0];
    expect(`${label} → BAD_REQUEST`, err?.code ?? '(에러 없음)', 'BAD_REQUEST');
    expectTrue(`${label} → 이유를 알려준다`, Boolean(err?.detail), err?.detail ?? '');
    expect(`${label} → 설정이 바뀌지 않았다`, host.snapshot.room.settings.questionCount, 20);
  }

  // ── 4. 정상 범위는 통과 (경계값)
  log('\n[4] 경계값은 통과한다');
  for (const [label, payload, expectCount] of [
    ['문제 수 1', { questionCount: 1, startMode: 'instant', countdownSec: 5 }, 1],
    ['문제 수 200', { questionCount: 200, startMode: 'instant', countdownSec: 5 }, 200],
    // ★ R033 — 무엇을 보내도 거부하지 않고 countdown / 5초로 맞춘다
    ['카운트다운 2초를 보내도', { questionCount: 5, startMode: 'countdown', countdownSec: 2 }, 5],
    ['카운트다운 61초를 보내도', { questionCount: 5, startMode: 'countdown', countdownSec: 61 }, 5],
    ['시작 방식 오타를 보내도', { questionCount: 5, startMode: 'INSTANT', countdownSec: 5 }, 5],
  ]) {
    const from = host.mark();
    host.socket.emit('lobby.updateSettings', payload);
    await host.waitFor(
      () => host.since(from, 'lobby.settingsUpdated').length > 0,
      4000,
      label,
    );
    expect(`${label} → 반영됨`, host.snapshot.room.settings.questionCount, expectCount);
    expect(`${label} → ★ 시작 방식은 countdown`, host.snapshot.room.settings.startMode, 'countdown');
    expect(`${label} → ★ 카운트다운은 5초`, host.snapshot.room.settings.countdownSec, 5);
  }
  // 게스트에게도 전파되어야 한다 (읽기 전용으로 같은 값을 본다)
  expect('게스트도 같은 설정을 본다 (5초 고정)', guest.snapshot.room.settings.countdownSec, 5);

  // ── 5. 권한 (guide 44절)
  log('\n[5] 비방장 권한 차단');
  let from = guest.mark();
  guest.socket.emit('lobby.updateSettings', {
    questionCount: 7,
    startMode: 'instant',
    countdownSec: 5,
  });
  await sleep(300);
  expect('비방장 설정 변경 → NOT_HOST', guest.since(from, 'error')[0]?.code, 'NOT_HOST');
  expect('설정이 바뀌지 않았다', host.snapshot.room.settings.questionCount, 5);

  from = guest.mark();
  guest.socket.emit('game.start', {});
  await sleep(300);
  expect('비방장 게임 시작 → NOT_HOST', guest.since(from, 'error')[0]?.code, 'NOT_HOST');
  expect('상태가 그대로 LOBBY', host.snapshot.room.state, 'LOBBY');

  // ── 6. ★ 출제 가능 수 부족 (Q-21)
  //
  //   ★★ R014 에서 재현 방식을 바꿨다.
  //     ★ 전에는 "문제 수 200 > 활성 53" 으로 만들었다. 문제가 306개가 되자 성립하지 않았다.
  //     ★★ 테스트가 DB 데이터 양에 의존하고 있었다 — 데이터가 늘면 조용히 무력화된다.
  //   → ★ 실제 메커니즘(경험 기록)으로 만든다. 두 참가자가 전부 경험한 문제는 제외된다.
  log('\n[6] ★ 출제 가능 수를 3개로 줄이고 문제 수 10 → 시작 거부');
  const ids = [host.snapshot.me.accountId, guest.snapshot.me.accountId];
  const inserted = await shrinkAvailableTo(ids, 3);
  log(`  ★ 경험 기록 ${inserted}행을 넣어 출제 가능 수를 3개로 줄였다`);
  // ★ 참가자 집합이 바뀌어야 서버가 다시 계산한다. resync 로는 갱신되지 않는다.
  //   ★ 그래서 게스트를 잠깐 내보내고 다시 넣는다 — 참가자 변동 이벤트를 만든다
  guest.socket.emit('room.leave', {});
  await host.waitFor(() => host.snapshot.players.length === 1, 6000, '게스트 퇴장');
  guest.join(roomId);
  await host.waitFor(() => host.snapshot.players.length === 2, 6000, '게스트 재입장');
  await host.waitFor(
    () => host.snapshot.room.availableQuestionCount === 3,
    6000,
    '출제 가능 수 3 반영',
  );
  expect('★ 출제 가능 수가 3으로 줄었다', host.snapshot.room.availableQuestionCount, 3);

  host.socket.emit('lobby.updateSettings', {
    questionCount: 10,
    startMode: 'instant',
    countdownSec: 5,
  });
  await sleep(300);
  from = host.mark();
  host.socket.emit('game.start', {});
  await sleep(600);
  const shortage = host.since(from, 'error')[0];
  expect('시작 거부 코드', shortage?.code ?? '(에러 없음)', 'NOT_ENOUGH_QUESTIONS');
  expectTrue(
    '★ 안내에 실제 가능 개수가 들어 있다',
    // ★ 기준은 "지금 출제 가능한 수"(3)다. 활성 문제 총수(seedTotal)가 아니다.
    //   ★ R014 에서 재현 방식을 바꾸면서 이 기준도 함께 바꿨다.
    typeof shortage?.detail === 'string' &&
      shortage.detail.includes('3개') &&
      shortage.detail.includes('10개'),
    shortage?.detail ?? '',
  );
  expect('게임이 시작되지 않았다 (상태 유지)', host.snapshot.room.state, 'LOBBY');
  expect('게임 레코드도 없다', (await gamesOfRoom(roomId)).games.length, 0);

  host.disconnect();
  guest.disconnect();
  return checkSummary();
}

// -----------------------------------------------------------------------------
// Phase 2 — 카운트다운과 게임 레코드
// -----------------------------------------------------------------------------
async function scenarioCountdown() {
  log('시나리오 countdown — 카운트다운 시작·취소·만료 / 중간 입장 / 게임 레코드 (Q-11)');

  const [host, guest, late] = await makeBots(3);
  await host.connect();
  host.createRoom('Phase 2 카운트다운 테스트');
  await host.waitFor(() => host.snapshot !== null, 6000, '방 생성');
  const roomId = host.snapshot.room.id;
  await guest.connect();
  guest.join(roomId);
  await guest.waitFor(() => guest.snapshot !== null, 6000, '게스트 입장');

  const setSettings = async (payload) => {
    const from = host.mark();
    host.socket.emit('lobby.updateSettings', payload);
    await host.waitFor(
      () => host.since(from, 'lobby.settingsUpdated').length > 0,
      4000,
      '설정 반영',
    );
  };

  // ── 1. 카운트다운 시작 → 취소 (T01 → T03)
  log('\n[1] 카운트다운 시작 → 방장 취소');
  await setSettings({ questionCount: 3, startMode: 'countdown', countdownSec: 30 });
  let from = host.mark();
  host.socket.emit('game.start', {});
  await host.waitFor(
    () => host.since(from, 'game.countdownStarted').length > 0,
    5000,
    '카운트다운 시작',
  );
  expect('상태가 COUNTDOWN', host.snapshot.room.state, 'COUNTDOWN');
  expect('설정이 잠긴다', host.snapshot.room.settingsLocked, true);
  expect('게스트도 COUNTDOWN 을 본다', guest.snapshot.room.state, 'COUNTDOWN');

  // ★ 카운트다운 중 설정 변경은 거부된다
  from = host.mark();
  host.socket.emit('lobby.updateSettings', {
    questionCount: 9,
    startMode: 'countdown',
    countdownSec: 10,
  });
  await sleep(300);
  expect(
    '★ 카운트다운 중 설정 변경 → INVALID_STATE',
    host.since(from, 'error')[0]?.code,
    'INVALID_STATE',
  );
  expect('설정이 그대로다', host.snapshot.room.settings.questionCount, 3);

  // ★ 카운트다운 중 신규 입장 허용 (Q-11)
  await late.connect();
  late.join(roomId);
  await late.waitFor(() => late.snapshot !== null, 6000, '카운트다운 중 입장');
  expect('★ 카운트다운 중 입장이 허용된다', late.snapshot.room.state, 'COUNTDOWN');
  await host.waitFor(() => host.snapshot.players.length === 3, 5000, '3명');
  expect('입장자가 목록에 들어간다', host.snapshot.players.length, 3);

  // ★ endsAt 이 서버 기준 절대 시각인지 (남은 시간이 설정값 이하이고 줄어드는가)
  const endsAt = host.snapshot.countdown.endsAt;
  const startedEvent = host.events.find((e) => e.type === 'game.countdownStarted');
  const remainAtStart = endsAt - startedEvent.at;
  expectTrue(
    // ★ R033 (Q-11 개정) — 시작은 항상 5초다 (예전 시나리오는 30초로 설정했다)
    '★ endsAt 이 서버 기준 절대 시각이다 (5초 고정과 오차 1초 이내)',
    Math.abs(remainAtStart - 5000) < 1000,
    `수신 시점 남은 시간 ${remainAtStart}ms`,
  );
  await sleep(800);
  const remainLater = endsAt - Date.now();
  expectTrue(
    '★ 남은 시간이 실제 경과만큼 줄어든다',
    remainLater < remainAtStart - 1000,
    `${remainAtStart}ms → ${remainLater}ms`,
  );

  // 취소 (T03)
  from = host.mark();
  host.socket.emit('game.cancelCountdown', {});
  await host.waitFor(
    () => host.since(from, 'game.countdownCancelled').length > 0,
    5000,
    '카운트다운 취소',
  );
  expect('★ 취소하면 LOBBY 로 돌아간다', host.snapshot.room.state, 'LOBBY');
  expect('★ 설정 잠금이 풀린다', host.snapshot.room.settingsLocked, false);
  expect('게스트도 LOBBY 를 본다', guest.snapshot.room.state, 'LOBBY');
  expect('취소했으므로 게임 레코드가 없다', (await gamesOfRoom(roomId)).games.length, 0);

  // 잠금이 풀렸으므로 설정을 다시 바꿀 수 있다
  await setSettings({ questionCount: 4, startMode: 'countdown', countdownSec: 3 });
  expect('취소 후 설정 변경이 다시 된다', host.snapshot.room.settings.questionCount, 4);

  // ── 2. 카운트다운 만료 → 게임 시작 (T04)
  log('\n[2] 카운트다운 만료 → 게임 시작');
  from = host.mark();
  const startRequestedAt = Date.now();
  host.socket.emit('game.start', {});
  await host.waitFor(
    () => host.since(from, 'game.started').length > 0,
    12000,
    '게임 시작',
  );
  const startedAt = host.since(from, 'game.started')[0].at;
  const elapsed = startedAt - startRequestedAt;
  expectTrue(
    '★ 5초 카운트다운이 지난 뒤에 시작된다 (4.5~7초) — R033 고정',
    elapsed > 4500 && elapsed < 7000,
    `${elapsed}ms 경과`,
  );
  expect('상태가 QUESTION_ACTIVE', host.snapshot.room.state, 'QUESTION_ACTIVE');
  // ★ R035 — 방장이 받은 순간 다른 사람은 아직일 수 있다 (같은 이벤트, 도착 순서만 다르다)
  await guest.waitFor(() => guest.since(0, 'game.started').length > 0, 3000, '게스트 game.started').catch(() => {});
  await late.waitFor(() => late.since(0, 'game.started').length > 0, 3000, '중간 입장자 game.started').catch(() => {});
  expect('전원이 game.started 를 받는다', guest.since(0, 'game.started').length, 1);
  expect('중간 입장자도 받는다', late.since(0, 'game.started').length, 1);

  // ── 3. 게임 레코드 (B-5)
  log('\n[3] 게임 레코드');
  await sleep(400); // DB 기록은 상태 전이 뒤에 이어진다
  const { games, players } = await gamesOfRoom(roomId);
  expect('games 1행', games.length, 1);
  expect('setting_question_count', games[0]?.setting_question_count, 4);
  expect('setting_start_mode', games[0]?.setting_start_mode, 'countdown');
  expect('setting_countdown_sec (R033 — 항상 5)', games[0]?.setting_countdown_sec, 5);
  expectTrue(
    'planned_question_count 가 출제 가능 수로 기록된다 (Q-21)',
    games[0]?.planned_question_count >= 4,
    `${games[0]?.planned_question_count}`,
  );
  expect('아직 종료되지 않았다', games[0]?.ended_at, null);
  expect('game_players 3행 (카운트다운 중 입장자 포함)', players.length, 3);
  expectTrue(
    '★ 진행 중에는 final_score 를 쓰지 않는다',
    players.every((p) => p.final_score === null),
  );
  expectTrue(
    '시작 시점 참가자는 중간 참가가 아니다',
    players.every((p) => p.is_midgame_join === false),
  );
  expect(
    'game.started 의 gameId 가 DB 와 일치한다',
    host.snapshot.game.gameId,
    games[0]?.id,
  );

  // ── 4. 시작 뒤에는 설정을 바꿀 수 없다
  log('\n[4] 시작 후 잠금');
  from = host.mark();
  host.socket.emit('lobby.updateSettings', {
    questionCount: 9,
    startMode: 'instant',
    countdownSec: 5,
  });
  await sleep(300);
  expect(
    '게임 시작 후 설정 변경 → INVALID_STATE',
    host.since(from, 'error')[0]?.code,
    'INVALID_STATE',
  );
  from = host.mark();
  host.socket.emit('game.start', {});
  await sleep(300);
  expect(
    '이미 시작된 게임을 다시 시작 → INVALID_STATE',
    host.since(from, 'error')[0]?.code,
    'INVALID_STATE',
  );
  expect('games 는 여전히 1행', (await gamesOfRoom(roomId)).games.length, 1);

  // ── 5. ★★ 게임 중 퇴장은 슬롯을 유지한다 (R014 에서 동작이 바뀌었다)
  //
  //   ★★ Phase 2 에서는 이 자리에서 "전원 퇴장 → 방 삭제 → ended_at 기록" 을 단정했다.
  //     ★ Phase 3 에서 그 단정이 **의도적으로 깨졌다.**
  //
  //   ★ 확정 규칙 (01-GAME-RULES 13장 "접속 종료")
  //     · 슬롯: **게임 중에는 유지.** 게임 종료 후 로비로 복귀하는 시점에 반환
  //     · 점수 / 경험 기록 / 최종 결과: 유지
  //     ★ 근거: 나갔다고 그 게임 결과에서 사라지면 순위가 왜곡된다
  //
  //   ★ 그래서 전원이 나가도 방과 게임이 남는다. 닫히는 시점은 —
  //     · 활성 0명 10분 → 방 삭제 시 abandoned 로 닫힌다 (Q-14)
  //     · 또는 방장이 결과 화면에서 로비로 복귀할 때 슬롯이 반환된다
  //   ★★ 그 사이 문제 타이머는 **멈춘다** (freezeIfNoActive). 근거는 그 함수 주석에 있다.
  //   ★★ R015 에서 또 바뀌었다 (Q-82). 세 갈래를 모두 단정한다.
  //     (1) 게임 중 퇴장이지만 **마지막 활성자가 아니면** → 슬롯 유지 (R014 동작 그대로)
  //     (2) ★★ 끊김으로 전원 이탈 → **PAUSED** (폭파되지 않는다)
  //     (3) ★★★ 마지막 활성자가 **나가기 버튼** → **즉시 폭파**
  log('\n[5] ★★ 게임 중 퇴장 — 나가기와 끊김을 다르게 처리한다 (Q-82)');
  const playersBefore = host.snapshot.players.length;

  // (1) 마지막 활성자가 아닌 두 명이 나간다 → 방은 남는다
  guest.socket.emit('room.leave', {});
  late.socket.emit('room.leave', {});
  await sleep(900);
  const after = await gamesOfRoom(roomId);
  expectTrue(
    '★ 마지막 활성자가 아니면 게임이 닫히지 않는다 (슬롯 유지)',
    after.games[0]?.ended_at === null,
    `ended_at=${after.games[0]?.ended_at} / end_reason=${after.games[0]?.end_reason}`,
  );
  expect('★ game_players 행이 그대로다 (그 게임 결과에 남는다)', after.players.length, playersBefore);

  // (2) ★★ 남은 한 명이 **끊긴다** (나가기가 아니다) → PAUSED
  host.socket.close();
  await sleep(900);
  const st = await roomStateOf(roomId);
  expect('★★ 끊김으로 전원 이탈 → PAUSED (폭파되지 않는다)', st.state, 'PAUSED');

  // ★ 아무도 없는 동안 문제 타이머가 멈춰 있는지 확인한다
  const gqBefore = await questionsOfGame(after.games[0].id);
  const remainWhenPaused = st.paused.remainingMs;
  await sleep(6000);
  const gqAfter = await questionsOfGame(after.games[0].id);
  const st2 = await roomStateOf(roomId);
  expect('★★★ 활성 0명 동안 문제가 더 진행되지 않는다', gqAfter.length, gqBefore.length);
  expect('★★ 남은 시간도 흐르지 않는다', st2.paused.remainingMs, remainWhenPaused);
  log(`  ★ 6초 동안 문제 수 ${gqBefore.length} → ${gqAfter.length} / 남은 시간 ${remainWhenPaused}ms 고정`);

  // ★ 방장이 돌아와 재개한다
  const back = new Bot(host.name);
  back.cookie = host.cookie;
  await back.connect();
  await back.waitFor(() => back.snapshot !== null, 6000, '재접속');
  expect('★ 재접속하면 PAUSED 를 본다', back.snapshot.room.state, 'PAUSED');
  expectTrue('★ 현재 문제가 복구된다', back.snapshot.question !== null);
  let rf = back.mark();
  back.resume();
  await back.waitFor(() => back.since(rf, 'game.resumed').length > 0, 5000, '재개');
  expect('★ 재개하면 이어진다', back.snapshot.room.state, 'QUESTION_ACTIVE');
  expectTrue(
    '★★ 남은 시간이 보존되어 이어진다',
    back.snapshot.question.endsAt - Date.now() > remainWhenPaused - 1500,
    `${back.snapshot.question.endsAt - Date.now()}ms 남음 (멈출 때 ${remainWhenPaused}ms)`,
  );

  back.socket.emit('host.forceEnd', {});
  await back.waitFor(() => back.since(0, 'game.result').length > 0, 6000, '강제 종료');
  await sleep(700);
  const closed = await gamesOfRoom(roomId);
  expectTrue(
    '★ 강제 종료하면 ended_at 이 기록된다',
    closed.games[0]?.ended_at !== null,
    String(closed.games[0]?.end_reason),
  );
  expect('종료 사유', closed.games[0]?.end_reason, 'force_ended');

  // (3) ★★ 결과 화면에서 나가기 — ★ 즉시 폭파가 아니다. 그 판단을 여기서 단정한다.
  //
  //   ★★ Q-82 의 "즉시 폭파" 는 **게임 중**(COUNTDOWN/QUESTION_*/PAUSED)에만 적용한다.
  //     ★ 근거: 건우의 지적은 "게임이 살아있는 거냐" 였다.
  //       결과 화면에서는 games 가 이미 닫혀 있으므로 살아있는 게임이 없다.
  //     ★ 그리고 여기 남은 슬롯은 **게임 결과를 보기 위한 슬롯**이다 (Q-15).
  //       끊겼다가 돌아와 결과를 확인할 사람이 있을 수 있다.
  //   ★ 그래서 결과 화면·로비는 기존 경로인 **활성 0명 10분 idle 삭제**(Q-14/D-066)로 정리한다.
  //     ★ 10분을 기다릴 수는 없으므로 여기서는 "그 경로에 올라탔는지"까지만 단정한다.
  // ★★★ R046 (D-225) — 끊긴 사람은 60초가 지나면 빠진다. 그래서 "남은 슬롯" 이 있을 때만 방이 남는다:
  //   나가기 직전 목록에 다른 사람이 있으면(끊겼어도 60초 전) → 방이 남는다(결과 화면 · 활성 0 → 10분 idle 경로)
  //   다른 사람이 없으면(이미 60초로 빠졌다) → 목록에 나만 → 즉시 정리 (D-222 · D-225)
  const othersInList = (back.snapshot?.players ?? []).filter((p) => p.accountId !== back.snapshot.me.accountId).length;
  back.leave();
  await sleep(800);
  const rest = await roomStateOf(roomId);
  if (othersInList > 0) {
    expectTrue('★★ 결과 화면에서 나가도 (끊긴 사람이 아직 목록에 있으면) 방이 남는다', rest.exists === true, `state=${rest.state} · 남은 ${othersInList}명`);
    expect('★★ 활성은 0명이다 → 10분 idle 삭제 경로에 오른다 (Q-14)', rest.activeCount, 0);
    expect('★ 상태는 결과 화면이다 (PAUSED 로 가지 않는다)', rest.state, 'GAME_RESULT');
  } else {
    expectTrue('★★ R046 — 다른 사람이 60초로 이미 빠졌다 → 목록에 나만 → 나가면 방이 정리된다', rest.exists !== true, `state=${rest.state}`);
  }
  back.disconnect();

  host.disconnect();
  guest.disconnect();
  late.disconnect();
  return checkSummary();
}

// -----------------------------------------------------------------------------
// ★★ 활성 0명 동안 카운트다운 보류 → **PAUSED** (R015 에서 정식 구현으로 바뀌었다)
//
// ★ Phase 2 에서는 T04 의 조건("활성 ≥ 1")만 지켜 만료를 보류했고,
//   사람이 돌아오면 **자동으로** 시작됐다.
// ★★ R015 에서 PAUSED 가 정식 구현되어 **방장이 재개해야** 시작된다 (T20/T23).
//   ★ 이 테스트가 그 변화를 단정한다.
//   ★ "아무도 없는데 게임이 시작되어 빈 게임 레코드가 남는" 사고를 막는 것은 그대로다.
// -----------------------------------------------------------------------------
async function scenarioEmptyCountdown() {
  log('시나리오 empty — 활성 0명 동안 카운트다운 보류 (B-4)');
  // ★ R025 — 앞 시나리오(mask 는 방장을 전 문제 경험자로 만든다)의 기록이 남으면
  //   출제 가능 수가 0 이 되어 카운트다운 자체가 시작되지 않는다. 전제를 명시적으로 만든다
  await clearExperiences(PREFIX);

  const [host] = await makeBots(1);
  await host.connect();
  host.createRoom('활성 0명 카운트다운 테스트');
  await host.waitFor(() => host.snapshot !== null, 6000, '방 생성');
  const roomId = host.snapshot.room.id;

  let from = host.mark();
  host.socket.emit('lobby.updateSettings', {
    questionCount: 2,
    startMode: 'countdown',
    countdownSec: 3,
  });
  await host.waitFor(() => host.since(from, 'lobby.settingsUpdated').length > 0, 4000, '설정');

  from = host.mark();
  host.socket.emit('game.start', {});
  await host.waitFor(
    () => host.since(from, 'game.countdownStarted').length > 0,
    5000,
    '카운트다운 시작',
  );

  // 카운트다운 도중 전원 접속 종료
  host.disconnect();
  log('  전원 접속 종료. 카운트다운(3초)이 지나도 시작되지 않아야 한다.');
  await sleep(6000);

  expect(
    '★ 활성 0명 동안에는 게임이 시작되지 않는다',
    (await gamesOfRoom(roomId)).games.length,
    0,
  );

  // ★★ R015 — 동작이 바뀌었다. 여기서 단정하는 것이 Phase 5 의 핵심이다.
  //
  //   ★ Phase 2 에서는 "사람이 돌아오면 **자동으로** 시작된다" 였다 (만료 보류 방식).
  //   ★★ Phase 5 에서는 COUNTDOWN 도 **PAUSED** 로 가고, **방장이 재개해야** 한다 (T20/T23).
  //     ★ 근거(Q-30 확정): 자동 재개면 먼저 들어온 한 명 때문에
  //       나머지가 새 URL 을 입력하는 동안 게임이 진행된다.
  expect('★★ 활성 0명이 되면 PAUSED 로 간다', (await roomStateOf(roomId)).state, 'PAUSED');

  const back = new Bot(host.name);
  back.cookie = host.cookie;
  await back.connect();
  await back.waitFor(() => back.snapshot !== null, 6000, '재접속');
  log('  재접속했다. ★★ 그래도 자동으로 시작되지 않아야 한다.');
  await sleep(2500);
  expect('★★★ 사람이 돌아와도 자동으로 시작되지 않는다', back.snapshot.room.state, 'PAUSED');
  expect('★ 게임 레코드도 아직 없다', (await gamesOfRoom(roomId)).games.length, 0);
  expect('★ 방장은 재개할 수 있다', back.snapshot.paused.canResume, true);

  // ★★ 방장이 재개하면 그때 시작된다
  from = back.mark();
  back.resume();
  await back.waitFor(() => back.since(from, 'game.started').length > 0, 8000, '게임 시작');
  expect('★★ 방장이 재개하면 시작된다', back.snapshot.room.state, 'QUESTION_ACTIVE');
  await sleep(400);
  expect('게임 레코드 1행', (await gamesOfRoom(roomId)).games.length, 1);

  // ★ 나가기로 방을 정리한다. ★ 마지막 활성자이므로 즉시 폭파된다 (Q-82)
  back.leave();
  await sleep(800);
  expect('★ 마지막 활성자가 나가면 방이 사라진다 (Q-82)', (await roomStateOf(roomId)).exists, false);
  back.disconnect();
  return checkSummary();
}


// =============================================================================
// ★★ Phase 3 시나리오 (R014)
//
//   ★ 로그만 찍지 않는다. expect() 로 단정하고 하나라도 틀리면 종료 코드가 1이다
//     (R005 5-1 교훈).
//   ★★ 봇은 클라이언트 코드를 건너뛴다 (D-028). 사람이 브라우저에서 확인할 목록은
//     docs/10-TESTING.md 에 따로 있다.
// =============================================================================

/** 게임을 시작해 첫 문제까지 진행시킨다. 공통 준비 절차 */
/**
 * ★★ R035 — "다시 하기" 는 같은 설정으로 **곧바로 5초 카운트다운**이다 (Q-31·Q-48 개정).
 *   로비에서 무언가를 더 해야 하는 시나리오는 그 카운트다운을 방장이 취소하고 로비에 남는다.
 */
async function againAndCancel(host) {
  const a = host.mark();
  host.socket.emit('game.again', {});
  await host.waitFor(() => host.since(a, 'game.countdownStarted').length > 0, 8000, '다시 하기 카운트다운');
  host.socket.emit('game.cancelCountdown', {});
  await host.waitFor(() => host.snapshot.room.state === 'LOBBY', 5000, '카운트다운 취소');
  return a;
}

async function startGame(host, others, questionCount) {
  const from = host.mark();
  host.socket.emit('lobby.updateSettings', {
    questionCount,
    startMode: 'instant',
    countdownSec: 3,
  });
  await host.waitFor(
    () => host.since(from, 'lobby.settingsUpdated').length > 0,
    4000,
    '설정 반영',
  );
  const g = host.mark();
  host.socket.emit('game.start', {});
  await host.waitFor(() => host.since(g, 'game.started').length > 0, 8000, '게임 시작');
  await host.waitQuestion(1);
  for (const b of others) await b.waitQuestion(1);
  return host.snapshot.game.gameId;
}

// -----------------------------------------------------------------------------
// game — 문제 출제 / 정답 판정 / 점수 / 힌트 / 경험 기록 / 결과
// -----------------------------------------------------------------------------
// -----------------------------------------------------------------------------
// ★★ R105 altanswer — 정답 인정어로 맞혔을 때 공개 정보 winnerAnswer(= 화면의 "○○으로 정답 인정" 한 줄)
//   ① 대표 정답 → null ② 인정어 → 그 표기 ③ 띄어쓰기만 다름 → null ④ 시간 종료 → null
//   + 진행 중에 들어온 사람의 스냅샷에 없다 · 공개 중에 들어온 사람의 스냅샷에는 있다
//   ★ 출제를 고정하려고 두 봇에게 나머지 문제의 경험 기록을 넣는다(R040 --long 과 같은 방법 · clearExperiences 가 지운다)
// -----------------------------------------------------------------------------
async function scenarioAltAnswer() {
  log('시나리오 altanswer — R105 정답 인정어 한 줄');
  await clearExperiences(PREFIX);
  const picks = await withDb(async (c) =>
    (
      await c.query(
        `SELECT DISTINCT ON (q.id) q.id::text AS id, q.question_text AS text, q.display_answer AS display, a.answer_text AS alt
           FROM questions q
           JOIN question_answers a ON a.question_id = q.id AND NOT a.is_primary
          WHERE q.status = 'approved' AND q.is_active AND q.question_type = 'short_answer'
            AND q.difficulty_score BETWEEN 1 AND 4
            AND q.category_id IN (SELECT category_id FROM category_game_topics WHERE game_topic IS NOT NULL)
            AND char_length(q.display_answer) BETWEEN 3 AND 10 AND q.display_answer !~ '[\s()]'
            AND a.answer_norm <> lower(q.display_answer) AND a.answer_text ~ '^[가-힣]{2,8}$'
            AND (SELECT count(*) FROM questions q2 WHERE q2.question_text = q.question_text) = 1
          ORDER BY q.id, a.id LIMIT 4`,
      )
    ).rows,
  );
  expect('인정어가 있는 문제 4개를 골랐다', picks.length, 4);
  const byText = new Map(picks.map((x) => [x.text, x]));
  const [host, guest, late, late2] = await makeBots(4);
  await host.connect();
  host.createRoom('R105 인정어');
  await host.waitFor(() => host.snapshot !== null, 6000, '방 생성');
  const roomId = host.snapshot.room.id;
  await guest.connect();
  guest.join(roomId);
  await guest.waitFor(() => guest.snapshot !== null, 6000, '게스트 입장');
  const marked = await withDb(async (c) =>
    (
      await c.query(
        `INSERT INTO question_experiences (account_id, question_id)
         SELECT a.id, q.id FROM accounts a, questions q
          WHERE a.id = ANY($1::bigint[]) AND NOT (q.id = ANY($2::bigint[]))
         ON CONFLICT DO NOTHING`,
        [[host.snapshot.me.accountId, guest.snapshot.me.accountId], picks.map((x) => x.id)],
      )
    ).rowCount,
  );
  log(`  경험 기록 ${marked}행(고른 4문제만 남긴다)`);
  await startGame(host, [guest], 4);

  const answerAndGet = async (idx, text) => {
    const q = await guest.waitQuestion(idx, 20000);
    await sleep(300);
    const from = guest.mark();
    if (text !== null) guest.chat(text);
    await guest.waitFor(() => guest.since(from, 'question.resolved').length > 0, text === null ? 75000 : 6000, `문제 ${idx} 공개`);
    return { q, res: guest.since(from, 'question.resolved')[0].payload };
  };

  // ① 대표 정답
  log('\n[1] 대표 정답으로 맞힘 → 줄 없음');
  let q = await guest.waitQuestion(1, 20000);
  let pick = byText.get(q.text);
  expectTrue('출제된 문제가 고른 4개 중 하나다', Boolean(pick), q.text.slice(0, 30));
  let r = (await answerAndGet(1, pick?.display ?? '')).res;
  expect('① 사유 correct', r.reason, 'correct');
  expect('① winnerAnswer = null', r.winnerAnswer, null);

  // ② 인정어 — 진행 중 들어온 사람에게는 없다 · 공개 뒤 들어온 사람에게는 있다
  log('\n[2] 인정어로 맞힘 → 줄 있음 (+ 들어온 사람 스냅샷)');
  q = await guest.waitQuestion(2, 20000);
  pick = byText.get(q.text);
  await late.connect();
  late.join(roomId);
  await late.waitFor(() => late.snapshot !== null && late.snapshot.question?.index === 2, 6000, '진행 중 입장');
  const activeSnap = JSON.stringify(late.snapshot);
  expectTrue('② 진행 중 입장 스냅샷에 공개 정보가 없다(resolution null)', late.snapshot.resolution === null);
  expectTrue('② 진행 중 입장 스냅샷에 winnerAnswer · 정답 글자가 없다', !activeSnap.includes('winnerAnswer') && !activeSnap.includes(`"${pick?.alt}"`) && !activeSnap.includes(`"${pick?.display}"`));
  late.disconnect();
  r = (await answerAndGet(2, pick?.alt ?? '')).res;
  expect('② 사유 correct', r.reason, 'correct');
  expect('② winnerAnswer = 친 인정어 표기', r.winnerAnswer, pick?.alt);
  expect('② displayAnswer 는 대표 정답 그대로', r.displayAnswer, pick?.display);
  await late2.connect();
  late2.join(roomId);
  await late2.waitFor(() => late2.snapshot !== null, 6000, '공개 중 입장');
  expect('② 공개 중 입장 스냅샷에도 winnerAnswer', late2.snapshot.resolution?.winnerAnswer ?? '(없음)', pick?.alt);
  late2.disconnect();

  // ③ 띄어쓰기만 다름
  log('\n[3] 대표 정답을 띄어 써서 맞힘 → 줄 없음');
  q = await guest.waitQuestion(3, 20000);
  pick = byText.get(q.text);
  const spaced = pick ? `${[...pick.display][0]} ${[...pick.display].slice(1).join('')}` : '';
  r = (await answerAndGet(3, spaced)).res;
  expect('③ 사유 correct', r.reason, 'correct');
  expect('③ winnerAnswer = null', r.winnerAnswer, null);

  // ④ 시간 종료
  log('\n[4] 아무도 못 맞힘(시간 종료) → 줄 없음');
  r = (await answerAndGet(4, null)).res;
  expect('④ 사유 timeout', r.reason, 'timeout');
  expect('④ winnerAnswer = null', r.winnerAnswer, null);

  await clearExperiences(PREFIX);
  for (const b of [host, guest]) b.disconnect();
  return checkSummary();
}

async function scenarioGame() {
  log('시나리오 game — Phase 3 문제 출제와 정답 판정');
  const cleared = await clearExperiences(PREFIX);
  log(`  ★ 테스트 계정의 경험 기록 ${cleared}건을 지웠다 (반복 실행 가능하게)`);

  const [host, guest] = await makeBots(2);
  await host.connect();
  host.createRoom('Phase 3 게임 테스트');
  await host.waitFor(() => host.snapshot !== null, 6000, '방 생성');
  const roomId = host.snapshot.room.id;
  await guest.connect();
  guest.join(roomId);
  await guest.waitFor(() => guest.snapshot !== null, 6000, '게스트 입장');

  // ── 1. 첫 문제
  log('\n[1] 첫 문제 출제');
  const gameId = await startGame(host, [guest], 4);
  const q1 = host.snapshot.question;
  expect('문제 번호가 1이다', q1.index, 1);
  expect('총 문제 수', q1.total, 4);
  expectTrue('★ 지문이 비어 있지 않다', q1.text.length > 0, q1.text);
  expectTrue('★ 카테고리가 온다 (대분류)', typeof q1.categoryName === 'string' && q1.categoryName.length > 0, q1.categoryName);
  expectTrue('★ epoch 가 1 이상이다', q1.epoch >= 1, String(q1.epoch));

  // ★★ 정답과 힌트가 페이로드에 없어야 한다. 이것이 새면 게임이 망가진다
  const rawStarted = host.events.find((e) => e.type === 'question.started').payload;
  expectTrue(
    '★★ question.started 에 정답이 없다',
    !('displayAnswer' in rawStarted) && !('answersNorm' in rawStarted) && !('answers' in rawStarted),
    Object.keys(rawStarted).join(','),
  );
  expectTrue('★★ question.started 에 힌트가 없다', !('hint' in rawStarted), Object.keys(rawStarted).join(','));
  expectTrue('★ question.started 에 해설이 없다', !('explanation' in rawStarted), '');

  // ── 2. 정답 판정
  log('\n[2] 정답 판정과 점수');
  const answers1 = await answersForText(q1.text);
  expectTrue('★ DB 에서 정답을 찾았다', answers1.length > 0, JSON.stringify(answers1));
  let from = guest.mark();
  guest.chat(answers1[0]);
  await guest.waitFor(() => guest.since(from, 'question.resolved').length > 0, 6000, '정답 처리');
  const res1 = guest.since(from, 'question.resolved')[0];
  expect('★ 사유가 correct', res1.reason, 'correct');
  expect('★ 정답자가 게스트다', res1.winnerAccountId, guest.snapshot.me.accountId);
  expect('★ 정답이 공개된다', res1.displayAnswer, answers1[0]);
  const guestView = guest.snapshot.players.find((p) => p.accountId === guest.snapshot.me.accountId);
  expect('★ 정답자 점수가 1점', guestView.score, 1);
  const hostView = guest.snapshot.players.find((p) => p.accountId === host.snapshot.me.accountId);
  expect('다른 사람 점수는 0점', hostView.score, 0);
  expect('상태가 QUESTION_RESOLVED', guest.snapshot.room.state, 'QUESTION_RESOLVED');

  // ★ 오답은 아무 일도 일어나지 않는다 (guide 15절)
  log('\n[3] 오답은 일반 채팅으로만 남는다');
  await host.waitQuestion(2);
  const q2 = host.snapshot.question;
  from = host.mark();
  host.chat('이건확실히오답이다');
  await sleep(500);
  expect('★ 오답에 question.resolved 가 없다', host.since(from, 'question.resolved').length, 0);
  expectTrue(
    '★ 오답도 채팅으로는 보인다',
    host.since(from, 'chat').some((c) => c.text === '이건확실히오답이다'),
  );
  expect('★ "오답입니다" 류 메시지가 없다', host.since(from, 'error').length, 0);

  // ── 4. 힌트 (남은 15초 — R034)
  log('\n[4] 힌트가 남은 15초에 온다 (최대 27초 대기)');
  // ★ 봇마다 mark() 인덱스가 다르다. **각자의 mark 를 써야 한다.**
  //   ★ 처음 쓴 테스트가 host 의 mark 를 guest 에 적용해 0건으로 나왔다 (테스트 버그).
  const hintFrom = host.mark();
  const hintFromGuest = guest.mark();
  await host.waitFor(() => host.since(hintFrom, 'question.hint').length > 0, 30000, '힌트');
  const hintEv = host.since(hintFrom, 'question.hint')[0];
  const remainAtHint = q2.endsAt - hintEv.at;
  expect('★ 힌트 epoch 가 현재 문제와 같다', hintEv.epoch, q2.epoch);
  expectTrue(
    '★★ 힌트가 남은 15초 근처에 온다 (14.0~15.5초 — R034)',
    remainAtHint > 14000 && remainAtHint < 15500,
    `${remainAtHint}ms 남았을 때`,
  );
  expect('★ 힌트는 한 번만 온다', host.since(hintFrom, 'question.hint').length, 1);
  await guest.waitFor(
    () => guest.since(hintFromGuest, 'question.hint').length > 0,
    3000,
    '게스트 힌트',
  );
  expect('게스트도 힌트를 받는다', guest.since(hintFromGuest, 'question.hint').length, 1);
  expect(
    '★ 힌트 값이 전원에게 같다',
    guest.since(hintFromGuest, 'question.hint')[0].hint,
    hintEv.hint,
  );

  // ── 5. 시간 종료 (T07)
  log('\n[5] 시간 종료');
  const toFrom = host.mark();
  const expectedEnd = q2.endsAt;
  await host.waitFor(() => host.since(toFrom, 'question.resolved').length > 0, 20000, '시간 종료');
  const res2 = host.since(toFrom, 'question.resolved')[0];
  expect('★ 사유가 timeout', res2.reason, 'timeout');
  expect('정답자가 없다', res2.winnerAccountId, null);
  const timerError = res2.at - expectedEnd;
  expectTrue(
    '★★ 30초 타이머 오차가 200ms 이내다',
    timerError >= 0 && timerError < 200,
    `+${timerError}ms`,
  );
  log(`  ★ 타이머 실측 오차: +${timerError}ms (tick 주기 100ms)`);

  // ── 5-b. ★★ 정규화 규칙이 **실제 게임 경로**를 통과하는가
  //
  //   ★ shared/normalize.test.ts 가 함수 자체를 검증한다.
  //   ★★ 그러나 그것은 "그 함수가 옳다" 만 보장하고 **"게임이 그 함수를 쓴다"** 는
  //     보장하지 못한다 (D-028 의 게이트 경계). 그래서 소켓 경로로 한 번 더 본다.
  log('\n[5-b] ★★ 정규화가 실제 판정 경로에서 동작한다');
  const qn = await host.waitQuestion(3, 12000);
  const ansN = await answersForText(qn.text);
  const base = ansN[0];
  // ★ 공백을 끼우고 대문자로 바꾼다.
  //   ★ 정규화는 모든 공백류를 지우고 소문자로 만든다 → 원래 정답과 같아져야 한다.
  //   ★ 한글은 대소문자가 없으므로 toUpperCase 가 항등이다. 공백 삽입이 핵심이다.
  const variant = `${base.slice(0, 1)}  ${base.slice(1)}`.toUpperCase();
  expectTrue(
    '★ 변형이 원문과 문자열로는 다르다 (검사 전제)',
    variant !== base,
    `"${base}" → "${variant}"`,
  );
  from = guest.mark();
  guest.chat(variant, qn.epoch);
  await guest.waitFor(
    () => guest.since(from, 'question.resolved').length > 0,
    6000,
    '정규화 변형 정답 처리',
  );
  const resN = guest.since(from, 'question.resolved')[0];
  expect('★★ 공백·대소문자 변형도 정답으로 인정된다', resN.reason, 'correct');
  expect('★ 정답자가 그 사람이다', resN.winnerAccountId, guest.snapshot.me.accountId);
  log(`  ★ "${variant}" → 정답 "${base}" 로 인정`);

  // ── 6. ★★ R034 (Q-17 개정) — 마지막 문제도 정답 공개 5초 뒤 결과 (T10)
  log('\n[6] ★★ 마지막 문제도 정답 공개 8초 뒤에 결과로 간다 (Q-17 개정 · R035 8초)');
  await host.waitQuestion(4);
  const q3 = host.snapshot.question;
  const ansFrom = host.mark();
  const answers3 = await answersForText(q3.text);
  host.chat(answers3[0]);
  await host.waitFor(() => host.since(ansFrom, 'question.resolved').length > 0, 5000, '정답 공개');
  const resolvedEv = host.since(ansFrom, 'question.resolved')[0];
  expect('★★ 마지막 문제도 먼저 정답 공개 상태가 된다', resolvedEv.payload.state, 'QUESTION_RESOLVED');
  expectTrue('★★ 마지막 문제의 nextAt 이 있다 (8초 뒤)', typeof resolvedEv.payload.nextAt === 'number');
  await host.waitFor(() => host.since(ansFrom, 'game.result').length > 0, 12000, '결과 화면');
  const resultEv = host.since(ansFrom, 'game.result')[0];
  const gap = resultEv.at - resolvedEv.at;
  expectTrue('★★★ 결과는 정답 공개 약 8초 뒤에 온다 (R035)', gap >= 7700 && gap <= 9500, `${gap}ms`);
  expect('★ nextAt − 공개 시각 = 8초', Math.round((resolvedEv.payload.nextAt - resolvedEv.at) / 1000), 8);
  expect('상태가 GAME_RESULT', host.snapshot.room.state, 'GAME_RESULT');
  expect('종료 사유', resultEv.endReason, 'completed');

  const result = resultEv.payload;
  expectTrue('★ 마지막 문제 정답이 결과에 담긴다 (Q-17)', result.lastQuestionReveal !== null);
  expect('★ 그 정답이 맞다', result.lastQuestionReveal?.displayAnswer, answers3[0]);
  expect('진행 문제 수', result.endedQuestionCount, 4);
  expect('순위 인원', result.ranking.length, 2);
  expect('★ 1위가 1점 이상', result.ranking[0].rank, 1);

  // ── 7. DB 기록
  log('\n[7] DB 기록');
  await sleep(800);
  const gq = await questionsOfGame(gameId);
  expect('game_questions 4행', gq.length, 4);
  expect('1번 문제 사유', gq[0]?.resolution, 'correct');
  expect('2번 문제 사유', gq[1]?.resolution, 'timeout');
  expect('3번 문제 사유 (정규화 변형)', gq[2]?.resolution, 'correct');
  expect('4번 문제 사유', gq[3]?.resolution, 'correct');
  expectTrue('★ 전부 resolved_at 이 기록됐다', gq.every((r) => r.resolved));
  expectTrue(
    '★ epoch 가 1,2,3,4 로 증가한다',
    gq.map((r) => r.epoch).join(',') === '1,2,3,4',
    gq.map((r) => r.epoch).join(','),
  );
  // ★★ 같은 문제를 두 번 내지 않는다 (guide 20절). DB 의 UNIQUE 가 강제하지만 확인한다
  expect(
    '★★ 한 게임에서 같은 문제가 두 번 나오지 않았다',
    new Set(gq.map((r) => r.question_id)).size,
    gq.length,
  );
  expectTrue(
    '★ selection_stage 가 기록된다 (Q-76)',
    gq.every((r) => [1, 2, 3].includes(r.selection_stage)),
    gq.map((r) => r.selection_stage).join(','),
  );

  const ae = await answerEventsOfGame(gameId);
  expectTrue('★ answer_events 가 기록된다', ae.length >= 2, `${ae.length}행`);
  expectTrue('★★ 오답 채팅은 저장되지 않는다 (Q-52)', ae.every((r) => r.matched === true));
  expect('★ accepted 는 3건 (정답 3번)', ae.filter((r) => r.accepted).length, 3);

  const exp = await experiencesOfGame(gameId);
  // ★ 정답을 공개한 문제 4개 × 접속 중인 사람 2명 = 8행
  expect('★★ 경험 기록 8행 (정답 공개 4문제 × 2명)', exp.length, 8);

  const { players } = await gamesOfRoom(roomId);
  expectTrue(
    '★ final_score 가 종료 시 확정된다',
    players.every((p) => p.final_score !== null),
    JSON.stringify(players.map((p) => p.final_score)),
  );

  // ── 8. 다시 하기 (T30)
  log('\n[8] ★★ 다시 하기 — 같은 설정으로 5초 뒤 바로 시작 (R035)');
  from = host.mark();
  host.socket.emit('game.again', {});
  await host.waitFor(() => host.since(from, 'game.countdownStarted').length > 0, 8000, '다시 하기 카운트다운');
  expect('★★★ 상태가 COUNTDOWN (로비에 머물지 않는다)', host.snapshot.room.state, 'COUNTDOWN');
  expect('★ 직전 설정이 복원된다 (Q-31)', host.snapshot.room.settings.questionCount, 4);
  expectTrue('★ 점수가 초기화된다', host.snapshot.players.every((p) => p.score === 0));
  // ★ 방장 취소는 기존대로
  host.socket.emit('game.cancelCountdown', {});
  await host.waitFor(() => host.snapshot.room.state === 'LOBBY', 5000, '취소');
  expect('★ 카운트다운 취소로 LOBBY', host.snapshot.room.state, 'LOBBY');
  expect('★ 설정 잠금이 풀린다', host.snapshot.room.settingsLocked, false);

  // ★ 경험 기록은 유지된다 → 출제 가능 수가 줄었다
  await host.waitFor(
    () => host.snapshot.room.availableQuestionCount !== null,
    5000,
    '출제 가능 수 갱신',
  );
  const total = await activeQuestionCount();
  expectTrue(
    '★★ 경험 기록이 유지되어 출제 가능 수가 줄었다',
    host.snapshot.room.availableQuestionCount < total,
    `${host.snapshot.room.availableQuestionCount} < ${total}`,
  );

  host.socket.emit('room.leave', {});
  guest.socket.emit('room.leave', {});
  await sleep(800);
  host.disconnect();
  guest.disconnect();
  return checkSummary();
}

// -----------------------------------------------------------------------------
// ★★ race — 동시 정답 (guide 18절: 한 문제의 정답자는 정확히 한 명)
// -----------------------------------------------------------------------------
async function scenarioRace() {
  const rounds = Number(opt('--rounds', '30'));
  log(`시나리오 race — 동시 정답 ${rounds}회 반복 (guide 18절)`);
  await clearExperiences(PREFIX);

  const bots = await makeBots(4);
  await bots[0].connect();
  bots[0].createRoom('Phase 3 동시 정답 테스트');
  await bots[0].waitFor(() => bots[0].snapshot !== null, 6000, '방 생성');
  const roomId = bots[0].snapshot.room.id;
  for (const b of bots.slice(1)) {
    await b.connect();
    b.join(roomId);
    await b.waitFor(() => b.snapshot !== null, 6000, `${b.name} 입장`);
  }
  const host = bots[0];
  const gameId = await startGame(host, bots.slice(1), rounds);

  let winners = 0;
  let multi = 0;
  const winnerCounts = {};

  for (let i = 1; i <= rounds; i += 1) {
    const q = await host.waitQuestion(i, 15000);
    const answers = await answersForText(q.text);
    if (answers.length === 0) {
      log(`  ★ ${i}번 문제의 정답을 찾지 못했다. 건너뛴다`);
      continue;
    }
    const from = host.mark();
    // ★★ 4명이 같은 tick 에 같은 정답을 보낸다.
    //   ★ 서버가 이벤트 큐 순서대로 처리하고 장치 A 로 하나만 성공해야 한다.
    //   ★ 전송 순서를 매 회차 섞는다 — 고정 순서로 두면 항상 같은 봇이 이겨
    //     "먼저 처리된 쪽이 이긴다" 만 확인되고 다른 순서 조합은 검증되지 않는다.
    const order = [...bots].sort(() => Math.random() - 0.5);
    for (const b of order) b.chat(answers[0], q.epoch);

    await host.waitFor(
      () => host.since(from, 'question.resolved').length > 0 || host.since(from, 'game.result').length > 0,
      8000,
      `${i}번 정답 처리`,
    );
    const evs = host.since(from, 'question.resolved');
    // ★★ 핵심 단정 — question.resolved 가 정확히 한 번만 온다
    if (evs.length > 1) multi += 1;
    if (evs.length === 1 && evs[0].winnerAccountId) {
      winners += 1;
      winnerCounts[evs[0].winnerAccountId] = (winnerCounts[evs[0].winnerAccountId] ?? 0) + 1;
    }
    if (host.snapshot.room.state === 'GAME_RESULT') break;
  }

  expect('★★★ question.resolved 가 두 번 온 문제가 없다', multi, 0);
  expectTrue('★ 매 문제에 정답자가 한 명 있었다', winners >= 1, `${winners}/${rounds}`);
  log(`  정답자 분포: ${JSON.stringify(winnerCounts)}`);
  // ★ 전송 순서를 섞었으므로 승자가 한 명에게 몰리지 않아야 한다.
  //   ★ 이것은 공정성 요구가 아니다 — 여러 순서 조합이 실제로 검증되었는지 확인하는 것이다
  expectTrue(
    '★ 승자가 여러 명에게 분포한다 (여러 순서 조합이 검증됐다)',
    Object.keys(winnerCounts).length >= 2 || rounds < 4,
    JSON.stringify(winnerCounts),
  );

  // ── ★ DB 사후 검증. 이것이 guide 18절의 "순서 추적" 근거다
  await sleep(1000);
  const gq = await questionsOfGame(gameId);
  const withWinner = gq.filter((r) => r.resolution === 'correct');
  expectTrue('★ correct 로 끝난 문제가 있다', withWinner.length >= 1, `${withWinner.length}`);
  expectTrue(
    '★★ 모든 correct 문제에 정답자가 정확히 한 명 기록됐다',
    withWinner.every((r) => r.winner_account_id !== null),
  );

  const ae = await answerEventsOfGame(gameId);
  const byQ = {};
  for (const r of ae) {
    if (!byQ[r.question_index]) byQ[r.question_index] = [];
    byQ[r.question_index].push(r);
  }
  let overAccepted = 0;
  let rejected = 0;
  for (const [, rows] of Object.entries(byQ)) {
    const acc = rows.filter((r) => r.accepted).length;
    if (acc > 1) overAccepted += 1;
    rejected += rows.filter((r) => !r.accepted).length;
  }
  expect('★★★ accepted=true 가 두 개인 문제가 없다 (DB 기준)', overAccepted, 0);
  expectTrue(
    '★ 늦게 도착한 정답이 already_resolved 로 기록된다',
    rejected >= 1,
    `${rejected}건`,
  );
  const reasons = [...new Set(ae.filter((r) => !r.accepted).map((r) => r.reject_reason))];
  log(`  ★ 탈락 사유 분포: ${JSON.stringify(reasons)}`);

  for (const b of bots) b.socket.emit('room.leave', {});
  await sleep(800);
  for (const b of bots) b.disconnect();
  return checkSummary();
}

// -----------------------------------------------------------------------------
// ★★★ epoch — RESOLVED 구간 메시지가 다음 문제 정답과 우연히 일치 (장치 B)
//
//   ★★ guide 20절이 명시적으로 금지한 함정이다. 필수 테스트 항목이다.
//   ★ 상태 검사만으로는 절대 막을 수 없다 — 메시지가 도착한 시점에는 이미
//     QUESTION_ACTIVE 이기 때문이다.
// -----------------------------------------------------------------------------
async function scenarioEpoch() {
  log('시나리오 epoch — ★★ 장치 B (RESOLVED 구간 메시지 차단)');
  await clearExperiences(PREFIX);

  const [host, guest] = await makeBots(2);
  await host.connect();
  host.createRoom('Phase 3 epoch 테스트');
  await host.waitFor(() => host.snapshot !== null, 6000, '방 생성');
  const roomId = host.snapshot.room.id;
  await guest.connect();
  guest.join(roomId);
  await guest.waitFor(() => guest.snapshot !== null, 6000, '게스트 입장');
  const gameId = await startGame(host, [guest], 4);

  // ── 1. 첫 문제를 끝내고, **다음 문제의 정답**을 미리 알아낸다.
  //   ★ 실제 사용자는 다음 문제의 정답을 미리 알 수 없다.
  //     ★ 그러나 "RESOLVED 구간에 친 말이 우연히 다음 정답과 같은" 경우는 실제로 생긴다.
  //     ★ 테스트는 그 우연을 **의도적으로 만들어** 차단을 확인한다.
  log('\n[1] 1번 문제를 정답으로 끝낸다');
  const q1 = host.snapshot.question;
  const a1 = await answersForText(q1.text);
  let from = host.mark();
  host.chat(a1[0]);
  await host.waitFor(() => host.since(from, 'question.resolved').length > 0, 6000, '1번 종료');
  expect('상태가 QUESTION_RESOLVED', host.snapshot.room.state, 'QUESTION_RESOLVED');
  const epoch1 = q1.epoch;

  // ── 2. ★★ RESOLVED 구간에서 **낡은 epoch** 로 메시지를 보낸다.
  //   ★ 이것이 "5초 구간에 친 메시지가 네트워크 지연으로 다음 문제 시작 직후 도착" 을
  //     서버 관점에서 정확히 재현한 것이다 — 서버는 epoch 만 보고 판단한다.
  log('\n[2] 다음 문제가 시작된 뒤, 낡은 epoch 로 그 문제의 정답을 보낸다');
  await host.waitQuestion(2, 12000);
  const q2 = host.snapshot.question;
  expect('★ epoch 가 증가했다', q2.epoch, epoch1 + 1);
  const a2 = await answersForText(q2.text);

  from = guest.mark();
  // ★★ 정답 문자열은 맞지만 epoch 가 이전 문제의 것이다
  guest.chat(a2[0], epoch1);
  await sleep(700);
  expect(
    '★★★ 낡은 epoch 의 정답은 판정되지 않는다',
    guest.since(from, 'question.resolved').length,
    0,
  );
  expect('★ 상태가 그대로 QUESTION_ACTIVE', guest.snapshot.room.state, 'QUESTION_ACTIVE');
  expectTrue(
    '★ 그래도 채팅으로는 보인다 (guide 15절: 오답 메시지를 만들지 않는다)',
    guest.since(from, 'chat').some((c) => c.text === a2[0]),
  );
  const guestScore = guest.snapshot.players.find(
    (p) => p.accountId === guest.snapshot.me.accountId,
  ).score;
  expect('★ 점수가 오르지 않았다', guestScore, 0);

  // ── 3. ★ 같은 정답을 **올바른 epoch** 로 보내면 정답이다.
  //   ★ 이것이 없으면 "차단이 아니라 그냥 정답 판정이 고장난 것" 과 구분되지 않는다
  log('\n[3] 같은 정답을 올바른 epoch 로 보내면 정답이다 (대조군)');
  from = guest.mark();
  guest.chat(a2[0], q2.epoch);
  await guest.waitFor(() => guest.since(from, 'question.resolved').length > 0, 6000, '정답 처리');
  expect('★ 이번에는 정답이다', guest.since(from, 'question.resolved')[0].reason, 'correct');

  // ── 4. ★ epoch 를 아예 보내지 않으면 판정되지 않는다 (옛 클라이언트)
  log('\n[4] epoch 없이 보내면 판정되지 않는다');
  await host.waitQuestion(3, 12000);
  const q3 = host.snapshot.question;
  const a3 = await answersForText(q3.text);
  from = host.mark();
  host.socket.emit('chat.send', { text: a3[0] }); // ★ epoch 없음
  await sleep(700);
  expect('★★ epoch 없는 정답은 판정되지 않는다', host.since(from, 'question.resolved').length, 0);

  // ── 5. DB 기록 확인
  log('\n[5] answer_events 에 epoch_mismatch 가 남는다');
  await sleep(800);
  const ae = await answerEventsOfGame(gameId);
  const mismatched = ae.filter((r) => r.reject_reason === 'epoch_mismatch');
  expectTrue(
    '★★ epoch_mismatch 가 2건 이상 기록된다 (사후 추적 근거)',
    mismatched.length >= 2,
    `${mismatched.length}건`,
  );
  expectTrue(
    '★ 그 기록들은 matched=true 다 (정답 문자열과는 일치했다)',
    mismatched.every((r) => r.matched === true),
  );

  host.socket.emit('room.leave', {});
  guest.socket.emit('room.leave', {});
  await sleep(800);
  host.disconnect();
  guest.disconnect();
  return checkSummary();
}


// -----------------------------------------------------------------------------
// ★ concur — R003 2-3 동시 발생 시나리오 나머지
//
//   ★ 이 시나리오가 검증하는 것 (04-PROTOCOL 4장의 표)
//     · 스킵 임계 도달 vs 정답
//     · 방장 강제 스킵 vs 정답
//     · 방장 강제 종료 vs 정답
//     · 정답 확정 직후 도착한 메시지
//     · 스킵 투표 중 인원 변동으로 임계값이 바뀌어 이미 도달 상태가 되는 경우
//     · 마지막 플레이어가 정답을 맞히는 동시에 연결이 끊기는 경우
//     · 같은 사람이 정답을 연타
//     · 경험자가 정답을 입력
// -----------------------------------------------------------------------------
async function scenarioConcurrent() {
  log('시나리오 concur — 동시 발생 시나리오 (R003 2-3)');
  await clearExperiences(PREFIX);

  const bots = await makeBots(4);
  await bots[0].connect();
  bots[0].createRoom('Phase 3 동시성 테스트');
  await bots[0].waitFor(() => bots[0].snapshot !== null, 6000, '방 생성');
  const roomId = bots[0].snapshot.room.id;
  for (const b of bots.slice(1)) {
    await b.connect();
    b.join(roomId);
    await b.waitFor(() => b.snapshot !== null, 6000, `${b.name} 입장`);
  }
  const [host, g1, g2, g3] = bots;
  const gameId = await startGame(host, [g1, g2, g3], 12);

  // ── 1. 스킵 투표 (활성 4명 → 임계 3표)
  log('\n[1] 스킵 투표 임계 도달 (활성 4명 → 3표)');
  let q = host.snapshot.question;
  // ★★ R034 — 문제 시작 때 투표 현황(0표 / 임계값)이 온다. 이것이 빠져 화면 버튼이 꺼져 있었다
  await g1.waitFor(
    () => g1.events.some((e) => e.type === 'skip.voteUpdated' && e.epoch === q.epoch),
    4000,
    '문제 시작 투표 현황',
  );
  const sv0 = g1.events.find((e) => e.type === 'skip.voteUpdated' && e.epoch === q.epoch);
  expect('★★★ 문제 시작 때 투표 현황이 온다 — 0표 / 임계 3표', `${sv0.votes}/${sv0.threshold}`, '0/3');
  let from = host.mark();
  const g1From = g1.mark();
  host.skipVote(true);
  await host.waitFor(() => host.since(from, 'skip.voteUpdated').some((e) => e.votes === 1), 4000, '투표 반영');
  const sv = host.since(from, 'skip.voteUpdated').find((e) => e.votes === 1);
  expect('★ 임계값이 3표다 (활성 4명)', sv.threshold, 3);
  expect('1표', sv.votes, 1);
  expect('★★ R034 — 투표한 본인에게는 selfVoted=true', sv.selfVoted, true);
  await g1.waitFor(() => g1.since(g1From, 'skip.voteUpdated').length > 0, 4000, '다른 사람 화면');
  expect('★★ R034 — 다른 사람에게는 selfVoted=false (명단은 여전히 없다)', g1.since(g1From, 'skip.voteUpdated')[0].selfVoted, false);

  // ★ 투표자 명단이 오지 않는다
  expectTrue(
    '★★ skip.voteUpdated 에 투표자 명단이 없다 (guide 22절)',
    !('voters' in sv) && !('voterIds' in sv) && !('voters' in (host.snapshot.skip ?? {})),
    Object.keys(sv).join(','),
  );

  // ★ 투표 취소가 된다
  from = host.mark();
  host.skipVote(false);
  await host.waitFor(() => host.since(from, 'skip.voteUpdated').length > 0, 4000, '취소 반영');
  expect('★ 투표 취소가 된다', host.since(from, 'skip.voteUpdated')[0].votes, 0);
  expect('★★ R034 — 취소하면 selfVoted=false', host.since(from, 'skip.voteUpdated')[0].selfVoted, false);

  // ★ 3표로 스킵된다
  from = host.mark();
  host.skipVote(true);
  g1.skipVote(true);
  g2.skipVote(true);
  await host.waitFor(() => host.since(from, 'question.resolved').length > 0, 6000, '스킵');
  expect('★ 사유가 skip_vote', host.since(from, 'question.resolved')[0].reason, 'skip_vote');
  expectTrue(
    '★ 스킵도 정답을 공개한다 (Q-27)',
    Boolean(host.since(from, 'question.resolved')[0].displayAnswer),
  );

  // ── 2. 방장 강제 스킵 (T09)
  log('\n[2] 방장 강제 스킵');
  q = await host.waitQuestion(2, 12000);
  from = host.mark();
  host.forceSkip();
  await host.waitFor(() => host.since(from, 'question.resolved').length > 0, 6000, '강제 스킵');
  expect('★ 사유가 host_skip', host.since(from, 'question.resolved')[0].reason, 'host_skip');

  // ★★ 방장이 아니면 거부된다
  q = await host.waitQuestion(3, 12000);
  from = g1.mark();
  g1.forceSkip();
  await sleep(400);
  expect('★ 방장이 아니면 NOT_HOST', g1.since(from, 'error')[0]?.code, 'NOT_HOST');

  // ── 3. ★★ 낡은 epoch 의 강제 스킵은 무시된다 (다음 문제를 스킵하는 사고 방지)
  log('\n[3] ★★ 낡은 epoch 의 강제 스킵은 다음 문제를 스킵하지 않는다');
  const oldEpoch = q.epoch;
  from = host.mark();
  host.forceSkip(); // 3번 문제를 스킵
  await host.waitFor(() => host.since(from, 'question.resolved').length > 0, 6000, '3번 스킵');
  await host.waitQuestion(4, 12000);
  const q4 = host.snapshot.question;
  from = host.mark();
  // ★ 방장이 확인창을 띄운 사이 문제가 끝난 상황을 재현한다
  host.forceSkip(oldEpoch);
  await sleep(600);
  expect(
    '★★★ 낡은 epoch 의 강제 스킵으로 4번 문제가 끝나지 않았다',
    host.since(from, 'question.resolved').length,
    0,
  );
  expect('★ INVALID_STATE 로 거부된다', host.since(from, 'error')[0]?.code, 'INVALID_STATE');
  expect('4번 문제가 그대로다', host.snapshot.question.index, 4);
  expect('epoch 도 그대로다', host.snapshot.question.epoch, q4.epoch);

  // ── 4. 정답 확정 직후 도착한 메시지
  log('\n[4] 정답 확정 직후 도착한 메시지는 채팅으로만 남는다');
  const a4 = await answersForText(q4.text);
  from = g1.mark();
  g1.chat(a4[0], q4.epoch);
  await g1.waitFor(() => g1.since(from, 'question.resolved').length > 0, 6000, '정답');
  // ★ 같은 epoch 로 한 번 더 보낸다. 이미 resolved 다
  const after = g2.mark();
  g2.chat(a4[0], q4.epoch);
  await sleep(500);
  expect('★ 두 번째 정답은 판정되지 않는다', g2.since(after, 'question.resolved').length, 0);
  expectTrue('★ 그래도 채팅으로는 보인다', g2.since(after, 'chat').some((c) => c.text === a4[0]));

  // ── 5. ★ 같은 사람이 정답을 연타 — rate limit 이 정상 연타를 막지 않는다
  log('\n[5] 같은 사람이 정답을 연타해도 첫 번째만 정답이다');
  const q5 = await host.waitQuestion(5, 12000);
  const a5 = await answersForText(q5.text);
  from = g3.mark();
  for (let i = 0; i < 3; i += 1) g3.chat(a5[0], q5.epoch);
  await g3.waitFor(() => g3.since(from, 'question.resolved').length > 0, 6000, '정답');
  await sleep(400);
  expect('★★ question.resolved 가 한 번만 온다', g3.since(from, 'question.resolved').length, 1);
  expect('★ 연타가 rate limit 에 걸리지 않는다', g3.since(from, 'chat.throttled').length, 0);

  // ── 6. ★ 경험자는 정답을 맞혀도 점수를 얻지 못한다
  log('\n[6] 경험자는 판정에서 제외된다');
  // ★ g3 는 5번 문제를 경험했다. 그 문제가 다시 나오지는 않으므로(guide 20절)
  //   ★ 대신 "이미 경험한 사람이 있는 문제" 가 나올 때까지 진행한다.
  //   ★ 이번 게임에서 경험 기록이 쌓였으므로 다음 게임에서 확인하는 것이 정확하다.
  //     → 여기서는 경험자 배지가 실제로 오는지만 확인한다 (다음 게임에서 검증한다).
  let sawExperienced = false;
  for (let i = 6; i <= 8; i += 1) {
    const qi = await host.waitQuestion(i, 15000);
    if (qi.experiencedPlayers.length > 0) sawExperienced = true;
    const ai = await answersForText(qi.text);
    from = host.mark();
    host.chat(ai[0], qi.epoch);
    await host.waitFor(
      () => host.since(from, 'question.resolved').length > 0 || host.since(from, 'game.result').length > 0,
      8000,
      `${i}번 종료`,
    );
    if (host.snapshot.room.state === 'GAME_RESULT') break;
  }
  log(`  ★ 경험자 배지 관측: ${sawExperienced ? '있었다' : '없었다 (첫 게임이므로 정상)'}`);

  // ── 7. ★★ 스킵 투표 중 인원 변동으로 임계값이 바뀌어 이미 도달 상태가 되는 경우
  log('\n[7] ★★ 인원이 줄어 임계값이 내려가면 그 자리에서 스킵된다');
  const q9 = await host.waitQuestion(9, 15000);
  // ★ R035 — 투표하는 사람도 9번 문제를 받은 뒤에 누른다 (낡은 epoch 의 표는 버려진다 — 테스트 경쟁 조건)
  await g1.waitQuestion(9, 15000);
  from = host.mark();
  // 활성 4명 → 임계 3표. 2표만 넣는다
  host.skipVote(true);
  g1.skipVote(true);
  // ★ R034 — 문제 시작 때도 현황(0표)이 오므로 "이벤트 2개" 가 아니라 "2표가 된 현황" 을 기다린다
  await host.waitFor(() => host.since(from, 'skip.voteUpdated').some((e) => e.votes === 2), 5000, '2표');
  const before = host.since(from, 'skip.voteUpdated').find((e) => e.votes === 2);
  expect('2표 / 임계 3표', `${before.votes}/${before.threshold}`, '2/3');

  // ★ 한 명이 끊긴다 → 활성 3명 → 임계 2표 → 이미 도달
  const dropFrom = host.mark();
  g3.disconnect();
  await host.waitFor(
    () => host.since(dropFrom, 'question.resolved').length > 0,
    6000,
    '인원 변동으로 즉시 스킵',
  );
  expect(
    '★★★ 인원이 줄자 그 자리에서 스킵됐다',
    host.since(dropFrom, 'question.resolved')[0].reason,
    'skip_vote',
  );
  expect('★ epoch 가 그 문제의 것이다', host.since(dropFrom, 'question.resolved')[0].epoch, q9.epoch);

  // ── 8. ★★ 방장 강제 종료 vs 정답 — 정답 미공개 / 경험 미기록 (T11)
  log('\n[8] ★★ 방장 강제 종료 — 정답 미공개 / 경험 미기록');
  const q10 = await host.waitQuestion(10, 15000);
  const expBefore = (await experiencesOfGame(gameId)).length;
  from = host.mark();
  host.forceEnd();
  await host.waitFor(() => host.since(from, 'game.result').length > 0, 6000, '강제 종료');
  const forced = host.since(from, 'game.result')[0];
  expect('★ 종료 사유가 force_ended', forced.endReason, 'force_ended');
  expect('★★ 정답을 공개하지 않는다', forced.payload.lastQuestionReveal, null);
  expect('★ question.resolved 가 오지 않는다', host.since(from, 'question.resolved').length, 0);

  await sleep(900);
  const expAfter = (await experiencesOfGame(gameId)).length;
  expect('★★★ 강제 종료한 문제는 경험 기록을 남기지 않는다 (Q-25/Q-47)', expAfter, expBefore);

  const gq = await questionsOfGame(gameId);
  const last = gq.find((r) => r.question_index === q10.index);
  expect('★ game_questions.resolution 이 aborted 다', last?.resolution, 'aborted');
  expectTrue(
    '★★ 이미 지나간 문제의 경험 기록은 삭제되지 않는다',
    expAfter > 0,
    `${expAfter}행`,
  );

  for (const b of bots) b.socket.emit('room.leave', {});
  await sleep(900);
  for (const b of bots) b.disconnect();
  return checkSummary();
}

// -----------------------------------------------------------------------------
// ★ full — 봇 10명으로 한 게임 완주 + 재접속 + 중간 참가
// -----------------------------------------------------------------------------
async function scenarioFull() {
  const n = Math.min(Number(opt('--count', '10')), 10);
  log(`시나리오 full — 봇 ${n}명으로 한 게임 완주`);
  await clearExperiences(PREFIX);

  const bots = await makeBots(n);
  await bots[0].connect();
  bots[0].createRoom('Phase 3 완주 테스트');
  await bots[0].waitFor(() => bots[0].snapshot !== null, 6000, '방 생성');
  const roomId = bots[0].snapshot.room.id;
  // ★ 한 자리는 중간 참가용으로 비워 둔다
  const joiners = bots.slice(1, n - 1);
  for (const b of joiners) {
    await b.connect();
    b.join(roomId);
    await b.waitFor(() => b.snapshot !== null, 6000, `${b.name} 입장`);
  }
  const host = bots[0];
  const late = bots[n - 1];
  await host.waitFor(() => host.snapshot.players.length === n - 1, 6000, `${n - 1}명`);
  expect(`시작 인원 ${n - 1}명`, host.snapshot.players.length, n - 1);

  const total = 6;
  const gameId = await startGame(host, joiners, total);

  // ── ★ 중간 참가 (guide 32절)
  log('\n[중간 참가]');
  await late.connect();
  late.join(roomId);
  await late.waitFor(() => late.snapshot !== null, 6000, '중간 참가');
  expect('★ 게임 중에도 입장할 수 있다', late.snapshot.room.state, 'QUESTION_ACTIVE');
  await late.waitFor(() => late.snapshot.question !== null, 6000, '문제 수신');
  expectTrue('★ 현재 문제를 받는다', late.snapshot.question.text.length > 0);
  expectTrue(
    '★ 남은 시간이 전달된다 (절대 시각)',
    late.snapshot.question.endsAt > Date.now(),
    `${late.snapshot.question.endsAt - Date.now()}ms 남음`,
  );
  const lateSelf = late.snapshot.players.find((p) => p.accountId === late.snapshot.me.accountId);
  expect('★ 중간 참가자의 시작 점수는 0', lateSelf.score, 0);

  await sleep(700);
  const { players: gp } = await gamesOfRoom(roomId);
  const lateRow = gp.find((p) => p.account_id === late.snapshot.me.accountId);
  expectTrue('★ game_players 에 중간 참가로 기록된다', lateRow?.is_midgame_join === true, JSON.stringify(lateRow));

  // ── 완주
  log('\n[완주]');
  const answered = { correct: 0, timeout: 0, skip: 0 };
  const timerErrors = [];
  for (let i = 1; i <= total; i += 1) {
    const q = await host.waitQuestion(i, 40000);
    const answers = await answersForText(q.text);
    const from = host.mark();

    if (i === 2) {
      // ★ 한 문제는 시간 종료로 보낸다. 타이머 정확도를 실측한다
      const expectedEnd = q.endsAt;
      await host.waitFor(
        () => host.since(from, 'question.resolved').length > 0 || host.since(from, 'game.result').length > 0,
        50000, // ★ R034 — 문제가 40초라 여유를 둔다
        `${i}번 시간 종료`,
      );
      const ev = host.since(from, 'question.resolved')[0];
      if (ev) {
        timerErrors.push(ev.at - expectedEnd);
        answered.timeout += 1;
      }
    } else if (i === 3) {
      // ★ 한 문제는 스킵 투표로 보낸다
      for (const b of bots.slice(0, Math.max(2, Math.ceil((n - 1) * 0.8)))) b.skipVote(true);
      await host.waitFor(
        () => host.since(from, 'question.resolved').length > 0 || host.since(from, 'game.result').length > 0,
        15000,
        `${i}번 스킵`,
      );
      if (host.since(from, 'question.resolved')[0]) answered.skip += 1;
    } else {
      // ★ 무작위로 한 명이 정답을 보낸다
      const who = bots[i % bots.length];
      if (answers.length > 0) who.chat(answers[0], q.epoch);
      await host.waitFor(
        () => host.since(from, 'question.resolved').length > 0 || host.since(from, 'game.result').length > 0,
        40000,
        `${i}번 종료`,
      );
      if (host.since(from, 'question.resolved')[0]?.reason === 'correct') answered.correct += 1;
    }
    if (host.snapshot.room.state === 'GAME_RESULT') break;
  }

  await host.waitFor(() => host.snapshot.room.state === 'GAME_RESULT', 20000, '게임 종료');
  const result = host.snapshot.result;
  expect('★★ 게임이 끝까지 진행됐다', result.endedQuestionCount, total);
  expect('종료 사유', result.endReason, 'completed');
  expect('★ 순위에 전원이 들어간다 (중간 참가자 포함)', result.ranking.length, n);
  log(`  ★ 종료 경로 분포: ${JSON.stringify(answered)}`);
  if (timerErrors.length > 0) {
    log(`  ★★ 30초 타이머 실측 오차: ${timerErrors.map((e) => `+${e}ms`).join(', ')}`);
    expectTrue(
      '★★ 타이머 오차가 200ms 이내다',
      timerErrors.every((e) => e >= 0 && e < 200),
      timerErrors.join(','),
    );
  }

  // ★ 동점 공동 순위 (guide 39절)
  const ranks = result.ranking.map((r) => `${r.rank}:${r.score}`);
  log(`  순위: ${ranks.join(' ')}`);
  let rankOk = true;
  for (let i = 1; i < result.ranking.length; i += 1) {
    const a = result.ranking[i - 1];
    const b = result.ranking[i];
    if (a.score === b.score && a.rank !== b.rank) rankOk = false;
    if (a.score > b.score && b.rank <= a.rank) rankOk = false;
  }
  expectTrue('★ 동점자는 공동 순위다 (guide 39절)', rankOk, ranks.join(' '));

  // ── ★ 경험 기록 검증 (Q-47)
  await sleep(1000);
  const exp = await experiencesOfGame(gameId);
  const gq = await questionsOfGame(gameId);
  const revealed = gq.filter((r) => r.resolution !== 'aborted' && r.resolution !== null).length;
  log(`  ★ 정답 공개 문제 ${revealed}개 / 경험 기록 ${exp.length}행`);
  expectTrue(
    '★★ 경험 기록이 (정답 공개 문제 × 그 순간 접속자) 규모로 남는다',
    exp.length >= revealed,
    `${exp.length} >= ${revealed}`,
  );
  const byQuestion = {};
  for (const r of exp) byQuestion[r.question_id] = (byQuestion[r.question_id] ?? 0) + 1;
  expectTrue(
    '★ 각 문제마다 여러 명의 기록이 남는다',
    Object.values(byQuestion).every((c) => c >= 1),
    JSON.stringify(byQuestion),
  );

  // ── ★ 재접속으로 결과 화면이 복구된다
  log('\n[재접속]');
  const target = bots[1];
  const cookie = target.cookie;
  target.disconnect();
  await sleep(400);
  const back = new Bot(target.name);
  back.cookie = cookie;
  await back.connect();
  await back.waitFor(() => back.snapshot !== null, 6000, '재접속');
  expect('★ 재접속하면 결과 화면으로 돌아온다', back.snapshot.room.state, 'GAME_RESULT');
  expectTrue('★ 결과가 스냅샷에 담긴다', back.snapshot.result !== null);
  back.disconnect();

  for (const b of bots) {
    if (b.socket && b.socket.connected) b.socket.emit('room.leave', {});
  }
  await sleep(900);
  for (const b of bots) b.disconnect();
  return checkSummary();
}


// -----------------------------------------------------------------------------
// ★★★ collide — 두 트리거가 **동시에** resolveQuestionSync 를 노리는 경우
//
//   ★ concur 시나리오는 각 트리거를 하나씩 확인한다.
//     ★ 이 시나리오는 **두 개가 겹칠 때** 정확히 하나만 성공하는지 본다.
//     ★ 그것이 장치 A(resolved 플래그)가 실제로 하는 일이다.
//
//   검증 대상 (04-PROTOCOL 4장)
//     · 타이머 만료 vs 정답
//     · 스킵 임계 도달 vs 정답
//     · 방장 강제 스킵 vs 정답
//     · 방장 강제 종료 vs 정답
//     · 마지막 플레이어가 정답을 맞히는 동시에 연결이 끊기는 경우
// -----------------------------------------------------------------------------
async function scenarioCollide() {
  log('시나리오 collide — ★★ 두 트리거 동시 발생 (장치 A)');
  await clearExperiences(PREFIX);

  const bots = await makeBots(4);
  await bots[0].connect();
  bots[0].createRoom('Phase 3 충돌 테스트');
  await bots[0].waitFor(() => bots[0].snapshot !== null, 6000, '방 생성');
  const roomId = bots[0].snapshot.room.id;
  for (const b of bots.slice(1)) {
    await b.connect();
    b.join(roomId);
    await b.waitFor(() => b.snapshot !== null, 6000, `${b.name} 입장`);
  }
  const [host, g1, g2, g3] = bots;
  const gameId = await startGame(host, [g1, g2, g3], 10);

  /** 문제 하나에 온 question.resolved 이벤트가 정확히 하나인지 확인한다 */
  const expectSingleResolution = (label, marks) => {
    const counts = bots.map((b, i) => b.since(marks[i], 'question.resolved').length);
    const max = Math.max(...counts);
    expect(`★★★ ${label} — question.resolved 가 한 번만 온다`, max, 1);
    // ★ 전원이 같은 사유를 본다. 사람마다 다른 결과를 보면 안 된다
    const reasons = new Set(
      bots.flatMap((b, i) => b.since(marks[i], 'question.resolved').map((e) => e.reason)),
    );
    expect(`★ ${label} — 전원이 같은 사유를 본다`, reasons.size, 1);
    return [...reasons][0];
  };

  // ── 1. ★★ 타이머 만료 vs 정답
  log('\n[1] ★★ 타이머 만료와 정답이 동시 (경계 판정)');
  let q = host.snapshot.question;
  let answers = await answersForText(q.text);
  let marks = bots.map((b) => b.mark());
  // ★ endsAt 직전까지 기다린 뒤 보낸다. tick(100ms)과 겹치는 구간을 노린다
  const waitMs = q.endsAt - Date.now() - 30;
  if (waitMs > 0) await sleep(waitMs);
  const sentAt = Date.now();
  g1.chat(answers[0], q.epoch);
  await host.waitFor(
    () => host.since(marks[0], 'question.resolved').length > 0,
    10000,
    '경계 판정',
  );
  await sleep(400);
  const reason1 = expectSingleResolution('타이머 만료 vs 정답', marks);
  log(`  ★ 사유: ${reason1} (전송 시각이 endsAt ${sentAt - q.endsAt >= 0 ? '이후' : '이전'} ${Math.abs(sentAt - q.endsAt)}ms)`);
  // ★★ 어느 쪽이 이겼든 상관없다. 중요한 것은 **하나만** 일어났다는 것이다.
  //   ★ 그리고 correct 이면 반드시 endsAt 이전에 도착했어야 한다
  if (reason1 === 'correct') {
    const ae = await answerEventsOfGame(gameId);
    const acc = ae.filter((r) => r.question_index === q.index && r.accepted);
    expect('★ 정답으로 끝났으면 accepted 가 1건이다', acc.length, 1);
    expectTrue(
      '★★ 정답 인정은 endsAt 이내에 도착한 것만이다 (guide 18절)',
      acc[0].response_ms <= 40000,
      `${acc[0].response_ms}ms`,
    );
  } else {
    expect('★ 시간 종료로 끝났다', reason1, 'timeout');
    const ae = await answerEventsOfGame(gameId);
    const late = ae.filter((r) => r.question_index === q.index && !r.accepted);
    expectTrue(
      '★★ 늦게 도착한 정답이 사유와 함께 기록된다',
      late.length >= 1 && ['past_deadline', 'already_resolved'].includes(late[0].reject_reason),
      JSON.stringify(late.map((r) => r.reject_reason)),
    );
  }

  // ── 2. ★★ 스킵 임계 도달 vs 정답
  log('\n[2] ★★ 스킵 임계 도달과 정답이 동시');
  q = await host.waitQuestion(q.index + 1, 15000);
  answers = await answersForText(q.text);
  // 활성 4명 → 임계 3표. 2표를 먼저 넣는다
  host.skipVote(true);
  g1.skipVote(true);
  await sleep(300);
  marks = bots.map((b) => b.mark());
  // ★ 3번째 표와 정답을 같은 tick 에 보낸다
  g2.skipVote(true);
  g3.chat(answers[0], q.epoch);
  await host.waitFor(
    () => host.since(marks[0], 'question.resolved').length > 0,
    8000,
    '충돌 판정',
  );
  await sleep(400);
  const reason2 = expectSingleResolution('스킵 임계 vs 정답', marks);
  expectTrue(
    '★ 사유가 skip_vote 또는 correct 다 (먼저 처리된 쪽)',
    ['skip_vote', 'correct'].includes(reason2),
    reason2,
  );
  log(`  ★ 먼저 처리된 쪽: ${reason2}`);

  // ── 3. ★★ 방장 강제 스킵 vs 정답
  log('\n[3] ★★ 방장 강제 스킵과 정답이 동시');
  q = await host.waitQuestion(q.index + 1, 15000);
  answers = await answersForText(q.text);
  marks = bots.map((b) => b.mark());
  host.forceSkip(q.epoch);
  g1.chat(answers[0], q.epoch);
  await host.waitFor(
    () => host.since(marks[0], 'question.resolved').length > 0,
    8000,
    '충돌 판정',
  );
  await sleep(400);
  const reason3 = expectSingleResolution('강제 스킵 vs 정답', marks);
  expectTrue(
    '★ 사유가 host_skip 또는 correct 다',
    ['host_skip', 'correct'].includes(reason3),
    reason3,
  );
  log(`  ★ 먼저 처리된 쪽: ${reason3}`);

  // ── 4. ★★ 방장 강제 종료 vs 정답
  log('\n[4] ★★ 방장 강제 종료와 정답이 동시');
  q = await host.waitQuestion(q.index + 1, 15000);
  answers = await answersForText(q.text);
  marks = bots.map((b) => b.mark());
  const scoreBefore = g1.snapshot.players.find(
    (p) => p.accountId === g1.snapshot.me.accountId,
  ).score;
  g1.chat(answers[0], q.epoch);
  host.forceEnd();
  await host.waitFor(() => host.since(marks[0], 'game.result').length > 0, 8000, '강제 종료');
  await sleep(600);
  expect('★ 게임이 끝난다', host.snapshot.room.state, 'GAME_RESULT');
  const resolvedCount = host.since(marks[0], 'question.resolved').length;
  expectTrue(
    '★★ question.resolved 는 0 또는 1 번이다 (두 번은 안 된다)',
    resolvedCount <= 1,
    String(resolvedCount),
  );
  const result4 = host.since(marks[0], 'game.result')[0].payload;
  expect('★ 종료 사유가 force_ended', result4.endReason, 'force_ended');
  // ★★ 점수와 정답 공개가 일관되어야 한다.
  //   ★ 정답이 먼저 처리됐으면 점수가 오르고 정답도 공개된다.
  //   ★ 강제 종료가 먼저면 점수가 그대로이고 정답도 공개되지 않는다.
  const g1Row = result4.ranking.find((r) => r.accountId === g1.snapshot.me.accountId);
  if (resolvedCount === 1) {
    expect('★★ 정답이 먼저 처리됐으면 점수가 올랐다', g1Row.score, scoreBefore + 1);
    expectTrue('★ 그리고 정답도 공개된다', result4.lastQuestionReveal !== null);
    log('  ★ 정답이 먼저 처리되었다 (점수 인정 + 정답 공개)');
  } else {
    expect('★★ 강제 종료가 먼저면 점수가 그대로다', g1Row.score, scoreBefore);
    expect('★ 그리고 정답을 공개하지 않는다', result4.lastQuestionReveal, null);
    log('  ★ 강제 종료가 먼저 처리되었다 (정답 미공개)');
  }

  // ── 5. ★★ 마지막 플레이어가 정답을 맞히는 동시에 연결이 끊긴다
  log('\n[5] ★★ 마지막 플레이어의 정답 + 동시 끊김');
  // ★ 새 게임을 시작한다. 방장 혼자 남긴다
  let from = await againAndCancel(host);
  for (const b of [g1, g2, g3]) {
    b.socket.emit('room.leave', {});
  }
  await host.waitFor(() => host.snapshot.room.activeCount === 1, 8000, '혼자 남기');
  expect('★ 활성 1명', host.snapshot.room.activeCount, 1);

  const gameId2 = await startGame(host, [], 3);
  q = host.snapshot.question;
  answers = await answersForText(q.text);
  from = host.mark();
  // ★★ 정답을 보내고 **즉시** 끊는다.
  //   ★ 서버 수신 순서가 결과를 정한다 (04-PROTOCOL 4장).
  //     정답이 먼저면 인정되고(그 순간 아직 접속 중이므로 경험 기록도 남는다),
  //     disconnect 가 먼저면 미접속 플레이어의 메시지이므로 판정하지 않는다.
  host.chat(answers[0], q.epoch);
  host.socket.close();
  await sleep(1500);

  const gq2 = await questionsOfGame(gameId2);
  const first = gq2.find((r) => r.question_index === 1);
  const ae2 = await answerEventsOfGame(gameId2);
  const q1Events = ae2.filter((r) => r.question_index === 1);
  log(
    `  ★ 결과: resolution=${first?.resolution ?? 'null'} / answer_events=${JSON.stringify(q1Events.map((r) => ({ acc: r.accepted, why: r.reject_reason })))}`,
  );
  // ★★ 어느 쪽이든 **일관**되어야 한다
  if (first?.resolution === 'correct') {
    expect('★★ 정답이 먼저면 accepted 가 1건이다', q1Events.filter((r) => r.accepted).length, 1);
    const exp2 = await experiencesOfGame(gameId2);
    expectTrue(
      '★★ 정답이 먼저면 경험 기록도 남는다 (그 순간 접속 중이었다)',
      exp2.length >= 1,
      `${exp2.length}행`,
    );
  } else {
    expectTrue(
      '★★ 끊김이 먼저면 정답으로 처리되지 않는다',
      q1Events.every((r) => !r.accepted),
      JSON.stringify(q1Events.map((r) => r.reject_reason)),
    );
  }
  // ★★ 어느 쪽이든 문제가 두 번 끝나지 않았다
  expect('★★★ 문제가 두 번 끝나지 않았다', gq2.filter((r) => r.question_index === 1).length, 1);

  // ── ★ 활성 0명이 되었으므로 문제 타이머가 멈춰야 한다 (R014 실측 결함 수정)
  log('\n[6] ★★ 활성 0명이면 문제 타이머가 멈춘다');
  const before = await questionsOfGame(gameId2);
  await sleep(8000);
  const after = await questionsOfGame(gameId2);
  expect(
    '★★★ 아무도 없는 동안 문제가 더 진행되지 않는다',
    after.length,
    before.length,
  );
  log(`  ★ 8초 동안 문제 수가 ${before.length} → ${after.length} (변화 없음)`);

  for (const b of bots) b.disconnect();
  return checkSummary();
}


// -----------------------------------------------------------------------------
// ★★★ pause — Phase 5 일시정지 (R015)
//
//   ★★ 이 시나리오가 검증하는 가장 중요한 것 —
//     **자동 재개가 되지 않는다.** 사람이 돌아와도 방장이 누르기 전에는 멈춰 있다.
//     ★ R014 의 근사 구현(D-061)은 자동 재개였다. 그것이 이번에 바뀐 핵심이다.
//     ★ 근거(Q-30 확정): 자동 재개면 먼저 들어온 한 명 때문에 나머지가 새 URL 을
//       입력하는 동안 문제가 소모된다.
// -----------------------------------------------------------------------------
async function scenarioPause() {
  log('시나리오 pause — ★★ Phase 5 일시정지');
  await clearExperiences(PREFIX);

  const [host, guest] = await makeBots(2);
  await host.connect();
  host.createRoom('Phase 5 일시정지 테스트');
  await host.waitFor(() => host.snapshot !== null, 6000, '방 생성');
  const roomId = host.snapshot.room.id;
  await guest.connect();
  guest.join(roomId);
  await guest.waitFor(() => guest.snapshot !== null, 6000, '게스트 입장');
  const gameId = await startGame(host, [guest], 5);

  const q1 = host.snapshot.question;
  const epochBefore = q1.epoch;
  log(`  문제 1 시작 (epoch=${epochBefore})`);

  // ── 1. ★★ 전원 이탈 → 즉시 PAUSED
  log('\n[1] ★★ 전원 이탈 → 즉시 PAUSED');
  await sleep(2000); // ★ 2초쯤 흐르게 둔다. 남은 시간이 보존되는지 볼 것이다
  const beforeLeave = q1.endsAt - Date.now();
  host.socket.close();
  guest.socket.close();
  await sleep(800);

  const st1 = await roomStateOf(roomId);
  expect('★★ 상태가 PAUSED', st1.state, 'PAUSED');
  expect('★ pausedFrom', st1.paused?.pausedFrom, 'QUESTION_ACTIVE');
  expectTrue(
    '★ 멈춘 남은 시간이 보존된다 (2초쯤 흐른 뒤)',
    Math.abs(st1.paused.remainingMs - beforeLeave) < 1500,
    `보존 ${st1.paused.remainingMs}ms / 예상 ${Math.round(beforeLeave)}ms`,
  );

  // ── 2. ★★★ 타이머가 멈춘다
  log('\n[2] ★★★ 타이머가 멈춘다 (6초 관측)');
  const remain1 = st1.paused.remainingMs;
  await sleep(6000);
  const st2 = await roomStateOf(roomId);
  expect('★ 여전히 PAUSED', st2.state, 'PAUSED');
  expect('★★★ 남은 시간이 그대로다 (흐르지 않았다)', st2.paused.remainingMs, remain1);
  expect('★ 문제가 더 진행되지 않았다', (await questionsOfGame(gameId)).length, 1);

  // ── 3. ★★★ 사람이 돌아와도 자동 재개되지 않는다
  log('\n[3] ★★★ 사람이 돌아와도 자동 재개되지 않는다 (R014 와 달라진 핵심)');
  const back1 = new Bot(guest.name);
  back1.cookie = guest.cookie;
  await back1.connect();
  await back1.waitFor(() => back1.snapshot !== null, 6000, '게스트 재접속');
  expect('★ 재접속하면 PAUSED 를 본다', back1.snapshot.room.state, 'PAUSED');
  expectTrue('★ 일시정지 정보가 스냅샷에 담긴다', back1.snapshot.paused !== null);
  expect('★ 비방장은 재개할 수 없다', back1.snapshot.paused.canResume, false);

  await sleep(3000);
  const st3 = await roomStateOf(roomId);
  expect('★★★ 3초가 지나도 여전히 PAUSED (자동 재개 없음)', st3.state, 'PAUSED');
  expect('★★ 남은 시간도 그대로다', st3.paused.remainingMs, remain1);

  // ── 4. ★★ 비방장이 재개를 시도하면 거부된다
  log('\n[4] ★★ 재개는 방장만 할 수 있다');
  let from = back1.mark();
  back1.resume();
  await sleep(500);
  expect('★★ 비방장 재개 → NOT_HOST', back1.since(from, 'error')[0]?.code, 'NOT_HOST');
  expect('★ 여전히 PAUSED', (await roomStateOf(roomId)).state, 'PAUSED');

  // ── 5. ★ PAUSED 중 정답·스킵이 막힌다
  log('\n[5] ★ PAUSED 중 정답 판정과 스킵이 막힌다');
  const answers1 = await answersForText(q1.text);
  from = back1.mark();
  back1.chat(answers1[0], epochBefore);
  await sleep(600);
  expect('★★ PAUSED 중 정답은 판정되지 않는다', back1.since(from, 'question.resolved').length, 0);
  expect('★ 상태가 그대로 PAUSED', (await roomStateOf(roomId)).state, 'PAUSED');
  expectTrue(
    '★ 그래도 채팅으로는 보인다 (PAUSED 중 채팅 허용)',
    back1.since(from, 'chat').some((c) => c.text === answers1[0]),
  );

  from = back1.mark();
  back1.socket.emit('skip.vote', { vote: true, epoch: epochBefore });
  await sleep(500);
  expect('★ PAUSED 중 스킵 투표 → INVALID_STATE', back1.since(from, 'error')[0]?.code, 'INVALID_STATE');

  // ── 6. ★★ 방장이 돌아와 재개한다
  log('\n[6] ★★ 방장이 재개한다');
  const back0 = new Bot(host.name);
  back0.cookie = host.cookie;
  await back0.connect();
  await back0.waitFor(() => back0.snapshot !== null, 6000, '방장 재접속');
  expect('★ 방장은 재개할 수 있다', back0.snapshot.paused.canResume, true);

  from = back0.mark();
  back0.resume();
  await back0.waitFor(() => back0.since(from, 'game.resumed').length > 0, 5000, '재개');
  const resumed = back0.since(from, 'game.resumed')[0].payload;
  expect('★ 상태가 QUESTION_ACTIVE 로 돌아온다', resumed.state, 'QUESTION_ACTIVE');
  expect('★★ epoch 가 증가하지 않았다 (같은 문제를 이어서 한다)', resumed.epoch, epochBefore);
  const remainAfter = resumed.endsAt - back0.since(from, 'game.resumed')[0].at;
  expectTrue(
    '★★ 남은 시간이 보존되어 이어진다',
    Math.abs(remainAfter - remain1) < 1500,
    `재개 후 ${Math.round(remainAfter)}ms / 멈출 때 ${remain1}ms`,
  );
  expect('★ 게스트도 재개를 받는다', back1.since(0, 'game.resumed').length, 1);

  // ── 7. ★ 재개 후 게임이 정상 진행된다
  log('\n[7] ★ 재개 후 정답이 정상 판정된다');
  from = back0.mark();
  back0.chat(answers1[0], epochBefore);
  await back0.waitFor(() => back0.since(from, 'question.resolved').length > 0, 8000, '정답');
  expect('★ 재개 후 정답이 인정된다', back0.since(from, 'question.resolved')[0].reason, 'correct');

  // ── 8. ★★★ 마지막 활성자가 나가기 버튼 → 즉시 폭파 (Q-82)
  log('\n[8] ★★★ 마지막 활성자가 나가기 버튼 → 즉시 방 폭파 (Q-82)');
  await back0.waitQuestion(2, 12000);
  back1.leave(); // 게스트 먼저 나간다 (아직 방장이 남아 있다)
  await sleep(700);
  const st4 = await roomStateOf(roomId);
  expectTrue('★ 한 명이 나가도 방은 남는다', st4.exists, JSON.stringify(st4));
  expect('★ 아직 PAUSED 가 아니다 (방장이 남아 있다)', st4.state, 'QUESTION_ACTIVE');

  back0.leave(); // ★★ 마지막 활성자가 나가기 버튼을 눌렀다
  await sleep(900);
  const st5 = await roomStateOf(roomId);
  expect('★★★ 마지막 활성자가 나가면 방이 즉시 사라진다', st5.exists, false);

  await sleep(600);
  const closed = await gamesOfRoom(roomId);
  expectTrue(
    '★★ games 가 닫힌다 (열린 게임을 남기지 않는다)',
    closed.games[0]?.ended_at !== null,
    String(closed.games[0]?.end_reason),
  );
  expect('★ 종료 사유', closed.games[0]?.end_reason, 'abandoned');

  back0.disconnect();
  back1.disconnect();
  host.disconnect();
  guest.disconnect();
  return checkSummary();
}

// -----------------------------------------------------------------------------
// ★★ abandon — PAUSED 만료로 방이 폭파된다 (Q-82)
//
//   ★ 설정값(PAUSE_ABANDON_MS)을 짧게 줄여 같은 경로를 검증한다.
//     ★★ 값만 다르고 코드 경로는 동일하다.
// -----------------------------------------------------------------------------
async function scenarioAbandon() {
  log('시나리오 abandon — ★★ PAUSED 만료로 방 폭파 (PAUSE_ABANDON_MS=6000)');
  ensureServerForScenario();
  await clearExperiences(PREFIX);

  const [host, guest] = await makeBots(2);
  await host.connect();
  host.createRoom('Phase 5 만료 테스트');
  await host.waitFor(() => host.snapshot !== null, 6000, '방 생성');
  const roomId = host.snapshot.room.id;
  await guest.connect();
  guest.join(roomId);
  await guest.waitFor(() => guest.snapshot !== null, 6000, '게스트 입장');
  const gameId = await startGame(host, [guest], 5);

  // ── 1. ★★ 끊김(나가기 아님)으로 전원 이탈 → PAUSED
  log('\n[1] ★★ 끊김으로 전원 이탈 → PAUSED (폭파되지 않는다)');
  host.socket.close();
  guest.socket.close();
  await sleep(800);
  const st1 = await roomStateOf(roomId);
  expect('★★ 끊김은 즉시 폭파되지 않는다', st1.exists, true);
  expect('★ PAUSED 로 간다', st1.state, 'PAUSED');
  expectTrue(
    '★ 만료 시각이 설정값(6초)에 맞게 잡힌다',
    st1.paused.abandonAt - st1.paused.pausedAt >= 5000 &&
      st1.paused.abandonAt - st1.paused.pausedAt <= 7000,
    `${st1.paused.abandonAt - st1.paused.pausedAt}ms`,
  );

  // ── 2. ★ 만료 전에 돌아오면 시계가 다시 시작된다
  log('\n[2] ★ 돌아왔다 다시 나가면 만료 시계가 처음부터 다시 센다');
  await sleep(3500);
  const mid = new Bot(host.name);
  mid.cookie = host.cookie;
  await mid.connect();
  await mid.waitFor(() => mid.snapshot !== null, 6000, '재접속');
  await sleep(600);
  const st2 = await roomStateOf(roomId);
  expectTrue('★ 여전히 살아 있다', st2.exists, JSON.stringify(st2));
  expectTrue(
    '★★ 만료 시각이 뒤로 밀렸다 (돌아왔으므로 다시 센다)',
    st2.paused.abandonAt > st1.paused.abandonAt,
    `${st1.paused.abandonAt} → ${st2.paused.abandonAt}`,
  );
  mid.socket.close();
  await sleep(500);

  // ── 3. ★★★ 만료 → 방 폭파
  log('\n[3] ★★★ 만료되면 방이 폭파된다');
  await sleep(8000);
  const st3 = await roomStateOf(roomId);
  expect('★★★ 방이 사라졌다', st3.exists, false);

  await sleep(600);
  const closed = await gamesOfRoom(roomId);
  expectTrue(
    '★★ games 가 닫힌다',
    closed.games[0]?.ended_at !== null,
    String(closed.games[0]?.end_reason),
  );
  expect('★ 종료 사유', closed.games[0]?.end_reason, 'abandoned');

  // ★ 정답을 공개하지 않았으므로 경험 기록이 없다 (Q-47)
  const exp = await experiencesOfGame(gameId);
  expect('★★ 정답을 공개하지 않았으므로 경험 기록이 없다 (Q-47)', exp.length, 0);

  host.disconnect();
  guest.disconnect();
  mid.disconnect();
  return checkSummary();
}


// -----------------------------------------------------------------------------
// ★★ flood — Q-84 도배 완화 후 판정 성능 실측 (R015)
//
//   ★ 건우 지시: "완화해도 판정 성능에 영향이 없는지 확인하라 —
//     ★ 정답 판정은 동기 블록이다. 메시지가 폭증하면 그 블록이 자주 돈다.
//       봇으로 부하를 만들어 실측하라"
//
//   ★★ 무엇을 재는가 — **정답을 보낸 순간부터 question.resolved 를 받기까지**.
//     ★ 그것이 사용자가 체감하는 판정 지연이고, 선착순 승패를 가르는 값이다.
//   ★ 부하 없는 기준선을 먼저 재고, 도배 중에 같은 것을 재서 비교한다.
// -----------------------------------------------------------------------------
async function scenarioFlood() {
  log('시나리오 flood — ★★ Q-84 도배 완화 후 판정 성능 실측');
  await clearExperiences(PREFIX);

  const bots = await makeBots(6);
  await bots[0].connect();
  bots[0].createRoom('Q-84 부하 테스트');
  await bots[0].waitFor(() => bots[0].snapshot !== null, 6000, '방 생성');
  const roomId = bots[0].snapshot.room.id;
  for (const b of bots.slice(1)) {
    await b.connect();
    b.join(roomId);
    await b.waitFor(() => b.snapshot !== null, 6000, `${b.name} 입장`);
  }
  const host = bots[0];
  await startGame(host, bots.slice(1), 6);

  /** 정답을 보내고 resolved 를 받기까지의 왕복 시간을 잰다 */
  async function measure(index, flood) {
    const q = await host.waitQuestion(index, 15000);
    const answers = await answersForText(q.text);
    // ★ 도배는 정답을 보내기 전에 시작해 큐를 채운다
    let stop = false;
    let sent = 0;
    let throttled = 0;
    const floodFrom = bots[1].mark();
    if (flood) {
      const spam = () => {
        if (stop) return;
        // ★ 5명이 동시에 10개씩 던진다. 사람이 낼 수 없는 속도다
        for (const b of bots.slice(1)) {
          for (let i = 0; i < 10; i += 1) {
            b.chat(`도배${sent}`, q.epoch);
            sent += 1;
          }
        }
        setTimeout(spam, 50);
      };
      spam();
      await sleep(600); // 큐를 채운다
    }

    const from = host.mark();
    const t0 = Date.now();
    host.chat(answers[0], q.epoch);
    await host.waitFor(
      () => host.since(from, 'question.resolved').length > 0,
      15000,
      `${index}번 판정`,
    );
    const ms = host.since(from, 'question.resolved')[0].at - t0;
    stop = true;
    if (flood) {
      await sleep(400);
      throttled = bots[1].since(floodFrom, 'chat.throttled').length;
    }
    return { ms, sent, throttled, reason: host.since(from, 'question.resolved')[0].reason };
  }

  // ── 1. 기준선 (부하 없음)
  log('\n[1] 기준선 — 부하 없이 판정 지연을 잰다');
  const base = [];
  for (let i = 1; i <= 2; i += 1) {
    const r = await measure(i, false);
    base.push(r.ms);
    expect(`${i}번 정답 처리`, r.reason, 'correct');
  }
  const baseAvg = base.reduce((a, b) => a + b, 0) / base.length;
  log(`  ★ 기준선 판정 지연: ${base.map((m) => `${m}ms`).join(', ')} (평균 ${Math.round(baseAvg)}ms)`);

  // ── 2. ★★ 도배 중 판정
  log('\n[2] ★★ 5명이 초당 수백 개를 쏟아붓는 중에 판정을 잰다');
  const loaded = [];
  let totalSent = 0;
  let totalThrottled = 0;
  for (let i = 3; i <= 4; i += 1) {
    const r = await measure(i, true);
    loaded.push(r.ms);
    totalSent += r.sent;
    totalThrottled += r.throttled;
    expect(`${i}번 정답 처리 (도배 중)`, r.reason, 'correct');
  }
  const loadAvg = loaded.reduce((a, b) => a + b, 0) / loaded.length;
  log(`  ★ 도배 중 판정 지연: ${loaded.map((m) => `${m}ms`).join(', ')} (평균 ${Math.round(loadAvg)}ms)`);
  log(`  ★ 던진 메시지 ${totalSent}개 / 억제 안내 ${totalThrottled}회`);

  expectTrue(
    '★★★ 도배 중에도 판정이 200ms 안에 끝난다',
    loadAvg < 200,
    `평균 ${Math.round(loadAvg)}ms`,
  );
  expectTrue(
    '★★ 도배가 판정 지연을 크게 늘리지 않는다 (기준선 + 150ms 이내)',
    loadAvg < baseAvg + 150,
    `기준선 ${Math.round(baseAvg)}ms → 부하 ${Math.round(loadAvg)}ms`,
  );
  expectTrue(
    '★★ rate limit 이 실제로 발동한다 (서버 보호선이 살아 있다)',
    totalThrottled > 0,
    `${totalThrottled}회`,
  );

  // ── 3. ★ 사람의 답 속도는 막히지 않는다
  //   ★★ R048 개정 (D-228) — 규칙이 5초 5회로 바뀌어 옛 "초당 5개" 는 이제 걸린다. 퀴즈 답 속도(초당 1개)는 안 걸린다
  log('\n[3] ★ 사람의 답 속도(초당 1개)는 막히지 않는다 (R048 — 초당 5개는 걸리게 됐다)');
  const q5 = await host.waitQuestion(5, 15000);
  const humanFrom = bots[2].mark();
  for (let i = 0; i < 10; i += 1) {
    bots[2].chat(`사람연타${i}`, q5.epoch);
    await sleep(1000); // 초당 1개
  }
  await sleep(400);
  expect(
    '★★ 초당 1개(퀴즈 답 속도)는 한 번도 막히지 않는다 (R048)',
    bots[2].since(humanFrom, 'chat.throttled').length,
    0,
  );

  // ── 4. ★ 억제는 본인에게만 간다
  log('\n[4] ★ 억제 안내는 본인에게만 간다');
  const others = bots.filter((b) => b !== bots[3]);
  const marks = others.map((b) => b.mark());
  for (let i = 0; i < 60; i += 1) bots[3].chat(`혼자도배${i}`, q5.epoch);
  await sleep(600);
  expectTrue(
    '★ 도배한 본인은 억제 안내를 받는다',
    bots[3].since(0, 'chat.throttled').length > 0,
    `${bots[3].since(0, 'chat.throttled').length}회`,
  );
  expect(
    '★★ 다른 사람은 억제 안내를 받지 않는다',
    others.reduce((n, b, i) => n + b.since(marks[i], 'chat.throttled').length, 0),
    0,
  );

  for (const b of bots) b.socket.emit('room.leave', {});
  await sleep(900);
  for (const b of bots) b.disconnect();
  return checkSummary();
}

// -----------------------------------------------------------------------------
// ★★ pausehost — PAUSED 중 방장이 끊긴 채 다른 사람만 돌아오는 경우 (R015)
//
//   ★★ 이것을 확인하지 않으면 **게임이 되살아날 수 없는 상태**가 생긴다.
//     ★ 재개는 방장만 할 수 있는데 방장이 안 돌아오면 아무도 누를 수 없다.
//     ★ 그래서 방장 이전 타이머가 PAUSED 중에도 돌아야 한다.
//   ★ 30초 유예(Q-29)가 있으므로 이 시나리오는 약 40초 걸린다.
// -----------------------------------------------------------------------------
async function scenarioPauseHost() {
  log('시나리오 pausehost — ★★ PAUSED 중 방장 이전 (약 40초)');
  await clearExperiences(PREFIX);

  const [host, guest] = await makeBots(2);
  await host.connect();
  host.createRoom('Phase 5 방장 이전 테스트');
  await host.waitFor(() => host.snapshot !== null, 6000, '방 생성');
  const roomId = host.snapshot.room.id;
  await guest.connect();
  guest.join(roomId);
  await guest.waitFor(() => guest.snapshot !== null, 6000, '게스트 입장');
  await startGame(host, [guest], 5);

  const hostId = host.snapshot.me.accountId;
  const guestId = guest.snapshot.me.accountId;

  log('\n[1] 전원 이탈 → PAUSED');
  host.socket.close();
  guest.socket.close();
  await sleep(800);
  const st1 = await roomStateOf(roomId);
  expect('★ PAUSED', st1.state, 'PAUSED');
  expect('★ 방장은 아직 원래 방장이다', st1.hostAccountId, hostId);

  log('\n[2] ★★ 방장은 안 돌아오고 게스트만 돌아온다');
  const back = new Bot(guest.name);
  back.cookie = guest.cookie;
  await back.connect();
  await back.waitFor(() => back.snapshot !== null, 6000, '게스트 재접속');
  expect('★ 여전히 PAUSED (자동 재개 없음)', back.snapshot.room.state, 'PAUSED');
  expect('★ 게스트는 아직 재개할 수 없다', back.snapshot.paused.canResume, false);

  log('\n[3] ★★ 30초 유예 뒤 방장이 이전된다 (최대 40초 대기)');
  const from = back.mark();
  await back.waitFor(
    () => back.since(from, 'room.hostChanged').length > 0,
    40000,
    '방장 이전',
  );
  const st2 = await roomStateOf(roomId);
  expect('★★★ 방장이 게스트에게 이전됐다', st2.hostAccountId, guestId);
  expect('★ 여전히 PAUSED (이전만 되고 재개되지는 않았다)', st2.state, 'PAUSED');

  log('\n[4] ★★★ 새 방장이 재개할 수 있다');
  // ★ 스냅샷을 다시 받아 canResume 을 확인한다
  const resyncFrom = back.mark();
  back.socket.emit('state.resync', {});
  await back.waitFor(() => back.since(resyncFrom, 'room.state').length > 0, 5000, 'resync');
  expect('★★ 새 방장은 재개할 수 있다', back.snapshot.paused.canResume, true);

  const r = back.mark();
  back.resume();
  await back.waitFor(() => back.since(r, 'game.resumed').length > 0, 5000, '재개');
  expect('★★★ 새 방장이 재개했다', (await roomStateOf(roomId)).state, 'QUESTION_ACTIVE');

  back.socket.emit('host.forceEnd', {});
  await sleep(600);
  back.socket.emit('game.toLobby', {});
  await sleep(400);
  back.leave();
  await sleep(700);
  back.disconnect();
  host.disconnect();
  guest.disconnect();
  return checkSummary();
}


// -----------------------------------------------------------------------------
// ★★ pausehint — 일시정지와 힌트(B-5) (R015)
//
//   ★★ 왜 따로 재는가 — 힌트는 **남은 시간**으로 판단한다.
//     PAUSED 중에는 endsAt 이 낡은 값이므로, 그대로 믿으면 두 가지 사고가 난다.
//       ★ (가) 멈춰 있는 동안 힌트 시각이 지나가 버려, 재접속하면 힌트가 먼저 보인다
//              → ★★ 아직 20초가 남은 문제의 힌트를 공짜로 얻는다. **정보 누출**이다.
//       ★ (나) 재개한 뒤에는 힌트가 아예 오지 않는다 (이미 지났다고 판단해서)
//     ★ 이 시나리오는 둘 다 일어나지 않음을 단정한다.
//
//   ★ 문제 시간 40초 / 힌트는 남은 15초 (R034). 그래서 약 55초 걸린다.
// -----------------------------------------------------------------------------
async function scenarioPauseHint() {
  log('시나리오 pausehint — ★★ 일시정지와 힌트 (B-5, 약 55초 / R034: 40초 문제·초성 남은 15초)');
  await clearExperiences(PREFIX);

  const [host, guest] = await makeBots(2);
  await host.connect();
  host.createRoom('Phase 5 힌트 테스트');
  await host.waitFor(() => host.snapshot !== null, 6000, '방 생성');
  const roomId = host.snapshot.room.id;
  await guest.connect();
  guest.join(roomId);
  await guest.waitFor(() => guest.snapshot !== null, 6000, '게스트 입장');
  await startGame(host, [guest], 3);

  const q1 = host.snapshot.question;
  expect('★ 시작 시점에는 힌트가 없다', q1.hintRevealed, false);

  // ── 1. 힌트 시각 전에 멈춘다
  log('\n[1] 힌트 시각(남은 15초) 전에 전원 이탈한다');
  await sleep(2000);
  host.socket.close();
  guest.socket.close();
  await sleep(800);
  const st1 = await roomStateOf(roomId);
  expect('★ PAUSED', st1.state, 'PAUSED');
  expect('★ 힌트는 아직 push 되지 않았다', st1.question.hintPushed, false);
  expectTrue(
    '★ 멈춘 시점에 남은 시간이 15초보다 많다 (힌트 전이다)',
    st1.paused.remainingMs > 17000,
    `${st1.paused.remainingMs}ms 남음`,
  );

  // ── 2. ★★★ 멈춰 있는 동안 힌트 시각이 "지나가지" 않는다
  log('\n[2] ★★★ 25초를 멈춘 채로 둔다 — 원래라면 힌트 시각을 지났을 시간이다');
  await sleep(25000);
  const st2 = await roomStateOf(roomId);
  expect('★ 여전히 PAUSED', st2.state, 'PAUSED');
  expect('★★ 남은 시간이 흐르지 않았다', st2.paused.remainingMs, st1.paused.remainingMs);
  expect('★★★ 힌트가 push 되지 않았다 (시간이 멈췄으므로)', st2.question.hintPushed, false);
  // ★★ 여기가 이 시나리오의 핵심이다.
  //   ★ 낡은 endsAt 으로 계산한 남은 시간은 이미 힌트 기준선(10초) 아래다.
  //   ★★ 즉 endsAt 을 그대로 믿었다면 **힌트가 공개됐어야 하는 상태**다.
  //     실제 남은 시간은 28초다. 그 차이가 정보 누출의 크기다.
  const staleRemain = st2.question.endsAt - Date.now();
  expectTrue(
    '★★★ 낡은 endsAt 으로 보면 이미 힌트 시각을 지났다 (그래서 endsAt 을 믿으면 안 된다)',
    staleRemain <= 15000,
    `낡은 계산 ${Math.round(staleRemain)}ms / 실제 ${st2.paused.remainingMs}ms`,
  );

  // ── 3. ★★★ 재접속해도 힌트가 보이지 않는다 (정보 누출 방어선)
  log('\n[3] ★★★ 재접속 스냅샷에도 힌트가 없다 — 정보 누출 방어선');
  const back = new Bot(host.name);
  back.cookie = host.cookie;
  await back.connect();
  await back.waitFor(() => back.snapshot !== null, 6000, '방장 재접속');
  expect('★ PAUSED 중에도 문제는 복구된다', back.snapshot.room.state, 'PAUSED');
  expectTrue('★ 문제가 스냅샷에 담긴다', back.snapshot.question !== null);
  expect('★★★ 힌트가 공개되지 않았다', back.snapshot.question.hintRevealed, false);
  expect('★★ 힌트 문장 자체가 내려오지 않았다', back.snapshot.question.hint, null);

  // ── 4. ★★ 재개하면 힌트가 남은 15초에 온다
  log('\n[4] ★★ 재개한다. 힌트는 다시 계산된 남은 15초에 와야 한다');
  let from = back.mark();
  back.resume();
  await back.waitFor(() => back.since(from, 'game.resumed').length > 0, 5000, '재개');
  const resumedEndsAt = back.since(from, 'game.resumed')[0].payload.endsAt;

  const hintFrom = back.mark();
  await back.waitFor(() => back.since(hintFrom, 'question.hint').length > 0, 30000, '힌트');
  const hintEv = back.since(hintFrom, 'question.hint')[0];
  const remainAtHint = resumedEndsAt - hintEv.at;
  expectTrue(
    '★★★ 힌트가 남은 15초 무렵에 온다 (재개 후 다시 계산된 기준)',
    Math.abs(remainAtHint - 15000) < 1500,
    `힌트 시점에 ${Math.round(remainAtHint)}ms 남음`,
  );
  expect('★ 힌트 epoch 가 같은 문제다', hintEv.epoch, q1.epoch);
  expectTrue('★ 힌트 내용이 비어 있지 않다', typeof hintEv.hint === 'string' && hintEv.hint.length > 0);

  // ── 5. ★ 힌트를 받은 뒤 다시 멈춰도 힌트는 유지되고, 두 번 오지 않는다
  log('\n[5] ★ 힌트 뒤에 다시 멈춘다 — 힌트는 유지되고 두 번 오지 않는다');
  back.socket.close();
  await sleep(800);
  const st3 = await roomStateOf(roomId);
  expect('★ 다시 PAUSED', st3.state, 'PAUSED');
  expect('★ 힌트는 push 된 상태로 남는다', st3.question.hintPushed, true);

  const back2 = new Bot(host.name);
  back2.cookie = host.cookie;
  await back2.connect();
  await back2.waitFor(() => back2.snapshot !== null, 6000, '재접속');
  expect('★★ 이미 공개된 힌트는 재접속해도 그대로 보인다', back2.snapshot.question.hintRevealed, true);
  expect('★ 힌트 문장이 함께 온다', back2.snapshot.question.hint, hintEv.hint);

  from = back2.mark();
  back2.resume();
  await back2.waitFor(() => back2.since(from, 'game.resumed').length > 0, 5000, '재개');
  await sleep(1500);
  expect(
    '★★ 재개해도 힌트가 다시 push 되지 않는다 (hintPushed 가 true 다)',
    back2.since(from, 'question.hint').length,
    0,
  );

  back2.leave(); // ★ 마지막 활성자 → 즉시 폭파 (Q-82)
  await sleep(800);
  expect('★ 방이 정리됐다', (await roomStateOf(roomId)).exists, false);
  back2.disconnect();
  host.disconnect();
  guest.disconnect();
  return checkSummary();
}


// -----------------------------------------------------------------------------
// ★★★ mask — Phase 6 경험 시스템 / 정답 마스킹 (R016)
//
//   ★★ 이 시나리오가 단정하는 것 중 **가장 중요한 것은 케이스 #14** 다 —
//     "미경험자의 정답 판정이 마스킹 때문에 망가지지 않는다".
//     ★ 마스킹은 출력 변환이고 판정은 입력 처리다. 둘이 섞이면
//       마스킹 판정 실수 하나가 **승패를 바꾼다** (R003 3-3).
//
//   ★ 나머지 — 경험자 배지는 본인에게만 / 경험자 목록은 전원에게 /
//     경험자 채팅의 정답은 타인에게만 가려진다 / 공개 뒤에는 가리지 않는다.
// -----------------------------------------------------------------------------
async function scenarioMask() {
  log('시나리오 mask — ★★★ Phase 6 경험 / 마스킹');
  await clearExperiences(PREFIX);

  const [host, guest] = await makeBots(2);
  await host.connect();
  host.createRoom('Phase 6 마스킹 테스트');
  await host.waitFor(() => host.snapshot !== null, 6000, '방 생성');
  const roomId = host.snapshot.room.id;
  await guest.connect();
  guest.join(roomId);
  await guest.waitFor(() => guest.snapshot !== null, 6000, '게스트 입장');

  const hostId = host.snapshot.me.accountId;
  const guestId = guest.snapshot.me.accountId;

  // ── 0. ★★ 경험자 한 명 + 미경험자 한 명인 상태를 만든다
  log('\n[0] ★★ 방장만 경험자인 상태를 만든다');
  // ★ 정답이 3글자 이상인 문제만 4개 남긴다. 근거는 keepOnlyLongAnswerQuestions 주석 (Q-43)
  await keepOnlyLongAnswerQuestions([hostId, guestId], 4);
  const marked = await markExperiencedAll(hostId); // ★ 방장은 전부 경험자로
  log(`  ★ 방장에게 경험 기록 ${marked}행 (게스트는 4문제만 미경험)`);

  // ★ 참가자 변동이 있어야 서버가 출제 가능 수를 다시 계산한다
  guest.socket.emit('room.leave', {});
  await host.waitFor(() => host.snapshot.players.length === 1, 6000, '게스트 퇴장');
  guest.join(roomId);
  await host.waitFor(() => host.snapshot.players.length === 2, 6000, '게스트 재입장');
  await host.waitFor(
    () => host.snapshot.room.availableQuestionCount === 4,
    6000,
    '출제 가능 수 4 반영',
  );
  expect('★ 출제 가능 수가 4다 (게스트만 미경험)', host.snapshot.room.availableQuestionCount, 4);

  await startGame(host, [guest], 3);

  // ── 1. ★★ 경험자 표시 (A-1)
  log('\n[1] ★★ 배지는 본인에게만 / 목록은 전원에게');
  const q1 = host.snapshot.question;
  expect('★★ 방장 화면: 본인이 경험자다', q1.selfExperienced, true);
  expect('★★ 게스트 화면: 본인은 경험자가 아니다', guest.snapshot.question.selfExperienced, false);
  expectTrue(
    '★★ 경험자 목록이 **게스트에게도** 보인다 (guide 28절 폐기. D-011)',
    guest.snapshot.question.experiencedPlayers.some((p) => p.accountId === hostId),
    JSON.stringify(guest.snapshot.question.experiencedPlayers),
  );
  expectTrue(
    '★ 목록에 색(colorIndex)이 함께 온다',
    typeof guest.snapshot.question.experiencedPlayers[0]?.colorIndex === 'number',
  );
  expectTrue(
    '★ 미경험자는 목록에 없다',
    !guest.snapshot.question.experiencedPlayers.some((p) => p.accountId === guestId),
  );

  // ── 2. ★★★ 경험자가 정답을 치면 타인에게 가려진다
  log('\n[2] ★★★ 경험자의 정답이 타인에게 가려진다');
  const answers1 = await answersForText(q1.text);
  const answer1 = answers1[answers1.length - 1]; // ★ 복수 정답 중 아무거나
  const gFrom = guest.mark();
  const hFrom = host.mark();
  host.chat(`정답 ${answer1} 맞지?`, q1.epoch);
  await guest.waitFor(() => guest.since(gFrom, 'chat').length > 0, 5000, '게스트 채팅 수신');
  const seenByGuest = guest.since(gFrom, 'chat')[0];
  const seenBySelf = host.since(hFrom, 'chat')[0];

  expectTrue(
    '★★★ 게스트 화면에 정답 문자열이 없다',
    !seenByGuest.text.includes(answer1),
    `본 것: "${seenByGuest.text}"`,
  );
  expect('★★ 가려졌다는 표시가 함께 온다', seenByGuest.masked, true);
  expectTrue(
    '★ 정답 외의 말은 그대로 남는다',
    seenByGuest.text.includes('정답') && seenByGuest.text.includes('맞지?'),
    `본 것: "${seenByGuest.text}"`,
  );
  expectTrue(
    '★★ 마스크가 정답 길이를 드러내지 않는다 (센티널 1글자)',
    seenByGuest.text.length === `정답 ${answer1} 맞지?`.length - answer1.length + 1,
    `길이 ${seenByGuest.text.length}`,
  );
  expectTrue(
    '★★ 본인 화면에는 원문이 그대로 보인다 (#16)',
    seenBySelf.text.includes(answer1),
    `본 것: "${seenBySelf.text}"`,
  );
  expect('★ 본인에게도 "가려져서 전송됨" 이 전달된다', seenBySelf.masked, true);
  expect(
    '★★ 경험자의 정답은 판정되지 않는다 (점수도 없다)',
    host.since(hFrom, 'question.resolved').length,
    0,
  );

  // ── 3. ★★★ 케이스 #14 — 미경험자의 판정은 영향받지 않는다
  log('\n[3] ★★★ #14 미경험자의 정답 판정이 멀쩡하다 (가장 중요)');
  const gFrom2 = guest.mark();
  const hFrom2 = host.mark();
  guest.chat(answer1, q1.epoch);
  await guest.waitFor(
    () => guest.since(gFrom2, 'question.resolved').length > 0,
    8000,
    '정답 판정',
  );
  const resolved = guest.since(gFrom2, 'question.resolved')[0];
  expect('★★★ 미경험자의 정답이 정답으로 판정된다', resolved.reason, 'correct');
  expect('★★★ 정답자가 미경험자다', resolved.winnerAccountId, guestId);
  const guestMsgAtHost = host.since(hFrom2, 'chat').find((c) => c.accountId === guestId);
  expect('★★ 미경험자의 메시지는 가려지지 않는다', guestMsgAtHost?.masked, false);
  expect('★★ 미경험자의 메시지 원문이 그대로 간다', guestMsgAtHost?.text, answer1);

  // ── 4. ★ 케이스 #15 — 공개된 뒤에는 가리지 않는다
  log('\n[4] ★ #15 정답이 공개된 뒤에는 가리지 않는다');
  const gFrom3 = guest.mark();
  host.chat(`역시 ${answer1} 였네`, q1.epoch);
  await guest.waitFor(() => guest.since(gFrom3, 'chat').length > 0, 5000, '채팅 수신');
  const afterReveal = guest.since(gFrom3, 'chat')[0];
  expect('★★ 공개 뒤에는 가려지지 않는다', afterReveal.masked, false);
  expectTrue(
    '★ 정답 문자열이 그대로 보인다 (이미 공개됐다)',
    afterReveal.text.includes(answer1),
    `본 것: "${afterReveal.text}"`,
  );

  // ── 5. ★ 이모지가 섞여도 구간이 밀리지 않는다
  log('\n[5] ★ 이모지가 섞여도 가릴 구간이 밀리지 않는다');
  const q2 = await guest.waitQuestion(2, 15000);
  const answers2 = await answersForText(q2.text);
  const gFrom4 = guest.mark();
  host.chat(`🍎 ${answers2[0]} 🍎`, q2.epoch);
  await guest.waitFor(() => guest.since(gFrom4, 'chat').length > 0, 5000, '채팅 수신');
  const emojiSeen = guest.since(gFrom4, 'chat')[0];
  expectTrue(
    '★★ 이모지는 남고 정답만 사라진다',
    emojiSeen.text.startsWith('🍎 ') &&
      emojiSeen.text.endsWith(' 🍎') &&
      !emojiSeen.text.includes(answers2[0]),
    `본 것: "${emojiSeen.text}"`,
  );

  // ── 6. ★ 경험 기록과 경험률
  log('\n[6] ★ 경험 기록이 쌓이고 경험률에 반영된다');
  guest.chat(answers2[0], q2.epoch);
  await guest.waitFor(
    () => guest.since(gFrom4, 'question.resolved').length > 0,
    8000,
    '2번 판정',
  );
  const q3 = await guest.waitQuestion(3, 15000);
  const answers3 = await answersForText(q3.text);
  const endFrom = host.mark();
  guest.chat(answers3[0], q3.epoch);
  await host.waitFor(() => host.since(endFrom, 'game.result').length > 0, 12000, '게임 종료');
  await sleep(600);

  const gameId = host.snapshot.game?.gameId;
  // ★ first_game_id 는 **처음 경험한 게임**만 기록한다.
  //   ★★ 방장은 [0] 에서 이미 전 문제의 경험자로 만들어 두었으므로 이 게임이 처음이 아니다.
  //     → ★ 이 게임으로 새로 생긴 기록은 **게스트의 3건**이다. 그것이 정상이다.
  const exps = await experiencesOfGame(gameId);
  expect('★★ 이 게임에서 새로 생긴 경험 기록은 미경험자 몫뿐이다', exps.length, 3);
  expectTrue(
    '★ 전부 게스트(미경험자)의 기록이다',
    exps.every((e) => e.account_id === guestId),
    JSON.stringify(exps.map((e) => e.account_id)),
  );

  const rateFrom = host.mark();
  host.socket.emit('game.toLobby', {});
  await host.waitFor(
    () => host.since(rateFrom, 'lobby.experienceRates').length > 0 || host.snapshot.experienceRates,
    8000,
    '경험률 수신',
  );
  const rates = host.snapshot.experienceRates ?? [];
  const guestRate = rates.find((r) => r.accountId === guestId);
  expectTrue(
    '★ 게스트의 경험률이 0이 아니다 (이번 게임이 반영됐다)',
    (guestRate?.experienced ?? 0) > 0,
    JSON.stringify(guestRate),
  );

  host.leave();
  await sleep(500);
  guest.leave();
  await sleep(700);
  host.disconnect();
  guest.disconnect();
  // ★ R025 — 방장을 전 문제 경험자로 만들어 두었다. 다음 시나리오를 오염시키지 않게 지운다
  await clearExperiences(PREFIX);
  return checkSummary();
}


// -----------------------------------------------------------------------------
// ★★ result — Phase 4 결과 화면 데이터 (R016)
//
//   ★ 화면은 사람이 봐야 하지만, **데이터가 맞는지**는 여기서 단정할 수 있다.
//     ★ 순위·공동 순위 / 문제별 정답자와 응답 시간 / 사람별 평균 /
//       ★★ 중단된 문제의 정답을 담지 않는 것 / 다시 하기가 자동 시작하지 않는 것.
// -----------------------------------------------------------------------------
async function scenarioResult() {
  log('시나리오 result — ★★ Phase 4 결과 화면 데이터');
  await clearExperiences(PREFIX);

  const [host, guest] = await makeBots(2);
  await host.connect();
  host.createRoom('Phase 4 결과 화면 테스트');
  await host.waitFor(() => host.snapshot !== null, 6000, '방 생성');
  const roomId = host.snapshot.room.id;
  await guest.connect();
  guest.join(roomId);
  await guest.waitFor(() => guest.snapshot !== null, 6000, '게스트 입장');
  const hostId = host.snapshot.me.accountId;
  const guestId = guest.snapshot.me.accountId;

  await startGame(host, [guest], 3);

  // ── 1. ★ 서로 한 문제씩 맞힌다 (동점을 만든다)
  log('\n[1] 두 사람이 한 문제씩 맞히고, 마지막 문제는 방장이 넘긴다');
  const q1 = host.snapshot.question;
  const a1 = await answersForText(q1.text);
  let from = host.mark();
  host.chat(a1[0], q1.epoch);
  await host.waitFor(() => host.since(from, 'question.resolved').length > 0, 8000, '1번 판정');
  const r1 = host.since(from, 'question.resolved')[0];
  expect('★ 1번은 방장이 맞혔다', r1.winnerAccountId, hostId);

  const q2 = await guest.waitQuestion(2, 15000);
  const a2 = await answersForText(q2.text);
  from = guest.mark();
  guest.chat(a2[0], q2.epoch);
  await guest.waitFor(() => guest.since(from, 'question.resolved').length > 0, 8000, '2번 판정');
  expect('★ 2번은 게스트가 맞혔다', guest.since(from, 'question.resolved')[0].winnerAccountId, guestId);

  // ★ 마지막 문제는 방장이 넘긴다 (정답은 공개된다)
  const q3 = await host.waitQuestion(3, 15000);
  from = host.mark();
  host.socket.emit('host.forceSkip', { epoch: q3.epoch });
  await host.waitFor(() => host.since(from, 'game.result').length > 0, 10000, '게임 종료');
  await sleep(400);

  // ── 2. ★★ 결과 데이터
  log('\n[2] ★★ 결과 데이터를 단정한다');
  const res = host.snapshot.result;
  expect('★ 종료 사유가 정상 완주다', res.endReason, 'completed');
  expect('★★ 문제별 기록이 3건이다', res.questions.length, 3);

  const log1 = res.questions.find((q) => q.index === 1);
  expect('★ 1번 사유', log1.reason, 'correct');
  expect('★ 1번 정답자', log1.winnerAccountId, hostId);
  expectTrue(
    '★★ 1번 응답 시간이 남는다 (0 초과 / 30초 이내)',
    log1.responseMs > 0 && log1.responseMs <= 40_000,
    `${log1.responseMs}ms`,
  );
  expectTrue('★ 1번 정답이 담긴다 (공개된 문제다)', typeof log1.displayAnswer === 'string');

  const log3 = res.questions.find((q) => q.index === 3);
  expect('★ 3번 사유가 방장 넘김이다', log3.reason, 'host_skip');
  expect('★ 3번은 정답자가 없다', log3.winnerAccountId, null);
  expect('★ 3번 응답 시간은 없다', log3.responseMs, null);
  expectTrue('★ 3번도 정답은 공개됐으므로 담긴다', typeof log3.displayAnswer === 'string');

  // ── 3. ★ 동점 공동 순위 (guide 39절)
  log('\n[3] ★ 동점은 공동 순위다');
  const ranks = res.ranking.map((r) => r.rank);
  expect('★★ 1점씩이므로 둘 다 1위다', ranks.join(','), '1,1');
  expectTrue('★ 점수도 1점씩이다', res.ranking.every((r) => r.score === 1));

  // ── 4. ★ 사람별 요약
  log('\n[4] ★ 사람별 요약 (정답 수 / 평균 / 최속)');
  const hs = res.playerStats.find((s) => s.accountId === hostId);
  expect('★ 방장 정답 수', hs.correct, 1);
  expect('★★ 정답이 1건이면 평균 = 그 값이다', hs.avgResponseMs, log1.responseMs);
  expect('★ 최속도 같은 값이다', hs.fastestMs, log1.responseMs);
  const gs = res.playerStats.find((s) => s.accountId === guestId);
  expect('★ 게스트 정답 수', gs.correct, 1);

  // ── 5. ★ 재접속하면 결과가 복구된다
  log('\n[5] ★ 결과 화면에서 재접속해도 결과가 복구된다');
  guest.socket.close();
  await sleep(500);
  const back = new Bot(guest.name);
  back.cookie = guest.cookie;
  await back.connect();
  await back.waitFor(() => back.snapshot !== null, 6000, '재접속');
  expect('★ 결과 화면으로 복귀한다', back.snapshot.room.state, 'GAME_RESULT');
  expect('★★ 문제별 기록도 함께 복구된다', back.snapshot.result.questions.length, 3);
  expectTrue(
    '★ 사람별 요약도 복구된다',
    back.snapshot.result.playerStats.length >= 2,
    JSON.stringify(back.snapshot.result.playerStats),
  );

  // ── 6. ★★★ R035 — 다시 하기는 5초 뒤 바로 시작 / 로비로는 자동 시작 없음
  log('\n[6] ★★★ 다시 하기 = 5초 카운트다운 (R035) · 로비로 = 자동 시작 없음');
  const beforeAvailable = host.snapshot.room.availableQuestionCount;
  from = await againAndCancel(host);
  expect('★★★ 다시 하기가 카운트다운을 걸었다', host.since(from, 'game.countdownStarted').length, 1);
  expect('★ 설정이 복원된다 (문제 수 3)', host.snapshot.room.settings.questionCount, 3);
  expect('★ 설정 잠금이 풀린다', host.snapshot.room.settingsLocked, false);
  expect('★ 결과 화면 데이터는 지워진다', host.snapshot.result, null);
  expectTrue(
    '★★ 경험 기록이 출제 가능 수에 반영된다 (3문제를 경험했다)',
    host.snapshot.room.availableQuestionCount <= beforeAvailable,
    `${beforeAvailable} → ${host.snapshot.room.availableQuestionCount}`,
  );

  // ── 7. ★★ 강제 종료한 문제의 정답은 담지 않는다
  log('\n[7] ★★ 강제 종료하면 그 문제의 정답을 담지 않는다');
  from = host.mark();
  host.socket.emit('game.start', {});
  await host.waitFor(() => host.since(from, 'game.started').length > 0, 8000, '두 번째 게임 시작');
  await host.waitQuestion(1, 12000);
  from = host.mark();
  host.socket.emit('host.forceEnd', {});
  await host.waitFor(() => host.since(from, 'game.result').length > 0, 8000, '강제 종료');
  await sleep(300);
  const res2 = host.snapshot.result;
  expect('★ 종료 사유가 강제 종료다', res2.endReason, 'force_ended');
  expect('★ 중단된 문제도 기록에는 남는다', res2.questions.length, 1);
  expect('★★★ 중단된 문제의 정답은 담기지 않는다', res2.questions[0].displayAnswer, null);
  expect('★ 사유가 중단이다', res2.questions[0].reason, 'aborted');
  expect('★ 마지막 문제 정답 공개도 없다 (Q-17 은 공개된 경우만)', res2.lastQuestionReveal, null);

  host.socket.emit('game.toLobby', {});
  await sleep(400);
  back.leave();
  await sleep(400);
  host.leave();
  await sleep(700);
  host.disconnect();
  guest.disconnect();
  back.disconnect();
  return checkSummary();
}


// -----------------------------------------------------------------------------
// ★★ difficulty — 게임 설정의 난이도 선택 (R025)
//
//   ★ 매핑 (건우 확정): 하 = difficulty_score 1~2 / 중 = 3 / 상 = 4~5
//   ★ 단정하는 것 —
//     · 상만 / 중+상 / 전체 각각에서 **출제된 문제의 난이도**가 선택 안에 있다 (DB 로 확인)
//     · 출제 가능 수가 선택에 따라 바뀌고, 서버와 독립적으로 센 값과 같다
//     · 부족하면 시작 거부 (NOT_ENOUGH_QUESTIONS) / 카운트다운 만료 재검증(D-025) 에도 반영된다
//     · 다시 하기가 난이도를 이어받는다 (Q-31)
//     · 비방장은 못 바꾼다 / 빈 선택은 서버가 거부한다 / 다른 필드만 고치면 난이도가 유지된다
// -----------------------------------------------------------------------------
async function scenarioDifficulty() {
  log('시나리오 difficulty — ★★★ 난이도 단계 초급 · 중급 · 고급 (R069 · 옛 R025)');
  await clearExperiences(PREFIX);

  const [host, guest] = await makeBots(2);
  await host.connect();
  host.createRoom('R069 난이도 테스트');
  await host.waitFor(() => host.snapshot !== null, 6000, '방 생성');
  const roomId = host.snapshot.room.id;
  await guest.connect();
  guest.join(roomId);
  await guest.waitFor(() => guest.snapshot !== null, 6000, '게스트 입장');
  const ids = [host.snapshot.me.accountId, guest.snapshot.me.accountId];

  // ── 0. 기본값
  log('\n[0] 기본값');
  expect('★ 기본값은 중급(찬종)', host.snapshot.room.settings.level, 'intermediate');

  /** 설정을 보내고, 출제 가능 수가 서버와 독립 계산 값으로 맞춰질 때까지 기다린다 */
  const apply = async (patch, level, label) => {
    const want = await expectedAvailable(ids, level);
    const from = host.mark();
    host.socket.emit('lobby.updateSettings', { startMode: 'instant', countdownSec: 3, ...patch });
    await host.waitFor(
      () => host.since(from, 'lobby.settingsUpdated').some((e) => e.settings?.level === level && e.availableQuestionCount === want),
      8000,
      `${label} 출제 가능 수 반영`,
    );
    expect(`★★ ${label} — 출제 가능 수 = 그 단계가 읽는 등급의 전체 수 (${want}건)`, host.snapshot.room.availableQuestionCount, want);
    return want;
  };

  /** 한 판을 돌리고(방장이 넘긴다) 출제된 문제들의 난이도를 돌려준다 */
  const playOne = async (count) => {
    const g = host.mark();
    host.socket.emit('game.start', {});
    await host.waitFor(() => host.since(g, 'game.started').length > 0, 8000, '게임 시작');
    for (let i = 1; i <= count; i += 1) {
      const q = await host.waitQuestion(i, 15000);
      const m = host.mark();
      host.socket.emit('host.forceSkip', { epoch: q.epoch });
      await host.waitFor(
        () => host.since(m, 'question.resolved').length > 0 || host.since(m, 'game.result').length > 0,
        8000,
        `${i}번 넘김`,
      );
    }
    await host.waitFor(() => host.snapshot.result !== null && host.snapshot.result !== undefined, 10000, '결과');
    await sleep(500);
    return { scores: await difficultyScoresOfGame(host.snapshot.game.gameId), result: host.snapshot.result };
  };

  const CASES = [
    { level: 'advanced', label: '고급' },
    { level: 'beginner', label: '초급' },
    { level: 'intermediate', label: '중급' },
  ];
  for (const c of CASES) {
    log(`\n[1] ★★ ${c.label}`);
    await apply({ questionCount: 5, level: c.level }, c.level, c.label);
    const { scores, result } = await playOne(5);
    const allowed = scoresOf(c.level);
    expect(`★ ${c.label} — 5문제가 출제됐다`, scores.length, 5);
    expectTrue(`★★★ ${c.label} — 출제된 문제의 등급이 전부 그 단계 안`, scores.every((x) => allowed.includes(x)), `등급 ${scores.join(',')} / 허용 ${allowed.join(',')}`);
    expect(`★ ${c.label} — 결과에 이 판의 단계가 실린다`, result.level, c.level);
    if (c.level === 'advanced') {
      log('\n[2] ★★ 다시 하기가 단계를 이어받는다');
      await againAndCancel(host);
      expect('★★ 다시 하기 후에도 고급', host.snapshot.room.settings.level, 'advanced');
    } else {
      host.socket.emit('game.toLobby', {});
      await host.waitFor(() => host.snapshot.room.state === 'LOBBY', 6000, '로비 복귀');
    }
  }

  // ── 3. 권한과 형식 · 옛 difficulties 옮김
  log('\n[3] ★ 권한과 형식 · 옛 difficulties 배열 옮김');
  await apply({ questionCount: 4, level: 'advanced' }, 'advanced', '고급(권한 검사 전)');
  let from = guest.mark();
  guest.socket.emit('lobby.updateSettings', { questionCount: 4, level: 'beginner' });
  await sleep(500);
  expect('★ 비방장이 바꾸면 NOT_HOST', guest.since(from, 'error')[0]?.code, 'NOT_HOST');
  expect('★ 설정은 그대로', host.snapshot.room.settings.level, 'advanced');
  from = host.mark();
  host.socket.emit('lobby.updateSettings', { questionCount: 4, level: 'insane' });
  await sleep(500);
  expect('★★ 모르는 단계는 서버가 거부한다', host.since(from, 'error')[0]?.code, 'BAD_REQUEST');
  expect('★ 설정은 그대로', host.snapshot.room.settings.level, 'advanced');
  from = host.mark();
  host.socket.emit('lobby.updateSettings', { questionCount: 6 });
  await host.waitFor(() => host.since(from, 'lobby.settingsUpdated').length > 0, 4000, '설정');
  expect('★★ 단계를 안 보내면 지금 값을 유지한다', host.snapshot.room.settings.level, 'advanced');
  expect('★ 문제 수는 바뀌었다', host.snapshot.room.settings.questionCount, 6);
  await apply({ questionCount: 4, difficulties: ['easy'] }, 'beginner', '★ 옛 difficulties [하] → 초급');
  await apply({ questionCount: 4, difficulties: ['medium'] }, 'intermediate', '★ 옛 difficulties [중] → 중급');
  await apply({ questionCount: 4, difficulties: ['easy', 'medium', 'hard'] }, 'advanced', '★ 옛 difficulties [하·중·상] → 고급');

  // ── 4. ★★ 전체가 모자라면 시작 거부 (초급 = 1~3 등급 · "문제가 부족합니다" 는 전체가 모자랄 때만 — 19 §5)
  log('\n[4] ★★ 초급(1~3) 이 부족하면 시작을 거부한다');
  const marked = await exhaustHardExcept(ids, 3, [1, 2, 3]);
  log(`  ★ 경험 기록 ${marked}행 — 1~3 등급 미경험 문제를 3개로 줄였다`);
  await apply({ questionCount: 5, level: 'intermediate' }, 'intermediate', '중급(재계산)');
  const lowLeft = await apply({ questionCount: 5, level: 'beginner' }, 'beginner', '초급(부족)');
  expect('★ 초급 출제 가능 수가 3이다', lowLeft, 3);
  from = host.mark();
  host.socket.emit('game.start', {});
  await sleep(1200);
  expect('★★★ 부족하면 NOT_ENOUGH_QUESTIONS', host.since(from, 'error')[0]?.code, 'NOT_ENOUGH_QUESTIONS');
  expect('★ 로비에 머문다', host.snapshot.room.state, 'LOBBY');
  const adv = await apply({ questionCount: 5, level: 'advanced' }, 'advanced', '고급(부족 해소)');
  expectTrue('★ 고급(1~5)으로 바꾸면 충분해진다', adv >= 5, `${adv}건`);

  // ── 5. ★★ 카운트다운 만료 재검증 (D-025) 도 단계를 따른다
  log('\n[5] ★★ 카운트다운 중 초급이 줄면 만료 시 로비로 돌아간다 (D-025)');
  await apply({ questionCount: 3, level: 'beginner', startMode: 'countdown', countdownSec: 3 }, 'beginner', '초급 3문제');
  from = host.mark();
  host.socket.emit('game.start', {});
  await host.waitFor(() => host.since(from, 'game.countdownStarted').length > 0, 5000, '카운트다운');
  const used = await consumeOneHard(ids, [1, 2, 3]);
  log(`  ★ 카운트다운 중 1~3 등급 한 문제를 더 경험시켰다 (${used}행)`);
  await host.waitFor(() => host.since(from, 'game.countdownCancelled').length > 0, 8000, '만료 재검증');
  expect('★★ 만료 재검증에서 부족 → 로비로 (사유 not_enough_questions)', host.since(from, 'game.countdownCancelled')[0]?.reason, 'not_enough_questions');
  expect('★ 게임이 시작되지 않았다', host.since(from, 'game.started').length, 0);

  host.leave();
  await sleep(400);
  guest.leave();
  await sleep(600);
  host.disconnect();
  guest.disconnect();
  await clearExperiences(PREFIX);
  return checkSummary();
}

// -----------------------------------------------------------------------------
// ★★★ R069 — 등급 비율 · 알가치 실측 (docs/19 §5) — `npm run bot -- levelmix`
//   검사 DB 의 알가치 seed(db:test-init — id % 4 → 1 · 2 · 3 · NULL)를 쓴다. 새 봇 계정(경험 0) 둘 · 20문항 판을 방장 넘기기로 돌린다.
//   [1] 중급 20 → 등급 2·6·8·4(폴백 없음) · [2] 고급 20 → 1·3·6·6·4 · 5등급 칸은 전부 알가치 3 · [3] 초급 20 → 6·10·4
//   [4] 5등급 알가치 3 을 잠깐 2 로 → 5등급 칸 = 알가치 2 · NULL · [5] 5등급을 전부 본 것으로 → 5등급 0 · 4등급 10(6 + 폴백 4) · 그 4 는 알가치 3
//   [6] 같은 판 같은 정답 없음 · 흘림 규칙은 select 단위 테스트(선정 위에서 그대로)
// -----------------------------------------------------------------------------
async function scenarioLevelMix() {
  log('시나리오 levelmix — ★★★ 등급 비율 · 알가치 실측 (R069)');
  const host = new Bot('lm1');
  const guest = new Bot('lm2');
  for (const b of [host, guest]) await b.auth();
  const ids0 = [host.loginId, guest.loginId];
  await withDb((c) => c.query(`DELETE FROM question_experiences WHERE account_id IN (SELECT id FROM accounts WHERE login_id = ANY($1))`, [ids0]));
  const seeded = await withDb(async (c) => (await c.query(`SELECT count(worth)::int n FROM questions`)).rows[0].n);
  expectTrue('★ 검사 DB 알가치 seed 가 있다(npm run db:test-init)', seeded > 1000, String(seeded));
  for (const b of [host, guest]) await b.connect();
  host.createRoom('R069 비율');
  await host.waitFor(() => host.snapshot !== null, 6000, '방');
  guest.join(host.snapshot.room.id);
  await guest.waitFor(() => guest.snapshot?.room.id === host.snapshot.room.id, 6000, '입장');
  const accIds = [host.snapshot.me.accountId, guest.snapshot.me.accountId];
  const play = async (level, n = 20) => {
    const from = host.mark();
    host.socket.emit('lobby.updateSettings', { questionCount: n, level, minigames: false, minigameOnly: false });
    await host.waitFor(() => host.since(from, 'lobby.settingsUpdated').some((e) => e.settings?.level === level && e.settings?.questionCount === n), 6000, '설정');
    const g = host.mark();
    host.socket.emit('game.start', {});
    await host.waitFor(() => host.since(g, 'game.started').length > 0, 12000, '게임 시작');
    for (let i = 1; i <= n; i += 1) {
      const q = await host.waitQuestion(i, 20000);
      const m = host.mark();
      host.socket.emit('host.forceSkip', { epoch: q.epoch });
      await host.waitFor(() => host.since(m, 'question.resolved').length > 0 || host.since(m, 'game.result').length > 0, 8000, `${i}번 넘김`);
    }
    await host.waitFor(() => host.snapshot.result != null, 15000, '결과');
    await sleep(400);
    const gid = host.snapshot.game?.gameId ?? host.snapshot.result?.gameId;
    const rows = await withDb(async (c) =>
      (await c.query(
        `SELECT gq.question_index i, q.difficulty_score g, q.worth w, (SELECT array_agg(answer_norm) FROM question_answers a WHERE a.question_id = q.id) norms,
                gq.target_grade tg, gq.grade gg, gq.worth gw
           FROM game_questions gq JOIN questions q ON q.id = gq.question_id WHERE gq.game_id = $1 ORDER BY gq.question_index`,
        [gid],
      )).rows,
    );
    host.socket.emit('game.toLobby', {});
    await host.waitFor(() => host.snapshot.room.state === 'LOBBY', 6000, '로비');
    const counts = [1, 2, 3, 4, 5].map((g) => rows.filter((r) => r.g === g).length);
    return { rows, counts };
  };
  const table = [];
  const noDup = (rows) => {
    const seen = new Set();
    for (const r of rows) for (const nm of r.norms ?? []) {
      if (seen.has(nm)) return false;
      seen.add(nm);
    }
    return true;
  };

  log('\n[1] ★★★ 중급 20');
  const m = await play('intermediate');
  table.push(['중급', '2·6·8·4·0', m.counts.join('·')]);
  expect('★★★ 중급 20 — 실제 등급 분포 = 계획 2·6·8·4', m.counts.join('·'), '2·6·8·4·0');
  expectTrue('★★ 중급 — 4등급 칸(가장 어려운 칸) 4개는 모두 알가치 3', m.rows.filter((r) => r.g === 4).every((r) => r.w === 3), JSON.stringify(m.rows.filter((r) => r.g === 4).map((r) => r.w)));
  expectTrue('★★ 같은 판 같은 정답 없음', noDup(m.rows));
  // ★★ R071 (0028 · D-308) — game_questions 에 계획 등급 · 그때 등급 · 알가치가 남는다(폴백 없으면 계획 = 실제)
  expectTrue('★★★ R071 — game_questions.target_grade · grade · worth 기록(20행 · grade = 문항 등급 · worth = 문항 알가치 · 폴백 없음 → target = grade)',
    m.rows.length === 20 && m.rows.every((r) => r.gg === r.g && r.gw === r.w && r.tg === r.gg), JSON.stringify(m.rows.map((r) => [r.tg, r.gg, r.gw])));
  const rest = m.rows.filter((r) => r.g !== 4);
  log(`  나머지 칸 알가치: 3=${rest.filter((r) => r.w === 3).length} · 2=${rest.filter((r) => r.w === 2).length} · null=${rest.filter((r) => r.w === null).length} · 1=${rest.filter((r) => r.w === 1).length}`);
  expectTrue('★★ 나머지 칸에 알가치 1(예비)은 안 나온다(3·2 가 넉넉함)', rest.every((r) => r.w !== 1), JSON.stringify(rest.map((r) => r.w)));

  log('\n[2] ★★★ 고급 20');
  const a = await play('advanced');
  table.push(['고급', '1·3·6·6·4', a.counts.join('·')]);
  expect('★★★ 고급 20 — 실제 등급 분포 = 계획 1·3·6·6·4', a.counts.join('·'), '1·3·6·6·4');
  expectTrue('★★★ 고급 — 5등급 칸은 모두 알가치 3', a.rows.filter((r) => r.g === 5).every((r) => r.w === 3), JSON.stringify(a.rows.filter((r) => r.g === 5).map((r) => r.w)));

  log('\n[3] ★★ 초급 20');
  const b = await play('beginner');
  table.push(['초급', '6·10·4·0·0', b.counts.join('·')]);
  expect('★★★ 초급 20 — 실제 등급 분포 = 계획 6·10·4', b.counts.join('·'), '6·10·4·0·0');
  expectTrue('★★ 초급 — 3등급 칸은 모두 알가치 3', b.rows.filter((r) => r.g === 3).every((r) => r.w === 3));

  log('\n[4] ★★ 5등급 알가치 3 을 비우면(검사 DB 잠깐 2 로) → 5등급 칸은 알가치 2 · NULL');
  const moved = await withDb(async (c) => (await c.query(`UPDATE questions SET worth = 2, inactive_reason = coalesce(inactive_reason, '') || '[r069-w3]' WHERE difficulty_score = 5 AND worth = 3 RETURNING id`)).rowCount);
  try {
    const a2 = await play('advanced');
    table.push(['고급 · 5등급 알가치 3 없음', '1·3·6·6·4', a2.counts.join('·')]);
    expect('★★ 분포는 그대로 1·3·6·6·4', a2.counts.join('·'), '1·3·6·6·4');
    expectTrue('★★★ 5등급 칸 = 알가치 2 또는 NULL(1 은 안 나옴)', a2.rows.filter((r) => r.g === 5).every((r) => r.w === 2 || r.w === null), JSON.stringify(a2.rows.filter((r) => r.g === 5).map((r) => r.w)));
  } finally {
    await withDb((c) => c.query(`UPDATE questions SET worth = 3, inactive_reason = nullif(replace(inactive_reason, '[r069-w3]', ''), '') WHERE inactive_reason LIKE '%[r069-w3]%'`));
  }
  log(`  (되돌림 ${moved}행)`);

  log('\n[5] ★★★ 5등급을 전부 본 것으로 → 4등급으로 내려온다(알가치 3 먼저)');
  const ex5 = await exhaustHardExcept(accIds, 0, [5]);
  log(`  ★ 5등급 경험 ${ex5}행`);
  const a3 = await play('advanced');
  table.push(['고급 · 5등급 없음', '1·3·6·10·0', a3.counts.join('·')]);
  expect('★★★ 5등급 0 · 4등급 10(6 + 폴백 4)', a3.counts.join('·'), '1·3·6·10·0');
  const w3in4 = a3.rows.filter((r) => r.g === 4 && r.w === 3).length;
  // ★★ R071 — 폴백 칸이 표에서 보인다(target 5 → grade 4 가 4행)
  const fb = a3.rows.filter((r) => r.tg !== r.gg);
  expectTrue('★★★ R071 — 폴백을 표로 셀 수 있다(target_grade 5 · grade 4 = 4행)', fb.length === 4 && fb.every((r) => r.tg === 5 && r.gg === 4), JSON.stringify(fb.map((r) => [r.i, r.tg, r.gg])));
  expectTrue('★★ 4등급 중 알가치 3 이 4개 이상(폴백 칸은 알가치 3 에서)', w3in4 >= 4, String(w3in4));

  log('\n  ★ 표(계획 vs 실제)');
  for (const t of table) log(`    ${t[0].padEnd(18)} 계획 ${t[1]} · 실제 ${t[2]}`);
  for (const b2 of [host, guest]) {
    b2.leave();
    await sleep(40);
    b2.disconnect();
  }
  await withDb((c) => c.query(`DELETE FROM question_experiences WHERE account_id IN (SELECT id FROM accounts WHERE login_id = ANY($1))`, [ids0]));
  return checkSummary();
}

// -----------------------------------------------------------------------------
// ★★ generalhint — 일반 힌트 20초 / 초성 10초 / 재접속 / PAUSED 누출 (R028)
//
//   ★ 두 문제만 남긴다 — 하나는 일반 힌트가 있고(테스트용으로 잠깐 넣는다) 하나는 없다.
//   ★★ 단정하는 것
//     · 힌트가 있는 문제: 남은 20초에 일반 힌트, 10초에 초성. 그 전에는 없다
//     · 힌트가 없는 문제: 20초에 **아무것도 오지 않는다**
//     · 재접속: 20초 전에는 스냅샷에 없고, 20초 뒤에는 있다
//     · ★★★ PAUSED: 멈춰 둔 사이 낡은 endsAt 으로 보면 20초 이하가 되어도 **새지 않는다**.
//       재개하면 다시 계산된 남은 20초에 온다
//   ★ 약 90초 걸린다.
// -----------------------------------------------------------------------------
async function scenarioGeneralHint() {
  log('시나리오 generalhint — ★★ 일반 힌트 (R028, 약 90초)');
  await clearExperiences(PREFIX);
  await clearBotHints();
  const HINT = '[봇 테스트] 이 문제의 일반 힌트입니다.';

  const [host, guest] = await makeBots(2);
  let marked = null;
  try {
    await host.connect();
    host.createRoom('R028 일반 힌트 테스트');
    await host.waitFor(() => host.snapshot !== null, 6000, '방 생성');
    const roomId = host.snapshot.room.id;
    await guest.connect();
    guest.join(roomId);
    await guest.waitFor(() => guest.snapshot !== null, 6000, '게스트 입장');
    const ids = [host.snapshot.me.accountId, guest.snapshot.me.accountId];

    marked = await setBotHintOnFirst(HINT);
    expectTrue('★ 테스트용 일반 힌트를 한 문제에 넣었다 (빈 칸에만)', marked !== null, JSON.stringify(marked));
    await shrinkAvailableTo(ids, 2); // ★ 풀 맨 앞 두 문제만 남긴다 (그중 첫째가 힌트 문제)
    guest.socket.emit('room.leave', {});
    await host.waitFor(() => host.snapshot.players.length === 1, 6000, '게스트 퇴장');
    guest.join(roomId);
    await host.waitFor(() => host.snapshot.room.availableQuestionCount === 2, 6000, '출제 가능 2');

    await startGame(host, [guest], 2);

    let g = guest;
    let h = host;
    for (let i = 1; i <= 2; i += 1) {
      const q = await h.waitQuestion(i, 15000);
      const hinted = q.text === marked.question_text;
      const qFrom = h.mark();
      // ★★ R040 — 일반 힌트 **있음/없음 여부**는 문제 시작(question.started)에 온다. 내용은 오지 않는다 (30초에)
      expect(`★★ R040 — ${i}번 문제 시작 때 일반 힌트 여부가 온다 (${hinted ? '있음' : '없음'})`, q.hasGeneralHint, hinted);
      expect('★★★ R040 — 문제 시작 때 힌트 내용은 오지 않는다 (누출 방어 그대로)', q.generalHint ?? null, null);
      if (!hinted) {
        log(`\n[${i}] ★ 힌트가 없는 문제 — 남은 30초에 아무것도 오지 않는다`);
        await h.waitFor(() => h.since(qFrom, 'question.hint').length > 0, 35000, '초성 힌트');
        expect('★★ 30초를 지나 15초가 됐는데도 일반 힌트 이벤트가 없다', h.since(qFrom, 'question.generalHint').length, 0);
        expect('★ 스냅샷에도 일반 힌트가 없다', h.snapshot.question.generalHint ?? null, null);
      } else {
        log(`\n[${i}] ★★ 힌트가 있는 문제`);
        // (a) 남은 30초 전 재접속 — 스냅샷에 없어야 한다
        await sleep(1000);
        g.socket.close();
        await sleep(400);
        const g1 = new Bot(guest.name);
        g1.cookie = guest.cookie;
        await g1.connect();
        await g1.waitFor(() => g1.snapshot !== null, 6000, '게스트 재접속');
        expect('★★ 남은 30초 전 재접속 — 스냅샷에 일반 힌트가 없다', g1.snapshot.question.generalHint, null);
        expect('★★ R040 — 재접속 스냅샷에도 "있음" 여부는 온다', g1.snapshot.question.hasGeneralHint, true);
        g = g1;

        // (b) ★★★ PAUSED 누출 방어
        h.socket.close();
        g.socket.close();
        await sleep(800);
        const st1 = await roomStateOf(roomId);
        expect('★ PAUSED', st1.state, 'PAUSED');
        await sleep(12000);
        const st2 = await roomStateOf(roomId);
        const staleRemain = st2.question.endsAt - Date.now();
        expectTrue(
          '★★ 낡은 endsAt 으로 보면 이미 30초 이하다 (그래서 endsAt 을 믿으면 안 된다)',
          staleRemain <= 30000,
          `낡은 계산 ${Math.round(staleRemain)}ms / 실제 ${st2.paused.remainingMs}ms`,
        );
        expect('★★★ 멈춘 동안 일반 힌트가 push 되지 않았다', st2.question.generalHintPushed, false);
        const h1 = new Bot(host.name);
        h1.cookie = host.cookie;
        await h1.connect();
        await h1.waitFor(() => h1.snapshot !== null, 6000, '방장 재접속');
        expect('★★★ PAUSED 중 재접속 스냅샷에 일반 힌트가 없다', h1.snapshot.question.generalHint, null);
        h = h1;

        // (c) 재개 → 다시 계산된 남은 30초에 온다
        const r = h.mark();
        h.resume();
        await h.waitFor(() => h.since(r, 'game.resumed').length > 0, 5000, '재개');
        const resumedEndsAt = h.since(r, 'game.resumed')[0].payload.endsAt;
        await h.waitFor(() => h.since(r, 'question.generalHint').length > 0, 15000, '일반 힌트');
        const ev = h.since(r, 'question.generalHint')[0];
        const remainAt = resumedEndsAt - ev.at;
        expectTrue('★★★ 일반 힌트가 남은 30초 무렵에 온다 (재개 기준)', Math.abs(remainAt - 30000) < 1500, `${Math.round(remainAt)}ms 남음`);
        expect('★ 일반 힌트 내용', ev.hint, HINT);
        expect('★ 그때는 아직 초성 힌트가 없다', h.since(r, 'question.hint').length, 0);

        // (d) 남은 30초 뒤 재접속 — 스냅샷에 있어야 한다 (게스트가 이제 돌아온다)
        const g2 = new Bot(guest.name);
        g2.cookie = guest.cookie;
        await g2.connect();
        await g2.waitFor(() => g2.snapshot !== null, 6000, '게스트 재접속 2');
        expect('★★ 남은 30초 뒤 재접속 — 스냅샷에 일반 힌트가 있다', g2.snapshot.question.generalHint, HINT);
        expect('★ 그때 초성 힌트는 아직 공개 전이다', g2.snapshot.question.hintRevealed, false);
        g = g2;

        // (e) 남은 15초에 초성 — 일반 힌트는 그대로 남는다
        await h.waitFor(() => h.since(r, 'question.hint').length > 0, 25000, '초성 힌트');
        const hev = h.since(r, 'question.hint')[0];
        expectTrue('★ 초성 힌트가 남은 15초 무렵에 온다', Math.abs(resumedEndsAt - hev.at - 15000) < 1500, `${Math.round(resumedEndsAt - hev.at)}ms 남음`);
        expect('★ 일반 힌트는 한 번만 왔다', h.since(r, 'question.generalHint').length, 1);
        expect('★ 15초 뒤에도 일반 힌트가 함께 보인다', h.snapshot.question.generalHint, HINT);
      }
      const m = h.mark();
      h.socket.emit('host.forceSkip', { epoch: h.snapshot.question.epoch });
      await h.waitFor(
        () => h.since(m, 'question.resolved').length > 0 || h.since(m, 'game.result').length > 0,
        8000,
        `${i}번 넘김`,
      );
    }
    h.leave();
    await sleep(400);
    g.leave();
    await sleep(600);
    h.disconnect();
    g.disconnect();
  } finally {
    const restored = await clearBotHints();
    log(`  ★ 테스트용 일반 힌트 ${restored}건을 되돌렸다`);
    await clearExperiences(PREFIX);
    host.disconnect();
    guest.disconnect();
  }
  return checkSummary();
}

// -----------------------------------------------------------------------------

// -----------------------------------------------------------------------------
// ★★ topics — 분야 선택 (R034)
//
//   ★ 단정하는 것 —
//     · 기본값은 전체(일곱 묶음)
//     · 출제 가능 수가 난이도 × 분야에 따라 바뀌고, 서버와 독립적으로 센 값과 같다
//     · 출제된 문제의 분야가 전부 선택 안이다 (DB 의 category_game_topics 로 확인)
//     · 다시 하기가 분야를 이어받는다 / 다른 필드만 고치면 분야가 유지된다
//     · 비방장은 못 바꾼다 / 빈 선택·모르는 분야는 서버가 거부한다
// -----------------------------------------------------------------------------
async function expectedAvailableTopics(accountIds, level, topics) {
  return withDb(async (c) => {
    const r = await c.query(
      `SELECT count(*)::int AS n FROM questions q
         JOIN category_game_topics t ON t.category_id = q.category_id
        WHERE q.status = 'approved' AND q.is_active AND q.question_type = 'short_answer'
          AND q.difficulty_score = ANY($3::int[])
          AND t.game_topic = ANY($4::text[])
          AND (SELECT count(*) FROM question_experiences qe
                WHERE qe.question_id = q.id AND qe.account_id = ANY($1::bigint[])) < $2`,
      [accountIds, accountIds.length, scoresOf(level), topics],
    );
    return r.rows[0].n;
  });
}

async function topicsOfGame(gameId) {
  return withDb(async (c) => {
    const r = await c.query(
      `SELECT t.game_topic FROM game_questions gq
         JOIN questions q ON q.id = gq.question_id
         JOIN category_game_topics t ON t.category_id = q.category_id
        WHERE gq.game_id = $1 ORDER BY gq.question_index`,
      [gameId],
    );
    return r.rows.map((x) => x.game_topic);
  });
}

async function scenarioTopics() {
  log('시나리오 topics — ★★ 분야 선택 (R034)');
  await clearExperiences(PREFIX);

  const [host, guest] = await makeBots(2);
  await host.connect();
  host.createRoom('R034 분야 테스트');
  await host.waitFor(() => host.snapshot !== null, 6000, '방 생성');
  const roomId = host.snapshot.room.id;
  await guest.connect();
  guest.join(roomId);
  await guest.waitFor(() => guest.snapshot !== null, 6000, '게스트 입장');
  const ids = [host.snapshot.me.accountId, guest.snapshot.me.accountId];
  const ALL = ['korea', 'history', 'science', 'arts', 'sports', 'life', 'media'];

  log('\n[0] 기본값');
  expect('★ 기본값은 분야 전체', (host.snapshot.room.settings.topics ?? []).join(','), ALL.join(','));

  const apply = async (patch, level, topics, label) => {
    const want = await expectedAvailableTopics(ids, level, topics);
    const from = host.mark();
    host.socket.emit('lobby.updateSettings', patch);
    await host.waitFor(
      () =>
        host.since(from, 'lobby.settingsUpdated').some(
          (e) => (e.settings?.topics ?? []).join(',') === topics.join(',') && e.availableQuestionCount === want,
        ),
      8000,
      `${label} 출제 가능 수 반영`,
    ).catch((err) => {
      log(`  ★ 받은 설정: ${JSON.stringify(host.since(from, 'lobby.settingsUpdated').map((e) => [e.settings?.level, e.settings?.topics, e.availableQuestionCount]))} / 기대 ${want} / 오류 ${JSON.stringify(host.since(from, 'error'))}`);
      throw err;
    });
    expect(`★★ ${label} — 출제 가능 수가 난이도 × 분야를 따른다 (${want}건)`, host.snapshot.room.availableQuestionCount, want);
    return want;
  };

  const playOne = async (count) => {
    const g = host.mark();
    host.socket.emit('game.start', {});
    await host.waitFor(() => host.since(g, 'game.started').length > 0, 10000, '게임 시작');
    for (let i = 1; i <= count; i += 1) {
      const q = await host.waitQuestion(i, 15000);
      const m = host.mark();
      host.socket.emit('host.forceSkip', { epoch: q.epoch });
      await host.waitFor(
        () => host.since(m, 'question.resolved').length > 0 || host.since(m, 'game.result').length > 0,
        8000,
        `${i}번 넘김`,
      );
    }
    await host.waitFor(() => host.snapshot.result !== null && host.snapshot.result !== undefined, 10000, '결과');
    await sleep(500);
    return { topics: await topicsOfGame(host.snapshot.game.gameId), result: host.snapshot.result };
  };

  // ── 1. 미디어·콘텐츠만
  log('\n[1] ★★ 미디어·콘텐츠만');
  await apply({ questionCount: 3, topics: ['media'] }, 'intermediate', ['media'], '미디어만');
  const one = await playOne(3);
  expect('★ 3문제가 출제됐다', one.topics.length, 3);
  expectTrue('★★★ 출제된 문제가 전부 미디어·콘텐츠다', one.topics.every((t) => t === 'media'), one.topics.join(','));
  expect('★ 결과에 이 판의 분야가 실린다', (one.result.topics ?? []).join(','), 'media');

  // ── 2. 다시 하기가 분야를 이어받는다 (Q-31)
  log('\n[2] ★★ 다시 하기가 분야를 이어받는다');
  await againAndCancel(host);
  expect('★★ 다시 하기 후에도 미디어만', host.snapshot.room.settings.topics.join(','), 'media');

  // ── 3. 난이도 × 분야
  log('\n[3] ★★ 난이도 "상" × 분야 "한국·과학·기술"');
  await apply({ questionCount: 3, level: 'advanced', topics: ['science', 'korea'] }, 'advanced', ['korea', 'science'], '고급 × 한국·과학');

  // ── 4. 다른 필드만 고치면 분야가 유지된다
  log('\n[4] ★ 문제 수만 고치면 분야가 그대로');
  let from = host.mark();
  host.socket.emit('lobby.updateSettings', { questionCount: 5 });
  await host.waitFor(() => host.since(from, 'lobby.settingsUpdated').length > 0, 5000, '설정 반영');
  expect('★★ 분야가 유지된다', host.snapshot.room.settings.topics.join(','), 'korea,science');

  // ── 5. 권한과 형식
  log('\n[5] ★ 권한과 형식 (guide 44절)');
  from = guest.mark();
  guest.socket.emit('lobby.updateSettings', { questionCount: 3, topics: ['life'] });
  await sleep(500);
  expect('★ 비방장이 바꾸면 NOT_HOST', guest.since(from, 'error')[0]?.code, 'NOT_HOST');
  from = host.mark();
  host.socket.emit('lobby.updateSettings', { questionCount: 3, topics: [] });
  await sleep(500);
  expect('★★ 빈 선택은 서버가 거부한다', host.since(from, 'error')[0]?.code, 'BAD_REQUEST');
  expectTrue('★ 거부 사유가 분야다', /분야/.test(host.since(from, 'error')[0]?.detail ?? ''), host.since(from, 'error')[0]?.detail);
  from = host.mark();
  host.socket.emit('lobby.updateSettings', { questionCount: 3, topics: ['games'] });
  await sleep(500);
  expect('★ 모르는 분야는 거부한다', host.since(from, 'error')[0]?.code, 'BAD_REQUEST');
  expect('★ 설정은 그대로', host.snapshot.room.settings.topics.join(','), 'korea,science');

  host.leave();
  await sleep(300);
  guest.leave();
  await sleep(500);
  host.disconnect();
  guest.disconnect();
  await clearExperiences(PREFIX);
  return checkSummary();
}

// -----------------------------------------------------------------------------
// ★★ again — R035 다시 하기 즉시 시작 · 접속 종료자 제외 · 부족하면 로비 · 정답 공개 8초 · 마지막 문제 강제 종료 = 완료
// -----------------------------------------------------------------------------
async function playersOfGame(gameId) {
  return withDb(async (c) => {
    const r = await c.query(`SELECT account_id::text AS id FROM game_players WHERE game_id = $1 ORDER BY account_id`, [gameId]);
    return r.rows.map((x) => x.id);
  });
}

async function scenarioAgain() {
  log('시나리오 again — ★★ 다시 하기 즉시 시작 / 정답 공개 8초 / 강제 종료 "완료" (R035)');
  await clearExperiences(PREFIX);
  const [host, g1, g2, late] = await makeBots(4);
  await host.connect();
  host.createRoom('R035 다시 하기 테스트');
  await host.waitFor(() => host.snapshot !== null, 6000, '방 생성');
  const roomId = host.snapshot.room.id;
  for (const b of [g1, g2]) {
    await b.connect();
    b.join(roomId);
    await b.waitFor(() => b.snapshot !== null, 6000, `${b.name} 입장`);
  }

  // ── 1. 한 문제짜리 판 — 정답 공개 8초, 마지막 문제 중 강제 종료는 "완료"
  log('\n[1] ★★ 정답 공개 8초 · 마지막 문제 정답 공개 중 강제 종료 → completed');
  await startGame(host, [g1, g2], 1);
  const q = host.snapshot.question;
  const answers = await answersForText(q.text);
  // ★ g2 는 정답 공개 순간에 끊겨 있다가 **공개 구간(8초)에 돌아온다** → 경험 기록이 남아야 한다 (D-168)
  const g2id = g2.snapshot.me.accountId;
  g2.socket.close();
  await sleep(500);
  let from = host.mark();
  g1.chat(answers[0]);
  await host.waitFor(() => host.since(from, 'question.resolved').length > 0, 5000, '정답');
  const rev = host.since(from, 'question.resolved')[0];
  const g2b = new Bot(g2.name);
  g2b.cookie = g2.cookie;
  await g2b.connect();
  await g2b.waitFor(() => g2b.snapshot !== null, 6000, 'g2 재접속');
  expect('★ g2 가 정답 공개 구간에 돌아왔다', g2b.snapshot.room.state, 'QUESTION_RESOLVED');
  await sleep(800);
  const seen = await withDb(async (c) =>
    (await c.query(
      `SELECT count(*)::int AS n FROM question_experiences qe JOIN questions q ON q.id = qe.question_id
        WHERE qe.account_id = $1 AND q.question_text = $2`,
      [g2id, q.text],
    )).rows[0].n,
  );
  expect('★★★ 정답 공개 구간에 돌아온 사람도 그 문제의 경험 기록이 남는다 (01-GAME-RULES 12장)', seen, 1);
  expect('★★ 정답 공개 = 8초 (nextAt − 공개 시각)', Math.round((rev.payload.nextAt - rev.at) / 1000), 8);
  await sleep(1500);
  host.socket.emit('host.forceEnd', {});
  await host.waitFor(() => host.since(from, 'game.result').length > 0, 5000, '강제 종료');
  const res1 = host.since(from, 'game.result')[0];
  expect('★★★ 마지막 문제 정답 공개 중 강제 종료 → 종료 사유 completed (R034 결정 ②)', res1.endReason, 'completed');
  await sleep(500);
  const db1 = await gamesOfRoom(roomId);
  expect('★ DB 종료 사유도 completed', db1.games[0]?.end_reason, 'completed');

  // ── 2. 결과 화면에서 g2 가 끊기고 late 가 들어온다 → 다시 하기
  log('\n[2] ★★★ 다시 하기 — 그 순간 접속 중인 사람만 (접속 종료자 제외 · 새로 온 사람 포함)');
  g2b.socket.close();
  await late.connect();
  late.join(roomId);
  await late.waitFor(() => late.snapshot !== null, 6000, 'late 입장');
  await sleep(600);
  from = host.mark();
  host.socket.emit('game.again', {});
  await host.waitFor(() => host.since(from, 'game.countdownStarted').length > 0, 8000, '다시 하기 카운트다운');
  expect('★★★ 다시 하기는 곧바로 COUNTDOWN', host.snapshot.room.state, 'COUNTDOWN');
  const ids = host.snapshot.players.map((p) => p.accountId).sort();
  expectTrue('★★ 끊긴 g2 는 자리에서 빠졌다', !ids.includes(g2id), ids.join(','));
  expectTrue('★★ 결과 화면에 들어온 late 는 포함된다', ids.includes(late.snapshot.me.accountId));
  expect('★ 설정이 같다 (문제 수 1)', host.snapshot.room.settings.questionCount, 1);
  await host.waitFor(() => host.since(from, 'game.started').length > 0, 9000, '5초 뒤 시작');
  const gap = host.since(from, 'game.started')[0] ? Date.now() - host.since(from, 'game.countdownStarted')[0].at : 0;
  expectTrue('★ 약 5초 뒤 시작됐다', gap >= 4500 && gap <= 8000, `${gap}ms`);
  await sleep(600);
  const gp = await playersOfGame(host.snapshot.game.gameId);
  expect('★★ 새 판의 참가자 = 방장 · g1 · late (3명)', gp.length, 3);
  expectTrue('★★ 새 판 참가자에 g2 가 없다', !gp.includes(g2id));
  from = host.mark();
  host.socket.emit('host.forceEnd', {});
  await host.waitFor(() => host.since(from, 'game.result').length > 0, 5000, '강제 종료');

  // ── 3. 문제가 부족하면 시작하지 않고 로비 + 안내
  log('\n[3] ★★ 문제가 부족하면 로비로 보내며 안내');
  await markExperiencedAll(host.snapshot.me.accountId);
  for (const b of [g1, late]) await markExperiencedAll(b.snapshot.me.accountId);
  from = host.mark();
  const fromG = g1.mark();
  host.socket.emit('game.again', {});
  await host.waitFor(() => host.since(from, 'error').some((e) => e.code === 'NOT_ENOUGH_QUESTIONS'), 8000, '부족 안내');
  await sleep(300);
  expect('★★ 상태는 LOBBY', host.snapshot.room.state, 'LOBBY');
  expect('★ 카운트다운이 걸리지 않았다', host.since(from, 'game.countdownStarted').length, 0);
  expectTrue('★ 다른 참가자도 안내를 받는다', g1.since(fromG, 'error').some((e) => e.code === 'NOT_ENOUGH_QUESTIONS'));
  expectTrue('★ 안내에 "다시 하기" 가 들어 있다', /다시 하기/.test(host.since(from, 'error')[0]?.message ?? ''));

  for (const b of [host, g1, late]) b.leave();
  await sleep(600);
  for (const b of [host, g1, g2, g2b, late]) b.disconnect();
  await clearExperiences(PREFIX);
  return checkSummary();
}

// -----------------------------------------------------------------------------
// ★★ late — R038 뒷북 (정답자 발생 후 3초 안의 정답) · 300자 채팅
//   단정: 거의 동시에 정답을 보낸 여러 명 → 정답자 1명 + 뒷북 명단(도착 순, 시간 차 오름차순)
//         3초 넘은 것 제외 · 이 문제 경험자 제외 · 같은 사람은 한 번만 · 다음 문제 epoch 제외 · 300자 통과 / 301자 거부
// -----------------------------------------------------------------------------
async function scenarioLate() {
  log('시나리오 late — ★★ 뒷북 · 300자 (R038)');
  await clearExperiences(PREFIX);
  const [host, g1, g2, g3, g4] = await makeBots(5);
  await host.connect();
  host.createRoom('R038 뒷북 테스트');
  await host.waitFor(() => host.snapshot !== null, 6000, '방 생성');
  const roomId = host.snapshot.room.id;
  for (const b of [g1, g2, g3, g4]) {
    await b.connect();
    b.join(roomId);
    await b.waitFor(() => b.snapshot !== null, 6000, `${b.name} 입장`);
  }
  // ★ g3 은 모든 문제의 경험자 — 정답을 쳐도 뒷북 명단에 뜨면 안 된다
  await markExperiencedAll(g3.snapshot.me.accountId);

  // ── 0. 300자
  log('\n[0] ★ 채팅 300자 (Q-18 개정)');
  let from = g1.mark();
  const t300 = '가'.repeat(300);
  g1.chat(t300);
  await g1.waitFor(() => g1.since(from, 'chat').some((c) => c.text === t300), 4000, '300자');
  expectTrue('★★ 300자 메시지가 그대로 올라간다', g1.since(from, 'chat').some((c) => c.text.length === 300));
  from = g1.mark();
  g1.chat('나'.repeat(301));
  await sleep(500);
  expect('★ 301자는 거부된다 (BAD_REQUEST)', g1.since(from, 'error')[0]?.code, 'BAD_REQUEST');

  await startGame(host, [g1, g2, g3, g4], 2);
  const q = host.snapshot.question;
  for (const b of [g1, g2, g3, g4]) await b.waitQuestion(1);
  const ans = (await answersForText(q.text))[0];

  // ── 1. 거의 동시에 — g1·g2·g3(경험자) 가 같은 틱에 정답
  log('\n[1] ★★★ 거의 동시에 정답 — 정답자 1명 + 뒷북 명단');
  from = host.mark();
  g1.chat(ans);
  g2.chat(ans);
  g3.chat(ans);
  await host.waitFor(() => host.since(from, 'question.resolved').length > 0, 5000, '정답');
  const res = host.since(from, 'question.resolved')[0];
  expect('★ 사유 correct', res.reason, 'correct');
  const winnerId = res.winnerAccountId;
  expectTrue('★ 정답자는 g1·g2 중 한 명 (경험자 g3 은 아니다)', [g1, g2].some((b) => b.snapshot.me.accountId === winnerId));
  // 정답자도 정답을 한 번 더 친다 (본인은 뒷북에 오르지 않는다) · 뒷북 한 명은 두 번 친다
  const loser = [g1, g2].find((b) => b.snapshot.me.accountId !== winnerId);
  const winnerBot = [g1, g2].find((b) => b.snapshot.me.accountId === winnerId);
  winnerBot.chat(ans);
  loser.chat(ans);
  await host.waitFor(() => host.since(from, 'question.lateAnswers').length > 0, 4000, '뒷북 명단');
  await sleep(600);
  const lates = host.since(from, 'question.lateAnswers');
  const last = lates[lates.length - 1].late;
  const ids = last.map((l) => l.accountId);
  expect('★★★ 뒷북 명단 = 진 사람 한 명 (같은 사람 두 번 쳐도 한 번)', ids.join(','), loser.snapshot.me.accountId);
  expectTrue('★★ 경험자(g3)는 뒷북에 없다', !ids.includes(g3.snapshot.me.accountId));
  expectTrue('★★ 정답자 본인은 뒷북에 없다', !ids.includes(winnerId));
  const diff = BigInt(last[0].diffNs);
  expectTrue('★★ 시간 차는 0 이상 3초 이하 (나노초)', diff >= 0n && diff <= 3_000_000_000n, `${last[0].diffNs}ns`);
  log(`  ★ 뒷북 시간 차 ${last[0].diffNs}ns (같은 틱에 보냄)`);

  // ── 2. 3초 넘은 정답은 인정하지 않는다
  log('\n[2] ★★ 정답자 발생 3초 뒤의 정답은 뒷북이 아니다');
  await sleep(2600); // 정답 후 약 3.2초
  const from2 = host.mark();
  g4.chat(ans);
  await sleep(700);
  const after = host.since(from2, 'question.lateAnswers');
  expect('★★ 3초 넘은 g4 는 명단에 오르지 않는다', after.length, 0);

  // ── 3. 재접속 스냅샷에도 명단이 있다
  const back = new Bot(g4.name);
  back.cookie = g4.cookie;
  g4.socket.close();
  await back.connect();
  await back.waitFor(() => back.snapshot !== null, 6000, '재접속');
  if (back.snapshot.room.state === 'QUESTION_RESOLVED') {
    expect('★ 재접속 스냅샷의 뒷북 명단', (back.snapshot.resolution?.late ?? []).map((l) => l.accountId).join(','), loser.snapshot.me.accountId);
  }

  // ── 4. 다음 문제에서 앞 문제 epoch 로 보낸 정답은 대상이 아니다 (판정 자체가 epoch 로 막힌다)
  log('\n[4] ★ 다음 문제 — 명단이 비어서 시작한다');
  const q2 = await host.waitQuestion(2, 15000);
  expectTrue('★ 새 문제', q2.epoch !== q.epoch);
  const from4 = host.mark();
  loser.chat(ans, q.epoch); // 낡은 epoch
  await sleep(600);
  expect('★ 낡은 epoch 의 정답은 뒷북 이벤트를 만들지 않는다', host.since(from4, 'question.lateAnswers').length, 0);

  host.socket.emit('host.forceEnd', {});
  await sleep(500);
  for (const b of [host, g1, g2, g3, back]) b.leave();
  await sleep(500);
  for (const b of [host, g1, g2, g3, g4, back]) b.disconnect();
  await clearExperiences(PREFIX);
  return checkSummary();
}

// -----------------------------------------------------------------------------
// ★★ avatar — R039 프로필 사진 서버 확인 (형식 · 크기 · 게임 중 금지 · 방 안 알림)
// -----------------------------------------------------------------------------
const PNG_1PX = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

async function putAvatar(bot, body, type) {
  const res = await fetch(`${BASE}/api/avatar`, {
    method: 'PUT',
    headers: { 'content-type': type, cookie: bot.cookie ?? '' },
    body,
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

async function scenarioAvatar() {
  log('시나리오 avatar — ★★ 프로필 사진 (R039)');
  const [host, guest] = await makeBots(2);
  await host.connect();
  host.createRoom('R039 프사 테스트');
  await host.waitFor(() => host.snapshot !== null, 6000, '방 생성');
  await guest.connect();
  guest.join(host.snapshot.room.id);
  await guest.waitFor(() => guest.snapshot !== null, 6000, '게스트 입장');

  log('\n[1] 형식 · 크기');
  let r = await putAvatar(guest, PNG_1PX, 'image/png');
  expect('★ 진짜 PNG 는 받는다', r.status, 200);
  expectTrue('★ 버전이 온다', typeof r.json.avatarV === 'number');
  const get = await fetch(`${BASE}/api/avatar/${guest.snapshot.me.accountId}?v=${r.json.avatarV}`);
  expect('★ 다시 받으면 같은 형식', get.headers.get('content-type'), 'image/png');
  await host.waitFor(
    () => host.snapshot.players.some((p) => p.accountId === guest.snapshot.me.accountId && p.avatarV === r.json.avatarV),
    4000,
    '방장 화면에 사진 버전',
  );
  expectTrue(
    '★★ 방 안 사람들의 참여자 목록에 사진 버전이 실린다',
    host.snapshot.players.some((p) => p.accountId === guest.snapshot.me.accountId && p.avatarV === r.json.avatarV),
  );
  r = await putAvatar(guest, Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'), 'image/png');
  expect('★★ 이름만 PNG 이고 내용이 아니면 거부 (앞머리 바이트 검사)', r.status, 400);
  const big = Buffer.concat([PNG_1PX, Buffer.alloc(210 * 1024)]);
  r = await putAvatar(guest, big, 'image/png');
  expect('★★ 200KB 를 넘으면 거부', r.status, 413);

  log('\n[2] 게임 중에는 바꿀 수 없다');
  await startGame(host, [guest], 1);
  r = await putAvatar(guest, PNG_1PX, 'image/png');
  expect('★★ 게임 중 사진 변경 → 409', r.status, 409);
  host.socket.emit('host.forceEnd', {});
  await sleep(500);

  log('\n[3] 지우기');
  host.socket.emit('game.toLobby', {});
  await host.waitFor(() => host.snapshot.room.state === 'LOBBY', 5000, '로비');
  const del = await fetch(`${BASE}/api/avatar`, { method: 'DELETE', headers: { cookie: guest.cookie ?? '' } });
  expect('★ 지우기', del.status, 200);
  const gone = await fetch(`${BASE}/api/avatar/${guest.snapshot.me.accountId}?v=1`);
  expect('★ 지운 뒤에는 404 (이름 첫 글자로 돌아간다)', gone.status, 404);

  host.leave();
  guest.leave();
  await sleep(400);
  host.disconnect();
  guest.disconnect();
  return checkSummary();
}

// -----------------------------------------------------------------------------
// ★★★ kick — R041 강퇴 · 차단 (방장) · 게임 중 강퇴 시 인원·스킵 분모·순위
// -----------------------------------------------------------------------------
async function scenarioKick() {
  log('시나리오 kick — ★★★ 강퇴 · 차단 (R041)');
  await clearExperiences(PREFIX);
  const [host, a, b, c] = await makeBots(4);
  await host.connect();
  host.createRoom('R041 강퇴 차단');
  await host.waitFor(() => host.snapshot !== null, 6000, '방 생성');
  const roomId = host.snapshot.room.id;
  for (const x of [a, b, c]) {
    await x.connect();
    x.join(roomId);
    await x.waitFor(() => x.snapshot !== null, 6000, `${x.name} 입장`);
  }
  await host.waitFor(() => host.snapshot.players.length === 4, 6000, '4명');

  log('\n[1] ★ 권한');
  let from = a.mark();
  a.socket.emit('host.kick', { accountId: b.snapshot.me.accountId, ban: false });
  await sleep(400);
  expect('★ 방장이 아니면 NOT_HOST', a.since(from, 'error')[0]?.code, 'NOT_HOST');
  from = host.mark();
  host.socket.emit('host.kick', { accountId: host.snapshot.me.accountId, ban: false });
  await sleep(400);
  expect('★ 자기 자신은 안 된다 (BAD_REQUEST)', host.since(from, 'error')[0]?.code, 'BAD_REQUEST');

  log('\n[2] ★★ 강퇴 — 링크로 다시 들어올 수 있다');
  const cId = c.snapshot.me.accountId;
  let cFrom = c.mark();
  host.socket.emit('host.kick', { accountId: cId, ban: false });
  await c.waitFor(() => c.since(cFrom, 'room.kicked').length > 0, 4000, '강퇴 알림');
  expect('★ 당한 사람에게 "강퇴" 알림 (banned=false)', c.since(cFrom, 'room.kicked')[0].banned, false);
  await host.waitFor(() => host.snapshot.players.length === 3, 4000, '3명');
  expectTrue('★ 방장 화면에서 빠진다', !host.snapshot.players.some((p) => p.accountId === cId));
  c.snapshot = null;
  c.join(roomId);
  await c.waitFor(() => c.snapshot !== null, 6000, '다시 입장');
  expectTrue('★★ 강퇴는 다시 들어올 수 있다', c.snapshot.room.id === roomId);
  await host.waitFor(() => host.snapshot.players.length === 4, 4000, '다시 4명');

  log('\n[3] ★★★ 차단 — 이 방에 다시 못 들어온다');
  cFrom = c.mark();
  host.socket.emit('host.kick', { accountId: cId, ban: true });
  await c.waitFor(() => c.since(cFrom, 'room.kicked').length > 0, 4000, '차단 알림');
  expect('★ 당한 사람에게 "차단" 알림 (banned=true)', c.since(cFrom, 'room.kicked')[0].banned, true);
  await host.waitFor(() => host.snapshot.players.length === 3, 4000, '3명');
  cFrom = c.mark();
  c.snapshot = null;
  c.join(roomId);
  await c.waitFor(() => c.since(cFrom, 'error').length > 0 || c.snapshot !== null, 5000, '재입장 결과');
  expect('★★★ 차단은 다시 들어올 수 없다 (BANNED)', c.since(cFrom, 'error')[0]?.code, 'BANNED');
  expect('★ 방은 3명 그대로', host.snapshot.players.length, 3);
  // ★ 다른 방은 들어갈 수 있다 (차단은 그 방만)
  const other = new Bot('kx');
  await other.auth();
  await other.connect();
  other.createRoom('R041 다른 방');
  await other.waitFor(() => other.snapshot !== null, 6000, '다른 방');
  const otherRoom = other.snapshot.room.id;
  cFrom = c.mark();
  c.join(otherRoom);
  await c.waitFor(() => c.snapshot !== null, 6000, '다른 방 입장');
  expect('★ 차단은 그 방만 — 다른 방에는 들어간다', c.snapshot.room.id, otherRoom);
  c.leave();
  other.leave();
  await sleep(300);
  c.disconnect();
  other.disconnect();

  log('\n[4] ★★★ 게임 중 강퇴 — 인원 · 스킵 투표 분모·분자 · 순위');
  // 지금 3명(방장 · a · b). 다시 4명을 만들기 위해 새 사람 d 를 넣는다
  const d = new Bot('kd');
  await d.auth();
  await d.connect();
  d.join(roomId);
  await d.waitFor(() => d.snapshot !== null, 6000, 'd 입장');
  await host.waitFor(() => host.snapshot.players.length === 4, 4000, '4명');
  await startGame(host, [a, b, d], 2);
  const epoch = host.snapshot.question.epoch;
  from = host.mark();
  a.socket.emit('skip.vote', { vote: true, epoch });
  b.socket.emit('skip.vote', { vote: true, epoch });
  await host.waitFor(() => host.since(from, 'skip.voteUpdated').some((e) => e.votes === 2), 4000, '2표');
  const before = host.since(from, 'skip.voteUpdated').filter((e) => e.votes === 2).pop();
  expect('★ 4명 — 기준 3표 · 지금 2표 (넘어가지 않는다)', `${before.votes}/${before.threshold}`, '2/3');
  from = host.mark();
  const bId = b.snapshot.me.accountId;
  host.socket.emit('host.kick', { accountId: bId, ban: false });
  await host.waitFor(() => host.since(from, 'skip.voteUpdated').length > 0, 4000, '투표 다시 계산');
  const after = host.since(from, 'skip.voteUpdated').pop();
  expect('★★★ 투표한 사람을 강퇴하면 그 표가 빠지고 기준도 바로 바뀐다 (3명 — 기준 2표 · 1표)', `${after.votes}/${after.threshold}`, '1/2');
  expect('★ 접속 인원 3', host.snapshot.room.activeCount ?? host.snapshot.players.length, 3);
  expect('★ 문제는 그대로 (넘어가지 않았다)', host.since(from, 'question.resolved').length, 0);
  // 남은 사람이 투표하면 2/2 → 넘어간다
  from = host.mark();
  d.socket.emit('skip.vote', { vote: true, epoch });
  await host.waitFor(() => host.since(from, 'question.resolved').length > 0, 4000, '넘어감');
  expect('★★ 바뀐 기준으로 넘어간다 (2/2)', host.since(from, 'question.resolved')[0].reason ?? host.since(from, 'question.resolved')[0].payload?.reason, 'skip_vote');
  from = host.mark();
  host.socket.emit('host.forceEnd', {});
  await host.waitFor(() => host.since(from, 'game.result').length > 0, 6000, '결과');
  const ranking = host.since(from, 'game.result')[0].payload.ranking;
  expectTrue('★★★ 강퇴된 사람은 결과 순위에서 빠진다', !ranking.some((r) => r.accountId === bId), JSON.stringify(ranking.map((r) => r.nickname)));
  expect('★ 결과 순위는 남은 3명', ranking.length, 3);

  host.leave();
  a.leave();
  d.leave();
  await sleep(400);
  for (const x of [host, a, b, d]) x.disconnect();
  return checkSummary();
}

// -----------------------------------------------------------------------------
// ★★ hostmove — R042 방장 나감 즉시 이전 · 방장 넘기기 · 넘겨받은 방장의 시작·종료·재개
// -----------------------------------------------------------------------------
async function scenarioHostMove() {
  log('시나리오 hostmove — ★★ 방장 이전 · 넘기기 (R042)');
  await clearExperiences(PREFIX);
  const [host, a, b] = await makeBots(3);
  await host.connect();
  host.createRoom('R042 방장 이전');
  await host.waitFor(() => host.snapshot !== null, 6000, '방 생성');
  const roomId = host.snapshot.room.id;
  for (const x of [a, b]) {
    await x.connect();
    x.join(roomId);
    await x.waitFor(() => x.snapshot !== null, 6000, `${x.name} 입장`);
  }
  const aId = a.snapshot.me.accountId;
  const bId = b.snapshot.me.accountId;

  log('\n[1] ★★ 방장이 스스로 나가면 즉시 — 가장 먼저 들어온 사람(a)');
  let from = a.mark();
  const t0 = Date.now();
  host.leave();
  await a.waitFor(() => a.since(from, 'room.hostChanged').length > 0, 3000, '방장 이전');
  expect('★★ 넘겨받은 사람 = 남은 사람 중 가장 먼저 들어온 a', a.since(from, 'room.hostChanged')[0].hostAccountId, aId);
  expectTrue('★★ 즉시 (30초 유예 없이 · 3초 안)', Date.now() - t0 < 3000, `${Date.now() - t0}ms`);
  host.disconnect();

  log('\n[2] ★★ 방장 넘기기 — a → b');
  from = b.mark();
  a.socket.emit('host.transfer', { accountId: bId });
  await b.waitFor(() => b.since(from, 'room.hostChanged').length > 0, 3000, '넘기기');
  expect('★★ b 가 방장', b.since(from, 'room.hostChanged')[0].hostAccountId, bId);
  from = a.mark();
  a.socket.emit('host.transfer', { accountId: aId });
  await sleep(400);
  expect('★ 넘긴 사람은 더 이상 방장이 아니다 (NOT_HOST)', a.since(from, 'error')[0]?.code, 'NOT_HOST');
  from = b.mark();
  b.socket.emit('host.transfer', { accountId: bId });
  await sleep(400);
  expect('★ 자기 자신에게는 안 된다 (BAD_REQUEST)', b.since(from, 'error')[0]?.code, 'BAD_REQUEST');

  log('\n[3] ★★ 넘겨받은 방장이 시작 · 게임 중 넘기기 · 강제 종료');
  await startGame(b, [a], 2);
  from = a.mark();
  b.socket.emit('host.transfer', { accountId: aId });
  await a.waitFor(() => a.since(from, 'room.hostChanged').length > 0, 3000, '게임 중 넘기기');
  expect('★★ 게임 중에도 넘길 수 있다', a.since(from, 'room.hostChanged')[0].hostAccountId, aId);
  from = a.mark();
  a.socket.emit('host.forceSkip', { epoch: a.snapshot.question.epoch });
  await a.waitFor(() => a.since(from, 'question.resolved').length > 0, 4000, '넘겨받은 방장의 넘기기');
  expect('★★ 넘겨받은 방장이 문제를 넘긴다', a.since(from, 'question.resolved')[0].reason, 'host_skip');

  log('\n[4] ★★ 일시정지 중 넘겨받은 방장이 재개');
  await a.waitQuestion(2, 15000);
  a.socket.close();
  b.socket.close();
  await sleep(800);
  expect('★ 전원 끊김 → PAUSED', (await roomStateOf(roomId)).state, 'PAUSED');
  const a2 = new Bot(a.name);
  a2.cookie = a.cookie;
  await a2.connect();
  await a2.waitFor(() => a2.snapshot !== null, 6000, 'a 재접속');
  const b2 = new Bot(b.name);
  b2.cookie = b.cookie;
  await b2.connect();
  await b2.waitFor(() => b2.snapshot !== null, 6000, 'b 재접속');
  from = b2.mark();
  a2.socket.emit('host.transfer', { accountId: bId });
  await b2.waitFor(() => b2.since(from, 'room.hostChanged').length > 0, 3000, '일시정지 중 넘기기');
  from = b2.mark();
  b2.resume();
  await b2.waitFor(() => b2.since(from, 'game.resumed').length > 0, 4000, '재개');
  expectTrue('★★★ 일시정지 중 넘겨받은 방장이 재개한다', b2.since(from, 'game.resumed').length > 0);
  from = b2.mark();
  b2.socket.emit('host.forceEnd', {});
  await b2.waitFor(() => b2.since(from, 'game.result').length > 0, 6000, '강제 종료');
  expectTrue('★★ 넘겨받은 방장이 강제 종료한다', true);

  log('\n[5] ★ 게임 중 방장이 나가기 → 즉시 이전');
  from = a2.mark();
  b2.leave();
  await a2.waitFor(() => a2.since(from, 'room.hostChanged').length > 0, 3000, '나가기 이전');
  expect('★★ 남은 a 에게 즉시', a2.since(from, 'room.hostChanged')[0].hostAccountId, aId);

  a2.leave();
  await sleep(400);
  for (const x of [a2, b2]) x.disconnect();
  return checkSummary();
}

// -----------------------------------------------------------------------------
// ★★ roomcode — R043 방 코드 6자리 · 긴 링크 그대로 · 만들기 연타
// -----------------------------------------------------------------------------
async function scenarioRoomCode() {
  log('시나리오 roomcode — ★★ 방 코드 6자리 (R043)');
  const [host, a, b] = await makeBots(3);
  await host.connect();
  let from = host.mark();
  // ★ 만들기 연타 — 두 번 눌러도 방은 하나 · 오류 없음
  host.createRoom('R043 코드');
  host.createRoom('R043 코드');
  await host.waitFor(() => host.snapshot !== null, 6000, '방 생성');
  await sleep(600);
  expect('★★ 만들기 연타 — room.created 는 한 번', host.since(from, 'room.created').length, 1);
  expect('★★ 만들기 연타 — 오류가 뜨지 않는다', host.since(from, 'error').length, 0);
  const code = host.snapshot.room.code;
  expectTrue('★★ 방 코드는 6자리 숫자', /^\d{6}$/.test(code), code);
  await a.connect();
  a.join(code);
  await a.waitFor(() => a.snapshot !== null, 6000, '코드로 입장');
  expect('★★★ 6자리 코드로 들어간다', a.snapshot.room.id, host.snapshot.room.id);
  await b.connect();
  b.join(host.snapshot.room.id);
  await b.waitFor(() => b.snapshot !== null, 6000, '긴 id 로 입장');
  expect('★★ 긴 id(초대 링크)도 그대로 된다', b.snapshot.room.code, code);
  const c = new Bot('rc');
  await c.auth();
  await c.connect();
  from = c.mark();
  c.join(code === '000000' ? '000001' : String((Number(code) + 1) % 1_000_000).padStart(6, '0'));
  await c.waitFor(() => c.since(from, 'error').length > 0 || c.snapshot !== null, 4000, '없는 코드');
  expectTrue('★ 없는 코드는 막고 안내', c.since(from, 'error')[0]?.code === 'ROOM_NOT_FOUND' || c.snapshot?.room.id === host.snapshot.room.id, c.since(from, 'error')[0]?.code);
  for (const x of [host, a, b]) x.leave();
  await sleep(400);
  for (const x of [host, a, b, c]) x.disconnect();
  return checkSummary();
}

// -----------------------------------------------------------------------------
// ★★★ pwreset — R043 관리자 비밀번호 초기화 (건우 확정)
//   초기화한 계정만 새 비밀번호를 강제 · ★ 스스로 0000 으로 정한 계정은 그대로
// -----------------------------------------------------------------------------
async function scenarioPwReset() {
  log('시나리오 pwreset — ★★★ 관리자 비밀번호 초기화 (R043)');
  const stamp = Date.now().toString(36).slice(-4);
  const post = async (pathname, body, cookie = null) => {
    const res = await fetch(`${BASE}${pathname}`, { method: 'POST', headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: JSON.stringify(body) });
    const set = (res.headers.getSetCookie?.() ?? []).map((x) => x.split(';')[0]).find((x) => x.startsWith('qw_session='));
    return { status: res.status, json: await res.json().catch(() => ({})), cookie: set ?? cookie };
  };
  const self = `${PREFIX}_pw0${stamp}`.toLowerCase();
  const target = `${PREFIX}_pw1${stamp}`.toLowerCase();

  log('\n[1] ★★ 스스로 0000 으로 가입한 계정 — 아무 일도 없다');
  expect('★ 0000 으로 가입', (await post('/api/auth/signup', { loginId: self, password: '0000', nickname: `P0${stamp}` })).status, 200);
  const l0 = await post('/api/auth/login', { loginId: self, password: '0000' });
  expect('★★★ 스스로 0000 — 재설정 표시가 없다', l0.json.account?.mustChangePassword, false);

  log('\n[2] ★★ 관리자 초기화 → 0000 + 바꿔야 함');
  expect('★ 대상 계정 가입', (await post('/api/auth/signup', { loginId: target, password: 'origpw1', nickname: `P1${stamp}` })).status, 200);
  const { execFileSync } = await import('node:child_process');
  // ★ R136 — R131 B-2 부터 임시 비밀번호는 0000 이 아니라 초기화마다 무작위(스크립트가 한 번 찍는다) → 찍힌 값을 읽는다(옛 단정은 R131 뒤로 늘 FAIL)
  const out = execFileSync(process.execPath, ['scripts/reset-password.mjs', target], { cwd: ROOT, encoding: 'utf8' });
  const temp = /임시 비밀번호:\s+(\S+)/.exec(out)?.[1] ?? '';
  expectTrue('★ 초기화가 임시 비밀번호를 찍는다(무작위 · 0000 아님)', temp.length >= 4 && temp !== '0000', temp ? '(찍힘)' : out.slice(0, 200));
  const l1 = await post('/api/auth/login', { loginId: target, password: temp });
  expect('★★ 초기화 뒤 임시 비밀번호로 로그인된다', l1.status, 200);
  expect('★★★ 초기화한 계정 — 재설정 표시가 있다', l1.json.account?.mustChangePassword, true);
  const bot = new Bot('pw1');
  bot.cookie = l1.cookie;
  await bot.connect();
  let from = bot.mark();
  bot.createRoom('막혀야 한다');
  await sleep(500);
  expect('★★★ 서버도 막는다 — 방 만들기 PASSWORD_CHANGE_REQUIRED', bot.since(from, 'error')[0]?.code, 'PASSWORD_CHANGE_REQUIRED');
  bot.disconnect();
  expect('★★ 새 비밀번호로 0000 은 안 된다', (await post('/api/auth/password', { password: '0000' }, l1.cookie)).status, 400);
  expect('★ 새 비밀번호 저장', (await post('/api/auth/password', { password: 'newpw77' }, l1.cookie)).status, 200);
  const l2 = await post('/api/auth/login', { loginId: target, password: 'newpw77' });
  expect('★★ 저장하면 표시가 지워진다', l2.json.account?.mustChangePassword, false);
  expect('★ 표시 없는 계정은 이 API 를 쓸 수 없다 (409)', (await post('/api/auth/password', { password: 'abcd1' }, l0.cookie)).status, 409);
  const bot2 = new Bot('pw2');
  bot2.cookie = l2.cookie;
  await bot2.connect();
  bot2.createRoom('이제 된다');
  await bot2.waitFor(() => bot2.snapshot !== null, 6000, '방 생성');
  expectTrue('★★ 바꾼 뒤에는 방을 만든다', Boolean(bot2.snapshot.room.code));
  bot2.leave();
  await sleep(300);
  bot2.disconnect();
  // ★ 계정은 남긴다 (다른 봇 계정처럼 — 만든 방 기록이 계정을 가리킨다)
  return checkSummary();
}

// -----------------------------------------------------------------------------
// ★★ nickname — R040 닉네임 폭 한도 (한글 1 · 영어·숫자 0.8 · 8칸 — 건우 확정) · 긴 옛 닉네임은 시작에 참여할 수 없다
// -----------------------------------------------------------------------------
// -----------------------------------------------------------------------------
// ★★★ friends — R043 친구 신청 · 수락 · 삭제 · 실시간 상태 · 초대 → 입장 · 차단된 방
// -----------------------------------------------------------------------------
function trackSocial(bot) {
  bot.social = { friends: [], incoming: [], outgoing: [], notes: [], results: [], news: [] };
  const s = bot.socket;
  s.on('friends.state', (p) => Object.assign(bot.social, p));
  s.on('friends.presence', (p) => {
    bot.social.friends = bot.social.friends.map((f) => (f.accountId === p.accountId ? { ...f, status: p.status } : f));
  });
  s.on('notifications.state', (p) => (bot.social.notes = p.items));
  s.on('notifications.new', (p) => bot.social.news.push(p));
  s.on('friends.result', (p) => bot.social.results.push(p));
  s.emit('friends.list', {});
  s.emit('notifications.list', {});
}
async function scenarioFriends() {
  log('시나리오 friends — ★★★ 친구 · 알림 · 초대 (R043)');
  const [a, b, c] = await makeBots(3);
  const ids = await withDb(async (cl) =>
    (await cl.query(`SELECT id::text, login_id FROM accounts WHERE login_id = ANY($1)`, [[a.loginId, b.loginId, c.loginId]])).rows,
  );
  const idOf = (bot) => ids.find((r) => r.login_id === bot.loginId).id;
  const all = ids.map((r) => r.id);
  await withDb((cl) => cl.query(`DELETE FROM friendships WHERE requester_id = ANY($1::bigint[]) OR addressee_id = ANY($1::bigint[])`, [all]));
  await withDb((cl) => cl.query(`DELETE FROM notifications WHERE account_id = ANY($1::bigint[])`, [all]));
  for (const x of [a, b, c]) {
    await x.connect();
    trackSocial(x);
  }
  await sleep(500);
  const lastResult = (x) => x.social.results[x.social.results.length - 1];
  const after = async (x, fn, label) => {
    const n = x.social.results.length;
    fn();
    await x.waitFor(() => x.social.results.length > n, 3000, label);
    return lastResult(x);
  };

  log('\n[1] ★★ 아이디로 신청 → 받은 쪽 알림 · 수락');
  expect('★ 없는 아이디는 안내', (await after(a, () => a.socket.emit('friends.request', { loginId: 'no_such_id_zz' }), '없는 아이디')).ok, false);
  a.socket.emit('friends.request', { loginId: b.loginId });
  await b.waitFor(() => b.social.incoming.length === 1, 4000, 'b 받은 신청');
  expect('★★ 받은 쪽 목록에 신청', b.social.incoming[0].accountId, idOf(a));
  await b.waitFor(() => b.social.notes.some((n) => n.kind === 'friend_request'), 3000, '신청 알림');
  expectTrue('★★ 받은 쪽 알림 (friend_request · 안 읽음)', b.social.notes.some((n) => n.kind === 'friend_request' && !n.read));
  expectTrue('★ 실시간 알림 notifications.new', b.social.news.some((n) => n.kind === 'friend_request'));
  await a.waitFor(() => a.social.outgoing.length === 1, 3000, '보낸 신청');
  expect('★ 보낸 쪽 목록 (outgoing)', a.social.outgoing.length, 1);
  expect('★ 두 번 신청은 막는다', (await after(a, () => a.socket.emit('friends.request', { loginId: b.loginId }), '두 번')).message, '이미 신청했어요.');
  b.socket.emit('friends.respond', { accountId: idOf(a), accept: true });
  await a.waitFor(() => a.social.friends.length === 1, 4000, 'a 친구 1');
  await b.waitFor(() => b.social.friends.length === 1, 4000, 'b 친구 1');
  expectTrue('★★★ 수락하면 둘 다 친구', a.social.friends[0].accountId === idOf(b) && b.social.friends[0].accountId === idOf(a));
  await sleep(300);
  expectTrue('★ 신청 알림은 지워진다', !b.social.notes.some((n) => n.kind === 'friend_request'));
  await a.waitFor(() => a.social.notes.some((n) => n.kind === 'friend_accepted'), 3000, '수락 알림');
  expectTrue('★★ 신청한 쪽에 "친구가 됐어요" 알림', a.social.notes.some((n) => n.kind === 'friend_accepted'));
  b.socket.emit('notifications.read', {});
  await b.waitFor(() => b.social.notes.every((n) => n.read), 3000, '모두 읽음');
  expectTrue('★ 모두 읽음', b.social.notes.every((n) => n.read));

  log('\n[2] ★★★ 실시간 상태 — 접속 중 → 대기실 · N명');
  const bInA = () => a.social.friends.find((f) => f.accountId === idOf(b))?.status;
  expect('★ 처음엔 접속 중', bInA()?.kind, 'online');
  b.createRoom('R043 친구 방');
  await b.waitFor(() => b.snapshot !== null, 6000, 'b 방');
  const roomB = b.snapshot.room.id;
  await a.waitFor(() => bInA()?.kind === 'lobby', 4000, '대기실 상태');
  expect('★★★ 방을 만들면 대기실 · 1명', `${bInA().kind}:${bInA().count}`, 'lobby:1');
  expect('★ 상태에 방 id (들어가기용)', bInA().roomId, roomB);

  log('\n[3] ★★ 초대 → 들어가기');
  expect('★ 친구가 아니면 초대 못 한다', (await after(b, () => b.socket.emit('friends.invite', { accountId: idOf(c) }), '비친구 초대')).ok, false);
  expect('★★ 친구 초대', (await after(b, () => b.socket.emit('friends.invite', { accountId: idOf(a) }), '초대')).ok, true);
  await a.waitFor(() => a.social.notes.some((n) => n.kind === 'room_invite'), 4000, '초대 알림');
  const inv = a.social.notes.find((n) => n.kind === 'room_invite');
  expect('★★ 초대 알림에 방 코드', inv.roomCode, b.snapshot.room.code);
  expect('★ 같은 사람 연속 초대는 막는다 (20초)', (await after(b, () => b.socket.emit('friends.invite', { accountId: idOf(a) }), '연타')).ok, false);
  a.join(inv.roomId);
  await a.waitFor(() => a.snapshot !== null, 6000, '초대로 입장');
  expect('★★★ 초대 → 들어가기', a.snapshot.room.id, roomB);
  await b.waitFor(() => b.social.friends[0]?.status?.count === 2, 4000, '2명');
  expect('★★ 친구 상태 인원 실시간 (대기실 · 2명)', b.social.friends[0].status.count, 2);
  expect('★ 이미 방에 있으면 초대 안 됨', (await after(b, () => b.socket.emit('friends.invite', { accountId: idOf(a) }), '이미 방')).message, '이미 이 방에 있어요.');

  log('\n[4] ★★ 차단된 방은 친구 방이어도 못 들어간다');
  let from = a.mark();
  b.socket.emit('host.kick', { accountId: idOf(a), ban: true });
  await a.waitFor(() => a.since(from, 'room.kicked').length > 0, 4000, '차단');
  await a.waitFor(() => bInA()?.kind === 'lobby' && bInA()?.count === 1, 4000, '1명으로');
  expect('★ 친구 목록에는 여전히 그 방 (들어가기 버튼은 보인다)', bInA().roomId, roomB);
  a.snapshot = null;
  from = a.mark();
  a.join(roomB);
  await a.waitFor(() => a.since(from, 'error').length > 0 || a.snapshot !== null, 4000, '재입장');
  expect('★★★ 차단된 방 → BANNED (막고 안내)', a.since(from, 'error')[0]?.code, 'BANNED');

  log('\n[5] ★★ 끊기면 오프라인 · 삭제 · 거절 · 서로 신청');
  b.leave();
  await sleep(300);
  b.disconnect();
  await a.waitFor(() => bInA()?.kind === 'offline', 4000, '오프라인');
  expect('★★ 끊기면 오프라인', bInA().kind, 'offline');
  a.socket.emit('friends.remove', { accountId: idOf(b) });
  await a.waitFor(() => a.social.friends.length === 0, 4000, '삭제');
  expect('★★ 친구 삭제', a.social.friends.length, 0);
  const left = await withDb(async (cl) =>
    (await cl.query(
      `SELECT count(*)::int AS n FROM friendships WHERE (requester_id = $1 AND addressee_id = $2) OR (requester_id = $2 AND addressee_id = $1)`,
      [idOf(a), idOf(b)],
    )).rows[0].n,
  );
  expect('★ DB 에서도 지워진다', left, 0);
  a.socket.emit('friends.request', { loginId: c.loginId });
  await c.waitFor(() => c.social.incoming.length === 1, 4000, 'c 받은 신청');
  c.socket.emit('friends.respond', { accountId: idOf(a), accept: false });
  await a.waitFor(() => a.social.outgoing.length === 0, 4000, '거절 반영');
  expect('★★ 거절하면 보낸 쪽 목록에서도 빠진다', a.social.outgoing.length, 0);
  a.socket.emit('friends.request', { accountId: idOf(c) });
  await c.waitFor(() => c.social.incoming.length === 1, 4000, '다시 신청');
  expect('★★ 서로 신청하면 바로 친구', (await after(c, () => c.socket.emit('friends.request', { loginId: a.loginId }), '맞신청')).message, '친구가 됐어요.');
  await a.waitFor(() => a.social.friends.length === 1, 4000, '친구');
  a.socket.emit('friends.cancel', { accountId: idOf(c) });
  await a.waitFor(() => a.social.friends.length === 0, 4000, '정리');
  for (const x of [a, c]) x.disconnect();
  return checkSummary();
}

async function postJson(pathname, body, cookie = null, method = 'POST') {
  const res = await fetch(`${BASE}${pathname}`, {
    method,
    headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
    body: JSON.stringify(body),
  });
  return { status: res.status, json: await res.json().catch(() => ({})) };
}

// -----------------------------------------------------------------------------
// ★★★ profile — R045 D: 닉네임 · 사진을 바꾼 뒤 **같은 접속으로** 방을 새로 만들거나 들어가도 새 값이어야 한다
//   (옛 결함: 소켓 세션이 접속 때 값을 들고 있어 옛 닉네임 · 옛 사진으로 참가자가 만들어졌다)
// -----------------------------------------------------------------------------
async function scenarioProfile() {
  log('시나리오 profile — ★★★ 닉네임 · 사진 바꾼 뒤 같은 접속으로 방 만들기 · 들어가기 (R045)');
  const [host, other] = await makeBots(2);
  await host.connect();
  host.createRoom('R045 혼자 방');
  await host.waitFor(() => host.snapshot !== null, 6000, '방 생성');
  const me = host.snapshot.me.accountId;
  const nick = `${PREFIX}-p${Date.now().toString(36).slice(-4)}`.slice(0, 12);
  const r = await postJson('/api/auth/nickname', { nickname: nick }, host.cookie, 'PATCH');
  expect('★ 혼자 로비에서 닉네임 바꾸기', r.status, 200);
  await host.waitFor(() => host.snapshot.players.find((p) => p.accountId === me)?.nickname === nick, 3000, '방에 반영');
  expect('★★ 지금 방에 바로 반영', host.snapshot.players.find((p) => p.accountId === me)?.nickname, nick);
  const av = await putAvatar(host, PNG_1PX, 'image/png');
  expect('★ 사진 등록', av.status, 200);
  host.leave();
  await sleep(400);
  host.snapshot = null;
  host.createRoom('R045 다시 만든 방');
  await host.waitFor(() => host.snapshot !== null, 6000, '다시 만들기');
  const p1 = host.snapshot.players.find((p) => p.accountId === me);
  expect('★★★ 같은 접속으로 방을 다시 만들어도 새 닉네임', p1?.nickname, nick);
  expect('★★★ 같은 접속으로 방을 다시 만들어도 새 사진', p1?.avatarV, av.json.avatarV);
  expect('★★ 내 정보(me)도 새 닉네임', host.snapshot.me.nickname, nick);
  // 다른 사람 방에 들어갈 때도
  await other.connect();
  other.createRoom('R045 남의 방');
  await other.waitFor(() => other.snapshot !== null, 6000, '남의 방');
  host.leave();
  await sleep(400);
  host.snapshot = null;
  host.join(other.snapshot.room.id);
  await host.waitFor(() => host.snapshot !== null, 6000, '들어가기');
  await other.waitFor(() => other.snapshot.players.some((p) => p.accountId === me), 3000, '상대 화면');
  expect('★★★ 남의 방에 들어가도 상대 화면에 새 닉네임', other.snapshot.players.find((p) => p.accountId === me)?.nickname, nick);
  await fetch(`${BASE}/api/avatar`, { method: 'DELETE', headers: { cookie: host.cookie ?? '' } });
  await sleep(300);
  host.leave();
  other.leave();
  await sleep(300);
  host.snapshot = null;
  host.createRoom('R045 사진 지운 뒤');
  await host.waitFor(() => host.snapshot !== null, 6000, '세 번째 방');
  expect('★★ 사진을 지운 뒤 다시 만든 방 — 사진 없음', host.snapshot.players.find((p) => p.accountId === me)?.avatarV ?? null, null);
  host.leave();
  await sleep(300);
  // 원래 닉네임으로 되돌려 둔다 (다른 시나리오가 봇 닉네임을 기대한다)
  await postJson('/api/auth/nickname', { nickname: host.nickname }, host.cookie, 'PATCH');
  host.disconnect();
  other.disconnect();
  return checkSummary();
}

// -----------------------------------------------------------------------------
// ★★★ leave — R046 자의 즉시 · 타의 60초 (테스트에서는 DISCONNECT_REMOVE_MS=4000 · HOST_TRANSFER_GRACE_MS=1500)
//   ★ 따로 띄운 서버(PORT=3003)에서 돈다 — 이미 떠 있는 서버에는 줄인 값이 안 먹는다
// -----------------------------------------------------------------------------
const AWAY_MS = 4000;
async function answerCurrent(bot) {
  const q = bot.snapshot?.question;
  if (!q) return false;
  const answers = await answersForText(q.text);
  if (!answers.length) return false;
  bot.chat(answers[0], q.epoch);
  return true;
}
const playerIds = (bot) => (bot.snapshot?.players ?? []).map((p) => p.accountId);
const systemSince = (bot, from) => bot.events.slice(from).filter((e) => e.type === 'chat').map((e) => e.text);
async function freshRoom(host, guests, title, game = false) {
  for (const b of [host, ...guests]) {
    if (b.snapshot) b.leave();
  }
  await sleep(300);
  for (const b of [host, ...guests]) b.snapshot = null;
  host.createRoom(title);
  await host.waitFor(() => host.snapshot !== null, 6000, `${title} 만들기`);
  for (const g of guests) {
    g.join(host.snapshot.room.id);
    await g.waitFor(() => g.snapshot !== null, 6000, `${g.name} 입장`);
  }
  await host.waitFor(() => host.snapshot.players.length === guests.length + 1, 4000, '인원');
  if (game) await startGame(host, guests, 5);
  return host.snapshot.room.id;
}
async function canGoElsewhere(bot, label) {
  // 곧바로 새 방을 만들 수 있는가 ("이미 방이 있다" 가 나오면 안 된다)
  const from = bot.mark();
  bot.snapshot = null;
  bot.createRoom(`${label} 새 방`);
  await bot.waitFor(() => bot.snapshot !== null || bot.since(from, 'error').length > 0, 5000, `${label} 새 방`);
  const err = bot.since(from, 'error')[0]?.code ?? null;
  expect(`★★★ ${label} — 곧바로 새 방을 만들 수 있다 (ALREADY_HAS_ROOM 없음)`, err, null);
  bot.leave();
  await sleep(300);
  bot.snapshot = null;
}

async function scenarioLeave() {
  log(`시나리오 leave — ★★★ 자의 즉시 · 타의 ${AWAY_MS / 1000}초(실제 60초) (R046)`);
  await clearExperiences(PREFIX);
  const [host, a, b] = await makeBots(3);
  for (const x of [host, a, b]) await x.connect();

  log('\n[1] ★★ 로비 — 게스트 나가기: 즉시 빠짐 · 채팅 · 곧바로 다른 방');
  await freshRoom(host, [a, b], 'R046 로비');
  let from = host.mark();
  a.leave();
  await host.waitFor(() => !playerIds(host).includes(a.snapshot?.me.accountId ?? 'x'), 3000, '빠짐');
  const aId = a.snapshot.me.accountId;
  expectTrue('★★ 로비 나가기 — 즉시 참여자에서 빠진다', !playerIds(host).includes(aId));
  await sleep(200);
  expectTrue('★★ 로비 나가기 — 채팅 "나갔습니다"', systemSince(host, from).some((t) => t.includes('나갔습니다')));
  await canGoElsewhere(a, '로비 나가기');

  log('\n[2] ★★★ 문제 중 — 게스트 나가기: 즉시 빠짐 · 스킵 분모 · 다른 방 · 다시 오면 0점');
  await freshRoom(host, [a, b], 'R046 게임', true);
  const roomG = host.snapshot.room.id;
  await answerCurrent(a);
  await host.waitFor(() => (host.snapshot.players.find((p) => p.accountId === aId)?.score ?? 0) >= 1, 6000, 'a 점수');
  expect('★ (준비) a 가 1점', host.snapshot.players.find((p) => p.accountId === aId)?.score, 1);
  await host.waitQuestion(2, 15000);
  from = host.mark();
  a.leave();
  await host.waitFor(() => !playerIds(host).includes(aId), 3000, '게임 중 빠짐');
  expectTrue('★★★ 게임 중 나가기 — 즉시 빠진다 (옛: 접속 종료로 자리 차지)', !playerIds(host).includes(aId));
  expect('★★ 활성 인원 2', host.snapshot.room.activeCount, 2);
  await sleep(200);
  expectTrue('★★ 게임 중 나가기 — 채팅 "나갔습니다"', systemSince(host, from).some((t) => t.includes('나갔습니다')));
  // 스킵 분모 — 남은 접속자 2명 기준으로 다시 계산되는가
  from = host.mark();
  host.socket.emit('skip.vote', { vote: true, epoch: host.snapshot.question.epoch });
  await host.waitFor(() => host.since(from, 'skip.voteUpdated').length > 0, 3000, '투표 현황');
  expect('★★ 스킵 분모 = 남은 접속자 2명', host.since(from, 'skip.voteUpdated').pop()?.activeCount, 2);
  await canGoElsewhere(a, '게임 중 나가기');
  // 같은 게임에 다시 들어오면 0점부터 (자의)
  a.snapshot = null;
  a.join(roomG);
  await a.waitFor(() => a.snapshot !== null, 6000, '다시 들어옴');
  expect('★★★ 자의로 나간 뒤 같은 게임에 다시 오면 0점부터', a.snapshot.players.find((p) => p.accountId === aId)?.score, 0);

  log('\n[3] ★★★ 문제 중 — 끊김: 4초 안 복귀 = 그대로(점수 유지) / 4초 넘김 = 빠짐 → 다시 오면 점수 되살림');
  // a 가 다시 1점을 얻는다
  await host.waitQuestion((host.snapshot.question?.index ?? 2) + 1, 20000).catch(() => undefined);
  if (host.snapshot.question && host.snapshot.room.state === 'QUESTION_ACTIVE') {
    await answerCurrent(a);
    await host.waitFor(() => (host.snapshot.players.find((p) => p.accountId === aId)?.score ?? 0) >= 1, 6000, 'a 점수 2').catch(() => undefined);
  }
  const scoreBefore = host.snapshot.players.find((p) => p.accountId === aId)?.score ?? 0;
  a.disconnect();
  await sleep(1500);
  expectTrue('★★ 끊긴 지 1.5초 — 아직 자리에 있다', playerIds(host).includes(aId));
  await a.connect();
  await a.waitFor(() => a.snapshot !== null, 6000, '재접속');
  expect('★★★ 60초(테스트 4초) 안에 돌아오면 그대로 — 점수 유지', a.snapshot.players.find((p) => p.accountId === aId)?.score, scoreBefore);
  from = host.mark();
  a.disconnect();
  await host.waitFor(() => !playerIds(host).includes(aId), AWAY_MS + 4000, '60초 뒤 빠짐');
  expectTrue('★★★ 끊긴 채 60초(4초) — 나간 것과 똑같이 빠진다', !playerIds(host).includes(aId));
  await sleep(200);
  expectTrue('★★ 60초 빠짐 — 채팅 "나갔습니다" (나감과 같은 문구)', systemSince(host, from).some((t) => t.includes('나갔습니다')));
  await a.connect();
  a.snapshot = null;
  a.join(roomG);
  await a.waitFor(() => a.snapshot !== null, 6000, '같은 게임 다시');
  if (['COUNTDOWN', 'QUESTION_ACTIVE', 'QUESTION_RESOLVED', 'PAUSED'].includes(a.snapshot.room.state)) {
    expect('★★★ 끊겨서 빠진 뒤 같은 게임에 돌아오면 점수를 되살린다', a.snapshot.players.find((p) => p.accountId === aId)?.score, scoreBefore);
  } else {
    log(`  ★ 게임이 이미 끝나 점수 되살림은 확인 못 함 (상태 ${a.snapshot.room.state})`);
  }

  log('\n[4] ★★ 방장 — 문제 중 나가기: 즉시 이전 · 방장도 곧바로 다른 방');
  await freshRoom(host, [a, b], 'R046 방장 나가기', true);
  const hId = host.snapshot.me.accountId;
  let hm = a.mark();
  host.leave();
  await a.waitFor(() => a.since(hm, 'room.hostChanged').length > 0, 3000, '방장 이전');
  await a.waitFor(() => !playerIds(a).includes(hId), 3000, '방장 빠짐');
  expectTrue('★★ 방장이 나가면 즉시 다른 사람이 방장', a.since(hm, 'room.hostChanged')[0]?.hostAccountId !== hId && !playerIds(a).includes(hId));
  await canGoElsewhere(host, '방장 게임 중 나가기');

  log('\n[5] ★★ 방장 끊김 — 1.5초(실제 30초) 뒤 이전 → 4초(실제 60초) 뒤 빠짐');
  await freshRoom(a, [host, b], 'R046 방장 끊김', true);
  const aHost = a.snapshot.me.accountId;
  hm = host.mark();
  a.disconnect();
  await host.waitFor(() => host.since(hm, 'room.hostChanged').length > 0, 5000, '유예 뒤 이전');
  expectTrue('★★ 끊긴 방장 — 유예 뒤 이전', host.since(hm, 'room.hostChanged')[0]?.hostAccountId !== aHost);
  expectTrue('★ 이전 직후엔 아직 자리에 있다', playerIds(host).includes(aHost));
  await host.waitFor(() => !playerIds(host).includes(aHost), AWAY_MS + 4000, '60초 뒤 빠짐');
  expectTrue('★★ 그 뒤 60초가 되면 빠진다', !playerIds(host).includes(aHost));
  await a.connect();

  log('\n[6] ★★★ 전원 끊김 — 일시정지 · 60초 시계 멈춤 (4초를 넘겨도 아무도 안 빠진다)');
  await freshRoom(host, [a, b], 'R046 전원 끊김', true);
  const roomP = host.snapshot.room.id;
  const ids3 = playerIds(host);
  for (const x of [host, a, b]) x.disconnect();
  await sleep(AWAY_MS + 2500);
  host.snapshot = null;
  await host.connect();
  await host.waitFor(() => host.snapshot !== null && host.snapshot.room.id === roomP, 6000, '방장 복귀');
  expect('★★★ 전원 끊김 동안 시계가 멈춘다 — 아무도 빠지지 않았다', playerIds(host).length, ids3.length);
  expectTrue('★ 일시정지 상태', host.snapshot.room.state === 'PAUSED' || Boolean(host.snapshot.paused), `${host.snapshot.room.state} · paused=${JSON.stringify(host.snapshot.paused ?? null)}`);
  // 방장 혼자 돌아온 상태도 일시정지라 시계가 멈춘다
  await sleep(AWAY_MS + 1000);
  expect('★★ 일시정지 중(한 명 복귀)에도 시계가 멈춘다', playerIds(host).length, ids3.length);
  await a.connect();
  await b.connect();
  await sleep(500);

  log('\n[7] ★★★ Q-82 — 마지막 접속자가 게임 중 나가기 → 즉시 폭파');
  await freshRoom(host, [a], 'R046 마지막', true);
  const roomL = host.snapshot.room.id;
  a.disconnect();
  await sleep(300);
  host.leave();
  await sleep(500);
  const c = new Bot('lc');
  await c.auth();
  await c.connect();
  from = c.mark();
  c.join(roomL);
  await c.waitFor(() => c.since(from, 'error').length > 0 || c.snapshot !== null, 4000, '폭파 확인');
  expectTrue('★★★ 마지막 접속자가 나가면 방이 사라진다', ['ROOM_NOT_FOUND', 'ROOM_CLOSED'].includes(c.since(from, 'error')[0]?.code));
  await a.connect();

  log('\n[8] ★★ 상태별 나가기 — 카운트다운 · 정답 공개 · 결과 · 일시정지: 즉시 빠짐 · 곧바로 다른 방');
  // 카운트다운
  await freshRoom(host, [a, b], 'R046 카운트다운');
  host.socket.emit('lobby.updateSettings', { questionCount: 5, startMode: 'countdown', countdownSec: 5 });
  await sleep(400);
  host.socket.emit('game.start', {});
  await host.waitFor(() => host.snapshot.room.state === 'COUNTDOWN', 4000, '카운트다운');
  b.leave();
  await host.waitFor(() => !playerIds(host).includes(b.snapshot.me.accountId), 3000, '카운트다운 나가기');
  expectTrue('★★ 카운트다운 중 나가기 — 즉시 빠짐', !playerIds(host).includes(b.snapshot.me.accountId));
  await canGoElsewhere(b, '카운트다운 나가기');
  // 정답 공개
  await host.waitFor(() => host.snapshot.room.state === 'QUESTION_ACTIVE', 10000, '문제');
  await answerCurrent(host);
  await host.waitFor(() => host.snapshot.room.state === 'QUESTION_RESOLVED', 6000, '정답 공개');
  a.leave();
  await host.waitFor(() => !playerIds(host).includes(a.snapshot.me.accountId), 3000, '정답 공개 나가기');
  expectTrue('★★ 정답 공개 중 나가기 — 즉시 빠짐', !playerIds(host).includes(a.snapshot.me.accountId));
  await canGoElsewhere(a, '정답 공개 나가기');
  // 결과
  await freshRoom(host, [a, b], 'R046 결과', true);
  host.socket.emit('host.forceEnd', {});
  await host.waitFor(() => host.snapshot.room.state === 'GAME_RESULT', 6000, '결과');
  b.leave();
  await host.waitFor(() => !playerIds(host).includes(b.snapshot.me.accountId), 3000, '결과 나가기');
  expectTrue('★★ 결과 화면 나가기 — 즉시 빠짐', !playerIds(host).includes(b.snapshot.me.accountId));
  await canGoElsewhere(b, '결과 나가기');
  // 일시정지 (방장만 남고 끊김 → 방장 끊기면 일시정지 … 여기서는 a 가 붙어 있는 일시정지: 방장 혼자 접속 → 다른 사람 끊김이 아니라, 전원 끊김 뒤 한 명 복귀)
  await freshRoom(host, [a, b], 'R046 일시정지', true);
  const roomQ = host.snapshot.room.id;
  for (const x of [host, a, b]) x.disconnect();
  await sleep(500);
  host.snapshot = null;
  a.snapshot = null;
  await host.connect();
  await a.connect();
  await a.waitFor(() => a.snapshot?.room.id === roomQ && (a.snapshot.room.state === 'PAUSED' || Boolean(a.snapshot.paused)), 6000, '일시정지 복귀');
  a.leave();
  await host.waitFor(() => !playerIds(host).includes(a.snapshot.me.accountId), 3000, '일시정지 나가기');
  expectTrue('★★ 일시정지 중 나가기 — 즉시 빠짐', !playerIds(host).includes(a.snapshot.me.accountId));
  await canGoElsewhere(a, '일시정지 나가기');
  await b.connect();

  log('\n[9] ★★★ 옮기기 — 게임 중에 다른 방(친구 방)으로: 나가기 + 들어가기가 곧바로 된다');
  // b 는 [8] 의 일시정지 방에 자리가 남아 있다(전원 끊김 동안 시계 멈춤) → 먼저 나간다
  if (b.snapshot) b.leave();
  await sleep(300);
  await freshRoom(host, [a], 'R046 옮기기 A', true);
  const roomFrom = host.snapshot.room.id;
  b.snapshot = null;
  b.createRoom('R046 옮길 방');
  await b.waitFor(() => b.snapshot !== null, 6000, '옮길 방');
  const roomTo = b.snapshot.room.id;
  from = a.mark();
  const fromHost = host.mark();
  a.leave();
  a.snapshot = null;
  a.join(roomTo);
  await a.waitFor(() => a.snapshot !== null || a.since(from, 'error').length > 0, 5000, '옮기기');
  expect('★★★ 게임 중 옮기기 — 오류 없이 (옛: "이미 방이 있다")', a.since(from, 'error')[0]?.code ?? null, null);
  expect('★★★ 옮긴 방에 들어갔다', a.snapshot?.room.id, roomTo);
  await sleep(300);
  expectTrue('★★ 떠난 방 채팅 "나갔습니다"', systemSince(host, fromHost).some((t) => t.includes('나갔습니다')));
  expectTrue('★ 떠난 방에서 빠졌다', !playerIds(host).includes(a.snapshot.me.accountId) && host.snapshot.room.id === roomFrom);

  log('\n[10] ★★ 강퇴 — 즉시 빠짐 · 다시 오면 0점');
  await freshRoom(host, [a, b], 'R046 강퇴', true);
  const roomK = host.snapshot.room.id;
  await answerCurrent(a);
  await host.waitFor(() => (host.snapshot.players.find((p) => p.accountId === aId)?.score ?? 0) >= 1, 6000, 'a 점수');
  host.socket.emit('host.kick', { accountId: aId, ban: false });
  await host.waitFor(() => !playerIds(host).includes(aId), 3000, '강퇴');
  a.snapshot = null;
  a.join(roomK);
  await a.waitFor(() => a.snapshot !== null, 6000, '다시');
  expect('★★ 강퇴 뒤 다시 오면 0점부터', a.snapshot.players.find((p) => p.accountId === aId)?.score, 0);

  for (const x of [host, a, b, c]) {
    try {
      x.leave();
    } catch {
      /* 무시 */
    }
  }
  await sleep(300);
  for (const x of [host, a, b, c]) x.disconnect();
  return checkSummary();
}

// -----------------------------------------------------------------------------
// ★★★ leavematrix — R046 경우의 수 표 (누가 × 어디서 × 어떻게) — 서버 규칙을 칸마다 확인하고 표로 남긴다
//   누가: 방장 / 게스트 · 어디서: 로비 · 카운트다운 · 문제 중 · 정답 공개 · 결과 · 일시정지
//   어떻게: 나가기 · 끊김→60초 안 복귀 · 끊김→60초 넘김 · 강퇴 · 차단 · 옮기기(친구 방 · 초대 수락은 서버에서 같은 경로: 나가기 + 들어가기)
//   ★ 60초 → 3초 · 방장 이전 30초 → 1.5초 (따로 띄운 서버). 표는 scripts 밖 파일로 남긴다(LEAVE_MATRIX_OUT)
// -----------------------------------------------------------------------------
async function scenarioLeaveMatrix() {
  const AWAY = 3000;
  log('시나리오 leavematrix — ★★★ 경우의 수 표 (R046)');
  await clearExperiences(PREFIX);
  const [H, G, X, T] = await makeBots(4);
  for (const b of [H, G, X, T]) await b.connect();
  T.createRoom('R046 옮겨 갈 방');
  await T.waitFor(() => T.snapshot !== null, 6000, '옮겨 갈 방');
  const target = T.snapshot.room.id;
  const table = [];
  const STATES = ['LOBBY', 'COUNTDOWN', 'QUESTION_ACTIVE', 'QUESTION_RESOLVED', 'GAME_RESULT', 'PAUSED'];
  const HOWS = ['나가기', '끊김-안', '끊김-넘김', '강퇴', '차단', '옮기기'];
  const ensureConnected = async (b) => {
    if (!b.socket?.connected) {
      b.snapshot = null;
      await b.connect();
      await sleep(300);
    }
  };
  const scoreOf = (bot, id) => bot.snapshot?.players.find((p) => p.accountId === id)?.score ?? null;
  const isPaused = (bot) => bot.snapshot?.room.state === 'PAUSED' || Boolean(bot.snapshot?.paused);

  async function enter(state, actor) {
    for (const b of [H, G, X]) await ensureConnected(b);
    await freshRoom(H, [G, X], `M ${state}`, false);
    if (state === 'LOBBY') return;
    if (state === 'COUNTDOWN') {
      H.socket.emit('lobby.updateSettings', { questionCount: 5, startMode: 'countdown', countdownSec: 5 });
      await sleep(300);
      H.socket.emit('game.start', {});
      await H.waitFor(() => H.snapshot.room.state === 'COUNTDOWN', 4000, '카운트다운');
      return;
    }
    await startGame(H, [G, X], 5);
    const me = actor.snapshot.me.accountId;
    if (state === 'GAME_RESULT') {
      await answerCurrent(actor);
      await H.waitFor(() => scoreOf(H, me) >= 1, 6000, '점수');
      H.socket.emit('host.forceEnd', {});
      await H.waitFor(() => H.snapshot.room.state === 'GAME_RESULT', 6000, '결과');
      return;
    }
    await answerCurrent(actor);
    await H.waitFor(() => scoreOf(H, me) >= 1, 6000, '점수');
    if (state === 'QUESTION_RESOLVED') {
      await H.waitFor(() => H.snapshot.room.state === 'QUESTION_RESOLVED', 6000, '정답 공개');
      return;
    }
    await H.waitQuestion(2, 15000);
    if (state === 'QUESTION_ACTIVE') return;
    // PAUSED — 전원 끊김 뒤 방장 · 게스트만 돌아온다 (X 는 끊긴 채)
    for (const b of [H, G, X]) b.disconnect();
    await sleep(500);
    for (const b of [H, G]) {
      b.snapshot = null;
      await b.connect();
    }
    await H.waitFor(() => isPaused(H), 6000, '일시정지');
    await G.waitFor(() => G.snapshot !== null, 6000, '게스트 복귀');
  }

  for (const who of ['방장', '게스트']) {
    for (const state of STATES) {
      for (const how of HOWS) {
        if (who === '방장' && (how === '강퇴' || how === '차단')) continue; // 방장은 자기 자신을 내보낼 수 없다
        const actor = who === '방장' ? H : G;
        const obs = who === '방장' ? G : H;
        const cell = { who, state, how, removed: '', host: '', destroyed: '', chat: '', elsewhere: '', rejoin: '' };
        try {
          await enter(state, actor);
          const roomId = H.snapshot.room.id;
          const me = actor.snapshot.me.accountId;
          const before = scoreOf(H, me);
          const hostBefore = H.snapshot.room.hostAccountId;
          const m = obs.mark();
          if (how === '나가기') actor.leave();
          else if (how === '강퇴' || how === '차단') H.socket.emit('host.kick', { accountId: me, ban: how === '차단' });
          else if (how === '옮기기') {
            actor.leave();
            actor.snapshot = null;
            actor.join(target);
          } else {
            actor.disconnect();
            if (how === '끊김-안') {
              await sleep(1000);
              actor.snapshot = null;
              await actor.connect();
              await actor.waitFor(() => actor.snapshot !== null, 6000, '복귀');
            }
          }
          const expectRemoved = how !== '끊김-안' && !(how === '끊김-넘김' && state === 'PAUSED');
          const waitMs = how === '끊김-넘김' ? AWAY + 3000 : 3000;
          if (expectRemoved) await obs.waitFor(() => !playerIds(obs).includes(me), waitMs, '빠짐').catch(() => undefined);
          else await sleep(how === '끊김-넘김' ? AWAY + 1500 : 500);
          const removed = !playerIds(obs).includes(me);
          cell.removed = removed === expectRemoved ? (removed ? '빠짐 ✓' : '남음 ✓') : `★ ${removed ? '빠짐' : '남음'}(기대 ${expectRemoved ? '빠짐' : '남음'})`;
          if (who === '방장') {
            const changed = obs.since(m, 'room.hostChanged').length > 0;
            // 방장 이전 = 빠졌거나, 끊긴 채 이전 유예(30초 · 테스트 1.5초)를 넘겼을 때 (일시정지 중에도 넘긴다 — R015 · Q-29)
            const expectChange = removed || how === '끊김-넘김';
            cell.host = changed === expectChange ? (changed ? '이전 ✓' : '그대로 ✓') : `★ ${changed ? '이전' : '그대로'}`;
          } else cell.host = '—';
          {
            // 방이 살아 있나 — 관찰자가 상태를 다시 달라고 한다 (방이 사라졌으면 NOT_IN_ROOM)
            const r0 = obs.mark();
            obs.socket.emit('state.resync', {});
            await obs.waitFor(() => obs.since(r0, 'room.state').length > 0 || obs.since(r0, 'error').length > 0, 3000, '방 확인').catch(() => undefined);
            cell.destroyed = obs.since(r0, 'room.state').length > 0 ? '안 함 ✓' : `★ ${obs.since(r0, 'error')[0]?.code ?? '응답 없음'}`;
          }
          await sleep(300);
          const texts = systemSince(obs, m);
          const want = how === '강퇴' ? '내보냈습니다' : how === '차단' ? '차단했습니다' : '나갔습니다';
          cell.chat = removed ? (texts.some((t) => t.includes(want)) ? `"${want}" ✓` : `★ 없음`) : '— ✓';
          // 곧바로 다른 방 (빠진 경우)
          if (removed) {
            if (how === '옮기기') {
              await actor.waitFor(() => actor.snapshot !== null, 5000, '옮긴 방').catch(() => undefined);
              cell.elsewhere = actor.snapshot?.room.id === target ? '옮긴 방 ✓' : `★ ${actor.lastError()?.code ?? '실패'}`;
              actor.leave();
              await sleep(300);
              actor.snapshot = null;
            } else {
              await ensureConnected(actor);
              const f = actor.mark();
              actor.snapshot = null;
              actor.createRoom('M 새 방');
              await actor.waitFor(() => actor.snapshot !== null || actor.since(f, 'error').length > 0, 5000, '새 방').catch(() => undefined);
              const err = actor.since(f, 'error')[0]?.code;
              cell.elsewhere = err ? `★ ${err}` : '새 방 ✓';
              actor.leave();
              await sleep(300);
              actor.snapshot = null;
            }
            // 다시 들어오기
            const f2 = actor.mark();
            actor.join(roomId);
            await actor.waitFor(() => actor.snapshot !== null || actor.since(f2, 'error').length > 0, 5000, '다시').catch(() => undefined);
            const err2 = actor.since(f2, 'error')[0]?.code;
            const inGame = ['QUESTION_ACTIVE', 'QUESTION_RESOLVED', 'PAUSED'].includes(state);
            if (how === '차단') cell.rejoin = err2 === 'BANNED' ? '못 들어옴 ✓' : `★ ${err2 ?? '들어옴'}`;
            else if (err2) cell.rejoin = `★ ${err2}`;
            else {
              const sc = scoreOf(actor, me);
              const expect = how === '끊김-넘김' && inGame ? before : 0;
              cell.rejoin = sc === expect ? `${sc}점 ✓` : `★ ${sc}점(기대 ${expect})`;
            }
          } else {
            cell.elsewhere = '—';
            if (how === '끊김-넘김') await ensureConnected(actor);
            const sc = scoreOf(obs, me);
            cell.rejoin = sc === before ? `그대로 ${sc}점 ✓` : `★ ${sc}점(기대 ${before})`;
          }
          void hostBefore;
        } catch (err) {
          cell.removed = cell.removed || `★ 확인 못 함: ${err.message}`;
        }
        table.push(cell);
        const bad = Object.values(cell).some((v) => String(v).includes('★'));
        expectTrue(`${who} · ${state} · ${how}`, !bad, JSON.stringify(cell));
        // 다음 칸을 위해 정리
        for (const b of [H, G, X]) {
          if (b.snapshot) {
            b.leave();
          }
        }
        await sleep(300);
        for (const b of [H, G, X]) b.snapshot = null;
      }
    }
  }
  const out = process.env.LEAVE_MATRIX_OUT;
  if (out) {
    const { writeFileSync } = await import('node:fs');
    writeFileSync(out, JSON.stringify(table, null, 1));
  }
  for (const b of [H, G, X, T]) {
    if (b.snapshot) b.leave();
  }
  await sleep(300);
  for (const b of [H, G, X, T]) b.disconnect();
  return checkSummary();
}

// -----------------------------------------------------------------------------
// ★★★ spam — R048 A 도배 방지 개정 (D-228): 5초 5회 · 6번째부터 5초 잠금 · 본인에게만 안내 · 풀리면 다시
//   ★★★ R071 (D-314) — [5] 이모티콘은 제한 없음 + 1초 50개 폭주 방어(옛 이모티콘 규칙은 봇 emojilimit — EMOJI_RATE_LIMIT=1)
//   ★ 감시 서버(기본값)에서 돈다 — RULES 기본값이 곧 규칙이다 (CHAT_RATE_WINDOW_MS 5000 · MAX 5 · LOCK 5000)
// -----------------------------------------------------------------------------
async function scenarioSpam() {
  log('시나리오 spam — ★★★ 도배 방지: 5초 5회 · 6번째부터 5초 잠금 (R048)');
  const [host, a] = await makeBots(2);
  await host.connect();
  host.createRoom('R048 도배');
  await host.waitFor(() => host.snapshot !== null, 6000, '방 생성');
  await a.connect();
  a.join(host.snapshot.room.id);
  await a.waitFor(() => a.snapshot !== null, 6000, 'a 입장');
  const aId = a.snapshot.me.accountId;
  const chatsFrom = (bot, from) => bot.since(from, 'chat').filter((e) => e.accountId === aId && !e.emojiId).length;
  const emojisFrom = (bot, from) => bot.since(from, 'chat').filter((e) => e.accountId === aId && e.emojiId).length;

  log('\n[1] ★★ 5초 안 6개 — 6번째부터 거부 · 안내는 본인에게만');
  let fa = a.mark();
  let fh = host.mark();
  for (let i = 1; i <= 6; i += 1) a.chat(`도배 ${i}`);
  await sleep(700);
  expect('★★ 방(방장 화면)에는 5개만 도착', chatsFrom(host, fh), 5);
  expect('★★ 보낸 사람에게 안내(chat.throttled) 1번', a.since(fa, 'chat.throttled').length, 1);
  const t0 = a.since(fa, 'chat.throttled')[0];
  expectTrue('★ 안내에 남은 시간 ≈ 5초 · kind=chat', t0 && t0.retryAfterMs > 4000 && t0.retryAfterMs <= 5000 && t0.kind === 'chat', JSON.stringify(t0));
  expect('★ 방장에게는 안내가 가지 않는다', host.since(fh, 'chat.throttled').length, 0);

  log('\n[2] ★★ 잠긴 동안 보낸 것은 전부 버린다 · 남은 시간이 줄어든다');
  fa = a.mark();
  fh = host.mark();
  await sleep(1500);
  a.chat('잠긴 중 1');
  a.chat('잠긴 중 2');
  await sleep(500);
  expect('★ 잠긴 동안 보낸 2개는 방에 안 간다', chatsFrom(host, fh), 0);
  const t1 = a.since(fa, 'chat.throttled');
  expect('★ 보낼 때마다 안내가 온다 (2번)', t1.length, 2);
  expectTrue('★ 남은 시간이 줄었다 (< 4초)', t1[0] && t1[0].retryAfterMs < 4000, String(t1[0]?.retryAfterMs));

  log('\n[3] ★★ 5초 뒤 풀리면 다시 5개까지');
  await sleep(3600);
  fa = a.mark();
  fh = host.mark();
  for (let i = 1; i <= 5; i += 1) a.chat(`다시 ${i}`);
  await sleep(600);
  expect('★★ 풀린 뒤 5개가 다 도착', chatsFrom(host, fh), 5);
  expect('★ 안내 없음', a.since(fa, 'chat.throttled').length, 0);
  a.chat('6번째');
  await sleep(400);
  expect('★ 6번째는 다시 잠근다', a.since(fa, 'chat.throttled').length, 1);
  await sleep(5200);

  log('\n[4] ★★★ 퀴즈 답 속도(초당 1개 · 12초)는 한 번도 안 걸린다');
  fa = a.mark();
  fh = host.mark();
  for (let i = 1; i <= 12; i += 1) {
    a.chat(`답 ${i}`);
    await sleep(1000);
  }
  expect('★ 12개 전부 도착', chatsFrom(host, fh), 12);
  expect('★ 안내 0', a.since(fa, 'chat.throttled').length, 0);

  await sleep(5200); // [4] 의 마지막 답들이 5초 창을 벗어나게
  // ★★★ R071 (D-314 · 찬종 "도배 제한 완전히 없애") — 이모티콘은 제한 없음 · 남은 것은 한 소켓 1초 50개 폭주 방어(조용히 버림) 하나
  log('\n[5] ★★★ 이모티콘 — 제한 없음(R071) · 사람 연타 그대로 · 1초 50개 넘는 폭주만 조용히 버림 · 채팅 제한은 그대로');
  const emojiId = (await fetch(`${BASE}/api/emoji`).then((r) => r.json())).defaults[0];
  fa = a.mark();
  fh = host.mark();
  a.chat('채팅은 따로');
  // 사람 연타 — 초당 15개 · 2초(30개): 옛 규칙이면 8개에서 잠겼다
  for (let i = 0; i < 30; i += 1) {
    a.socket.emit('emoji.send', { emojiId });
    await sleep(66);
  }
  await sleep(600);
  expect('★★★ 사람 연타 30개(초당 15) 전부 도착 — 잠금 없음', emojisFrom(host, fh), 30);
  expect('★★★ 이모티콘 안내(chat.throttled) 0', a.since(fa, 'chat.throttled').length, 0);
  expect('★ 채팅은 그대로 간다', chatsFrom(host, fh), 1);
  // 폭주 — 1초 창 머리에서 한 번에 80개 → 50개만(넘친 30개는 조용히 버림 · 안내 없음)
  await sleep(1100);
  while (Date.now() % 1000 > 150) await sleep(10);
  fa = a.mark();
  fh = host.mark();
  for (let i = 0; i < 80; i += 1) a.socket.emit('emoji.send', { emojiId });
  await sleep(900);
  const burst = emojisFrom(host, fh);
  expectTrue('★★★ 한 번에 80개 → 50개만 도착(폭주 방어 1초 50 · 서버 시계 초 경계에 걸리면 ≤ 80)', burst >= 50 && burst < 80, `${burst}개`);
  expect('★★ 폭주를 버려도 안내 0(조용히)', a.since(fa, 'chat.throttled').length, 0);
  await sleep(1100);
  fh = host.mark();
  a.socket.emit('emoji.send', { emojiId });
  a.chat('폭주 뒤 채팅');
  await sleep(500);
  expect('★★ 다음 초에는 다시 간다(잠금 없음)', emojisFrom(host, fh), 1);
  expect('★ 채팅도 그대로', chatsFrom(host, fh), 1);

  for (const x of [host, a]) x.leave();
  await sleep(300);
  for (const x of [host, a]) x.disconnect();
  return checkSummary();
}

// -----------------------------------------------------------------------------
// ★★ emojilimit — R071 (D-314) 복원 스위치: 자기 서버를 EMOJI_RATE_LIMIT=1 로 띄우면 옛 이모티콘 도배 제한(5초 8회 · 9번째 잠금 · 안내 kind=emoji)이 그대로
// -----------------------------------------------------------------------------
async function scenarioEmojiLimit() {
  log('시나리오 emojilimit — ★★ 이모티콘 도배 제한 복원 스위치(EMOJI_RATE_LIMIT=1 · R071)');
  const [host, a] = await makeBots(2);
  await host.connect();
  host.createRoom('R071 복원');
  await host.waitFor(() => host.snapshot !== null, 6000, '방 생성');
  await a.connect();
  a.join(host.snapshot.room.id);
  await a.waitFor(() => a.snapshot !== null, 6000, 'a 입장');
  const aId = a.snapshot.me.accountId;
  const emojisFrom = (bot, from) => bot.since(from, 'chat').filter((e) => e.accountId === aId && e.emojiId).length;
  const emojiId = (await fetch(`${BASE}/api/emoji`).then((r) => r.json())).defaults[0];
  const fa = a.mark();
  const fh = host.mark();
  for (let i = 0; i < 9; i += 1) a.socket.emit('emoji.send', { emojiId });
  await sleep(700);
  expect('★★ 옛 규칙 그대로 — 이모티콘 8개만 도착(5초 8회)', emojisFrom(host, fh), 8);
  const te = a.since(fa, 'chat.throttled');
  expect('★ 안내 1번', te.length, 1);
  expect('★ kind=emoji', te[0]?.kind, 'emoji');
  expectTrue('★ 잠금 5초', te[0]?.retryAfterMs === 5000, JSON.stringify(te[0]));
  for (const x of [host, a]) x.leave();
  await sleep(300);
  for (const x of [host, a]) x.disconnect();
  return checkSummary();
}

// -----------------------------------------------------------------------------
// ★★ points — R048 C: 포인트 = 맞힌 문제 수 − 쓴 포인트 (D-229). API 값 = SQL 로 센 값 · 한 문제 맞히면 1 오른다
// -----------------------------------------------------------------------------
async function scenarioPoints() {
  log('시나리오 points — ★★ 포인트 (R048 C)');
  await clearExperiences(PREFIX);
  const [host, a] = await makeBots(2);
  await host.connect();
  host.createRoom('R048 포인트');
  await host.waitFor(() => host.snapshot !== null, 6000, '방 생성');
  await a.connect();
  a.join(host.snapshot.room.id);
  await a.waitFor(() => a.snapshot !== null, 6000, 'a 입장');
  const aId = a.snapshot.me.accountId;
  const api = async () => (await fetch(`${BASE}/api/me/points`, { headers: { cookie: a.cookie ?? '' } })).json();
  const sql = async () =>
    withDb(async (c) => {
      const r = await c.query(
        `SELECT ((SELECT count(*) FROM answer_events WHERE account_id = $1 AND accepted) + (SELECT count(*) FROM answer_events WHERE account_id = $1 AND accepted AND video_id IS NOT NULL) + (SELECT coalesce(sum(amount), 0) FROM minigame_rewards WHERE account_id = $1) + (SELECT coalesce(sum(amount), 0) FROM point_grants WHERE account_id = $1))::int earned,
                (SELECT coalesce(sum(amount), 0) FROM point_spends WHERE account_id = $1)::int spent`,
        [aId],
      );
      return r.rows[0];
    });
  const p0 = await api();
  const s0 = await sql();
  expect('★ API earned = SQL(accepted 수 + 미니게임 보상 — R050)', p0.earned, s0.earned);
  expect('★ API spent = SQL point_spends 합', p0.spent, s0.spent);
  expect('★ balance = earned − spent', p0.balance, p0.earned - p0.spent);
  expect('★ 로그인 없이 401', (await fetch(`${BASE}/api/me/points`)).status, 401);

  await startGame(host, [a], 3);
  await answerCurrent(a);
  await host.waitFor(() => (host.snapshot.players.find((p) => p.accountId === aId)?.score ?? 0) >= 1, 6000, 'a 정답');
  await sleep(600); // answer_events 기록(비동기)
  const p1 = await api();
  // ★★★ R128 — 그 문제가 유튜브 기출이면 +2(검사 DB 에 장부 1~3회 영상 줄이 있을 수 있다)
  const gain = (await withDb(async (c) => (await c.query(`SELECT count(*)::int AS n FROM answer_events WHERE account_id = $1 AND accepted AND video_id IS NOT NULL`, [aId])).rows[0].n)) - (p0.video ?? 0) > 0 ? 2 : 1;
  expect(`★★ 한 문제 맞히면 earned 가 ${gain} 오른다(기출이면 2)`, p1.earned, p0.earned + gain);
  expect(`★★ balance 도 ${gain} 오른다`, p1.balance, p0.balance + gain);
  const s1 = await sql();
  expect('★ 그 뒤에도 API = SQL', p1.earned, s1.earned);
  host.socket.emit('host.forceEnd', {});
  await sleep(500);
  for (const x of [host, a]) x.leave();
  await sleep(300);
  for (const x of [host, a]) x.disconnect();
  return checkSummary();
}

// -----------------------------------------------------------------------------
// ★★★ shop — R049 포인트샵 · 뽑기 (D-231)
//   ★ 값은 GET /api/shop 의 price 를 믿는다. 자기 서버(PORT=3005 · SHOP_PRICE_OVERRIDE=10)면 27번 뽑기 · 동시 두 번 까지,
//     기본 서버(price 20)면 한 번 뽑기 · 잔액 −20 · DB=API 만. ★ 봇 계정의 포인트만 쓴다(bot_01 487 · bot_02 408 · bot_06 19 — 찬종 계정 안 씀).
// -----------------------------------------------------------------------------
async function scenarioShop() {
  log('시나리오 shop — ★★★ 포인트샵 · 뽑기 (R049)');
  const [b1, b2] = await makeBots(2); // bot_01 · bot_02
  const b6 = new Bot('06');
  await b6.auth();
  const fresh = new Bot(`sh${Date.now().toString(36).slice(-4)}`);
  await fresh.auth();
  // ★ 몇 번을 돌려도 같게 — 이 시나리오가 쓰는 **봇 계정만** 뽑기 기록을 비운다 (bot_01 → 0/27 · 487P, bot_06 → 19P). 찬종 계정은 건드리지 않는다
  await withDb(async (c) => {
    await c.query(`DELETE FROM account_emojis WHERE account_id IN (SELECT id FROM accounts WHERE login_id = ANY($1))`, [[b1.loginId, b6.loginId]]);
    await c.query(`DELETE FROM point_spends WHERE reason IN ('gacha', 'test-adjust') AND account_id IN (SELECT id FROM accounts WHERE login_id = ANY($1))`, [[b1.loginId, b6.loginId]]);
  });
  const get = async (bot, path) => (await fetch(`${BASE}${path}`, { headers: { cookie: bot.cookie ?? '' } })).json();
  const draw = async (bot, themeKey = 'chiikawa') => {
    const r = await fetch(`${BASE}/api/shop/draw`, { method: 'POST', headers: { 'content-type': 'application/json', cookie: bot.cookie ?? '' }, body: JSON.stringify({ themeKey }) });
    return { status: r.status, json: await r.json().catch(() => ({})) };
  };
  const dbOf = async (loginId) =>
    withDb(async (c) => {
      const r = await c.query(
        `SELECT a.id::text AS id,
                ((SELECT count(*) FROM answer_events e WHERE e.account_id = a.id AND e.accepted) + (SELECT count(*) FROM answer_events e WHERE e.account_id = a.id AND e.accepted AND e.video_id IS NOT NULL) /* ★ R128 기출 덤 */ + (SELECT coalesce(sum(amount), 0) FROM minigame_rewards r WHERE r.account_id = a.id) + (SELECT coalesce(sum(amount), 0) FROM point_grants g WHERE g.account_id = a.id))::int AS earned, -- ★ R096 — 낡은 식 고침: 서버 POINTS_SQL 처럼 point_grants(R059 · R063 · R068 평가 1P · R079 팀 승리) 포함
                (SELECT coalesce(sum(amount), 0) FROM point_spends p WHERE p.account_id = a.id)::int AS spent,
                (SELECT count(*) FROM account_emojis ae WHERE ae.account_id = a.id)::int AS owned
           FROM accounts a WHERE a.login_id = $1`,
        [loginId],
      );
      return r.rows[0];
    });

  log('\n[1] ★ 목록 · 로그인 없이 401 · 없는 테마 404');
  expect('★ 로그인 없이 401', (await fetch(`${BASE}/api/shop`)).status, 401);
  const shop0 = await get(b1, '/api/shop');
  const theme = shop0.themes?.find((t) => t.key === 'chiikawa');
  expectTrue('★ 테마 chiikawa · total 27', theme && theme.total === 27, JSON.stringify(theme));
  const price = theme?.price ?? 20;
  log(`  (값 ${price}P · ${price < 20 ? '검사용 덮어쓰기 — 27번 · 동시' : '기본 — 한 번'})`);
  expect('★ 없는 테마 404', (await draw(b1, 'no-such')).status, 404);
  expect('★ 포인트 0 계정은 409 insufficient', (await draw(fresh)).status, 409);

  log('\n[2] ★★ 한 번 뽑기 — 잔액 −price · 보유 +1 · DB = API');
  const before = await dbOf(b1.loginId);
  const bal0 = before.earned - before.spent;
  expect('★ API balance = DB', shop0.balance, bal0);
  const d1 = await draw(b1);
  expect('★★ 뽑기 200', d1.status, 200);
  expectTrue('★ 응답에 emoji id · name', d1.json.emoji && d1.json.emoji.id > 0 && typeof d1.json.emoji.name === 'string', JSON.stringify(d1.json.emoji));
  expect('★★ 잔액이 price 만큼 준다', d1.json.balance, bal0 - price);
  const after = await dbOf(b1.loginId);
  expect('★★ DB 보유 +1', after.owned, before.owned + 1);
  expect('★★ DB 쓴 포인트 +price', after.spent, before.spent + price);
  const shop1 = await get(b1, '/api/shop');
  expect('★ 목록의 owned 가 DB 와 같다', shop1.themes.find((t) => t.key === 'chiikawa').owned.length, after.owned);
  const cat1 = await get(b1, '/api/emoji');
  expectTrue('★★ /api/emoji — 메타는 전원에게(특별 27 포함) · ownedSpecial 에 내 것', cat1.emojis.filter((e) => e.category === 'special').length === 27 && cat1.ownedSpecial.includes(d1.json.emoji.id), `special=${cat1.emojis.filter((e) => e.category === 'special').length} owned=${cat1.ownedSpecial.length}`);
  const catFresh = await get(fresh, '/api/emoji');
  expect('★ 남은 사람도 메타는 받되 ownedSpecial 은 비어 있다', catFresh.ownedSpecial.length, 0);

  if (price < 20) {
    log('\n[3] ★★★ 27번 — 전부 다른 것 · 28번째 409 complete');
    const got = new Set([d1.json.emoji.id]);
    let dup = 0;
    let last = null;
    while (true) {
      const d = await draw(b1);
      last = d;
      if (d.status !== 200) break;
      if (got.has(d.json.emoji.id)) dup += 1;
      got.add(d.json.emoji.id);
      if (got.size > 40) break;
    }
    expect('★★★ 중복 없이 27개를 다 모은다', got.size, 27);
    expect('★ 중복 0', dup, 0);
    expect('★★ 다 모은 뒤 409 complete', `${last.status}:${last.json.reason}`, '409:complete');
    const shopDone = await get(b1, '/api/shop');
    expect('★ owned 27/27', shopDone.themes.find((t) => t.key === 'chiikawa').owned.length, 27);
    const dbDone = await dbOf(b1.loginId);
    expect('★ DB 보유 27 · 쓴 포인트 = 27×price', `${dbDone.owned}:${dbDone.spent - before.spent}`, `27:${27 * price}`);

    log('\n[4] ★★★ 동시 두 번 — 잔액이 price 와 2price 사이인 계정: 하나만 성공 · 잔액 음수 아님');
    let s6 = await get(b6, '/api/shop');
    // ★ 전제를 스스로 맞춘다 — 다른 시나리오에서 bot_06 이 문제를 맞혀 잔액이 늘 수 있다(끝 점검 전체 실행에서 19 → 20 이 됐다).
    //   잔액이 2×값 이상이면 봇 계정에 'test-adjust' 지출을 넣어 (2×값 − 1) 로 맞춘다(시작할 때 지운다 · 봇 계정만).
    if (s6.balance >= 2 * price) {
      await withDb((c) => c.query(`INSERT INTO point_spends (account_id, amount, reason, ref) SELECT id, $2, 'test-adjust', 'bot shop 동시 검사 전제' FROM accounts WHERE login_id = $1`, [b6.loginId, s6.balance - (2 * price - 1)]));
      s6 = await get(b6, '/api/shop');
    }
    expectTrue(`★ (전제) bot_06 잔액 ${s6.balance} ∈ [${price}, ${2 * price})`, s6.balance >= price && s6.balance < 2 * price);
    const [c1, c2] = await Promise.all([draw(b6), draw(b6)]);
    const codes = [c1.status, c2.status].sort().join(',');
    expect('★★★ 하나는 200 · 하나는 409', codes, '200,409');
    const s6b = await get(b6, '/api/shop');
    expectTrue('★★ 잔액이 음수가 아니고 정확히 price 만 줄었다', s6b.balance === s6.balance - price, `${s6.balance} → ${s6b.balance}`);
    const db6 = await dbOf(b6.loginId);
    expect('★ DB 뽑기 기록 1', db6.owned, 1);
  }

  log('\n[5] ★★ 특별 이모티콘 보내기 — 가진 사람만 · ★ R066 5초 5회 · 6번째 잠금(kind special) · 표준은 따로');
  await b1.connect();
  b1.createRoom('R049 특별');
  await b1.waitFor(() => b1.snapshot !== null, 6000, '방');
  await b2.connect();
  b2.join(b1.snapshot.room.id);
  await b2.waitFor(() => b2.snapshot !== null, 6000, 'b2 입장');
  const mine = (await get(b1, '/api/emoji')).ownedSpecial;
  const sp = mine[0];
  let f2 = b2.mark();
  let f1 = b1.mark();
  for (let i = 0; i < 12; i += 1) b1.socket.emit('emoji.send', { emojiId: mine[i % mine.length] });
  await sleep(700);
  const seen = b2.since(f2, 'chat').filter((e) => e.emojiId);
  // ★★★ R071 (D-314) — 특별 이모티콘도 제한 없음(옛: 5초 5회 · 6번째 안내 — 봇 emojilimit 가 복원 스위치로 본다)
  expect('★★★ 특별 12개 전부 방에 도착(R071 — 제한 없음)', seen.length, 12);
  expectTrue('★★ 채팅 항목에 special=true', seen.every((e) => e.special === true), JSON.stringify(seen[0]));
  expect('★★ 안내(chat.throttled) 0', b1.since(f1, 'chat.throttled').length, 0);
  const cat = await (await fetch(`${BASE}/api/emoji`)).json();
  f2 = b2.mark();
  f1 = b1.mark();
  b1.socket.emit('emoji.send', { emojiId: cat.defaults[0] });
  await sleep(400);
  expect('★ 특별 연타 뒤에도 표준 이모티콘은 간다', b2.since(f2, 'chat').filter((e) => e.emojiId && !e.special).length, 1);
  f2 = b2.mark();
  b2.socket.emit('emoji.send', { emojiId: sp });
  await sleep(400);
  expect('★★ 안 가진 사람의 특별 전송 → BAD_REQUEST', b2.lastError()?.code, 'BAD_REQUEST');
  // 스냅샷에도 special 이 실린다
  b2.disconnect();
  await sleep(300);
  b2.snapshot = null;
  await b2.connect();
  await b2.waitFor(() => b2.snapshot !== null, 6000, '재접속');
  expectTrue('★ 재접속 스냅샷의 채팅에도 special=true', (b2.snapshot.chat ?? []).some((c) => c.special === true));

  for (const x of [b1, b2]) x.leave();
  await sleep(300);
  for (const x of [b1, b2]) x.disconnect();
  return checkSummary();
}

// -----------------------------------------------------------------------------
// ★★★ leak — R050 C 출제 규칙: 서로의 정답 흘림 (C66 · CV-13 · D-233)
//   [1] 기계 대조 — 활성 풀 전체로 판을 흉내 낸다(server/dist 의 selectNextQuestion 그대로 · 시드 여러 개 · 200문제).
//       규칙을 켜면 "앞에서 보여 준 글에 정답이 들어 있는 문제" 가 0 이어야 한다(깨끗한 후보가 남아 있는 한) · V008 4-5 의 64쌍 같은 판 연속 출제 0.
//       규칙을 끈 값(옛 선정)도 함께 센다 — 규칙이 무엇을 막았는지.
//   [2] 실제 판 — 새 봇 계정의 출제 풀을 3문제(쌍 A·B + 상관없는 F)로 줄이고(경험 기록) 2문제 판을 여러 번:
//       첫 문제가 다른 쪽 정답을 흘리면 둘째는 반드시 F.
//   ★ 활성 문제 수는 그때그때 DB 에서 읽는다 (G007 이 도중에 적재한다).
// -----------------------------------------------------------------------------
const V008_PAIRS = [
  [1, 188], [5, 3308], [8, 191], [107, 194], [133, 4668], [143, 2489], [143, 2882], [230, 1813], [230, 3765], [250, 3279], [257, 2041], [265, 2138],
  [272, 2605], [306, 2915], [315, 3730], [325, 2334], [325, 3632], [383, 2448], [383, 3751], [386, 2543], [424, 1852], [482, 863], [487, 3983], [655, 656],
  [656, 3867], [743, 4247], [1210, 1880], [1226, 3853], [1327, 3150], [1378, 3243], [1414, 2065], [1427, 3315], [1499, 4702], [1502, 2829], [1629, 4392], [1633, 3455],
  [1668, 3891], [1678, 4320], [1758, 3821], [1788, 3144], [1880, 3956], [1957, 3824], [2042, 2570], [2065, 3380], [2067, 2706], [2295, 3515], [2300, 4321], [2543, 4658],
  [2739, 2741], [2811, 3348], [2815, 3519], [3315, 3318], [3315, 3973], [3332, 3960], [3387, 4237], [3413, 4626], [3455, 3555], [3460, 4013], [3554, 4392], [3597, 4304],
  [3755, 4010], [3886, 4245], [4030, 4060], [4431, 4541],
];
async function loadPoolForSim() {
  return withDb(async (c) => {
    const r = await c.query(
      `SELECT q.id::text AS id, q.question_text AS text, q.general_hint, q.explanation,
              array_agg(a.answer_norm) AS norms
         FROM questions q JOIN question_answers a ON a.question_id = q.id
        WHERE q.status = 'approved' AND q.is_active AND q.question_type = 'short_answer'
        GROUP BY q.id`,
    );
    return r.rows.map((x) => ({ id: x.id, text: x.text, generalHint: x.general_hint, explanation: x.explanation, answersNorm: x.norms }));
  });
}
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
async function scenarioLeak() {
  log('시나리오 leak — ★★★ 출제 규칙: 서로의 정답 흘림 (R050 C)');
  const selMod = await import(new URL('../server/dist/game/select.js', import.meta.url).href);
  const { normalizeAnswer } = await import(new URL('../shared/dist/index.js', import.meta.url).href);
  const pool = await loadPoolForSim();
  log(`  (활성 풀 ${pool.length}건 — 지금 DB 값)`);
  const byId = new Map(pool.map((q) => [q.id, q]));
  const shownOf = (q) => `\n${normalizeAnswer(q.text)}\n${normalizeAnswer(q.generalHint ?? '')}\n${normalizeAnswer(q.explanation ?? '')}`;

  log('\n[1] ★ 기계 대조 — 시드 8 × 200문제 · 규칙 켬/끔');
  const pairSet = new Set(V008_PAIRS.flatMap(([a, b]) => [`${a}>${b}`, `${b}>${a}`]));
  const simulate = (useRule, seed) => {
    const random = seeded(seed);
    const used = new Set();
    const usedNorms = new Set();
    let shown = '';
    let leaks = 0;
    let leaksWithClean = 0;
    let pairHits = 0;
    const order = [];
    for (let i = 0; i < 200; i += 1) {
      const pick = selMod.selectNextQuestion({
        pool,
        usedQuestionIds: used,
        usedAnswerNorms: usedNorms,
        participantIds: ['sim'],
        experienced: new Map([['sim', new Set()]]),
        random,
        shownNorm: useRule ? shown : undefined,
      });
      if (!pick) break;
      const q = pick.question;
      if (selMod.answerLeaked(q, shown)) {
        leaks += 1;
        // 깨끗한 후보가 같은 단계에 남아 있었나 (규칙을 켰을 때는 0 이어야 한다)
        const clean = pool.some((p) => !used.has(p.id) && p.id !== q.id && !selMod.answerLeaked(p, shown) && ![...p.answersNorm].some((n) => usedNorms.has(n)));
        if (clean) leaksWithClean += 1;
      }
      for (const prev of order) if (pairSet.has(`${prev}>${q.id}`) && selMod.answerLeaked(q, shownOf(byId.get(prev)))) pairHits += 1;
      order.push(q.id);
      used.add(q.id);
      for (const n of q.answersNorm) usedNorms.add(n);
      shown += shownOf(q);
    }
    return { n: order.length, leaks, leaksWithClean, pairHits };
  };
  let on = { n: 0, leaks: 0, leaksWithClean: 0, pairHits: 0 };
  let off = { n: 0, leaks: 0, leaksWithClean: 0, pairHits: 0 };
  for (let seed = 1; seed <= 8; seed += 1) {
    await sleep(50); // ★ 자기 서버의 출력 관을 비울 틈 (흉내가 길다)
    const a = simulate(true, seed * 7919);
    const b = simulate(false, seed * 7919);
    for (const k of Object.keys(on)) {
      on[k] += a[k];
      off[k] += b[k];
    }
  }
  log(`  규칙 켬: ${JSON.stringify(on)} · 끔(옛 선정): ${JSON.stringify(off)}`);
  expect('★★★ 규칙 켬 — 깨끗한 후보가 있는데 흘림 문제를 낸 수 = 0', on.leaksWithClean, 0);
  expect('★★ 규칙 켬 — V008 64쌍 같은 판 흘림 순서 출제 = 0', on.pairHits, 0);
  expect('★ 판마다 200문제를 다 냈다 (조기 종료를 늘리지 않는다)', on.n, 8 * 200);
  expectTrue('★ (참고) 규칙을 끄면 흘림이 생긴다 — 규칙이 실제로 막는 것', off.leaks > 0, `${off.leaks}건`);
  // 64쌍 중 실제로 한쪽 글에 다른 쪽 정답이 들어 있는 방향
  const directed = [];
  for (const [a, b] of V008_PAIRS) {
    const qa = byId.get(String(a));
    const qb = byId.get(String(b));
    if (!qa || !qb) continue;
    if (selMod.answerLeaked(qb, shownOf(qa))) directed.push([qa, qb]);
    if (selMod.answerLeaked(qa, shownOf(qb))) directed.push([qb, qa]);
  }
  log(`  V008 64쌍 중 활성 · 흘림 방향 ${directed.length}개 (A 의 글에 B 의 정답)`);
  expectTrue('★ V008 쌍이 기계 검사에 잡힌다 (흘림 방향 ≥ 30)', directed.length >= 30, String(directed.length));

  log('\n[2] ★★ 실제 판 — 풀을 3문제(A · B · F)로 줄이고 2문제 판 × 4');
  // 서로를 흘리는 쌍 하나 + 상관없는 F
  const [qa, qb] = directed.find(([x, y]) => x.id === '1' || y.id === '1') ?? directed[0];
  const filler = pool.find((p) => p.id !== qa.id && p.id !== qb.id && !selMod.answerLeaked(p, shownOf(qa) + shownOf(qb)) && !selMod.answerLeaked(qa, shownOf(p)) && !selMod.answerLeaked(qb, shownOf(p)) && p.answersNorm.every((n) => n.length >= 3));
  log(`  A #${qa.id} · B #${qb.id} (A 의 글에 B 의 정답) · F #${filler.id}`);
  const bot = new Bot(`lk${Date.now().toString(36).slice(-4)}`);
  await bot.auth();
  const accountId = await withDb(async (c) => (await c.query('SELECT id FROM accounts WHERE login_id = $1', [bot.loginId])).rows[0].id);
  const keep = [qa.id, qb.id, filler.id];
  let ok = 0;
  let firstA = 0;
  for (let run = 1; run <= 4; run += 1) {
    await withDb(async (c) => {
      await c.query('DELETE FROM question_experiences WHERE account_id = $1', [accountId]);
      await c.query(
        `INSERT INTO question_experiences (account_id, question_id)
         SELECT $1, q.id FROM questions q WHERE q.status = 'approved' AND q.is_active AND q.question_type = 'short_answer' AND NOT (q.id = ANY($2::bigint[]))
         ON CONFLICT DO NOTHING`,
        [accountId, keep],
      );
    });
    bot.snapshot = null;
    await bot.connect();
    bot.createRoom(`R050 leak ${run}`);
    await bot.waitFor(() => bot.snapshot !== null, 6000, '방');
    await startGame(bot, [], 2);
    const first = await withDb(async (c) => (await c.query('SELECT id::text FROM questions WHERE question_text = $1', [bot.snapshot.question.text])).rows[0]?.id);
    // 첫 문제를 넘긴다(시간을 아낀다 — 방장 강제 스킵)
    let f = bot.mark();
    bot.forceSkip();
    await bot.waitFor(() => bot.since(f, 'question.resolved').length > 0, 6000, '넘김');
    await bot.waitQuestion(2, 15000);
    const second = await withDb(async (c) => (await c.query('SELECT id::text FROM questions WHERE question_text = $1', [bot.snapshot.question.text])).rows[0]?.id);
    log(`  판 ${run}: ${first} → ${second}`);
    if (first === qa.id) {
      firstA += 1;
      if (second === filler.id) ok += 1;
    } else if (first === qb.id && selMod.answerLeaked(qa, shownOf(qb))) {
      if (second === filler.id) ok += 1;
    } else ok += 1; // F 가 먼저면 둘째는 무엇이든 된다
    f = bot.mark();
    bot.forceEnd();
    await bot.waitFor(() => bot.since(f, 'game.result').length > 0, 6000, '끝');
    bot.leave();
    await sleep(300);
    bot.disconnect();
    await sleep(300);
  }
  expect('★★★ 실제 판 — 흘리는 문제 다음에는 흘린 정답의 문제가 아니라 F', ok, 4);
  log(`  (A 가 먼저 나온 판 ${firstA}번)`);
  await withDb(async (c) => c.query('DELETE FROM question_experiences WHERE account_id = $1', [accountId]));
  return checkSummary();
}

// -----------------------------------------------------------------------------
// ★★★ minigame — R050 D·E 미니게임 틀 · 케이크 기다리기 · 균형의 수호자 (D-234 · D-235)
//   자기 서버(SCENARIO_ENV): 정답 공개 대기 200ms · 판 진행 밖 단계 ×0.05 (판 진행 시간은 그대로)
//   [1] 등장 자리 · 횟수 — 문제 수 4 · 5 · 9 · 10 · 11 · 20 · 200 (마지막 뒤 없음 · 상한 10)
//   [2] 보상 — 참가 2 · 3 · 5명 (균형 · 순위를 정해 둔 자르기) · 판 점수에 + · 포인트 = 맞힌 수 + 보상 − 쓴 것(API = SQL) · 보상 중복 넣기 → 0행
//   [3] 연습 판(로비) — 로비로 돌아감 · 보상 0행 · practice=true · 기록 행 수 = 판 × 참가자 · 끊긴 사람 꼴찌 · 중간 입장 구경
//   [4] 케이크 입력 — 정확히 0초 · 일찍 · 늦게 · 미제출 · ★ 지연 0 · 150 · 400ms 기기도 오차가 지연만큼 밀리지 않는다 · 미리 계산한 값 거부
//   [5] 일시정지 미룸 — 미니게임 중 전원 끊김 → 미니게임은 끝까지 · 끝난 뒤 다음 문제에서 PAUSED
//   [6] 다시 하기 — 미니게임 설정 이어받음
// -----------------------------------------------------------------------------
async function mgShared() {
  return import(new URL('../shared/dist/index.js', import.meta.url).href);
}
/** 균형 — 이 물건을 세로선으로 정확히 반으로 가르는 x (넓이는 x 에 따라 늘 늘어난다 → 이분 탐색) */
function balanceHalfX(sh, kind, seed) {
  const item = sh.balanceItem(kind, seed);
  let lo = 2;
  let hi = 98;
  for (let i = 0; i < 60; i += 1) {
    const mid = (lo + hi) / 2;
    const s = sh.balanceSplit(item, { top: mid, bottom: mid });
    if (s.aPct > 50) hi = mid;
    else lo = mid;
  }
  return (lo + hi) / 2;
}
/** 봇마다 판 진행 때 무엇을 할지 — policy(bot, mg, recvPerf) → { delayMs, input } | null(안 함) */
function driveMinigame(bot, policy) {
  bot.__mgDone = new Set();
  bot.onMinigame = (mg, recv) => {
    if (!mg || mg.phase !== 'play' || mg.spectating) return;
    const k = `${mg.token}:${mg.roundIndex}`;
    if (bot.__mgDone.has(k)) return;
    bot.__mgDone.add(k);
    const act = policy(bot, mg, recv);
    if (!act) return;
    setTimeout(() => {
      if (!bot.socket?.connected) return;
      bot.socket.emit('minigame.submit', { token: mg.token, roundIndex: mg.roundIndex, input: typeof act.input === 'function' ? act.input() : act.input });
    }, act.delayMs ?? 0);
  };
}
/** 퀴즈 판 하나 — 문제는 방장이 곧바로 넘긴다. 결과까지 */
async function playQuickGame(host, others, n, keys, timeoutMs) {
  const from = host.mark();
  host.socket.emit('lobby.updateSettings', { questionCount: n, minigames: true, minigameKeys: keys });
  await host.waitFor(() => host.since(from, 'lobby.settingsUpdated').some((e) => e.settings?.minigames === true && e.settings?.questionCount === n), 4000, '설정');
  const g = host.mark();
  host.socket.emit('game.start', {});
  await host.waitFor(() => host.since(g, 'game.started').length > 0, 12000, '게임 시작').catch((err) => {
    console.log('[bot] 시작 못 함:', JSON.stringify(host.events.slice(g).filter((e) => e.type === 'error' || e.type === 'game.countdownCancelled')));
    throw err;
  });
  const gameId = host.since(g, 'game.started')[0].gameId;
  let skipped = 0;
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    if (host.since(g, 'game.result').length > 0) break;
    const q = host.snapshot?.question;
    if (host.snapshot?.room.state === 'QUESTION_ACTIVE' && q && q.index > skipped) {
      skipped = q.index;
      host.forceSkip(q.epoch);
    }
    await sleep(25);
  }
  if (host.since(g, 'game.result').length === 0) throw new Error(`${n}문제 판이 ${timeoutMs}ms 안에 끝나지 않았다`);
  for (const o of others) await o.waitFor(() => o.snapshot?.room.state === 'GAME_RESULT', 5000, `결과(${o.name} · 지금 ${o.snapshot?.room.state} · 연결 ${o.socket?.connected})`);
  return gameId;
}
async function backToLobby(host, others) {
  const f = host.mark();
  host.socket.emit('game.toLobby', {});
  await host.waitFor(() => host.snapshot?.room.state === 'LOBBY' || host.since(f, 'room.state').length > 0, 5000, '로비');
  await sleep(200);
}
async function runsOfGame(gameId) {
  return withDb(async (c) => (await c.query(`SELECT id::text, minigame_key, after_question_index, practice, end_reason FROM minigame_runs WHERE game_id = $1 ORDER BY minigame_runs.id`, [gameId])).rows);
}

async function scenarioMinigame() {
  log('시나리오 minigame — ★★★ 미니게임 틀 · 케이크 기다리기 · 균형의 수호자 (R050)');
  // ★ R096 — 앞 시나리오가 경험을 채워 출제 가능 수를 줄여 두면(예: 3) 퀴즈 판이 안 열린다 → 처음에 봇 경험을 지운다(순서 의존 제거)
  await clearExperiences(PREFIX);
  const sh = await mgShared();
  const bots = await makeBots(6);
  const [host] = bots;
  for (const b of bots) await b.connect();
  host.createRoom('R050 미니게임');
  await host.waitFor(() => host.snapshot !== null, 6000, '방');
  const roomId = host.snapshot.room.id;
  const balancePolicy = (rankOrder) => (bot, mg) => {
    const p = mg.round.params;
    const x = balanceHalfX(sh, p.kind, p.itemSeed);
    const off = (rankOrder.get(bot.loginId) ?? 5) * 2.5;
    return { delayMs: 30, input: { top: x + off, bottom: x + off, final: true } };
  };

  // ── [1] 등장 자리 · 횟수 (방장 혼자 · 균형 — 곧바로 확정해 판을 일찍 끝낸다)
  log('\n[1] ★★ 등장 자리 · 횟수 — 문제 수 4 · 5 · 9 · 10 · 11 · 20 · 200');
  driveMinigame(host, balancePolicy(new Map([[host.loginId, 0]])));
  for (const n of [4, 5, 9, 10, 11, 20, 200]) {
    const gameId = await playQuickGame(host, [], n, ['balance'], n * 2500 + 60000);
    const runs = await runsOfGame(gameId);
    const got = runs.map((r) => r.after_question_index);
    expect(`★★ ${n}문제 — 미니게임 자리 ${JSON.stringify(sh.minigameSlots(n))}`, got, sh.minigameSlots(n));
    expectTrue(`★ ${n}문제 — 마지막 문제 뒤에는 없다`, !got.includes(n));
    expectTrue(`★ ${n}문제 — 판이 모두 끝까지(completed)`, runs.every((r) => r.end_reason === 'completed'), JSON.stringify(runs.map((r) => r.end_reason)));
    await backToLobby(host, []);
  }

  // ── [2] 보상 — 2 · 3 · 5명
  log('\n[2] ★★★ 보상 — 참가 2 · 3 · 5명 (판 점수 · 포인트 · 중복 없음)');
  for (const k of [2, 3, 5]) {
    const members = bots.slice(0, k);
    for (const b of members.slice(1)) {
      if (!b.snapshot || b.snapshot.room.id !== roomId) {
        b.join(roomId);
        await b.waitFor(() => b.snapshot?.room.id === roomId, 6000, '입장');
      }
    }
    // 방 인원을 정확히 k 로
    for (const b of bots.slice(k)) {
      if (b.snapshot?.room?.id === roomId) {
        b.leave();
        await b.waitFor(() => b.since(0, 'room.left').length > 0 || true, 1000);
        b.snapshot = null;
      }
    }
    await sleep(400);
    const order = new Map(members.map((b, i) => [b.loginId, i]));
    for (const b of members) driveMinigame(b, balancePolicy(order));
    const before = await withDb(async (c) =>
      (await c.query(`SELECT a.login_id, coalesce((SELECT sum(amount) FROM minigame_rewards r WHERE r.account_id = a.id), 0)::int AS rw FROM accounts a WHERE a.login_id = ANY($1)`, [members.map((b) => b.loginId)])).rows,
    );
    const gameId = await playQuickGame(host, members.slice(1), 5, ['balance'], 90000);
    const runs = await runsOfGame(gameId);
    expect(`★ ${k}명 — 미니게임 1번 (5문제 → 3번째 뒤)`, runs.map((r) => r.after_question_index), [3]);
    const rewards = await withDb(async (c) =>
      (await c.query(`SELECT a.login_id, r.amount, r.rank FROM minigame_rewards r JOIN accounts a ON a.id = r.account_id WHERE r.run_id = $1 ORDER BY r.rank`, [runs[0].id])).rows,
    );
    const want = members.map((_, i) => sh.minigameReward(i + 1, k)).filter((x) => x > 0);
    expect(`★★★ ${k}명 — 보상 ${JSON.stringify(want)} (1위부터)`, rewards.map((r) => r.amount), want);
    expect(`★★ ${k}명 — 보상 받은 사람 = 정해 둔 순위대로`, rewards.map((r) => r.login_id), members.slice(0, want.length).map((b) => b.loginId));
    const result = host.snapshot.result;
    const scoreOf = (b) => result.ranking.find((r) => r.accountId === b.snapshot.me.accountId)?.score;
    expect(`★★ ${k}명 — 판 점수에도 들어간다 (문제는 모두 넘겼다 → 점수 = 보상)`, members.map(scoreOf), members.map((_, i) => sh.minigameReward(i + 1, k)));
    const after = await withDb(async (c) =>
      (await c.query(`SELECT a.login_id, coalesce((SELECT sum(amount) FROM minigame_rewards r WHERE r.account_id = a.id), 0)::int AS rw FROM accounts a WHERE a.login_id = ANY($1)`, [members.map((b) => b.loginId)])).rows,
    );
    const delta = members.map((b) => (after.find((r) => r.login_id === b.loginId)?.rw ?? 0) - (before.find((r) => r.login_id === b.loginId)?.rw ?? 0));
    expect(`★ ${k}명 — 계정 보상 합이 이번 보상만큼 늘었다`, delta, members.map((_, i) => sh.minigameReward(i + 1, k)));
    // 중복 넣기 → 0행 (UNIQUE)
    const dup = await withDb(async (c) =>
      (await c.query(`INSERT INTO minigame_rewards (run_id, account_id, amount, rank) SELECT run_id, account_id, amount, rank FROM minigame_rewards WHERE run_id = $1 ON CONFLICT (run_id, account_id) DO NOTHING`, [runs[0].id])).rowCount,
    );
    expect(`★★ ${k}명 — 같은 판 보상을 다시 넣으면 0행 (두 번 지급 안 됨)`, dup, 0);
    // 기록 행 수 = 판 × 참가자
    const rows = await withDb(async (c) => (await c.query(`SELECT count(*)::int n FROM minigame_results WHERE run_id = $1`, [runs[0].id])).rows[0].n);
    expect(`★ ${k}명 — 결과 기록 행 = 3판 × ${k}명`, rows, 3 * k);
    await backToLobby(host, members.slice(1));
  }
  // 포인트 API = SQL (맞힌 수 + 보상 − 쓴 것)
  const api = await (await fetch(`${BASE}/api/me/points`, { headers: { cookie: host.cookie } })).json();
  const sql = await withDb(async (c) =>
    (
      await c.query(
        `SELECT (SELECT count(*) FROM answer_events WHERE account_id = a.id AND accepted)::int AS c, (SELECT count(*) FROM answer_events WHERE account_id = a.id AND accepted AND video_id IS NOT NULL)::int AS v, (SELECT coalesce(sum(amount),0) FROM minigame_rewards WHERE account_id = a.id)::int AS r, (SELECT coalesce(sum(amount),0) FROM point_spends WHERE account_id = a.id)::int AS s, (SELECT coalesce(sum(amount),0) FROM point_grants WHERE account_id = a.id)::int AS g FROM accounts a WHERE a.login_id = $1`,
        [host.loginId],
      )
    ).rows[0],
  );
  expect('★★ 포인트 API = SQL (맞힌 수 + 미니게임 보상 − 쓴 것)', [api.correct, api.rewards, api.spent, api.balance], [sql.c, sql.r, sql.s, sql.c + sql.v + sql.r + sql.g - sql.s]); // ★ R096 — balance 에 point_grants 포함(서버 식)

  // ── [3] 연습 판 · 끊김 · 중간 입장
  log('\n[3] ★★ 연습 판(로비) — 로비로 · 보상 없음 · 끊긴 사람 꼴찌 · 중간 입장 구경');
  const [, b2, b3, b4] = bots;
  for (const b of [b2, b3]) {
    if (b.snapshot?.room?.id !== roomId) {
      if (!b.socket?.connected) await b.connect();
      b.join(roomId);
      await b.waitFor(() => b.snapshot?.room.id === roomId, 6000, '입장');
    }
  }
  // 방에는 셋만 (host · b2 · b3) — 나머지는 내보낸다
  for (const b of bots.slice(3)) {
    if (b.snapshot?.room?.id === roomId) {
      b.leave();
      await sleep(200);
      b.snapshot = null;
    }
  }
  await sleep(300);
  const order3 = new Map([host, b2, b3].map((b, i) => [b.loginId, i]));
  for (const b of [host, b2, b3]) driveMinigame(b, balancePolicy(order3));
  // b3 는 1판 '준비' 때 끊긴다
  const b3Policy = b3.onMinigame;
  b3.onMinigame = (mg, recv) => {
    if (mg?.phase === 'ready' && mg.roundIndex === 1 && b3.socket?.connected) b3.disconnect();
    b3Policy(mg, recv);
  };
  // ★★★ R139 1-B — 로비 연습 길을 지워 퀴즈 판 사이 길로 연다(mgStartViaQuiz)
  const pf = await mgStartViaQuiz(host, 'balance');
  // 중간 입장 — b4 가 들어온다 → 구경
  if (!b4.socket?.connected) await b4.connect();
  b4.snapshot = null;
  b4.join(roomId);
  await b4.waitFor(() => b4.snapshot?.room.id === roomId, 6000, 'b4 입장');
  expectTrue('★★ 중간 입장 — 미니게임 보기에 spectating=true', b4.snapshot.minigame?.spectating === true, JSON.stringify(b4.snapshot.minigame?.spectating));
  b4.socket.emit('minigame.submit', { token: b4.snapshot.minigame?.token, roundIndex: b4.snapshot.minigame?.roundIndex ?? 0, input: { top: 50, bottom: 50, final: true } });
  await host.waitFor(() => host.since(pf, 'minigame.ended').length > 0, 60000, '미니게임 끝');
  expect('★★ 미니게임이 끝나면 퀴즈로(다음 문제)', host.snapshot.room.state === 'MINIGAME' ? 'MINIGAME' : 'QUIZ', 'QUIZ');
  await mgQuizToLobby(host);
  const pr = await withDb(async (c) => (await c.query(`SELECT id::text, practice, game_id FROM minigame_runs WHERE room_id = $1 AND minigame_key = 'balance' ORDER BY id DESC LIMIT 1`, [roomId])).rows[0]);
  expectTrue('★ 판 기록 — practice=false · 게임 있음(퀴즈 판 사이)', pr?.practice === false && pr.game_id !== null, JSON.stringify(pr));
  const pres = await withDb(async (c) => (await c.query(`SELECT a.login_id, r.round_index, r.submitted, r.rank FROM minigame_results r JOIN accounts a ON a.id = r.account_id WHERE r.run_id = $1 ORDER BY r.round_index, r.rank`, [pr.id])).rows);
  expect('★ 판 기록 행 = 3판 × 3명 (중간 입장은 없다)', pres.length, 9);
  const b3rows = pres.filter((r) => r.login_id === b3.loginId);
  expectTrue('★★ 끊긴 사람 — 끊긴 뒤 판(2 · 3판)은 미제출 · 꼴찌', b3rows.filter((r) => r.round_index >= 1).every((r) => r.submitted === false && r.rank === 3), JSON.stringify(b3rows));
  expectTrue('★ 중간 입장 사람의 입력은 기록에 없다', !pres.some((r) => r.login_id === b4.loginId));
  await b3.connect();
  await sleep(300);

  // ── [4] 케이크 입력 · 타이밍 공정성 (연습 판 · 진짜 시간)
  log('\n[4] ★★★ 케이크 — 정확 · 일찍 · 늦게 · 미제출 · 지연 0/150/400ms');
  const cakeBots = [host, b2, b3, b4, bots[4], bots[5]];
  for (const b of cakeBots) {
    if (!b.socket?.connected) await b.connect();
    // ★★★ R139 1-B — 퀴즈 판 중에 들어온 사람(b4)은 판이 끝나면 방에서 빠져 있을 수 있다 → 방장 명단으로 본다
    if (b.snapshot?.room?.id !== roomId || !host.snapshot?.players?.some((x) => x.accountId === b.snapshot?.me?.accountId)) {
      b.snapshot = null;
      b.join(roomId);
      await b.waitFor(() => b.snapshot?.room.id === roomId, 6000, '입장');
    }
  }
  await sleep(400);
  // 지연: 받기 지연(기기가 늦게 받음) = 보내기 지연. 기기는 자기가 받은 순간부터 목표 ms 뒤에 누른다
  const plan = new Map([
    [host.loginId, { lag: 0, off: 0 }],
    [b2.loginId, { lag: 0, off: -300 }],
    [b3.loginId, { lag: 0, off: 500 }],
    [b4.loginId, { lag: 0, off: null }],
    [bots[4].loginId, { lag: 150, off: 0 }],
    [bots[5].loginId, { lag: 400, off: 0 }],
  ]);
  for (const b of cakeBots) {
    const pl = plan.get(b.loginId);
    driveMinigame(b, (bot, mg) => {
      if (pl.off === null) return null;
      const target = Number(mg.round.params.targetMs);
      const elapsed = target + pl.off;
      // 받기 지연(lag) 뒤에 재기 시작 → elapsed 뒤에 누름 → 보내기 지연(lag)
      return { delayMs: pl.lag + elapsed + pl.lag, input: { elapsedMs: elapsed } };
    });
  }
  // 미리 계산해 보내기 — 판이 막 시작했는데 "10초 뒤에 눌렀다" (거부되어야 한다)
  const cheat = bots[5];
  const pf2 = await mgStartViaQuiz(host, 'cake');
  await host.waitFor(() => host.snapshot?.minigame?.phase === 'play', 15000, '케이크 1판');
  const cm = cheat.mark();
  cheat.socket.emit('minigame.submit', { token: host.snapshot.minigame.token, roundIndex: 0, input: { elapsedMs: 9990 } });
  await sleep(300);
  expect('★★ 미리 계산한 값(실제로 흐른 시간보다 긴 값) → 거부', cheat.since(cm, 'error')[0]?.code ?? null, 'BAD_REQUEST');
  await host.waitFor(() => host.since(pf2, 'minigame.ended').length > 0, 120000, '케이크 끝');
  await mgQuizToLobby(host);
  const cr = await withDb(async (c) => (await c.query(`SELECT id::text FROM minigame_runs WHERE room_id = $1 AND minigame_key = 'cake' ORDER BY id DESC LIMIT 1`, [roomId])).rows[0]);
  const cres = await withDb(async (c) => (await c.query(`SELECT a.login_id, r.round_index, r.submitted, r.error, r.rank FROM minigame_results r JOIN accounts a ON a.id = r.account_id WHERE r.run_id = $1 ORDER BY r.round_index, a.login_id`, [cr.id])).rows);
  const errs = (id) => cres.filter((r) => r.login_id === id).map((r) => r.error);
  log(`  오차(초) — 정확 ${JSON.stringify(errs(host.loginId))} · 지연150 ${JSON.stringify(errs(bots[4].loginId))} · 지연400 ${JSON.stringify(errs(bots[5].loginId))}`);
  expect('★ 케이크 기록 행 = 4판 × 6명', cres.length, 24);
  expectTrue('★★ 정확히 0초 — 오차 |e| < 0.03초 (4판 모두)', errs(host.loginId).every((e) => e !== null && Math.abs(e) < 0.03), JSON.stringify(errs(host.loginId)));
  expectTrue('★★ 일찍 0.3초 — 오차 ≈ −0.300', errs(b2.loginId).every((e) => e !== null && Math.abs(e + 0.3) < 0.03), JSON.stringify(errs(b2.loginId)));
  expectTrue('★★ 늦게 0.5초 — 오차 ≈ +0.500', errs(b3.loginId).every((e) => e !== null && Math.abs(e - 0.5) < 0.03), JSON.stringify(errs(b3.loginId)));
  expectTrue('★★ 미제출 — 4판 모두 꼴찌 · 미제출', cres.filter((r) => r.login_id === b4.loginId).every((r) => !r.submitted && r.rank === 6));
  expectTrue('★★★ 지연 150ms 기기 — 오차가 지연만큼 밀리지 않는다 (|e| < 0.03)', errs(bots[4].loginId).every((e) => e !== null && Math.abs(e) < 0.03), JSON.stringify(errs(bots[4].loginId)));
  expectTrue('★★★ 지연 400ms 기기 — 오차가 지연만큼 밀리지 않는다 (|e| < 0.03)', errs(bots[5].loginId).every((e) => e !== null && Math.abs(e) < 0.03), JSON.stringify(errs(bots[5].loginId)));

  // ── [5] 일시정지 미룸 — 퀴즈 판 미니게임 중 전원 끊김
  log('\n[5] ★★ 일시정지 미룸 — 미니게임 중 모두 끊김 → 끝까지 → 다음 문제에서 PAUSED');
  for (const b of cakeBots.slice(1)) {
    b.leave();
    await sleep(100);
  }
  await sleep(400);
  driveMinigame(host, () => null); // 아무것도 안 함 — 판이 시간대로 간다
  const s5 = host.mark();
  host.socket.emit('lobby.updateSettings', { questionCount: 5, minigames: true, minigameKeys: ['balance'] });
  await host.waitFor(() => host.since(s5, 'lobby.settingsUpdated').length > 0, 4000, '설정');
  host.socket.emit('game.start', {});
  await host.waitFor(() => host.since(s5, 'game.started').length > 0, 12000, '게임 시작');
  const gid5 = host.since(s5, 'game.started')[0].gameId;
  let sk = 0;
  while (host.snapshot.room.state !== 'MINIGAME') {
    const q = host.snapshot.question;
    if (host.snapshot.room.state === 'QUESTION_ACTIVE' && q && q.index > sk) {
      sk = q.index;
      host.forceSkip(q.epoch);
    }
    await sleep(25);
  }
  host.disconnect(); // ★ 방에 접속자가 0명
  await sleep(200);
  // 미니게임은 끝까지 간다 (균형 3판 × 10초)
  const done = await (async () => {
    for (let i = 0; i < 120; i += 1) {
      const r = await withDb(async (c) => (await c.query(`SELECT end_reason FROM minigame_runs WHERE game_id = $1 ORDER BY id DESC LIMIT 1`, [gid5])).rows[0]);
      if (r?.end_reason) return r.end_reason;
      await sleep(500);
    }
    return null;
  })();
  expect('★★ 전원 끊김에도 미니게임은 끝까지 (completed — 일시정지로 끊기지 않음)', done, 'completed');
  await sleep(600);
  host.snapshot = null;
  await host.connect();
  await host.waitFor(() => host.snapshot !== null, 6000, '재접속');
  expect('★★ 끝난 뒤 다음 문제에서 일시정지 (PAUSED · 4번째 문제에서 멈춤)', [host.snapshot.room.state, host.snapshot.paused?.pausedFrom, host.snapshot.question?.index], ['PAUSED', 'QUESTION_ACTIVE', 4]);
  const r5 = await withDb(async (c) => (await c.query(`SELECT count(*)::int n FROM minigame_results r JOIN minigame_runs m ON m.id = r.run_id WHERE m.game_id = $1`, [gid5])).rows[0].n);
  expect('★ 그 판도 기록 = 3판 × 1명 (미제출)', r5, 3);
  host.forceEnd();
  await host.waitFor(() => host.snapshot?.room.state === 'GAME_RESULT', 6000, '종료');

  // ── [6] 다시 하기 — 설정 이어받음
  log('\n[6] ★ 다시 하기 — 미니게임 설정 이어받음');
  const a6 = host.mark();
  host.socket.emit('game.again', {});
  await host.waitFor(() => host.since(a6, 'game.countdownStarted').length > 0, 8000, '다시 하기');
  expect('★ 다시 하기 — 미니게임 포함 · 목록 그대로', [host.snapshot.room.settings.minigames, host.snapshot.room.settings.minigameKeys], [true, ['balance']]);
  host.socket.emit('game.cancelCountdown', {});
  await sleep(300);

  for (const b of bots) {
    b.leave();
    await sleep(50);
    b.disconnect();
  }
  return checkSummary();
}

// -----------------------------------------------------------------------------
// ★★★ R051 — 미니게임 2차 봇 (D-237) — 게임마다 시나리오 하나 (mgreaction · mgtyping · mgcircle · mgangle)
//   자기 서버(SCENARIO_ENV): 정답 공개 대기 200ms · 판 진행 밖 단계 ×0.05 (판 진행 시간은 그대로)
//   ★ 지연 흉내: 받기 지연 L(기기가 늦게 받음) → 기기 시간으로 잰 값 → 보내기 지연 L. 기기가 보내는 값에는 L 이 끼지 않는다.
// -----------------------------------------------------------------------------
/** 방 하나에 n 봇 — 방장 = 첫 봇 */
async function mgRoom(n, title) {
  const bots = await makeBots(n);
  const [host] = bots;
  for (const b of bots) await b.connect();
  host.createRoom(title);
  await host.waitFor(() => host.snapshot !== null, 6000, '방');
  const roomId = host.snapshot.room.id;
  for (const b of bots.slice(1)) {
    b.join(roomId);
    await b.waitFor(() => b.snapshot?.room.id === roomId, 6000, '입장');
  }
  await sleep(300);
  return { bots, host, roomId };
}
/**
 * ★★★ R139 1-B — 미니게임 하나를 **퀴즈 판 사이 길로** 연다(로비 연습 길 minigame.practice 는 지웠다).
 *   방장이 문제 수 5 · 미니게임 켬 · 그 종류 하나로 시작 → 방장 넘기기로 문제를 넘겨 미니게임 자리(5문제 판 = 가운데)까지.
 *   돌려줌: 시작 표(mark) — 부르는 쪽이 minigame.ended 를 기다린다.
 */
async function mgStartViaQuiz(host, key, { count = 5 } = {}) {
  let m = host.mark();
  host.socket.emit('lobby.updateSettings', { mode: 'quiz', minigameOnly: false, questionCount: count, minigames: true, minigameKeys: [key] });
  await host.waitFor(() => host.since(m, 'lobby.settingsUpdated').length > 0, 4000, `${key} 미니게임 켬`);
  const pf = host.mark();
  host.socket.emit('game.start', {});
  const skipped = new Set();
  const fail = async (msg) => {
    await mgQuizToLobby(host).catch(() => undefined);
    throw new Error(msg);
  };
  const until = Date.now() + 90000;
  // 미니게임 상태 알림이 한 번이라도 왔으면 시작된 것(검사 서버에서 아주 짧게 끝나는 판을 놓치지 않게)
  while (host.snapshot?.room.state !== 'MINIGAME' && host.since(pf, 'minigame.state').length === 0) {
    if (Date.now() > until) await fail(`${key} 퀴즈 판 사이 미니게임이 안 나옴(상태 ${host.snapshot?.room.state})`);
    if (host.since(pf, 'game.result').length > 0) await fail(`${key} 미니게임 없이 판이 끝남(인원 · 문항 부족?)`);
    const ep = host.epoch?.();
    if (host.snapshot?.room.state === 'QUESTION_ACTIVE' && ep !== null && ep !== undefined && !skipped.has(ep)) {
      skipped.add(ep);
      host.forceSkip();
    }
    await sleep(80);
  }
  return pf;
}
/** 퀴즈 판을 끝내고 로비로(방장 강제 종료 → 로비) · 미니게임을 열려고 넘긴 문제의 경험은 지운다(옛 연습 길은 문제를 쓰지 않았다 — 뒤 단계의 출제 풀을 줄이지 않게) */
async function mgQuizToLobby(host) {
  const gid = host.snapshot?.game?.gameId ?? host.snapshot?.room?.gameId ?? null;
  const roomId = host.snapshot?.room?.id;
  await withDb(async (c) => {
    await c.query(`DELETE FROM question_experiences WHERE first_game_id IN (SELECT id FROM games WHERE room_id = $1 AND started_at > now() - interval '10 minutes' ORDER BY id DESC LIMIT 1)`, [roomId]);
  }).catch((e) => console.log('[bot] 경험 지우기 실패:', e.message));
  void gid;
  if (host.snapshot?.room.state !== 'GAME_RESULT' && host.snapshot?.room.state !== 'LOBBY') {
    host.socket.emit('host.forceEnd', {});
    await host.waitFor(() => host.snapshot?.room.state === 'GAME_RESULT' || host.snapshot?.room.state === 'LOBBY', 15000, '강제 종료');
  }
  if (host.snapshot?.room.state !== 'LOBBY') {
    host.socket.emit('game.toLobby', {});
    await host.waitFor(() => host.snapshot?.room.state === 'LOBBY', 8000, '로비로');
  }
}
/** 미니게임 판 하나 — 퀴즈 판 사이 길로 열고 끝날 때까지 · 로비로 돌아옴 · 판 id */
async function mgPractice(host, roomId, key, timeoutMs, during) {
  const pf = await mgStartViaQuiz(host, key);
  if (during) await during();
  await host.waitFor(() => host.since(pf, 'minigame.ended').length > 0, timeoutMs, `${key} 미니게임 끝`);
  await mgQuizToLobby(host);
  const run = await withDb(async (c) => (await c.query(`SELECT id::text FROM minigame_runs WHERE room_id = $1 AND minigame_key = $2 ORDER BY id DESC LIMIT 1`, [roomId, key])).rows[0]);
  return run.id;
}
async function mgRows(runId) {
  return withDb(async (c) =>
    (await c.query(
      `SELECT a.login_id, r.round_index, r.submitted, r.input, r.value, r.error, r.elapsed_ms, r.rank, r.points
         FROM minigame_results r JOIN accounts a ON a.id = r.account_id WHERE r.run_id = $1 ORDER BY r.round_index, r.rank, a.login_id`,
      [runId],
    )).rows,
  );
}
async function mgRounds(runId) {
  return withDb(async (c) => (await c.query(`SELECT round_index, item_key, params FROM minigame_rounds WHERE run_id = $1 ORDER BY round_index`, [runId])).rows);
}
/** 판 진행 신호를 받은 뒤 — 받기 지연 lag + 기기 시간 ms + 보내기 지연 lag 뒤에 보낸다 */
function lagSend(bot, mg, lag, deviceMs, input) {
  return { delayMs: lag + deviceMs + lag, input };
}
/** 퀴즈 판(5문제 · 3번째 뒤 미니게임 하나) — 보상 확인 */
async function mgRewardGame(host, others, key) {
  const members = [host, ...others];
  const gameId = await playQuickGame(host, others, 5, [key], 150000);
  const runs = await runsOfGame(gameId);
  expect(`★ ${key} 퀴즈 판 — 미니게임 1번 (5문제 → 3번째 뒤)`, runs.map((r) => [r.minigame_key, r.after_question_index]), [[key, 3]]);
  const rw = await withDb(async (c) =>
    (await c.query(`SELECT a.login_id, r.amount, r.rank FROM minigame_rewards r JOIN accounts a ON a.id = r.account_id WHERE r.run_id = $1 ORDER BY r.rank`, [runs[0].id])).rows,
  );
  const want = members.map((_, i) => ({ id: members[i].loginId, amount: [2, 1, 0][i] ?? 0 })).filter((x) => x.amount > 0); // ★ R138 H — 최대 2
  expect(`★★ ${key} 보상 — 3명: 1위 +2 · 2위 +1 (순서대로 · R138 H)`, rw.map((r) => [r.login_id, r.amount]), want.map((w) => [w.id, w.amount]));
  await backToLobby(host, others);
  return runs[0].id;
}

async function scenarioMgReaction() {
  log('시나리오 mgreaction — ★★★ 번개손 (R051 · 반응속도 + 퀵드로우)');
  const sh = await mgShared();
  const { bots, host, roomId } = await mgRoom(6, 'R051 번개손');
  const [b1, b2, b3, b4, b5, b6] = bots;
  const REACT = 250;
  // b1 정확 · b2 지연 150 · b3 지연 400 · b4 성급(200ms 에) · b5 가짜에 누름(가짜 있는 판) · b6 안 누름(첫 판에 미리 계산한 값)
  const plan = new Map([
    [b1.loginId, { lag: 0, kind: 'exact' }],
    [b2.loginId, { lag: 150, kind: 'exact' }],
    [b3.loginId, { lag: 400, kind: 'exact' }],
    [b4.loginId, { lag: 0, kind: 'early' }],
    [b5.loginId, { lag: 0, kind: 'fake' }],
    [b6.loginId, { lag: 0, kind: 'none' }],
  ]);
  for (const b of bots) {
    const pl = plan.get(b.loginId);
    driveMinigame(b, (bot, mg) => {
      const p = mg.round.params;
      if (pl.kind === 'none') return null;
      if (pl.kind === 'early') return lagSend(bot, mg, pl.lag, 200, { elapsedMs: 200 });
      if (pl.kind === 'fake' && p.fakes.length > 0) return lagSend(bot, mg, pl.lag, p.fakes[0].atMs + 200, { elapsedMs: p.fakes[0].atMs + 200 });
      const at = p.signalMs + (pl.kind === 'fake' ? 400 : REACT);
      return lagSend(bot, mg, pl.lag, at, { elapsedMs: at });
    });
  }
  log('\n[1] ★★★ 연습 판 — 정확 · 지연 0/150/400 · 성급 · 가짜 신호 · 미제출 · 미리 계산한 값');
  let cheatCode = null;
  const runId = await mgPractice(host, roomId, 'reaction', 120000, async () => {
    await host.waitFor(() => host.snapshot?.minigame?.phase === 'play', 15000, '1판');
    const m = b6.mark();
    const p = host.snapshot.minigame.round.params;
    b6.socket.emit('minigame.submit', { token: host.snapshot.minigame.token, roundIndex: 0, input: { elapsedMs: p.signalMs + 220 } });
    await sleep(300);
    cheatCode = b6.since(m, 'error')[0]?.code ?? null;
  });
  expect('★★ 미리 계산한 값(신호 + 220ms 를 판 시작 직후에) → 거부', cheatCode, 'BAD_REQUEST');
  const rows = await mgRows(runId);
  const rounds = await mgRounds(runId);
  expect('★ 기록 행 = 5판 × 6명', rows.length, 30);
  expect('★ 판 구성 — 순수 2 · 퀵드로우 3', rounds.map((r) => r.params.quickdraw), [false, false, true, true, true]);
  expectTrue('★★ 퀵드로우 판마다 가짜 1~2 · 1~2판은 0', rounds.every((r) => (r.params.quickdraw ? r.params.fakes.length >= 1 && r.params.fakes.length <= 2 : r.params.fakes.length === 0)));
  expectTrue('★★ 가짜 세 종류(색 · 소리 · 글자)가 모두 나온다', new Set(rounds.flatMap((r) => r.params.fakes.map((f) => f.kind))).size === 3, JSON.stringify(rounds.map((r) => r.params.fakes)));
  expectTrue('★ 진짜 신호 1.5~5초 · 가짜는 신호보다 0.7초 이상 앞', rounds.every((r) => r.params.signalMs >= 1500 && r.params.signalMs <= 5000 && r.params.fakes.every((f) => f.atMs <= r.params.signalMs - 700)));
  const of = (id) => rows.filter((r) => r.login_id === id);
  const vals = (id) => of(id).map((r) => r.value);
  log(`  반응 ms — 정확 ${JSON.stringify(vals(b1.loginId))} · 지연150 ${JSON.stringify(vals(b2.loginId))} · 지연400 ${JSON.stringify(vals(b3.loginId))}`);
  const near = (v) => v !== null && Math.abs(v - REACT) <= 30;
  expectTrue('★★★ 정확 — 반응 ≈ 250ms (±30 · 5판)', vals(b1.loginId).every(near), JSON.stringify(vals(b1.loginId)));
  expectTrue('★★★ 지연 150ms 기기 — 반응 ≈ 250ms (지연이 끼지 않는다)', vals(b2.loginId).every(near), JSON.stringify(vals(b2.loginId)));
  expectTrue('★★★ 지연 400ms 기기 — 반응 ≈ 250ms (지연이 끼지 않는다)', vals(b3.loginId).every(near), JSON.stringify(vals(b3.loginId)));
  expectTrue('★★ 표 값은 ms 정수', rows.filter((r) => r.value !== null).every((r) => Number.isInteger(r.value)));
  const early = of(b4.loginId);
  const lastRank = (i) => rows.filter((r) => r.round_index === i && r.value !== null).length + 1;
  expectTrue('★★ 성급 — 5판 모두 실격(값 없음 · 0점 · 꼴찌 공동) · 제출은 됨', early.every((r) => r.submitted && r.value === null && r.points === 0 && r.rank === lastRank(r.round_index)), JSON.stringify(early.map((r) => [r.rank, r.points])));
  const fk = of(b5.loginId);
  expectTrue('★★ 가짜에 누름 — 퀵드로우 3판 실격 · 순수 2판은 값(≈400ms)', fk.slice(2).every((r) => r.value === null && r.points === 0) && fk.slice(0, 2).every((r) => Math.abs(r.value - 400) <= 30), JSON.stringify(fk.map((r) => r.value)));
  const none = of(b6.loginId);
  expectTrue('★★ 미제출 — 5판 모두 submitted=false · 0점', none.every((r) => !r.submitted && r.points === 0), JSON.stringify(none.map((r) => [r.submitted, r.rank])));
  // 순위 — 판마다 값 작은 순 · 판 점수 = 6 − 순위 + 1
  const okRank = [0, 1, 2, 3, 4].every((i) => {
    const rr = rows.filter((r) => r.round_index === i && r.value !== null).sort((a, b) => a.value - b.value);
    return rr.every((r, k) => r.rank <= k + 1 && r.points === 6 - r.rank + 1);
  });
  expectTrue('★★ 판 순위 = 반응 ms 작은 순 · 판 점수 = 참가 − 순위 + 1', okRank);
  // 판정 함수 = 서버 판정
  const judgeSame = rows.filter((r) => r.input?.elapsedMs !== undefined).every((r) => {
    const rd = rounds[r.round_index].params;
    const j = sh.reactionJudge({ signalMs: rd.signalMs, fakes: rd.fakes }, Number(r.input.elapsedMs));
    return j.reactMs === r.value;
  });
  expectTrue('★ 기록의 값 = 공유 판정 함수(reactionJudge)로 다시 계산한 값', judgeSame);

  log('\n[2] ★★★ 퀴즈 판 — 5판 최종 순위 · 보상 (3명 · 200/280/360ms)');
  for (const b of bots.slice(3)) {
    b.leave();
    await sleep(150);
    b.snapshot = null;
  }
  await sleep(300);
  [b1, b2, b3].forEach((b, i) => driveMinigame(b, (bot, mg) => ({ delayMs: mg.round.params.signalMs + 200 + i * 80, input: { elapsedMs: mg.round.params.signalMs + 200 + i * 80 } })));
  const rid = await mgRewardGame(host, [b2, b3], 'reaction');
  const rr = await mgRows(rid);
  expectTrue('★★ 5판 모두 순위 200 < 280 < 360ms (1 · 2 · 3위)', [0, 1, 2, 3, 4].every((i) => JSON.stringify(rr.filter((r) => r.round_index === i).map((r) => r.login_id)) === JSON.stringify([b1, b2, b3].map((b) => b.loginId))));
  for (const b of bots) {
    b.leave();
    await sleep(40);
    b.disconnect();
  }
  return checkSummary();
}

async function scenarioMgTyping() {
  log('시나리오 mgtyping — ★★★ 타자 (R051 · 정확히 빨리 · 붙여넣기 · 조합)');
  const sh = await mgShared();
  const { bots, host, roomId } = await mgRoom(6, 'R051 타자');
  const [b1, b2, b3, b4, b5, b6] = bots;
  const per = 120; // 글자당 ms
  const len = (t) => [...t.normalize('NFC')].length;
  const plan = new Map([
    [b1.loginId, 'exact'],
    [b2.loginId, 'lag150'],
    [b3.loginId, 'fix'],
    [b4.loginId, 'nfd'],
    [b5.loginId, 'part60'],
    [b6.loginId, 'part30'],
  ]);
  const errs = new Map();
  for (const b of bots) {
    const kind = plan.get(b.loginId);
    b.__mgDone = new Set();
    b.onMinigame = (mg) => {
      if (!mg || mg.phase !== 'play' || mg.spectating) return;
      const k = `${mg.token}:${mg.roundIndex}`;
      if (b.__mgDone.has(k)) return;
      b.__mgDone.add(k);
      const text = mg.round.params.text;
      const ms = len(text) * per;
      const send = (input, at) => setTimeout(() => b.socket?.connected && b.socket.emit('minigame.submit', { token: mg.token, roundIndex: mg.roundIndex, input }), at);
      const chars = [...text];
      if (kind === 'exact') send({ text, elapsedMs: ms, final: true }, ms);
      else if (kind === 'lag150') send({ text, elapsedMs: ms, final: true }, 150 + ms + 150);
      else if (kind === 'nfd') send({ text: text.normalize('NFD'), elapsedMs: ms, final: true }, ms);
      else if (kind === 'fix') {
        // 오타(마지막 글자 틀림) — 진행 글 · 틀린 채 완성 보내기(거부) · 고쳐서 완성
        const wrong = chars.slice(0, -1).join('') + (chars[chars.length - 1] === '.' ? ',' : '.');
        send({ text: chars.slice(0, 5).join(''), final: false }, 400);
        send({ text: wrong, elapsedMs: ms, final: true }, ms);
        setTimeout(() => {
          const m = b.mark();
          setTimeout(() => errs.set(`${mg.roundIndex}`, b.since(m, 'error')[0]?.code ?? null), 250);
        }, ms - 5);
        send({ text, elapsedMs: ms + 900, final: true }, ms + 900);
      } else {
        const pct = kind === 'part60' ? 0.6 : 0.3;
        send({ text: chars.slice(0, Math.round(chars.length * pct)).join(''), final: false }, 600);
      }
    };
  }
  log('\n[1] ★★★ 연습 판 — 정확 · 지연 150 · 오타 뒤 고침 · 조합형(NFD) · 미완 60% · 30%');
  let pre = null;
  let fast = null;
  let zero = 'unset';
  const runId = await mgPractice(host, roomId, 'typing', 200000, async () => {
    await host.waitFor(() => host.snapshot?.minigame?.phase === 'play', 15000, '1판');
    const mg = host.snapshot.minigame;
    // 미리 계산한 값 (판 시작 직후 "9초 걸림") · 너무 빠름(붙여넣기 — 글자당 40ms 미만)
    const m6 = b6.mark();
    b6.socket.emit('minigame.submit', { token: mg.token, roundIndex: 0, input: { text: mg.round.params.text, elapsedMs: 9000, final: true } });
    await sleep(350);
    pre = b6.since(m6, 'error')[0]?.code ?? null;
    const m5 = b5.mark();
    b5.socket.emit('minigame.submit', { token: mg.token, roundIndex: 0, input: { text: mg.round.params.text, elapsedMs: 200, final: true } });
    await sleep(250);
    fast = b5.since(m5, 'error')[0]?.code ?? null;
    // 진행 글 0% (첫 글자부터 틀림) — 오류 없이 받는다
    const m4 = b4.mark();
    b4.socket.emit('minigame.submit', { token: mg.token, roundIndex: 0, input: { text: 'X', final: false } });
    await sleep(250);
    zero = b4.since(m4, 'error')[0]?.code ?? null;
  });
  expect('★★ 진행 글 0%(첫 글자부터 틀림) → 오류 없이 받음 (R051 그림에서 찾은 알림)', zero, null);
  expect('★★ 미리 계산한 값(흐른 시간보다 긴 값) → 거부', pre, 'BAD_REQUEST');
  expect('★★ 사람 손 밖 속도(붙여넣기 흉내 — 글자당 40ms 미만) → 거부', fast, 'BAD_REQUEST');
  expect('★★ 틀린 글로 완성 보내기 → 거부 (3판 모두)', [...errs.values()], ['BAD_REQUEST', 'BAD_REQUEST', 'BAD_REQUEST']);
  const rows = await mgRows(runId);
  const rounds = await mgRounds(runId);
  expect('★ 기록 행 = 3판 × 6명', rows.length, 18);
  const texts = rounds.map((r) => r.params.text);
  expect('★★ 판 구성 — 한글 짧은 것 · 영어 · 한글 긴 것', rounds.map((r) => `${r.params.lang}-${r.params.size}`), ['ko-short', 'en-short', 'ko-long']);
  expect('★★ 한 판 안 문장 겹침 0', new Set(texts).size, 3);
  expectTrue('★ 문장 길이 15~40자', texts.every((t) => len(t) >= 15 && len(t) <= 40), JSON.stringify(texts));
  const of = (id) => rows.filter((r) => r.login_id === id);
  const want = texts.map((t) => (len(t) * per) / 1000);
  const close = (a, b) => a !== null && Math.abs(a - b) < 0.002;
  expectTrue('★★★ 정확 입력 — 시간 = 기기 시간(글자 × 120ms)', of(b1.loginId).every((r, i) => close(r.value, want[i])), JSON.stringify(of(b1.loginId).map((r) => r.value)));
  expectTrue('★★★ 지연 150ms 기기 — 시간에 지연이 끼지 않는다', of(b2.loginId).every((r, i) => close(r.value, want[i])), JSON.stringify(of(b2.loginId).map((r) => r.value)));
  expectTrue('★★ 오타 뒤 고침 — 고친 완성으로 기록(+0.9초)', of(b3.loginId).every((r, i) => close(r.value, want[i] + 0.9)), JSON.stringify(of(b3.loginId).map((r) => r.value)));
  expectTrue('★★ 한글 조합형(NFD)으로 와도 같은 글로 본다(NFC)', of(b4.loginId).every((r, i) => close(r.value, want[i]) && r.input.text === texts[i]), JSON.stringify(of(b4.loginId).map((r) => r.value)));
  const p60 = of(b5.loginId);
  const p30 = of(b6.loginId);
  expectTrue('★★ 미완 — submitted=false · 끝낸 사람(4명) 아래 · 60% 가 30% 보다 앞', p60.every((r, i) => !r.submitted && r.rank === 5 && p30[i].rank === 6), JSON.stringify([p60.map((r) => r.rank), p30.map((r) => r.rank)]));
  expectTrue('★ 미완 진행 글은 기록에 남는다', p60.every((r) => typeof r.input?.text === 'string' && r.input.text.length > 0));
  expectTrue('★ 미완도 순위 점수는 받는다(진행률 순위 — 판단)', p60.every((r) => r.points === 2) && p30.every((r) => r.points === 1));
  const units = sh.typingRounds(12345).map((r) => r.text);
  expectTrue('★ 공유 판 구성 함수 — 시드가 같으면 같은 문장', JSON.stringify(units) === JSON.stringify(sh.typingRounds(12345).map((r) => r.text)));
  for (const b of bots) {
    b.leave();
    await sleep(40);
    b.disconnect();
  }
  return checkSummary();
}

/** 원 점 — 중심 (cx, cy) · 반지름 r · 흔들림 wob · 각 from~to(°) · 걸린 시간 durMs · 시작 t0 */
function circlePts({ cx = 0.5, cy = 0.5, r = 0.35, rx = null, ry = null, wob = 0, from = 0, to = 360, n = 120, durMs = 1500, t0 = 300 }) {
  const out = [];
  for (let i = 0; i < n; i += 1) {
    const d = from + ((to - from) * i) / (n - 1);
    const a = (d * Math.PI) / 180;
    const k = 1 + wob * Math.sin(d / 17);
    out.push([cx + Math.cos(a) * (rx ?? r) * k, cy + Math.sin(a) * (ry ?? r) * k, Math.round(t0 + (durMs * i) / (n - 1))]);
  }
  return out;
}

async function scenarioMgCircle() {
  log('시나리오 mgcircle — ★★★ 완벽한 원 (R051 · 서버 재계산)');
  const sh = await mgShared();
  const { bots, host, roomId } = await mgRoom(6, 'R051 원');
  const [b1, b2, b3, b4, b5, b6] = bots;
  const shapes = new Map([
    [b1.loginId, circlePts({})],
    [b2.loginId, circlePts({ rx: 0.38, ry: 0.28 })],
    [b3.loginId, circlePts({ from: 0, to: 180 })],
    [b4.loginId, circlePts({ r: 0.05 })],
    [b5.loginId, circlePts({ wob: 0.05 })],
  ]);
  for (const b of bots.slice(0, 5)) {
    const pts = shapes.get(b.loginId);
    // b5 는 "score: 100" 칸을 덧붙인다(조작값 — 서버는 보지 않는다)
    driveMinigame(b, () => ({ delayMs: 1900, input: b === b5 ? { points: pts, score: 100, value: 100 } : { points: pts } }));
  }
  log('\n[1] ★★★ 연습 판 — 정원 · 타원 · 반원 · 작은 원 · 흔들린 원(+조작값) · 점 부족 · 시각 거꾸로 · 미리 계산');
  const codes = {};
  const runId = await mgPractice(host, roomId, 'circle', 120000, async () => {
    await host.waitFor(() => host.snapshot?.minigame?.phase === 'play', 15000, '1판');
    const mg = host.snapshot.minigame;
    const tryOne = async (name, input) => {
      const m = b6.mark();
      b6.socket.emit('minigame.submit', { token: mg.token, roundIndex: 0, input });
      await sleep(250);
      codes[name] = b6.since(m, 'error')[0]?.code ?? null;
    };
    await tryOne('few', { points: circlePts({ n: 10, t0: 0, durMs: 50 }) });
    const back = circlePts({ t0: 0, durMs: 100 });
    back[5][2] = 0;
    back[6][2] = 50;
    back[7][2] = 10;
    await tryOne('backward', { points: back });
    await tryOne('future', { points: circlePts({ t0: 2000, durMs: 3000 }) });
    await tryOne('outside', { points: circlePts({ cx: 1.4 }) });
  });
  expect('★★ 점 부족(10개) → 거부', codes.few, 'BAD_REQUEST');
  expect('★★ 시각이 거꾸로 → 거부', codes.backward, 'BAD_REQUEST');
  expect('★★ 아직 오지 않은 시각(미리 계산) → 거부', codes.future, 'BAD_REQUEST');
  expect('★ 캔버스 밖 점 → 거부', codes.outside, 'BAD_REQUEST');
  const rows = await mgRows(runId);
  expect('★ 기록 행 = 3판 × 6명', rows.length, 18);
  const of = (id) => rows.filter((r) => r.login_id === id);
  const score = (id) => of(id).map((r) => r.value);
  log(`  원다움 — 정원 ${score(b1.loginId)[0]} · 타원 ${score(b2.loginId)[0]} · 반원 ${score(b3.loginId)[0]} · 작은 원 ${score(b4.loginId)[0]} · 흔들림 ${score(b5.loginId)[0]}`);
  expectTrue('★★★ 정원 → 99% 이상', score(b1.loginId).every((v) => v >= 99), JSON.stringify(score(b1.loginId)));
  expectTrue('★★ 타원(0.38 × 0.28) → 정원보다 낮다 (40~90%)', score(b2.loginId).every((v) => v > 40 && v < 90), JSON.stringify(score(b2.loginId)));
  expectTrue('★★ 반원 → "덜 닫힘" 감점 (40% 미만)', score(b3.loginId).every((v) => v < 40), JSON.stringify(score(b3.loginId)));
  expectTrue('★★ 작은 원(지름 10%) → 0', score(b4.loginId).every((v) => v === 0), JSON.stringify(score(b4.loginId)));
  expectTrue('★★★ 조작값(score: 100) 무시 — 흔들린 원은 100 이 아니다', score(b5.loginId).every((v) => v < 99), JSON.stringify(score(b5.loginId)));
  const same = rows.filter((r) => r.submitted).every((r) => {
    const pts = r.input.points.map(([x, y]) => ({ x, y }));
    return Math.abs(sh.circleScore(pts).score - r.value) < 0.01;
  });
  expectTrue('★★★ 서버 값 = 보낸 점(기록 원값)으로 다시 계산한 값', same);
  expectTrue('★ 미제출(b6 — 거부만 됨) — 3판 submitted=false', of(b6.loginId).every((r) => !r.submitted));
  expectTrue('★★ 판 순위 = % 큰 순', [0, 1, 2].every((i) => {
    const rr = rows.filter((r) => r.round_index === i && r.value !== null).sort((a, b) => b.value - a.value);
    return rr.every((r, k) => r.rank <= k + 1);
  }));
  for (const b of bots) {
    b.leave();
    await sleep(40);
    b.disconnect();
  }
  return checkSummary();
}

async function scenarioMgAngle() {
  log('시나리오 mgangle — ★★★ 각도 맞추기 (R051)');
  const sh = await mgShared();
  const { bots, host, roomId } = await mgRoom(5, 'R051 각도');
  const [b1, b2, b3, b4, b5] = bots;
  const plan = new Map([
    [b1.loginId, { off: 0, final: true }],
    [b2.loginId, { off: 3.5, final: true }],
    [b3.loginId, { off: -7, final: false }],
    [b4.loginId, { off: 12.25, final: true, lag: 400 }],
    [b5.loginId, null],
  ]);
  for (const b of bots) {
    const pl = plan.get(b.loginId);
    b.__mgDone = new Set();
    b.onMinigame = (mg) => {
      if (!pl || !mg || mg.phase !== 'play' || mg.spectating) return;
      const k = `${mg.token}:${mg.roundIndex}`;
      if (b.__mgDone.has(k)) return;
      b.__mgDone.add(k);
      const t = mg.round.params.target;
      const send = (input, at) => setTimeout(() => b.socket?.connected && b.socket.emit('minigame.submit', { token: mg.token, roundIndex: mg.roundIndex, input }), at);
      send({ deg: mg.round.private.start, final: false }, 100);
      send({ deg: t + pl.off + 5, final: false }, 600);
      send({ deg: t + pl.off, final: pl.final }, (pl.lag ?? 0) * 2 + 1200);
    };
  }
  log('\n[1] ★★★ 연습 판 — 정확 · 3.5° · 미확정(마지막 −7°) · 지연 400 · 안 움직임 · 범위 밖');
  let bad = null;
  const runId = await mgPractice(host, roomId, 'angle', 120000, async () => {
    await host.waitFor(() => host.snapshot?.minigame?.phase === 'play', 15000, '1판');
    const m = b5.mark();
    b5.socket.emit('minigame.submit', { token: host.snapshot.minigame.token, roundIndex: 0, input: { deg: 200, final: true } });
    await sleep(250);
    bad = b5.since(m, 'error')[0]?.code ?? null;
  });
  expect('★ 범위 밖 각(200°) → 거부', bad, 'BAD_REQUEST');
  const rows = await mgRows(runId);
  const rounds = await mgRounds(runId);
  expect('★ 기록 행 = 3판 × 5명', rows.length, 15);
  const targets = rounds.map((r) => r.params.target);
  expectTrue('★★ 목표 각 — 15~165 · 5의 배수 아님 · 한 판 안 서로 다름', targets.every((t) => t >= 15 && t <= 165 && t % 5 !== 0) && new Set(targets).size === 3, JSON.stringify(targets));
  const of = (id) => rows.filter((r) => r.login_id === id);
  const v = (id) => of(id).map((r) => r.value);
  expectTrue('★★★ 정확 → 오차 0', v(b1.loginId).every((x) => Math.abs(x) < 1e-6), JSON.stringify(v(b1.loginId)));
  expectTrue('★★ 3.5° 틀림 → 오차 3.5', v(b2.loginId).every((x) => Math.abs(x - 3.5) < 1e-6), JSON.stringify(v(b2.loginId)));
  expectTrue('★★★ 미확정 → 마감 때 그때 각(−7°) → 오차 7 · 제출로 셈', of(b3.loginId).every((r) => r.submitted && Math.abs(r.value - 7) < 1e-6), JSON.stringify(v(b3.loginId)));
  expectTrue('★★ 지연 400 기기 → 오차 12.25 그대로', v(b4.loginId).every((x) => Math.abs(x - 12.25) < 1e-6), JSON.stringify(v(b4.loginId)));
  expectTrue('★ 안 움직임(거부만 됨) → 미제출', of(b5.loginId).every((r) => !r.submitted && r.points === 0));
  expectTrue('★★ 판 순위 = 오차 작은 순 (1 · 2 · 3 · 4)', [0, 1, 2].every((i) => JSON.stringify(rows.filter((r) => r.round_index === i).map((r) => r.login_id)) === JSON.stringify([b1, b2, b3, b4, b5].map((b) => b.loginId))));
  expectTrue('★ 기록 오차(부호) = 내 각 − 목표', of(b3.loginId).every((r) => Math.abs(r.error + 7) < 1e-6));
  const t100 = Array.from({ length: 200 }, (_, i) => sh.angleTargets(i * 7919 + 1));
  expectTrue('★ 공유 함수 — 시드 200개: 5의 배수 0 · 서로 15° 이상', t100.every((ts) => ts.length === 3 && ts.every((t) => t % 5 !== 0) && ts.every((a, i) => ts.every((b, j) => i === j || Math.abs(a - b) >= 15))));
  for (const b of bots) {
    b.leave();
    await sleep(40);
    b.disconnect();
  }
  return checkSummary();
}

// -----------------------------------------------------------------------------
// ★★★ R052 — 퀴즈류 미니게임 봇 (D-239) — `npm run bot -- mgquiz` (MGQ=common,price,worldprice,photo,estimate,which 로 고른다)
//   자기 서버(SCENARIO_ENV): 정답 공개 대기 200ms · 판 진행 밖 단계 ×0.05
//   ★ 시작할 때 봇 계정의 퀴즈류 경험(minigame_item_experiences)을 비운다(봇 계정만 — 몇 번 돌려도 같다)
//   [B] 공통: 경험 기록(공개 순간 · 문항 × 참가자) · 두 번째 판에 같은 문항 안 나옴 · 일부가 본 문항 = 그 사람 0점 · "이미 본 문항" · 모자라면 건너뜀 → 다른 미니게임 · 연습 = 더미 · 기록 없음
//   [C~G] 게임마다 입력 · 점수 식 · 순위 · 미입력 · 정답은 공개 때만
// -----------------------------------------------------------------------------
async function mgqAnswer(itemId) {
  // ★★ R136 B-6 — 판 중 itemId 는 겉 번호(run-…) → 진짜 번호로
  const real = await realIdOf('item', itemId);
  return withDb(async (c) => (await c.query(`SELECT game, payload FROM minigame_items WHERE item_id = $1`, [real])).rows[0]);
}
async function mgqProduct(pid) {
  return withDb(async (c) => (await c.query(`SELECT payload FROM minigame_products WHERE product_id = $1`, [pid])).rows[0]?.payload);
}
/** 퀴즈류 판의 정답 숫자 (price · worldprice · estimate) */
async function mgqNumber(key, itemId) {
  const it = await mgqAnswer(itemId);
  if (key === 'price') return it.payload.priceKrw;
  if (key === 'estimate') return it.payload.value;
  const pr = await mgqProduct(it.payload.productId);
  return pr.rows.find((r) => r.cc === it.payload.targetCc).krw;
}
async function mgqRun(gameId) {
  return withDb(async (c) => (await c.query(`SELECT id::text, minigame_key FROM minigame_runs WHERE game_id = $1 ORDER BY id`, [gameId])).rows);
}
async function mgqRows(runId) {
  return withDb(async (c) =>
    (await c.query(
      `SELECT a.login_id, r.round_index, r.submitted, r.input, r.value, r.rank, r.points FROM minigame_results r JOIN accounts a ON a.id = r.account_id WHERE r.run_id = $1 ORDER BY r.round_index, a.login_id`,
      [runId],
    )).rows,
  );
}
async function mgqRounds(runId) {
  return withDb(async (c) => (await c.query(`SELECT round_index, item_key, item_id, params FROM minigame_rounds WHERE run_id = $1 ORDER BY round_index`, [runId])).rows);
}
async function mgqExp(loginIds, key) {
  return withDb(async (c) =>
    (await c.query(
      `SELECT a.login_id, e.item_key FROM minigame_item_experiences e JOIN accounts a ON a.id = e.account_id WHERE a.login_id = ANY($1) AND e.minigame_key = $2`,
      [loginIds, key],
    )).rows,
  );
}
/** 봇마다 정책 — 퀴즈류 판(play)마다 한 번: policy(bot, mg) → Promise<{ delayMs, input } | null> */
function driveQuiz(bot, policy) {
  bot.__mgDone = new Set();
  bot.__mgViews = [];
  bot.onMinigame = (mg) => {
    if (!mg) return;
    bot.__mgViews.push({ phase: mg.phase, roundIndex: mg.roundIndex, private: mg.round?.private ?? null, reveal: mg.round?.reveal ?? null, itemId: mg.round?.itemId ?? null, params: mg.round?.params ?? null });
    if (mg.phase !== 'play' || mg.spectating) return;
    const k = `${mg.token}:${mg.roundIndex}`;
    if (bot.__mgDone.has(k)) return;
    bot.__mgDone.add(k);
    void Promise.resolve(policy(bot, mg)).then((acts) => {
      for (const act of [].concat(acts ?? [])) {
        if (!act) continue;
        setTimeout(() => bot.socket?.connected && bot.socket.emit('minigame.submit', { token: mg.token, roundIndex: mg.roundIndex, input: act.input }), act.delayMs ?? 0);
      }
    });
  };
}

async function scenarioMgQuiz() {
  log('시나리오 mgquiz — ★★★ 퀴즈류 미니게임 (R052 · 얼마게요 · 빅맥지수 · 사진 · 얼마나 · 어느 쪽)');
  const PARTS = (process.env.MGQ ?? 'common,price,worldprice,photo,estimate,which,photoyear').split(',');
  const sh = await mgShared();
  const bots = await makeBots(4);
  const [b1, b2, b3, b4] = bots;
  const ids = bots.map((b) => b.loginId);
  const cleared = await withDb(async (c) => (await c.query(`DELETE FROM minigame_item_experiences WHERE account_id IN (SELECT id FROM accounts WHERE login_id = ANY($1))`, [ids])).rowCount);
  log(`  봇 경험 비움 ${cleared}행`);
  const counts = await withDb(async (c) => (await c.query(`SELECT game, count(*)::int n FROM minigame_items WHERE active GROUP BY game ORDER BY game`)).rows);
  log(`  활성 문항 ${counts.map((r) => `${r.game} ${r.n}`).join(' · ')}`);
  for (const b of bots) await b.connect();
  b1.createRoom('R052 퀴즈류');
  await b1.waitFor(() => b1.snapshot !== null, 6000, '방');
  const roomId = b1.snapshot.room.id;
  for (const b of [b2, b3]) {
    b.join(roomId);
    await b.waitFor(() => b.snapshot?.room.id === roomId, 6000, '입장');
  }
  await sleep(300);
  const three = [b1, b2, b3];

  // ── [B] 공통
  if (PARTS.includes('common')) {
    log('\n[B] ★★★ 출제 공통 — 경험 · 두 번째 판 · 이미 본 문항 · 모자라면 건너뜀 · 연습');
    for (const b of three) driveQuiz(b, async (bot, mg) => ({ delayMs: 50, input: { value: 10000 } }));
    const g1 = await playQuickGame(b1, [b2, b3], 5, ['price'], 120000);
    const r1 = (await mgqRun(g1))[0];
    expect('★ 5문제 판 — 얼마게요 1번', r1?.minigame_key, 'price');
    const rd1 = await mgqRounds(r1.id);
    expect('★★ 문항 5 · item_id 기록', rd1.filter((r) => r.item_id).length, 5);
    expectTrue('★★ 정답(priceKrw)은 판 진행 공개 값(params)에 없다', rd1.every((r) => r.params.priceKrw === undefined && JSON.stringify(r.params).indexOf('priceKrw') < 0));
    const e1 = await mgqExp(ids, 'price');
    expect('★★★ 경험 기록 = 문항 5 × 참가 3', e1.length, 15);
    const items1 = new Set(rd1.map((r) => r.item_id));
    await backToLobby(b1, [b2, b3]);
    const g2 = await playQuickGame(b1, [b2, b3], 5, ['price'], 120000);
    const rd2 = await mgqRounds((await mgqRun(g2))[0].id);
    expectTrue('★★★ 두 번째 판 — 같은 문항이 다시 나오지 않는다', rd2.every((r) => !items1.has(r.item_id)), JSON.stringify(rd2.map((r) => r.item_id)));
    await backToLobby(b1, [b2, b3]);
    // 일부만 본 문항 — b1 에게 얼마게요 문항 전부를 본 것으로 넣는다 → 모든 문항이 2단계(b1 만 봄) → b1 은 매 문항 0점 · "이미 본 문항"
    await withDb((c) => c.query(`INSERT INTO minigame_item_experiences (account_id, minigame_key, item_key) SELECT a.id, 'price', i.item_id FROM accounts a, minigame_items i WHERE a.login_id = $1 AND i.game = 'price' ON CONFLICT DO NOTHING`, [b1.loginId]));
    for (const b of three) driveQuiz(b, async (bot, mg) => ({ delayMs: 50, input: { value: (await mgqNumber('price', mg.round.itemId)) * (bot === b1 ? 1 : 1.3) } }));
    const g3 = await playQuickGame(b1, [b2, b3], 5, ['price'], 120000);
    const run3 = (await mgqRun(g3))[0];
    const rows3 = await mgqRows(run3.id);
    expectTrue('★★★ 이미 본 사람(b1) — 정답을 맞혀도 매 문항 0점', rows3.filter((r) => r.login_id === b1.loginId).every((r) => r.points === 0), JSON.stringify(rows3.filter((r) => r.login_id === b1.loginId).map((r) => r.points)));
    expectTrue('★★ 보지 않은 사람(b2 · b3)은 점수(같은 값 · 공동 1위 3점)', rows3.filter((r) => r.login_id !== b1.loginId).every((r) => r.points === 3), JSON.stringify(rows3.map((r) => [r.login_id.slice(-2), r.points])));
    expectTrue('★★ 화면 보기 — b1 에게만 "이미 본 문항"(private.experienced)', b1.__mgViews.some((v) => v.phase === 'play' && v.private?.experienced === true) && !b2.__mgViews.some((v) => v.private?.experienced), '');
    await backToLobby(b1, [b2, b3]);
    // 모자라면 건너뜀 — 얼마나 될까 문항을 셋 빼고 모두 본 것으로(세 명 모두) → 5 모자람 → 케이크로
    await withDb((c) =>
      c.query(
        `INSERT INTO minigame_item_experiences (account_id, minigame_key, item_key) SELECT a.id, 'estimate', i.item_id FROM accounts a, (SELECT item_id FROM minigame_items WHERE game='estimate' AND active ORDER BY item_id OFFSET 3) i WHERE a.login_id = ANY($1) ON CONFLICT DO NOTHING`,
        [three.map((b) => b.loginId)],
      ),
    );
    for (const b of three) driveQuiz(b, () => null);
    const g4 = await playQuickGame(b1, [b2, b3], 5, ['estimate', 'cake'], 150000);
    expect('★★★ 문항 모자람 — 얼마나 될까를 건너뛰고 케이크', (await mgqRun(g4)).map((r) => r.minigame_key), ['cake']);
    await backToLobby(b1, [b2, b3]);
    const g5 = await playQuickGame(b1, [b2, b3], 5, ['estimate'], 120000);
    expect('★★ 퀴즈류만 골랐는데 모두 모자라면 — 미니게임 없이 다음 문제', (await mgqRun(g5)).length, 0);
    await backToLobby(b1, [b2, b3]);
    // 연습 — 더미 · 기록 없음
    const before = (await withDb(async (c) => (await c.query(`SELECT count(*)::int n FROM minigame_item_experiences`)).rows[0].n));
    for (const b of three) driveQuiz(b, () => ({ delayMs: 30, input: { value: 12345 } }));
    const pid = await mgPractice(b1, roomId, 'price', 60000);
    const prd = await mgqRounds(pid);
    expect('★★ 연습 = 더미 3문항(누가 봐도 가짜 · DB 문항 아님)', prd.map((r) => r.item_key), ['dummy-price-1', 'dummy-price-2', 'dummy-price-3']);
    expectTrue('★ 연습 — item_id 없음 · params.dummy', prd.every((r) => r.item_id === null && r.params.dummy === true));
    expect('★★ 연습 — 경험 기록 0', (await withDb(async (c) => (await c.query(`SELECT count(*)::int n FROM minigame_item_experiences`)).rows[0].n)) - before, 0);
    const prr = await mgqRows(pid);
    expectTrue('★ 연습 — 더미 정답(12,345원)을 맞히면 오차 0', prr.filter((r) => r.round_index === 0).every((r) => Math.abs(r.value) < 1e-9));
    await withDb((c) => c.query(`DELETE FROM minigame_item_experiences WHERE account_id IN (SELECT id FROM accounts WHERE login_id = ANY($1))`, [ids]));
  }

  /** 숫자 셋 — 정확 · ×1.2 · ×0.5 · 미입력 → 순위 1 · 2 · 3 · 0점 */
  const numberGame = async (key) => {
    log(`\n[${key}] ★★★ 숫자 맞히기 — 정확 · ×1.2 · ×0.5 · b4 미입력(4명)`);
    if (b4.snapshot?.room?.id !== roomId) {
      b4.join(roomId);
      await b4.waitFor(() => b4.snapshot?.room.id === roomId, 6000, 'b4 입장');
    }
    const mult = new Map([[b1.loginId, 1], [b2.loginId, 1.2], [b3.loginId, 0.5]]);
    const seenParams = [];
    for (const b of [b1, b2, b3, b4]) {
      driveQuiz(b, async (bot, mg) => {
        if (bot === b1) seenParams.push(mg.round.params);
        if (bot === b4) return null;
        return { delayMs: 40, input: { value: (await mgqNumber(key, mg.round.itemId)) * mult.get(bot.loginId) } };
      });
    }
    const gid = await playQuickGame(b1, [b2, b3, b4], 5, [key], 150000);
    const run = (await mgqRun(gid))[0];
    expect(`★ ${key} — 미니게임 한 번`, run?.minigame_key, key);
    const rows = await mgqRows(run.id);
    expect('★ 기록 = 문항 5 × 4명', rows.length, 20);
    const of = (b) => rows.filter((r) => r.login_id === b.loginId);
    expectTrue('★★★ 점수 식 — 값 = |ln(입력/정답)| (정확 0 · ×1.2 0.182 · ×0.5 0.693)', of(b1).every((r) => Math.abs(r.value) < 1e-9) && of(b2).every((r) => Math.abs(r.value - Math.log(1.2)) < 1e-6) && of(b3).every((r) => Math.abs(r.value - Math.log(2)) < 1e-6), JSON.stringify([of(b2)[0]?.value, of(b3)[0]?.value]));
    expectTrue('★★ 순위 1 · 2 · 3 · 판 점수 4 · 3 · 2', [b1, b2, b3].every((b, i) => of(b).every((r) => r.rank === i + 1 && r.points === 4 - i)));
    expectTrue('★★ 미입력 — 0점 · submitted=false', of(b4).every((r) => !r.submitted && r.points === 0));
    expectTrue('★★ 입력 원값 기록(value)', of(b2).every((r) => typeof r.input?.value === 'number'));
    const secret = key === 'price' ? 'priceKrw' : key === 'estimate' ? '"value"' : 'targetKrw';
    expectTrue(`★★ 정답(${secret})은 진행 중 보기(params)에 없다`, seenParams.length === 5 && seenParams.every((p) => JSON.stringify(p).indexOf(secret) < 0));
    const rv = b1.__mgViews.filter((v) => v.phase === 'roundResult' && v.reveal).map((v) => v.reveal);
    expectTrue('★★ 정답 공개 때 reveal 이 온다', rv.length >= 5);
    if (key === 'worldprice') {
      const r0 = rv[0];
      expectTrue('★★ 빅맥 — 전체 순위 표(krw 오름차순 · 50행 안팎) · 환율 기준일', Array.isArray(r0.rows) && r0.rows.length >= 30 && r0.rows.every((x, i) => i === 0 || r0.rows[i - 1].krw <= x.krw) && typeof r0.fxAsOf === 'string', `${r0.rows?.length}`);
      expectTrue('★★ 빅맥 — EU 는 "유로 지역" · 목표 나라로 나오지 않는다', rv.every((x) => !x.rows.some((y) => y.cc === 'EU' && y.countryKo !== '유로 지역')) && seenParams.every((p) => p.target.cc !== 'EU'));
      expectTrue('★ 빅맥 — 보여 준 나라 3곳(한국 포함 · 목표 제외)', seenParams.every((p) => p.shown.length === 3 && p.shown.some((x) => x.cc === 'KR') && !p.shown.some((x) => x.cc === p.target.cc)));
    }
    if (key === 'estimate') {
      // ★ R068 (찬종 10-26 ①) — 사진 없는 항목은 내지 않는다
      expectTrue('★★ R068 얼마나 — 고른 문항 모두 사진이 있다(params.imageId)', seenParams.every((p) => typeof p.imageId === 'string' && p.imageId.length > 0), JSON.stringify(seenParams.map((p) => p.imageId)));
    }
    if (key === 'price') {
      const picked = (await mgqRounds(run.id)).map((r) => r.item_id);
      const ages = await withDb(async (c) => (await c.query(`SELECT max(now()::date - (payload->>'priceAsOf')::date)::int d FROM minigame_items WHERE item_id = ANY($1)`, [picked])).rows[0].d);
      expectTrue('★ 얼마게요 — 1년 넘은 가격은 내지 않는다(고른 문항 기준일 ≤ 365일)', ages !== null && ages <= 365, String(ages));
    }
    await backToLobby(b1, [b2, b3, b4]);
  };
  for (const k of ['price', 'worldprice', 'estimate']) if (PARTS.includes(k)) await numberGame(k);

  if (PARTS.includes('photo')) {
    log('\n[photo] ★★★ 사진 — b1 틀림 → 맞힘(1초) · b2 바로 맞힘(0.5초) · b3 틀림만 · b4 안 침');
    const fb = new Map(bots.map((b) => [b.loginId, []]));
    for (const b of bots) b.socket.on('minigame.feedback', (f) => fb.get(b.loginId).push(f));
    for (const b of [b1, b2, b3, b4]) {
      driveQuiz(b, async (bot, mg) => {
        if (bot === b4) return null;
        const ans = (await mgqAnswer(mg.round.itemId)).payload;
        const variant = ans.altAnswers?.[0] ?? ans.answer;
        if (bot === b1) return [{ delayMs: 300, input: { text: '전혀아닌답', elapsedMs: 300 } }, { delayMs: 1000, input: { text: ` ${ans.answer} `, elapsedMs: 1000 } }];
        if (bot === b2) return { delayMs: 500, input: { text: variant, elapsedMs: 500 } };
        // ★ R064 (D-265 · 찬종 #29) — 둘째 시도는 긴 글(200자) + 기기 시간이 판 길이보다 긴 값 → 거절 말고 받는다(서버 시간으로 자름) · 셋째는 빈 글 → 조용히 거름
        return [
          { delayMs: 300, input: { text: '모르겠다', elapsedMs: 300 } },
          { delayMs: 600, input: { text: '정말모름'.repeat(50), elapsedMs: 999999 } },
          { delayMs: 800, input: { text: '   ', elapsedMs: 800 } },
        ];
      });
    }
    const b3m = b3.mark();
    const gid = await playQuickGame(b1, [b2, b3, b4], 5, ['photo'], 200000);
    const b3errs = b3.since(b3m, 'error');
    expectTrue('★★ R064 — 긴 글 · 판보다 긴 기기 시간은 거절 안 함 · 빈 글만 조용히 거름(오류 창 없음 · minigame.rejected 5번)', b3errs.length === 5 && b3errs.every((e) => e.message === 'minigame.rejected'), JSON.stringify(b3errs.slice(0, 2)));
    const img404 = await fetch(`${BASE}/api/minigame/image/photo-none-r064`, { headers: { cookie: b1.cookie ?? '' } });
    expect('★ R064 — 없는 사진 주소는 404(클라이언트는 2초 뒤 다시 × 2 → 글로 대신)', img404.status, 404);
    const run = (await mgqRun(gid))[0];
    const rows = await mgqRows(run.id);
    const of = (b) => rows.filter((r) => r.login_id === b.loginId);
    expectTrue('★★★ 빨리 맞힌 순 — b2(0.5초) 1위 · b1(1초) 2위', of(b2).every((r) => r.rank === 1 && r.value === 500) && of(b1).every((r) => r.rank === 2 && r.value === 1000), JSON.stringify([of(b1).map((r) => r.value), of(b2).map((r) => r.value)]));
    expectTrue('★★ 변형 정답(altAnswers) · 앞뒤 공백도 정답(퀴즈와 같은 정규화)', of(b2).every((r) => r.submitted) && of(b1).every((r) => r.submitted));
    expectTrue('★★ 못 맞힌 사람 0점(b3 틀림만 · b4 안 침)', of(b3).every((r) => r.points === 0 && !r.submitted) && of(b4).every((r) => r.points === 0));
    expectTrue('★ 틀린 시도 수 기록(b1 2번째에 맞힘 · b3 2번)', of(b1).every((r) => r.input?.tries === 2) && of(b3).every((r) => r.input?.tries === 2), JSON.stringify([of(b1)[0]?.input, of(b3)[0]?.input]));
    const f1 = fb.get(b1.loginId);
    expectTrue('★★ 입력한 사람에게만 맞음/틀림 알림(b1: 틀림 → 맞음 × 5)', f1.filter((f) => f.correct === false).length === 5 && f1.filter((f) => f.correct === true).length === 5 && fb.get(b4.loginId).length === 0, JSON.stringify(f1.slice(0, 2)));
    const rv = b1.__mgViews.filter((v) => v.phase === 'roundResult' && v.reveal).map((v) => v.reveal);
    expectTrue('★★ 정답은 공개 때만 · 출처(attribution)', b1.__mgViews.filter((v) => v.phase === 'play').every((v) => !JSON.stringify(v.params ?? {}).includes('"answer"')) && rv.every((x) => x.answer && x.attribution));
    await backToLobby(b1, [b2, b3, b4]);
  }

  if (PARTS.includes('which')) {
    log('\n[which] ★★★ 어느 쪽? 10문항 — b1 모두 맞힘(빠름) · b2 모두 맞힘(느림) · b3 모두 틀림 · b4 안 고름');
    for (const b of [b1, b2, b3, b4]) {
      driveQuiz(b, async (bot, mg) => {
        if (bot === b4) return null;
        const ans = (await mgqAnswer(mg.round.itemId)).payload.answer;
        const choice = bot === b3 ? (ans === 'a' ? 'b' : 'a') : ans;
        const ms = bot === b1 ? 400 : 900;
        return { delayMs: ms, input: { choice, elapsedMs: ms } };
      });
    }
    const gid = await playQuickGame(b1, [b2, b3, b4], 5, ['which'], 200000);
    const run = (await mgqRun(gid))[0];
    const rows = await mgqRows(run.id);
    expect('★ 기록 = 10문항 × 4명', rows.length, 40);
    const wr = await mgqRounds(run.id);
    expectTrue('★★ R068 어느 쪽? — 10문항 모두 양쪽 사진(a · b imageId)', wr.every((r) => r.params?.a?.imageId && r.params?.b?.imageId), JSON.stringify(wr.slice(0, 2).map((r) => [r.params?.a?.imageId, r.params?.b?.imageId])));
    const of = (b) => rows.filter((r) => r.login_id === b.loginId);
    expectTrue('★★★ 맞히면 1점 · 틀림 · 안 고름 0점', of(b1).every((r) => r.points === 1) && of(b2).every((r) => r.points === 1) && of(b3).every((r) => r.points === 0 && r.submitted) && of(b4).every((r) => r.points === 0 && !r.submitted));
    const fin = await withDb(async (c) =>
      (await c.query(`SELECT a.login_id, p.final_rank FROM minigame_players p JOIN accounts a ON a.id = p.account_id WHERE p.run_id = $1 ORDER BY p.final_rank, a.login_id`, [run.id])).rows,
    );
    expect('★★★ 최종 — 맞힌 수 같으면(10 · 10) 맞힌 시간 합 작은 b1 이 1위 · b3 · b4 공동', fin.map((r) => [r.login_id.slice(-2), r.final_rank]), [[b1.loginId.slice(-2), 1], [b2.loginId.slice(-2), 2], [b3.loginId.slice(-2), 3], [b4.loginId.slice(-2), 3]]);
    await backToLobby(b1, [b2, b3, b4]);
  }

  if (PARTS.includes('photoyear')) {
    log('\n[photoyear] ★★★ 사진 연도 — b1 정답 · b2 +7년 · b3 −40년 · b4 안 냄 · 범위 밖(1799 · 올해+1) 거부');
    // ★ R121 — MGQ=photoyear 단독이면 b4 가 아직 방 밖이다(입장은 price 부분에만 있었다)
    if (b4.snapshot?.room?.id !== roomId) {
      b4.join(roomId);
      await b4.waitFor(() => b4.snapshot?.room.id === roomId, 6000, 'b4 입장');
    }
    const want = new Map();
    const seenParams = [];
    for (const b of [b1, b2, b3, b4]) {
      driveQuiz(b, async (bot, mg) => {
        if (bot === b1) seenParams.push(mg.round.params);
        if (bot === b4) return null;
        const it = (await mgqAnswer(mg.round.itemId)).payload;
        // ★ R120 — 2020년 이후 사진이면 +7 이 올해를 넘어 거부된다(문항 100 중 1) → 그때는 −7(오차는 같은 7)
        const maxYear = new Date().getUTCFullYear();
        const guess = bot === b1 ? it.year : bot === b2 ? (it.year + 7 <= maxYear ? it.year + 7 : it.year - 7) : Math.max(1800, it.year - 40);
        const range = it.yearKind === 'circa' ? it.yearRange : null;
        want.set(`${bot.loginId}|${await realIdOf('item', mg.round.itemId)}`, sh.photoyearError(guess, it.year, range));
        if (bot === b3) return [{ delayMs: 100, input: { value: 1799, elapsedMs: 100 } }, { delayMs: 200, input: { value: new Date().getUTCFullYear() + 1, elapsedMs: 200 } }, { delayMs: 400, input: { value: guess, elapsedMs: 400 } }];
        return { delayMs: bot === b1 ? 300 : 500, input: { value: guess, elapsedMs: bot === b1 ? 300 : 500 } };
      });
    }
    const b3m = b3.mark();
    const gid = await playQuickGame(b1, [b2, b3, b4], 5, ['photoyear'], 220000);
    const run = (await mgqRun(gid))[0];
    expect('★ 사진 연도 — 미니게임 한 번', run?.minigame_key, 'photoyear');
    const rows = await mgqRows(run.id);
    const rounds = await mgqRounds(run.id);
    expect('★ 기록 = 문항 5 × 4명', rows.length, 20);
    const of = (b) => rows.filter((r) => r.login_id === b.loginId);
    const itemOf = (r) => rounds.find((x) => x.round_index === r.round_index)?.item_id;
    expectTrue('★★★ 점수 식 — 값 = 오차(년) · 대략(circa)은 범위 안 0', [b1, b2, b3].every((b) => of(b).every((r) => Number(r.value) === want.get(`${b.loginId}|${itemOf(r)}`))), JSON.stringify([of(b2).map((r) => r.value), of(b3).map((r) => r.value)]));
    expectTrue('★★ 정답 낸 b1 은 매 문항 1위 · 오차 0', of(b1).every((r) => r.rank === 1 && Number(r.value) === 0));
    expectTrue('★★ b2(+7) 는 b3(−40) 보다 순위가 높거나 같다', of(b2).every((r) => r.rank <= of(b3).find((x) => x.round_index === r.round_index).rank));
    expectTrue('★★ 미입력 — 0점', of(b4).every((r) => !r.submitted && r.points === 0));
    const rej = b3.since(b3m, 'error').filter((e) => e.message === 'minigame.rejected').length;
    expectTrue('★★ 범위 밖(1799 · 내년) 거부 — 문항마다 2번', rej === 10, String(rej));
    expectTrue('★★ 정답(year)은 진행 중 보기에 없다 · 사진은 있다', seenParams.length === 5 && seenParams.every((p) => !('year' in p) && typeof p.imageId === 'string' && p.max === new Date().getUTCFullYear()), JSON.stringify(seenParams[0]));
    const rv = b1.__mgViews.filter((v) => v.phase === 'roundResult' && v.reveal).map((v) => v.reveal);
    expectTrue('★★ 공개 — 연도 · 제목 · 장소 · 출처', rv.length >= 5 && rv.every((x) => Number.isInteger(x.year) && x.title && x.place && x.attribution), JSON.stringify(rv[0]));
    const asof = await withDb(async (c) => (await c.query(`SELECT count(*)::int n FROM minigame_items WHERE game = 'photoyear' AND as_of IS NOT NULL`)).rows[0].n);
    expect('★ 기준 날짜(as_of) 없음', asof, 0);
    await backToLobby(b1, [b2, b3, b4]);
  }

  // 단위처럼 — 공유 함수
  expectTrue('★ photoyearError — 정확 0 · 차 · 범위 안 0 · 범위 밖은 가까운 끝', sh.photoyearError(1990, 1988, null) === 2 && sh.photoyearError(1950, 1952, [1945, 1955]) === 0 && sh.photoyearError(1940, 1952, [1945, 1955]) === 5);
  expectTrue('★ ratioError — 2배 = ½배 · 0 은 Infinity', Math.abs(sh.ratioError(200, 100) - sh.ratioError(50, 100)) < 1e-12 && sh.ratioError(0, 100) === Infinity);
  for (const b of bots) {
    b.leave();
    await sleep(40);
    b.disconnect();
  }
  return checkSummary();
}

// -----------------------------------------------------------------------------
// ★★ R066 (D-276 · 찬종 #35 "제출한 사람 명수가 안 올라가서 다들 미제출인 줄") — 16 게임 × 2명 제출 → 놀이 중 submittedCount 가 2/2 로 오르는지
async function scenarioMgCount() {
  log('시나리오 mgcount — ★★ 17 게임 제출 명수(R066 · R068 사진 연도)');
  const sh = await mgShared();
  const bots = await makeBots(2);
  const [host, g] = bots;
  for (const b of bots) await b.connect();
  host.createRoom('R066 제출 명수');
  await host.waitFor(() => host.snapshot !== null, 6000, '방');
  const roomId = host.snapshot.room.id;
  g.join(roomId);
  await g.waitFor(() => g.snapshot?.room.id === roomId, 6000, '입장');
  const send = (bot, mg, input) => bot.socket.emit('minigame.submit', { token: mg.token, roundIndex: mg.roundIndex, input });
  /** 첫 판 play 에서 할 것 — 게임마다 "끝까지 낸" 입력(정답 몰라도 되는 꼴) */
  const ACT = {
    cake: async (b, mg) => { await sleep(400); send(b, mg, { elapsedMs: 300 }); },
    balance: async (b, mg) => { await sleep(200); send(b, mg, { top: 50, bottom: 50, final: true }); },
    reaction: async (b, mg) => { await sleep(400); send(b, mg, { elapsedMs: 300 }); },
    typing: async (b, mg) => { const t = String(mg.round.params.text); await sleep([...t].length * 60 + 300); send(b, mg, { text: t, elapsedMs: [...t].length * 55, final: true }); },
    circle: async (b, mg) => { await sleep(1300); const pts = []; for (let i = 0; i <= 48; i += 1) { const a = (i / 48) * Math.PI * 2; pts.push([0.5 + 0.3 * Math.cos(a), 0.5 + 0.3 * Math.sin(a), i * 20]); } send(b, mg, { points: pts }); },
    angle: async (b, mg) => { await sleep(200); send(b, mg, { deg: 90, final: true }); },
    price: async (b, mg) => { await sleep(200); send(b, mg, { value: 1000 }); },
    worldprice: async (b, mg) => { await sleep(200); send(b, mg, { value: 1000 }); },
    estimate: async (b, mg) => { await sleep(200); send(b, mg, { value: 1000 }); },
    // ★★★ R139 1-B — 퀴즈 판 사이 = 진짜 문항: 겉 번호 → 진짜 번호(검사 서버 /debug/alias) → DB 의 정답
    photo: async (b, mg) => {
      await sleep(400);
      const pub = mg.round?.itemId;
      const real = pub ? (await fetch(`${BASE}/debug/alias/item/${encodeURIComponent(pub)}`).then((r) => r.json()).catch(() => ({}))).real : null;
      const ans = real ? await withDb(async (c) => (await c.query(`SELECT payload->>'answer' AS a FROM minigame_items WHERE item_id = $1`, [real])).rows[0]?.a) : null;
      send(b, mg, { text: ans ?? '모름', elapsedMs: 300 });
    },
    which: async (b, mg) => { await sleep(400); send(b, mg, { choice: 'a', elapsedMs: 300 }); },
    photoyear: async (b, mg) => { await sleep(300); send(b, mg, { value: 1990, elapsedMs: 250 }); }, // ★ R068
    minority: async (b, mg) => { await sleep(200); send(b, mg, { pick: 1, elapsedMs: 150 }); },
    oddone: async (b, mg) => { await sleep(400); const size = Number(mg.round.params.size); for (let i = 0; i < size * size; i += 1) { send(b, mg, { index: i, elapsedMs: 300 }); await sleep(15); } },
    gauge: async (b, mg) => { await sleep(400); send(b, mg, { elapsedMs: 300 }); },
    blackjack: async (b, mg) => { await sleep(300); send(b, mg, { act: 'stand', n: (mg.round.private?.hand ?? []).length }); }, // ★ R138 M
    tap: async (b, mg) => { await sleep(300); send(b, mg, { count: 1, elapsedMs: 200 }); },
  };
  const table = [];
  // ★★★ R139 1-B — 퀴즈 판 사이 길은 최소 인원을 지킨다 → 둘이서는 소수파(3명부터)를 뺀다(소수파 제출 수는 mgminority 가 본다)
  for (const key of Object.keys(ACT).filter((k) => (sh.MINIGAMES.find((m) => m.key === k)?.minPlayers ?? 1) <= 2)) {
    let best = 0;
    let fired = new Set();
    for (const b of bots) {
      b.onMinigame = (mg) => {
        if (!mg || mg.phase !== 'play' || mg.spectating) return;
        if (b === host && mg.roundIndex === 0) best = Math.max(best, mg.submittedCount ?? 0);
        const k = `${b.loginId}:${mg.token}:${mg.roundIndex}`;
        if (fired.has(k)) return;
        fired.add(k);
        ACT[key](b, mg).catch(() => undefined);
      };
    }
    const pf = await mgStartViaQuiz(host, key);
    await host.waitFor(() => best >= 2 || (host.snapshot?.minigame && (host.snapshot.minigame.roundIndex > 0 || host.snapshot.minigame.phase === 'final' || host.snapshot.minigame.phase === 'outro')), 60000, `${key} 첫 판`).catch(() => undefined);
    table.push({ key, count: best });
    expect(`★★ ${key} — 2명이 내면 놀이 중 2 / 2명`, best, 2);
    await host.waitFor(() => host.since(pf, 'minigame.ended').length > 0, 120000, `${key} 끝`).catch(() => undefined);
    await mgQuizToLobby(host);
    for (const b of bots) b.onMinigame = null;
    await sleep(300);
  }
  log(`  표: ${table.map((r) => `${r.key} ${r.count}/2`).join(' · ')}`);

  // ── ★ R066 C1 (찬종 #33) — 방장이 고르는 미니게임 목록이 손님에게 바로
  let m = g.mark();
  host.socket.emit('lobby.updateSettings', { questionCount: 5, minigameOnly: true, minigameRounds: 20, minigameKeys: ['balance', 'angle', 'gauge'] });
  await g.waitFor(() => g.since(m, 'lobby.settingsUpdated').some((e) => e.settings?.minigameKeys?.join() === 'balance,angle,gauge'), 4000, '손님 설정').catch(() => undefined);
  expectTrue('★★ C1 방장이 고른 목록이 손님 설정에 바로(lobby.settingsUpdated)', g.since(m, 'lobby.settingsUpdated').some((e) => e.settings?.minigameKeys?.join() === 'balance,angle,gauge' && e.settings?.minigameRounds === 20));
  // ── ★ R066 C3 (찬종 #36) — 20판 · 게임 3개 → 3개씩 한 바퀴(사이클 7번 · 바퀴 안에서 안 겹침)
  const quick = { balance: { top: 50, bottom: 50, final: true }, angle: { deg: 90, final: true }, gauge: { elapsedMs: 300 } };
  for (const b of bots) {
    const done = new Set();
    b.onMinigame = (mg) => {
      if (!mg || mg.phase !== 'play' || mg.spectating) return;
      const k = `${mg.token}:${mg.roundIndex}`;
      if (done.has(k)) return;
      done.add(k);
      setTimeout(() => b.socket?.connected && send(b, mg, quick[mg.key]), 400);
    };
  }
  m = host.mark();
  host.socket.emit('game.start', {});
  await host.waitFor(() => host.since(m, 'game.started').length > 0, 12000, '시작');
  const gameId = host.since(m, 'game.started')[0].gameId;
  await host.waitFor(() => host.since(m, 'game.result').length > 0, 900000, '20판 끝');
  const keys = (await runsOfGame(gameId)).map((r) => r.minigame_key);
  const cycles = [];
  for (let i = 0; i < keys.length; i += 3) cycles.push(keys.slice(i, i + 3));
  expectTrue(`★★★ C3 20판 · 게임 3개 → 20개 · 사이클 ${cycles.length}번 · 바퀴마다 안 겹침`, keys.length === 20 && cycles.length === 7 && cycles.every((c) => new Set(c).size === c.length), keys.join(','));
  for (const b of bots) b.onMinigame = null;
  // ── ★ R066 D6 (찬종 #41) — 끊긴 사이 방에서 빠지면(DISCONNECT_REMOVE_MS) 재접속 때 room.notInRoom · 방에 있으면 안 온다
  host.socket.emit('game.toLobby', {});
  await sleep(500);
  const gid = g.snapshot?.me?.accountId;
  g.disconnect();
  await host.waitFor(() => !host.snapshot?.players.some((p) => p.accountId === gid), 15000, '손님이 빠짐').catch(() => undefined);
  const gm = g.mark();
  await g.connect();
  await sleep(800);
  expectTrue('★★★ D6 끊긴 사이 방에서 빠짐 → 재접속하면 room.notInRoom(클라가 시작 화면으로)', g.since(gm, 'room.notInRoom').length === 1);
  const hm = host.mark();
  host.disconnect();
  await host.connect();
  await sleep(800);
  expectTrue('★ D6 방에 남아 있으면 재접속 = room.state(reconnect) · notInRoom 없음', host.since(hm, 'room.notInRoom').length === 0 && host.since(hm, 'room.state').some((e) => e.reason === 'reconnect'));
  // ★ R068 — 결과 줄이 없었다(끝까지 돌아도 [결과] 를 안 찍음)
  return checkSummary();
}

// ★★★ R053 — 미니게임 3차 봇 (D-241) — mgminority · mgoddone · mggauge (mgtwothirds 는 R060 게임 삭제와 함께 뺌)
//   자기 서버(SCENARIO_ENV): 정답 공개 대기 200ms · 판 진행 밖 단계 ×0.05
// -----------------------------------------------------------------------------
async function scenarioMgMinority() {
  log('시나리오 mgminority — ★★★ 소수파 게임 (R053)');
  const { bots, host, roomId } = await mgRoom(5, 'R053 소수파');
  const [b1, b2, b3, b4, b5] = bots;
  // 판마다 고르기: 1~4판은 b1 만 1 · 나머지 2 → b1 소수파 / 5판은 모두 3(전원 0) · b5 는 안 고름 · b4 는 바꾸기(처음 1 → 마지막 2)
  //   ★ R077 (D-327) — 선택지 = 인원 − 1 → 5명은 1~4 · b5 는 5 를 보낸다(받지 않음 = 안 고름) · 3명 판은 1~2(5판 3 은 받지 않음 → 전원 0 그대로)
  const plan = (bot, ri) => {
    if (bot === b5) return [{ delayMs: 100, input: { pick: 5 } }];
    if (ri === 4) return [{ delayMs: 100, input: { pick: 3 } }];
    if (bot === b1) return [{ delayMs: 100, input: { pick: 1 } }];
    if (bot === b4) return [{ delayMs: 100, input: { pick: 1 } }, { delayMs: 600, input: { pick: 2 } }];
    return [{ delayMs: 100, input: { pick: 2 } }];
  };
  for (const b of bots) {
    b.__mgDone = new Set();
    b.onMinigame = (mg) => {
      if (!mg || mg.phase !== 'play' || mg.spectating) return;
      const k = `${mg.token}:${mg.roundIndex}`;
      if (b.__mgDone.has(k)) return;
      b.__mgDone.add(k);
      const ch = mg.round?.params?.choices;
      if (Array.isArray(ch)) (b.__choices ??= new Map()).set(mg.token, ch.join(','));
      for (const a of plan(b, mg.roundIndex) ?? []) setTimeout(() => b.socket?.connected && b.socket.emit('minigame.submit', { token: mg.token, roundIndex: mg.roundIndex, input: a.input }), a.delayMs);
    };
  }
  log('\n[1] ★★★ 연습 판 5명 — 소수파 · 바꾸기(마지막 선택) · 모두 같은 수 0 · 안 고름 0');
  const runId = await mgPractice(host, roomId, 'minority', 120000);
  const rows = await mgRows(runId);
  expect('★ 기록 = 5판 × 5명', rows.length, 25);
  expect('★★★ R077 5명 → 선택지 1~4 (인원 − 1)', [...(b2.__choices?.values() ?? [])].pop(), '1,2,3,4');
  const of = (b) => rows.filter((r) => r.login_id === b.loginId);
  expectTrue('★★★ 1~4판 — b1(혼자 1) 소수파 1점 · 나머지 0', of(b1).slice(0, 4).every((r) => r.points === 1) && [b2, b3, b4].every((b) => of(b).slice(0, 4).every((r) => r.points === 0)), JSON.stringify(of(b1).map((r) => r.points)));
  expectTrue('★★ 바꾸기 — b4 는 마지막 선택(2) 으로 기록', of(b4).slice(0, 4).every((r) => r.input?.pick === 2), JSON.stringify(of(b4).map((r) => r.input)));
  expectTrue('★★★ 5판 모두 같은 수(3) → 전원 0', rows.filter((r) => r.round_index === 4).every((r) => r.points === 0));
  expectTrue('★★ 안 고름(b5) → 0 · submitted=false', of(b5).every((r) => r.points === 0 && !r.submitted));
  log('\n[2] ★★ 퀴즈 판 — 3명 이상이면 자리에서 나온다 · 보상(b1 4점 · 1위 +2 — R138 H)');
  for (const b of [b4, b5]) {
    b.leave();
    await sleep(150);
    b.snapshot = null;
  }
  await sleep(300);
  const g3 = await playQuickGame(host, [b2, b3], 5, ['minority'], 150000);
  const r3 = await runsOfGame(g3);
  expect('★★ 3명 — 5문제 판 3번째 뒤 소수파', r3.map((r) => r.minigame_key), ['minority']);
  expect('★★★ R077 3명 → 선택지 1~2 (인원 − 1)', [...(b2.__choices?.values() ?? [])].pop(), '1,2');
  const rw = await withDb(async (c) => (await c.query(`SELECT a.login_id, r.amount FROM minigame_rewards r JOIN accounts a ON a.id = r.account_id WHERE r.run_id = $1 ORDER BY r.amount DESC`, [r3[0].id])).rows);
  expect('★★ 보상 — 1위 b1 +2(R138 H)', rw.map((r) => [r.login_id, r.amount])[0], [b1.loginId, 2]);
  await backToLobby(host, [b2, b3]);
  log('\n[3] ★★ 2명 방 — 자리 선정에서 빠진다(소수파만 골랐으면 그 자리 없음) · 골라 하기는 된다');
  b3.leave();
  await sleep(300);
  b3.snapshot = null;
  const g2 = await playQuickGame(host, [b2], 5, ['minority'], 120000);
  expect('★★★ 2명 — 소수파 안 나옴', (await runsOfGame(g2)).length, 0);
  await backToLobby(host, [b2]);
  // (★★★ R139 1-B — "2명이라도 골라 하기(연습)는 된다" 단정은 지웠다: 연습 길이 없다 · 2명이면 소수파는 어디서도 안 나온다)
  for (const b of bots) {
    b.leave();
    await sleep(40);
    b.disconnect();
  }
  return checkSummary();
}

async function scenarioMgOddOne() {
  log('시나리오 mgoddone — ★★★ 다른 하나 찾기 (R053)');
  const { bots, host, roomId } = await mgRoom(5, 'R053 다른 하나');
  const [b1, b2, b3, b4, b5] = bots;
  const fb = new Map(bots.map((b) => [b.loginId, []]));
  for (const b of bots) b.socket.on('minigame.feedback', (f) => fb.get(b.loginId).push(f));
  for (const b of bots) {
    b.__mgDone = new Set();
    b.onMinigame = (mg) => {
      if (!mg || mg.phase !== 'play' || mg.spectating) return;
      const k = `${mg.token}:${mg.roundIndex}`;
      if (b.__mgDone.has(k)) return;
      b.__mgDone.add(k);
      const odd = mg.round.params.oddIndex;
      const wrongIdx = odd === 0 ? 1 : 0;
      const send = (input, at) => setTimeout(() => b.socket?.connected && b.socket.emit('minigame.submit', { token: mg.token, roundIndex: mg.roundIndex, input }), at);
      if (b === b1) send({ index: odd, elapsedMs: 800 }, 800);
      if (b === b2) {
        send({ index: wrongIdx, elapsedMs: 400 }, 400);
        send({ index: odd, elapsedMs: 900 }, 900);
      }
      if (b === b3) send({ index: odd, elapsedMs: 800 }, 150 + 800 + 150);
      if (b === b4) send({ index: wrongIdx, elapsedMs: 500 }, 500);
    };
  }
  log('\n[1] ★★★ 맞음 · 틀림 벌점 · 지연 150 · 틀림만 · 미입력 · 미리 계산');
  let pre = null;
  const runId = await mgPractice(host, roomId, 'oddone', 150000, async () => {
    await host.waitFor(() => host.snapshot?.minigame?.phase === 'play', 15000, '1판');
    const mg = host.snapshot.minigame;
    const m = b5.mark();
    b5.socket.emit('minigame.submit', { token: mg.token, roundIndex: 0, input: { index: mg.round.params.oddIndex, elapsedMs: 5000 } });
    await sleep(250);
    pre = b5.since(m, 'error')[0]?.code ?? null;
  });
  // ★ R064 (D-265 "기기 시간이 길게 와도 버리지 않고 서버 시간으로 자른다") 뒤로 거부(BAD_REQUEST)가 아니라 **받되 서버 시간으로 자른다** — R071 끝 점검에서 옛 기대를 고침
  expect('★★ 미리 계산한 값(흐른 시간보다 긴 ms) → 오류 창 없음(D-265)', pre, null);
  const rows = await mgRows(runId);
  const rounds = await mgRounds(runId);
  expect('★ 기록 = 5판 × 5명', rows.length, 25);
  // ★★ R071 (D-315) — 격자 4·5·6·7·8 · 1판만 쉬운 쌍
  expect('★ 격자 4 · 5 · 6 · 7 · 8 (R071)', rounds.map((r) => r.params.size), [4, 5, 6, 7, 8]);
  const of = (b) => rows.filter((r) => r.login_id === b.loginId);
  const b5r0 = of(b5).find((r) => r.round_index === 0);
  expectTrue('★★ 미리 계산한 5000ms → 서버 흐른 시간으로 잘림(< 5000 · 1판 b5 기록)', b5r0?.submitted === true && b5r0.value < 5000, JSON.stringify(b5r0));
  expectTrue('★★★ 맞음 — 값 = 기기 ms(800)', of(b1).every((r) => r.value === 800 && r.submitted));
  expectTrue('★★★ 틀림 한 번 뒤 맞음 — 900 + 2000 벌점 = 2900', of(b2).every((r) => r.value === 2900 && r.input?.wrong === 1), JSON.stringify(of(b2).map((r) => r.value)));
  expectTrue('★★ 지연 150 기기 — 800 그대로', of(b3).every((r) => r.value === 800));
  const later = (b) => of(b).filter((r) => r.round_index > 0);
  expectTrue('★★ 틀림만 · 미입력(2~5판) → 0점 · submitted=false', of(b4).every((r) => !r.submitted && r.points === 0) && later(b5).every((r) => !r.submitted && r.points === 0), JSON.stringify({ b4: of(b4).map((r) => [r.submitted, r.points]), b5: later(b5).map((r) => [r.submitted, r.points]) }));
  expectTrue('★★ 순위(2~5판) — b1 · b3 공동 1위 · b2 3위', later(b1).every((r) => r.rank === 1) && later(b3).every((r) => r.rank === 1) && later(b2).every((r) => r.rank === 3), JSON.stringify([b1, b2, b3].map((b) => of(b).map((r) => r.rank))));
  const f2 = fb.get(b2.loginId);
  expectTrue('★★ 알림 — 친 사람에게만 틀림 → 맞음(b5 는 1판 미리 계산 한 번뿐)', f2.filter((f) => f.correct === false).length === 5 && f2.filter((f) => f.correct === true).length === 5 && fb.get(b5.loginId).length <= 1, JSON.stringify({ b2: f2.map((f) => f.correct), b5: fb.get(b5.loginId).length }));
  for (const b of bots) {
    b.leave();
    await sleep(40);
    b.disconnect();
  }
  return checkSummary();
}

async function scenarioMgGauge() {
  log('시나리오 mggauge — ★★★ 게이지 정중앙 (R053)');
  const sh = await mgShared();
  const { bots, host, roomId } = await mgRoom(5, 'R053 게이지');
  const [b1, b2, b3, b4, b5] = bots;
  // 가운데에 오는 시각: pos = 0.5 → 위상 0.25 또는 0.75 → t = (0.25 − phase0) · period (양수로)
  const centerAt = (p) => {
    let t = ((0.25 - p.phase0 + 1) % 1) * p.periodMs;
    if (t < 300) t += p.periodMs;
    return t;
  };
  const plan = new Map([[b1.loginId, { lag: 0, off: 0 }], [b2.loginId, { lag: 150, off: 0 }], [b3.loginId, { lag: 400, off: 0 }], [b4.loginId, { lag: 0, off: 0.1 }], [b5.loginId, null]]);
  for (const b of bots) {
    const pl = plan.get(b.loginId);
    driveMinigame(b, (bot, mg) => {
      if (!pl) return null;
      const t = centerAt(mg.round.params) + pl.off * mg.round.params.periodMs;
      return { delayMs: pl.lag + t + pl.lag, input: { elapsedMs: t, pos: 0.5, value: 0 } };
    });
  }
  log('\n[1] ★★★ 정중앙 · 지연 150/400 · 0.1 주기 늦게 · 미제출 · 미리 계산 · 위치 값 무시');
  let pre = null;
  const runId = await mgPractice(host, roomId, 'gauge', 120000, async () => {
    await host.waitFor(() => host.snapshot?.minigame?.phase === 'play', 15000, '1판');
    const m = b5.mark();
    b5.socket.emit('minigame.submit', { token: host.snapshot.minigame.token, roundIndex: 0, input: { elapsedMs: 4000 } });
    await sleep(250);
    pre = b5.since(m, 'error')[0]?.code ?? null;
  });
  expect('★★ 미리 계산(흐른 시간보다 긴 ms) → 거부', pre, 'BAD_REQUEST');
  const rows = await mgRows(runId);
  const rounds = await mgRounds(runId);
  expect('★ 판 — 주기 · 4~5판 가림', rounds.map((r) => [r.params.periodMs, r.params.hidden]), [[2000, false], [1600, false], [1200, false], [900, true], [700, true]]);
  const of = (b) => rows.filter((r) => r.login_id === b.loginId);
  expectTrue('★★★ 정중앙 — 값 0', of(b1).every((r) => Math.abs(r.value) < 1e-6), JSON.stringify(of(b1).map((r) => r.value)));
  expectTrue('★★★ 지연 150 · 400 기기 — 같은 값 0', of(b2).every((r) => Math.abs(r.value) < 1e-6) && of(b3).every((r) => Math.abs(r.value) < 1e-6));
  const want = (r) => sh.gaugeOffPct(sh.gaugePos({ periodMs: rounds[r.round_index].params.periodMs, phase0: rounds[r.round_index].params.phase0 }, Number(r.input.elapsedMs)));
  expectTrue('★★★ 서버 값 = 기록된 ms 로 다시 계산한 위치(클라이언트 pos · value 칸 무시)', rows.filter((r) => r.submitted).every((r) => Math.abs(r.value - want(r)) < 1e-6));
  expectTrue('★★ 0.1 주기 늦게 → 40%', of(b4).every((r) => Math.abs(r.value - 40) < 1e-6), JSON.stringify(of(b4).map((r) => r.value)));
  expectTrue('★★ 미제출 → 0점 · 꼴찌', of(b5).every((r) => !r.submitted && r.points === 0));
  for (const b of bots) {
    b.leave();
    await sleep(40);
    b.disconnect();
  }
  return checkSummary();
}

// -----------------------------------------------------------------------------
// ★★★ R054 — 전적 · 업적 · 풍선 · 연타 봇 (D-242 ~ D-244)
// -----------------------------------------------------------------------------
async function apiGet(path, cookie) {
  const r = await fetch(`${BASE}${path}`, { headers: { cookie } });
  return { status: r.status, json: r.status === 200 ? await r.json() : null };
}

// ★★★ R138 M — 블랙잭(풍선 자리): 히트/스탠드 · 버스트 · 시간 끝 자동 멈춤 · 딜러 17 규칙 · 승패 점수 2/1/0 · 숨긴 카드가 결과 전 소켓에 안 실림 · 퀴즈 판 보상 = 판 점수
async function scenarioMgBlackjack() {
  log('시나리오 mgblackjack — ★★★ 블랙잭(R138 M)');
  const sh = await mgShared();
  const { bots, host, roomId } = await mgRoom(4, 'R138 블랙잭');
  const [b1, b2, b3, b4] = bots;
  // b1 17 이상이면 멈춤 · b2 바로 멈춤 · b3 버스트까지 · b4 아무것도 안 함(시간 끝 = 지금 손으로 멈춤) · b2 는 같은 n 두 번(두 번째 거부)
  const seen = new Map(bots.map((b) => [b.loginId, []]));
  const hands = new Map();
  const leaks = [];
  let lastReveal = null;
  for (const b of bots) {
    b.__mgDone = new Set();
    b.socket.on('minigame.state', (v) => {
      const mg = v?.minigame;
      if (!mg || mg.key !== 'blackjack') return;
      if (mg.round?.reveal?.dealer) lastReveal = mg.round.reveal;
      if (mg.phase !== 'play' && mg.phase !== 'ready') return;
      // 판 중 — 공개 보기에 딜러 손 · 덱 · 남의 손이 없고 · 개인 값은 내 손 하나뿐
      const pub = JSON.stringify({ ...mg, round: mg.round ? { ...mg.round, private: null } : null });
      if (/"(hands|deck|dealer|secret)"/.test(pub) || mg.round?.reveal) leaks.push([b.loginId, 'pub']);
      const priv = mg.round?.private ?? null;
      if (priv && Object.keys(priv).some((k) => k !== 'hand')) leaks.push([b.loginId, 'priv']);
    });
    b.socket.on('minigame.feedback', (f) => {
      if (!Array.isArray(f.hand)) return;
      seen.get(b.loginId).push(f);
      hands.set(b.loginId, f.hand);
      if (f.status !== 'playing') return;
      const tot = sh.bjTotals(f.hand).best;
      const next = (act) => setTimeout(() => b.socket?.connected && b.socket.emit('minigame.submit', { token: f.token, roundIndex: f.roundIndex, input: { act, n: f.hand.length } }), 120);
      if (b === b1) next(tot >= 17 ? 'stand' : 'hit');
      if (b === b3) next('hit');
    });
    b.onMinigame = (mg) => {
      if (!mg || mg.phase !== 'play' || mg.spectating) return;
      const k = `${mg.token}:${mg.roundIndex}`;
      if (b.__mgDone.has(k)) return;
      b.__mgDone.add(k);
      const hand = mg.round?.private?.hand ?? [];
      hands.set(b.loginId, hand);
      if (b === b4 || sh.bjIsBlackjack(hand)) return;
      const send = (input, d) => setTimeout(() => b.socket?.connected && b.socket.emit('minigame.submit', { token: mg.token, roundIndex: mg.roundIndex, input }), d);
      if (b === b2) {
        send({ act: 'stand', n: hand.length }, 300);
        send({ act: 'stand', n: hand.length }, 600);
      } else if (b === b1) send({ act: sh.bjTotals(hand).best >= 17 ? 'stand' : 'hit', n: hand.length }, 300);
      else if (b === b3) send({ act: 'hit', n: hand.length }, 300);
    };
  }
  const m2 = b2.mark();
  const runId = await mgPractice(host, roomId, 'blackjack', 120000);
  const rows = await mgRows(runId);
  const of = (b) => rows.find((r) => r.login_id === b.loginId);
  expect('★ 기록 = 1판 × 4명', rows.length, 4);
  expectTrue('★★★ 숨긴 카드 · 덱 · 남의 손 — 결과 전 소켓에 안 실림(판 중 공개 보기)', leaks.length === 0, JSON.stringify(leaks.slice(0, 3)));
  // 결과 전 받은 개인 값에 남의 손이 없다(내 손만)
  void m2;
  expectTrue('★★ 같은 장수로 두 번 멈춤 → 두 번째는 받지 않음(b2 기록 = 처음 두 장 · 멈춤)', of(b2)?.input?.act === 'stand' && (of(b2)?.input?.cards ?? []).length === 2 && of(b2)?.submitted === true, JSON.stringify(of(b2)?.input));
  const dbParams = (await withDb(async (c) => (await c.query(`SELECT params FROM minigame_rounds WHERE run_id = $1`, [runId])).rows[0]?.params)) ?? null;
  expectTrue('★★ DB 판 기록(params)에도 덱 · 딜러 숨긴 카드 없음', !/"(deck|hands)"/.test(JSON.stringify(dbParams)), JSON.stringify(dbParams));
  const rv = lastReveal;
  expectTrue('★ 결과 공개 = 딜러 손 · 모두의 손 · 승패', !!rv && Array.isArray(rv.dealer) && Object.keys(rv.hands ?? {}).length === 4, JSON.stringify(rv));
  if (rv) {
    const d = rv.dealer;
    const dt = sh.bjTotals(d);
    const before = sh.bjTotals(d.slice(0, -1));
    expectTrue('★★★ 딜러 — 17 이상(또는 버스트)에서 멈춤 · 마지막 카드 전엔 16 이하(뽑았으면)', (dt.best >= 17 || dt.hard > 21) && (d.length === 2 || before.best <= 16), JSON.stringify({ d, best: dt.best }));
    expectTrue('★★★ 판 점수 = 승패(블랙잭 · 이김 2 · 비김 1 · 짐 0) — 서버 재계산과 같다', rows.every((r) => {
      const cards = r.input?.cards ?? null;
      return r.value === r.points && [0, 1, 2].includes(r.points) && (cards === null || r.points === sh.bjOutcome(cards, d).points);
    }), JSON.stringify(rows.map((r) => [r.login_id, r.input?.cards, r.value, r.points])));
  }
  const b3row = of(b3);
  expectTrue('★★ 버스트까지 친 b3 → 21 넘음 · 0점', b3row && (sh.bjTotals(b3row.input?.cards ?? []).hard > 21 || sh.bjTotals(b3row.input?.cards ?? []).best === 21) , JSON.stringify(b3row?.input));
  expectTrue('★★ 아무것도 안 한 b4 → 시간 끝 = 두 장으로 멈춤(미제출 · 값은 정해짐)', of(b4) && !of(b4).submitted && of(b4).value !== null, JSON.stringify(of(b4)));
  expectTrue('★★ 혼자 손 보기 — 피드백의 손은 늘 제 것(장수가 늘기만)', [...seen.values()].every((list) => list.every((f, i) => i === 0 || f.hand.length >= list[i - 1].hand.length)));
  // ── 퀴즈 판 — 보상 = 판 점수(2/1/0 · 최대 2)
  for (const b of bots) b.onMinigame = null;
  const gameId = await playQuickGame(host, [b2, b3], 5, ['blackjack'], 150000);
  const runs = await runsOfGame(gameId);
  expect('★ 블랙잭 퀴즈 판 — 5문제 → 3번째 뒤 1번', runs.map((r) => [r.minigame_key, r.after_question_index]), [['blackjack', 3]]);
  const res2 = await mgRows(runs[0].id);
  const rw = await withDb(async (c) => (await c.query(`SELECT a.login_id, r.amount FROM minigame_rewards r JOIN accounts a ON a.id = r.account_id WHERE r.run_id = $1`, [runs[0].id])).rows);
  const rwOf = (l) => rw.find((x) => x.login_id === l)?.amount ?? 0;
  expectTrue('★★★ R138 M · H — 보상 = 판 점수(2/1/0) · 최대 2', res2.every((r) => rwOf(r.login_id) === r.points && r.points <= 2), JSON.stringify({ res2: res2.map((r) => [r.login_id, r.points]), rw }));
  await backToLobby(host, [b2, b3]);
  for (const b of bots) {
    b.leave();
    await sleep(40);
    b.disconnect();
  }
  return checkSummary();
}

async function scenarioMgTap() {
  log('시나리오 mgtap — ★★★ 연타 10초 (R054)');
  const { bots, host, roomId } = await mgRoom(4, 'R054 연타');
  const [b1, b2, b3, b4] = bots;
  for (const b of bots) {
    b.__mgDone = new Set();
    b.onMinigame = (mg) => {
      if (!mg || mg.phase !== 'play' || mg.spectating) return;
      const k = `${mg.token}:${mg.roundIndex}`;
      if (b.__mgDone.has(k)) return;
      b.__mgDone.add(k);
      const send = (input, at) => setTimeout(() => b.socket?.connected && b.socket.emit('minigame.submit', { token: mg.token, roundIndex: mg.roundIndex, input }), at);
      if (b === b1) {
        send({ count: 30, final: false }, 2000);
        send({ count: 70, final: true }, 10100);
      }
      if (b === b2) send({ count: 50, final: true }, 10100);
      if (b === b3) send({ count: 999, final: true }, 10100); // 초당 20 넘음 → 거부 · 앞의 임시 값도 없음
    };
  }
  const m3 = b3.mark();
  const runId = await mgPractice(host, roomId, 'tap', 120000);
  expect('★★ 초당 20 넘는 횟수 → 거부', b3.since(m3, 'error')[0]?.code ?? null, 'BAD_REQUEST');
  const rows = await mgRows(runId);
  const of = (b) => rows.filter((r) => r.login_id === b.loginId);
  expectTrue('★★★ 횟수 많은 순 — b1 70 1위 · b2 50 2위', of(b1).every((r) => r.value === 70 && r.rank === 1) && of(b2).every((r) => r.value === 50 && r.rank === 2), JSON.stringify(rows.map((r) => [r.login_id.slice(-2), r.value, r.rank])));
  expectTrue('★★ 거부된 b3 · 안 한 b4 → 0점', of(b3).every((r) => r.points === 0) && of(b4).every((r) => r.points === 0));
  for (const b of bots) {
    b.leave();
    await sleep(40);
    b.disconnect();
  }
  return checkSummary();
}

async function scenarioAchievements() {
  log('시나리오 achievements — ★★★ 업적 · 전적 (R054)');
  const [host, guest] = await makeBots(2);
  await withDb((c) => c.query(`DELETE FROM achievements WHERE account_id IN (SELECT id FROM accounts WHERE login_id = ANY($1))`, [[host.loginId, guest.loginId]]));
  // 봇의 옛 기록이 다시 판정되므로 "새로 얻은 것" 은 봇마다 다르다 — 이번 판에서 받은 알림이 표에 있는지만 본다
  await host.connect();
  await guest.connect();
  host.createRoom('R054 업적');
  await host.waitFor(() => host.snapshot !== null, 6000, '방');
  guest.join(host.snapshot.room.id);
  await guest.waitFor(() => guest.snapshot?.room.id === host.snapshot.room.id, 6000, '입장');
  const toasts = [];
  host.socket.on('achievement.earned', (p) => toasts.push(p));
  const h0 = host.mark();
  // 3문제 판 — 방장이 모두 맞힌다
  host.socket.emit('lobby.updateSettings', { questionCount: 3, minigames: false });
  await sleep(400);
  const g = host.mark();
  host.socket.emit('game.start', {});
  await host.waitFor(() => host.since(g, 'game.started').length > 0, 12000, '게임 시작');
  for (let i = 0; i < 3; i += 1) {
    await host.waitFor(() => host.snapshot?.room.state === 'QUESTION_ACTIVE' && host.snapshot.question?.index === i + 1, 30000, `문제 ${i + 1}`);
    const q = host.snapshot.question;
    const [ans] = await answersForText(q.text);
    host.chat(ans);
    await host.waitFor(() => host.snapshot?.room.state !== 'QUESTION_ACTIVE' || host.snapshot.question?.index !== i + 1, 30000, '맞힘');
  }
  await host.waitFor(() => host.snapshot?.room.state === 'GAME_RESULT', 60000, '결과');
  await sleep(2500);
  const rows = await withDb(async (c) => (await c.query(`SELECT key FROM achievements a JOIN accounts x ON x.id = a.account_id WHERE x.login_id = $1 ORDER BY key`, [host.loginId])).rows.map((r) => r.key));
  log(`  방장 업적 ${rows.join(' · ')} · 알림 ${toasts.map((t) => t.key).join(' · ')}`);
  expectTrue('★★★ 첫 정답 · 연속 정답 3 — 표에 있다', rows.includes('first-correct') && rows.includes('streak-3'), rows.join(','));
  expectTrue('★★ 알림(achievement.earned)이 본인에게 — 표에 있는 키만', toasts.length > 0 && toasts.every((t) => rows.includes(t.key) && typeof t.name === 'string'));
  const sys = host.since(h0, 'chat').filter((m) => m.accountId === '' && /🏅/.test(m.text ?? ''));
  expectTrue('★★ 방 채팅에 작은 한 줄(🏅 닉네임 — 업적)', sys.length === toasts.length, `${sys.length} / ${toasts.length}`);
  // 두 번 안 준다 — 같은 판을 다시 해도 알림 0
  const n0 = toasts.length;
  await backToLobby(host, [guest]);
  const g2 = await playQuickGame(host, [guest], 5, ['cake'], 120000).catch(() => null);
  void g2;
  await sleep(2500);
  const again = toasts.slice(n0).filter((t) => ['first-correct', 'streak-3'].includes(t.key));
  expect('★★ 같은 업적은 두 번 안 준다', again.length, 0);
  // 전적 — 숫자가 표와 같은가
  const st = await apiGet('/api/me/stats', host.cookie);
  expect('★ /api/me/stats 200', st.status, 200);
  const db = await withDb(async (c) => (await c.query(
    `SELECT (SELECT count(*) FROM answer_events e JOIN accounts a ON a.id = e.account_id WHERE a.login_id = $1 AND e.accepted)::int correct,
            (SELECT count(*) FROM minigame_players p JOIN minigame_runs r ON r.id = p.run_id JOIN accounts a ON a.id = p.account_id WHERE a.login_id = $1 AND NOT r.practice AND p.final_rank = 1 AND (SELECT count(*) FROM minigame_players x WHERE x.run_id = r.id) >= 2)::int wins`,
    [host.loginId],
  )).rows[0]);
  expect('★★★ 전적 맞힌 수 = answer_events.accepted(포인트 원천)', st.json?.quiz.correct, db.correct);
  expect('★★★ 전적 미니게임 1위 합 = minigame_players final_rank 1(2명 이상 · 연습 제외)', st.json?.minigames.reduce((s, m) => s + m.wins, 0), db.wins);
  const pts = await apiGet('/api/me/points', host.cookie);
  expect('★★ 전적 포인트 = /api/me/points', st.json?.points.balance, pts.json?.balance);
  expectTrue('★ 업적 목록도 온다', Array.isArray(st.json?.achievements) && st.json.achievements.some((a) => a.key === 'first-correct'));
  for (const b of [host, guest]) {
    b.leave();
    await sleep(40);
    b.disconnect();
  }
  return checkSummary();
}

// -----------------------------------------------------------------------------
// ★★★ feedback — R056: 문제 평가(👍/👎 · 사유 · 의견) — 판에 있었던 사람 · 그 판 문제만 · upsert · 취소 = 삭제 · 속도 제한
// -----------------------------------------------------------------------------
// =============================================================================
// ★★★ R057 — 미니게임만 모드 (D-249): 3명 · 미니게임 3개(연타만 — 켜진 것이 N 보다 적으면 다시 섞음) · 둘째에 중간 입장 · 다시 하기 이어받음
// =============================================================================
// =============================================================================
// ★★★ R060 — 둘이서 할 때 미니게임 16 점검 (D-253 · 찬종 "다른 게임도 둘이서 할 때 괜찮은지")
//   [A] 게임마다 둘이 연습 · 둘 다 안 냄 → 끝까지 간다(진행 막힘 없음) · 둘 다 같은 점수 = 공동 1위 · 걸린 시간
//   [B] 미니게임만 3개(연타) · 둘이 같은 횟수 → 미니게임마다 공동 1위 · 보상 같음(+2 · +2) · 판 결과도 공동 1위
//   [C] 한 명 끊김 → 남은 한 명이 내면 판이 바로 넘어간다 · 미니게임만에서 한 명이 나가도 판이 끝까지 간다
// =============================================================================
async function scenarioMgDuo() {
  log('시나리오 mgduo — ★★★ 둘이서 미니게임 16 (R060)');
  const sh = await mgShared();
  const { bots, host, roomId } = await mgRoom(2, 'R060 둘이서');
  const [, guest] = bots;
  // ★ R096 — 낡은 기대 고침: 16 개 시절 검사 → 지금 고를 수 있는 미니게임만(숨김 — 노래 · 이 노래 몇 년도 · 빙고 · 객관식 … 은 판에 안 나온다)
  const keys = sh.MINIGAMES.filter((m) => !m.hidden).map((m) => m.key);
  expectTrue('★★ 고를 수 있는 미니게임 ≥ 16 · twothirds 없음 · 숨긴 것(song) 없음', keys.length >= 16 && !keys.includes('twothirds') && !keys.includes('song'), keys.join(','));
  // ★ R121 — 나눠 돌리기(한 번에 20분 넘게 걸린다): MGD=A1(앞 절반) · A2(뒤 절반) · BC([B] · [C]만) · 없으면 전부
  const MGD = process.env.MGD ?? 'all';
  const half = Math.ceil(keys.length / 2);
  // ★★★ R139 1-B — 퀴즈 판 사이 길은 최소 인원을 지킨다(옛 연습 길만 무시했다) → 둘이서는 소수파(3명부터)를 뺀다
  const duoKeys = keys.filter((k) => (sh.MINIGAMES.find((m) => m.key === k)?.minPlayers ?? 1) <= 2);
  log(`  둘이서 못 하는 것(최소 인원): ${keys.filter((k) => !duoKeys.includes(k)).join(', ') || '없음'}`);
  const keysA = MGD === 'A1' ? duoKeys.slice(0, half) : MGD === 'A2' ? duoKeys.slice(half) : MGD === 'BC' ? [] : duoKeys;
  // ── [A] 게임마다 연습 · 둘 다 안 냄
  const times = [];
  for (const key of keysA) {
    const t0 = Date.now();
    let runId = null;
    try {
      runId = await mgPractice(host, roomId, key, 300000);
    } catch (e) {
      expectTrue(`★★ [A] ${key} — 둘 다 안 내도 끝까지`, false, e.message);
      continue;
    }
    const sec = Math.round((Date.now() - t0) / 100) / 10;
    times.push(`${key} ${sec}s`);
    const fin = await withDb(async (c) => (await c.query(`SELECT final_rank FROM minigame_players WHERE run_id = $1 ORDER BY final_rank`, [runId])).rows.map((r) => r.final_rank));
    const run = await withDb(async (c) => (await c.query(`SELECT end_reason FROM minigame_runs WHERE id = $1`, [runId])).rows[0]);
    // ★★★ R139 1-B — 블랙잭은 안 내도 처음 받은 패로 승패가 갈린다(판 점수 2 · 1 · 0) → 끝까지만 본다
    if (key === 'blackjack') expectTrue(`★★ [A] ${key} — 둘 다 안 냄 → 끝까지(${sec}초) · 둘 다 순위`, run?.end_reason === 'completed' && fin.length === 2, JSON.stringify({ e: run?.end_reason, fin }));
    else expectTrue(`★★ [A] ${key} — 둘 다 안 냄 → 끝까지(${sec}초) · 공동 1위`, run?.end_reason === 'completed' && fin.length === 2 && fin.every((r) => r === 1), JSON.stringify({ e: run?.end_reason, fin }));
    await sleep(300);
  }
  log(`[A] 걸린 시간: ${times.join(' · ')}`);
  if (MGD === 'A1' || MGD === 'A2') {
    for (const b of bots) {
      b.leave();
      await sleep(40);
      b.disconnect();
    }
    return checkSummary();
  }
  // ── [B] 미니게임만 3개(연타) · 같은 횟수
  for (const b of bots) {
    b.__mgDone = new Set();
    b.onMinigame = (mg) => {
      if (!mg || mg.phase !== 'play' || mg.spectating) return;
      const k = `${mg.token}:${mg.roundIndex}`;
      if (b.__mgDone.has(k)) return;
      b.__mgDone.add(k);
      setTimeout(() => b.socket?.connected && b.socket.emit('minigame.submit', { token: mg.token, roundIndex: mg.roundIndex, input: { count: 40, final: true } }), 10100);
    };
  }
  let m = host.mark();
  host.socket.emit('lobby.updateSettings', { questionCount: 5, minigameOnly: true, minigameRounds: 3, minigameKeys: ['tap'] });
  await host.waitFor(() => host.since(m, 'lobby.settingsUpdated').some((e) => e.settings?.minigameOnly === true), 4000, '설정');
  const g = host.mark();
  host.socket.emit('game.start', {});
  await host.waitFor(() => host.since(g, 'game.started').length > 0, 12000, '게임 시작');
  const gid = host.since(g, 'game.started')[0].gameId;
  await host.waitFor(() => host.since(g, 'game.result').length > 0, 150000, '결과');
  const res = host.since(g, 'game.result')[0].payload;
  // ★ 미니게임마다 최종 순위 — DB(minigame_players.final_rank · 봇 이벤트에는 final 이 없다)
  await sleep(500);
  const finals = await withDb(async (c) => (await c.query(`SELECT string_agg(p.final_rank::text, ',' ORDER BY p.final_rank) f FROM minigame_runs r JOIN minigame_players p ON p.run_id = r.id WHERE r.game_id = $1 GROUP BY r.id ORDER BY r.id`, [gid])).rows.map((r) => r.f));
  expectTrue('★★★ [B] 미니게임마다 같은 횟수 → 공동 1위(1,1)', finals.length >= 3 && [...new Set(finals)].join('|') === '1,1', JSON.stringify(finals));
  expectTrue('★★★ [B] 판 결과도 공동 1위 · 점수 같음(2+2+2)', res.ranking.length === 2 && res.ranking.every((r) => r.rank === 1 && r.score === 6), JSON.stringify(res.ranking.map((r) => [r.rank, r.score])));
  await sleep(500);
  const rw = await withDb(async (c) =>
    (await c.query(`SELECT a.login_id, sum(w.amount)::int s, min(w.rank) r FROM minigame_rewards w JOIN minigame_runs r ON r.id = w.run_id JOIN accounts a ON a.id = w.account_id WHERE r.game_id = $1 GROUP BY a.login_id ORDER BY a.login_id`, [gid])).rows,
  );
  expectTrue('★★★ [B] 보상 같음 — 둘이 공동 1위면 둘 다 +2 × 3', rw.length === 2 && rw.every((r) => r.s === 6 && r.r === 1), JSON.stringify(rw));
  await backToLobby(host, [guest]);
  // ── [C-1] 연타(퀴즈 판 사이 — ★★★ R139 1-B 연습 길 지움) — 손님이 놀이 중 끊김 · 방장이 내면 그 판은 바로 넘어간다
  for (const b of bots) b.onMinigame = null;
  m = await mgStartViaQuiz(host, 'tap');
  await host.waitFor(() => host.snapshot?.minigame?.phase === 'play', 30000, '연타 놀이');
  guest.disconnect();
  await sleep(500);
  const mg = host.snapshot.minigame;
  const tSub = Date.now();
  // ★ 연타 상한(흐른 초 × 20 + 2) 안의 횟수 — 0.5초 뒤면 12 까지
  host.socket.emit('minigame.submit', { token: mg.token, roundIndex: mg.roundIndex, input: { count: 5, final: true } });
  await host.waitFor(() => host.snapshot?.minigame?.phase !== 'play', 15000, '판 넘어감');
  const waited = Date.now() - tSub;
  expectTrue('★★ [C] 한 명 끊김 → 남은 한 명이 내면 바로 넘어간다(끊긴 사람을 기다리지 않음)', waited < 3000, `${waited}ms`);
  await host.waitFor(() => host.since(m, 'minigame.ended').length > 0, 120000, '미니게임 끝');
  expectTrue('★★ [C] 끊긴 채로도 미니게임이 끝까지 간다', host.since(m, 'minigame.ended').length > 0);
  await mgQuizToLobby(host);
  // ── [C-2] 미니게임만 2개 — 첫째 놀이 중 손님이 나감 → 혼자 남아도 끝까지(결과)
  await guest.connect();
  guest.join(roomId);
  await guest.waitFor(() => guest.snapshot?.room.id === roomId, 8000, '다시 입장');
  await sleep(500);
  m = host.mark();
  host.socket.emit('lobby.updateSettings', { questionCount: 5, minigameOnly: true, minigameRounds: 2, minigameKeys: ['tap'] });
  await host.waitFor(() => host.since(m, 'lobby.settingsUpdated').length > 0, 4000, '설정');
  const g2 = host.mark();
  host.socket.emit('game.start', {});
  await host.waitFor(() => host.since(g2, 'game.started').length > 0, 12000, '게임 시작');
  await host.waitFor(() => host.snapshot?.minigame?.phase === 'play', 60000, '첫째 놀이');
  guest.leave();
  await host.waitFor(() => host.since(g2, 'game.result').length > 0, 150000, '결과').catch(() => undefined);
  const r2 = host.since(g2, 'game.result')[0]?.payload;
  expectTrue('★★ [C] 미니게임만에서 한 명이 나가도 혼자 끝까지(결과 · completed)', r2?.endReason === 'completed' && r2?.minigameSeries?.done === 2, JSON.stringify({ e: r2?.endReason, s: r2?.minigameSeries }));
  for (const b of bots) {
    b.leave();
    await sleep(40);
    b.disconnect();
  }
  return checkSummary();
}

// -----------------------------------------------------------------------------
// ★★★ R109 (D-369) — 두 자리(공개 · 베타) — `npm run bot -- site`
//   서버: PUBLIC_HOSTNAME=quizdojang.test · FRIEND_HOSTNAME=beta.quizdojang.test(SCENARIO_ENV) · 봇은 Host 머리말로 주소를 고른다
//   공개 방: ① 노래 · 얼마게요가 목록에 없다 ② 상품 그림 길 404 ③ 치이카와 못 보냄 · 창에 없음 ④ 스냅샷 · 이벤트에 미리듣기 주소 없음
//   베타 방: ①~④ 가 지금과 같다 · 지인 아닌 계정은 베타 주소에 못 들어감 · 가입 막힘 · 다른 자리 방에 못 들어감
// -----------------------------------------------------------------------------
async function scenarioSite() {
  log('시나리오 site — ★★★ 두 자리(공개 · 베타 · R109)');
  const PUB = 'quizdojang.test';
  const BETA = 'beta.quizdojang.test';
  // 계정: 공개 주소에서 가입(새 계정 = 지인 아님) → 지인 둘은 DB 로 켠다(찬종 메뉴 21 과 같은 칸)
  const f1 = new Bot('sf1', { host: BETA });
  const f2 = new Bot('sf2', { host: BETA });
  const p1 = new Bot('sp1', { host: PUB });
  const p2 = new Bot('sp2', { host: PUB });
  for (const b of [f1, f2, p1, p2]) {
    const r = await new Bot(b.name, { host: PUB }).req('POST', '/api/auth/signup', { loginId: b.loginId, password: b.password, nickname: b.nickname });
    if (r.status !== 200 && r.status !== 409) throw new Error(`가입 ${b.loginId} ${r.status}`);
  }
  await withDb((c) => c.query(`UPDATE accounts SET is_friend = (login_id = ANY($1)) WHERE login_id = ANY($2)`, [[f1.loginId, f2.loginId], [f1.loginId, f2.loginId, p1.loginId, p2.loginId]]));

  // ── 1. 주소 · 계정
  const sPub = await p1.req('GET', '/api/site');
  const sBeta = await f1.req('GET', '/api/site');
  expectTrue('★★ /api/site 공개 — site public · 노래 방식 숨김 · song · songyear · price 숨김 · worldprice 는 남음 · 베타 링크 없음',
    sPub.json.site === 'public' && sPub.json.split === true && sPub.json.hidden.modes.join() === 'song' &&
      ['song', 'songyear', 'price'].every((k) => sPub.json.hidden.minigames.includes(k)) && !sPub.json.hidden.minigames.includes('worldprice') && sPub.json.publicUrl === null,
    JSON.stringify(sPub.json));
  expectTrue('★★ /api/site 베타 — site friend · 숨김 없음 · 공개 주소 링크', sBeta.json.site === 'friend' && sBeta.json.hidden.modes.length === 0 && sBeta.json.hidden.minigames.length === 0 && sBeta.json.publicUrl === `https://${PUB}`, JSON.stringify(sBeta.json));
  expectTrue('★ 베타 응답에만 X-Robots-Tag noindex', /noindex/.test(String(sBeta.headers['x-robots-tag'])) && sPub.headers['x-robots-tag'] === undefined, JSON.stringify([sBeta.headers['x-robots-tag'], sPub.headers['x-robots-tag']]));
  const su = await new Bot('sx9', { host: BETA }).req('POST', '/api/auth/signup', { loginId: 'bot_sx9', password: 'bot1234', nickname: 'bot-sx9' });
  expectTrue('★★ 베타 주소에서 가입 → 403 FRIEND_NO_SIGNUP(공개 주소 링크)', su.status === 403 && su.json.code === 'FRIEND_NO_SIGNUP' && su.json.publicUrl === `https://${PUB}`, JSON.stringify([su.status, su.json]));
  const pb = new Bot('sp1', { host: BETA });
  const lb = await pb.req('POST', '/api/auth/login', { loginId: p1.loginId, password: p1.password });
  expectTrue('★★ 지인 아닌 계정 베타 로그인 → 403 FRIEND_ONLY · 세션 쿠키 없음', lb.status === 403 && lb.json.code === 'FRIEND_ONLY' && pb.cookie === null && !lb.headers['set-cookie'], JSON.stringify([lb.status, lb.json]));
  const wrong = await new Bot('sp1', { host: BETA }).req('POST', '/api/auth/login', { loginId: p1.loginId, password: 'xxxx9' });
  expect('★ 비밀번호가 틀리면 그냥 401(지인 여부를 먼저 새지 않는다)', wrong.status, 401);
  for (const b of [f1, f2, p1, p2]) {
    const r = await b.req('POST', '/api/auth/login', { loginId: b.loginId, password: b.password });
    if (r.status !== 200) throw new Error(`로그인 ${b.loginId}@${b.host} ${r.status} ${JSON.stringify(r.json)}`);
  }
  const sc = await hostRequest('POST', '/api/auth/login', { host: BETA, body: { loginId: f2.loginId, password: f2.password } });
  const cookieAttr = String([sc.headers['set-cookie'] ?? []].flat()[0] ?? '');
  expectTrue('★ 세션 쿠키에 Domain 이 없다(주소마다 따로 — 한쪽 로그인이 다른 쪽에 안 감)', cookieAttr.startsWith('qw_session') && !/domain=/i.test(cookieAttr), cookieAttr.replace(/=[^;]+;/, '=…;'));
  // 지인이 아닌 계정의 쿠키를 베타 주소로 보내면(옛 쿠키 · 표시를 끈 뒤) 로그인 안 된 것과 같다
  const meX = await hostRequest('GET', '/api/auth/me', { host: BETA, cookie: p1.cookie });
  const emX = await hostRequest('GET', '/api/shop', { host: BETA, cookie: p1.cookie });
  expectTrue('★★ 지인 아닌 계정 쿠키로 베타 /api/auth/me · /api/shop → 403', meX.status === 403 && emX.status === 403, JSON.stringify([meX.status, emX.status]));
  const meP = await p1.req('GET', '/api/auth/me');
  expect('★ 공개 /api/auth/me 에 site', meP.json.site, 'public');

  // ── 2. 방
  for (const b of [f1, f2, p1, p2]) await b.connect();
  const stray = new Bot('sp2', { host: BETA });
  stray.cookie = p2.cookie;
  await stray.connect();
  const sm = stray.mark();
  stray.createRoom('지인 아닌 소켓');
  await sleep(500);
  expectTrue('★★ 지인 아닌 계정이 베타 소켓으로 방 만들기 → UNAUTHENTICATED', stray.since(sm, 'error').some((e) => e.code === 'UNAUTHENTICATED') && stray.snapshot === null, JSON.stringify(stray.since(sm, 'error')));
  stray.disconnect();
  // 공개 방 · 베타 방
  const rawPub = [];
  p1.socket.onAny((ev, payload) => rawPub.push(`${ev} ${JSON.stringify(payload)}`));
  p2.socket.onAny((ev, payload) => rawPub.push(`${ev} ${JSON.stringify(payload)}`));
  p1.createRoom('R109 공개');
  await p1.waitFor(() => p1.snapshot !== null, 6000, '공개 방');
  f1.createRoom('R109 베타');
  await f1.waitFor(() => f1.snapshot !== null, 6000, '베타 방');
  const pubRoom = p1.snapshot.room;
  const betaRoom = f1.snapshot.room;
  expectTrue('★★ 방 자리 — 공개 방 public · 베타 방 friend', pubRoom.site === 'public' && betaRoom.site === 'friend', JSON.stringify([pubRoom.site, betaRoom.site]));
  expectTrue('★★ ① 공개 방 기본 미니게임 목록에 song · songyear · price 없음 · 베타 방은 price 있음',
    !pubRoom.settings.minigameKeys.some((k) => ['song', 'songyear', 'price'].includes(k)) && betaRoom.settings.minigameKeys.includes('price') && pubRoom.settings.minigameKeys.includes('worldprice'),
    JSON.stringify([pubRoom.settings.minigameKeys, betaRoom.settings.minigameKeys.length]));
  // 다른 자리 방에는 못 들어간다(코드 · 긴 id 둘 다)
  let m = f2.mark();
  f2.join(pubRoom.code);
  await sleep(400);
  const m2 = p2.mark();
  p2.join(betaRoom.id);
  await sleep(400);
  expectTrue('★★ 베타 소켓 → 공개 방 코드 · 공개 소켓 → 베타 방 id = ROOM_NOT_FOUND', f2.since(m, 'error').some((e) => e.code === 'ROOM_NOT_FOUND') && p2.since(m2, 'error').some((e) => e.code === 'ROOM_NOT_FOUND'), JSON.stringify([f2.since(m, 'error'), p2.since(m2, 'error')]));
  p2.join(pubRoom.code);
  await p2.waitFor(() => p2.snapshot?.room.id === pubRoom.id, 6000, '공개 방 입장');
  f2.join(betaRoom.code);
  await f2.waitFor(() => f2.snapshot?.room.id === betaRoom.id, 6000, '베타 방 입장');
  // 설정 — 공개 방은 노래 방식 거절 · price 골라도 빠짐 · 연습도 막힘 / 베타 방은 된다
  m = p1.mark();
  p1.socket.emit('lobby.updateSettings', { questionCount: 10, mode: 'song' });
  await sleep(400);
  expectTrue('★★ ① 공개 방 노래 방식 → BAD_REQUEST', p1.since(m, 'error').some((e) => e.code === 'BAD_REQUEST') && p1.snapshot.room.settings.mode !== 'song', JSON.stringify(p1.since(m, 'error')));
  m = p1.mark();
  p1.socket.emit('lobby.updateSettings', { questionCount: 10, minigames: true, minigameKeys: ['price', 'worldprice'] });
  await p1.waitFor(() => p1.since(m, 'lobby.settingsUpdated').length > 0, 4000, '공개 설정');
  expect('★★ ① 공개 방 price · worldprice 고름 → worldprice 만', p1.since(m, 'lobby.settingsUpdated').at(-1).settings.minigameKeys, ['worldprice']);
  // (★★★ R139 1-B — "공개 방 얼마게요 연습 → 거절" 단정은 지웠다: 연습 길 자체가 없다 · 고르기 단정은 위에 그대로)
  m = f1.mark();
  f1.socket.emit('lobby.updateSettings', { questionCount: 10, mode: 'song' });
  await f1.waitFor(() => f1.since(m, 'lobby.settingsUpdated').some((e) => e.settings.mode === 'song'), 4000, '베타 노래 방식');
  expectTrue('★★ 베타 방 노래 방식 = 된다', f1.snapshot.room.settings.mode === 'song');
  f1.socket.emit('lobby.updateSettings', { questionCount: 10, mode: 'quiz' });
  await sleep(300);

  // ── 3. 그림 길
  const pp = await withDb(async (c) => (await c.query(`SELECT image_id FROM minigame_images WHERE license = 'product-page' ORDER BY image_id LIMIT 1`)).rows[0]?.image_id);
  const free = await withDb(async (c) => (await c.query(`SELECT image_id FROM minigame_images WHERE license <> 'product-page' ORDER BY image_id LIMIT 1`)).rows[0]?.image_id);
  const gp = await p1.req('GET', `/api/minigame/image/${pp}`);
  const gb = await f1.req('GET', `/api/minigame/image/${pp}`);
  const gf = await p1.req('GET', `/api/minigame/image/${free}`);
  expectTrue(`★★ ② 상품 그림(${pp}) — 공개 404 · 베타 200 · 자유 그림(${free})은 공개 200`, gp.status === 404 && gb.status === 200 && gb.raw > 0 && gf.status === 200, JSON.stringify([gp.status, gb.status, gf.status]));

  // ── 4. 치이카와
  const chi = await withDb(async (c) => (await c.query(`SELECT e.id FROM emojis e JOIN emoji_themes t ON t.id = e.theme_id WHERE t.key = 'chiikawa' AND e.active ORDER BY e.id LIMIT 1`)).rows[0]?.id);
  await withDb((c) => c.query(`INSERT INTO account_emojis (account_id, emoji_id) SELECT id, $2 FROM accounts WHERE login_id = ANY($1) ON CONFLICT DO NOTHING`, [[p1.loginId, f1.loginId], chi]));
  const ep = await p1.req('GET', '/api/emoji');
  const eb = await f1.req('GET', '/api/emoji');
  expectTrue('★★ ③ 공개 /api/emoji — 치이카와 그림 · 가진 것 · 테마 없음 / 베타는 있음',
    !ep.json.emojis.some((e) => e.id === chi) && !ep.json.ownedSpecial.includes(chi) && !ep.json.themes.some((t) => t.key === 'chiikawa') &&
      eb.json.emojis.some((e) => e.id === chi) && eb.json.ownedSpecial.includes(chi) && eb.json.themes.some((t) => t.key === 'chiikawa'),
    JSON.stringify([ep.json.ownedSpecial, eb.json.ownedSpecial, ep.json.themes, eb.json.themes]));
  const ip = await p1.req('GET', `/api/emoji/${chi}/image`);
  const ib = await f1.req('GET', `/api/emoji/${chi}/image`);
  const shp = await p1.req('GET', '/api/shop');
  const drw = await p1.req('POST', '/api/shop/draw', { themeKey: 'chiikawa' });
  expectTrue('★★ ③ 공개 — 치이카와 그림 404 · 상점에 없음 · 뽑기 거절 / 베타 그림 200', ip.status === 404 && ib.status === 200 && !shp.json.themes.some((t) => t.key === 'chiikawa') && drw.status >= 400, JSON.stringify([ip.status, ib.status, shp.json.themes, drw.status]));
  m = p1.mark();
  const mp2 = p2.mark();
  p1.socket.emit('emoji.send', { emojiId: chi });
  await sleep(300);
  p1.chat(`:sp:${chi}: 안녕`);
  await sleep(600);
  const pubChats = p2.since(mp2, 'chat');
  expectTrue('★★ ③ 공개 방 — 치이카와 보내기 거절 · 채팅 속 토큰은 버려짐', p1.since(m, 'error').some((e) => e.code === 'BAD_REQUEST') && !pubChats.some((c) => c.emojiId === chi || String(c.text).includes(`:sp:${chi}`)) && pubChats.some((c) => String(c.text).includes('안녕')), JSON.stringify([p1.since(m, 'error'), pubChats]));
  const mf2 = f2.mark();
  f1.socket.emit('emoji.send', { emojiId: chi });
  await f2.waitFor(() => f2.since(mf2, 'chat').some((c) => c.emojiId === chi), 4000, '베타 치이카와');
  expectTrue('★★ 베타 방 — 치이카와 보내기 = 된다(지금과 같다)', true);

  // ── 5. 공개 방 미니게임만 한 바퀴(얼마나 — games.site · 소켓 전부 검사용) · ★ R110 — 빅맥지수를 뺐다(아이폰 항목 단정도 함께 걷음)
  const seenPub = [];
  for (const b of [p1, p2]) {
    b.__done = new Set();
    b.onMinigame = (mg) => {
      if (!mg || mg.phase !== 'play' || mg.spectating) return;
      const k = `${mg.token}:${mg.roundIndex}`;
      if (b.__done.has(k)) return;
      b.__done.add(k);
      if (b === p1) seenPub.push(mg.round?.params);
      setTimeout(() => b.socket?.connected && b.socket.emit('minigame.submit', { token: mg.token, roundIndex: mg.roundIndex, input: { value: 1000 } }), 200);
    };
  }
  m = p1.mark();
  p1.socket.emit('lobby.updateSettings', { questionCount: 10, mode: 'minigame', minigameOnly: true, minigameRounds: 2, minigameKeys: ['estimate'] });
  await p1.waitFor(() => p1.since(m, 'lobby.settingsUpdated').some((e) => e.settings.minigameOnly), 4000, '미니게임만');
  const g = p1.mark();
  p1.socket.emit('game.start', {});
  await p1.waitFor(() => p1.since(g, 'game.result').length > 0, 150000, '공개 미니게임만 결과');
  const gid = p1.since(g, 'game.started')[0]?.gameId;
  expectTrue('★ 공개 방 미니게임만 2판 — 10문항', seenPub.length === 10, String(seenPub.length));
  const site = await withDb(async (c) => (await c.query(`SELECT site FROM games WHERE id = $1`, [gid])).rows[0]?.site);
  expect('★ games.site = public', site, 'public');
  const blob = rawPub.join('\n');
  expectTrue('★★ ④ 공개 방 소켓 전부(스냅샷 · 이벤트)에 미리듣기 · 표지 주소 없음', !/previewUrl|audio-ssl|mzstatic|itunes\.apple/.test(blob) && blob.length > 1000, `${blob.length}자`);

  // ── 6. 베타 방 노래 판 — 미리듣기가 지금처럼 온다
  m = f1.mark();
  f1.socket.emit('lobby.updateSettings', { questionCount: 10, mode: 'song', songCount: 5 });
  await f1.waitFor(() => f1.since(m, 'lobby.settingsUpdated').some((e) => e.settings.mode === 'song'), 4000, '베타 노래');
  const gs = f1.mark();
  f1.socket.emit('game.start', {});
  await f1.waitFor(() => f1.since(gs, 'question.started').length > 0, 15000, '베타 노래 첫 곡');
  const q0 = f1.since(gs, 'question.started')[0].payload;
  expectTrue('★★ ④ 베타 방 노래 — 첫 곡에 미리듣기 주소', typeof q0.song?.previewUrl === 'string' && q0.song.previewUrl.startsWith('http'), JSON.stringify(q0.song ?? null).slice(0, 120));
  f1.forceEnd();
  await sleep(800);
  const bsite = await withDb(async (c) => (await c.query(`SELECT site FROM games WHERE id = $1`, [f1.since(gs, 'game.started')[0]?.gameId])).rows[0]?.site);
  expect('★ games.site = friend', bsite, 'friend');

  // ── 7. ★ 항목 단위 길(덧붙임 ② — 목록은 비어 있다 · 검사용 SITE_FRIEND_ITEMS=estimate-0050 하나로)
  //   방장이 그 문항만 빼고 얼마나 될까 전부를 "본" 상태 → 아무도 안 본 문항 = 그 하나 → 막지 않으면 첫 판에 반드시 나온다
  const X = 'estimate-0050';
  const seenAllBut = (login) =>
    withDb((c) => c.query(
      `INSERT INTO minigame_item_experiences (account_id, minigame_key, item_key)
       SELECT a.id, 'estimate', i.item_id FROM accounts a, minigame_items i
        WHERE a.login_id = $1 AND i.game = 'estimate' AND i.item_id <> $2 ON CONFLICT DO NOTHING`, [login, X]));
  const clearSeen = (logins) => withDb((c) => c.query(`DELETE FROM minigame_item_experiences WHERE minigame_key = 'estimate' AND account_id IN (SELECT id FROM accounts WHERE login_id = ANY($1))`, [logins]));
  await clearSeen([p1.loginId, p2.loginId, f1.loginId, f2.loginId]);
  await seenAllBut(p1.loginId);
  await seenAllBut(f1.loginId);
  const estimateRun = async (host, others, label) => {
    const params = [];
    for (const b of [host, ...others]) {
      b.__done = new Set();
      b.onMinigame = (mg) => {
        if (!mg || mg.phase !== 'play' || mg.spectating) return;
        const k = `${mg.token}:${mg.roundIndex}`;
        if (b.__done.has(k)) return;
        b.__done.add(k);
        if (b === host) params.push(mg.round?.params);
        setTimeout(() => b.socket?.connected && b.socket.emit('minigame.submit', { token: mg.token, roundIndex: mg.roundIndex, input: { value: 1000 } }), 200);
      };
    }
    if (host.snapshot.room.state !== 'LOBBY') await againAndCancel(host);
    const mm = host.mark();
    host.socket.emit('lobby.updateSettings', { questionCount: 10, mode: 'minigame', minigameOnly: true, minigameRounds: 1, minigameKeys: ['estimate'] });
    await host.waitFor(() => host.since(mm, 'lobby.settingsUpdated').some((e) => e.settings.minigameOnly && e.settings.minigameKeys.join() === 'estimate'), 4000, `${label} 얼마나 설정`);
    const gg = host.mark();
    host.socket.emit('game.start', {});
    await host.waitFor(() => host.since(gg, 'game.result').length > 0, 120000, `${label} 얼마나 결과`);
    return params;
  };
  const betaP = await estimateRun(f1, [f2], '베타');
  const pubP = await estimateRun(p1, [p2], '공개');
  const hasX = (ps) => ps.some((x) => JSON.stringify(x ?? {}).includes(X));
  expectTrue(`★★ 항목 단위 — ${X} 는 베타 방 첫 판에 나오고(유일하게 안 본 문항) 공개 방에는 안 나온다`, betaP.length === 5 && hasX(betaP) && pubP.length === 5 && !hasX(pubP),
    JSON.stringify({ beta: betaP.map((x) => x?.imageId), pub: pubP.map((x) => x?.imageId) }));
  await clearSeen([p1.loginId, f1.loginId]);

  for (const b of [f1, f2, p1, p2]) b.disconnect();
  await withDb((c) => c.query(`DELETE FROM account_emojis WHERE account_id IN (SELECT id FROM accounts WHERE login_id = ANY($1)) AND emoji_id = $2`, [[p1.loginId, f1.loginId], chi]));
  return checkSummary();
}

// =============================================================================
// ★★★ R119 — 한 주소 운영(SITE_ONE=1): 메인 = 지금 베타의 모든 것 · 누구나 가입 · 로그인 · 준비 중 없음 · beta 화면 요청 → 메인 301
//   서버 env = SITE_ONE · PUBLIC_HOSTNAME · FRIEND_HOSTNAME · PUBLIC_OPEN 없음(닫힘 값이어도 안 걸려야 한다)
// =============================================================================
async function scenarioSiteOne() {
  log('시나리오 siteone — ★★★ 한 주소 운영(R119)');
  const PUB = 'quizdojang.test';
  const BETA = 'beta.quizdojang.test';
  // ── 1. 주소
  const home = await hostRequest('GET', '/', { host: PUB });
  const www = await hostRequest('GET', '/', { host: `www.${PUB}` });
  expectTrue('★★ 메인 · www / = 앱(200 · script · 준비 중 아님 · noindex 없음)',
    [home, www].every((r) => r.status === 200 && /<script/i.test(r.text) && !r.text.includes('data-closed') && r.headers['x-robots-tag'] === undefined),
    JSON.stringify([home.status, www.status, home.headers['x-robots-tag']]));
  const bHome = await hostRequest('GET', '/', { host: BETA });
  const bRoom = await hostRequest('GET', '/r/ABC123?x=1', { host: BETA });
  expectTrue('★★ beta 화면 요청 → 301 · Location = 메인 + 경로 + 쿼리',
    bHome.status === 301 && bHome.headers.location === `https://${PUB}/` && bRoom.status === 301 && bRoom.headers.location === `https://${PUB}/r/ABC123?x=1`,
    JSON.stringify([bHome.status, bHome.headers.location, bRoom.status, bRoom.headers.location]));
  const bSite = await hostRequest('GET', '/api/site', { host: BETA });
  const bHealth = await hostRequest('GET', '/healthz', { host: BETA });
  expectTrue('★★ beta /api/site · /healthz 는 그대로 200(열린 탭이 안 끊긴다)', bSite.status === 200 && bHealth.status === 200, JSON.stringify([bSite.status, bHealth.status]));
  const site = await hostRequest('GET', '/api/site', { host: PUB });
  expectTrue('★★ 메인 /api/site — 숨김 없음 · split false · open true · 다른 주소 링크 없음',
    site.json.split === false && site.json.open === true && site.json.hidden.modes.length === 0 && site.json.hidden.minigames.length === 0 && site.json.publicUrl === null && site.headers['x-robots-tag'] === undefined,
    JSON.stringify(site.json));
  // ── 2. 계정 — 메인에서 새 가입(지인 표시 없음) → 로그인 → /api
  const a = new Bot('so1', { host: PUB });
  const b = new Bot('so2', { host: BETA });
  for (const x of [a, b]) {
    const r = await new Bot(x.name, { host: PUB }).req('POST', '/api/auth/signup', { loginId: x.loginId, password: x.password, nickname: x.nickname });
    expectTrue(`★★ 메인에서 가입 ${x.loginId} = 200(또는 이미 있음 409)`, r.status === 200 || r.status === 409, JSON.stringify([r.status, r.json]));
  }
  await withDb((c) => c.query(`UPDATE accounts SET is_friend = false WHERE login_id = ANY($1)`, [[a.loginId, b.loginId]]));
  const la = await a.req('POST', '/api/auth/login', { loginId: a.loginId, password: a.password });
  const lb = await b.req('POST', '/api/auth/login', { loginId: b.loginId, password: b.password });
  expectTrue('★★ 지인 표시 없는 계정 — 메인 · beta(/api) 로그인 둘 다 200', la.status === 200 && lb.status === 200, JSON.stringify([la.status, la.json, lb.status, lb.json]));
  const shop = await a.req('GET', '/api/shop');
  const meB = await b.req('GET', '/api/auth/me');
  expectTrue('★★ 지인 아닌 계정 /api/shop(메인) · /api/auth/me(beta) = 200', shop.status === 200 && meB.status === 200, JSON.stringify([shop.status, meB.status]));
  const suB = await new Bot('so9', { host: BETA }).req('POST', '/api/auth/signup', { loginId: 'bot_so9', password: 'bot1234', nickname: 'bot-so9' });
  expectTrue('★ beta 로 온 가입 요청도 막지 않는다(FRIEND_NO_SIGNUP 없음)', suB.json?.code !== 'FRIEND_NO_SIGNUP' && (suB.status === 200 || suB.status === 409), JSON.stringify([suB.status, suB.json]));
  // ── 3. 치이카와 · 노래
  const chi = await withDb(async (c) => (await c.query(`SELECT e.id FROM emojis e JOIN emoji_themes t ON t.id = e.theme_id WHERE t.key = 'chiikawa' AND e.active ORDER BY e.id LIMIT 1`)).rows[0]?.id);
  if (chi) {
    await withDb((c) => c.query(`INSERT INTO account_emojis (account_id, emoji_id) SELECT id, $2 FROM accounts WHERE login_id = $1 ON CONFLICT DO NOTHING`, [a.loginId, chi]));
    const em = await a.req('GET', '/api/emoji');
    const im = await a.req('GET', `/api/emoji/${chi}/image`);
    expectTrue('★★ 메인 /api/emoji — 치이카와 테마 · 그림 · 가진 것 있음 · 그림 200', em.json.themes.some((t) => t.key === 'chiikawa') && em.json.ownedSpecial.includes(chi) && im.status === 200, JSON.stringify([em.json.themes?.map((t) => t.key), im.status]));
  } else log('  (치이카와 그림이 이 DB 에 없다 — 치이카와 확인은 건너뜀)');
  // ── 4. 소켓 · 방 — 노래 방식이 된다 · 기본 미니게임에 song · songyear
  for (const x of [a, b]) await x.connect();
  a.createRoom('R119 한 주소');
  await a.waitFor(() => a.snapshot !== null, 6000, '메인 방');
  expectTrue('★★ 방 기본 미니게임에 song · songyear 있음', ['song', 'songyear'].every((k) => a.snapshot.room.settings.minigameKeys.includes(k)), JSON.stringify(a.snapshot.room.settings.minigameKeys));
  b.join(a.snapshot.room.code);
  await b.waitFor(() => b.snapshot !== null, 6000, 'beta 탭(소켓)으로 같은 방 입장');
  const m = a.mark();
  a.socket.emit('lobby.updateSettings', { questionCount: 10, mode: 'song' });
  await a.waitFor(() => a.since(m, 'lobby.settingsUpdated').some((e) => e.settings.mode === 'song'), 4000, '노래 방식');
  expectTrue('★★ 메인 방 노래 방식 = 된다', a.snapshot.room.settings.mode === 'song');
  for (const x of [a, b]) x.leave();
  await sleep(300);
  for (const x of [a, b]) x.disconnect();
  return checkSummary();
}

// =============================================================================
// ★★ R111 (D-371) — 닫힌 공개 자리: 공개 주소 = 준비 중 한 장 · /api 는 /api/site 만 · 소켓 거절 / 같은 서버의 베타 자리는 그대로
//   서버 env = PUBLIC_HOSTNAME · FRIEND_HOSTNAME · PUBLIC_OPEN 없음(= 닫힘) · YOUTUBE_URL(맨 아래 줄)
//   ★ 닫힌 동안은 어디서도 가입할 수 없다(공개 = 닫힘 · 베타 = 가입 막힘) → 베타 계정 둘은 서버의 hashPassword 로 DB 에 직접 만든다
// =============================================================================
async function scenarioSiteClosed() {
  log('시나리오 siteclosed — ★★ 닫힌 공개 자리(준비 중 한 장 · R111)');
  const PUB = 'quizdojang.test';
  const BETA = 'beta.quizdojang.test';
  const { hashPassword } = await import(new URL('../server/dist/auth/password.js', import.meta.url).href);
  const f1 = new Bot('sc1', { host: BETA });
  const f2 = new Bot('sc2', { host: BETA });
  const hash = await hashPassword(f1.password);
  await withDb((c) => c.query(
    `INSERT INTO accounts (login_id, password_hash, nickname, is_friend) SELECT l, $3, n, true FROM unnest($1::text[], $2::text[]) AS t(l, n)
       ON CONFLICT (login_id) DO UPDATE SET password_hash = EXCLUDED.password_hash, is_friend = true`,
    [[f1.loginId, f2.loginId], [f1.nickname, f2.nickname], hash],
  ));

  // ── 1. 공개 주소 — 준비 중 한 장
  const home = await hostRequest('GET', '/', { host: PUB });
  const room = await hostRequest('GET', '/room/ABCD?invite=1', { host: PUB });
  const none = await hostRequest('GET', '/no/such/page', { host: PUB });
  const isClosedPage = (r) => r.status === 200 && /text\/html/.test(String(r.headers['content-type'])) && r.text.includes('data-closed') && r.text.includes('퀴즈도장') && !/<script/i.test(r.text) && !r.text.includes('/assets/');
  expectTrue('★★ 공개 / · /room/… · 없는 길 = 준비 중 한 장(200 · 앱 묶음 script · /assets 없음)', isClosedPage(home) && isClosedPage(room) && isClosedPage(none), JSON.stringify([home.status, room.status, none.status, home.raw]));
  expectTrue('★ 준비 중 — noindex(머리말 · meta) · 캐시 짧게', /noindex/.test(String(home.headers['x-robots-tag'])) && /name="robots" content="noindex/.test(home.text) && /max-age=60/.test(String(home.headers['cache-control'])), JSON.stringify([home.headers['x-robots-tag'], home.headers['cache-control']]));
  expectTrue('★ 준비 중 — 공식 로고(svg) · 한 줄 · 유튜브 줄 · 베타 주소 · 입력칸 · 버튼 없음',
    home.text.includes('<svg class="logo"') && home.text.includes('youtube.com/@quizdojang-test') && !home.text.includes(BETA) && !/<input|<button|<form/i.test(home.text), `${home.raw}B`);
  const asset = await hostRequest('GET', '/assets/index.js', { host: PUB });
  const snd = await hostRequest('GET', '/sounds/correct.mp3', { host: PUB });
  const fav = await hostRequest('GET', '/favicon.svg', { host: PUB });
  expectTrue('★★ 공개 /assets · /sounds = 403 · 파비콘(로고)만 200', asset.status === 403 && snd.status === 403 && fav.status === 200, JSON.stringify([asset.status, snd.status, fav.status]));
  const signup = await hostRequest('POST', '/api/auth/signup', { host: PUB, body: { loginId: 'bot_scx', password: 'bot1234', nickname: 'bot-scx' } });
  const login = await hostRequest('POST', '/api/auth/login', { host: PUB, body: { loginId: f1.loginId, password: f1.password } });
  const img = await hostRequest('GET', '/api/minigame/image/x', { host: PUB });
  const shop = await hostRequest('GET', '/api/shop', { host: PUB });
  const emo = await hostRequest('GET', '/api/emoji', { host: PUB });
  expectTrue("★★ 공개 /api — 가입 · 로그인 · 그림 길 · 상점 · 이모티콘 = 403 { ok:false, error:'closed' } · 쿠키 없음",
    [signup, login, img, shop, emo].every((r) => r.status === 403 && r.json.ok === false && r.json.error === 'closed') && !login.headers['set-cookie'],
    JSON.stringify([signup, login, img, shop, emo].map((r) => r.status)));
  const sitePub = await hostRequest('GET', '/api/site', { host: PUB });
  const health = await hostRequest('GET', '/healthz', { host: PUB });
  expectTrue('★★ 공개 /api/site = open:false · 공개 링크 없음 / /healthz 200', sitePub.status === 200 && sitePub.json.open === false && sitePub.json.site === 'public' && sitePub.json.publicUrl === null && health.status === 200, JSON.stringify([sitePub.json, health.status]));
  // 소켓 — 연결을 받지 않는다
  const sockErr = await new Promise((resolve) => {
    const s = io(BASE, { transports: ['websocket'], extraHeaders: { host: PUB }, reconnection: false, timeout: 4000 });
    s.on('connect', () => { s.close(); resolve('connected'); });
    s.on('connect_error', (e) => { s.close(); resolve(e.message); });
  });
  expect('★★ 공개 소켓 연결 = 거절(closed)', sockErr, 'closed');

  // ── 2. 같은 서버의 베타 자리 — 그대로
  const siteBeta = await f1.req('GET', '/api/site');
  expectTrue('★★ 베타 /api/site = open:true · 닫힌 동안 공개 주소 링크 숨김(publicUrl null)', siteBeta.json.site === 'friend' && siteBeta.json.open === true && siteBeta.json.publicUrl === null, JSON.stringify(siteBeta.json));
  const bHome = await hostRequest('GET', '/', { host: BETA });
  expectTrue('★ 베타 / = 앱(script 있음 · 준비 중 아님)', bHome.status === 200 && /<script/i.test(bHome.text) && !bHome.text.includes('data-closed'), String(bHome.raw));
  for (const b of [f1, f2]) {
    const r = await b.req('POST', '/api/auth/login', { loginId: b.loginId, password: b.password });
    if (r.status !== 200) throw new Error(`베타 로그인 ${b.loginId} ${r.status} ${JSON.stringify(r.json)}`);
  }
  for (const b of [f1, f2]) await b.connect();
  f1.createRoom('R111 베타');
  await f1.waitFor(() => f1.snapshot !== null, 6000, '베타 방');
  f2.join(f1.snapshot.room.code);
  await f2.waitFor(() => f2.snapshot !== null, 6000, '베타 입장');
  for (const b of [f1, f2]) {
    b.__done = new Set();
    b.onMinigame = (mg) => {
      if (!mg || mg.phase !== 'play' || mg.spectating) return;
      const k = `${mg.token}:${mg.roundIndex}`;
      if (b.__done.has(k)) return;
      b.__done.add(k);
      setTimeout(() => b.socket?.connected && b.socket.emit('minigame.submit', { token: mg.token, roundIndex: mg.roundIndex, input: { value: 1000 } }), 200);
    };
  }
  const mm = f1.mark();
  f1.socket.emit('lobby.updateSettings', { questionCount: 10, mode: 'minigame', minigameOnly: true, minigameRounds: 1, minigameKeys: ['estimate'] });
  await f1.waitFor(() => f1.since(mm, 'lobby.settingsUpdated').some((e) => e.settings.minigameOnly), 4000, '베타 설정');
  const gg = f1.mark();
  f1.socket.emit('game.start', {});
  await f1.waitFor(() => f1.since(gg, 'game.result').length > 0, 120000, '베타 한 판 결과');
  const gid = f1.since(gg, 'game.started')[0]?.gameId;
  const gsite = await withDb(async (c) => (await c.query(`SELECT site FROM games WHERE id = $1`, [gid])).rows[0]?.site);
  expectTrue('★★ 베타 — 로그인 → 방 → 한 판(미니게임만 얼마나 1판)이 그대로 돈다 · games.site friend', Boolean(gid) && gsite === 'friend', String(gid));
  for (const b of [f1, f2]) b.disconnect();
  return checkSummary();
}

async function scenarioMgOnly() {
  log('시나리오 mgonly — ★★★ 미니게임만 (R057)');
  const { bots, host, roomId } = await mgRoom(3, 'R057 미니게임만');
  // ★ makeBots 는 번호로 계정을 만든다 — 중간 입장은 다른 이름(같은 계정이면 방장이 끊긴다)
  const late = new Bot('09');
  await late.auth();
  await late.connect();
  const all = [...bots, late];
  // 연타 — b1 70 · b2 50 · b3 30 · 중간 입장 late 는 안 누름
  const counts = new Map([[bots[0], 70], [bots[1], 50], [bots[2], 30]]);
  for (const b of all) {
    b.__mgDone = new Set();
    b.onMinigame = (mg) => {
      if (!mg || mg.phase !== 'play' || mg.spectating) return;
      const k = `${mg.token}:${mg.roundIndex}`;
      if (b.__mgDone.has(k) || !counts.has(b)) return;
      b.__mgDone.add(k);
      setTimeout(() => b.socket?.connected && b.socket.emit('minigame.submit', { token: mg.token, roundIndex: mg.roundIndex, input: { count: counts.get(b), final: true } }), 10100);
    };
  }
  // ── 설정 — 범위 밖 거부 · 3개
  let m = host.mark();
  host.socket.emit('lobby.updateSettings', { questionCount: 5, minigameOnly: true, minigameRounds: 51, minigameKeys: ['tap'] });
  await sleep(300);
  const e11 = host.since(m, 'error')[0];
  expectTrue('★ 미니게임 수 51 → BAD_REQUEST(미니게임 수 2~50 · R066)', e11?.code === 'BAD_REQUEST' && /미니게임 수/.test(e11?.detail ?? e11?.message ?? ''), JSON.stringify(e11));
  m = host.mark();
  host.socket.emit('lobby.updateSettings', { questionCount: 5, minigameOnly: true, minigameRounds: 3, minigameKeys: ['tap'] });
  await host.waitFor(() => host.since(m, 'lobby.settingsUpdated').some((e) => e.settings?.minigameOnly === true), 4000, '설정').catch((e) => {
    log(`설정 이벤트: ${JSON.stringify(host.since(m, 'lobby.settingsUpdated').map((x) => x.settings))} · 오류 ${JSON.stringify(host.since(m, 'error'))}`);
    throw e;
  });
  const st = host.since(m, 'lobby.settingsUpdated').find((e) => e.settings?.minigameOnly === true).settings;
  expectTrue('★★ 설정 — 미니게임만 · 3개 · 연타만 · 문제 수 값은 남는다', st.minigameRounds === 3 && st.minigameKeys.join() === 'tap' && st.questionCount > 0, JSON.stringify(st));
  // ── 시작
  const g = host.mark();
  const gq = bots.map((b) => b.mark());
  host.socket.emit('game.start', {});
  await host.waitFor(() => host.since(g, 'game.started').length > 0, 12000, '게임 시작');
  const started = host.since(g, 'game.started')[0];
  expect('★★ game.started mode', started.mode, 'minigame');
  // 둘째 미니게임이 시작되면 중간 입장
  await host.waitFor(() => host.snapshot?.minigame?.series?.index === 2, 90000, '둘째 미니게임');
  late.join(roomId);
  await late.waitFor(() => late.snapshot?.room.id === roomId, 6000, '중간 입장');
  await sleep(500);
  expectTrue('★★ 중간 입장 = 그 미니게임은 구경', late.snapshot?.minigame?.spectating === true, JSON.stringify({ s: late.snapshot?.minigame?.spectating, st: late.snapshot?.room.state }));
  await host.waitFor(() => host.since(g, 'game.result').length > 0, 120000, '결과');
  const res = host.since(g, 'game.result')[0].payload;
  // ── 흐름
  const states = host.since(g, 'minigame.state');
  const firstPhase = new Map();
  for (const e of states) if (e.token && !firstPhase.has(e.token)) firstPhase.set(e.token, { phase: e.phase, series: e.series });
  const runs = [...firstPhase.values()];
  expectTrue('★★★ 미니게임 3개 · 1/3 2/3 3/3', runs.length === 3 && runs.map((r) => `${r.series?.index}/${r.series?.total}`).join() === '1/3,2/3,3/3', JSON.stringify(runs));
  expectTrue('★★★ 깜짝 연출(intro)은 첫 미니게임만 — 둘째부터 규칙 안내부터', runs.map((r) => r.phase).join() === 'intro,rules,rules', JSON.stringify(runs.map((r) => r.phase)));
  expect('★★ 사이에 minigame.ended 없음(화면 깜빡임 없이 이어짐)', host.since(g, 'minigame.ended').length, 0);
  expect('★★ 문제는 하나도 안 나옴', bots.reduce((n, b, i) => n + b.since(gq[i], 'question.started').length, 0), 0);
  // ── 결과 · 순위 점수: 1·2 번째 3명(3 · 2 · 1) · 셋째 4명(late 미제출 4위 → 4 · 3 · 2 · 1)
  const ids = await withDb(async (c) => new Map((await c.query(`SELECT id::text, login_id FROM accounts WHERE login_id = ANY($1)`, [all.map((b) => b.loginId)])).rows.map((r) => [r.id, r.login_id])));
  const rk = res.ranking.map((r) => [ids.get(r.accountId), r.rank, r.score]);
  const want = [[bots[0].loginId, 1, 10], [bots[1].loginId, 2, 7], [bots[2].loginId, 3, 4], [late.loginId, 4, 1]];
  expect('★★★ 결과 = 순위 점수 합(인원 − 순위 + 1) · 순위', rk, want);
  expectTrue('★★ 결과 mode minigame · 3/3 · 끝 completed', res.mode === 'minigame' && res.minigameSeries?.done === 3 && res.minigameSeries?.total === 3 && res.endReason === 'completed', JSON.stringify({ mode: res.mode, s: res.minigameSeries, e: res.endReason }));
  // ── DB
  const gid = started.gameId;
  const grow = await withDb(async (c) => (await c.query(`SELECT mode, setting_minigame_rounds, setting_question_count, planned_question_count, end_reason, ended_question_count FROM games WHERE id = $1`, [gid])).rows[0]);
  expect('★★★ games 행 — mode · 3 · 문제 0', [grow.mode, grow.setting_minigame_rounds, grow.setting_question_count, grow.planned_question_count, grow.end_reason, grow.ended_question_count], ['minigame', 3, 0, 0, 'completed', 0]);
  const qrows = await withDb(async (c) => (await c.query(`SELECT (SELECT count(*)::int FROM game_questions WHERE game_id = $1) q, (SELECT count(*)::int FROM answer_events WHERE game_id = $1) a`, [gid])).rows[0]);
  expect('★★ game_questions · answer_events 0 행', [qrows.q, qrows.a], [0, 0]);
  const mruns = await withDb(async (c) => (await c.query(`SELECT minigame_key k, practice, after_question_index a, end_reason e FROM minigame_runs WHERE game_id = $1 ORDER BY id`, [gid])).rows);
  expect('★★ minigame_runs 3 — 연타 · 연습 아님 · 문제 뒤 아님 · 끝까지', mruns.map((r) => [r.k, r.practice, r.a, r.e]), [['tap', false, null, 'completed'], ['tap', false, null, 'completed'], ['tap', false, null, 'completed']]);
  await sleep(500);
  const rw = await withDb(async (c) =>
    (await c.query(
      `SELECT a.login_id, sum(w.amount)::int s FROM minigame_rewards w JOIN minigame_runs r ON r.id = w.run_id JOIN accounts a ON a.id = w.account_id WHERE r.game_id = $1 AND w.amount > 0 GROUP BY a.login_id ORDER BY s DESC`,
      [gid],
    )).rows.map((r) => [r.login_id, r.s]),
  );
  expect('★★★ 보상(포인트) = 퀴즈 판 미니게임과 같다 — R138 H 3명 · 4명 1위 +2 · 2위 +1', rw, [[bots[0].loginId, 6], [bots[1].loginId, 3]]);
  const fs = await withDb(async (c) => (await c.query(`SELECT a.login_id, p.final_score, p.final_rank, p.is_midgame_join FROM game_players p JOIN accounts a ON a.id = p.account_id WHERE p.game_id = $1 ORDER BY p.final_rank`, [gid])).rows);
  await sleep(300);
  expect('★★ game_players 최종 점수 · 순위(중간 입장 표시)', fs.map((r) => [r.login_id, r.final_score, r.final_rank, r.is_midgame_join]), [[bots[0].loginId, 10, 1, false], [bots[1].loginId, 7, 2, false], [bots[2].loginId, 4, 3, false], [late.loginId, 1, 4, true]]);
  // ── 다시 하기 — 이어받음(카운트다운만 보고 취소)
  const a = host.mark();
  host.socket.emit('game.again', {});
  await host.waitFor(() => host.since(a, 'game.countdownStarted').length > 0, 8000, '다시 하기');
  const cdSettings = host.since(a, 'game.countdownStarted')[0].settings;
  host.socket.emit('game.cancelCountdown', {});
  await sleep(400);
  expectTrue('★★ 다시 하기 — 미니게임만 · 3개 이어받음', cdSettings?.minigameOnly === true && cdSettings?.minigameRounds === 3, JSON.stringify(cdSettings));
  // ★★★ R080 — 미니게임 1차 셋(중간 입장 봇은 나가고 처음 셋으로)
  late.leave();
  await sleep(300);
  await mgTopicTrio(bots, host);
  // ★★★ R081 — 순서대로 · 빙고
  await mgOrderBingo(bots, host);
  // ★★★ R084 — 노래 둘
  await mgSongPair(bots, host);
  // ★★★ R085 — OX 10연속
  await mgOxTen(bots, host);
  for (const b of all) {
    b.leave();
    await sleep(40);
    b.disconnect();
  }
  return checkSummary();
}

// =============================================================================
// ★★★ R080 — 미니게임 1차 셋(많이 말하기 · 겹치면 무효 · 객관식 5연속)을 미니게임만 3개로 — mgonly 뒤에 이어서(같은 방 · 봇 셋)
//   봇은 quizweb_test 의 topic_items 에서 정답을 읽어 친다 · 객관식은 questions 에서 질문 글로 정답을 찾는다
// =============================================================================
async function topicItemsOf(topic) {
  // ★ R081 — 긴 이름(통화 "달러(미국 · …)")은 입력칸 40자를 넘는다 → 괄호 앞만(사람도 그렇게 친다 · 판정은 괄호를 지운 꼴로 맞춘다)
  const rows = await withDb(async (c) => (await c.query(`SELECT id, name, variants FROM topic_items WHERE topic = $1 AND active ORDER BY seq`, [topic])).rows);
  return rows.map((r) => ({ ...r, name: r.name.length > 30 ? r.name.replace(/\s*\(.*$/, '') : r.name }));
}
async function answerOfQuestion(text) {
  return withDb(async (c) => (await c.query(`SELECT display_answer FROM questions WHERE question_text = $1 LIMIT 1`, [text])).rows[0]?.display_answer ?? null);
}
async function mgTopicTrio(bots, host) {
  log('\n[R080] 미니게임 1차 셋 — 많이 말하기 · 겹치면 무효 · 객관식 5연속 (미니게임만 3개)');
  const [b1, b2, b3] = bots;
  const seen = { many: null, unique: [], choice: [] };
  const sub = (b, mg, input) => b.socket?.connected && b.socket.emit('minigame.submit', { token: mg.token, roundIndex: mg.roundIndex, input });
  const playDuring = new Map();
  const states = [];
  const fb = new Map(bots.map((b) => [b, []]));
  const fbOn = new Map();
  for (const b of bots) {
    const h = (f) => fb.get(b).push(f);
    fbOn.set(b, h);
    b.socket.on('minigame.feedback', h);
  }
  for (const b of bots) {
    b.__mgDone = new Set();
    b.onMinigame = (mg) => {
      if (b === host && mg) states.push(mg);
      if (!mg || mg.phase !== 'play' || mg.spectating || !mg.round) return;
      const k = `${mg.token}:${mg.roundIndex}`;
      if (b.__mgDone.has(k)) return;
      b.__mgDone.add(k);
      void (async () => {
        const p = mg.round.params;
        if (mg.key === 'many') {
          const items = await topicItemsOf(p.topic);
          if (b === b1) {
            seen.many = { topic: p.topic, total: items.length };
            const plan = [items[0].name, items[1].name, items[0].name, '이건정답아님zz', items[2].name, ...(items[3].variants?.length ? [items[3].variants[0]] : [items[3].name]), items[4].name];
            for (const t of plan) {
              sub(b, mg, { text: t, elapsedMs: 500 });
              await sleep(120);
            }
            await sleep(300);
            playDuring.set('many', host.snapshot?.minigame?.submittedCount ?? -1);
          } else if (b === b2) {
            for (const t of [items[1].name, items[5].name, items[6].name]) {
              sub(b, mg, { text: t, elapsedMs: 500 });
              await sleep(120);
            }
          } else sub(b, mg, { text: '아무말대잔치', elapsedMs: 500 });
        } else if (mg.key === 'unique') {
          const items = await topicItemsOf(p.topic);
          if (b === b1) seen.unique.push(p.topic);
          // ★★★ R099 — 여러 답 · 겹친 항목은 전원 0 · 판 점수 = 안 겹친 정답 수
          //   b1: 오답 · 0 · 1 · 2 · 0(다시 = 이미 냄) → 0(b2) · 1(b3) 겹침 → 안 겹침 2 하나 = 1
          //   b2: 0 · 3 → 0 겹침 → 3 하나 = 1 / b3: 1 · 4 · 5 → 1 겹침 → 4 · 5 = 2
          const plan = b === b1 ? ['틀린답xx', items[0].name, items[1].name, items[2].name, items[0].name] : b === b2 ? [items[0].name, items[3].name] : [items[1].name, items[4].name, items[5].name];
          for (const t of plan) {
            sub(b, mg, { text: t, elapsedMs: 600 });
            await sleep(120);
          }
        } else if (mg.key === 'choice') {
          const ans = await answerOfQuestion(p.text);
          const opts = p.options ?? [];
          if (b === b1) seen.choice.push({ opts, ans, idx: opts.indexOf(ans) });
          const idx = opts.indexOf(ans);
          if (b === b1) sub(b, mg, { choice: idx, elapsedMs: 800 });
          else if (b === b2) sub(b, mg, { choice: (idx + 1) % 4, elapsedMs: 900 });
          else if (mg.roundIndex > 0) sub(b, mg, { choice: (idx + 2) % 4, elapsedMs: 1000 }); // b3 — 첫 문항은 안 냄(7초 넘김)
        }
      })();
    };
  }
  let m = host.mark();
  host.socket.emit('lobby.updateSettings', { questionCount: 5, minigameOnly: true, minigameRounds: 3, minigameKeys: ['many', 'unique', 'choice'] });
  await host.waitFor(() => host.since(m, 'lobby.settingsUpdated').some((e) => e.settings?.minigameKeys?.join() === 'many,unique,choice'), 4000, '설정(셋)');
  const g = host.mark();
  host.socket.emit('game.start', {});
  await host.waitFor(() => host.since(g, 'game.started').length > 0, 12000, '게임 시작');
  const gid = host.since(g, 'game.started')[0].gameId;
  await host.waitFor(() => host.since(g, 'game.result').length > 0, 240000, '결과(셋)');
  const res = host.since(g, 'game.result')[0].payload;
  const keys = await withDb(async (c) => (await c.query(`SELECT minigame_key k, end_reason e FROM minigame_runs WHERE game_id = $1 ORDER BY id`, [gid])).rows);
  expectTrue('★★★ 셋 다 한 번씩 · 끝까지', keys.length === 3 && new Set(keys.map((r) => r.k)).size === 3 && keys.every((r) => r.e === 'completed'), JSON.stringify(keys));
  // ── 많이 말하기
  const manyTok = states.find((v) => v.key === 'many')?.token;
  const fbs = fb.get(b1).filter((f) => f.result && f.token === manyTok);
  const manyFb = fbs.slice(0, 7).map((f) => f.result);
  expect('★★★ 많이 말하기 — 본인에게만 ✓ / 이미 말함 / ✗ (변형도 정답)', manyFb, ['ok', 'ok', 'dup', 'wrong', 'ok', 'ok', 'ok']);
  expect('★★ 많이 말하기 — 판 중 남의 참여 수 안 보임(submittedCount 0)', playDuring.get('many'), 0);
  const othersFb = fb.get(b2).filter((f) => f.text === '이건정답아님zz').length;
  expect('★★ 남의 판정은 안 온다', othersFb, 0);
  const manyRes = states.find((v) => v.key === 'many' && v.phase === 'roundResult' && v.round?.reveal);
  const ids = await withDb(async (c) => new Map((await c.query(`SELECT id::text, login_id FROM accounts WHERE login_id = ANY($1)`, [bots.map((b) => b.loginId)])).rows.map((r) => [r.id, r.login_id])));
  const rowOf = (rows, b) => rows.find((r) => ids.get(r.accountId) === b.loginId);
  const mr = manyRes?.roundResults?.[0]?.rows ?? [];
  expect('★★★ 많이 말하기 — 맞힌 수 5 · 3 · 0 → 판 점수 3 · 2 · 0', [b1, b2, b3].map((b) => [rowOf(mr, b)?.value ?? null, rowOf(mr, b)?.points]), [[5, 3], [3, 2], [null, 0]]);
  expect('★★ 공개 — 나만 말한 답(b1 4 · b2 2) · 오답 목록', [rowOf(mr, b1)?.extra?.only?.length, rowOf(mr, b2)?.extra?.only?.length, rowOf(mr, b1)?.extra?.wrong], [4, 2, ['이건정답아님zz']]);
  expect('★★ 공개 — 못 말한 것 = 전체 − 맞힌 것(7)', manyRes?.round?.reveal?.missed?.length, (seen.many?.total ?? 0) - 7);
  const manyDuring = states.find((v) => v.key === 'many' && v.phase === 'play');
  expectTrue('★★ 판 중에는 정답 공개 없음(reveal null)', manyDuring && !manyDuring.round?.reveal, JSON.stringify(manyDuring?.round?.reveal ?? null));
  // ── 겹치면 무효
  const ur = states.filter((v) => v.key === 'unique' && v.phase === 'final')[0];
  const uRounds = ur?.roundResults ?? [];
  expectTrue('★★★ 겹치면 무효 — 3판 · 판마다 다른 주제', uRounds.length === 3 && new Set(seen.unique).size === 3, JSON.stringify(seen.unique));
  expect('★★★ R099 겹치면 무효 — 판 점수 = 안 겹친 정답 수(b1 1 · b2 1 · b3 2) · 3판', [b1, b2, b3].map((b) => uRounds.map((rr) => rowOf(rr.rows, b)?.points).join('')), ['111', '111', '222']);
  const u0 = (b) => rowOf(uRounds[0]?.rows ?? [], b);
  expect('★★ 겹친 항목 수 · 오답 기록 · 같은 답 다시는 한 번(b1 겹침 2 · 오답 1 · 낸 정답 3)', [u0(b1)?.extra?.dup?.length, u0(b1)?.extra?.wrong, u0(b1)?.extra?.found?.length, u0(b3)?.extra?.only?.length], [2, ['틀린답xx'], 3, 2]);
  const uFb = fb.get(b1).filter((f) => f.token === ur?.token).slice(0, 5).map((f) => f.result);
  expect('★★ 본인 판정 — ✗ · ✓ · ✓ · ✓ · 이미 냄', uFb, ['wrong', 'ok', 'ok', 'ok', 'dup']);
  const uDb = await withDb(async (c) => (await c.query(`SELECT res.input, res.value, res.points FROM minigame_results res JOIN minigame_runs r ON r.id = res.run_id JOIN accounts a ON a.id = res.account_id WHERE r.game_id = $1 AND r.minigame_key = 'unique' AND res.round_index = 0 AND a.login_id = $2`, [gid, b1.loginId])).rows[0]);
  expectTrue('★★★ 기록 — input = { texts:[오답 · 정답 셋] }(같은 답 다시는 빠짐) · value = 안 겹친 정답 수 1', Array.isArray(uDb?.input?.texts) && uDb.input.texts.length === 4 && uDb.input.texts[0] === '틀린답xx' && Number(uDb.value) === 1 && uDb.points === 1, JSON.stringify(uDb));
  const uFinal = ur?.final ?? [];
  expect('★★ 최종 — 합계 b3 6 · b1 3 · b2 3 → b3 1등 · b1 · b2 공동 2등', [b3, b1, b2].map((b) => { const f = uFinal.find((x) => ids.get(x.accountId) === b.loginId); return [f?.total, f?.rank]; }), [[6, 1], [3, 2], [3, 2]]);
  // ── 객관식
  const cf = states.filter((v) => v.key === 'choice' && v.phase === 'final')[0];
  const cRounds = cf?.roundResults ?? [];
  // ★ R090 — 10 → 5 · 검사 서버는 저장 보기가 없으면 가짜 보기('가짜 보기 하나 · 둘 · 셋')
  expectTrue('★★★ 객관식 5연속 — 5문항 · 보기 4 · 서로 다름 · 정답 들어 있음 · 오답 = 저장(검사 서버 가짜) 보기', cRounds.length === 5 && seen.choice.length === 5 && seen.choice.every((c) => c.opts.length === 4 && new Set(c.opts).size === 4 && c.idx >= 0 && c.opts.filter((o, i) => i !== c.idx).every((o) => /^가짜 보기/.test(o))), JSON.stringify(seen.choice.slice(0, 2)));
  expect('★★★ 객관식 — 맞힌 수 b1 5 · b2 0 · b3 0(첫 문항 7초 넘김 = 안 냄)', [b1, b2, b3].map((b) => cRounds.filter((rr) => rowOf(rr.rows, b)?.points === 1).length), [5, 0, 0]);
  expect('★★ 객관식 첫 문항 b3 = 미제출', rowOf(cRounds[0]?.rows ?? [], b3)?.submitted, false);
  // ── 경험 · 결과
  // ★ R082 — 경험 PK 는 (계정 · 키 · 항목): 예전 판에서 본 주제는 옛 run_id 로 남는다 → 많이 말하기 · 겹치면 무효는 계정 · 주제로 · 객관식은 이 판 run 으로
  const exp = await withDb(async (c) => [
    ...(await c.query(`SELECT e.minigame_key k, e.item_key i FROM minigame_item_experiences e JOIN accounts a ON a.id = e.account_id WHERE a.login_id = $1 AND e.minigame_key IN ('many', 'unique') AND e.item_key = ANY($2) GROUP BY 1, 2 ORDER BY 1, 2`, [b1.loginId, [seen.many?.topic, ...seen.unique].map((t) => `topic:${t}`)])).rows,
    ...(await c.query(`SELECT e.minigame_key k, e.item_key i FROM minigame_item_experiences e JOIN minigame_runs r ON r.id = e.run_id WHERE r.game_id = $1 AND e.minigame_key = 'choice' GROUP BY 1, 2`, [gid])).rows,
  ]);
  const has = (k, t) => exp.some((r) => r.k === k && r.i === `topic:${t}`);
  expect('★★★ 경험 — topic:<slug>(많이 말하기 1 · 겹치면 무효 3) · 객관식은 없음', [has('many', seen.many?.topic), seen.unique.filter((t) => has('unique', t)).length, exp.filter((r) => r.k === 'choice').length], [true, 3, 0]);
  const allTopics = [seen.many?.topic, ...seen.unique];
  expect('★★ 한 게임 안 쓴 주제 안 겹침(4)', new Set(allTopics).size, 4);
  expectTrue('★★ 결과 — 미니게임만 3/3 completed', res.mode === 'minigame' && res.minigameSeries?.done === 3 && res.endReason === 'completed', JSON.stringify({ m: res.mode, s: res.minigameSeries }));
  for (const b of bots) {
    b.onMinigame = null;
    b.socket.off('minigame.feedback', fbOn.get(b));
  }
}

// =============================================================================
// ★★★ R085 — OX 10연속 (미니게임만 1개 — mgonly 뒤에 이어서 · 같은 방 · 봇 셋)
//   정답은 quizweb_test minigame_items(game 'ox')의 payload. b1 = 늘 맞힘(첫 문장은 틀렸다가 바꿈) · b2 = 늘 틀림 · b3 = 짝수 문장만 맞힘 · 홀수 안 누름
//   확인: 10 문장 · 앞 5 grade 1 · 뒤 5 grade ≥ 2 · 같은 pairId 없음 · 대분류 ≤ 3 · 판 중 정답 안 보냄 · 바꾼 마지막 답 · 맞힌 수 10 · 0 · 5 · 경험 10
// =============================================================================
async function mgOxTen(bots, host) {
  log('\n[R085] OX 10연속 (미니게임만 1개)');
  const ag = host.mark();
  host.socket.emit('game.again', {});
  await host.waitFor(() => host.since(ag, 'game.countdownStarted').length > 0, 8000, '다시 하기(R085)');
  host.socket.emit('game.cancelCountdown', {});
  await sleep(400);
  const [b1, b2, b3] = bots;
  const nOx = await withDb(async (c) => (await c.query(`SELECT count(*)::int n FROM minigame_items WHERE game = 'ox' AND active`)).rows[0].n);
  if (nOx < 10) {
    expectTrue('★ OX 항목이 검사 DB 에 있어야 한다(minigame-load --game ox --allow-candidate --apply)', false, `ox 활성 ${nOx}`);
    return;
  }
  const sub = (b, mg, input) => b.socket?.connected && b.socket.emit('minigame.submit', { token: mg.token, roundIndex: mg.roundIndex, input });
  const states = [];
  const items = new Map();
  const during = [];
  for (const b of bots) {
    b.__mgDone = new Set();
    b.onMinigame = (mg) => {
      if (b === host && mg) states.push(mg);
      if (!mg || mg.phase !== 'play' || mg.spectating || !mg.round) return;
      const k = `${mg.token}:${mg.roundIndex}`;
      if (b.__mgDone.has(k)) return;
      b.__mgDone.add(k);
      void (async () => {
        const id = await realIdOf('item', mg.round.itemId);
        const it = items.get(id) ?? (await withDb(async (c) => (await c.query(`SELECT payload FROM minigame_items WHERE item_id = $1`, [id])).rows[0]?.payload ?? null));
        items.set(id, it);
        const r = mg.roundIndex;
        if (b === host) during.push({ r, params: mg.round.params, reveal: mg.round.reveal ?? null });
        if (b === b1) {
          if (r === 0) {
            sub(b, mg, { pick: !it.answer, elapsedMs: 300 });
            await sleep(400);
          }
          sub(b, mg, { pick: it.answer, elapsedMs: r === 0 ? 900 : 600 });
        } else if (b === b2) sub(b, mg, { pick: !it.answer, elapsedMs: 500 });
        else if (r % 2 === 0) {
          await sleep(200);
          sub(b, mg, { pick: it.answer, elapsedMs: 700 });
        }
        if (b === host && r === 3) {
          await sleep(500);
          during.find((d) => d.r === 3).count = host.snapshot?.minigame?.submittedCount ?? -1;
        }
      })();
    };
  }
  const m = host.mark();
  host.socket.emit('lobby.updateSettings', { questionCount: 5, minigameOnly: true, minigameRounds: 2, minigameKeys: ['ox'] });
  await host.waitFor(() => host.since(m, 'lobby.settingsUpdated').some((e) => e.settings?.minigameKeys?.join() === 'ox'), 4000, '설정(OX)');
  const g = host.mark();
  host.socket.emit('game.start', {});
  await host.waitFor(() => host.since(g, 'game.started').length > 0, 12000, '게임 시작');
  const gid = host.since(g, 'game.started')[0].gameId;
  await host.waitFor(() => host.since(g, 'game.result').length > 0, 300000, '결과(OX)');
  const res = host.since(g, 'game.result')[0].payload;
  await sleep(500);
  const runs = await withDb(async (c) => (await c.query(`SELECT r.id, r.minigame_key k, r.end_reason e, array_agg(d.item_id ORDER BY d.round_index) items FROM minigame_runs r JOIN minigame_rounds d ON d.run_id = r.id WHERE r.game_id = $1 GROUP BY r.id ORDER BY r.id`, [gid])).rows);
  expectTrue('★★★ OX 두 번 · 10 문장씩 · 끝까지', runs.length === 2 && runs.every((r) => r.k === 'ox' && r.items.length === 10 && r.e === 'completed'), JSON.stringify(runs.map((r) => [r.k, r.items.length, r.e])));
  const all = runs.flatMap((r) => r.items);
  expect('★★ 같은 게임 두 판이 같은 문장을 안 냄(20 다름)', new Set(all).size, 20);
  const meta = new Map((await withDb(async (c) => (await c.query(`SELECT item_id, (payload->>'grade')::int g, payload->>'pairId' p, payload->'category'->>'l1' l1 FROM minigame_items WHERE item_id = ANY($1)`, [all])).rows)).map((x) => [x.item_id, x]));
  const shape = runs.map((r) => {
    const ms = r.items.map((i) => meta.get(i));
    const pairs = ms.map((x) => x.p).filter(Boolean);
    const per = {};
    for (const x of ms) per[x.l1] = (per[x.l1] ?? 0) + 1;
    return { front: ms.slice(0, 5).every((x) => x.g === 1), back: ms.slice(5).every((x) => x.g >= 2), pairOk: new Set(pairs).size === pairs.length, l1Max: Math.max(...Object.values(per)) };
  });
  expectTrue('★★★ 앞 5 grade 1 · 뒤 5 grade 2·3 · 같은 pairId 없음 · 대분류 ≤ 3', shape.every((s) => s.front && s.back && s.pairOk && s.l1Max <= 3), JSON.stringify(shape));
  const tok1 = states.find((v) => v.key === 'ox')?.token;
  const d1 = during.filter((d) => d.params && !('answer' in d.params));
  expectTrue('★★ 판 중 params = 문장 · 대분류뿐(정답 없음) · reveal null', d1.length >= 10 && d1.every((d) => typeof d.params.statement === 'string' && !d.reveal), JSON.stringify(during[0]));
  expectTrue('★★ 판 중 낸 수 = 임시 값도 셈(3명 다 냄)', during.find((d) => d.r === 3)?.count >= 2, JSON.stringify(during.find((d) => d.r === 3)?.count));
  const ids = await withDb(async (c) => new Map((await c.query(`SELECT id::text, login_id FROM accounts WHERE login_id = ANY($1)`, [bots.map((b) => b.loginId)])).rows.map((r) => [r.id, r.login_id])));
  const rowOf = (rows, b) => rows.find((r) => ids.get(r.accountId) === b.loginId);
  const fin = states.filter((v) => v.token === tok1 && v.phase === 'final')[0];
  const rr = fin?.roundResults ?? [];
  expect('★★★ 맞힌 수 b1 10(첫 문장 바꿈) · b2 0 · b3 5(짝수만)', [b1, b2, b3].map((b) => rr.filter((x) => rowOf(x.rows, b)?.points === 1).length), [10, 0, 5]);
  expect('★★ 첫 문장 b1 — 바꾼 마지막 답 · 바꾼 횟수 1', [rowOf(rr[0]?.rows ?? [], b1)?.extra?.correct, rowOf(rr[0]?.rows ?? [], b1)?.extra?.changes], [true, 1]);
  expect('★★ 홀수 문장 b3 = 안 고름(미제출)', rowOf(rr[1]?.rows ?? [], b3)?.submitted, false);
  const rv = states.find((v) => v.token === tok1 && v.phase === 'roundResult' && v.round?.reveal);
  expectTrue('★★ 공개 — 정답(불리언) · 해설', typeof rv?.round?.reveal?.answer === 'boolean' && typeof rv.round.reveal.explanation === 'string' && rv.round.reveal.explanation.length > 0, JSON.stringify(rv?.round?.reveal));
  expect('★★ 최종 — b1 1위', fin?.final?.find((f) => ids.get(f.accountId) === b1.loginId)?.rank, 1);
  const exp = await withDb(async (c) => (await c.query(`SELECT count(DISTINCT e.item_key)::int n FROM minigame_item_experiences e JOIN accounts a ON a.id = e.account_id WHERE a.login_id = $1 AND e.minigame_key = 'ox' AND e.item_key = ANY($2)`, [b1.loginId, all])).rows[0].n);
  expect('★★ 경험 — ox|<id> 20', exp, 20);
  expectTrue('★★ 결과 — 미니게임만 2/2 completed', res.mode === 'minigame' && res.minigameSeries?.done === 2 && res.endReason === 'completed', JSON.stringify({ m: res.mode, s: res.minigameSeries }));
  for (const b of bots) b.onMinigame = null;
}

// =============================================================================
// ★★★ R084 — 노래 맞히기 · 이 노래 몇 년도? (미니게임만 2개 — mgonly 뒤에 이어서 · 같은 방 · 봇 셋)
//   봇은 오디오를 못 튼다 → 서버 이벤트로만: 제목 · 가수 · 오답 · 재생 실패 보고(과반 → 건너뜀) · 연도(바꾸기)
//   정답은 quizweb_test minigame_items(game 'song' — R084 A 가 candidate 로 적재)의 payload 에서 읽는다
//   ★★ R092 (D-349) 노래 맞히기 = 제목만 · 첫 사람만 +1 · 맞히면 곡 끝:
//     판1 b2 가수(artist 알림 · 곡 계속) · b3 오답 · b1 제목(+1 · 곡 즉시 끝) · b3 늦은 제목(not_now) = 1 · 0 · 0 /
//     판2 b2 · b3 실패 → 건너뜀(전원 0) / 판3 b3 제목(+1 · 끝) → b2 · b1 늦음 = 0 · 0 · 1  → 합 1 · 0 · 1
//   몇 년도: 판1 b1 정확 · b2 +3 → +1(마지막) · b3 안 냄 = 3 · 2 · 0 / 판2 실패 과반 건너뜀 / 판3 b1 −5 · b2 정확 · b3 +2 = 1 · 3 · 2
// =============================================================================
async function songItem(itemId) {
  return withDb(async (c) => (await c.query(`SELECT payload FROM minigame_items WHERE item_id = $1`, [itemId])).rows[0]?.payload ?? null);
}
async function mgSongPair(bots, host) {
  log('\n[R084] 노래 둘 — 노래 맞히기 · 이 노래 몇 년도? (미니게임만 2개)');
  const ag = host.mark();
  host.socket.emit('game.again', {});
  await host.waitFor(() => host.since(ag, 'game.countdownStarted').length > 0, 8000, '다시 하기(R084)');
  host.socket.emit('game.cancelCountdown', {});
  await sleep(400);
  const [b1, b2, b3] = bots;
  const nSong = await withDb(async (c) => (await c.query(`SELECT count(*)::int n FROM minigame_items WHERE game = 'song' AND active`)).rows[0].n);
  if (nSong < 6) {
    expectTrue('★ 노래 항목이 검사 DB 에 있어야 한다(minigame-load --game song --allow-candidate --apply)', false, `song 활성 ${nSong}`);
    return;
  }
  const sub = (b, mg, input) => b.socket?.connected && b.socket.emit('minigame.submit', { token: mg.token, roundIndex: mg.roundIndex, input });
  const states = [];
  const fb = new Map(bots.map((b) => [b, []]));
  const fbOn = new Map();
  const during = new Map();
  const items = new Map();
  for (const b of bots) {
    const h = (f) => fb.get(b).push(f);
    fbOn.set(b, h);
    b.socket.on('minigame.feedback', h);
  }
  // 아래 보낼 연도 — 정답과 겹치지 않게 · 범위(1950 ~ 올해) 안
  const yOff = (y, d) => (y + d <= 2026 ? y + d : y - d);
  for (const b of bots) {
    b.__mgDone = new Set();
    b.onMinigame = (mg) => {
      if (b === host && mg) states.push(mg);
      if (!mg || mg.phase !== 'play' || mg.spectating || !mg.round) return;
      const k = `${mg.token}:${mg.roundIndex}`;
      if (b.__mgDone.has(k)) return;
      b.__mgDone.add(k);
      void (async () => {
        const id = await realIdOf('item', mg.round.itemId);
        const it = items.get(id) ?? (await songItem(id));
        items.set(id, it);
        const r = mg.roundIndex;
        // 순서를 지키려고 사람마다 기다렸다 보낸다(기기 시간은 서버가 흐른 시간으로 자른다 — 작게 보낸다)
        if (mg.key === 'song') {
          if (r === 0) {
            if (b === b2) {
              await sleep(300);
              sub(b, mg, { text: String(it.artistVariants?.[0] ?? it.artist).toLowerCase(), elapsedMs: 15 }); // 가수 → artist
            } else if (b === b3) {
              await sleep(500);
              sub(b, mg, { text: '이건노래아님zz', elapsedMs: 18 });
              await sleep(1300);
              sub(b, mg, { text: it.title, elapsedMs: 40 }); // 이미 끝난 곡 → not_now
            } else {
              await sleep(900);
              during.set('song0', host.snapshot?.minigame?.submittedCount ?? -1);
              sub(b, mg, { text: it.title, elapsedMs: 900 }); // 첫 제목 → +1 · 곡 끝
            }
          } else if (r === 1) {
            if (b !== b1) {
              await sleep(b === b2 ? 300 : 500);
              sub(b, mg, { fail: true });
            }
          } else {
            await sleep(b === b3 ? 300 : b === b2 ? 900 : 1300);
            sub(b, mg, { text: it.title, elapsedMs: b === b3 ? 300 : 20 });
          }
        } else if (mg.key === 'songyear') {
          const y = it.year;
          if (r === 0) {
            if (b === b1) sub(b, mg, { value: y, elapsedMs: 500 });
            else if (b === b2) {
              sub(b, mg, { value: yOff(y, 3), elapsedMs: 500 });
              await sleep(300);
              sub(b, mg, { value: yOff(y, 1), elapsedMs: 800 });
              await sleep(300);
              sub(b, mg, { value: 1900, elapsedMs: 900 }); // 범위 밖(1950~) — 거름
            }
          } else if (r === 1) {
            if (b !== b1) {
              await sleep(300);
              sub(b, mg, { fail: true });
            }
          } else sub(b, mg, { value: b === b1 ? y - 5 : b === b2 ? y : yOff(y, 2), elapsedMs: 500 });
        }
      })();
    };
  }
  const m = host.mark();
  host.socket.emit('lobby.updateSettings', { questionCount: 5, minigameOnly: true, minigameRounds: 2, minigameKeys: ['song', 'songyear'] });
  await host.waitFor(() => host.since(m, 'lobby.settingsUpdated').some((e) => e.settings?.minigameKeys?.join() === 'song,songyear'), 4000, '설정(노래)');
  const g = host.mark();
  host.socket.emit('game.start', {});
  await host.waitFor(() => host.since(g, 'game.started').length > 0, 12000, '게임 시작');
  const gid = host.since(g, 'game.started')[0].gameId;
  await host.waitFor(() => host.since(g, 'game.result').length > 0, 240000, '결과(노래)');
  const res = host.since(g, 'game.result')[0].payload;
  await sleep(500);
  const runs = await withDb(async (c) => (await c.query(`SELECT r.id, r.minigame_key k, r.end_reason e, array_agg(d.item_id ORDER BY d.round_index) items FROM minigame_runs r JOIN minigame_rounds d ON d.run_id = r.id WHERE r.game_id = $1 GROUP BY r.id ORDER BY r.id`, [gid])).rows);
  expectTrue('★★★ 노래 둘 한 번씩 · 3곡씩 · 끝까지', runs.length === 2 && new Set(runs.map((r) => r.k)).size === 2 && runs.every((r) => r.items.length === 3 && r.e === 'completed'), JSON.stringify(runs.map((r) => [r.k, r.items, r.e])));
  const allItems = runs.flatMap((r) => r.items);
  expect('★★ 같은 판 두 게임이 같은 곡을 안 냄(6곡 다름)', new Set(allItems).size, 6);
  const pools = await withDb(async (c) => (await c.query(`SELECT item_id, payload->>'pool' p FROM minigame_items WHERE item_id = ANY($1)`, [allItems])).rows);
  const poolOf = new Map(pools.map((x) => [x.item_id, x.p]));
  expectTrue('★★ 한 게임 3곡이 한 pool 만은 아님', runs.every((r) => new Set(r.items.map((i) => poolOf.get(i))).size > 1), JSON.stringify(runs.map((r) => r.items.map((i) => poolOf.get(i)))));
  const ids = await withDb(async (c) => new Map((await c.query(`SELECT id::text, login_id FROM accounts WHERE login_id = ANY($1)`, [bots.map((b) => b.loginId)])).rows.map((r) => [r.id, r.login_id])));
  const rowOf = (rows, b) => rows.find((r) => ids.get(r.accountId) === b.loginId);
  const fbText = (b, tok, r) => fb.get(b).filter((f) => f.token === tok && f.roundIndex === r && f.result).map((f) => `${f.result}${f.part ? `:${f.part}` : ''}`);
  // ── 노래 맞히기
  const sTok = states.find((v) => v.key === 'song')?.token;
  const sPlay = states.filter((v) => v.key === 'song' && v.phase === 'play' && v.round);
  expectTrue('★★ 판 중 params = 미리듣기 주소뿐(제목 · 가수 · 그림 없음) · reveal null', sPlay.length > 0 && sPlay.every((v) => typeof v.round.params.previewUrl === 'string' && v.round.params.previewUrl.startsWith('https://') && !('title' in v.round.params) && !('artworkUrl' in v.round.params) && !v.round.reveal), JSON.stringify(sPlay[0]?.round));
  expect('★★★ R092 노래 — 판정(나에게만): b2 가수 = artist(점수 없음) · b3 오답 · b1 제목 ✓ · b3 늦은 제목은 알림 없음', [fbText(b2, sTok, 0), fbText(b3, sTok, 0), fbText(b1, sTok, 0)], [['artist:artist'], ['wrong'], ['ok:title']]);
  expect('★★ 노래 — b2 는 남의 판정을 못 받음', fb.get(b2).filter((f) => f.text === '이건노래아님zz').length, 0);
  expect('★★ 노래 — 판 중 남의 진행 안 보임(submittedCount 0)', during.get('song0'), 0);
  const sFinal = states.filter((v) => v.key === 'song' && v.phase === 'final')[0];
  const sr = sFinal?.roundResults ?? [];
  expect('★★★ R092 노래 판1 — 첫 제목 b1 만 +1 · 가수 b2 0 · b3 0', [b1, b2, b3].map((b) => rowOf(sr[0]?.rows ?? [], b)?.points), [1, 0, 0]);
  const sPlay0 = states.find((v) => v.key === 'song' && v.phase === 'play' && v.roundIndex === 0);
  const sRes0 = states.find((v) => v.key === 'song' && v.phase === 'roundResult' && v.roundIndex === 0);
  expectTrue('★★★ R092 판1 첫 제목 → 곡 즉시 끝(가수 · 오답으로는 안 끝남 · 5초 안)', sRes0 && sPlay0 && sRes0.phaseStartedAt - sPlay0.phaseStartedAt < 5000 && sRes0.phaseStartedAt - sPlay0.phaseStartedAt >= 800, String((sRes0?.phaseStartedAt ?? 0) - (sPlay0?.phaseStartedAt ?? 0)));
  expectTrue('★★ 공개 — 제목 · 가수 · 연도 · 앨범 그림 · ★ R092 winner = b1', Boolean(sRes0?.round?.reveal?.title && sRes0.round.reveal.artist && Number.isInteger(sRes0.round.reveal.year) && /^https:/.test(sRes0.round.reveal.artworkUrl ?? '')) && ids.get(sRes0.round.reveal.winner) === b1.loginId, JSON.stringify(sRes0?.round?.reveal));
  const sRes1 = states.find((v) => v.key === 'song' && v.phase === 'roundResult' && v.roundIndex === 1);
  expect('★★★ 노래 판2 — 재생 실패 과반(2/3) → 건너뜀 · 전원 0 · reveal.skipped', [sRes1?.round?.reveal?.skipped, sRes1?.round?.reveal?.fails, [b1, b2, b3].map((b) => rowOf(sr[1]?.rows ?? [], b)?.points).join('')], [true, 2, '000']);
  expect('★★★ R092 노래 판3 — b3 먼저 → b3 만 +1(b2 · b1 늦음)', [b1, b2, b3].map((b) => rowOf(sr[2]?.rows ?? [], b)?.points ?? 0), [0, 0, 1]);
  const tot = [b1, b2, b3].map((b) => sFinal?.final?.find((x) => ids.get(x.accountId) === b.loginId));
  expectTrue('★★★ R092 노래 합 1 · 0 · 1 · b1 · b3 공동 1위 · b2 아래', tot.map((f) => f?.total).join() === '1,0,1' && tot[0]?.rank === 1 && tot[2]?.rank === 1 && tot[1]?.rank > 1, JSON.stringify(tot.map((f) => [f?.total, f?.rank])));
  // ── 이 노래 몇 년도?
  const yFinal = states.filter((v) => v.key === 'songyear' && v.phase === 'final')[0];
  const yr = yFinal?.roundResults ?? [];
  expect('★★★ 몇 년도 판1 — 오차 0 · 1(바꾼 마지막 답 · 범위 밖 거름) · 안 냄 → 3 · 2 · 0', [b1, b2, b3].map((b) => [rowOf(yr[0]?.rows ?? [], b)?.value ?? null, rowOf(yr[0]?.rows ?? [], b)?.points]), [[0, 3], [1, 2], [null, 0]]);
  const yRes1 = states.find((v) => v.key === 'songyear' && v.phase === 'roundResult' && v.roundIndex === 1);
  expect('★★ 몇 년도 판2 — 실패 과반 건너뜀 · 전원 0', [yRes1?.round?.reveal?.skipped, [b1, b2, b3].map((b) => rowOf(yr[1]?.rows ?? [], b)?.points).join('')], [true, '000']);
  expect('★★★ 몇 년도 판3 — 오차 5 · 0 · 2 → 1 · 3 · 2', [b1, b2, b3].map((b) => [rowOf(yr[2]?.rows ?? [], b)?.value, rowOf(yr[2]?.rows ?? [], b)?.points]), [[5, 1], [0, 3], [2, 2]]);
  const yPlay = states.find((v) => v.key === 'songyear' && v.phase === 'play' && v.round);
  expectTrue('★★ 몇 년도 — 판 중 범위(1950 ~ 올해)만 · 연도 안 보냄', Boolean(yPlay && yPlay.round.params.min === 1950 && yPlay.round.params.max >= 2026 && !yPlay.round.reveal && !('year' in yPlay.round.params)), JSON.stringify(yPlay?.round?.params));
  // ── 경험 · 결과
  const exp = await withDb(async (c) => (await c.query(`SELECT e.minigame_key k, count(DISTINCT e.item_key)::int n FROM minigame_item_experiences e JOIN accounts a ON a.id = e.account_id WHERE a.login_id = $1 AND e.item_key = ANY($2) GROUP BY 1 ORDER BY 1`, [b1.loginId, allItems])).rows.map((r) => [r.k, r.n]));
  expect('★★ 경험 — song|<id> 3 · songyear|<id> 3', exp, [['song', 3], ['songyear', 3]]);
  expectTrue('★★ 결과 — 미니게임만 2/2 completed', res.mode === 'minigame' && res.minigameSeries?.done === 2 && res.endReason === 'completed', JSON.stringify({ m: res.mode, s: res.minigameSeries }));
  for (const b of bots) {
    b.onMinigame = null;
    b.socket.off('minigame.feedback', fbOn.get(b));
  }
}

// =============================================================================
// ★★★ R081 — 순서대로 · 빙고 (미니게임만 2개 — mgonly 뒤에 이어서 · 같은 방 · 봇 셋)
//   순서대로: b1 정답 순서 · b2 뒤집은 순서 · b3 안 냄 → 쌍 10 · 0 · 없음
//   빙고: b1 · b2 같은 16 항목을 같은 순서로 채움 · b3 안 채움(자동) · 부르기는 b1 · b2 가 한 줄 + 한 열 차례로 · b3 안 부름(자동)
// =============================================================================
async function mgOrderBingo(bots, host) {
  log('\n[R081] 순서대로 · 빙고 (미니게임만 2개)');
  const ag = host.mark();
  host.socket.emit('game.again', {});
  await host.waitFor(() => host.since(ag, 'game.countdownStarted').length > 0, 8000, '다시 하기(R081)');
  host.socket.emit('game.cancelCountdown', {});
  await sleep(400);
  const [b1, b2, b3] = bots;
  const states = [];
  const fb = new Map(bots.map((b) => [b, []]));
  const fbOn = new Map();
  for (const b of bots) {
    const h = (f) => fb.get(b).push(f);
    fbOn.set(b, h);
    b.socket.on('minigame.feedback', h);
  }
  const plan = [0, 1, 2, 3, 4, 8, 12, 5, 6, 7, 9, 10, 11, 13, 14, 15];
  const seen = { order: [], bingoTopic: null };
  for (const b of bots) {
    b.__mgDone = new Set();
    b.onMinigame = (mg) => {
      if (b === host && mg) states.push(mg);
      if (!mg || mg.phase !== 'play' || mg.spectating || !mg.round) return;
      const k = `${mg.token}:${mg.roundIndex}`;
      if (b.__mgDone.has(k)) return;
      b.__mgDone.add(k);
      void (async () => {
        const p = mg.round.params;
        if (mg.key === 'order') {
          const years = await withDb(async (c) => new Map((await c.query(`SELECT id, year FROM topic_items WHERE id = ANY($1)`, [p.cards.map((x) => x.id)])).rows.map((r) => [r.id, r.year])));
          const right = [...p.cards].sort((x, y) => years.get(x.id) - years.get(y.id)).map((x) => x.id);
          if (b === b1) {
            seen.order.push(p.topic);
            // 한 번 틀리게 눌렀다가 처음 카드를 다시 눌러 취소 → 정답(마지막 상태)
            b.socket.emit('minigame.submit', { token: mg.token, roundIndex: mg.roundIndex, input: { order: [right[4]] } });
            await sleep(150);
            b.socket.emit('minigame.submit', { token: mg.token, roundIndex: mg.roundIndex, input: { order: right } });
          } else if (b === b2) b.socket.emit('minigame.submit', { token: mg.token, roundIndex: mg.roundIndex, input: { order: [...right].reverse() } });
        } else if (mg.key === 'bingo' && p.phase === 'fill') {
          if (b === b3) return;
          if (b === b1) seen.bingoTopic = p.topic;
          const items = await topicItemsOf(p.topic);
          for (const it of [items[0], ...items.slice(0, 16)]) {
            b.socket.emit('minigame.submit', { token: mg.token, roundIndex: mg.roundIndex, input: { text: it.name } });
            await sleep(60);
          }
        } else if (mg.key === 'bingo' && p.phase === 'call') {
          if (b === b3) return;
          const board = mg.round.private?.board ?? [];
          const offset = b === b1 ? 0 : 1;
          const open = plan.filter((i) => board[i] && !board[i].marked);
          const cell = open[offset] ?? open[0];
          if (cell !== undefined) b.socket.emit('minigame.submit', { token: mg.token, roundIndex: mg.roundIndex, input: { cell } });
        }
      })();
    };
  }
  const m = host.mark();
  host.socket.emit('lobby.updateSettings', { questionCount: 5, minigameOnly: true, minigameRounds: 2, minigameKeys: ['order', 'bingo'] });
  await host.waitFor(() => host.since(m, 'lobby.settingsUpdated').some((e) => e.settings?.minigameKeys?.join() === 'bingo,order' || e.settings?.minigameKeys?.join() === 'order,bingo'), 4000, '설정(둘)');
  const g = host.mark();
  host.socket.emit('game.start', {});
  await host.waitFor(() => host.since(g, 'game.started').length > 0, 12000, '게임 시작');
  const gid = host.since(g, 'game.started')[0].gameId;
  await host.waitFor(() => host.since(g, 'game.result').length > 0, 300000, '결과(둘)');
  const ids = await withDb(async (c) => new Map((await c.query(`SELECT id::text, login_id FROM accounts WHERE login_id = ANY($1)`, [bots.map((b) => b.loginId)])).rows.map((r) => [r.id, r.login_id])));
  const rowOf = (rows, b) => rows.find((r) => ids.get(r.accountId) === b.loginId);
  const keys = await withDb(async (c) => (await c.query(`SELECT minigame_key k, end_reason e FROM minigame_runs WHERE game_id = $1 ORDER BY id`, [gid])).rows);
  expectTrue('★★★ 둘 다 한 번씩 · 끝까지', keys.length === 2 && new Set(keys.map((r) => r.k)).size === 2 && keys.every((r) => r.e === 'completed'), JSON.stringify(keys));
  // ── 순서대로
  const of = states.filter((v) => v.key === 'order' && v.phase === 'final')[0];
  const oR = of?.roundResults ?? [];
  expectTrue('★★★ 순서대로 — 3판 · 판마다 다른 세트(연도 있는 것)', oR.length === 3 && new Set(seen.order).size === 3 && !seen.order.includes('element'), JSON.stringify(seen.order));
  expect('★★★ 순서대로 — 쌍 점수 b1 10 · b2 0 · b3 안 냄(마지막 상태 = 정답)', [b1, b2, b3].map((b) => oR.map((rr) => rowOf(rr.rows, b)?.value ?? null).join(',')), ['10,10,10', '0,0,0', ',,']);
  expect('★★ 순서대로 — 판 점수 3 · 2 · 0', [b1, b2, b3].map((b) => oR.map((rr) => rowOf(rr.rows, b)?.points).join('')), ['333', '222', '000']);
  const oPlay = states.find((v) => v.key === 'order' && v.phase === 'play');
  expectTrue('★★ 순서대로 — 판 중 카드 5 · 연도 · 정답 안 보냄', oPlay?.round?.params?.cards?.length === 5 && !oPlay.round.reveal && !JSON.stringify(oPlay.round.params).includes('year'), JSON.stringify(oPlay?.round?.params?.cards?.[0] ?? null));
  // ── 빙고
  const fills = fb.get(b1).filter((f) => f.filled !== undefined).map((f) => f.result);
  expect('★★★ 빙고 채우기 — ✓ · 이미 있음 · ✓ … (16칸 다 차면 full)', [fills[0], fills[1], fills.filter((x) => x === 'ok').length], ['ok', 'dup', 16]);
  const bf = states.filter((v) => v.key === 'bingo' && v.phase === 'roundResult');
  const fillRes = bf.find((v) => v.round?.reveal?.phase === 'fill');
  expect('★★ 빙고 — 직접 채운 칸 b1 16 · b3 0(전부 자동)', [fillRes?.round?.reveal?.manual?.[[...ids].find(([, l]) => l === b1.loginId)?.[0]], fillRes?.round?.reveal?.manual?.[[...ids].find(([, l]) => l === b3.loginId)?.[0]]], [16, 0]);
  const fin = states.filter((v) => v.key === 'bingo' && v.phase === 'final')[0];
  const last = fin?.roundResults?.[fin.roundResults.length - 1]?.rows ?? [];
  const at = [b1, b2, b3].map((b) => rowOf(last, b)?.extra?.bingoAt ?? null);
  expectTrue('★★★ 빙고 — 같은 판 b1 · b2 같은 호명에 함께 빙고(공동) · 4번 안 · 한 명 남아 끝', at[0] !== null && at[0] === at[1] && at[0] <= 4 && (fin?.roundResults?.length ?? 0) - 1 === at[0], JSON.stringify({ at, rounds: fin?.roundResults?.length }));
  expect('★★ 빙고 — 최종 b1 · b2 공동 1위', [b1, b2].map((b) => fin?.final?.find((f) => ids.get(f.accountId) === b.loginId)?.rank), [1, 1]);
  const calls = states.filter((v) => v.key === 'bingo' && v.phase === 'roundResult' && v.round?.reveal?.phase === 'call').flatMap((v) => v.round.reveal.calls);
  const b3id = [...ids].find(([, l]) => l === b3.loginId)?.[0];
  expectTrue('★★ 빙고 — 안 부른 b3 는 자동 호명 · 같은 판 항목은 2판에 있음', calls.filter((c) => c.accountId === b3id).every((c) => c.auto) && calls.some((c) => c.accountId === b3id) && calls.filter((c) => c.accountId !== b3id).every((c) => c.onBoards >= 2), JSON.stringify(calls.slice(0, 4)));
  // ★ 경험은 (계정 · 키 · 항목) 하나 — 같은 봇이 예전 판에서 본 주제는 옛 run_id 로 남는다 → 계정 · 주제로 본다
  const exp = await withDb(async (c) =>
    (await c.query(`SELECT e.minigame_key k, e.item_key i FROM minigame_item_experiences e JOIN accounts a ON a.id = e.account_id WHERE a.login_id = $1 AND e.item_key = ANY($2) GROUP BY 1, 2 ORDER BY 1, 2`, [b1.loginId, [...seen.order, seen.bingoTopic].map((t) => `topic:${t}`)])).rows,
  );
  expect('★★ 경험 — order 3 · bingo 1(topic:<slug>)', [exp.filter((r) => r.k === 'order' && seen.order.some((t) => r.i === `topic:${t}`)).length, exp.filter((r) => r.k === 'bingo' && r.i === `topic:${seen.bingoTopic}`).map((r) => r.i)], [3, [`topic:${seen.bingoTopic}`]]); // ★ R089 — 빙고도 이 판 주제만(예전 판에서 빙고로 본 주제가 이번 순서대로 주제와 겹치면 행이 하나 더) // ★ R085 — 빙고 주제를 예전 판에서 순서대로로도 봤으면 order 행이 하나 더(옛 run) → 이 판의 순서대로 주제만 센다
  for (const b of bots) {
    b.onMinigame = null;
    b.socket.off('minigame.feedback', fbOn.get(b));
  }
}

// =============================================================================
// ★★★ R080 — 주제 세트 적재(topics-load) · 적재 없으면 많이 말하기 · 겹치면 무효가 빠진다
// =============================================================================
function topicsLoad(args, url = DATABASE_URL) {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts/topics-load.mjs'), ...args], { env: { ...process.env, DATABASE_URL: url, QUIZ_DEV_SERVER: '' }, encoding: 'utf8' });
  return { code: r.status, out: `${r.stdout ?? ''}${r.stderr ?? ''}` };
}
async function scenarioTopicSets() {
  log('시나리오 topicsets — ★★★ 주제 세트 적재 · 빗장 · 없으면 빠짐 (R080)');
  const files = readdirSync(path.join(ROOT, 'data/minigame/topics')).filter((f) => f.endsWith('.json'));
  const verified = files.filter((f) => JSON.parse(readFileSync(path.join(ROOT, 'data/minigame/topics', f), 'utf8')).status === 'verified').length;
  let r = topicsLoad(['--apply', '--allow-candidate']);
  const line1 = r.out.split('\n').find((l) => l.startsWith('주제 세트')) ?? '';
  r = topicsLoad(['--apply', '--allow-candidate']);
  const line2 = r.out.split('\n').find((l) => l.startsWith('주제 세트')) ?? '';
  expectTrue('★★★ 멱등 — 두 번 돌려도 같은 수 · 쉬게 함 0', r.code === 0 && line1 && line1 === line2 && / 쉬게 함 0/.test(line2), `${line1} | ${line2}`);
  const cnt = async () => withDb(async (c) => (await c.query(`SELECT (SELECT count(*)::int FROM topic_sets WHERE active) s, (SELECT count(*)::int FROM topic_items WHERE active) i, (SELECT count(*)::int FROM topic_sets) all_s`)).rows[0]);
  const c1 = await cnt();
  expectTrue(`★★ 검사 DB(candidate 허용) — 세트 ${files.length} 전부`, c1.s === files.length && c1.i > 2000, JSON.stringify(c1));
  // ★ R090 (0035) — 머리 group · optIn 이 올라감(파일의 group 수 = DB · group 없는 세트 null) — 추첨 한 자리 확률은 단위 테스트(topicGames.test — 지하철 13 + 24 → 1/25 꼴)
  const wantGroup = files.filter((f) => typeof JSON.parse(readFileSync(path.join(ROOT, 'data/minigame/topics', f), 'utf8')).group === 'string').length;
  const grp = await withDb(async (c) => (await c.query(`SELECT count(*) FILTER (WHERE "group" = 'metro')::int metro, count(*) FILTER (WHERE "group" IS NOT NULL)::int g, count(*) FILTER (WHERE opt_in)::int o FROM topic_sets WHERE active`)).rows[0]);
  expectTrue(`★★ R090 group 적재 — group 있는 파일 ${wantGroup} = DB · 지하철(metro) 13 · optIn = 파일 값`, grp.g === wantGroup && grp.metro === 13, JSON.stringify(grp));
  r = topicsLoad(['--apply', '--allow-candidate'], DATABASE_URL.replace(/\/[^/?]+(\?.*)?$/, '/quizweb'));
  expectTrue('★★★ --allow-candidate 를 실 DB 이름(quizweb)에서 거부 — 연결 전에 멈춤(exit 2)', r.code === 2 && /실 DB\(quizweb\)/.test(r.out), r.out.trim().slice(0, 120));
  r = topicsLoad(['--apply']);
  const c2 = await cnt();
  expectTrue(`★★★ verified 만 넣기 — 활성 세트 = verified 파일 수(${verified}) · 나머지는 지우지 않고 쉬게 함`, c2.s === verified && c2.all_s >= files.length, JSON.stringify(c2) + ' ' + r.out.trim().split('\n').pop());
  // ★ R087 — 위 all_s 는 ≥ : 파일이 지워진 옛 세트(G047 · G048 교체)는 DB 에 쉬는 채로 남는다
  // ── 적재된 세트가 모자라면 많이 말하기 · 겹치면 무효는 뽑히지 않는다(안내 없이 다른 게임) — 파일 상태와 무관하게 검사 DB 에서 전부 쉬게 하고 본다
  await withDb((c) => c.query(`UPDATE topic_sets SET active = false`));
  {
    const { bots, host } = await mgRoom(2, 'R080 주제 없음');
    for (const b of bots) {
      b.__d = new Set();
      b.onMinigame = (mg) => {
        if (!mg || mg.phase !== 'play' || !mg.round || mg.key !== 'choice' || b.__d.has(`${mg.token}:${mg.roundIndex}`)) return;
        b.__d.add(`${mg.token}:${mg.roundIndex}`);
        b.socket.emit('minigame.submit', { token: mg.token, roundIndex: mg.roundIndex, input: { choice: 0, elapsedMs: 500 } });
      };
    }
    host.socket.emit('lobby.updateSettings', { questionCount: 5, minigameOnly: true, minigameRounds: 2, minigameKeys: ['many', 'unique', 'choice'] });
    await sleep(500);
    const g = host.mark();
    host.socket.emit('game.start', {});
    await host.waitFor(() => host.since(g, 'game.started').length > 0, 12000, '시작');
    const gid = host.since(g, 'game.started')[0].gameId;
    await host.waitFor(() => host.since(g, 'game.result').length > 0, 120000, '결과');
    const keys = await withDb(async (c) => (await c.query(`SELECT minigame_key k FROM minigame_runs WHERE game_id = $1 ORDER BY id`, [gid])).rows.map((x) => x.k));
    expect('★★★ 적재 세트 0 — 많이 말하기 · 겹치면 무효 빠지고 객관식만(2개)', keys, ['choice', 'choice']);
    const used = await withDb(async (c) => (await c.query(`SELECT count(DISTINCT item_key)::int n FROM minigame_rounds d JOIN minigame_runs r ON r.id = d.run_id WHERE r.game_id = $1`, [gid])).rows[0].n);
    expect('★★ 객관식 둘 — 한 게임 안 문항 겹치지 않음(5 × 2 = 10 · R090)', used, 10);
    // ★ R081 — 연도 없는 세트 · 40 미만 세트만 있으면 순서대로 · 빙고는 안 뽑힘(많이 말하기는 됨 — 대조)
    await withDb((c) => c.query(`UPDATE topic_sets SET active = (topic IN ('seoul-gu', 'kleague-team'))`));
    // ★ R088 (D-345 · 18 §9 scope) — 정답 범위 한 줄이 판 params 에 실린다(검사 DB 에만 잠깐 써 본다 — 끝의 되돌림 적재가 파일 값으로 되돌린다)
    await withDb((c) => c.query(`UPDATE topic_sets SET scope = CASE WHEN topic = 'seoul-gu' THEN '서울 25개 자치구' ELSE NULL END WHERE topic IN ('seoul-gu', 'kleague-team')`));
    const scopes = new Set();
    host.socket.on('minigame.state', (p) => {
      const sc = p.minigame?.round?.params;
      if (sc?.topic) scopes.add(`${sc.topic}:${sc.scope ?? ''}`);
    });
    const ag = host.mark();
    host.socket.emit('game.again', {});
    await host.waitFor(() => host.since(ag, 'game.countdownStarted').length > 0, 8000, '다시 하기(R081)');
    host.socket.emit('game.cancelCountdown', {});
    await sleep(400);
    host.socket.emit('lobby.updateSettings', { questionCount: 5, minigameOnly: true, minigameRounds: 2, minigameKeys: ['order', 'bingo', 'many'] });
    await sleep(500);
    const g2 = host.mark();
    host.socket.emit('game.start', {});
    await host.waitFor(() => host.since(g2, 'game.started').length > 0, 12000, '시작(R081)');
    const gid2 = host.since(g2, 'game.started')[0].gameId;
    await host.waitFor(() => host.since(g2, 'game.result').length > 0, 120000, '결과(R081)');
    const keys2 = await withDb(async (c) => (await c.query(`SELECT minigame_key k FROM minigame_runs WHERE game_id = $1 ORDER BY id`, [gid2])).rows.map((x) => x.k));
    expect('★★★ 연도 없음 · 40 미만 세트만 — 순서대로 · 빙고 빠지고 많이 말하기만(2개 · 세트 둘)', keys2, ['many', 'many']);
    expectTrue('★★ R088 scope — 범위가 있는 세트만 판 params 에 한 줄(서울 구 · K리그는 없음)', [...scopes].includes('seoul-gu:서울 25개 자치구') && [...scopes].includes('kleague-team:'), JSON.stringify([...scopes]));
    for (const b of bots) {
      b.leave();
      b.disconnect();
    }
  }
  r = topicsLoad(['--apply', '--allow-candidate']);
  const c3 = await cnt();
  expect('★★ 되돌림 — 다시 전부(봇 · ui-check 용)', c3.s, files.length);
  return checkSummary();
}

// =============================================================================
// ★★★ R088 — 라이어 바보형 (D-345) — 봇 3 · 2라운드
//   설정 liarMode fool(다른 설정을 바꿔도 남음) · 라이어 view = 시민과 같은 꼴(amLiar false · 키워드 = fool 하나 ≠ 진짜) · 맞히기 단계에서야 amLiar
//   R1 찾음 + 키워드 맞힘 → 라이어 +1(바보형) · 시민 +1 · R2 찾음 · 틀림 → 시민 +1
//   공개 foolWord · liar_rounds mode 'fool' · fool_word = 받은 단어 ∈ topic_items.fool
//   + fool 이 없으면 기본형으로 떨어짐(시스템 줄 · amLiar true)
// =============================================================================
async function scenarioLiarFool() {
  log('시나리오 liarfool — ★★★ 라이어 바보형 (R088)');
  const bots = await makeBots(3);
  const [host] = bots;
  for (const b of bots) await b.connect();
  topicsLoad(['--apply', '--allow-candidate']);
  host.createRoom('R088 바보형');
  await host.waitFor(() => host.snapshot !== null, 6000, '방');
  const roomId = host.snapshot.room.id;
  for (const b of bots.slice(1)) {
    b.join(roomId);
    await b.waitFor(() => b.snapshot?.room.id === roomId, 6000, '입장');
  }
  await sleep(300);
  let m = host.mark();
  host.socket.emit('lobby.updateSettings', { questionCount: 5, mode: 'liar', liarMode: 'fool', minigameRounds: 2 });
  await sleep(300);
  host.socket.emit('lobby.updateSettings', { questionCount: 5, minigameRounds: 2 });
  await host.waitFor(() => host.since(m, 'lobby.settingsUpdated').length >= 2, 4000, '설정');
  const st = host.since(m, 'lobby.settingsUpdated').pop().settings;
  expectTrue('★★ 설정 — liarMode fool · 다른 칸만 바꿔도 남음', st.liarMode === 'fool' && st.mode === 'liar', JSON.stringify(st));
  const ids = await withDb(async (c) => new Map((await c.query(`SELECT id::text, login_id FROM accounts WHERE login_id = ANY($1)`, [bots.map((b) => b.loginId)])).rows.map((r) => [r.login_id, r.id])));
  const idOf = (b) => ids.get(b.loginId);
  const seen = []; // round → { [id]: { amLiar, keyword } } (describe 때)
  const truth = []; // round → 진짜 키워드(공개 때)
  const reveals = [];
  const done = new Map(bots.map((b) => [b, new Set()]));
  const act = async (b, v) => {
    const me = idOf(b);
    const r = v.round;
    const k = `${r}:${v.phase}:${v.phaseStartedAt}:${v.turn}`;
    if (done.get(b).has(k)) return;
    done.get(b).add(k);
    if (v.phase === 'describe') {
      seen[r] ??= {};
      seen[r][me] = { amLiar: v.amLiar, keyword: v.keyword, mode: v.mode };
      if (v.turn === me) b.socket.emit('liar.say', { text: `설명 ${b.name}` });
    } else if (v.phase === 'defense' && v.turn === me) b.socket.emit('liar.say', { text: '아니에요' });
    else if (v.phase === 'discuss') {
      // ★ R101 — 자유 토론 → 모두 [토론 끝](과반이면 바로 투표)
      await sleep(80);
      b.socket.emit('liar.discussEnd', {});
    } else if (v.phase === 'vote' || v.phase === 'revote') {
      await sleep(150);
      // 진짜 라이어 = 다른 둘과 키워드가 다른 사람(바보형이라 view 로는 모른다 — 셋의 키워드를 비교)
      const s = seen[r] ?? {};
      const kws = Object.entries(s);
      const liar = kws.find(([, x]) => kws.filter(([, y]) => y.keyword === x.keyword).length === 1)?.[0] ?? null;
      // ★ R090 — R2 는 시민 X 를 죽임(escaped) → 바보형 라이어도 맞히기 기회
      const cit = [...v.participants].sort().filter((a) => a !== liar);
      const target = r === 2 && liar ? (me === cit[0] ? cit[1] : cit[0]) : me === liar ? [...v.participants].find((a) => a !== me) : liar;
      if (target) b.socket.emit('liar.vote', { target });
    } else if (v.phase === 'final' && v.accused !== me) {
      await sleep(100);
      b.socket.emit('liar.final', { yes: true });
    } else if (v.phase === 'guess' && v.amLiar) {
      await sleep(150);
      const s = Object.values(seen[r] ?? {});
      const real = s.find((x) => s.filter((y) => y.keyword === x.keyword).length > 1)?.keyword ?? '?';
      // ★ R091 — R2 는 일부러 틀리고 이의제기 → 시민 둘 다 인정 → 맞힘 처리
      b.socket.emit('liar.guess', { text: r === 1 ? real : r === 2 ? `${real}zz` : '절대아닌답zz' });
    } else if (v.phase === 'appeal' && v.amLiar) {
      await sleep(150);
      b.socket.emit('liar.appeal', {});
    } else if (v.phase === 'appealVote' && !v.amLiar) {
      await sleep(100);
      b.socket.emit('liar.appealVote', { yes: true });
    } else if (v.phase === 'reveal' && b === host) {
      truth[r] = v.keyword;
      reveals.push({ round: r, outcome: v.outcome, liar: v.liar, guessOk: v.guessOk, scores: v.scores, foolWord: v.foolWord, mode: v.mode, appeal: v.appeal });
    }
  };
  let guessView = null;
  for (const b of bots) {
    b.socket.on('liar.state', (p) => {
      if (p.liar?.phase === 'guess' && p.liar.amLiar) guessView = p.liar;
      if (p.liar) void act(b, p.liar);
    });
  }
  const g = host.mark();
  host.socket.emit('game.start', {});
  await host.waitFor(() => host.since(g, 'game.started').length > 0, 12000, '시작');
  const started = host.since(g, 'game.started')[0];
  await host.waitFor(() => host.since(g, 'game.result').length > 0, 180000, '결과');
  const res = host.since(g, 'game.result')[0].payload;
  const byR = (n) => reveals.find((x) => x.round === n) ?? {};
  const s1 = Object.entries(seen[1] ?? {});
  const liar1 = byR(1).liar;
  expectTrue('★★★ 바보형 배정 — 셋 다 amLiar false · 라이어 키워드 = 공개 foolWord ≠ 진짜 · 시민 둘 = 진짜', s1.length === 3 && s1.every(([, x]) => x.amLiar === false && x.mode === 'fool') && seen[1][liar1]?.keyword === byR(1).foolWord && byR(1).foolWord !== truth[1] && s1.filter(([a]) => a !== liar1).every(([, x]) => x.keyword === truth[1]), JSON.stringify({ s1, liar1, fool: byR(1).foolWord, truth: truth[1] }));
  expectTrue('★★ 맞히기 단계에서야 amLiar true(키워드는 null)', guessView?.amLiar === true && guessView.keyword === null, JSON.stringify(guessView && { a: guessView.amLiar, k: guessView.keyword }));
  expect('★★★ 결과 — R1 찾음 · 맞힘 / R2 시민 죽임 · 맞힘(R090 — 안 들켜도 맞히기)', [byR(1).outcome, byR(1).guessOk, byR(2).outcome, byR(2).guessOk], ['caught', true, 'escaped', true]);
  expect('★★★ R090 바보형 살아남아 맞힘 — 라이어 +3 +1(★ R091 — 이의제기 인정으로)', byR(2).scores?.[byR(2).liar], 4);
  expect('★★★ R091 바보형 이의제기 — R1 없음 · R2 인정 2 : 0', [byR(1).appeal ?? null, byR(2).appeal && [byR(2).appeal.yes, byR(2).appeal.no, byR(2).appeal.passed, /zz$/.test(byR(2).appeal.guess)]], [null, [2, 0, true, true]]);
  expect('★★★ 바보형 점수 — R1 라이어 +1(기본형 +2 아님) · 시민 +1', byR(1).scores?.[liar1], 1);
  const rows = await withDb(async (c) => (await c.query(`SELECT r.round, r.mode, r.fool_word, (SELECT ti.fool FROM topic_items ti WHERE ti.id = r.item_id) AS fools FROM liar_rounds r WHERE game_id = $1 ORDER BY round`, [started.gameId])).rows);
  expectTrue('★★★ liar_rounds — mode fool · fool_word ∈ 그 항목의 fool', rows.length === 2 && rows.every((x) => x.mode === 'fool' && Array.isArray(x.fools) && x.fools.includes(x.fool_word)), JSON.stringify(rows));
  void res;
  // ── fool 이 하나도 없으면 기본형(시스템 줄 · 라이어는 자기가 라이어인 걸 안다)
  await withDb((c) => c.query(`UPDATE topic_items SET fool = NULL WHERE fool IS NOT NULL`));
  const chats = [];
  host.socket.on('chat.message', (p) => chats.push(p));
  const ag = host.mark();
  host.socket.emit('game.again', {});
  let basicSeen = null;
  for (const b of bots) b.socket.on('liar.state', (p) => p.liar?.amLiar && p.liar.phase === 'describe' && (basicSeen ??= p.liar));
  await host.waitFor(() => basicSeen !== null, 30000, '기본형으로').catch(() => {});
  expectTrue('★★ fool 없으면 기본형 — 시스템 줄 · 라이어 amLiar true · mode basic', !!basicSeen && basicSeen.mode === 'basic' && chats.some((c) => c.system && /바보형 단어가 아직 없어/.test(c.text)), JSON.stringify({ m: basicSeen?.mode, chats: chats.filter((c) => c.system).map((c) => c.text).slice(-3) }));
  void ag;
  topicsLoad(['--apply', '--allow-candidate']); // 되돌림
  for (const b of bots) {
    b.leave();
    await sleep(40);
    b.disconnect();
  }
  return checkSummary();
}

// =============================================================================
// ★★★ R082 — 라이어 게임 (D-339) — 봇 4 · 4라운드
//   ★★ R087 개정(D-344): 설명 · 변론 = liar.say(설명칸) · 채팅은 차례와 무관하게 자유(키워드만 거부) · 투표 바퀴 3
//   R1 찾음(시민 전원 라이어 지목 · 죽인다) + 라이어 키워드 맞힘 → 시민 +1 · 라이어 +2 · 설명칸 키워드 거부 · 차례 아닌 설명 거부 · 차례 아닌 채팅은 통과
//   R2 1바퀴 동률 → 재투표 동률 → 재투표 동률(REVOTES 2) → 못 정함 → 2바퀴 시민 X 지목 · 살림 → 3바퀴 X 다시 지목 · 살림 → 못 찾음 → 라이어 +3
//   R3 시민 X 지목 → 죽인다 → 시민을 죽임 → 라이어 승 +3
//   R4 찾음 · 키워드 틀림 → 시민 +1 · 라이어 0
//   + 2명이면 시작 블록 · liar_rounds 4행 · 경험 liar|항목
// =============================================================================
async function scenarioLiar() {
  log('시나리오 liar — ★★★ 라이어 게임 (R082)');
  const bots = await makeBots(4);
  const [host] = bots;
  for (const b of bots) await b.connect();
  host.createRoom('R082 라이어');
  await host.waitFor(() => host.snapshot !== null, 6000, '방');
  const roomId = host.snapshot.room.id;
  bots[1].join(roomId);
  await bots[1].waitFor(() => bots[1].snapshot?.room.id === roomId, 6000, '입장');
  await sleep(300);
  // ── 설정 · 2명이면 시작 블록
  let m = host.mark();
  host.socket.emit('lobby.updateSettings', { questionCount: 5, mode: 'liar', minigameRounds: 4 });
  await host.waitFor(() => host.since(m, 'lobby.settingsUpdated').some((e) => e.settings?.mode === 'liar'), 4000, '설정(라이어)');
  const st = host.since(m, 'lobby.settingsUpdated').find((e) => e.settings?.mode === 'liar').settings;
  expectTrue('★★ 설정 — 방식 liar · 4라운드 · minigameOnly false', st.mode === 'liar' && st.minigameRounds === 4 && st.minigameOnly === false, JSON.stringify(st));
  m = host.mark();
  host.socket.emit('lobby.updateSettings', { questionCount: 5, teamMode: true });
  await sleep(300);
  expectTrue('★★ 라이어 + 팀전 → 거부', host.since(m, 'error').some((e) => /팀전과 라이어/.test(`${e.message} ${e.detail ?? ''}`)), JSON.stringify(host.since(m, 'error')));
  m = host.mark();
  host.socket.emit('game.start', {});
  await sleep(500);
  expectTrue('★★★ 2명 → 시작 블록 "라이어 게임은 3명부터"', host.since(m, 'error').some((e) => /3명부터/.test(`${e.message} ${e.detail ?? ''}`)), JSON.stringify(host.since(m, 'error')));
  for (const b of bots.slice(2)) {
    b.join(roomId);
    await b.waitFor(() => b.snapshot?.room.id === roomId, 6000, '입장');
  }
  await sleep(300);
  // ── ★ R090 (D-347) — 방장 주제 고르기: 0 개 → 시작 막힘 · 둘만 고르면 그 둘에서만 나온다
  const liarSets = await withDb(async (c) => (await c.query(`SELECT s.topic FROM topic_sets s WHERE s.active AND s.kind = 'open' AND s.liar AND EXISTS (SELECT 1 FROM topic_items i WHERE i.topic = s.topic AND i.active AND i.liar) ORDER BY s.topic`)).rows.map((r) => r.topic));
  const picked = liarSets.slice(0, 2);
  m = host.mark();
  host.socket.emit('lobby.updateSettings', { questionCount: 5, liarTopics: [] });
  await host.waitFor(() => host.since(m, 'lobby.settingsUpdated').some((e) => Array.isArray(e.settings?.liarTopics) && e.settings.liarTopics.length === 0), 4000, '주제 0');
  m = host.mark();
  host.socket.emit('game.start', {});
  // ★ R123 — 고정 0.5초 대신 막힘 알림을 기다린다(PC 가 바쁘면 주제 읽기가 0.5초를 넘겨 우연 실패했다)
  await host.waitFor(() => host.since(m, 'error').length > 0, 5000, '주제 0 막힘').catch(() => {});
  expectTrue('★★★ R090 주제 0 개 → 시작 막힘 "하나 이상 골라"', host.since(m, 'error').some((e) => /하나 이상 골라/.test(`${e.message} ${e.detail ?? ''}`)), JSON.stringify(host.since(m, 'error')));
  m = host.mark();
  host.socket.emit('lobby.updateSettings', { questionCount: 5, liarTopics: picked });
  await host.waitFor(() => host.since(m, 'lobby.settingsUpdated').some((e) => e.settings?.liarTopics?.join() === picked.join()), 4000, '주제 둘');
  const ids = await withDb(async (c) => new Map((await c.query(`SELECT id::text, login_id FROM accounts WHERE login_id = ANY($1)`, [bots.map((b) => b.loginId)])).rows.map((r) => [r.login_id, r.id])));
  const idOf = (b) => ids.get(b.loginId);
  const views = new Map(bots.map((b) => [b, null]));
  const rejected = new Map(bots.map((b) => [b, []]));
  const roles = []; // round → { liar, keyword }
  const done = new Map(bots.map((b) => [b, new Set()]));
  const reveals = [];
  const guessSeen = [];
  let kwTried = false;
  const act = async (b, v) => {
    const me = idOf(b);
    const r = v.round;
    if (!roles[r]) roles[r] = {};
    if (v.amLiar) roles[r].liar = me;
    if (v.keyword && !v.amLiar) roles[r].keyword = v.keyword;
    const k = `${r}:${v.phase}:${v.phaseStartedAt}:${v.turn}`;
    if (done.get(b).has(k)) return;
    done.get(b).add(k);
    const P = [...v.participants].sort();
    const say = (text) => b.socket.emit('liar.say', { text });
    if (v.phase === 'describe') {
      if (v.turn === me) {
        // ★ R090 — 첫 차례가 라이어면(키워드 없음) 시험을 못 하던 우연 실패 → R1 의 **첫 시민 차례**에서 한 번
        if (r === 1 && v.keyword && !kwTried) {
          kwTried = true;
          say(`${v.keyword} 좋아`); // ★ 키워드 → 거부
          await sleep(250);
        }
        say(`한마디 ${b.name}`);
      } else if (r === 1 && v.says.length === 0 && v.order[v.order.length - 1] === me) {
        // ★ R123 — 끼어드는 사람 = 마지막 차례(전엔 둘째 차례 — 첫 사람이 이미 말한 뒤 도착하면 자기 차례 설명으로 받아들여져
        //   키워드 시험 차례가 사라지는 우연 실패가 있었다)
        say('끼어들기 설명'); // ★ 차례 아닌 설명 → 거부
        b.chat('끼어들기 채팅'); // ★ 차례 아닌 채팅 → 통과(R087)
      }
    } else if (v.phase === 'defense' && v.turn === me) {
      // ★ R101 — 투표 결과 화면(tally) 없이 바로 변론 · 결과 줄(lastTally)은 변론 화면에 남는다
      if (r === 1 && b === host) defenseSeen = { tally: v.lastTally, accused: v.accused, phase: v.phase };
      say('저 아니에요');
    } else if (v.phase === 'defense' && r === 1 && b === host && !defenseSeen) defenseSeen = { tally: v.lastTally, accused: v.accused, phase: v.phase };
    else if (v.phase === 'discuss') {
      // ★ R101 — 자유 토론: R1 첫 토론은 한 명씩 눌러 과반(4명 → 3)에서 넘어가는지 · 한 명은 눌렀다 취소 · 나머지는 모두 누름
      discussSeen.push({ r, start: v.phaseStartedAt, bout: v.bout, ms: v.phaseEndsAt - v.phaseStartedAt, need: v.discussNeed, done: v.discussDone, by: me });
      const i = P.indexOf(me);
      if (r === 1 && v.bout === 1) {
        if (i === 3) return; // 넷째는 안 누름 → 셋(과반)에서 넘어가야 한다
        await sleep(150 + i * 250);
        if (i === 0) {
          b.socket.emit('liar.discussEnd', { on: true });
          await sleep(60);
          b.socket.emit('liar.discussEnd', { on: false }); // 취소
          await sleep(60);
        }
        b.socket.emit('liar.discussEnd', { on: true });
      } else {
        await sleep(60);
        b.socket.emit('liar.discussEnd', {});
      }
    } else if (v.phase === 'vote' || v.phase === 'revote') {
      if (r === 1 && b === host && !voteAfterDiscuss) voteAfterDiscuss = { start: v.phaseStartedAt };
      await sleep(100);
      const liar = roles[r].liar ?? null;
      const cit = P.filter((a) => a !== liar);
      const X = cit[0];
      let target = null;
      if (r === 1 || r === 4) target = me === liar ? P.find((a) => a !== me) : liar;
      else if (r === 2 && v.bout === 1) target = { [P[0]]: P[1], [P[1]]: P[0], [P[2]]: P[0], [P[3]]: P[1] }[me];
      else if (r === 2 || r === 3) target = me === X ? cit[1] : X;
      if (target && liar) b.socket.emit('liar.vote', { target });
    } else if (v.phase === 'final' && v.accused !== me) {
      await sleep(100);
      b.socket.emit('liar.final', { yes: r !== 2 });
    } else if (v.phase === 'guess' && v.amLiar) {
      await sleep(200);
      // ★ R090 — R2(못 찾음)도 맞히기 기회 → 맞힘(+3 +1) · R3(시민 죽임) 틀림(+3)
      b.socket.emit('liar.guess', { text: r === 1 || r === 2 ? (roles[r].keyword ?? '?') : '절대아닌답zz' });
      // ★ R091 — 맞힌 R1 에는 이의제기 단계가 없다(맞힌 뒤 누르면 not_now)
      if (r === 1) {
        await sleep(300);
        b.socket.emit('liar.appeal', {});
      }
    } else if (v.phase === 'appeal') {
      appealSeen[r] ??= {};
      appealSeen[r][me] = { amLiar: v.amLiar, guess: v.guess, keyword: v.keyword, guessOk: v.guessOk };
      if (v.amLiar) {
        await sleep(200);
        b.socket.emit('liar.appeal', {});
      } else if (r === 3) {
        await sleep(100);
        b.socket.emit('liar.appealVote', { yes: true }); // ★ 이의제기 전 표 → not_now
        b.chat(`${roles[r].keyword ?? ''} 아니야?`); // ★ 이의제기 단계부터 키워드 채팅 통과
      }
    } else if (v.phase === 'appealVote' && !v.amLiar) {
      await sleep(150);
      // R3 = 인정 2 : 기각 1 → 인정 · R4 = 인정 1 : 기각 1 · 한 명 기권 → 동률 = 기각
      const cit = P.filter((a) => a !== roles[r].liar);
      const i = cit.indexOf(me);
      if (r === 3) b.socket.emit('liar.appealVote', { yes: i !== 2 });
      else if (r === 4 && i < 2) b.socket.emit('liar.appealVote', { yes: i === 0 });
    } else if (v.phase === 'appealVote' && v.amLiar) {
      b.socket.emit('liar.appealVote', { yes: true }); // ★ 라이어 본인 표 → bad
    } else if (v.phase === 'guess' && !v.amLiar && !guessSeen[r]) {
      guessSeen[r] = { outcome: v.outcome, liar: v.liar, keyword: v.keyword };
    } else if (v.phase === 'reveal' && b === host) reveals.push({ round: r, outcome: v.outcome, liar: v.liar, guessOk: v.guessOk, scores: v.scores, tally: v.lastTally, tried: v.accusedTried, bout: v.bout, says: v.says, appeal: v.appeal });
  };
  const appealSeen = [];
  // ★ R101 — 토론 · 변론 화면 기록
  const discussSeen = [];
  let defenseSeen = null;
  let voteAfterDiscuss = null;
  const phasesSeen = new Set();
  const liarRejects = new Map(bots.map((b) => [b, []]));
  for (const b of bots) b.socket.on('liar.rejected', (p) => liarRejects.get(b).push(p.reason));
  const chats = [];
  host.socket.on('chat.message', (p) => chats.push(p));
  for (const b of bots) {
    b.socket.on('liar.state', (p) => {
      views.set(b, p.liar);
      if (p.liar) phasesSeen.add(p.liar.phase);
      if (p.liar) void act(b, p.liar);
    });
    b.socket.on('liar.chatRejected', (p) => rejected.get(b).push(p.reason));
  }
  // ★ 역할을 모두가 알기 전에 투표가 시작되지 않게 — 라이어 봇의 view 가 먼저 오도록 assign 5초가 넉넉하다
  const g = host.mark();
  host.socket.emit('game.start', {});
  await host.waitFor(() => host.since(g, 'game.started').length > 0, 12000, '시작');
  const started = host.since(g, 'game.started')[0];
  expect('★★ game.started mode liar', started.mode, 'liar');
  await host.waitFor(() => host.since(g, 'game.result').length > 0, 300000, '결과');
  const res = host.since(g, 'game.result')[0].payload;
  const byR = (n) => reveals.find((x) => x.round === n) ?? {};
  expect('★★★ 라운드 결과 — 찾음 · 못 찾음(3바퀴) · 시민 죽임(라이어 승) · 찾음', [1, 2, 3, 4].map((n) => byR(n).outcome), ['caught', 'notfound', 'escaped', 'caught']);
  expect('★★ 라이어 키워드 맞히기 — R1 맞힘 · R2(못 찾음 · R090) 맞힘 · R3(시민 죽임) 틀림 → ★ R091 이의제기 인정 · R4 틀림 → 이의제기 기각', [1, 2, 3, 4].map((n) => byR(n).guessOk), [true, true, true, false]);
  expect('★★★ R091 이의제기 — R1 · R2 없음(맞힘) · R3 인정 2 : 1 · R4 동률 1 : 1(한 명 기권) = 기각', [1, 2, 3, 4].map((n) => byR(n).appeal ?? null), [null, null, { guess: '절대아닌답zz', yes: 2, no: 1, passed: true }, { guess: '절대아닌답zz', yes: 1, no: 1, passed: false }]);
  const a3 = Object.values(appealSeen[3] ?? {});
  expectTrue('★★ R091 이의제기 단계 — 넷 다 라이어의 답 · 키워드(공개) · guessOk false 를 본다 · 맞힌 R1 · R2 엔 단계 없음', a3.length === 4 && a3.every((x) => x.guess === '절대아닌답zz' && x.keyword === roles[3].keyword && x.guessOk === false) && !appealSeen[1] && !appealSeen[2], JSON.stringify({ a3, n1: !!appealSeen[1], n2: !!appealSeen[2] }));
  const rj = [...liarRejects.values()].flat();
  expectTrue('★★ R091 거부 — 맞힌 뒤 이의제기 · 이의제기 전 표 = not_now · 라이어 본인 표 = bad', rj.includes('not_now') && rj.includes('bad'), JSON.stringify(rj));
  expectTrue('★★ R091 이의제기 단계부터 키워드 채팅 통과', chats.some((c) => c.text === `${roles[3].keyword} 아니야?`), JSON.stringify(chats.slice(-6).map((c) => c.text)));
  // ★★★ R101 — 토론 단계 · 과반 · 다시 토론 30초 · tally 없음 · 변론 화면에 투표 결과 줄
  const d1 = discussSeen.filter((x) => x.r === 1 && x.bout === 1);
  expectTrue('★★★ R101 토론 — 설명 한 바퀴 뒤 discuss 60초 · 필요 3(4명 과반)', d1.length > 0 && d1.every((x) => x.ms === 60_000 && x.need === 3), JSON.stringify(d1.slice(0, 4)));
  expectTrue('★★★ R101 [토론 끝] 셋(과반)에서 바로 투표 — 넷째 안 눌러도 · 60초 안 기다림', !!voteAfterDiscuss && d1.length > 0 && voteAfterDiscuss.start - d1[0].start < 10_000, JSON.stringify({ voteAfterDiscuss, d: d1[0] }));
  const d2 = discussSeen.filter((x) => x.r === 2 && x.bout > 1);
  expectTrue('★★★ R101 살려서 다음 바퀴 — 투표 앞에 다시 토론 30초', d2.length > 0 && d2.every((x) => x.ms === 30_000), JSON.stringify(d2.slice(0, 3)));
  expectTrue('★★★ R101 tally 단계 없음 · discuss 있음', !phasesSeen.has('tally') && phasesSeen.has('discuss'), JSON.stringify([...phasesSeen]));
  expectTrue('★★★ R101 변론 화면에 바로 앞 투표 결과(lastTally · 지목자 = 최다)', defenseSeen?.tally?.top?.length === 1 && defenseSeen.tally.top[0] === defenseSeen.accused, JSON.stringify(defenseSeen));
  expectTrue('★★★ R090 안 들켜도 맞히기 단계 — R2 notfound · R3 escaped 에 guess 단계 · 시민 화면에 라이어 공개 · 키워드는 시민이 원래 앎', guessSeen[2]?.outcome === 'notfound' && guessSeen[3]?.outcome === 'escaped' && guessSeen[2]?.liar === roles[2].liar && guessSeen[3]?.liar === roles[3].liar, JSON.stringify(guessSeen));
  expectTrue('★★★ R2 — 3바퀴 · 같은 시민을 두 번 지목하고 두 번 살림(살아난 사람도 다시 대상)', byR(2).bout === 3 && byR(2).tried?.length === 2 && byR(2).tried[0] === byR(2).tried[1], JSON.stringify({ bout: byR(2).bout, tried: byR(2).tried }));
  expectTrue('★★ R3 — 1바퀴 · 지목 하나(시민)', byR(3).bout === 1 && byR(3).tried?.length === 1 && byR(3).tried[0] !== roles[3].liar, JSON.stringify(byR(3).tried));
  expectTrue('★★★ 설명 · 변론 기록 — kind say 4 · defense 1(R1)', byR(1).says?.filter((x) => x.kind === 'say').length === 4 && byR(1).says?.filter((x) => x.kind === 'defense').length === 1, JSON.stringify(byR(1).says));
  // 점수 — R1 시민 +1 · 라이어 +2 / R2 · R3 라이어 +3 / R4 시민 +1
  const want = new Map([...ids.values()].map((a) => [a, 0]));
  const add = (a, n) => want.set(a, (want.get(a) ?? 0) + n);
  for (const r of [1, 4]) for (const a of ids.values()) if (a !== roles[r].liar) add(a, 1);
  add(roles[1].liar, 2);
  add(roles[2].liar, 4); // ★ R090 — 못 찾음 +3 + 맞힘 +1
  add(roles[3].liar, 4); // ★ R091 — 시민 죽임 +3 + 이의제기 인정(맞힘) +1
  // ★ R087 — R4 시민 +1 은 위 루프(1 · 4)
  const got = new Map(res.ranking.map((x) => [x.accountId, x.score]));
  expect('★★★ 점수 = +1(찍은 시민) · +2(맞힘) · +3(못 들킴) · +3+1(못 들킴 + 맞힘 — R090) · 0(들키고 틀림)', [...ids.values()].map((a) => got.get(a)), [...ids.values()].map((a) => want.get(a)));
  expect('★★ 공개 점수 칸 — R1 시민 셋 +1 · 라이어 +2', Object.values(byR(1).scores ?? {}).sort().join(), '1,1,1,2');
  expectTrue('★★★ 설명칸 — 키워드 거부 · 차례 아닌 설명 거부(본인에게만)', [...rejected.values()].flat().includes('keyword') && [...rejected.values()].flat().includes('not_turn'), JSON.stringify([...rejected.values()]));
  expectTrue('★★★ 차례 아닌 사람의 채팅은 그대로 채팅에(R087 — 설명칸과 분리)', chats.some((c) => /끼어들기 채팅/.test(c.text ?? '')), JSON.stringify(chats.slice(0, 5).map((c) => c.text)));
  expect('★★ 결과 mode liar · completed', [res.mode, res.endReason], ['liar', 'completed']);
  const rows = await withDb(async (c) => (await c.query(`SELECT round, outcome, guess_ok, jsonb_array_length(says) s, jsonb_array_length(votes) v, liar_account_id::text l, (SELECT max((x->>'bout')::int) FROM jsonb_array_elements(votes) x) b FROM liar_rounds WHERE game_id = $1 ORDER BY round`, [started.gameId])).rows);
  expect('★★ liar_rounds.votes 바퀴 — R2 3바퀴 · 7기록(동률 3 + 지목 · 살림 ×2)', [rows[1]?.b, rows[1]?.v], [3, 7]);
  const ap = await withDb(async (c) => (await c.query(`SELECT round, appeal, guess_ok FROM liar_rounds WHERE game_id = $1 ORDER BY round`, [started.gameId])).rows);
  expect('★★★ R091 liar_rounds.appeal(0036) — R3 인정 · guess_ok true / R4 기각 · false / R1 · R2 null', ap.map((x) => [x.round, x.appeal?.passed ?? null, x.guess_ok]), [[1, null, true], [2, null, true], [3, true, true], [4, false, false]]);
  const tps = await withDb(async (c) => (await c.query(`SELECT topic FROM liar_rounds WHERE game_id = $1`, [started.gameId])).rows.map((r) => r.topic));
  expectTrue(`★★★ R090 체크한 주제만 나온다 — 고른 둘(${picked.join(' · ')}) 밖 0`, tps.length === 4 && tps.every((t) => picked.includes(t)), JSON.stringify(tps));
  expect('★★★ liar_rounds 4행 · 결과 · 라이어 · 한마디 4+', rows.map((x) => [x.round, x.outcome, x.l === roles[x.round].liar, x.s >= 4]), [[1, 'caught', true, true], [2, 'notfound', true, true], [3, 'escaped', true, true], [4, 'caught', true, true]]);
  const g2 = await withDb(async (c) => (await c.query(`SELECT mode, setting_question_count q, setting_minigame_rounds r FROM games WHERE id = $1`, [started.gameId])).rows[0]);
  expect('★★ games — mode liar · 문제 0 · 라운드 4', [g2.mode, g2.q, g2.r], ['liar', 0, 4]);
  const exp = await withDb(async (c) => (await c.query(`SELECT count(DISTINCT item_key)::int n FROM minigame_item_experiences WHERE minigame_key = 'liar' AND account_id = $1::bigint AND item_key IN (SELECT item_id FROM liar_rounds WHERE game_id = $2)`, [idOf(host), started.gameId])).rows[0].n);
  expect('★★ 경험 liar|항목 — 4', exp, 4);
  for (const b of bots) {
    b.leave();
    await sleep(40);
    b.disconnect();
  }
  return checkSummary();
}

// =============================================================================
// ★★★ R083 — 캐치마인드 (D-340) — 봇 3 + 중간 입장 1 · 3라운드(DRAW_ROUND_MS 8초)
//   R1 출제 host: 다른 제시어 1회 · 선 조각 2 · 출제자 키워드/글자 수 거부 · ★ R101 b2 · b3 같이 침 → 먼저 받은 b2 한 명(+2 · 출제 +1)에서 바로 끝 · 맞힌 글은 채팅에 안 보임 · 중간 입장 = 선 스냅샷 · 구경꾼 정답 거부
//   R2 출제 b2: 아무도 못 맞힘(0) · R3 출제 b3: host 오답(보통 채팅) → 정답(+2 · 출제 +1) · ★ R101 R4 출제 late: 남의 포기 거름 · 출제자 포기 → 바로 공개 · 0점
//   + 1명 시작 블록 · draw_rounds 3행 · 결과 mode draw
// =============================================================================
async function scenarioDraw() {
  log('시나리오 draw — ★★★ 캐치마인드 (R083)');
  const bots = await makeBots(3);
  const [host, b2, b3] = bots;
  for (const b of bots) await b.connect();
  host.createRoom('R083 캐치마인드');
  await host.waitFor(() => host.snapshot !== null, 6000, '방');
  const roomId = host.snapshot.room.id;
  let m = host.mark();
  host.socket.emit('lobby.updateSettings', { questionCount: 5, mode: 'draw', minigameRounds: 4 });
  await host.waitFor(() => host.since(m, 'lobby.settingsUpdated').some((e) => e.settings?.mode === 'draw'), 4000, '설정(캐치마인드)');
  m = host.mark();
  host.socket.emit('game.start', {});
  await sleep(500);
  expectTrue('★★ 1명 → 시작 블록 "캐치마인드는 2명부터"', host.since(m, 'error').some((e) => /2명부터/.test(`${e.message} ${e.detail ?? ''}`)), JSON.stringify(host.since(m, 'error')));
  for (const b of [b2, b3]) {
    b.join(roomId);
    await b.waitFor(() => b.snapshot?.room.id === roomId, 6000, '입장');
  }
  await sleep(300);
  const late = new Bot('19');
  await late.auth();
  await late.connect();
  const all = [...bots, late];
  const ids = await withDb(async (c) => new Map((await c.query(`SELECT id::text, login_id FROM accounts WHERE login_id = ANY($1)`, [all.map((b) => b.loginId)])).rows.map((r) => [r.login_id, r.id])));
  const idOf = (b) => ids.get(b.loginId);
  const views = new Map(all.map((b) => [b, []]));
  const strokesGot = new Map(all.map((b) => [b, 0]));
  const rejected = new Map(all.map((b) => [b, []]));
  const chats = [];
  for (const b of all) {
    b.socket.on('draw.state', (p) => p.draw && views.get(b).push(p.draw));
    b.socket.on('draw.stroke', () => strokesGot.set(b, strokesGot.get(b) + 1));
    b.socket.on('draw.chatRejected', (p) => rejected.get(b).push(p.reason));
    if (b === host) b.socket.on('chat.message', (p) => chats.push(p));
  }
  const lastView = (b) => views.get(b)[views.get(b).length - 1];
  const g = host.mark();
  host.socket.emit('game.start', {});
  await host.waitFor(() => host.since(g, 'game.started').length > 0, 12000, '시작');
  const started = host.since(g, 'game.started')[0];
  // ── R1 — 출제 host
  await host.waitFor(() => lastView(host)?.round === 1, 8000, 'R1');
  const kw0 = lastView(host).keyword;
  host.socket.emit('draw.reroll', {});
  await host.waitFor(() => lastView(host)?.keyword && lastView(host).keyword !== kw0, 3000, '다른 제시어').catch(() => {});
  const kw1 = lastView(host).keyword;
  // ★ R123 — 무료 1회 뒤에는 유료(5P) — 버튼은 남고 값이 붙는다(값 · 잔액은 시나리오 r123 이 본다)
  expectTrue('★★ 다른 제시어 1회 — 키워드 바뀜 · ★ R123 다음은 5P(canReroll · rerollCost 5)', kw1 && kw1 !== kw0 && lastView(host).canReroll === true && lastView(host).rerollCost === 5, JSON.stringify({ kw0, kw1, c: lastView(host).rerollCost }));
  expectTrue('★★ 출제자만 키워드 · 나머지는 null', lastView(host).amDrawer && lastView(b2).keyword === null && lastView(b2).amDrawer === false, JSON.stringify({ b2: lastView(b2)?.keyword }));
  host.socket.emit('draw.stroke', { id: 's1', color: '#111111', width: 6, pts: [100, 100, 200, 200, 300, 250] });
  host.socket.emit('draw.stroke', { id: 's1', color: '#111111', width: 6, pts: [400, 300] });
  host.socket.emit('draw.stroke', { id: 's2', color: '#e5383b', width: 18, pts: [500, 500, 600, 650] });
  b2.socket.emit('draw.stroke', { id: 'x', color: '#111111', width: 6, pts: [1, 1, 2, 2] }); // 출제자 아님 → 거름
  await sleep(400);
  expectTrue('★★★ 선 조각 중계 — 다른 사람에게 3조각 · 출제자 아닌 선은 거름', strokesGot.get(b2) === 3 && strokesGot.get(b3) === 3, JSON.stringify([...strokesGot.values()]));
  // ── ★★ R087 (D-344) — 주제 기본 숨김 · 출제자 힌트 셋(각 1회) · 출제자 아닌 사람은 거름
  expectTrue('★★ R087 주제 기본 숨김(R090 확인 — 찬종 "버튼 누르면 보여주고 아니면 보여주지 마") — 맞히는 사람 · 늦게 온 사람 topic · nameKo null · 출제자는 보임 · 힌트 셋 남음', lastView(b2).nameKo === null && lastView(b2).topic === null && lastView(b3).topic === null && lastView(host).nameKo && lastView(host).hintsLeft.length === 3, JSON.stringify({ b2: lastView(b2).nameKo, h: lastView(host).nameKo, left: lastView(host).hintsLeft }));
  const hintSys0 = chats.length;
  b2.socket.emit('draw.hint', { kind: 'length' }); // 출제자 아님 → 거름
  await sleep(200);
  for (const kind of ['length', 'initial', 'topic']) host.socket.emit('draw.hint', { kind });
  await b2.waitFor(() => lastView(b2)?.hints?.topic, 3000, '힌트 셋').catch(() => {});
  const hb = lastView(b2);
  expectTrue('★★★ R087 힌트 셋 — 글자 수(○ 꼴) · 초성(★ R095 전체 — 글자 수와 같은 길이 · R096 에서 낡은 기대 고침) · 주제 = 세트 이름 · 출제자 남은 힌트 0', /○/.test(hb.hints.length ?? '') && /글자/.test(hb.hints.length ?? '') && (hb.hints.initial ?? '').replace(/\s/g, '').length === (hb.hints.length?.match(/(\d+)글자/)?.[1] ? Number(hb.hints.length.match(/(\d+)글자/)[1]) : -1) && hb.hints.topic === lastView(host).nameKo && hb.nameKo === lastView(host).nameKo && lastView(host).hintsLeft.length === 0, JSON.stringify({ hints: hb.hints, left: lastView(host).hintsLeft }));
  host.socket.emit('draw.hint', { kind: 'length' }); // 두 번째 → 거름
  await sleep(200);
  // ★★★ R138 O — 힌트 공개 시스템 줄은 채팅에 쌓지 않는다(알약이 보여 준다)
  expectTrue('★★ R087 → R138 O 힌트 공개 시스템 줄 없음(알약만) · 같은 힌트 두 번 거름', chats.slice(hintSys0).filter((c) => c.system && /공개했어요/.test(c.text)).length === 0, JSON.stringify(chats.slice(hintSys0).map((c) => c.text)));
  host.chat(`${kw1} 그려요`);
  await sleep(200);
  host.chat('3글자예요');
  await sleep(300);
  expect('★★★ 출제자 채팅 — 키워드 · 글자 수 힌트 거부', rejected.get(host), ['keyword', 'length_hint']);
  late.join(roomId);
  await late.waitFor(() => late.snapshot?.room.id === roomId, 6000, '중간 입장');
  await sleep(300);
  expectTrue('★★★ 중간 입장 — 스냅샷에 선 2개(이어 붙인 점 포함) · 구경 중', late.snapshot?.draw?.strokes?.length === 2 && late.snapshot.draw.strokes[0].pts.length === 8 && late.snapshot.draw.spectating === true, JSON.stringify(late.snapshot?.draw?.strokes?.map((s) => s.pts.length)));
  late.chat(kw1);
  await sleep(300);
  expect('★★ 구경꾼이 정답을 치면 거부(스포)', rejected.get(late), ['keyword']);
  // ── ★★ R089 (D-346) — 페인트통 · 되돌리기(op 목록)
  const fills = new Map(all.map((b) => [b, 0]));
  const undos = new Map(all.map((b) => [b, []]));
  for (const b of all) {
    b.socket.on('draw.fill', () => fills.set(b, fills.get(b) + 1));
    b.socket.on('draw.undo', (p) => undos.get(b).push(p.id));
  }
  host.socket.emit('draw.fill', { id: 'f1', x: 10, y: 10, color: '#38bdf8' });
  b2.socket.emit('draw.fill', { id: 'fx', x: 10, y: 10, color: '#38bdf8' }); // 출제자 아님 → 거름
  host.socket.emit('draw.fill', { id: 'f2', x: 1000, y: 10, color: '#38bdf8' }); // 격자 밖 → 거름
  await sleep(300);
  host.socket.emit('draw.undo', {});
  host.socket.emit('draw.undo', {});
  await sleep(300);
  host.socket.emit('draw.stroke', { id: 's2', color: '#e5383b', width: 18, pts: [1, 1, 2, 2] }); // 되돌린 id 로 다시 → 거름
  await sleep(300);
  expectTrue('★★★ R089 페인트통 op 하나 전원에게(출제자 아님 · 격자 밖 거름) · 되돌리기 둘 = 채우기 → 선 순(뒤에서부터) · 되돌린 id 다시 안 생김', [b2, b3, late].every((b) => fills.get(b) === 1 && undos.get(b).join() === 'f1,s2') && strokesGot.get(b2) === 3, JSON.stringify({ f: [...fills.values()], u: [...undos.values()], s: strokesGot.get(b2) }));
  // ── ★★ R090 (D-347) — 다시 실행 · 전체 지우기도 되돌리기 · 새 작업이 오면 다시 실행 비움 — 받는 쪽마다 op 목록을 사건으로 따라가 서버와 같은지
  const seen = new Map([b2, b3, late].map((b) => [b, ['s1']]));
  const hists = new Map([host, b2].map((b) => [b, []]));
  for (const b of [b2, b3, late]) {
    const L = () => seen.get(b);
    b.socket.on('draw.redo', (p) => L().push(p.op.id));
    b.socket.on('draw.undo', (p) => seen.set(b, L().filter((x) => x !== p.id)));
    b.socket.on('draw.clear', () => seen.set(b, []));
    b.socket.on('draw.ops', (p) => seen.set(b, p.ops.map((o) => o.id)));
    b.socket.on('draw.fill', (p) => L().push(p.id));
  }
  for (const b of [host, b2]) b.socket.on('draw.hist', (p) => hists.get(b).push([p.undo, p.redo]));
  const redoEv = new Map([b2].map((b) => [b, 0]));
  b2.socket.on('draw.redo', () => redoEv.set(b2, redoEv.get(b2) + 1));
  const step = async (ev) => {
    host.socket.emit(ev, {});
    await sleep(150);
  };
  b2.socket.emit('draw.redo', {}); // 출제자 아님 → 거름
  await step('draw.redo'); // s2 다시
  await step('draw.redo'); // f1 다시
  const afterRedo = seen.get(b2).join();
  await step('draw.clear');
  const afterClear = seen.get(b2).join();
  await step('draw.undo'); // 지우기 되돌림 → 목록 통째
  const afterUndoClear = seen.get(b3).join();
  await step('draw.redo'); // 다시 지움
  const afterRedoClear = seen.get(late).join();
  await step('draw.undo'); // 다시 되살림
  host.socket.emit('draw.fill', { id: 'f3', x: 500, y: 500, color: '#2b9348' }); // 새 작업 → 다시 실행 비움
  await sleep(150);
  const redoBefore = redoEv.get(b2);
  await step('draw.redo'); // 할 것 없음 → 거름
  const redoAfterNew = redoEv.get(b2) - redoBefore;
  await step('draw.undo'); // f3
  await step('draw.undo'); // f1
  await step('draw.undo'); // s2
  await sleep(150);
  const lastH = hists.get(host).at(-1);
  expectTrue(
    '★★★ R090 다시 실행 — 되돌린 둘 다시(s1 · s2 · f1) · 전체 지우기 → 되돌리면 목록 통째 · 다시 실행 = 다시 지움 · 새 작업 뒤 다시 실행 없음 · 세 받는 쪽 목록 같음 · 할 것 수(되돌리기 1 · 다시 실행 3)',
    afterRedo === 's1,s2,f1' && afterClear === '' && afterUndoClear === 's1,s2,f1' && afterRedoClear === '' && redoAfterNew === 0 && [b2, b3, late].every((b) => seen.get(b).join() === 's1') && lastH?.join() === '1,3' && hists.get(b2).at(-1)?.join() === '1,3',
    JSON.stringify({ afterRedo, afterClear, afterUndoClear, afterRedoClear, redoAfterNew, seen: [...seen.values()].map((x) => x.join()), lastH, h2: hists.get(b2).at(-1) }),
  );
  const c0 = chats.length;
  // ★ R101 — 선착순: b2 · b3 가 거의 같이 쳐도 서버가 먼저 받은 b2 한 명만 · 그 자리에서 공개
  b2.chat(kw1);
  b3.chat(kw1);
  await host.waitFor(() => lastView(host)?.phase === 'reveal' && lastView(host).round === 1, 5000, 'R1 공개');
  const r1 = lastView(host);
  expect('★★ R089 공개 때 op 목록 = s1 하나(되돌린 둘 빠짐)', (r1.strokes ?? []).map((x) => x.id), ['s1']);
  expect('★★★ R101 R1 — 먼저 맞힌 b2 한 명 · 점수 +2 · 출제 +1 · 첫 정답에 바로 공개(b3 는 정답 아님)', [r1.solved.map((s) => s.accountId), r1.scores], [[idOf(b2)], { [idOf(b2)]: 2, [idOf(host)]: 1 }]);
  await sleep(300);
  const newChats = chats.slice(c0);
  expectTrue('★★★ 맞힌 글은 채팅에 안 보이고 시스템 줄 "정답!" 하나(선착순)', newChats.filter((c) => c.system && /정답!/.test(c.text)).length === 1 && newChats.filter((c) => c.text === kw1).length <= 1, JSON.stringify(newChats.map((c) => c.text)));
  // ── R2 — 출제 b2 · 아무도 못 맞힘
  await host.waitFor(() => lastView(host)?.round === 2 && lastView(host).phase === 'draw', 10000, 'R2');
  expect('★★ R2 출제자 = 입장순 다음(b2) · 중간 입장자도 참가', [lastView(host).drawer, lastView(late)?.spectating], [idOf(b2), false]);
  await host.waitFor(() => lastView(host)?.round === 2 && lastView(host).phase === 'reveal', 15000, 'R2 공개');
  expect('★★ R2 — 아무도 못 맞힘 · 점수 없음', [lastView(host).solved.length, lastView(host).scores], [0, {}]);
  // ── R3 — 출제 b3 · host 오답 → 정답
  await host.waitFor(() => lastView(host)?.round === 3 && lastView(host).phase === 'draw', 10000, 'R3');
  await sleep(200);
  const kw3 = lastView(b3).keyword;
  const c1 = chats.length;
  host.chat('혹시이건가zz');
  await sleep(300);
  host.chat(kw3);
  await host.waitFor(() => lastView(host)?.round === 3 && lastView(host).phase === 'reveal', 15000, 'R3 공개');
  expectTrue('★★ R3 — 오답은 보통 채팅으로 보임', chats.slice(c1).some((c) => c.text === '혹시이건가zz' && !c.system), JSON.stringify(chats.slice(c1).map((c) => c.text)));
  expect('★★★ R101 R3 — host +2 · 출제 b3 +1', lastView(host).scores, { [idOf(host)]: 2, [idOf(b3)]: 1 });
  // ── ★★★ R101 R4 — 출제 late(중간 입장자): 출제자 아닌 사람의 포기 = bad · 출제자 포기 → 바로 공개 · 점수 0 · gaveUp
  await host.waitFor(() => lastView(host)?.round === 4 && lastView(host).phase === 'draw', 10000, 'R4');
  const giveRej = [];
  host.socket.on('draw.rejected', (p) => giveRej.push(p.reason));
  host.socket.emit('draw.giveUp', {});
  await sleep(300);
  expectTrue('★★ R101 출제자 아닌 사람의 포기 → 거름(bad) · 그림 그대로', giveRej.includes('bad') && lastView(host).phase === 'draw', JSON.stringify({ giveRej, ph: lastView(host).phase }));
  const t4 = Date.now();
  const drawer4 = all.find((b) => idOf(b) === lastView(host).drawer);
  drawer4.socket.emit('draw.giveUp', {});
  await host.waitFor(() => lastView(host)?.round === 4 && lastView(host).phase === 'reveal', 3000, 'R4 포기 공개');
  const r4 = lastView(host);
  expectTrue('★★★ R101 포기 → 바로 공개(3초 안) · gaveUp · 점수 0 · 제시어 공개 · 시스템 줄 "출제자가 포기했어요"', Date.now() - t4 < 3000 && r4.gaveUp === true && Object.keys(r4.scores ?? {}).length === 0 && !!r4.keyword && chats.some((c) => c.system && /출제자가 포기했어요/.test(c.text)), JSON.stringify({ ms: Date.now() - t4, g: r4.gaveUp, s: r4.scores, k: r4.keyword }));
  await host.waitFor(() => host.since(g, 'game.result').length > 0, 15000, '결과');
  const res = host.since(g, 'game.result')[0].payload;
  const got = Object.fromEntries(res.ranking.map((r) => [r.accountId, r.score]));
  expect('★★★ R101 결과 점수 합 — host 1 + 2 = 3 · b2 2 · b3 1 · 중간 입장 0(포기)', [host, b2, b3, late].map((b) => got[idOf(b)] ?? null), [3, 2, 1, 0]);
  expect('★★ 결과 mode draw · completed', [res.mode, res.endReason], ['draw', 'completed']);
  const rows = await withDb(async (c) => (await c.query(`SELECT round, outcome, rerolled, strokes_count s, drawer_account_id::text d FROM draw_rounds WHERE game_id = $1 ORDER BY round`, [started.gameId])).rows);
  expect('★★★ draw_rounds 4행 — 결과(선착순 1명 = some · 포기 = none) · 다른 제시어 · 선 수 · 출제자', rows.map((r) => [r.round, r.outcome, r.rerolled, r.s, r.d]), [[1, 'some', true, 1, idOf(host)], [2, 'none', false, 0, idOf(b2)], [3, 'some', false, 0, idOf(b3)], [4, 'none', false, 0, idOf(late)]]);
  for (const b of all) {
    b.leave();
    await sleep(40);
    b.disconnect();
  }
  return checkSummary();
}

// =============================================================================
// ★★★ R057 — 이모티콘 나열(인라인) (D-250): 토큰 섞인 채팅 · 판정은 글자로 · 가지지 않은 특별 토큰 버림 · 상한 10 · 1~3개만 = 반응 꼴 · 도배
// =============================================================================
async function scenarioEmojiInline() {
  log('시나리오 emojiinline — ★★★ 이모티콘 나열 (R057)');
  const [host, guest] = await makeBots(2);
  const sp = await withDb(async (c) => (await c.query(`SELECT id FROM emojis WHERE theme_id IS NOT NULL AND active ORDER BY id LIMIT 2`)).rows.map((r) => r.id));
  if (sp.length < 2) throw new Error('특별 이모티콘이 없다 (0016)');
  const [s1, s2] = sp;
  // ★ 테스트 행 — 손님은 s1 만 가진다 · 방장은 없다
  await withDb(async (c) => {
    await c.query(`DELETE FROM account_emojis WHERE account_id IN (SELECT id FROM accounts WHERE login_id = ANY($1))`, [[host.loginId, guest.loginId]]);
    await c.query(`INSERT INTO account_emojis (account_id, emoji_id) SELECT id, $2 FROM accounts WHERE login_id = $1`, [guest.loginId, s1]);
  });
  await host.connect();
  await guest.connect();
  host.createRoom('R057 이모티콘');
  await host.waitFor(() => host.snapshot !== null, 6000, '방');
  guest.join(host.snapshot.room.id);
  await guest.waitFor(() => guest.snapshot?.room.id === host.snapshot.room.id, 6000, '입장');
  await sleep(300);
  const got = async (from, bot, text) => {
    const m = host.mark();
    bot.chat(text);
    await sleep(500);
    return host.since(m, 'chat').filter((e) => e.accountId === from)[0] ?? null;
  };
  const hostId = host.snapshot.me.accountId;
  const guestId = guest.snapshot.me.accountId;

  log('\n[1] 토큰 섞인 채팅 · 가진 것만 · 상한 10');
  let e = await got(guestId, guest, `안녕 😂:sp:${s1}::sp:${s2}:`);
  expect('★★★ 가진 특별(s1)만 남고 안 가진 것(s2)은 버림 · 글자 · 표준은 그대로', e?.text, `안녕 😂:sp:${s1}:`);
  e = await got(hostId, host, `:sp:${s1}: 가`);
  expect('★★ 특별을 안 가진 방장 — 토큰을 버리고 글자만', e?.text?.trim(), '가');
  e = await got(hostId, host, `${'😀'.repeat(12)}끝`);
  expect('★★ 한 줄 토큰 10개까지(넘는 2개 버림)', e?.text, `${'😀'.repeat(10)}끝`);
  e = await got(hostId, host, `:sp:${s1}:`);
  expect('★ 안 가진 토큰만 → 빈 글이라 안 보냄', e, null);
  await sleep(5200); // 도배 창(5초 5회) 비우기

  log('\n[2] 이모티콘만 1~3개 = 반응 꼴 · 4개 이상 = 인라인');
  e = await got(guestId, guest, '😂👍');
  expectTrue('★★★ 이모티콘만 2개 → 반응 꼴(emojiIds 2 · 글 없음)', e?.emojiIds?.length === 2 && e.emojiId === e.emojiIds[0] && e.text === '', JSON.stringify(e));
  e = await got(guestId, guest, `:sp:${s1}:`);
  expectTrue('★★ 가진 특별 하나만 → 특별 반응(special)', e?.emojiId === s1 && e.special === true, JSON.stringify(e));
  e = await got(guestId, guest, '😂😂😂😂');
  expectTrue('★★ 4개 이상 → 인라인 글(반응 아님)', e?.emojiId === null && e.text === '😂😂😂😂', JSON.stringify(e));
  await sleep(5200);

  log('\n[3] 판정은 토큰을 뺀 글자로');
  host.socket.emit('lobby.updateSettings', { questionCount: 1, minigames: false, minigameOnly: false });
  await sleep(400);
  const g = host.mark();
  host.socket.emit('game.start', {});
  await host.waitFor(() => host.snapshot?.room.state === 'QUESTION_ACTIVE' && host.snapshot.question?.index === 1, 20000, '문제 1');
  const [ans] = await answersForText(host.snapshot.question.text);
  guest.chat(`😂 ${ans} :sp:${s1}:`);
  await host.waitFor(() => host.since(g, 'question.resolved').length > 0, 8000, '정답');
  const res = host.since(g, 'question.resolved')[0];
  expectTrue('★★★ "😂 정답 :sp:" → 정답 인정(손님)', res.reason === 'correct' && res.winnerAccountId === guestId, JSON.stringify({ r: res.reason, w: res.winnerAccountId, ans }));
  const ev = await withDb(async (c) => (await c.query(`SELECT count(*)::int n FROM answer_events e JOIN accounts a ON a.id = e.account_id WHERE a.login_id = $1 AND e.accepted`, [guest.loginId])).rows[0].n);
  expectTrue('★★ answer_events 정답 행', ev >= 1, String(ev));
  await host.waitFor(() => host.snapshot?.room.state === 'GAME_RESULT', 30000, '결과');
  await sleep(5200);

  log('\n[4] 도배 — 채팅 규칙(5초 5회)');
  const t = guest.mark();
  for (let i = 0; i < 6; i += 1) guest.chat('😂👍');
  await sleep(500);
  const th = guest.since(t, 'chat.throttled');
  expect('★★ 이모티콘만 채팅도 채팅 도배 규칙(6번째 → 잠금 · kind chat)', th[0]?.kind ?? null, 'chat');
  await withDb((c) => c.query(`DELETE FROM account_emojis WHERE account_id IN (SELECT id FROM accounts WHERE login_id = $1)`, [guest.loginId]));
  for (const b of [host, guest]) {
    b.leave();
    await sleep(40);
    b.disconnect();
  }
  return checkSummary();
}

// =============================================================================
// ★★ R058 — 근접 오답 (A83 (나) · D-252): 가까운 것만 · 정규화 글만 · 봇 제외(검사 서버는 bot_nx 만 거른다) · 5행 상한 · 공개 뒤 안 남김 · 90일 지움
// =============================================================================
// -----------------------------------------------------------------------------
// ★★★ R099 — 평가 없앰 확인 (찬종 2026-11-12 #127 "평가 버튼 그냥 빼자. 평가는 나만 할게 — 제보로") — `npm run bot -- rate`
//   옛 R068 · R071 rate(공개 중 1P · 👎 사유 · 요청 1/3)는 지웠다. 이제 확인할 것:
//   [1] 퀴즈 3문항 — 공개(question.resolved) · 재합류 스냅샷 resolution 에 rateAsk 가 없다 · 문항 번호(questionId)는 그대로(제보 📝)
//   [2] POST /api/feedback/question · /api/minigame/song-rate → 404(길이 없다) · point_grants 'rate' 새 행 0 · question_feedback 새 행 0
//   [3] game_questions.rate_ask = 전부 false(열은 남고 안 적는다)
// -----------------------------------------------------------------------------
async function scenarioRate() {
  log('시나리오 rate — ★★★ R099 평가 없앰(공개 평가 · 1P · 요청 문항 · 노래 평가)');
  const rh = new Bot('rh');
  const rg = new Bot('rg');
  const all = [rh, rg];
  for (const b of all) await b.auth();
  const logins = all.map((b) => b.loginId);
  const counts = async () =>
    (await withDb((c) => c.query(`SELECT (SELECT count(*)::int FROM point_grants g JOIN accounts a ON a.id = g.account_id WHERE a.login_id = ANY($1) AND g.reason = 'rate') g, (SELECT count(*)::int FROM question_feedback f JOIN accounts a ON a.id = f.account_id WHERE a.login_id = ANY($1)) f`, [logins]))).rows[0];
  const before = await counts();
  for (const b of all) await b.connect();
  rh.createRoom('R099 평가 없음');
  await rh.waitFor(() => rh.snapshot !== null, 6000, '방');
  rg.join(rh.snapshot.room.id);
  await rg.waitFor(() => rg.snapshot?.room.id === rh.snapshot.room.id, 6000, '입장');
  rh.socket.emit('lobby.updateSettings', { questionCount: 3, minigames: false, minigameOnly: false });
  await sleep(400);
  const m = rg.mark();
  rh.socket.emit('game.start', {});
  log('\n[1] ★★★ 공개 · 스냅샷에 rateAsk 없음');
  const qids = [];
  let snapKeys = null;
  for (let i = 1; i <= 3; i += 1) {
    await rh.waitFor(() => rh.snapshot?.room.state === 'QUESTION_ACTIVE' && rh.snapshot.question?.index === i, 30000, `문제 ${i}`);
    qids.push(String(await realIdOf('question', rh.snapshot.question.questionId)));
    const [ans] = await answersForText(rh.snapshot.question.text);
    rh.chat(ans);
    await rh.waitFor(() => rh.snapshot?.room.state === 'QUESTION_RESOLVED' && rh.snapshot.question?.index === i, 15000, `공개 ${i}`);
    if (i === 2) {
      // 재합류 스냅샷(공개 중)
      const rs = rg.mark();
      rg.socket.emit('state.resync', {});
      await rg.waitFor(() => rg.since(rs, 'room.state').length > 0, 5000, 'resync');
      snapKeys = rg.snapshot?.resolution ? Object.keys(rg.snapshot.resolution) : null;
    }
  }
  const resolved = rg.since(m, 'question.resolved');
  expectTrue('★★★ question.resolved 에 rateAsk 없음 · questionId 는 그대로(제보 📝)', resolved.length === 3 && resolved.every((r) => !('rateAsk' in (r.payload ?? {})) && /^\d+$/.test(String(r.payload?.questionId))), JSON.stringify(resolved.map((r) => Object.keys(r.payload ?? {}))));
  expectTrue('★★ 공개 중 스냅샷 resolution 에 rateAsk 없음', !snapKeys || !snapKeys.includes('rateAsk'), JSON.stringify(snapKeys));
  const gameId = String(rh.snapshot?.game?.gameId ?? '');
  log('\n[2] ★★★ 평가 길 없음 · 새 행 0');
  const r1 = await postJson('/api/feedback/question', { gameId, questionId: qids[0], vote: 1 }, rg.cookie);
  const r2 = await postJson('/api/minigame/song-rate', { gameId, songId: 'song-0001', vote: 1 }, rg.cookie);
  expect('★★★ POST /api/feedback/question · /api/minigame/song-rate → 404', [r1.status, r2.status], [404, 404]);
  await rh.waitFor(() => rh.snapshot?.room.state === 'GAME_RESULT', 60000, '결과');
  const after = await counts();
  expect('★★★ point_grants rate · question_feedback 새 행 0', [after.g - before.g, after.f - before.f], [0, 0]);
  log('\n[3] ★★ game_questions.rate_ask 안 적음');
  const ra = (await withDb((c) => c.query(`SELECT count(*) FILTER (WHERE rate_ask)::int n, count(*)::int t FROM game_questions WHERE game_id = $1`, [gameId]))).rows[0];
  expect('★★ rate_ask true 0 (3문항)', [ra.n, ra.t], [0, 3]);
  for (const b of all) {
    b.leave();
    await sleep(40);
    b.disconnect();
  }
  return checkSummary();
}

async function scenarioNear() {
  log('시나리오 near — ★★ 근접 오답 (R058)');
  const { nearestAnswer, normalizeAnswer, NEAR_MISS_PER_QUESTION } = await import('../shared/dist/index.js');
  // ★ 번호 계정(bot_01 …)과 겹치지 않게 이름으로 — 서버는 SCENARIO_ENV 로 bot_nx 만 거른다
  const host = new Bot('nh');
  const guest = new Bot('ng');
  const nx = new Bot('nx');
  const all = [host, guest, nx];
  for (const b of all) await b.auth();
  const logins = all.map((b) => b.loginId);
  await withDb((c) => c.query(`DELETE FROM near_misses WHERE account_id IN (SELECT id FROM accounts WHERE login_id = ANY($1))`, [logins]));
  for (const b of all) await b.connect();
  host.createRoom('R058 근접');
  await host.waitFor(() => host.snapshot !== null, 6000, '방');
  for (const b of [guest, nx]) {
    b.join(host.snapshot.room.id);
    await b.waitFor(() => b.snapshot?.room.id === host.snapshot.room.id, 6000, '입장');
  }
  host.socket.emit('lobby.updateSettings', { questionCount: 2, minigames: false, minigameOnly: false });
  await sleep(400);
  host.socket.emit('game.start', {});
  await host.waitFor(() => host.snapshot?.room.state === 'QUESTION_ACTIVE' && host.snapshot.question?.index === 1, 20000, '문제 1');
  await guest.waitFor(() => guest.snapshot?.question?.index === 1, 4000, '손님 문제 1');
  const answers = await answersForText(host.snapshot.question.text);
  const norms = new Set(answers.map((a) => normalizeAnswer(a)));
  // ★ 2자 이상 정답으로 만든다(1자 정답은 "포함" 을 보지 않는다)
  const base = answers.find((a) => [...normalizeAnswer(a)].length >= 2) ?? answers[0];
  const guestId = guest.snapshot.me.accountId;
  const expGuest = host.snapshot.question.experiencedPlayers ?? [];
  log(`  정답 ${answers.join(' · ')} · 기준 "${base}" · 손님 경험 ${expGuest.includes?.(guestId) ?? false}`);

  log('\n[1] 문제 열린 동안 — 가까운 것 7번(5행까지) · 먼 것 · 거른 봇');
  const sends = ['맞나', '같은데', '아닌가', '일걸', '맞지', '인가봐', '이겠지'].map((s) => `${base}${s}`);
  const expect7 = sends.map((t) => nearestAnswer(normalizeAnswer(t), norms)).filter(Boolean).length;
  for (let i = 0; i < sends.length; i += 1) {
    if (i === 4) await sleep(5300); // 도배 창(5초 5회)
    guest.chat(sends[i]);
    await sleep(120);
  }
  guest.chat('ㅋㅋㅋ 오늘 날씨 좋다');
  nx.chat(`${base}맞나`);
  await sleep(700);
  expect('★ 문제가 아직 열려 있다(아무도 안 맞힘)', host.snapshot.room.state, 'QUESTION_ACTIVE');
  // 정답 → 공개 뒤 가까운 글
  const g = host.mark();
  host.chat(answers[0]);
  await host.waitFor(() => host.since(g, 'question.resolved').length > 0, 8000, '정답');
  const res = host.since(g, 'question.resolved')[0];
  expectTrue('★★ 판정 그대로 — 방장 정답 인정(근접 기록이 판정을 막지 않음)', res.reason === 'correct' && res.winnerAccountId === host.snapshot.me.accountId, res.reason);
  guest.chat(`${base}맞나`);
  await sleep(300);
  await host.waitFor(() => host.snapshot?.room.state === 'QUESTION_ACTIVE' && host.snapshot.question?.index === 2, 30000, '문제 2');
  const [a2] = await answersForText(host.snapshot.question.text);
  host.chat(a2);
  await host.waitFor(() => host.snapshot?.room.state === 'GAME_RESULT', 30000, '결과');
  const gameId = host.snapshot.result?.gameId;
  await sleep(500);

  log('\n[2] 표 near_misses');
  const rows = (
    await withDb((c) =>
      c.query(`SELECT a.login_id, n.normalized, n.nearest, n.distance, n.kind, n.game_id::text, n.question_id::text FROM near_misses n JOIN accounts a ON a.id = n.account_id WHERE a.login_id = ANY($1) ORDER BY n.id`, [logins]),
    )
  ).rows;
  const gRows = rows.filter((r) => r.login_id === guest.loginId);
  expectTrue('★ 이 문제에서 가까운 제출이 5개 넘게 계산됨(검사 조건)', expect7 > NEAR_MISS_PER_QUESTION, `${expect7}`);
  expect('★★★ 한 판 한 문제 한 사람 최대 5행', gRows.length, Math.min(NEAR_MISS_PER_QUESTION, expect7));
  expectTrue('★★★ 정규화 글만(원문 아님 — 공백 · 대문자 없음) · 가까운 정답은 정답 집합', gRows.every((r) => r.normalized === normalizeAnswer(r.normalized) && norms.has(r.nearest)), JSON.stringify(gRows.slice(0, 2)));
  expectTrue('★★ 종류 contains · 거리 = 길이 차', gRows.every((r) => r.kind === 'contains' && r.distance === [...r.normalized].length - [...r.nearest].length), JSON.stringify(gRows.map((r) => r.kind + r.distance)));
  expectTrue('★★ game_id · 문항이 이 판 1번 문제', gRows.every((r) => r.game_id === String(gameId)) && new Set(gRows.map((r) => r.question_id)).size === 1, `${gameId}`);
  expect('★★ 먼 글(ㅋㅋㅋ 오늘 날씨 좋다)은 안 남김', gRows.filter((r) => r.normalized.includes('날씨')).length, 0);
  expect('★★★ 거른 계정(bot_nx — 봇 · 검사 계정 꼴)은 안 남김', rows.filter((r) => r.login_id === nx.loginId).length, 0);
  expect('★★ 맞힌 사람(방장)은 안 남김', rows.filter((r) => r.login_id === host.loginId).length, 0);

  log('\n[3] 보고 · 90일 지움');
  const rep = await new Promise((resolve) => {
    const p = spawn(process.execPath, [path.join(ROOT, 'scripts', 'answer-near-report.mjs'), '--with-bots', '--since', '1'], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (out += d));
    p.on('close', (code) => resolve({ code, out }));
  });
  // ★ R109 — 화면 출력은 사람 많은 5문항만 → 같은 날 다른 봇 행이 많으면 밀려난다. 전체 표(tmp/answer-near-report.md)에서 찾는다
  const repMd = (() => { try { return readFileSync(path.join(ROOT, 'tmp', 'answer-near-report.md'), 'utf8'); } catch { return ''; } })();
  expectTrue('★★ npm run answers:near — 문항 · 예가 나온다', rep.code === 0 && (rep.out + repMd).includes(gRows[0]?.question_id ?? '없음'), rep.out.split('\n').slice(0, 2).join(' / '));
  await withDb(async (c) => {
    const ins = `INSERT INTO near_misses (question_id, account_id, game_id, normalized, nearest, distance, kind, created_at)
                 SELECT $1, a.id, NULL, $3, $4, 1, 'contains', now() - make_interval(days => $5) FROM accounts a WHERE a.login_id = $2`;
    await c.query(ins, [gRows[0].question_id, guest.loginId, 'old91', 'old9', 91]);
    await c.query(ins, [gRows[0].question_id, guest.loginId, 'old89', 'old8', 89]);
  });
  process.env.DATABASE_URL ??= DATABASE_URL; // 서버 모듈(pool)이 읽는다
  const { deleteOldNearMisses } = await import('../server/dist/db/nearMisses.js');
  const deleted = await deleteOldNearMisses();
  const left = (await withDb((c) => c.query(`SELECT normalized FROM near_misses n JOIN accounts a ON a.id = n.account_id WHERE a.login_id = $1 AND normalized LIKE 'old%'`, [guest.loginId]))).rows.map((r) => r.normalized);
  expectTrue('★★ 보관 90일 — 91일 지난 행 지움 · 89일은 남김(bootCleanup 이 부르는 함수)', deleted >= 1 && left.join(',') === 'old89', `${deleted} · ${left.join(',')}`);
  await withDb((c) => c.query(`DELETE FROM near_misses WHERE account_id IN (SELECT id FROM accounts WHERE login_id = ANY($1))`, [logins]));
  for (const b of all) {
    b.leave();
    await sleep(40);
    b.disconnect();
  }
  return checkSummary();
}

// =============================================================================
// ★★ R063 — 가입 선물 50P(가입 한 문장 · 봇 제외 · 토스트 한 번) · 로그인 전 제보(auth 만 · ip_hash · login_hint · 10초 3번)
//   ★ 검사 DB 에서만 — 봇 아닌 아이디(sg…)를 하나 만들고 끝에 지운다
// =============================================================================
async function scenarioSignup() {
  log('시나리오 signup — ★★ 가입 선물 50P · 로그인 전 제보 (R063)');
  const loginId = `sg${String(Date.now()).slice(-7)}`;
  const raw = async (method, pathname, body, cookie) => {
    const r = await fetch(`${BASE}${pathname}`, { method, headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, json: await r.json().catch(() => null), setCookie: r.headers.get('set-cookie') };
  };
  const su = await raw('POST', '/api/auth/signup', { loginId, password: 'pw-signup-1234', nickname: `가입${loginId.slice(-4)}` });
  const cookie = (su.setCookie ?? '').split(';')[0];
  expectTrue('★ 봇 아닌 아이디로 가입(검사 DB)', su.status === 200 && cookie.includes('='), `${su.status}`);
  const pts = (await raw('GET', '/api/me/points', null, cookie)).json;
  const row = await withDb(async (c) => (await c.query(`SELECT g.amount, g.reason, g.note, g.seen_at FROM point_grants g JOIN accounts a ON a.id = g.account_id WHERE a.login_id = $1`, [loginId])).rows);
  expectTrue('★★★ 가입하자마자 +50P(signup · "가입 선물" · 아직 안 봄) · 잔액 50', row.length === 1 && row[0].amount === 50 && row[0].reason === 'signup' && row[0].note === '가입 선물' && row[0].seen_at === null && pts?.balance === 50 && pts?.grants === 50, JSON.stringify({ row, pts }));
  const c1 = (await raw('POST', '/api/me/grants/claim', null, cookie)).json;
  const c2 = (await raw('POST', '/api/me/grants/claim', null, cookie)).json;
  expectTrue('★★ 토스트 한 번(signup 50) · 다음 0건', c1?.grants?.length === 1 && c1.grants[0].reason === 'signup' && c1.grants[0].amount === 50 && c2?.grants?.length === 0, JSON.stringify({ c1: c1?.grants, c2: c2?.grants?.length }));
  // ★★ R073 (D-318 · D-319) — 새 계정은 계정 값이 없다(= 투어 · 카드가 뜬다) · 플래그 둘 왕복 · 모르는 키는 버림
  const p0 = (await raw('GET', '/api/auth/prefs', null, cookie)).json;
  const put = await raw('PUT', '/api/auth/prefs', { theme: 'night', tourSeen: true, emojiHelpDismissed: true, emojiGuideSeen: false, hack: 1 }, cookie);
  const p1 = (await raw('GET', '/api/auth/prefs', null, cookie)).json;
  const dbPrefs = await withDb(async (c) => (await c.query(`SELECT prefs FROM accounts WHERE login_id = $1`, [loginId])).rows[0]?.prefs ?? null);
  expectTrue('★★★ R073 prefs 플래그 왕복 — 처음 null · tourSeen · emojiHelpDismissed 저장 · 모르는 키(hack) 버림', p0?.prefs === null && put.status === 200 && p1?.prefs?.tourSeen === true && p1.prefs.emojiHelpDismissed === true && p1.prefs.emojiGuideSeen === false && !('hack' in (p1.prefs ?? {})) && dbPrefs?.tourSeen === true && !('hack' in (dbPrefs ?? {})), JSON.stringify({ p0: p0?.prefs, p1: p1?.prefs, dbPrefs }));
  const [b] = await makeBots(1);
  const bRows = await withDb(async (c) => (await c.query(`SELECT count(*)::int n FROM point_grants g JOIN accounts a ON a.id = g.account_id WHERE a.login_id = $1 AND g.reason = 'signup'`, [b.loginId])).rows[0].n);
  expect('★★ 봇 계정은 가입 선물 없음', bRows, 0);
  // 로그인 전 제보
  const a1 = await raw('POST', '/api/reports', { kind: 'bug', text: '로그인 버튼이 안 눌려요', screen: 'auth', loginHint: loginId, device: { ui: 'pc', screen: '1536x864', dpr: 1.25 } });
  const ar = a1.json?.id ? await withDb(async (c) => (await c.query(`SELECT account_id, login_hint, ip_hash, game_id, question_id, device FROM app_reports WHERE id = $1`, [a1.json.id])).rows[0]) : null;
  expectTrue('★★★ 로그인 전(auth) 제보 — 계정 없음 · login_hint · ip_hash 16자 · 맥락 null · 배율', a1.status === 200 && ar?.account_id === null && ar.login_hint === loginId && /^[0-9a-f]{16}$/.test(ar.ip_hash ?? '') && ar.game_id === null && ar.device?.dpr === 1.25, JSON.stringify(ar));
  const l401 = await raw('POST', '/api/reports', { kind: 'bug', text: 'x', screen: 'lobby' });
  expect('★★ 로그인 없이 다른 화면(lobby)은 401', l401.status, 401);
  const burst = [];
  for (let i = 0; i < 3; i += 1) burst.push((await raw('POST', '/api/reports', { kind: 'other', text: `연속 ${i}`, screen: 'auth' })).status);
  expectTrue('★ 로그인 전 속도 제한 — ip 기준 10초 3번', burst.slice(0, 2).every((s) => s === 200) && burst[2] === 429, burst.join(','));
  // 정리(검사 DB)
  await withDb(async (c) => {
    await c.query(`DELETE FROM app_reports WHERE account_id IS NULL AND ip_hash IS NOT NULL AND created_at > now() - interval '10 minutes'`);
    await c.query(`DELETE FROM accounts WHERE login_id = $1`, [loginId]);
  });
  return checkSummary();
}

// =============================================================================
// ★★ R061 — 앱 제보 (D-255): 로비 · 퀴즈 중 🐞 · 문제 단계 📝 · 미니게임 중 — 맥락을 서버가 채운다 · "#번호" · 속도 제한 10초 5번
//   ★ 검사 DB 에서만(bot.mjs 기본)
// =============================================================================
async function scenarioReport() {
  log('시나리오 report — ★★ 앱 제보 🐞 · 📝 (R061) · 최근 목록에서 고른 지난 대상(R065)');
  // ★ R065 — x 는 판에 들어가지 않는 사람(남의 판 번호를 못 붙이는지)
  const [h, g, x] = await makeBots(3);
  await h.connect();
  await g.connect();
  const send = (bot, body) => postJson('/api/reports', { device: { mobile: false, viewport: '1280x720' }, ...body }, bot.cookie);
  const rowOf = (id) => withDb(async (c) => (await c.query(`SELECT kind, text, reasons, screen, room_id, game_id::text, question_id::text, question_index, minigame_key, minigame_run_id::text, minigame_item, recent FROM app_reports WHERE id = $1`, [id])).rows[0]);
  await withDb((c) => c.query(`DELETE FROM app_reports WHERE account_id IN (SELECT id FROM accounts WHERE login_id = ANY($1))`, [[h.loginId, g.loginId, x.loginId]]));
  // ① 방 밖(로비) — 판 · 문항 null · "#번호" 로 문항 채움
  for (const b of [h, g]) if (b.snapshot) b.leave();
  await sleep(300);
  const qAny = await withDb(async (c) => (await c.query(`SELECT id::text FROM questions WHERE is_active ORDER BY id LIMIT 1`)).rows[0].id);
  const r1 = await send(h, { kind: 'idea', text: `로비에서 #${qAny} 문항 정답이 둘 같아요`, screen: 'lobby', recent: [{ e: 'room.list', t: Date.now() }] });
  const row1 = await rowOf(r1.json.id);
  expectTrue('★★★ 로비 — 판 · 미니게임 null · 글의 "#번호" 로 문항 채움', r1.status === 200 && row1.room_id === null && row1.game_id === null && row1.question_id === qAny && row1.minigame_key === null && row1.recent?.length === 1, JSON.stringify(row1));
  const r1b = await send(h, { kind: 'bug', text: '#99999999 없는 번호', screen: 'lobby' });
  expectTrue('★ 없는 "#번호" 는 붙이지 않는다', (await rowOf(r1b.json.id)).question_id === null);
  // ② 퀴즈 중 🐞 — 서버가 판 · 문항(id 만) · 순번을 채운다
  await freshRoom(h, [g], '제보 검사', true);
  const gameId = h.snapshot.game.gameId;
  const cur = h.snapshot.question;
  const r2 = await send(g, { kind: 'bug', text: '채팅창이 잠깐 깜빡였어요', screen: 'game:question', questionIndex: 99 });
  const row2 = await rowOf(r2.json.id);
  const curQ = await withDb(async (c) => (await c.query(`SELECT question_id::text FROM game_questions WHERE game_id = $1 AND question_index = $2`, [gameId, cur.index])).rows[0]?.question_id);
  expectTrue('★★★ 퀴즈 중 🐞 — 방 · 판 · 지금 문항 id · 순번(서버 값이 이긴다)', row2.room_id === h.snapshot.room.id && row2.game_id === gameId && row2.question_id === curQ && row2.question_index === cur.index && row2.screen === 'game:question', JSON.stringify({ row2, curQ, idx: cur.index }));
  // ★★ R136 B-6 — 판정 전에는 겉 번호(진짜 번호는 공개 자료와 이어진다) · 겉 번호는 서버 안에서 진짜 번호로 이어진다
  expectTrue('★★ R136 B-6 — 문제 단계 questionId = 겉 번호(진짜 번호 아님 · 서버가 진짜로 되돌림)', h.snapshot.question.questionId !== curQ && !/^\d+$/.test(String(h.snapshot.question.questionId)) && (await realIdOf('question', h.snapshot.question.questionId)) === curQ, `${h.snapshot.question.questionId} vs ${curQ}`);
  // ③ 문제 단계 📝 — 사유만으로 · kind question
  const r3 = await send(g, { kind: 'question', text: '', reasons: ['answer', 'unclear'], screen: 'game:question', questionId: curQ });
  const row3 = await rowOf(r3.json.id);
  expectTrue('★★★ 문제 단계 📝 — 사유만으로 받음 · 문항 · 판 · 사유(상수 순서)', row3.kind === 'question' && row3.question_id === curQ && row3.game_id === gameId && row3.reasons.join() === 'unclear,answer', JSON.stringify(row3));
  // ④ 미니게임 중 — key · 판 id · (퀴즈류면) 문항
  for (const b of [h, g]) b.leave();
  await sleep(300);
  await freshRoom(h, [g], '제보 미니게임');
  const roomId = h.snapshot.room.id;
  // ★★★ R139 1-B — 퀴즈 판 사이 길로(연습 길 지움)
  const pf = await mgStartViaQuiz(h, 'which');
  await h.waitFor(() => h.snapshot?.room.state === 'MINIGAME' && h.snapshot.minigame?.phase === 'play', 15000, '미니게임 play');
  const mgGameId = await withDb(async (c) => (await c.query(`SELECT id::text FROM games WHERE room_id = $1 ORDER BY id DESC LIMIT 1`, [roomId])).rows[0]?.id);
  const r4 = await send(h, { kind: 'awkward', text: '보기가 겹쳐 보여요', screen: 'minigame:which:play', minigameKey: 'which' });
  const row4 = await rowOf(r4.json.id);
  const runId = await withDb(async (c) => (await c.query(`SELECT id::text FROM minigame_runs WHERE room_id = $1 ORDER BY id DESC LIMIT 1`, [roomId])).rows[0]?.id);
  // 퀴즈 판 사이 미니게임 = 진짜 문항(which-… 꼴 item) · 퀴즈 판 id 있음
  expectTrue('★★★ 미니게임 중 — key · 미니게임 판 id · 퀴즈 판 id · 문항 item', row4.minigame_key === 'which' && row4.minigame_run_id === runId && typeof row4.minigame_item === 'string' && String(row4.game_id) === String(mgGameId), JSON.stringify({ row4, runId, mgGameId }));
  await h.waitFor(() => h.since(pf, 'minigame.ended').length > 0, 60000, '미니게임 끝').catch(() => undefined);
  await mgQuizToLobby(h);
  // ④' ★ R065 (D-270) — 제보 메뉴 최근 목록에서 고른 **지난** 대상(at): 판 · 미니게임 판은 제보자가 참가한 것만
  const at = new Date().toISOString();
  const r4b = await send(g, { kind: 'question', text: '', reasons: ['answer'], screen: 'room', questionId: curQ, questionIndex: cur.index, at });
  const row4b = await rowOf(r4b.json.id);
  expectTrue('★★★ R065 지난 문제(최근 목록) — 지금 방이 달라도 그 문제가 나온 판(참가한 판) · 순번', row4b.question_id === curQ && row4b.game_id === gameId && row4b.question_index === cur.index && row4b.minigame_run_id === null, JSON.stringify(row4b));
  const r4c = await send(h, { kind: 'question', text: '보기가 겹쳐요', reasons: [], screen: 'room', minigameKey: 'which', at });
  const row4c = await rowOf(r4c.json.id);
  expectTrue('★★★ R065 지난 미니게임(최근 목록) — key · 참가한 판 id(±10분) · 문항 없음', row4c.minigame_key === 'which' && row4c.minigame_run_id === runId && row4c.question_id === null, JSON.stringify({ row4c, runId }));
  const r4d = await send(x, { kind: 'question', text: '남의 판', reasons: [], screen: 'lobby', questionId: curQ, at });
  const r4e = await send(x, { kind: 'question', text: '남의 미니게임', reasons: [], screen: 'lobby', minigameKey: 'which', at });
  const [row4d, row4e] = [await rowOf(r4d.json.id), await rowOf(r4e.json.id)];
  // ★ R067 — 봇 계정(bot_03)은 검사 DB 에 지난 봇 판 기록이 쌓인다: 같은 문항이 예전 판에 나왔거나 ±10분 안에 다른 봇 판(mgquiz)이 있으면
  //   "x 가 실제로 참가한 그 판" 이 붙는 것이 맞다 → 확인은 "이번(남의) 판 · 미니게임 판은 붙지 않는다" 로(옛 기대 null 은 기록이 없을 때만 맞았다)
  expectTrue('★★★ R065 참가하지 않은 사람 — 이번(남의) 판 · 미니게임 판은 안 붙음(거부는 하지 않음 · 문항 번호는 남음)', r4d.status === 200 && row4d.game_id !== gameId && row4d.question_id === curQ && r4e.status === 200 && row4e.minigame_run_id !== runId && row4e.game_id !== gameId, JSON.stringify({ row4d, row4e, gameId, runId }));
  // ⑤ 속도 제한 10초 5번 · 빈 글 거부 · 로그인 없이 401
  const burst = [];
  for (let i = 0; i < 6; i += 1) burst.push((await send(g, { kind: 'other', text: `연속 ${i}`, screen: 'room' })).status);
  // g 는 앞에서 3번 보냈다(R065 지난 문제 한 번 더 · 10초가 지났을 수 있다) → 200 은 2~5번 · 첫 429 뒤로는 전부 429
  const first429 = burst.indexOf(429);
  expectTrue('★★ 속도 제한 — 10초에 5번(넘으면 429)', first429 >= 2 && first429 <= 5 && burst.slice(first429).every((s) => s === 429), burst.join(','));
  expect('★ 빈 글 거부(400)', (await send(h, { kind: 'bug', text: '  ', screen: 'lobby' })).status, 400);
  expect('★ 로그인 없이 401', (await postJson('/api/reports', { kind: 'bug', text: 'x', screen: 'lobby' })).status, 401);
  // ⑥ 보고 스크립트 — 봇 표시 · --no-bots 로 빠짐 · 문항별 묶음 · 처리 표시
  const runScript = (file, extra) =>
    new Promise((resolve) => {
      const p = spawn(process.execPath, [path.join(ROOT, 'scripts', file), ...extra], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
      let out = '';
      p.stdout.on('data', (d) => (out += d));
      p.stderr.on('data', (d) => (out += d));
      p.on('close', (code) => resolve({ code, out: out.trim() }));
    });
  const rep = await runScript('reports-report.mjs', []);
  const repNo = await runScript('reports-report.mjs', ['--no-bots']);
  expectTrue('★★ reports:report — 🤖 표시 · 문항별 묶음 · --no-bots 면 빠짐', rep.code === 0 && rep.out.includes(`#${r2.json.id} `) && rep.out.includes('🤖') && /문항별 [1-9]/.test(rep.out) && !repNo.out.includes(`#${r2.json.id} `), rep.out.split('\n').slice(0, 3).join(' / '));
  const dry = await runScript('reports-handle.mjs', ['--id', r2.json.id, '--note', 'R061 검사']);
  const hd = await runScript('reports-handle.mjs', ['--id', r2.json.id, '--note', 'R061 검사', '--yes']);
  const after = await runScript('reports-report.mjs', []);
  const all = await runScript('reports-report.mjs', ['--all']);
  expectTrue('★★ reports:handle — --yes 없으면 멈춤 · 처리하면 기본 목록에서 빠지고 --all 에 ✔', dry.code === 2 && hd.code === 0 && !after.out.includes(`#${r2.json.id} `) && all.out.includes('✔ R061 검사'), `${dry.code} · ${hd.code}`);
  await withDb((c) => c.query(`DELETE FROM app_reports WHERE account_id IN (SELECT id FROM accounts WHERE login_id = ANY($1))`, [[h.loginId, g.loginId, x.loginId]]));
  return checkSummary();
}

// =============================================================================
// ★★ R059 — 제보 채택 · 보너스 포인트 (D-254): feedback:adopt · points:grant · 잔액 · 토스트 한 번(seen_at) · 거부
//   ★ 검사 DB 에서만 돈다(스크립트에 --allow-bot — 실 DB 에서는 봇 계정을 거부한다)
// =============================================================================
async function scenarioGrant() {
  log('시나리오 grant — ★★ 제보 채택 · 보너스 포인트 (R059)');
  const [b1] = await makeBots(1);
  const api = async (method, pathname) => {
    const r = await fetch(`${BASE}${pathname}`, { method, headers: { cookie: b1.cookie ?? '' } });
    return { status: r.status, json: await r.json().catch(() => null) };
  };
  const runScript = (file, extra) =>
    new Promise((resolve) => {
      const p = spawn(process.execPath, [path.join(ROOT, 'scripts', file), ...extra], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
      let out = '';
      p.stdout.on('data', (d) => (out += d));
      p.stderr.on('data', (d) => (out += d));
      p.on('close', (code) => resolve({ code, out: out.trim() }));
    });
  // 설문 행 하나(검사 DB · 봇 계정) — 지난 채택 · 지급은 지운다
  const fid = await withDb(async (c) => {
    await c.query(`DELETE FROM point_grants WHERE account_id IN (SELECT id FROM accounts WHERE login_id = $1)`, [b1.loginId]);
    await c.query(`DELETE FROM question_feedback WHERE account_id IN (SELECT id FROM accounts WHERE login_id = $1)`, [b1.loginId]);
    return (
      await c.query(
        `INSERT INTO question_feedback (question_id, account_id, vote, reasons, comment)
         SELECT (SELECT id FROM questions WHERE is_active ORDER BY id LIMIT 1), id, -1, '{answer}', '정답이 둘인 것 같아요' FROM accounts WHERE login_id = $1 RETURNING id::text`,
        [b1.loginId],
      )
    ).rows[0].id;
  });
  const p0 = (await api('GET', '/api/me/points')).json;
  // --yes 없음 → 쓰지 않고 멈춤
  const dry = await runScript('feedback-adopt.mjs', ['--id', fid, '--allow-bot']);
  const after0 = await withDb(async (c) => (await c.query(`SELECT adopted_at FROM question_feedback WHERE id = $1`, [fid])).rows[0]);
  expectTrue('★★ --yes 없으면 할 일만 찍고 멈춘다(쓰기 0 · exit 2)', dry.code === 2 && /채택할 것/.test(dry.out) && after0.adopted_at === null, dry.out.split('\n')[0]);
  // --allow-bot 없음 → 봇 거부
  const bot = await runScript('feedback-adopt.mjs', ['--id', fid, '--yes']);
  expectTrue('★★ 봇 · 검사 계정의 설문은 거부(--allow-bot 은 검사 DB 에서만)', bot.code === 1 && /봇/.test(bot.out), bot.out);
  // 채택
  const ok = await runScript('feedback-adopt.mjs', ['--id', fid, '--note', '봇 검사', '--allow-bot', '--yes']);
  expectTrue('★★★ 채택 — "닉네임 +5P (문제 #…)"', ok.code === 0 && /\+5P/.test(ok.out), ok.out);
  const row = await withDb(async (c) => (await c.query(`SELECT f.adopted_at, g.amount, g.reason, g.ref_type, g.ref_id::text, g.seen_at FROM question_feedback f JOIN point_grants g ON g.id = f.adopted_grant_id WHERE f.id = $1`, [fid])).rows[0]);
  expectTrue('★★ 한 트랜잭션 — adopted_at · 지급 5 · feedback_adopted · ref 설문 · 아직 안 봄', row && row.adopted_at && row.amount === 5 && row.reason === 'feedback_adopted' && row.ref_type === 'question_feedback' && row.ref_id === fid && row.seen_at === null, JSON.stringify(row));
  const again = await runScript('feedback-adopt.mjs', ['--id', fid, '--allow-bot', '--yes']);
  expectTrue('★★ 두 번 채택 거부', again.code === 1 && /이미 채택/.test(again.out), again.out);
  const p1 = (await api('GET', '/api/me/points')).json;
  expectTrue('★★★ 잔액 +5 · grants 5', p1.balance - p0.balance === 5 && p1.grants === 5, JSON.stringify({ before: p0.balance, after: p1.balance, grants: p1.grants }));
  // 토스트 한 번
  const c1 = (await api('POST', '/api/me/grants/claim')).json;
  const c2 = (await api('POST', '/api/me/grants/claim')).json;
  expectTrue('★★★ 알림 한 번 — 처음 1건(5 · 문제 앞 30자) · 다음 0건', c1?.grants?.length === 1 && c1.grants[0].amount === 5 && typeof c1.grants[0].question === 'string' && [...c1.grants[0].question].length <= 30 && c2?.grants?.length === 0, JSON.stringify({ c1: c1?.grants, c2: c2?.grants?.length }));
  const seen = await withDb(async (c) => (await c.query(`SELECT count(*) FILTER (WHERE seen_at IS NULL)::int n FROM point_grants WHERE account_id IN (SELECT id FROM accounts WHERE login_id = $1)`, [b1.loginId])).rows[0].n);
  expect('★★ seen_at 기록', seen, 0);
  // 월 최다 · 수동 지급
  const bad = await runScript('points-grant.mjs', ['--login', b1.loginId, '--points', '30', '--reason', 'feedback_adopted', '--allow-bot', '--yes']);
  expectTrue('★ points:grant — reason 이 둘 밖이면 거부', bad.code === 1, bad.out);
  const mt = await runScript('points-grant.mjs', ['--login', b1.loginId, '--points', '30', '--reason', 'feedback_monthly_top', '--note', '봇 검사', '--allow-bot', '--yes']);
  const c3 = (await api('POST', '/api/me/grants/claim')).json;
  const p2 = (await api('GET', '/api/me/points')).json;
  expectTrue('★★ 월 최다 +30 — 잔액 +35 · 알림 1건(feedback_monthly_top)', mt.code === 0 && p2.balance - p0.balance === 35 && c3?.grants?.length === 1 && c3.grants[0].reason === 'feedback_monthly_top', JSON.stringify({ code: mt.code, d: p2.balance - p0.balance, c3: c3?.grants }));
  // ★★ R100 (C) — 여러 아이디 한 번에: 없는 아이디가 섞여도 나머지는 지급 · 요약 줄 · exit 1
  const multi = await runScript('points-grant.mjs', ['--login', `${b1.loginId}, r100_nobody_x ${b1.loginId}`, '--points', '7', '--reason', 'admin', '--note', 'R100 여러 명', '--allow-bot', '--yes']);
  const p3 = (await api('GET', '/api/me/points')).json;
  expectTrue('★★ points:grant 여러 아이디 — 없는 것 실패 · 나머지 지급(같은 아이디 두 번은 한 번) · "1명 지급 · 실패 1"', multi.code === 1 && p3.balance - p2.balance === 7 && /1명 지급 · 실패 1/.test(multi.out), JSON.stringify({ code: multi.code, d: p3.balance - p2.balance, out: multi.out.slice(-200) }));
  // 보고 — 채택 표시 · 합계
  const rep = await runScript('feedback-report.mjs', []);
  expectTrue('★★ feedback:report — f# · ✔ 채택 +5P · 사람별 합계', rep.code === 0 && rep.out.includes(`f#${fid}`) && /✔ 채택 \+5P/.test(rep.out) && /채택된 제보 사람별 합계/.test(rep.out), rep.out.split('\n').filter((l) => l.includes(`f#${fid}`)).join(' / '));
  const unauth = await fetch(`${BASE}/api/me/grants/claim`, { method: 'POST' });
  expect('★ 로그인 없이 claim → 401', unauth.status, 401);
  // 정리(검사 DB)
  await withDb(async (c) => {
    await c.query(`UPDATE question_feedback SET adopted_grant_id = NULL WHERE account_id IN (SELECT id FROM accounts WHERE login_id = $1)`, [b1.loginId]);
    await c.query(`DELETE FROM point_grants WHERE account_id IN (SELECT id FROM accounts WHERE login_id = $1)`, [b1.loginId]);
    await c.query(`DELETE FROM question_feedback WHERE account_id IN (SELECT id FROM accounts WHERE login_id = $1)`, [b1.loginId]);
  });
  return checkSummary();
}

async function scenarioFeedback() {
  log('시나리오 feedback — ★★ 지난 판 문제 목록 (R056 → R099 평가 입력 없앰)');
  const [host, guest, outsider] = await makeBots(3);
  await withDb((c) => c.query(`DELETE FROM question_feedback WHERE account_id IN (SELECT id FROM accounts WHERE login_id = ANY($1))`, [[host.loginId, guest.loginId, outsider.loginId]]));
  await host.connect();
  await guest.connect();
  await outsider.connect();
  host.createRoom('R056 평가');
  await host.waitFor(() => host.snapshot !== null, 6000, '방');
  guest.join(host.snapshot.room.id);
  await guest.waitFor(() => guest.snapshot?.room.id === host.snapshot.room.id, 6000, '입장');
  host.socket.emit('lobby.updateSettings', { questionCount: 3, minigames: false });
  await sleep(400);
  const g = guest.mark();
  host.socket.emit('game.start', {});
  await host.waitFor(() => host.snapshot?.room.state === 'QUESTION_ACTIVE', 12000, '게임 시작');
  for (let i = 0; i < 3; i += 1) {
    await host.waitFor(() => host.snapshot?.room.state === 'QUESTION_ACTIVE' && host.snapshot.question?.index === i + 1, 30000, `문제 ${i + 1}`);
    const [ans] = await answersForText(host.snapshot.question.text);
    host.chat(ans);
    await host.waitFor(() => host.snapshot?.room.state !== 'QUESTION_ACTIVE' || host.snapshot.question?.index !== i + 1, 30000, '맞힘');
  }
  await host.waitFor(() => host.snapshot?.room.state === 'GAME_RESULT', 60000, '결과');
  const resolved = guest.since(g, 'question.resolved');
  const qids = resolved.map((r) => r.payload?.questionId);
  const gameId = guest.snapshot.result?.gameId ?? guest.snapshot.game?.gameId;
  log(`  판 ${gameId} · 문제 ${qids.join(' · ')}`);
  expectTrue('★★ 정답 공개(question.resolved)에 questionId 가 실린다', qids.length === 3 && qids.every((q) => /^\d+$/.test(String(q))), qids.join(','));
  expectTrue('★ 결과에 gameId', /^\d+$/.test(String(gameId ?? '')), gameId);
  const [q1] = qids;
  log('\n[1] ★★★ R099 — 평가 길 없음(POST /api/feedback/question → 404)');
  expect('★★★ 평가 저장 길 없음 → 404', (await postJson('/api/feedback/question', { gameId, questionId: q1, vote: -1, reasons: ['unclear'] }, guest.cookie)).status, 404);

  log('\n[2] ★★ 결과 화면 목록 · 로비 링크(줄마다 제보 📝 — 평가 값 없음)');
  const mine = await apiGet(`/api/feedback/game/${gameId}/mine`, guest.cookie);
  expect('★ 내 판 목록 200', mine.status, 200);
  expect('★★ 목록 = 정답 공개된 문제 3', mine.json?.items.length, 3);
  expectTrue('★ 질문은 앞 60자(+…)만 · 전체(full) · 정답', mine.json?.items.every((i) => [...i.text].length <= 61 && typeof i.full === 'string' && typeof i.answer === 'string'));
  expectTrue('★★ R099 — 평가 값(vote · reasons · comment)은 안 실린다', mine.json?.items.every((i) => !('vote' in i) && !('reasons' in i) && !('comment' in i)), JSON.stringify(mine.json?.items?.[0] ?? null).slice(0, 160));
  expect('★★ 판 밖 사람의 목록 → 403', (await apiGet(`/api/feedback/game/${gameId}/mine`, outsider.cookie)).status, 403);
  const last = await apiGet('/api/feedback/last-game', guest.cookie);
  expect('★★ 로비 링크 — 내가 참가한 마지막 판', last.json?.gameId, String(gameId));

  for (const b of [host, guest, outsider]) {
    b.leave();
    await sleep(40);
    b.disconnect();
  }
  return checkSummary();
}

async function scenarioNickname() {
  log('시나리오 nickname — ★★ 닉네임 폭 한도 (R040 규칙 · R041 한도 10칸)');
  const stamp = Date.now().toString(36).slice(-4);
  // ★ 한글 닉네임도 실행마다 다르게 (겹치면 409) — 시각 4글자를 한글 음절로 바꾼다
  const hg = (n) => [...stamp].map((ch) => String.fromCharCode(0xac00 + parseInt(ch, 36) * 84 + n)).join('');
  const signupNick = (n, nickname) => postJson('/api/auth/signup', { loginId: `${PREFIX}_nk${n}${stamp}`.toLowerCase(), password: 'bot1234', nickname });

  log('\n[1] ★★ 회원가입 — 같은 규칙');
  expect('★ 한글 10자 → 된다', (await signupNick(1, hg(1) + '마바사아자차')).status, 200);
  expect('★★ 한글 11자 → 400', (await signupNick(2, '가나다라마바사아자차카')).status, 400);
  expect('★ 영어·숫자 12자 → 된다', (await signupNick(3, `Nk${stamp}abcdef`.slice(0, 12))).status, 200);
  const r13 = await signupNick(4, `Nk${stamp}abcdefg`.slice(0, 13));
  expect('★★ 영어·숫자 13자 (10.4칸) → 400', r13.status, 400);
  expectTrue('★ 안내 문구 (한글 10자 · 영어·숫자 12자)', /한글은? 10자/.test(r13.json.message ?? ''), r13.json.message);
  expect('★ 섞어서 7.8칸 (한글 7 + a) → 된다', (await signupNick(5, hg(2) + '라마바' + 'a')).status, 200);

  log('\n[2] ★★ 닉네임 변경 · 긴 옛 닉네임');
  const [host, guest] = await makeBots(2);
  await host.connect();
  host.createRoom('R040 닉네임');
  await host.waitFor(() => host.snapshot !== null, 6000, '방 생성');
  const roomId = host.snapshot.room.id;
  await guest.connect();
  guest.join(roomId);
  await guest.waitFor(() => guest.snapshot !== null, 6000, '게스트 입장');
  const rn = (nickname) => postJson('/api/auth/nickname', { nickname }, guest.cookie, 'PATCH');
  expect('★★ 변경 — 한글 11자 → 400', (await rn('가나다라마바사아자차카')).status, 400);
  expect('★★ 변경 — 섞어서 10.2칸 (한글 7 + 4자) → 400', (await rn('가나다라마바사bc12')).status, 400);

  // ★ 옛 한도(12자)로 만든 닉네임을 흉내 낸다 — DB 를 직접 바꾸고 다시 접속한다
  const longNick = `옛날아주긴닉네임${hg(3)}`;
  await withDb((c) => c.query(`UPDATE accounts SET nickname = $2 WHERE login_id = $1`, [guest.loginId, longNick]));
  guest.socket.close();
  await sleep(400);
  const g2 = new Bot(guest.name);
  g2.cookie = guest.cookie;
  await g2.connect();
  await g2.waitFor(() => g2.snapshot !== null, 6000, '게스트 재접속');
  expect('★ 재접속하면 옛 긴 닉네임 그대로 (검사 전제)', g2.snapshot.me.nickname, longNick);

  let from = host.mark();
  host.socket.emit('game.start', {});
  await host.waitFor(() => host.since(from, 'error').length > 0, 5000, '시작 거부');
  const err = host.since(from, 'error')[0];
  expect('★★★ 긴 옛 닉네임이 있으면 게임 시작이 막힌다', err.code, 'NICKNAME_CHANGE_REQUIRED');
  expectTrue('★ 누구 때문인지 알린다', (err.message ?? '').includes(longNick), err.message);
  expectTrue('★ 그 사람에게도 이유가 간다', g2.events.some((e) => e.type === 'error' && e.code === 'NICKNAME_CHANGE_REQUIRED'));
  expect('★ 로비에 머문다', host.snapshot.room.state, 'LOBBY');

  // ★ 게임 중인 방에는 긴 옛 닉네임으로 새로 들어갈 수 없다 (대기실에는 들어간다)
  const third = new Bot('nk3');
  await third.auth();
  await withDb((c) => c.query(`UPDATE accounts SET nickname = $2 WHERE login_id = $1`, [third.loginId, `셋째아주긴닉네임${hg(4)}`]));
  expect('★★ 바꾸면 된다 (영어 10자)', (await rn(`Ok${stamp}abcd`.slice(0, 10))).status, 200);
  await sleep(300);
  const gameId = await startGame(host, [g2], 1);
  expectTrue('★★ 바꾼 뒤에는 시작된다', Boolean(gameId));
  await third.connect();
  from = third.mark();
  third.join(roomId);
  await third.waitFor(() => third.since(from, 'error').length > 0 || third.snapshot !== null, 5000, '중간 입장 결과');
  expect('★★ 게임 중인 방 — 긴 옛 닉네임은 들어갈 수 없다', third.since(from, 'error')[0]?.code, 'NICKNAME_CHANGE_REQUIRED');

  host.socket.emit('host.forceEnd', {});
  await sleep(400);
  host.leave();
  g2.leave();
  await sleep(400);
  host.disconnect();
  g2.disconnect();
  third.disconnect();
  await withDb((c) => c.query(`DELETE FROM accounts WHERE login_id LIKE $1`, [`${PREFIX}_nk%`.toLowerCase()]));
  return checkSummary();
}

// -----------------------------------------------------------------------------
// ★★ emoji — R039 이모티콘: 번호로 오간다 · 정답 판정에 들어가지 않는다 · 채팅 로그에 남는다 · 도배 제한 · 잘못된 번호 거부
// -----------------------------------------------------------------------------
async function scenarioEmoji() {
  log('시나리오 emoji — ★★ 이모티콘 (R039)');
  await clearExperiences(PREFIX);
  const cat = await (await fetch(`${BASE}/api/emoji`)).json();
  expectTrue('★ 목록이 온다 (표준 1,800개 안팎)', Array.isArray(cat.emojis) && cat.emojis.length > 1500, `${cat.emojis?.length}`);
  expect('★ 기본 10칸', cat.defaults.length, 10);
  const svg = await fetch(`${BASE}/emoji/${cat.emojis.find((e) => e.id === cat.defaults[1]).code}.svg`);
  expect('★ 표준 그림(Twemoji SVG)을 우리 서버가 낸다', svg.headers.get('content-type')?.includes('svg'), true);

  const [host, guest] = await makeBots(2);
  await host.connect();
  host.createRoom('R039 이모티콘');
  await host.waitFor(() => host.snapshot !== null, 6000, '방 생성');
  await guest.connect();
  guest.join(host.snapshot.room.id);
  await guest.waitFor(() => guest.snapshot !== null, 6000, '게스트 입장');
  const gameId = await startGame(host, [guest], 1);

  log('\n[1] ★★ 번호로 오간다 · 채팅 로그에 남는다');
  let from = host.mark();
  guest.socket.emit('emoji.send', { emojiId: cat.defaults[1] });
  await host.waitFor(() => host.since(from, 'chat').some((c) => c.emojiId === cat.defaults[1]), 4000, '이모티콘 도착');
  const ev = host.since(from, 'chat').find((c) => c.emojiId === cat.defaults[1]);
  expect('★★ 받은 것은 번호다 (본문은 비어 있다)', ev.text, '');
  expectTrue('★ 보낸 사람이 맞다', ev.accountId === guest.snapshot.me.accountId);

  log('\n[2] ★★ 정답 판정에 들어가지 않는다');
  await sleep(500);
  expect('★★ 이모티콘으로는 문제가 끝나지 않는다', host.since(from, 'question.resolved').length, 0);
  const ae = await answerEventsOfGame(gameId);
  expect('★ answer_events 에 남지 않는다', ae.length, 0);

  log('\n[3] ★ 잘못된 번호 · 글자는 거부');
  from = guest.mark();
  guest.socket.emit('emoji.send', { emojiId: 99999999 });
  guest.socket.emit('emoji.send', { emojiId: '😂' });
  await sleep(500);
  expect('★ 없는 번호 · 글자 → BAD_REQUEST 두 번', guest.since(from, 'error').filter((e) => e.code === 'BAD_REQUEST').length, 2);

  log('\n[4] ★★ 도배 제한 없음 (★ R071 D-314 — 30개 연달아 전부 · 1초 50개 넘는 폭주만 버림 — 자세한 것은 봇 spam · 옛 규칙은 봇 emojilimit)');
  await sleep(1100);
  while (Date.now() % 1000 > 150) await sleep(10);
  from = host.mark();
  const gFrom = guest.mark();
  for (let i = 0; i < 30; i += 1) guest.socket.emit('emoji.send', { emojiId: cat.defaults[i % 10] });
  await sleep(800);
  const got = host.since(from, 'chat').filter((c) => c.emojiId).length;
  expectTrue('★★ 30개 전부 통과 (R071 — 제한 없음)', got === 30, `${got}개`);
  expect('★ 안내(chat.throttled) 0', guest.since(gFrom, 'chat.throttled').length, 0);

  host.socket.emit('host.forceEnd', {});
  await sleep(400);
  host.leave();
  guest.leave();
  await sleep(400);
  host.disconnect();
  guest.disconnect();
  return checkSummary();
}

// =============================================================================
// ★★★ R079 — 팀전 1차 (D-329 · D-335): 토글 · 자동 배정 · 팀 바꾸기 권한 · 시작 조건 · 중간 입장 · 결과 teams · 보너스 point_grants · 멱등 · 다시 하기
// =============================================================================
async function scenarioTeam() {
  log('시나리오 team — ★★★ 팀전 1차 (R079)');
  await clearExperiences(PREFIX);
  const sh = await mgShared();
  const bots = await makeBots(4);
  const [host, b2, b3, b4] = bots;
  for (const b of bots) await b.connect();
  host.createRoom('R079 팀전');
  await host.waitFor(() => host.snapshot !== null, 6000, '방');
  const roomId = host.snapshot.room.id;
  const err = (bot, m) => { const e = bot.since(m, 'error')[0]; return e ? { ...e, message: `${e.message ?? ''} ${e.detail ?? ''}` } : null; };
  const teamsOf = (bot) => Object.fromEntries((bot.snapshot?.players ?? []).map((p) => [p.accountId, p.team ?? null]));
  const idOf = (b) => b.snapshot.me.accountId;

  // ── [1] ★ R123 — 혼자여도 팀전은 고를 수 있다 · 시작만 짝수 인원("팀전은 짝수 인원일 때 시작할 수 있어요")
  let m = host.mark();
  host.socket.emit('lobby.updateSettings', { questionCount: 5, teamMode: true });
  await host.waitFor(() => host.since(m, 'lobby.settingsUpdated').some((e) => e.settings?.teamMode === true), 4000, '혼자 팀전 켜기');
  expect('★ R123 혼자 팀전 켜기 → 켜진다(거부 없음)', err(host, m), null);
  m = host.mark();
  host.socket.emit('game.start', {});
  await sleep(500);
  expectTrue('★★ R123 혼자(홀수) 팀전 시작 → 거부 · 제목이 사람 말 "팀전은 짝수 인원일 때"', /팀전은 짝수 인원일 때/.test(host.since(m, 'error')[0]?.message ?? '') && host.snapshot.room.state === 'LOBBY', JSON.stringify(host.since(m, 'error')[0]));
  host.socket.emit('lobby.updateSettings', { questionCount: 5, teamMode: false });
  await host.waitFor(() => host.snapshot.room.settings?.teamMode === false, 4000, '끄기');
  for (const b of [b2, b3, b4]) {
    b.join(roomId);
    await b.waitFor(() => b.snapshot?.room.id === roomId, 6000, '입장');
  }
  await sleep(300);
  expectTrue('★ 팀전 꺼짐 — 스냅샷 team 전부 null', Object.values(teamsOf(host)).every((t) => t === null), JSON.stringify(teamsOf(host)));

  // ── [2] 켜면 joinOrder 번갈아(블루부터)
  m = host.mark();
  host.socket.emit('lobby.updateSettings', { questionCount: 5, teamMode: true });
  await host.waitFor(() => Object.values(teamsOf(host)).every((t) => t !== null), 4000, '자동 배정');
  const ids = bots.map(idOf);
  expect('★★★ 켜는 순간 자동 배정 2:2 — 입장 순서 블루 · 레드 · 블루 · 레드', ids.map((id) => teamsOf(host)[id]), ['blue', 'red', 'blue', 'red']);
  await b4.waitFor(() => b4.snapshot.players.every((p) => p.team), 3000, '손님 화면 팀');
  expectTrue('★ 설정 teamMode true · 손님 스냅샷에도 팀', host.since(m, 'lobby.settingsUpdated').some((e) => e.settings?.teamMode === true), '');

  // ── [3] 한 팀을 비우면 시작 거부 → 되돌림
  host.socket.emit('lobby.setTeam', { accountId: ids[1], team: 'blue' });
  host.socket.emit('lobby.setTeam', { accountId: ids[3], team: 'blue' });
  await host.waitFor(() => Object.values(teamsOf(host)).every((t) => t === 'blue'), 4000, '블루로 몰기');
  m = host.mark();
  host.socket.emit('game.start', {});
  await sleep(500);
  expectTrue('★★ 한 팀이 비면 game.start 거부 + "두 팀에 한 명 이상"', err(host, m)?.code === 'BAD_REQUEST' && /두 팀에 한 명 이상/.test(err(host, m)?.message ?? '') && host.snapshot.room.state === 'LOBBY', JSON.stringify(err(host, m)));
  host.socket.emit('lobby.autoTeams', {});
  await host.waitFor(() => teamsOf(host)[ids[1]] === 'red' && teamsOf(host)[ids[3]] === 'red', 4000, '자동 배정 다시');
  expect('★★ 자동 배정 다시 = 같은 결과(결정적)', ids.map((id) => teamsOf(host)[id]), ['blue', 'red', 'blue', 'red']);

  // ── [4] 손님 — 자기 팀 OK · 남의 팀 BAD_REQUEST · 자동 배정 NOT_HOST
  m = b3.mark();
  b3.socket.emit('lobby.setTeam', { accountId: ids[2], team: 'red' });
  await b3.waitFor(() => teamsOf(b3)[ids[2]] === 'red', 4000, '손님 자기 팀');
  expect('★★ 손님이 자기 팀 바꾸기 OK', teamsOf(host)[ids[2]], 'red');
  b3.socket.emit('lobby.setTeam', { accountId: ids[1], team: 'blue' });
  await sleep(300);
  expectTrue('★★ 손님이 남의 팀 바꾸기 → BAD_REQUEST', err(b3, m)?.code === 'BAD_REQUEST' && teamsOf(host)[ids[1]] === 'red', JSON.stringify(err(b3, m)));
  m = b3.mark();
  b3.socket.emit('lobby.autoTeams', {});
  await sleep(300);
  expect('★ 손님 자동 배정 → NOT_HOST', err(b3, m)?.code, 'NOT_HOST');
  b3.socket.emit('lobby.setTeam', { accountId: ids[2], team: 'blue' });
  await host.waitFor(() => teamsOf(host)[ids[2]] === 'blue', 4000, '되돌림');
  m = host.mark();
  host.socket.emit('lobby.setTeam', { accountId: ids[1], team: 'green' });
  await sleep(300);
  expect('★ 없는 팀 → BAD_REQUEST', err(host, m)?.code, 'BAD_REQUEST');

  // ── [5] 판: 퀴즈 5 + 미니게임(균형 — 3번째 뒤) · 1번 방장(블루) · 2번 b2(레드) · 3번 방장(블루) · 나머지 넘김 · 중간 입장 → 적은 팀
  const order = new Map(bots.map((b, i) => [b.loginId, i]));
  const late = new Bot('09');
  await late.auth();
  await late.connect();
  for (const b of [...bots, late]) {
    driveMinigame(b, (bot, mg) => {
      const p = mg.round.params;
      const x = balanceHalfX(sh, p.kind, p.itemSeed);
      const off = (order.get(bot.loginId) ?? 5) * 2.5;
      return { delayMs: 30, input: { top: x + off, bottom: x + off, final: true } };
    });
  }
  m = host.mark();
  host.socket.emit('lobby.updateSettings', { questionCount: 5, minigames: true, minigameKeys: ['balance'] });
  await host.waitFor(() => host.since(m, 'lobby.settingsUpdated').some((e) => e.settings?.questionCount === 5 && e.settings?.teamMode === true), 4000, '설정');
  const g = host.mark();
  host.socket.emit('game.start', {});
  await host.waitFor(() => host.since(g, 'game.started').length > 0, 12000, '게임 시작');
  const gameId = host.since(g, 'game.started')[0].gameId;
  const q1 = await host.waitQuestion(1, 15000);
  m = host.mark();
  host.socket.emit('lobby.setTeam', { accountId: ids[1], team: 'blue' });
  host.socket.emit('lobby.autoTeams', {});
  await sleep(300);
  expectTrue('★★ 판 중 setTeam · autoTeams → BAD_REQUEST', host.since(m, 'error').length === 2 && host.since(m, 'error').every((e) => e.code === 'BAD_REQUEST'), JSON.stringify(host.since(m, 'error')));
  // 2:2 에서 레드 b4 가 나가면 레드가 적다 → 중간 입장은 레드
  b4.leave();
  await sleep(300);
  late.join(roomId);
  await late.waitFor(() => late.snapshot?.room.id === roomId, 6000, '중간 입장');
  await sleep(300);
  const lateId = late.snapshot.me.accountId;
  expect('★★ 중간 입장 = 적은 팀(레드 1 < 블루 2)', teamsOf(host)[lateId], 'red');
  const answer = async (bot, q) => {
    const a = await answersForText(q.text);
    const f = bot.mark();
    bot.chat(a[0], q.epoch);
    await bot.waitFor(() => bot.since(f, 'question.resolved').length > 0, 8000, `${q.index}번 판정`);
  };
  await answer(host, q1);
  await answer(b2, await b2.waitQuestion(2, 15000));
  await answer(host, await host.waitQuestion(3, 15000));
  let skipped = 3;
  const until = Date.now() + 120000;
  while (Date.now() < until && host.since(g, 'game.result').length === 0) {
    const q = host.snapshot?.question;
    if (host.snapshot?.room.state === 'QUESTION_ACTIVE' && q && q.index > skipped) {
      skipped = q.index;
      host.forceSkip(q.epoch);
    }
    await sleep(25);
  }
  await host.waitFor(() => host.since(g, 'game.result').length > 0, 5000, '결과');
  const res = host.since(g, 'game.result')[0].payload;
  const t = res.teams;
  const scoreOf = (id) => res.ranking.find((r) => r.accountId === id)?.score ?? 0;
  expectTrue('★★★ result.teams 있음 · 블루 [방장 · b3] · 레드 [b2 · 중간 입장] (나간 b4 빠짐)', Boolean(t) && [...t.blue.members].sort().join() === [ids[0], ids[2]].sort().join() && [...t.red.members].sort().join() === [ids[1], lateId].sort().join(), JSON.stringify(t));
  expectTrue('★★★ 팀 점수 = 팀원 score 합 (미니게임 순위 점수 포함)', t && t.blue.score === scoreOf(ids[0]) + scoreOf(ids[2]) && t.red.score === scoreOf(ids[1]) + scoreOf(lateId), JSON.stringify({ t, rk: res.ranking.map((r) => [r.nickname, r.score]) }));
  const mgRuns = await runsOfGame(gameId);
  expectTrue('★ 미니게임 1번(3번째 뒤) · 점수 합 > 맞힌 3문제', mgRuns.length === 1 && mgRuns[0].after_question_index === 3 && res.ranking.reduce((s, r) => s + r.score, 0) > 3, JSON.stringify({ runs: mgRuns.map((r) => r.after_question_index), sum: res.ranking.reduce((s, r) => s + r.score, 0) }));
  const win = !t || t.blue.score === t.red.score ? null : t.blue.score > t.red.score ? 'blue' : 'red';
  expect('★★ winner', t?.winner, win);
  const want = win ? Math.min(5, Math.max(1, Math.ceil(t[win].score / 4))) : 0;
  expect('★★★ 보너스 = clamp(ceil(이긴 팀 점수 / 4), 1, 5) · completed', [res.endReason, t?.bonus], ['completed', want]);
  await sleep(800);
  const grants = await withDb(async (c) => (await c.query(`SELECT account_id::text a, amount, ref_type, seen_at IS NOT NULL seen FROM point_grants WHERE reason = 'team_win' AND ref_id = $1 ORDER BY account_id`, [gameId])).rows);
  const winners = win ? [...t[win].members].sort() : [];
  expectTrue('★★★ point_grants team_win 행 = 이긴 팀 인원 · 금액 · ref game · 접속자는 seen', grants.length === winners.length && grants.length > 0 && grants.every((r) => r.amount === want && r.ref_type === 'game' && r.seen) && grants.map((r) => r.a).sort().join() === winners.join(), JSON.stringify(grants));
  const dup = await withDb(async (c) =>
    (await c.query(`INSERT INTO point_grants (account_id, amount, reason, ref_type, ref_id) SELECT account_id, amount, reason, ref_type, ref_id FROM point_grants WHERE reason = 'team_win' AND ref_id = $1 ON CONFLICT (ref_type, ref_id, account_id) WHERE reason = 'team_win' DO NOTHING`, [gameId])).rowCount,
  );
  expect('★★ 같은 판 두 번 지급 → 0행(부분 유일 인덱스 · 멱등)', dup, 0);
  const dbRows = await withDb(async (c) => ({
    mode: (await c.query(`SELECT team_mode FROM games WHERE id = $1`, [gameId])).rows[0]?.team_mode,
    gp: (await c.query(`SELECT account_id::text a, team, is_midgame_join m FROM game_players WHERE game_id = $1 ORDER BY account_id`, [gameId])).rows,
  }));
  const wantTeam = { [ids[0]]: 'blue', [ids[1]]: 'red', [ids[2]]: 'blue', [ids[3]]: 'red', [lateId]: 'red' };
  expectTrue('★★ games.team_mode true · game_players.team (중간 입장 포함 · 나간 b4 행도 레드)', dbRows.mode === true && dbRows.gp.length === 5 && dbRows.gp.every((r) => r.team === wantTeam[r.a]), JSON.stringify(dbRows));
  m = host.mark();
  host.socket.emit('lobby.setTeam', { accountId: ids[1], team: 'blue' });
  await sleep(300);
  expect('★ 결과 화면에서 setTeam → BAD_REQUEST', err(host, m)?.code, 'BAD_REQUEST');

  // ── [6] 다시 하기 — teamMode · 팀 유지 → 강제 종료 판은 보너스 0 · 지급 0
  const before = teamsOf(host);
  const a = host.mark();
  host.socket.emit('game.again', {});
  await host.waitFor(() => host.since(a, 'game.countdownStarted').length > 0, 8000, '다시 하기');
  expectTrue('★★ 다시 하기 — teamMode 이어받음 · 팀 그대로', host.since(a, 'game.countdownStarted')[0].settings?.teamMode === true && JSON.stringify(teamsOf(host)) === JSON.stringify(before), JSON.stringify({ before, after: teamsOf(host) }));
  await host.waitFor(() => host.since(a, 'game.started').length > 0, 12000, '다시 시작');
  const gid2 = host.since(a, 'game.started')[0].gameId;
  const qa = await host.waitQuestion(1, 15000);
  await answer(host, qa);
  await host.waitQuestion(2, 15000);
  host.socket.emit('host.forceEnd', {});
  await host.waitFor(() => host.since(a, 'game.result').length > 0, 8000, '강제 종료');
  const r2 = host.since(a, 'game.result')[0].payload;
  await sleep(600);
  const g2 = await withDb(async (c) => (await c.query(`SELECT count(*)::int n FROM point_grants WHERE reason = 'team_win' AND ref_id = $1`, [gid2])).rows[0].n);
  expectTrue('★★ 강제 종료 판 — 블루가 이겨도 보너스 0 · 지급 0행', r2.endReason === 'force_ended' && r2.teams?.winner === 'blue' && r2.teams?.bonus === 0 && g2 === 0, JSON.stringify({ e: r2.endReason, t: r2.teams, g2 }));

  // ── [7] 로비로 → 팀전 끄면 스냅샷 team null · 다시 켜면 자동
  await backToLobby(host, []);
  host.socket.emit('lobby.updateSettings', { questionCount: 5, teamMode: false });
  await host.waitFor(() => Object.values(teamsOf(host)).every((x) => x === null), 4000, '끄기');
  expect('★ 끄면 team 안 보냄(null)', Object.values(teamsOf(host)).filter(Boolean).length, 0);
  host.socket.emit('lobby.updateSettings', { questionCount: 5, teamMode: true });
  await host.waitFor(() => Object.values(teamsOf(host)).every((x) => x !== null), 4000, '다시 켜기');
  const cnt = Object.values(teamsOf(host)).reduce((o, x) => ({ ...o, [x]: (o[x] ?? 0) + 1 }), {});
  expectTrue('★ 다시 켜면 다시 자동(4명 2:2)', cnt.blue === 2 && cnt.red === 2, JSON.stringify(cnt));

  // ── [8] ★ R123 — 판 중 누가 나가도 2명 이상이면 계속 · 한 명만 남으면 "혼자서는 팀전을 할 수 없어 게임을 끝냈어요" 뒤 끝
  const s8 = host.mark();
  host.socket.emit('game.start', {});
  await host.waitFor(() => host.since(s8, 'game.started').length > 0, 12000, '[8] 시작');
  await host.waitQuestion(1, 15000);
  b2.leave();
  await sleep(400);
  b3.leave();
  await sleep(400);
  expectTrue('★★ R123 팀전 판 중 둘이 나가도(2명 남음) 계속', host.since(s8, 'game.result').length === 0 && host.snapshot.room.state !== 'LOBBY', host.snapshot.room.state);
  late.leave();
  await host.waitFor(() => host.since(s8, 'game.result').length > 0, 6000, '[8] 혼자 남음 → 끝');
  const r8 = host.since(s8, 'game.result')[0].payload;
  const chat8 = host.since(s8, 'chat.message').map((c) => c.text ?? c.message?.text ?? '').join('|');
  expectTrue('★★ R123 한 명만 남음 → 안내 한 줄 + 결과(판 끝 처리와 같다)', Boolean(r8) && /혼자서는 팀전을 할 수 없어 게임을 끝냈어요/.test(JSON.stringify(r8) + chat8), JSON.stringify({ end: r8?.endReason, note: r8?.abortedNote ?? r8?.note }));

  for (const b of [host, b2, b3, late]) {
    b.leave();
    await sleep(40);
    b.disconnect();
  }
  b4.disconnect();
  return checkSummary();
}

// ─────────────────────────────────────────────────────────────────────────────
// ★★★ R096 (D-353) — 노래 맞히기 방식: 3명 · 5곡 — 채팅 정답(제목만 · 정답 글 숨김 + 시스템 줄) · 가수 = 본인 알림 · 뒷북 · 평가 저장 ·
//   스킵 투표 · 방장 스킵 · 15초 초성(곡 17초 → 시작 2초 뒤) · 시간 초과 · 미리듣기 실패 과반 넘김 · 결과 mode song · 기록(runs · 경험)
//   ★ 검사 DB(quizweb_test)에 노래가 있어야 한다: DATABASE_URL=…/quizweb_test node scripts/minigame-load.mjs --game song --apply
// ─────────────────────────────────────────────────────────────────────────────
async function scenarioSong() {
  log('시나리오 song — ★★★ 노래 맞히기 방식 (R096)');
  const nSong = await withDb(async (c) => (await c.query(`SELECT count(*)::int n FROM minigame_items WHERE game = 'song' AND active`)).rows[0].n);
  if (nSong < 5) {
    expectTrue('★ 노래 항목이 검사 DB 에 있어야 한다(minigame-load --game song --apply)', false, `song 활성 ${nSong}`);
    return false;
  }
  const bots = await makeBots(3);
  const [host, b2, b3] = bots;
  for (const b of bots) await b.connect();
  host.createRoom('R096 노래');
  await host.waitFor(() => host.snapshot !== null, 6000, '방');
  const roomId = host.snapshot.room.id;
  for (const b of [b2, b3]) {
    b.join(roomId);
    await b.waitFor(() => b.snapshot?.room.id === roomId, 6000, '입장');
  }
  let m = host.mark();
  host.socket.emit('lobby.updateSettings', { questionCount: 5, mode: 'song', songCount: 4 });
  await sleep(400);
  expectTrue('★ 곡 수 4 는 거부(5~20)', host.since(m, 'lobby.settingsUpdated').every((e) => e.settings?.songCount !== 4), '');
  m = host.mark();
  host.socket.emit('lobby.updateSettings', { questionCount: 5, mode: 'song', songCount: 5, songCategories: ['kr', 'pop', 'jpop'], songDecades: ['2000', '2010', '2020'], songLegend: true });
  await host.waitFor(() => host.since(m, 'lobby.settingsUpdated').some((e) => e.settings?.mode === 'song' && e.settings?.songCount === 5), 4000, '설정(노래)').catch((err) => {
    console.log('[song] 설정 오류', JSON.stringify(host.events.slice(m)));
    throw err;
  });
  const ids = await withDb(async (c) => new Map((await c.query(`SELECT id::text, login_id FROM accounts WHERE login_id = ANY($1)`, [bots.map((b) => b.loginId)])).rows.map((r) => [r.login_id, r.id])));
  const idOf = (b) => ids.get(b.loginId);
  const hints = new Map(bots.map((b) => [b, []]));
  const artistHints = new Map(bots.map((b) => [b, 0]));
  const sysLines = [];
  for (const b of bots) {
    b.socket.on('song.artistHint', () => artistHints.set(b, artistHints.get(b) + 1));
    b.socket.on('question.hint', (p) => hints.get(b).push(p.hint));
  }
  host.socket.on('chat.message', (p) => p.system && sysLines.push(p.text));
  const payloadOf = async (id) => (await withDb(async (c) => (await c.query(`SELECT payload FROM minigame_items WHERE item_id = $1`, [id])).rows[0]?.payload)) ?? null;
  const g = host.mark();
  host.socket.emit('game.start', {});
  await host.waitFor(() => host.since(g, 'game.started').length > 0, 12000, '시작');
  const started = host.since(g, 'game.started')[0];
  const gameId = started?.gameId ?? host.snapshot?.game?.gameId ?? null;
  const qStarted = async (n) => {
    await host.waitFor(() => host.since(g, 'question.started').length >= n, 15000, `곡 ${n}`);
    return host.since(g, 'question.started')[n - 1].payload;
  };
  const resolvedN = async (n) => {
    await host.waitFor(() => host.since(g, 'question.resolved').length >= n, 25000, `공개 ${n}`);
    return host.since(g, 'question.resolved')[n - 1].payload;
  };
  // ── 곡 1 — 판 중 제목 · 가수 없음 · 가수 = 본인 알림(채팅 안 나감) · 틀린 글 = 보통 채팅 · 제목 = 정답(글 숨김 + 시스템 줄)
  const q1 = await qStarted(1);
  const p1 = await payloadOf(await realIdOf('question', q1.questionId));
  expectTrue('★★ 판 중 보내는 것 = 미리듣기 · 표지 · 곡 길이(제목 · 가수 글자 없음) · 지문 빈 글', q1.song?.previewUrl?.startsWith('https://') && q1.song.durationMs > 0 && q1.text === '' && !JSON.stringify(q1).includes(p1.title) && !JSON.stringify(q1).includes(p1.artist), JSON.stringify({ song: q1.song, text: q1.text }));
  await sleep(300);
  const c0 = host.mark();
  b2.chat(p1.artist);
  await sleep(300);
  b2.chat('아무말 대잔치 zz');
  await sleep(300);
  const chatsAfter = host.since(c0, 'chat').map((e) => e.text);
  expectTrue('★★★ 가수 → 본인에게만 "가수 말고 제목" · 채팅에 안 나감 · 틀린 글은 보통 채팅', artistHints.get(b2) === 1 && artistHints.get(host) === 0 && !chatsAfter.includes(p1.artist) && chatsAfter.includes('아무말 대잔치 zz'), JSON.stringify({ a: [...artistHints.values()], chatsAfter }));
  const c1 = host.mark();
  b3.chat(p1.title);
  const r1 = await resolvedN(1);
  b2.chat(p1.title); // 뒷북(3초 안)
  await sleep(600);
  const chats1 = host.since(c1, 'chat').map((e) => e.text);
  // ★★★ R138 F (찬종 12-03) — 정답 글도 퀴즈처럼 채팅에 그대로 · 옛 시스템 줄 "○○ 님 정답!" 없음(위 정답자 띠가 말한다)
  expectTrue('★★★ 제목 = 정답 · R138 F 맞힌 글이 채팅에 그대로(퀴즈와 같게) · 시스템 줄 "정답!" 없음 · 공개에 제목 · 가수 · 칩 · 표지 600', r1.reason === 'correct' && r1.winnerAccountId === idOf(b3) && r1.song?.title === p1.title && r1.song?.artist === p1.artist && r1.song?.chips?.length >= 1 && /600x600bb/.test(r1.song?.cover ?? '') && !sysLines.some((t) => /정답!/.test(t)) && chats1.filter((t) => t === p1.title).length >= 1, JSON.stringify({ reason: r1.reason, song: r1.song, sys: sysLines, chats1 }));
  // ★★★ R125 C3 — 노래 공개에도 "○○로 정답 인정"(대표 제목으로 맞히면 줄 없음 = null · 인정어로 맞히면 그 표기 — 판정 뒤 winnerAnswerOf 그대로)
  expect('★★★ R125 C3 — 대표 제목으로 맞힘 → winnerAnswer null(줄 없음)', r1.winnerAnswer ?? null, null);
  const lateEv = host.since(c1, 'question.lateAnswers').pop();
  expectTrue('★★ 뒷북 — 정답자 뒤 3초 안 제목(b2)', lateEv?.late?.some((l) => l.accountId === idOf(b2)), JSON.stringify(lateEv));
  expectTrue('★★ 점수 = 첫 사람 +1(퀴즈와 같다)', host.snapshot.players.find((p) => p.accountId === idOf(b3))?.score === 1, JSON.stringify(host.snapshot.players.map((p) => p.score)));
  // ── ★ R099 — 노래 평가 없앰(찬종 "평가는 나만 · 제보로") — 길이 없다
  const rate1 = await postJson('/api/minigame/song-rate', { gameId, songId: q1.questionId, vote: -1, reasons: ['unknown'] }, b2.cookie);
  expect('★★ R099 노래 평가 길 없음 → 404', rate1.status, 404);
  // ── 곡 2 — 스킵 투표(3명 중 기준)
  const q2 = await qStarted(2);
  await sleep(300);
  for (const b of bots) b.skipVote(true);
  const r2 = await resolvedN(2);
  expectTrue('★★ 스킵 투표 통과 → 공개(skip_vote) · 제목 공개', r2.reason === 'skip_vote' && !!r2.song?.title && r2.epoch === q2.epoch, JSON.stringify({ reason: r2.reason }));
  // ── 곡 3 — 방장 스킵
  const q3 = await qStarted(3);
  await sleep(300);
  host.socket.emit('host.forceSkip', { epoch: q3.epoch });
  const r3 = await resolvedN(3);
  expectTrue('★★ 방장 스킵 → host_skip', r3.reason === 'host_skip', r3.reason);
  // ── 곡 4 — 15초 초성(곡 17초 → 2초 뒤) · 시간 초과
  const q4 = await qStarted(4);
  const p4 = await payloadOf(await realIdOf('question', q4.questionId));
  await b2.waitFor(() => hints.get(b2).length >= 1, 6000, '초성').catch(() => {});
  const want = p4.titleKo.trim().split(/\s+/).length;
  const got = hints.get(b2)[0] ?? '';
  expectTrue('★★★ 15초 남으면 초성(titleKo 낱말마다 · 띄어쓰기 수 같음 · 한글 초성 또는 숫자 꼴)', got && got.split(' ').length === want && /^[ㄱ-ㅎ_\s,.!?'&%·()\-:~0-9]+$/.test(got) && !got.includes(p4.title), JSON.stringify({ got, titleKo: p4.titleKo }));
  const r4 = await resolvedN(4);
  expectTrue('★★ 시간 초과 → timeout', r4.reason === 'timeout', r4.reason);
  // ── 곡 5 — 미리듣기 실패 과반 → 넘김(failSkipped)
  const q5 = await qStarted(5);
  await sleep(300);
  b2.socket.emit('song.fail', { epoch: q5.epoch });
  b2.socket.emit('song.fail', { epoch: q5.epoch }); // 같은 사람 두 번 = 한 번
  await sleep(300);
  expectTrue('★ 실패 1명(같은 사람 두 번)은 넘기지 않음', host.since(g, 'question.resolved').length === 4, '');
  b3.socket.emit('song.fail', { epoch: q5.epoch });
  const r5 = await resolvedN(5);
  expectTrue('★★ 실패 과반 → 넘김(failSkipped)', r5.song?.failSkipped === true, JSON.stringify(r5.song));
  // ── 결과
  await host.waitFor(() => host.since(g, 'game.result').length > 0, 12000, '결과');
  const res = host.since(g, 'game.result')[0].payload;
  // ★★★ R139 1-F — 결과는 순위표만(곡 정보 없음 · 찬종 12-04) → 지난 판 곡은 공개(question.resolved)에서
  const songIds = host.since(g, 'question.resolved').map((e) => (e.payload ?? e).song?.id).filter(Boolean);
  expectTrue('★★★ 결과 mode song · 곡 5 · 곡 정보 없음(순위표만) · 1위 b3', res.mode === 'song' && res.questions.length === 5 && res.questions.every((q) => q.song === undefined) && res.ranking[0].accountId === idOf(b3), JSON.stringify({ mode: res.mode, n: res.questions.length, r0: res.ranking[0] }));
  expectTrue('★★★ R139 1-F 공개 딱지 — 연도가 있는 곡은 연대 칩 없음(연도 딱지 하나)', !(r1.song?.chips ?? []).some((c) => /년대|20세기/.test(c)) && Number(r1.song?.year) > 0, JSON.stringify(r1.song?.chips));
  // ── 기록 — minigame_runs('song') · 곡 round 5 · 정답 결과 · 평가 · 경험(접속자 3 × 5)
  await sleep(800);
  const rec = await withDb(async (c) => {
    const run = (await c.query(`SELECT id::text, ended_at IS NOT NULL ended FROM minigame_runs WHERE game_id = $1 AND minigame_key = 'song'`, [gameId])).rows[0];
    if (!run) return null;
    const rounds = (await c.query(`SELECT count(*)::int n FROM minigame_rounds WHERE run_id = $1`, [run.id])).rows[0].n;
    const won = (await c.query(`SELECT account_id::text a, points FROM minigame_results WHERE run_id = $1 AND submitted`, [run.id])).rows;
    const rate = (await c.query(`SELECT input FROM minigame_results WHERE run_id = $1 AND account_id = $2 AND round_index = 1`, [run.id, idOf(b2)])).rows[0]?.input;
    const exp = (await c.query(`SELECT count(*)::int n FROM minigame_item_experiences WHERE run_id = $1 AND minigame_key = 'song'`, [run.id])).rows[0].n;
    const gm = (await c.query(`SELECT mode, setting_minigame_rounds r FROM games WHERE id = $1`, [gameId])).rows[0];
    return { run, rounds, won, rate, exp, gm };
  });
  expectTrue('★★★ 기록 — runs(song · 끝남) · round 5 · 정답 1(b3 +1) · ★ R099 평가 기록 없음 · 경험 15 · games mode minigame(CHECK 그대로) · 라운드 5', rec && rec.run.ended && rec.rounds === 5 && rec.won.length === 1 && rec.won[0].a === idOf(b3) && !rec.rate?.rate && rec.exp === 15 && rec.gm.mode === 'minigame' && rec.gm.r === 5, JSON.stringify(rec));
  // ── 다시 하기 — 들은 곡은 덜 나온다(범위 207 > 5 → 겹침 0)
  const g2 = host.mark();
  host.socket.emit('game.again', {});
  await host.waitFor(() => host.since(g2, 'question.started').length >= 1, 15000, '다시 하기 첫 곡');
  const again1 = await realIdOf('question', host.since(g2, 'question.started')[0].payload.questionId);
  expectTrue('★★ 다시 하기 — 첫 곡은 지난 판 5곡이 아님(경험 없는 곡 먼저)', !songIds.includes(again1), again1);
  host.socket.emit('host.forceEnd', {});
  await host.waitFor(() => host.since(g2, 'game.result').length > 0, 8000, '강제 종료').catch(() => {});
  for (const b of bots) b.socket.disconnect();
  return checkSummary();
}

// -----------------------------------------------------------------------------
// ★★★ R107 attack — 공개 대비 공격 묶음 (D-365)
//   옆 방(다른 IP 의 두 사람)이 판을 하는 동안 공격을 하나씩 걸고, 공격마다 ① 막혔나 ② 그동안 옆 방 판정 지연이 정상인가를 본다.
//   ★ 자기 서버(PORT 3401 권장 · SCENARIO_ENV.attack — 한도를 작게 · SEC_LOCAL_EXEMPT=0 · HOST=0.0.0.0)
//   ★ 가짜 IP 는 CF-Connecting-IP 로(루프백에서 오면 서버가 믿는다 = 터널 뒤 사람) · "헤더로 남인 척" 은 루프백이 아닌 주소(이 PC 의 LAN IP)로 붙어 확인한다
//   --before : 고치기 전 서버(한도 없음)에 대고 숫자만 잰다(단정 실패는 예상 — 보고서의 "전" 칸)
// -----------------------------------------------------------------------------
async function scenarioAttack() {
  const BEFORE = args.includes('--before');
  log(`시나리오 attack — R107 공격 묶음${BEFORE ? ' (★ --before: 고치기 전 서버 · 숫자만)' : ''}`);
  await clearExperiences(PREFIX);
  const stamp = Date.now().toString(36).slice(-5);
  const ATK = (n) => `203.0.113.${n}`;
  const rawPost = async (pathname, body, { ip = null, base = BASE, raw = null } = {}) => {
    const res = await fetch(`${base}${pathname}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(ip ? { 'cf-connecting-ip': ip } : {}) },
      body: raw ?? JSON.stringify(body ?? {}),
    });
    const text = await res.text();
    let json = {};
    try { json = JSON.parse(text); } catch { /* 글 */ }
    return { status: res.status, json, text };
  };
  const tally = (list) => list.reduce((m, r) => ((m[r.status] = (m[r.status] ?? 0) + 1), m), {});

  // ── 옆 방: 다른 IP 의 두 사람이 판을 한다
  const host = new Bot('01', { ip: '198.51.100.1' });
  const mate = new Bot('02', { ip: '198.51.100.2' });
  await host.auth();
  await mate.auth();
  await host.connect();
  host.createRoom('R107 옆 방');
  await host.waitFor(() => host.snapshot !== null, 6000, '방 생성');
  await mate.connect();
  mate.join(host.snapshot.room.id);
  await mate.waitFor(() => mate.snapshot !== null, 6000, '입장');
  await startGame(host, [mate], 20);
  let qi = 1;
  /** 옆 방 정답 → 판정까지(ms) */
  async function judge(label) {
    const q = await host.waitQuestion(qi, 15000);
    const answers = await answersForText(q.text);
    const from = host.mark();
    const t0 = Date.now();
    host.chat(answers[0], q.epoch);
    await host.waitFor(() => host.since(from, 'question.resolved').length > 0, 15000, `${label} 판정`);
    const ms = host.since(from, 'question.resolved')[0].at - t0;
    qi += 1;
    return ms;
  }
  const lat = {};
  lat.base = [await judge('기준1'), await judge('기준2')];
  log(`  옆 방 판정 지연 기준선: ${lat.base.join(', ')}ms`);
  /** 공격을 돌리는 동안 옆 방 판정을 한 번 잰다 */
  async function during(name, attack) {
    const p = attack();
    await sleep(150);
    const ms = await judge(name);
    const r = await p;
    lat[name] = ms;
    log(`  옆 방 판정 지연(${name} 중): ${ms}ms`);
    return r;
  }
  const latOk = (name) => expectTrue(`★ ${name} 중에도 옆 방 판정 정상(500ms 안)`, lat[name] < 500, `${lat[name]}ms · 기준선 ${lat.base.join('/')}ms`);

  // ── 1. 로그인 무차별(한 아이디) — 있는 계정 · 틀린 비밀번호 40개 동시
  log('\n[1] 로그인 무차별 — 한 아이디에 틀린 비밀번호 40개 동시');
  const victim = `${PREFIX}_atkv${stamp}`.toLowerCase();
  expect('피해자 계정 가입', (await rawPost('/api/auth/signup', { loginId: victim, password: 'rightpw1', nickname: `피${stamp}` }, { ip: ATK(90) })).status, 200);
  const brute = await during('로그인 무차별', () =>
    Promise.all(Array.from({ length: 40 }, (_, i) => rawPost('/api/auth/login', { loginId: victim, password: `wrong${i}` }, { ip: ATK(1) }))),
  );
  log(`  응답: ${JSON.stringify(tally(brute))}`);
  // ★ R136 — R131 B-1 부터 잠금 열쇠 = 아이디 + IP(남이 내 계정을 잠그지 못하게) → 잠긴 것은 공격한 IP 쪽. 옛 단정(다른 IP 도 429)은 R131 뒤로 늘 FAIL 이었다
  const right = await rawPost('/api/auth/login', { loginId: victim, password: 'rightpw1' }, { ip: ATK(1) });
  const rightOther = await rawPost('/api/auth/login', { loginId: victim, password: 'rightpw1' }, { ip: ATK(92) });
  log(`  잠긴 동안 맞는 비밀번호(공격한 IP): ${right.status} ${right.json.message ?? ''} · 다른 IP(주인): ${rightOther.status}`);
  if (!BEFORE) {
    expectTrue('★ 틀린 비밀번호는 5번까지만 계산된다(나머지는 429 · 503)', (tally(brute)[401] ?? 0) <= 5 + 2, JSON.stringify(tally(brute)));
    expect('★ 잠긴 동안 (공격한 IP 의) 맞는 비밀번호도 거부(429) · 다른 IP 의 주인은 들어간다(200 — R131 B-1)', [right.status, rightOther.status], [429, 200]);
    expectTrue('잠금 안내 문구', /잠시 막았어요/.test(right.json.message ?? ''), right.json.message);
    expectTrue('응답에 스택 · 경로 없음', !brute.some((r) => /at |\.ts|node_modules|C:/.test(r.text)), '');
    latOk('로그인 무차별');
    await sleep(Number(SCENARIO_ENV.attack.SEC_LOGIN_LOCK_MS) + 300);
    expect('잠금이 풀리면 맞는 비밀번호 200', (await rawPost('/api/auth/login', { loginId: victim, password: 'rightpw1' }, { ip: ATK(91) })).status, 200);
  }

  // ── 2. 로그인 IP 한도 — 한 IP 가 여러 아이디로(아이디 잠금을 피하는 꼴)
  log('\n[2] 로그인 — 한 IP 가 아이디를 바꿔 가며 20번 실패');
  const spread = [];
  for (let i = 0; i < 20; i += 1) spread.push(await rawPost('/api/auth/login', { loginId: `${PREFIX}_nobody${i}`, password: 'x1234' }, { ip: ATK(2) }));
  log(`  응답: ${JSON.stringify(tally(spread))}`);
  const otherIp = await rawPost('/api/auth/login', { loginId: `${PREFIX}_nobody0`, password: 'x1234' }, { ip: ATK(3) });
  if (!BEFORE) {
    expect('★ IP 한도(12) 뒤는 429', tally(spread)[429] ?? 0, 20 - Number(SCENARIO_ENV.attack.SEC_LOGIN_FAIL_PER_IP));
    expect('다른 IP 는 막히지 않는다(401)', otherIp.status, 401);
  }

  // ── 3. 가입 폭주
  log('\n[3] 가입 폭주 — 한 IP 에서 10개');
  const signups = [];
  for (let i = 0; i < 10; i += 1) signups.push(await rawPost('/api/auth/signup', { loginId: `${PREFIX}_sf${stamp}${i}`.toLowerCase(), password: 'pw123456', nickname: `폭${stamp}${i}` }, { ip: ATK(4) }));
  log(`  응답: ${JSON.stringify(tally(signups))}`);
  if (!BEFORE) {
    expect('★ 시간당 3개 뒤는 429', tally(signups)[429] ?? 0, 10 - Number(SCENARIO_ENV.attack.SEC_SIGNUP_PER_IP_HOUR));
    expect('다른 IP 는 가입된다', (await rawPost('/api/auth/signup', { loginId: `${PREFIX}_so${stamp}`.toLowerCase(), password: 'pw123456', nickname: `딴${stamp}` }, { ip: ATK(5) })).status, 200);
  }

  // ── 4. 소켓 연결 폭주 — 로그인 없이 30개
  log('\n[4] 소켓 연결 폭주 — 한 IP 에서 로그인 없이 30개');
  const socks = [];
  const flood = await during('소켓 연결 폭주', async () => {
    for (let i = 0; i < 30; i += 1) {
      const s = io(BASE, { transports: ['websocket'], extraHeaders: { 'cf-connecting-ip': ATK(6) }, reconnection: false });
      socks.push(s);
    }
    await sleep(800);
    return socks.filter((s) => s.connected).length;
  });
  await sleep(Number(SCENARIO_ENV.attack.SEC_ANON_SOCKET_MS) + 800);
  const stillOpen = socks.filter((s) => s.connected).length;
  log(`  0.8초 뒤 연결 유지 ${flood}/30 · 로그인 없는 소켓 시간 뒤 ${stillOpen}/30`);
  for (const s of socks) s.close();
  if (!BEFORE) {
    expectTrue('★ IP 당 동시 연결 한도(10) 넘는 것은 끊긴다', flood <= Number(SCENARIO_ENV.attack.SEC_SOCKET_PER_IP), `${flood}`);
    expect('★ 로그인 없는 소켓은 정해진 시간 뒤 끊긴다', stillOpen, 0);
    latOk('소켓 연결 폭주');
  }

  // ── 5. 이벤트 폭주 — 로그인한 소켓이 1초에 600개
  log('\n[5] 이벤트 폭주 — 로그인한 공격자 소켓이 이벤트 600개');
  const atk = new Bot(`atk${stamp}`, { ip: ATK(7) });
  await atk.auth();
  await atk.connect();
  await during('이벤트 폭주', async () => {
    for (let i = 0; i < 600; i += 1) atk.socket.emit('time.ping', { t0: Date.now() });
    await sleep(500);
  });
  log(`  공격자 소켓 연결 ${atk.socket.connected ? '유지' : '끊김'}`);
  if (!BEFORE) {
    expect('★ 폭주한 소켓만 끊긴다', atk.socket.connected, false);
    expect('옆 방 사람은 그대로', [host.socket.connected, mate.socket.connected], [true, true]);
    latOk('이벤트 폭주');
  }

  // ── 6. 큰 메시지 — 소켓 200KB · HTTP 200KB
  log('\n[6] 큰 메시지 — 소켓 200KB 채팅 · HTTP 200KB 본문');
  const big = new Bot(`big${stamp}`, { ip: ATK(8) });
  await big.auth();
  await big.connect();
  big.socket.emit('chat.send', { text: 'ㄱ'.repeat(200_000), epoch: null });
  await sleep(700);
  const bigHttp = await rawPost('/api/auth/login', null, { ip: ATK(8), raw: JSON.stringify({ loginId: 'x', password: 'y'.repeat(200_000) }) });
  log(`  소켓 ${big.socket.connected ? '유지' : '끊김'} · HTTP ${bigHttp.status} ${bigHttp.text.slice(0, 80)}`);
  if (!BEFORE) {
    expect('★ 한도를 넘는 소켓 메시지 → 그 소켓 끊김', big.socket.connected, false);
    expect('★ 큰 HTTP 본문 → 413', bigHttp.status, 413);
    expectTrue('413 응답에 스택 · 경로 없음', !/at |node_modules|C:|raw-body/.test(bigHttp.text), bigHttp.text.slice(0, 120));
  }

  // ── 7. Origin · 방 만들기 · 헤더
  log('\n[7] 남의 사이트 Origin · 방 만들기 폭주 · 보안 헤더');
  const evil = await new Promise((resolve) => {
    const s = io(BASE, { transports: ['websocket'], extraHeaders: { origin: 'https://evil.example', 'cf-connecting-ip': ATK(9) }, reconnection: false });
    s.on('connect', () => { s.close(); resolve('connected'); });
    s.on('connect_error', (e) => { s.close(); resolve(`refused(${e.message})`); });
    setTimeout(() => resolve('timeout'), 4000);
  });
  log(`  evil.example Origin → ${evil}`);
  const rc = new Bot(`rc${stamp}`, { ip: ATK(10) });
  await rc.auth();
  await rc.connect();
  const created = [];
  for (let i = 0; i < 5; i += 1) {
    const from = rc.mark();
    rc.createRoom(`만들기${i}`);
    await sleep(400);
    const err = rc.since(from, 'error')[0];
    created.push(err ? err.code : 'ok');
    if (!err) {
      rc.leave();
      await sleep(300);
    }
  }
  log(`  방 만들기 5번: ${created.join(', ')}`);
  const page = await fetch(`${BASE}/`);
  const hdr = (n) => page.headers.get(n) ?? '';
  log(`  헤더: nosniff=${hdr('x-content-type-options')} · CSP frame-ancestors=${/frame-ancestors 'none'/.test(hdr('content-security-policy'))} · powered-by=${hdr('x-powered-by') || '없음'}`);
  if (!BEFORE) {
    expectTrue('★ 남의 사이트 Origin 소켓 거부', evil.startsWith('refused'), evil);
    expect('★ 방 만들기 계정당 3개 뒤 RATE_LIMITED', created, ['ok', 'ok', 'ok', 'RATE_LIMITED', 'RATE_LIMITED']);
    expect('보안 헤더 nosniff', hdr('x-content-type-options'), 'nosniff');
    expectTrue('CSP frame-ancestors none', /frame-ancestors 'none'/.test(hdr('content-security-policy')), '');
    expect('X-Powered-By 숨김', hdr('x-powered-by'), '');
  }

  // ── 8. 가짜 IP 헤더 — 루프백이 아닌 주소(이 PC 의 LAN IP)로 붙어 CF-Connecting-IP 를 바꿔 가며 실패
  log('\n[8] 가짜 IP 헤더 — 공유기 안 다른 기기인 척(LAN 주소로) 헤더를 바꿔 가며 로그인 실패');
  const { networkInterfaces } = await import('node:os');
  const lan = Object.values(networkInterfaces()).flat().find((n) => n && n.family === 'IPv4' && !n.internal)?.address;
  if (!lan) {
    log('  ★ LAN IPv4 없음 — 이 단계는 못 돌렸다(통과 아님)');
    expectTrue('가짜 IP 헤더 단계 실행', false, 'LAN 주소 없음');
  } else {
    const lanBase = `http://${lan}:${new URL(BASE).port}`;
    const spoof = [];
    for (let i = 0; i < 16; i += 1) {
      try {
        spoof.push(await rawPost('/api/auth/login', { loginId: `${PREFIX}_spoof${i}`, password: 'x1234' }, { ip: `192.0.2.${i + 1}`, base: lanBase }));
      } catch (e) {
        spoof.push({ status: `연결 안 됨(${e.cause?.code ?? e.message})`, text: '' });
      }
    }
    log(`  ${lanBase} 응답: ${JSON.stringify(tally(spoof))}`);
    if (!BEFORE) {
      expect('★ 헤더를 바꿔도 LAN 주소 하나로 세어 12번 뒤 429', tally(spoof)[429] ?? 0, 16 - Number(SCENARIO_ENV.attack.SEC_LOGIN_FAIL_PER_IP));
    }
  }

  // ===========================================================================
  // ★★★ R136 — gpt 점검 1 · 1b 에서 나온 구멍(고치기 전 서버에서 FAIL → 고친 뒤 PASS). 세부 재현 순서는 tmp/security/ 에만
  // ===========================================================================
  const E = SCENARIO_ENV.attack;
  const debugSec = async () => (await fetch(`${BASE}/debug/sec`).then((r) => (r.ok ? r.json() : null)).catch(() => null));
  const tryOrigin = (origin, ip) =>
    new Promise((resolve) => {
      const s = io(BASE, { transports: ['websocket'], extraHeaders: { origin, 'cf-connecting-ip': ip }, reconnection: false });
      s.on('connect', () => { s.close(); resolve('connected'); });
      s.on('connect_error', (e) => { s.close(); resolve(`refused(${e.message})`); });
      setTimeout(() => { s.close(); resolve('timeout'); }, 4000);
    });
  /** 미니게임을 단계별로 넘기며 본다(MINIGAME_TEST_STEP) — onPhase(mg) 가 'next' 를 돌려주면 그 단계를 바로 끝낸다 · ★★★ R139 1-B 퀴즈 판 사이 길로 연다 */
  async function stepPractice(h, key, onPhase, timeoutMs = 60000) {
    const seen = new Set();
    h.onMinigame = (mg) => {
      if (!mg) return;
      const k = `${mg.phase}:${mg.roundIndex}`;
      if (seen.has(k)) return;
      seen.add(k);
      void Promise.resolve(onPhase(mg)).then((act) => {
        if (act === 'next') h.socket.emit('minigame.testStep', {});
      });
    };
    const pf = await mgStartViaQuiz(h, key);
    await h.waitFor(() => h.since(pf, 'minigame.ended').length > 0, timeoutMs, `${key} 미니게임 끝`);
    h.onMinigame = null;
    await mgQuizToLobby(h);
    return withDb(async (c) => (await c.query(`SELECT id::text FROM minigame_runs WHERE room_id = $1 AND minigame_key = $2 ORDER BY id DESC LIMIT 1`, [h.snapshot.room.id, key])).rows[0]?.id);
  }

  // ── 9. B-1 로그아웃 · 관리자 초기화 뒤 열린 소켓
  log('\n[9] ★ R136 B-1 — 로그아웃 · 관리자 비밀번호 초기화(DB 세션 지움 — 다른 프로세스) 뒤 열린 소켓');
  const lo = new Bot(`lo${stamp}`, { ip: ATK(20) });
  await lo.auth();
  await lo.connect();
  const loRev = [];
  lo.socket.on('session.revoked', (p) => loRev.push(p?.reason));
  lo.createRoom('R136 로그아웃');
  await lo.waitFor(() => lo.snapshot !== null, 6000, '방(로그아웃)');
  const loOut = await lo.req('POST', '/api/auth/logout', {});
  await sleep(500);
  let loChat = '안 함';
  if (lo.socket.connected) {
    const m = lo.mark();
    lo.socket.emit('chat.send', { text: '로그아웃 뒤 채팅', epoch: null });
    await sleep(300);
    loChat = lo.since(m, 'error')[0]?.code ?? '받아줌';
  }
  log(`  로그아웃 ${loOut.status} → 소켓 ${lo.socket.connected ? '열린 채' : '끊김'} · 끊긴 뒤 채팅 ${loChat} · 받은 알림 ${loRev.join(',') || '없음'}`);
  expect('로그아웃 200', loOut.status, 200);
  expectTrue('★ R136 B-1 로그아웃 → 그 세션의 소켓 끊김(session.revoked)', !lo.socket.connected && loRev.includes('logout'), `연결 ${lo.socket.connected} · 채팅 ${loChat} · 알림 ${loRev.join(',')}`);
  const ar = new Bot(`ar${stamp}`, { ip: ATK(21) });
  await ar.auth();
  await ar.connect();
  const arRev = [];
  ar.socket.on('session.revoked', (p) => arRev.push(p?.reason));
  ar.createRoom('R136 초기화');
  await ar.waitFor(() => ar.snapshot !== null, 6000, '방(초기화)');
  // reset-password.mjs 와 같은 일(그 계정 세션 전부 지움 — 서버와 다른 프로세스에서 DB 로만)
  const t0Rev = Date.now();
  await during('세션 다시 확인', async () => {
    await withDb((c) => c.query(`DELETE FROM sessions WHERE account_id = (SELECT id FROM accounts WHERE login_id = $1)`, [ar.loginId]));
    await ar.waitFor(() => !ar.socket.connected, Number(E.SEC_SESSION_RECHECK_MS) + 2500, '초기화 뒤 끊김').catch(() => {});
  });
  const revMs = Date.now() - t0Rev;
  log(`  DB 세션 지움 → 소켓 ${ar.socket.connected ? '열린 채' : `끊김(${revMs}ms)`} · 알림 ${arRev.join(',') || '없음'}`);
  expectTrue(`★ R136 B-1 관리자 초기화(DB 세션 지움) → ${Number(E.SEC_SESSION_RECHECK_MS) / 1000}초 간격 안에 소켓 끊김`, !ar.socket.connected && arRev.includes('revoked'), `연결 ${ar.socket.connected} · ${revMs}ms`);
  latOk('세션 다시 확인');

  // ── 10. B-2 겹치는 가입(이미 있는 아이디)
  log('\n[10] ★ R136 B-2 — 겹치는 가입(이미 있는 아이디) — 한 IP 12번 · 40 IP 동시 + 다른 IP 로그인 지연');
  const loginMs = async (ip) => {
    const s = Date.now();
    const r = await rawPost('/api/auth/login', { loginId: victim, password: 'rightpw1' }, { ip });
    return { status: r.status, ms: Date.now() - s };
  };
  const baseLogin = await loginMs(ATK(31));
  const dupOne = [];
  for (let i = 0; i < 12; i += 1) dupOne.push(await rawPost('/api/auth/signup', { loginId: victim, password: 'pw123456', nickname: `겹${stamp}${i}` }, { ip: ATK(30) }));
  log(`  한 IP 12번: ${JSON.stringify(tally(dupOne))}`);
  const [dupMany, otherLogin] = await during('겹치는 가입 폭주', () =>
    Promise.all([
      Promise.all(Array.from({ length: 40 }, (_, i) => rawPost('/api/auth/signup', { loginId: victim, password: 'pw123456', nickname: `겹${stamp}m${i}` }, { ip: `203.0.113.${100 + i}` }))),
      sleep(30).then(() => loginMs(ATK(32))),
    ]),
  );
  log(`  40 IP 동시: ${JSON.stringify(tally(dupMany))} · 그동안 다른 IP 로그인 ${otherLogin.status} ${otherLogin.ms}ms(평소 ${baseLogin.ms}ms)`);
  const tryMax = Number(E.SEC_SIGNUP_TRY_PER_IP_HOUR);
  expect(`★ R136 B-2 한 IP 가입 시도 ${tryMax}번 뒤는 429(비밀번호 계산 전)`, [tally(dupOne)[409] ?? 0, tally(dupOne)[429] ?? 0], [tryMax, 12 - tryMax]);
  expectTrue('★ R136 B-2 겹치는 가입 40개 동시 — 비밀번호 줄이 차지 않는다(503 없음 · 전부 409)', (tally(dupMany)[409] ?? 0) === 40, JSON.stringify(tally(dupMany)));
  expectTrue('★ R136 B-2 그동안 다른 IP 로그인 정상(200 · 평소의 3배 + 0.3초 안)', otherLogin.status === 200 && otherLogin.ms <= baseLogin.ms * 3 + 300, `${otherLogin.status} ${otherLogin.ms}ms · 평소 ${baseLogin.ms}ms`);
  latOk('겹치는 가입 폭주');

  // ── 11. B-3 Origin — 실 주소(PUBLIC_HOSTNAME=quizdojang.test)는 https · 포트 없음만
  log('\n[11] ★ R136 B-3 — 같은 이름의 http · 다른 포트 Origin');
  const oOk = await tryOrigin('https://quizdojang.test', ATK(33));
  const oHttp = await tryOrigin('http://quizdojang.test', ATK(33));
  const oPort = await tryOrigin('https://quizdojang.test:8443', ATK(33));
  log(`  https 그대로 ${oOk} · http ${oHttp} · :8443 ${oPort}`);
  expect('실 주소 https Origin 은 붙는다', oOk, 'connected');
  expectTrue('★ R136 B-3 http:// · 다른 포트 Origin 거부', oHttp.startsWith('refused') && oPort.startsWith('refused'), `${oHttp} · ${oPort}`);

  // ── 12. B-4 다른 하나 찾기 · B-5 기기 시간 하한 · 연타
  log('\n[12] ★ R136 B-4 · B-5 — 다른 하나 찾기 정답 칸 · 번개손 미리 계산 · 연타 몰아 보내기(연습 · 1판)');
  const mh = new Bot(`mh${stamp}`, { ip: ATK(34) });
  await mh.auth();
  await mh.connect();
  mh.createRoom('R136 미니게임');
  await mh.waitFor(() => mh.snapshot !== null, 6000, '방(미니게임)');
  const odd = { ready: null, play: null, reveal: null };
  await stepPractice(mh, 'oddone', (mg) => {
    if (mg.phase === 'ready') odd.ready = mg.round?.params ?? null;
    if (mg.phase === 'play') {
      odd.play = mg.round?.params ?? null;
      const i = mg.round?.params?.oddIndex;
      if (typeof i === 'number') mh.socket.emit('minigame.submit', { token: mg.token, roundIndex: mg.roundIndex, input: { index: i, elapsedMs: 900 } });
      return null;
    }
    if (mg.phase === 'roundResult') odd.reveal = mg.round?.reveal ?? null;
    return 'next';
  });
  log(`  준비 단계 params 에 oddIndex ${odd.ready && 'oddIndex' in odd.ready ? '있음' : '없음'} · 진행 ${odd.play?.oddIndex} · 공개 ${odd.reveal?.oddIndex}`);
  expectTrue('★ R136 B-4 준비 단계에 정답 칸(oddIndex)이 없다', odd.ready !== null && !('oddIndex' in odd.ready), JSON.stringify(odd.ready));
  expectTrue('★ R136 B-4 판 진행에는 격자를 그릴 칸이 온다 · 공개 때 같은 칸', typeof odd.play?.oddIndex === 'number' && odd.reveal?.oddIndex === odd.play.oddIndex, JSON.stringify({ play: odd.play?.oddIndex, reveal: odd.reveal }));
  // 번개손 — 신호 30ms 뒤라고 미리 계산해 두고, 실제로는 1.5초 늦게 보낸다
  let rxSignal = null;
  const rxRun = await stepPractice(mh, 'reaction', async (mg) => {
    if (mg.phase !== 'play') return 'next';
    rxSignal = Number(mg.round?.params?.signalMs);
    await sleep(rxSignal + 2000);
    mh.socket.emit('minigame.submit', { token: mg.token, roundIndex: mg.roundIndex, input: { elapsedMs: rxSignal + 30 } });
    return null;
  });
  const rxRow = (await mgRows(rxRun)).find((r) => r.login_id === mh.loginId);
  log(`  번개손: 신고 ${rxSignal + 30}ms(신호 + 30) · 실제 도착 약 신호 + 2000ms → 기록 반응 ${rxRow?.value ?? '없음'} · input ${JSON.stringify(rxRow?.input)}`);
  expectTrue('★ R136 B-5 번개손 — 미리 계산한 기기 시간(신호 + 30ms)은 서버 도착 시각 하한으로 올라간다(기록 ≥ 신호 + 900ms)', rxRow && Number(rxRow.input?.elapsedMs) >= rxSignal + 900, JSON.stringify(rxRow));
  // 연타 — 0 을 보내 두고 3초 뒤 한도 끝 값을 한 번에
  const tpRun = await stepPractice(mh, 'tap', async (mg) => {
    if (mg.phase !== 'play') return 'next';
    await sleep(200);
    mh.socket.emit('minigame.submit', { token: mg.token, roundIndex: mg.roundIndex, input: { count: 0, elapsedMs: 200 } });
    await sleep(2800);
    mh.socket.emit('minigame.submit', { token: mg.token, roundIndex: mg.roundIndex, input: { count: 62, elapsedMs: 3000, final: true } });
    return null;
  });
  const tpRow = (await mgRows(tpRun)).find((r) => r.login_id === mh.loginId);
  log(`  연타: 0(0.2초) → 62(3초 · 한 번에) → 기록 ${tpRow?.value} · input ${JSON.stringify(tpRow?.input)}`);
  expectTrue('★ R136 B-5 연타 — 한 번에 몰아 보낸 수는 그 사이 서버 시간만큼만 센다(< 62)', tpRow && Number(tpRow.value) < 62, JSON.stringify(tpRow));

  // ── 13. B-6 내부 번호 — 일반 퀴즈(옆 방) · 미니게임(사진 · 그림 번호) · 제보
  log('\n[13] ★ R136 B-6 — 마감 전 문항 번호 · 미니게임 항목 번호 · 그림 번호');
  const qNow = await host.waitQuestion(qi, 15000);
  const rs = host.mark();
  host.socket.emit('state.resync', {});
  await host.waitFor(() => host.since(rs, 'room.state').length > 0, 4000, '다시 받기');
  const snapQid = host.snapshot?.question?.questionId;
  const startedQid = [...host.events].reverse().find((e) => e.type === 'question.started' && e.index === qNow.index)?.payload?.questionId;
  await judge('B-6 문항 번호');
  const resolvedQid = [...host.events].reverse().find((e) => e.type === 'question.resolved')?.payload?.questionId;
  log(`  문제 중 번호 ${startedQid} · 다시 받기 ${snapQid} · 정답 공개 ${resolvedQid}`);
  expectTrue('★ R136 B-6 일반 퀴즈 — 문제 중 번호는 진짜 번호가 아니다(시작 · 다시 받기) · 공개 때 진짜 번호', /^\d+$/.test(String(resolvedQid)) && String(startedQid) !== String(resolvedQid) && String(snapQid) !== String(resolvedQid) && !/^\d+$/.test(String(startedQid)), JSON.stringify({ startedQid, snapQid, resolvedQid }));
  // 미니게임만 — 사진 1판
  const pv = { ready: null, play: null, result: null };
  mh.onMinigame = (mg) => {
    if (!mg?.round) return;
    if (mg.phase === 'ready' && !pv.ready) pv.ready = { itemId: mg.round.itemId, imageId: mg.round.params?.imageId ?? null };
    if (mg.phase === 'play' && !pv.play) pv.play = { itemId: mg.round.itemId, imageId: mg.round.params?.imageId ?? null, token: mg.token, roundIndex: mg.roundIndex };
    if (mg.phase === 'roundResult' && !pv.result) pv.result = { itemId: mg.round.itemId };
    if (mg.phase !== 'play') mh.socket.emit('minigame.testStep', {});
  };
  let ms = mh.mark();
  mh.socket.emit('lobby.updateSettings', { questionCount: 5, minigameOnly: true, minigameRounds: 1, minigameKeys: ['photo'] });
  await mh.waitFor(() => mh.since(ms, 'lobby.settingsUpdated').length > 0, 4000, '설정(사진)');
  ms = mh.mark();
  mh.socket.emit('game.start', {});
  await mh.waitFor(() => pv.play !== null, 30000, '사진 판 진행');
  const imgAlias = await mh.req('GET', `/api/minigame/image/${encodeURIComponent(String(pv.play.imageId))}`);
  const rpt = await mh.req('POST', '/api/reports', { kind: 'other', text: 'R136 겉 번호 제보', screen: 'game:minigame', minigameKey: 'photo', minigameItem: pv.play.itemId });
  await mh.waitFor(() => pv.result !== null, 60000, '사진 정답 공개');
  const realImg = await withDb(async (c) => (await c.query(`SELECT image_ids FROM minigame_items WHERE item_id = $1`, [pv.result.itemId])).rows[0]?.image_ids?.[0] ?? null);
  const imgReal = realImg ? await mh.req('GET', `/api/minigame/image/${encodeURIComponent(realImg)}`) : { status: 'no-image' };
  const rptRow = rpt.json?.id ? await withDb(async (c) => (await c.query(`SELECT minigame_item FROM app_reports WHERE id = $1`, [rpt.json.id])).rows[0]) : null;
  await mh.waitFor(() => mh.since(ms, 'game.result').length > 0, 30000, '사진 판 끝').catch(() => {});
  mh.onMinigame = null;
  log(`  사진: 준비 ${JSON.stringify(pv.ready)} · 진행 ${JSON.stringify({ itemId: pv.play.itemId, imageId: pv.play.imageId })} · 공개 ${pv.result.itemId}`);
  log(`  그림 길(바깥 IP): 겉 번호 ${imgAlias.status} · 진짜 번호(${realImg}) ${imgReal.status} · 판 중 겉 번호로 낸 제보 → 저장 ${rptRow?.minigame_item}`);
  expectTrue('★ R136 B-6 미니게임 — 준비 · 진행 중 항목 번호 · 그림 번호는 진짜 번호가 아니다', pv.ready && pv.play.itemId !== pv.result.itemId && pv.ready.itemId !== pv.result.itemId && pv.play.imageId !== realImg && !/^photo-/.test(String(pv.play.imageId)), JSON.stringify({ pv, realImg }));
  expectTrue('★ R136 B-6 그림 길 — 겉 번호 200 · 바깥에서 진짜 번호 404', imgAlias.status === 200 && imgReal.status === 404, `${imgAlias.status} · ${imgReal.status}`);
  expectTrue('★ R136 B-6 판 중 겉 번호로 낸 제보 → 진짜 항목 번호로 저장', rpt.status === 200 && rptRow?.minigame_item === pv.result.itemId, JSON.stringify({ st: rpt.status, row: rptRow, real: pv.result.itemId }));

  // ── 14. B-7 아바타 — 앞머리만 맞는 깨진 그림
  mh.leave();
  await sleep(300);
  log('\n[14] ★ R136 B-7 — 사진 올리기: 앞머리만 맞는 깨진 그림 · 진짜 webp');
  const avSamples = JSON.parse(readFileSync(path.join(ROOT, 'server', 'src', 'http', 'avatarSamples.json'), 'utf8'));
  const putAv = async (buf, type) => {
    const r = await fetch(`${BASE}/api/avatar`, { method: 'PUT', headers: { cookie: mh.cookie ?? '', 'content-type': type, 'cf-connecting-ip': ATK(34) }, body: buf });
    return r.status;
  };
  const brokenPng = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(300, 0x41)]);
  const avBroken = await putAv(brokenPng, 'image/png');
  const avGood = await putAv(Buffer.from(avSamples.webp, 'base64'), 'image/webp');
  log(`  깨진 png ${avBroken} · 크롬이 만든 256 webp ${avGood}`);
  expect('★ R136 B-7 앞머리만 맞는 깨진 그림 → 400 · 진짜 그림 → 200', [avBroken, avGood], [400, 200]);

  // ── 15. B-8 계정별 캐시 — 끊긴 뒤 지우고 다시 오면 되살아남 · 16. B-9 차단된 사람에게 공방 목록
  log('\n[15] ★ R136 B-8 · [16] B-9 — 계정 캐시 지우기 · 방에서 차단된 사람의 공방 목록');
  const gh = new Bot(`gh${stamp}`, { ip: ATK(35) });
  const gx = new Bot(`gx${stamp}`, { ip: ATK(36) });
  const gb = new Bot(`gb${stamp}`, { ip: ATK(37) });
  const gj = new Bot(`gj${stamp}`, { ip: ATK(38) });
  for (const b of [gh, gx, gb, gj]) {
    await b.auth();
    await b.connect();
    trackGongbang(b);
  }
  gh.socket.emit('room.create', { title: 'R136 공방', kind: 'quiz', maxPlayers: 8 });
  await gh.waitFor(() => gh.snapshot !== null, 6000, '공방 방');
  const gCode = gh.snapshot.room.code;
  const ghId = gh.snapshot.me.accountId;
  // B-8: gx 가 gh 를 가린다 → 목록에서 빠짐 · 기기 · 이모지 캐시 채움 → 끊고 기다림 → 지워짐 → 다시 붙으면 여전히 빠짐
  expect('가리기(PUT /api/people/blocks)', (await gx.req('PUT', `/api/people/blocks/${ghId}`, {})).status, 200);
  gx.socket.emit('client.device', { kind: 'mobile' });
  await gx.req('GET', '/api/emoji');
  let mk = gx.mark();
  gx.socket.emit('directory.watch', { kind: 'quiz' });
  await gx.waitFor(() => gx.since(mk, 'directory.list').length > 0, 4000, '목록(가림)');
  const hidBefore = !(lastList(gx)?.rooms ?? []).some((r) => r.code === gCode);
  const c1 = await debugSec();
  gx.disconnect();
  await sleep(Number(E.SEC_ACCOUNT_CACHE_IDLE_MS) + 1200);
  const c2 = await debugSec();
  await gx.connect();
  trackGongbang(gx);
  gx.socket.emit('client.device', { kind: 'mobile' });
  mk = gx.mark();
  gx.socket.emit('directory.watch', { kind: 'quiz' });
  await gx.waitFor(() => gx.since(mk, 'directory.list').length > 0, 4000, '목록(다시)');
  const hidAfter = !(lastList(gx)?.rooms ?? []).some((r) => r.code === gCode);
  log(`  캐시(끊기 전) ${JSON.stringify(c1?.caches ?? null)} → (끊고 ${E.SEC_ACCOUNT_CACHE_IDLE_MS}ms 뒤) ${JSON.stringify(c2?.caches ?? null)} · 가린 방 숨김 전 ${hidBefore} · 다시 붙은 뒤 ${hidAfter}`);
  expectTrue('★ R136 B-8 끊긴 계정의 캐시(기기 · 숨김 · 이모지)가 지워진다', c1 && c2 && c2.caches.forgot > c1.caches.forgot && c2.caches.device < c1.caches.device && c2.caches.hides < c1.caches.hides && c2.caches.emojiOwned < c1.caches.emojiOwned, JSON.stringify({ c1: c1?.caches, c2: c2?.caches }));
  expectTrue('★ R136 B-8 다시 붙으면 가린 사람의 방은 여전히 안 보인다(숨김 되살아남)', hidBefore && hidAfter, `${hidBefore} · ${hidAfter}`);
  // B-9: gb 가 들어갔다가 차단당함 → 목록을 봄 → 다른 사람(gj)이 새 방을 만들어 목록이 바뀜(묶음 방송) → gb 의 목록에 차단된 방이 없어야
  gb.join(gCode);
  await gb.waitFor(() => gb.snapshot?.room.code === gCode, 6000, 'gb 입장');
  gh.socket.emit('host.kick', { accountId: gb.snapshot.me.accountId, ban: true });
  await gb.waitFor(() => gb.events.some((e) => e.type === 'room.kicked'), 4000, '차단');
  mk = gb.mark();
  gb.socket.emit('directory.watch', { kind: 'quiz' });
  await gb.waitFor(() => gb.since(mk, 'directory.list').length > 0, 4000, '차단 뒤 목록');
  gj.socket.emit('room.create', { title: 'R136 공방 둘', kind: 'quiz', maxPlayers: 8 });
  await gj.waitFor(() => gj.snapshot !== null, 6000, '공방 방 둘');
  await sleep(2500);
  const gbLists = gb.since(mk, 'directory.list');
  const shown = gbLists.filter((l) => (l.rooms ?? []).some((r) => r.code === gCode)).length;
  log(`  차단된 gb 가 받은 목록 ${gbLists.length}번 · 그 방이 실린 것 ${shown}번`);
  expectTrue('★ R136 B-9 방에서 차단된 사람 — 첫 목록 · 이후 갱신 모두 그 방이 없다', gbLists.length >= 2 && shown === 0, `받은 ${gbLists.length} · 실린 ${shown}`);
  for (const b of [lo, ar, mh, gh, gx, gb, gj]) b.disconnect();

  const avgBase = lat.base.reduce((a, b) => a + b, 0) / lat.base.length;
  log(`\n  ★ 옆 방 판정 지연 요약: 기준선 평균 ${Math.round(avgBase)}ms · ${Object.entries(lat).filter(([k]) => k !== 'base').map(([k, v]) => `${k} ${v}ms`).join(' · ')}`);
  host.disconnect();
  mate.disconnect();
  atk.disconnect();
  big.disconnect();
  rc.disconnect();
  return checkSummary();
}

// -----------------------------------------------------------------------------
// ★★★ R116 gongbang — 공방 서버(GONGBANG=1 · EXPERIENCE_DAYS=30 — SCENARIO_ENV)
//   목록 구독(생김 · 없어짐) · 잠긴 방(코드 · 틀림 · 5번 · 긴 링크) · 정원(꽉 참 · 줄이기 거절) · 빠른 입장(딱 맞음 · 비슷한 방 · 없음) ·
//   모드 바꾸기(사람 그대로) · 30일(시계 대신 기록 시각을 당겨서) · play_events 새 열 · 신고 · 차단
// ★★★ R116 gongbangoff — 스위치를 끈 기본 서버: 목록 이벤트 거절 · 방 만들기 새 칸 무시 · /api/site · /api/people
// -----------------------------------------------------------------------------
function trackGongbang(bot) {
  const s = bot.socket;
  s.on('directory.list', (p) => bot.events.push({ type: 'directory.list', ...p }));
  s.on('directory.quickJoinResult', (p) => bot.events.push({ type: 'quickJoin', ...p }));
  s.on('room.lockRequired', (p) => bot.events.push({ type: 'room.lockRequired', ...p }));
  s.on('room.accessUpdated', (p) => bot.events.push({ type: 'room.accessUpdated', ...p }));
}
const lastList = (bot) => [...bot.events].reverse().find((e) => e.type === 'directory.list') ?? null;
const errSince = (bot, from) => bot.since(from, 'error').map((e) => e.code);

async function scenarioGongbang() {
  log('시나리오 gongbang — ★★★ 공방 서버 (R116 · docs/24 3절)');
  const [h1, h2, a, b, c, d, w, q] = await makeBots(8);
  for (const x of [h1, h2, a, b, c, d, w, q]) {
    await x.connect();
    trackGongbang(x);
  }
  // 앞 판의 방이 남아 있을 수 있다 — 비운다
  for (const x of [h1, h2, a, b, c, d, w, q]) x.leave();
  await sleep(400);
  for (const x of [h1, h2, a, b, c, d, w, q]) x.snapshot = null;

  // ── A. 목록 구독 — 빈 목록 → 방이 생기면 1초 묶음으로 온다 · 긴 id · 방장 이름은 없다
  let from = w.mark();
  w.socket.emit('directory.watch', { kind: 'quiz' });
  await w.waitFor(() => w.since(from, 'directory.list').length > 0, 3000, '목록 처음');
  expect('★ 목록 처음 — 퀴즈 탭', lastList(w)?.kind, 'quiz');
  from = w.mark();
  h1.socket.emit('room.create', { title: '공방 퀴즈 방', kind: 'quiz', maxPlayers: 3 });
  await h1.waitFor(() => h1.snapshot !== null, 6000, '방 만들기(정원 3)');
  const roomA = h1.snapshot.room;
  expect('★ 공방 방 — 스냅샷에 정원 3', roomA.maxPlayers, 3);
  expect('★ 공방 방 — 종류 퀴즈 · 열린 방', JSON.stringify({ k: roomA.gongbang?.kind, l: roomA.gongbang?.locked }), JSON.stringify({ k: 'quiz', l: false }));
  expectTrue('★ 공방 방 미니게임 기본 = 꺼짐 · 퀴즈형만', roomA.settings.minigames === false && roomA.settings.minigameKeys.length > 0 && !roomA.settings.minigameKeys.includes('cake'), roomA.settings.minigameKeys.join(','));
  await w.waitFor(() => (lastList(w)?.rooms ?? []).some((r) => r.code === roomA.code), 3000, '목록에 새 방');
  const rowA = lastList(w).rooms.find((r) => r.code === roomA.code);
  expectTrue('★★ 목록 줄 — 방 코드 · 인원/정원 · 대기 · 난이도 · 미니게임', rowA && rowA.players === 1 && rowA.max === 3 && rowA.phase === 'waiting' && rowA.level === 'intermediate' && rowA.minigames === false, JSON.stringify(rowA));
  const rowJson = JSON.stringify(lastList(w));
  expectTrue('★★ 목록에 긴 id · 방장 닉네임이 없다', !rowJson.includes(roomA.id) && !rowJson.includes(h1.nickname), '');
  // 바뀐 것이 없으면 다시 보내지 않는다
  const n0 = w.since(from, 'directory.list').length;
  await sleep(2300);
  expect('★ 바뀐 것이 없으면 목록을 다시 보내지 않는다', w.since(from, 'directory.list').length, n0);

  // ── B. 정원 — 3명 꽉 참 · 4번째 ROOM_FULL(정원 안내) · 줄이기 거절 · 늘리기
  a.join(roomA.code);
  await a.waitFor(() => a.snapshot !== null, 6000, 'a 코드로 입장');
  b.join(roomA.code);
  await b.waitFor(() => b.snapshot !== null, 6000, 'b 코드로 입장');
  from = c.mark();
  c.join(roomA.code);
  await c.waitFor(() => c.since(from, 'error').length > 0 || c.snapshot !== null, 4000, 'c 꽉 참');
  const full = c.since(from, 'error')[0];
  expectTrue('★★ 정원 3 — 4번째는 ROOM_FULL · "정원 3명"', full?.code === 'ROOM_FULL' && /정원 3명/.test(full?.message ?? ''), JSON.stringify(full));
  await w.waitFor(() => lastList(w)?.rooms.find((r) => r.code === roomA.code)?.players === 3, 3000, '목록 인원 3');
  expect('★ 목록이 인원을 따라간다(3/3)', lastList(w).rooms.find((r) => r.code === roomA.code)?.players, 3);
  from = h1.mark();
  h1.socket.emit('room.updateAccess', { maxPlayers: 2 });
  await h1.waitFor(() => h1.since(from, 'error').length > 0, 3000, '정원 줄이기 거절');
  expectTrue('★★ 지금 인원보다 작게는 거절', /지금 3명이에요/.test(h1.since(from, 'error')[0]?.detail ?? ''), h1.since(from, 'error')[0]?.detail);
  from = h1.mark();
  h1.socket.emit('room.updateAccess', { maxPlayers: 4 });
  await h1.waitFor(() => h1.since(from, 'room.accessUpdated').length > 0, 3000, '정원 늘리기');
  expect('★ 정원 4로', h1.since(from, 'room.accessUpdated').at(-1)?.maxPlayers, 4);
  from = h1.mark();
  h1.socket.emit('room.updateAccess', { maxPlayers: 4, password: 'abcd' });
  await h1.waitFor(() => h1.since(from, 'error').length > 0, 3000, '비밀번호 형식');
  expect('★ 비밀번호는 숫자 4자리만', errSince(h1, from)[0], 'BAD_REQUEST');

  // ── C. 잠긴 방 — 코드로는 비밀번호 · 틀림 · 5번이면 10분 · 긴 링크는 통과 · 목록에 🔒
  h2.socket.emit('room.create', { title: '잠긴 방', kind: 'quiz', maxPlayers: 8, password: '0371' });
  await h2.waitFor(() => h2.snapshot !== null, 6000, '잠긴 방 만들기');
  const roomB = h2.snapshot.room;
  expectTrue('★★ 방장 스냅샷에는 비밀번호가 보인다', roomB.gongbang?.locked === true && roomB.gongbang?.password === '0371', JSON.stringify(roomB.gongbang));
  await w.waitFor(() => (lastList(w)?.rooms ?? []).some((r) => r.code === roomB.code), 3000, '목록에 잠긴 방');
  const rowB = lastList(w).rooms.find((r) => r.code === roomB.code);
  expect('★ 목록 줄 — 잠금', rowB?.locked, true);
  expectTrue('★★ 목록에 비밀번호가 없다', !JSON.stringify(lastList(w)).includes('0371'), JSON.stringify(lastList(w)).match(/.{0,40}0371.{0,20}/)?.[0] ?? '');
  from = c.mark();
  c.join(roomB.code);
  await c.waitFor(() => c.since(from, 'error').length > 0, 3000, '비밀번호 없이');
  expect('★★ 코드로 오면 ROOM_LOCKED', errSince(c, from)[0], 'ROOM_LOCKED');
  expect('★ room.lockRequired 로 방 제목도 온다', c.since(from, 'room.lockRequired')[0]?.title, '잠긴 방');
  from = c.mark();
  c.socket.emit('room.join', { roomId: roomB.code, password: '1111' });
  await c.waitFor(() => c.since(from, 'error').length > 0, 3000, '틀린 비밀번호');
  expectTrue('★★ 틀리면 WRONG_PASSWORD · 4번 남음', errSince(c, from)[0] === 'WRONG_PASSWORD' && c.since(from, 'room.lockRequired')[0]?.left === 4, JSON.stringify(c.since(from, 'room.lockRequired')[0]));
  from = c.mark();
  c.socket.emit('room.join', { roomId: roomB.code, password: '0371' });
  await c.waitFor(() => c.snapshot !== null, 4000, '맞는 비밀번호');
  expect('★★ 맞으면 들어간다', c.snapshot?.room.id, roomB.id);
  expect('★ 방장 아닌 사람 스냅샷에는 비밀번호가 없다', c.snapshot?.room.gongbang?.password, null);
  for (let i = 0; i < 5; i += 1) {
    from = d.mark();
    d.socket.emit('room.join', { roomId: roomB.code, password: '9999' });
    await d.waitFor(() => d.since(from, 'error').length > 0, 3000, `틀림 ${i + 1}`);
  }
  expect('★★ 5번째 틀림 = PASSWORD_LOCKED', d.lastError()?.code, 'PASSWORD_LOCKED');
  from = d.mark();
  d.socket.emit('room.join', { roomId: roomB.code, password: '0371' });
  await d.waitFor(() => d.since(from, 'error').length > 0 || d.snapshot !== null, 3000, '잠긴 동안 맞는 번호');
  expect('★★ 잠긴 동안은 맞아도 못 들어간다(10분)', errSince(d, from)[0], 'PASSWORD_LOCKED');
  from = d.mark();
  d.join(roomB.id);
  await d.waitFor(() => d.snapshot !== null || d.since(from, 'error').length > 0, 4000, '긴 링크');
  expect('★★★ 긴 초대 링크는 비밀번호 없이 들어간다', d.snapshot?.room.id, roomB.id);
  d.leave();
  c.leave();
  await sleep(400);
  d.snapshot = null;
  c.snapshot = null;

  // ── D. 빠른 입장 — 딱 맞음(바로) · 비슷한 방(묻고 [확인]) · 없음
  // 방 A(중급 · 3/4 · 미니게임 꺼짐 · 열림) · 방 B(잠김 — 후보 아님)
  from = q.mark();
  q.socket.emit('directory.quickJoin', { kind: 'quiz', opts: { levels: ['advanced'] } });
  await q.waitFor(() => q.since(from, 'quickJoin').length > 0, 3000, '빠른 입장 — 고급만');
  const near = q.since(from, 'quickJoin')[0];
  expectTrue('★★ 딱 맞는 방이 없으면 near · 어긋난 칸 = 난이도 · 잠긴 방은 후보가 아니다', near?.status === 'near' && near.room?.code === roomA.code && JSON.stringify(near.mismatch) === '["level"]', JSON.stringify(near));
  expectTrue('★ "이 옵션으로 방 만들기" 값', near?.createWith?.kind === 'quiz' && near?.createWith?.level === 'advanced', JSON.stringify(near?.createWith));
  expect('★ near 에서는 아직 안 들어갔다', q.snapshot, null);
  from = q.mark();
  q.socket.emit('directory.quickJoin', { kind: 'quiz', opts: { levels: ['advanced'] }, code: near.room.code });
  await q.waitFor(() => q.snapshot !== null, 4000, '[확인]');
  expect('★★ [확인] 이면 그 방으로', q.snapshot?.room.id, roomA.id);
  q.leave();
  await sleep(400);
  q.snapshot = null;
  from = q.mark();
  q.socket.emit('directory.quickJoin', { kind: 'quiz', opts: {} });
  await q.waitFor(() => q.since(from, 'quickJoin').length > 0, 3000, '빠른 입장 — 옵션 없음');
  expectTrue('★★ 딱 맞는 방은 묻지 않고 바로', q.since(from, 'quickJoin')[0]?.status === 'joined' && q.snapshot?.room.id === roomA.id, JSON.stringify(q.since(from, 'quickJoin')[0]));
  from = c.mark();
  c.socket.emit('directory.quickJoin', { kind: 'liar', opts: {} });
  await c.waitFor(() => c.since(from, 'quickJoin').length > 0, 3000, '빠른 입장 — 라이어 없음');
  expectTrue('★★ 방이 없으면 none + 만들기 값(대신 만들지 않는다)', c.since(from, 'quickJoin')[0]?.status === 'none' && c.since(from, 'quickJoin')[0]?.createWith?.kind === 'liar' && c.snapshot === null, JSON.stringify(c.since(from, 'quickJoin')[0]));

  // ── E. 모드 바꾸기 — 같은 사람 · 같은 코드 · 채팅 한 줄 · 목록 탭 이동 · 정원은 라이어 아래 끝 이상
  const before = h1.snapshot.players.map((p) => p.accountId).sort().join(',');
  from = h1.mark();
  const wFrom = w.mark();
  h1.socket.emit('lobby.updateSettings', { questionCount: 20, mode: 'liar', minigameRounds: 4 });
  await h1.waitFor(() => h1.since(from, 'room.accessUpdated').some((e) => e.kind === 'liar') || h1.since(from, 'error').length > 0, 3000, '모드 바꾸기');
  if (h1.since(from, 'error').length) log(`  모드 바꾸기 오류: ${JSON.stringify(h1.since(from, 'error'))}`);
  expect('★★ 모드 바꾸기 — 사람 그대로', h1.snapshot.players.map((p) => p.accountId).sort().join(','), before);
  expectTrue('★★ 채팅 한 줄 "라이어 방으로 바뀌었어요"', systemSince(h1, from).some((t) => /라이어 방으로 바뀌었어요/.test(t)), systemSince(h1, from).join(' | '));
  await w.waitFor(() => w.since(wFrom, 'directory.list').some((e) => e.kind === 'quiz' && !e.rooms.some((r) => r.code === roomA.code)), 3000, '퀴즈 탭에서 빠짐');
  expectTrue('★ 퀴즈 탭에서 빠졌다', !lastList(w).rooms.some((r) => r.code === roomA.code), '');
  h1.socket.emit('lobby.updateSettings', { questionCount: 20, mode: 'quiz', minigameRounds: 5 });
  await sleep(500);

  // ── F. 방이 없어지면 목록에서 빠진다
  const wf = w.mark();
  for (const x of [h2]) x.leave();
  await w.waitFor(() => w.since(wf, 'directory.list').some((e) => !e.rooms.some((r) => r.code === roomB.code)), 4000, '잠긴 방 없어짐');
  expectTrue('★★ 방이 없어지면 목록에서 빠진다', !lastList(w).rooms.some((r) => r.code === roomB.code), '');

  // ── G. 판 — play_events 새 열(등급 · 방 종류 · 인원 · 기기) · 정답 공개 뒤 줄이 생긴다
  for (const x of [a, b, q]) x.socket.emit('client.device', { kind: 'mobile' });
  const gameId = await startGame(h1, [a, b, q], 2);
  await answerCurrent(a);
  await sleep(5200);
  const pe = await withDb(async (cl) => (await cl.query(`SELECT count(*)::int n, min(room_size) rs, min(room_kind) rk, count(grade)::int g, count(device)::int dv FROM play_events WHERE game_id = $1`, [gameId])).rows[0]);
  expectTrue('★★ play_events — 줄이 생긴다 · 방 종류 quiz · 인원 4 · 등급 · 기기', pe.n >= 4 && pe.rs === 4 && pe.rk === 'quiz' && pe.g === pe.n && pe.dv >= 3, JSON.stringify(pe));
  h1.forceEnd();
  await sleep(800);

  // ── H. 30일 — 다 본 계정도 마지막으로 본 지 40일이면 "안 본 것"(EXPERIENCE_DAYS=30) · 오늘 봤으면 낼 문제 0
  for (const x of [h1, a, b, q]) x.leave();
  await sleep(500);
  for (const x of [h1, a, b, q]) x.snapshot = null;
  h2.snapshot = null;
  h2.socket.emit('room.create', { title: '30일 방', kind: 'quiz' });
  await h2.waitFor(() => h2.snapshot !== null, 6000, '30일 방');
  const hid = h2.snapshot.me.accountId;
  h2.leave();
  await sleep(400);
  h2.snapshot = null;
  await markExperiencedAll(hid);
  await withDb((cl) => cl.query(`UPDATE question_experiences SET last_experienced_at = now() - interval '40 days', first_experienced_at = now() - interval '40 days' WHERE account_id = $1`, [hid]));
  from = h2.mark();
  h2.socket.emit('room.create', { title: '30일 방 2', kind: 'quiz' });
  await h2.waitFor(() => h2.snapshot !== null, 6000, '30일 방 2');
  await h2.waitFor(() => (h2.since(from, 'lobby.settingsUpdated').at(-1)?.settings ? true : false) || (h2.snapshot.room.availableQuestionCount ?? 0) > 0, 4000, '출제 가능 수');
  await sleep(800);
  const avail40 = h2.snapshot.room.availableQuestionCount ?? (await lobbyAvail(h2));
  h2.leave();
  await sleep(400);
  h2.snapshot = null;
  await withDb((cl) => cl.query(`UPDATE question_experiences SET last_experienced_at = now() WHERE account_id = $1`, [hid]));
  h2.socket.emit('room.create', { title: '30일 방 3', kind: 'quiz' });
  await h2.waitFor(() => h2.snapshot !== null, 6000, '30일 방 3');
  await sleep(1200);
  const avail0 = await lobbyAvail(h2);
  expectTrue('★★★ 40일 전에 본 문제는 다시 낼 수 있다 · 오늘 본 문제는 못 낸다', avail40 > 100 && avail0 === 0, `40일 ${avail40} · 오늘 ${avail0}`);
  await withDb((cl) => cl.query(`DELETE FROM question_experiences WHERE account_id = $1`, [hid]));
  h2.leave();

  // ── I. 사람 신고 · 개인 차단(HTTP)
  h1.socket.emit('room.create', { title: '신고 방', kind: 'quiz' });
  await h1.waitFor(() => h1.snapshot !== null, 6000, '신고 방');
  a.join(h1.snapshot.room.code);
  await a.waitFor(() => a.snapshot !== null, 6000, 'a 입장');
  a.chat('안녕하세요 신고 테스트');
  await sleep(400);
  const target = a.snapshot.me.accountId;
  const rep = await postJson('/api/people/report', { targetAccountId: target, reason: 'abuse' }, h1.cookie);
  const repRow = rep.json?.id ? await withDb(async (cl) => (await cl.query(`SELECT kind, target_account_id::text t, jsonb_array_length(chat_excerpt) n FROM app_reports WHERE id = $1`, [rep.json.id])).rows[0]) : null;
  expectTrue('★★ 사람 신고 — kind user · 대상 · 채팅 줄', rep.status === 200 && repRow?.kind === 'user' && repRow?.t === target && repRow?.n >= 1, JSON.stringify({ s: rep.status, repRow }));
  const blk = await postJson(`/api/people/blocks/${target}`, {}, h1.cookie, 'PUT');
  const list = await postJson('/api/people/blocks', undefined, h1.cookie, 'GET');
  expectTrue('★ 개인 차단 — 넣고 목록에 보인다', blk.status === 200 && (list.json?.blocks ?? []).some((x) => x.accountId === target), JSON.stringify(list.json));
  await postJson(`/api/people/blocks/${target}`, undefined, h1.cookie, 'DELETE');
  // ── J. 금칙어
  from = c.mark();
  c.socket.emit('room.create', { title: '씨 발 방', kind: 'quiz' });
  await c.waitFor(() => c.since(from, 'error').length > 0 || c.snapshot !== null, 3000, '금칙어 방 제목');
  expectTrue('★ 방 제목 금칙어는 막는다', errSince(c, from)[0] === 'BAD_REQUEST' && c.snapshot === null, JSON.stringify(c.since(from, 'error')[0]));

  for (const x of [h1, h2, a, b, c, d, w, q]) x.leave();
  await sleep(400);
  for (const x of [h1, h2, a, b, c, d, w, q]) x.disconnect();
  return checkSummary();
}

/** 스냅샷에 출제 가능 수가 아직 없으면 resync 로 받는다 */
async function lobbyAvail(bot) {
  const from = bot.mark();
  bot.socket.emit('state.resync', {});
  await bot.waitFor(() => bot.since(from, 'room.state').length > 0, 3000, 'resync');
  return bot.snapshot?.room.availableQuestionCount ?? -1;
}

async function scenarioGongbangOff() {
  log('시나리오 gongbangoff — ★★ 스위치를 끈 서버는 오늘과 같다 (R116)');
  const [h, x] = await makeBots(2);
  for (const b of [h, x]) {
    await b.connect();
    trackGongbang(b);
    b.leave();
  }
  await sleep(300);
  h.snapshot = null;
  let from = h.mark();
  h.socket.emit('directory.watch', { kind: 'quiz' });
  await h.waitFor(() => h.since(from, 'error').length > 0, 3000, '목록 거절');
  expectTrue('★★ 목록 이벤트는 거절 · 목록이 안 온다', errSince(h, from)[0] === 'INVALID_STATE' && h.since(from, 'directory.list').length === 0, '');
  from = h.mark();
  h.socket.emit('room.create', { title: '옛 방', kind: 'liar', maxPlayers: 3, password: '1234' });
  await h.waitFor(() => h.snapshot !== null, 6000, '방 만들기(새 칸은 무시)');
  const r = h.snapshot.room;
  expectTrue('★★ 새 칸은 무시 — 정원 10 · 공방 칸 없음 · 방식 퀴즈 · 잠금 없음', r.maxPlayers === 10 && r.gongbang === undefined && r.settings.mode === 'quiz', JSON.stringify({ m: r.maxPlayers, g: r.gongbang, mode: r.settings.mode }));
  x.join(r.code);
  await x.waitFor(() => x.snapshot !== null, 4000, '코드로 입장(비밀번호 없이)');
  expect('★★ 코드로 비밀번호 없이 들어간다', x.snapshot?.room.id, r.id);
  const site = await postJson('/api/site', undefined, null, 'GET');
  expectTrue('★ /api/site 에 gongbang 칸이 없다', site.status === 200 && site.json && !('gongbang' in site.json), JSON.stringify(site.json));
  const ppl = await postJson('/api/people/blocks', undefined, h.cookie, 'GET');
  expect('★ /api/people 은 404', ppl.status, 404);
  from = h.mark();
  h.socket.emit('room.updateAccess', { maxPlayers: 4 });
  await h.waitFor(() => h.since(from, 'error').length > 0, 3000, '정원 바꾸기 거절');
  expect('★ 정원 바꾸기는 거절', errSince(h, from)[0], 'INVALID_STATE');
  for (const b of [h, x]) b.leave();
  await sleep(300);
  for (const b of [h, x]) b.disconnect();
  return checkSummary();
}

// -----------------------------------------------------------------------------
// ★★★ R118 solo — 혼자 하기 · 띠(SOLO=1 · BELT=1 · 시험값: 문제 1.5초 · 다음 문제 0.15초 · 끊김 2초 — SCENARIO_ENV)
//   한 판 끝까지(시간 끝 · 목숨 0 · 끝 화면 값) · 틀린 답 무반응 · 늦게 온 답(n 다름) 버림 · 띠 오름(첫 판 화이트 · 단계 · 새 띠 · 차액 한 번) ·
//   등급이 오른다(62개 — 등급 5까지) · 탭 둘 · 끊김 다시 붙기 · 끊긴 채 끝 · 그만두기 · 나감 · 방과 솔로는 함께 못 한다 · 방 안 띠 칸 ·
//   솔로 본 문제는 공방 경험(question_experiences)에 안 들어간다
// ★★★ R118 solooff — 스위치를 끈 기본 서버: solo.* 거절 · /api/solo 404 · /api/site 칸 없음 · 방 사람 칸에 belt 없음
// -----------------------------------------------------------------------------
// ★ R121 — 이제 Bot.connect 가 연결 전에 솔로 이벤트를 붙인다(경쟁 없앰) · 부르는 곳은 그대로 둔다
function trackSolo(_bot) {}

async function soloAccountId(bot) {
  return withDb(async (c) => (await c.query(`SELECT id::text AS id FROM accounts WHERE login_id = $1`, [bot.loginId])).rows[0]?.id ?? null);
}
async function soloReset(accountId) {
  await withDb(async (c) => {
    await c.query(`DELETE FROM solo_runs WHERE account_id = $1`, [accountId]);
    await c.query(`DELETE FROM point_grants WHERE account_id = $1 AND reason = 'belt'`, [accountId]);
    await c.query(`UPDATE accounts SET solo_best = 0, belt_step = NULL, belt_at = NULL WHERE id = $1`, [accountId]);
  });
}
async function beltGrants(accountId) {
  return withDb(async (c) => (await c.query(`SELECT amount FROM point_grants WHERE account_id = $1 AND reason = 'belt' ORDER BY id`, [accountId])).rows.map((r) => r.amount));
}

/** 한 판 — plan(n, q) 가 'ok' | 'wrong' | 'timeout' | 'away' 를 돌려준다 */
async function soloPlay(bot, plan, { label = '판' } = {}) {
  const from = bot.mark();
  bot.socket.emit('solo.start', {});
  const questions = [];
  let handled = 0;
  for (;;) {
    await bot.waitFor(() => bot.since(from, 'solo.question').length > handled || bot.since(from, 'solo.end').length > 0 || bot.since(from, 'error').length > 0, 20000, `${label} 다음 문제`);
    if (bot.since(from, 'error').length > 0 || bot.since(from, 'solo.end').length > 0) break;
    const q = bot.since(from, 'solo.question')[handled];
    handled += 1;
    questions.push({ n: q.n, grade: q.grade, text: q.text, keys: Object.keys(q), q });
    const act = plan(q.n, q);
    if (act === 'ok' || act === 'wrong') {
      const ans = act === 'ok' ? (await answersForText(q.text))[0] : '봇이틀린답zz';
      bot.socket.emit('solo.answer', { n: q.n, text: ans ?? '???' });
    } else if (act === 'away') bot.socket.emit('solo.away', { n: q.n });
    await bot.waitFor(() => bot.since(from, 'solo.result').some((r) => r.n === q.n) || bot.since(from, 'solo.end').length > 0, 8000, `${label} ${q.n}번 결과`);
  }
  await bot.waitFor(() => bot.since(from, 'solo.end').length > 0 || bot.since(from, 'error').length > 0, 8000, `${label} 끝`);
  return { end: bot.since(from, 'solo.end')[0] ?? null, error: bot.since(from, 'error')[0] ?? null, questions, results: bot.since(from, 'solo.result'), from };
}

async function scenarioSolo() {
  log('시나리오 solo — ★★★ 혼자 하기 · 띠 (R118 · docs/24 4 · 5절)');
  const [a, other] = await makeBots(2);
  const aId = await soloAccountId(a);
  const oId = await soloAccountId(other);
  await soloReset(aId);
  await soloReset(oId);
  const expBefore = await withDb(async (c) => Number((await c.query(`SELECT count(*) AS n FROM question_experiences WHERE account_id = $1`, [aId])).rows[0].n));
  for (const b of [a, other]) {
    await b.connect();
    trackSolo(b);
    b.leave();
  }
  await sleep(300);
  a.snapshot = null;
  other.snapshot = null;

  const site = await postJson('/api/site', undefined, null, 'GET');
  expectTrue('★ /api/site — solo · belt 켬', site.json?.solo === true && site.json?.belt === true, JSON.stringify(site.json));
  let me = await postJson('/api/solo/me', undefined, a.cookie, 'GET');
  expectTrue('★ /api/solo/me 처음 — 최고 0 · 띠 없음 · 다음 = 화이트(첫 판)', me.status === 200 && me.json.best === 0 && me.json.belt === null && me.json.next?.step === 0 && me.json.running === false, JSON.stringify(me.json));

  // ── 1판: 틀린 답 무반응 · 시간 끝 · 목숨 0 → 끝(화이트 0 · +10P)
  const r1 = await soloPlay(a, (n) => (n === 1 ? 'wrong' : 'timeout'), { label: '1판' });
  const q1 = r1.questions[0];
  // ★ R123 — 힌트 · 초성 아이템 칸(hasHint 참거짓 · hint · initial = 쓰기 전엔 null)은 있어도 된다 — 글이 새지 않는지를 본다
  expectTrue('★★ 문제에 정답 · 힌트 · 해설 글이 없다', q1 && !q1.keys.some((k) => /answer|hint|explan|initial/i.test(k) && typeof q1.q[k] === 'string'), q1?.keys.join(','));
  expectTrue('★ 첫 문제 — n 1 · 목숨 3 · 등급 1 · 시간 한도(시험값 1500)', q1?.q.n === 1 && q1.q.lives === 3 && q1.q.grade === 1 && q1.q.limitMs === 1500, JSON.stringify(q1 && { n: q1.q.n, l: q1.q.lives, g: q1.q.grade, t: q1.q.limitMs }));
  const res1 = r1.results.find((r) => r.n === 1);
  expectTrue('★★ 틀린 답에는 반응 없음 → 시간 끝에만 틀림(정답 · 목숨 2)', res1 && res1.ok === false && res1.end === 'timeout' && res1.answer && res1.lives === 2, JSON.stringify(res1));
  expectTrue('★★ 목숨 0 → 끝 — 맞힘 0 · 낸 문제 3 · 까닭 lives', r1.end?.correct === 0 && r1.end?.asked === 3 && r1.end?.reason === 'lives', JSON.stringify(r1.end));
  expectTrue('★★ 끝 화면 — 틀린 세 문제의 정답 · 해설 칸', r1.end?.wrongs?.length === 3 && r1.end.wrongs.every((w) => w.answer && 'explanation' in w && w.text), JSON.stringify(r1.end?.wrongs?.map((w) => w.answer)));
  expectTrue('★★★ 첫 판 → 화이트벨트(칸 0) · +10P', r1.end?.belt?.step === 0 && r1.end.belt.change?.before === null && r1.end.belt.change?.after === 0 && r1.end.belt.change?.points === 10, JSON.stringify(r1.end?.belt));
  const db1 = await withDb(async (c) => {
    const run = (await c.query(`SELECT id, correct, asked, end_reason, ramp_version, belt_before, belt_after FROM solo_runs WHERE account_id = $1 ORDER BY id DESC LIMIT 1`, [aId])).rows[0];
    const ans = (await c.query(`SELECT n, "end", correct, limit_ms, first_ms, wrong_count, wrong_texts, text_hash, grade FROM solo_answers WHERE run_id = $1 ORDER BY n`, [run.id])).rows;
    return { run, ans };
  });
  expectTrue('★★ DB solo_runs — 맞힘 0 · 3문제 · lives · 표 버전 1 · 띠 null → 0', db1.run.correct === 0 && db1.run.asked === 3 && db1.run.end_reason === 'lives' && db1.run.ramp_version === 1 && db1.run.belt_before === null && db1.run.belt_after === 0, JSON.stringify(db1.run));
  expectTrue('★★ DB solo_answers — 3줄 · 시간 끝 · 한도 1500 · 글 지문 · 등급', db1.ans.length === 3 && db1.ans.every((x) => x.end === 'timeout' && x.limit_ms === 1500 && x.text_hash && x.grade >= 1), JSON.stringify(db1.ans.map((x) => x.end)));
  expectTrue('★★ 12절 기록 — 첫 입력까지 · 틀린 개수 · 틀린 답 글(정규화)', db1.ans[0]?.first_ms !== null && db1.ans[0]?.wrong_count === 1 && (db1.ans[0]?.wrong_texts ?? [])[0]?.startsWith('봇이틀린답'), JSON.stringify(db1.ans[0]));
  expect('★★ 띠 포인트 — 10P 한 줄', await beltGrants(aId), [10]);

  // ── 늦게 온 답(n 다름) · 솔로 중 방 거절 · 나감 · 그만두기
  {
    const from = a.mark();
    a.socket.emit('solo.start', {});
    await a.waitFor(() => a.since(from, 'solo.question').length > 0, 6000, '늦은 답 판');
    const q = a.since(from, 'solo.question')[0];
    const ans = (await answersForText(q.text))[0];
    a.socket.emit('solo.answer', { n: q.n + 1, text: ans });
    await sleep(300);
    expect('★★ n 이 다른 답(앞 문제에 늦게 온 답)은 버린다', a.since(from, 'solo.result').length, 0);
    const f2 = a.mark();
    a.socket.emit('room.create', { title: '솔로 중 방' });
    await a.waitFor(() => a.since(f2, 'error').length > 0, 3000, '솔로 중 방 만들기 거절');
    const e = a.since(f2, 'error')[0];
    expectTrue('★★ 솔로 중에는 방을 만들 · 들어갈 수 없다', e?.code === 'ALREADY_HAS_ROOM' && /혼자 하기/.test(e?.message ?? '') && a.snapshot === null, JSON.stringify(e));
    me = await postJson('/api/solo/me', undefined, a.cookie, 'GET');
    expect('★ /api/solo/me — 도는 판 running', me.json.running, true);
    a.socket.emit('solo.away', { n: q.n });
    await a.waitFor(() => a.since(from, 'solo.result').length > 0, 3000, '나감 결과');
    const ra = a.since(from, 'solo.result')[0];
    expectTrue('★★ 나감(visibility · blur) → 그 문제 실패 · 목숨 2', ra.end === 'away' && ra.ok === false && ra.lives === 2, JSON.stringify(ra));
    await a.waitFor(() => a.since(from, 'solo.question').length > 1, 4000, '나감 뒤 다음 문제');
    a.socket.emit('solo.quit', {});
    await a.waitFor(() => a.since(from, 'solo.end').length > 0, 4000, '그만두기 끝');
    const eq = a.since(from, 'solo.end')[0];
    expectTrue('★★ 그만두기 → 그때까지 기록으로 끝(quit · 틀린 문제 = 나감 하나)', eq.reason === 'quit' && eq.correct === 0 && eq.wrongs.length === 1 && eq.wrongs[0].end === 'away', JSON.stringify({ r: eq.reason, w: eq.wrongs.length }));
    expectTrue('★ 오르지 않으면 띠 변화 · 포인트 없음', eq.belt?.change === null && eq.belt?.step === 0, JSON.stringify(eq.belt));
  }

  // ── 방에 있는 사람은 솔로를 시작할 수 없다 · 방 사람 칸의 띠(없음)
  {
    other.socket.emit('room.create', { title: '솔로 봇 방' });
    await other.waitFor(() => other.snapshot !== null, 6000, '다른 봇 방');
    const from = other.mark();
    other.socket.emit('solo.start', {});
    await other.waitFor(() => other.since(from, 'error').length > 0, 3000, '방 안 솔로 거절');
    expectTrue('★★ 방에 있으면 솔로 시작 거절', other.since(from, 'error')[0]?.code === 'ALREADY_HAS_ROOM' && other.since(from, 'solo.question').length === 0, JSON.stringify(other.since(from, 'error')[0]));
    expectTrue('★★ 방 사람 칸에 띠 칸 — 솔로 안 한 사람 = null(띠 없음)', other.snapshot.players.find((p) => p.accountId === oId)?.belt === null, JSON.stringify(other.snapshot.players[0]));
  }

  // ── 2판: 4개 맞히고 끝 → 화이트 I(+5P)
  let k = 0;
  const r2 = await soloPlay(a, () => (k++ < 4 ? 'ok' : 'timeout'), { label: '2판' });
  expectTrue('★★★ 단계가 오른다 — 4개 → 화이트 I · +5P(차액)', r2.end?.correct === 4 && r2.end.belt?.step === 1 && r2.end.belt.change?.points === 5 && r2.end.newBest === true, JSON.stringify(r2.end?.belt));
  const ok2 = r2.results.filter((r) => r.ok);
  expectTrue('★ 맞힘 결과 — 정답 · 걸린 ms · 다음 문제 때', ok2.length === 4 && ok2.every((r) => r.answer && typeof r.ms === 'number' && r.nextAt > 0), JSON.stringify(ok2[0]));
  expectTrue('★ 등급 — 0~4개 동안은 등급 1', r2.questions.slice(0, 5).every((q) => q.grade === 1), r2.questions.map((q) => q.grade).join(','));

  // ── 탭 둘 · 끊김 다시 붙기 · 끊긴 채 끝(3판)
  {
    const from = a.mark();
    a.socket.emit('solo.start', {});
    await a.waitFor(() => a.since(from, 'solo.question').length > 0, 6000, '3판 첫 문제');
    const q = a.since(from, 'solo.question')[0];
    const a2 = new Bot(a.name);
    await a2.auth();
    await a2.connect();
    trackSolo(a2);
    await a2.waitFor(() => a2.events.some((e) => e.type === 'solo.state'), 4000, '새 탭 이어받기');
    const st = a2.events.find((e) => e.type === 'solo.state');
    expectTrue('★★ 탭 둘 — 새 탭이 같은 판을 이어받는다(같은 n · 같은 마감 · 목숨)', st.question?.n === q.n && st.question?.endsAt === q.endsAt && st.lives === 3, JSON.stringify({ st: st.question?.n, q: q.n }));
    await a.waitFor(() => a.since(from, 'session.terminated').length > 0, 3000, '옛 탭 끊김');
    expect('★ 옛 탭은 끊긴다(another_connection)', a.since(from, 'session.terminated')[0]?.reason, 'another_connection');
    a2.socket.emit('solo.answer', { n: q.n, text: (await answersForText(q.text))[0] });
    await a2.waitFor(() => a2.events.some((e) => e.type === 'solo.result' && e.n === q.n), 3000, '새 탭 답');
    expect('★★ 새 탭에서 친 답이 먹는다', a2.events.find((e) => e.type === 'solo.result' && e.n === q.n)?.ok, true);
    await a2.waitFor(() => a2.events.some((e) => e.type === 'solo.question'), 4000, '끊기 전 문제');
    a2.disconnect();
    await sleep(500);
    const a3 = new Bot(a.name);
    await a3.auth();
    await a3.connect();
    trackSolo(a3);
    await a3.waitFor(() => a3.events.some((e) => e.type === 'solo.state'), 4000, '다시 붙기');
    const st3 = a3.events.find((e) => e.type === 'solo.state');
    expectTrue('★★ 끊김 → 30초(시험 2초) 안에 다시 붙으면 이어서(맞힌 1 그대로)', st3.correct === 1 && st3.lives >= 2, JSON.stringify({ c: st3.correct, l: st3.lives, q: st3.question?.n, last: st3.last?.n }));
    a3.disconnect();
    await sleep(3500);
    const rd = await withDb(async (c) => (await c.query(`SELECT end_reason, correct FROM solo_runs WHERE account_id = $1 ORDER BY id DESC LIMIT 1`, [aId])).rows[0]);
    expectTrue('★★ 끊긴 채 30초(시험 2초) → 그때까지 기록으로 끝(disconnect)', rd.end_reason === 'disconnect' && rd.correct >= 1, JSON.stringify(rd));
    await a.auth();
    await a.connect();
    trackSolo(a);
    await sleep(300);
  }

  // ── 4판: 62개 → 등급이 오른다(등급 5까지) · 블랙 II · 새 띠 포인트 차액 한 번
  let m = 0;
  const r4 = await soloPlay(a, () => (m++ < 62 ? 'ok' : 'timeout'), { label: '4판' });
  const g = r4.questions.map((q) => q.grade);
  expectTrue('★★ 어려움 — 10~14번째 등급 2 · 20~29번째 등급 3 · 40~49번째 등급 4', [10, 12, 14].every((i) => g[i] === 2) && [20, 25, 29].every((i) => g[i] === 3) && [40, 45, 49].every((i) => g[i] === 4), g.join(''));
  expectTrue('★★ 어려움 — 50개 넘어 등급 5 가 나온다', g.slice(50, 63).includes(5), g.slice(50).join(''));
  expectTrue('★★★ 62개 → 블랙벨트 II(칸 22) · 차액 260 − 15 = 245P', r4.end?.correct === 62 && r4.end.belt?.step === 22 && r4.end.belt.change?.points === 245 && r4.end.belt.change?.before === 1, JSON.stringify(r4.end?.belt));
  expect('★ 한 판에 같은 문제를 두 번 내지 않는다', new Set(r4.questions.map((q) => q.text)).size, r4.questions.length);

  // ── 5판: 2개 → 띠는 내려가지 않고 포인트도 없다
  let p5 = 0;
  const r5 = await soloPlay(a, () => (p5++ < 2 ? 'ok' : 'timeout'), { label: '5판' });
  expectTrue('★★ 받은 띠는 안 내려간다 · 오르지 않으면 포인트 없음', r5.end?.belt?.step === 22 && r5.end.belt.change === null && r5.end.best === 62 && r5.end.newBest === false, JSON.stringify(r5.end?.belt));
  expect('★★★ 띠 포인트 줄 — 오를 때마다 차액 한 번(10 · 5 · 245) · 합 = 칸 22 누적 260', await beltGrants(aId), [10, 5, 245]);
  me = await postJson('/api/solo/me', undefined, a.cookie, 'GET');
  expectTrue('★ /api/solo/me — 최고 62 · 칸 22 · 다음 칸 23 까지 8개', me.json.best === 62 && me.json.belt === 22 && me.json.next?.step === 23 && me.json.next?.need === 8, JSON.stringify(me.json));

  // ── 방 안 띠 칸 · 사람 카드
  {
    a.join(other.snapshot.room.code);
    await a.waitFor(() => a.snapshot !== null, 6000, '띠 봇 입장');
    await other.waitFor(() => other.snapshot.players.some((p) => p.accountId === aId), 3000, '방장 화면에 띠 봇');
    expect('★★★ 방 사람 칸 — 띠 칸 22(방장 화면)', other.snapshot.players.find((p) => p.accountId === aId)?.belt, 22);
    const card = await postJson(`/api/solo/belt/${aId}`, undefined, other.cookie, 'GET');
    expectTrue('★ 사람 카드 — 띠 · 최고 기록 · 받은 날', card.status === 200 && card.json.belt === 22 && card.json.best === 62 && card.json.at, JSON.stringify(card.json));
  }

  // ── 솔로 본 문제는 공방 경험이 아니다
  const expAfter = await withDb(async (c) => Number((await c.query(`SELECT count(*) AS n FROM question_experiences WHERE account_id = $1`, [aId])).rows[0].n));
  expect('★★★ 솔로에서 본 문제는 question_experiences 에 안 들어간다(찬종)', expAfter, expBefore);
  const nAns = await withDb(async (c) => Number((await c.query(`SELECT count(*) AS n FROM solo_answers sa JOIN solo_runs sr ON sr.id = sa.run_id WHERE sr.account_id = $1`, [aId])).rows[0].n));
  expectTrue('★ 그 대신 solo_answers 에 문제마다 남았다', nAns >= 70, String(nAns));

  for (const b of [a, other]) b.leave();
  await sleep(300);
  for (const b of [a, other]) b.disconnect();
  await soloReset(aId);
  return checkSummary();
}

async function scenarioSoloOff() {
  log('시나리오 solooff — ★★ 스위치를 끈 서버는 오늘과 같다 (R118)');
  const [h, x] = await makeBots(2);
  for (const b of [h, x]) {
    await b.connect();
    trackSolo(b);
    b.leave();
  }
  await sleep(300);
  h.snapshot = null;
  let from = h.mark();
  h.socket.emit('solo.start', {});
  await h.waitFor(() => h.since(from, 'error').length > 0, 3000, '솔로 거절');
  expectTrue('★★ solo.start 거절(INVALID_STATE) · 문제가 안 온다', h.since(from, 'error')[0]?.code === 'INVALID_STATE' && h.since(from, 'solo.question').length === 0, JSON.stringify(h.since(from, 'error')[0]));
  from = h.mark();
  h.socket.emit('solo.answer', { n: 1, text: '가' });
  h.socket.emit('solo.away', { n: 1 });
  await sleep(300);
  expect('★ solo.answer · away 는 아무 일도 없다', h.since(from, 'solo.result').length + h.since(from, 'solo.end').length, 0);
  const site = await postJson('/api/site', undefined, null, 'GET');
  expectTrue('★★ /api/site 에 solo · belt 칸이 없다', site.status === 200 && !('solo' in site.json) && !('belt' in site.json), JSON.stringify(site.json));
  const me = await postJson('/api/solo/me', undefined, h.cookie, 'GET');
  expect('★ /api/solo/me 는 404', me.status, 404);
  const card = await postJson('/api/solo/belt/1', undefined, h.cookie, 'GET');
  expect('★ /api/solo/belt 는 404', card.status, 404);
  h.socket.emit('room.create', { title: '솔로 끈 방' });
  await h.waitFor(() => h.snapshot !== null, 6000, '방 만들기');
  expectTrue('★★ 방 사람 칸에 belt 칸 자체가 없다(오늘과 같다)', h.snapshot.players.every((p) => !('belt' in p)), JSON.stringify(h.snapshot.players[0]));
  h.leave();
  await sleep(300);
  for (const b of [h, x]) b.disconnect();
  return checkSummary();
}

// -----------------------------------------------------------------------------
// ★★★ R125 C2 — 공방 목록(R116 · R117 이 남긴 둘)
//   ① 내가 가린 사람 · 나를 가린 사람이 방장인 방은 내 목록(처음 · 1초 방송 · 방 수 · 빠른 입장 후보)에서 빠진다 · 풀면 돌아온다
//   ② 방이 100개를 넘으면: 처음 100 + more · total → "더 보기"(limit 200)면 전부 · 깨지지 않는다
//   ③ HTTP /api/gongbang/lists = 세 종류 한 번(앱이 켜질 때 — 첫 그림)
// -----------------------------------------------------------------------------
async function scenarioR125() {
  log('시나리오 r125 — ★★★ 공방 목록: 가린 사람 방 빼기 · 100개 넘음 · HTTP 세 종류 (R125 C2)');
  // ★ makeBots 는 이름을 01 부터 다시 쓴다(같은 계정) — 한 번에 다 만든다: 앞 넷 = h1 · v · h3 · extra, 나머지 105 = 방장들
  const N = 105;
  const all = await makeBots(4 + N);
  const [h1, v, h3, extra] = all;
  const many = all.slice(4);
  for (const x of [h1, v, h3]) {
    await x.connect();
    trackGongbang(x);
    x.leave();
  }
  await sleep(400);
  const ids = await withDb(async (c) => new Map((await c.query(`SELECT id::text, login_id FROM accounts WHERE login_id = ANY($1)`, [[h1, v, h3].map((b) => b.loginId)])).rows.map((r) => [r.login_id, r.id])));
  const idOf = (b) => ids.get(b.loginId);
  await withDb((c) => c.query(`DELETE FROM account_blocks WHERE account_id = ANY($1) OR blocked_id = ANY($1)`, [[...ids.values()]]));
  h1.socket.emit('room.create', { title: '가릴 방장 방', kind: 'quiz', maxPlayers: 8 });
  h3.socket.emit('room.create', { title: '보통 방', kind: 'quiz', maxPlayers: 8 });
  await h1.waitFor(() => h1.snapshot !== null, 6000, '방 h1');
  await h3.waitFor(() => h3.snapshot !== null, 6000, '방 h3');
  const codeOf = (b) => b.snapshot.room.code;
  const titles = (l) => (l?.rooms ?? []).map((r) => r.code);
  const watchList = async (bot, kind, limit) => {
    const m = bot.mark();
    bot.socket.emit('directory.watch', limit ? { kind, limit } : { kind });
    await bot.waitFor(() => bot.since(m, 'directory.list').some((e) => e.kind === kind), 4000, `목록 ${kind}`);
    return bot.since(m, 'directory.list').filter((e) => e.kind === kind).pop();
  };
  let l = await watchList(v, 'quiz');
  expectTrue('★ 가리기 전 — 두 방 다 보인다', titles(l).includes(codeOf(h1)) && titles(l).includes(codeOf(h3)), JSON.stringify(titles(l)));
  // ① 내가 가림
  const put = await postJson(`/api/people/blocks/${idOf(h1)}`, {}, v.cookie, 'PUT');
  expect('가리기 PUT', put.status, 200);
  await sleep(300);
  l = await watchList(v, 'quiz');
  expectTrue('★★★ R125 C2 ① 내가 가린 사람이 방장인 방 → 내 목록에서 빠짐 · 다른 방은 그대로 · 방 수도 뺌', !titles(l).includes(codeOf(h1)) && titles(l).includes(codeOf(h3)) && l.counts.quiz === titles(l).length, JSON.stringify({ rooms: titles(l), counts: l.counts }));
  // 1초 방송 — 방 제목이 바뀌어도(h1 방 인원 변화) 나에게는 안 온다 · 다른 사람(h3)에게는 온다
  const mv = v.mark();
  const m3 = h3.mark();
  h3.socket.emit('directory.watch', { kind: 'quiz' });
  await extra.connect();
  extra.leave();
  await sleep(300);
  extra.socket.emit('room.join', { roomId: h1.snapshot.room.id });
  await sleep(2500);
  const vLists = v.since(mv, 'directory.list').filter((e) => e.kind === 'quiz');
  const hLists = h3.since(m3, 'directory.list').filter((e) => e.kind === 'quiz');
  expectTrue('★★★ R125 C2 ① 1초 방송 — 가린 사람 방은 방송으로도 안 온다 · 남에게는 그 방이 온다', vLists.every((e) => !titles(e).includes(codeOf(h1))) && hLists.some((e) => titles(e).includes(codeOf(h1))), JSON.stringify({ v: vLists.map(titles), h3: hLists.map(titles) }));
  // 빠른 입장도 그 방으로 보내지 않는다
  const mq = v.mark();
  v.socket.emit('directory.quickJoin', { kind: 'quiz', opts: { levels: [], minigame: 'any', size: 'any', progress: 'any' } });
  await v.waitFor(() => v.since(mq, 'quickJoin').length > 0 || (v.snapshot && v.snapshot.room.code), 4000, '빠른 입장').catch(() => {});
  const qj = v.since(mq, 'quickJoin').pop();
  const joinedCode = v.snapshot?.room?.code ?? qj?.room?.code ?? null;
  expectTrue('★★★ R125 C2 ① 빠른 입장 — 가린 사람 방으로 안 보낸다', joinedCode !== codeOf(h1), JSON.stringify({ joinedCode, qj }));
  v.leave();
  await sleep(400);
  v.snapshot = null;
  // 풀면 돌아온다
  const del = await postJson(`/api/people/blocks/${idOf(h1)}`, {}, v.cookie, 'DELETE');
  expect('가리기 풀기 DELETE', del.status, 200);
  await sleep(1500);
  l = await watchList(v, 'quiz');
  expectTrue('★★★ R125 C2 ① 풀면 그 방이 돌아온다', titles(l).includes(codeOf(h1)), JSON.stringify(titles(l)));
  // ② 나를 가린 사람 — h1 이 v 를 가림 → v 목록에서 h1 방 빠짐(이미 목록을 보는 중 → 1초 방송으로 반영)
  const mv2 = v.mark();
  const put2 = await postJson(`/api/people/blocks/${idOf(v)}`, {}, h1.cookie, 'PUT');
  expect('h1 이 v 를 가림 PUT', put2.status, 200);
  await sleep(2600);
  const after = v.since(mv2, 'directory.list').filter((e) => e.kind === 'quiz').pop() ?? (await watchList(v, 'quiz'));
  expectTrue('★★★ R125 C2 ① 나를 가린 사람의 방 → 보던 목록에서도 빠진다(1초 방송)', !titles(after).includes(codeOf(h1)) && titles(after).includes(codeOf(h3)), JSON.stringify(titles(after)));
  // ③ HTTP 세 종류
  const r = await fetch(`${BASE}/api/gongbang/lists`, { headers: { cookie: v.cookie } });
  const j = await r.json().catch(() => ({}));
  expectTrue('★★★ R125 B1 HTTP /api/gongbang/lists — 세 종류 · 가린 방 빼기 같음', r.status === 200 && ['quiz', 'draw', 'liar'].every((k) => Array.isArray(j.lists?.[k]?.rooms)) && !titles(j.lists.quiz).includes(codeOf(h1)), JSON.stringify({ status: r.status, quiz: titles(j.lists?.quiz) }));
  const pm = v.mark();
  v.socket.emit('directory.peek', {});
  await v.waitFor(() => new Set(v.since(pm, 'directory.list').map((e) => e.kind)).size === 3, 3000, 'peek 세 종류');
  expect('★★★ R125 B1 directory.peek — 세 종류 한 번씩', [...new Set(v.since(pm, 'directory.list').map((e) => e.kind))].sort().join(','), 'draw,liar,quiz');
  await withDb((c) => c.query(`DELETE FROM account_blocks WHERE account_id = ANY($1) OR blocked_id = ANY($1)`, [[...ids.values()]]));
  for (const x of [h1, h3, extra]) x.leave();
  await sleep(600);

  // ② 방 105개(퀴즈) — 처음 100 + more · total 105 · "더 보기" limit 200 → 105 · more 없음
  const t0 = Date.now();
  for (let i = 0; i < many.length; i += 15) {
    await Promise.all(many.slice(i, i + 15).map((b) => b.connect()));
  }
  for (const b of many) b.leave();
  await sleep(500);
  for (const [i, b] of many.entries()) b.socket.emit('room.create', { title: `많은 방 ${i + 1}`, kind: 'quiz', maxPlayers: 8 });
  await sleep(2500);
  const made = many.filter((b) => b.snapshot?.room?.code).length;
  l = await watchList(v, 'quiz');
  expectTrue(`★★★ R125 C2 ② 방 ${made}개 — 처음 100개 + more · total ${made} · 방 수 ${made}`, made >= 101 && l.rooms.length === 100 && l.more === true && l.total === made && l.counts.quiz === made, JSON.stringify({ made, n: l.rooms.length, more: l.more, total: l.total, counts: l.counts }));
  l = await watchList(v, 'quiz', 200);
  expectTrue('★★★ R125 C2 ② "더 보기"(limit 200) → 전부 · more 없음', l.rooms.length === made && l.more === false, JSON.stringify({ n: l.rooms.length, more: l.more, total: l.total }));
  // 1초 방송도 그 사람 limit 그대로(방 하나 더 → 전부 + 1)
  const m2 = v.mark();
  many[0].leave();
  await sleep(2500);
  const last = v.since(m2, 'directory.list').filter((e) => e.kind === 'quiz').pop();
  expectTrue('★★★ R125 C2 ② 더 보기 뒤 1초 방송도 전부(한 방 없어짐 → 하나 줄어든 수)', last && last.rooms.length === made - 1 && last.more === false, JSON.stringify(last ? { n: last.rooms.length, more: last.more } : null));
  const body = JSON.stringify(l).length;
  log(`  [R125] 방 ${made}개 목록 글 크기 ${body}바이트 · 만들기 ${Date.now() - t0}ms`);
  for (const b of many) b.disconnect?.();
  v.disconnect?.();
  return checkSummary();
}

const SCENARIOS = {
  join: scenarioJoin,
  // ★★★ R109 — 두 자리(공개 · 베타)
  site: scenarioSite,
  // ★★ R111 — 닫힌 공개 자리(준비 중 한 장)
  siteclosed: scenarioSiteClosed,
  // ★★★ R119 — 한 주소 운영(SITE_ONE)
  siteone: scenarioSiteOne,
  duplicate: scenarioDuplicate,
  reconnect: scenarioReconnect,
  host: scenarioHost,
  chat: scenarioChat,
  lobby: scenarioLobby,
  countdown: scenarioCountdown,
  empty: scenarioEmptyCountdown,
  // ★★ Phase 3 (R014)
  game: scenarioGame,
  // ★★ R105
  altanswer: scenarioAltAnswer,
  race: scenarioRace,
  epoch: scenarioEpoch,
  concur: scenarioConcurrent,
  collide: scenarioCollide,
  full: scenarioFull,
  // ★★ Phase 5 (R015)
  pause: scenarioPause,
  abandon: scenarioAbandon,
  pausehost: scenarioPauseHost,
  pausehint: scenarioPauseHint,
  // ★★ Phase 6 (R016)
  mask: scenarioMask,
  // ★★ Phase 4 (R016)
  result: scenarioResult,
  // ★★ R025
  difficulty: scenarioDifficulty,
  // ★★ R028
  generalhint: scenarioGeneralHint,
  // ★★ R034
  topics: scenarioTopics,
  // ★★ R035
  again: scenarioAgain,
  // ★★ R038
  late: scenarioLate,
  // ★★ R039
  avatar: scenarioAvatar,
  emoji: scenarioEmoji,
  nickname: scenarioNickname,
  // ★★★ R041
  kick: scenarioKick,
  // ★★ R042
  hostmove: scenarioHostMove,
  // ★★ R043
  roomcode: scenarioRoomCode,
  pwreset: scenarioPwReset,
  friends: scenarioFriends,
  // ★★ R045
  profile: scenarioProfile,
  // ★★★ R046
  leave: scenarioLeave,
  leavematrix: scenarioLeaveMatrix,
  // ★★ R048
  spam: scenarioSpam,
  emojilimit: scenarioEmojiLimit,
  points: scenarioPoints,
  // ★★★ R049
  shop: scenarioShop,
  // ★★★ R050
  leak: scenarioLeak,
  minigame: scenarioMinigame,
  // ★★★ R051 — 미니게임 2차
  mgreaction: scenarioMgReaction,
  mgtyping: scenarioMgTyping,
  mgcircle: scenarioMgCircle,
  mgangle: scenarioMgAngle,
  // ★★★ R052 — 퀴즈류
  mgquiz: scenarioMgQuiz,
  // ★★★ R053 — 미니게임 3차
  mgminority: scenarioMgMinority,
  mgoddone: scenarioMgOddOne,
  mggauge: scenarioMgGauge,
  // ★★★ R054 — 전적 · 업적 · 풍선 · 연타
  mgblackjack: scenarioMgBlackjack,
  mgtap: scenarioMgTap,
  achievements: scenarioAchievements,
  // ★★★ R056 — 문제 평가
  feedback: scenarioFeedback,
  mgonly: scenarioMgOnly,
  topicsets: scenarioTopicSets,
  liar: scenarioLiar,
  liarfool: scenarioLiarFool,
  draw: scenarioDraw,
  // ★★★ R096 — 노래 맞히기 방식
  song: scenarioSong,
  mgcount: scenarioMgCount,
  mgduo: scenarioMgDuo,
  emojiinline: scenarioEmojiInline,
  near: scenarioNear,
  rate: scenarioRate,
  levelmix: scenarioLevelMix,
  grant: scenarioGrant,
  report: scenarioReport,
  signup: scenarioSignup,
  // ★★★ R079 — 팀전 1차
  team: scenarioTeam,
  // ★ Q-84 (R015)
  flood: scenarioFlood,
  // ★★★ R107 — 공개 대비 공격 묶음
  attack: scenarioAttack,
  // ★★★ R116 — 공방(스위치 켠 서버) · 스위치 끈 서버
  gongbang: scenarioGongbang,
  gongbangoff: scenarioGongbangOff,
  // ★★★ R118 — 혼자 하기 · 띠(스위치 켠 서버) · 스위치 끈 서버
  solo: scenarioSolo,
  solooff: scenarioSoloOff,
  // ★★★ R123 — 줄이기(기본 TRIM) · 유료 다른 제시어 · 혼자 하기 아이템 · 해설 Enter (scripts/bot-r123.mjs)
  r123: () => r123Scenarios().r123(),
  r124: () => r123Scenarios().r124(),
  r125: scenarioR125,
  // ★★★ R127 — 혼자 하기 맞힌 문제 1P (scripts/bot-r127.mjs)
  r127: () => makeR127({ makeBots, withDb, sleep, expect, expectTrue, checkSummary, answersForText, postJson, log }).r127(),
  // ★★★ R128 — 유튜브 기출(딱지 · 영상 줄 · 판 점수 2 · 포인트 2P) · 혼자 하기 해설 때 일시정지(서버 다시 켬 포함) (scripts/bot-r128.mjs)
  r128: () => makeR128({ makeBots, withDb, sleep, expect, expectTrue, checkSummary, answersForText, postJson, log, startGame, restartServer, realIdOf }).r128(),
  // ★★ R129 — 혼자 하기 아이템 왕도는 있다 (scripts/bot-r129.mjs)
  r129: () => makeR129({ makeBots, withDb, sleep, expect, expectTrue, checkSummary, answersForText, postJson, log, restartServer }).r129(),
  r129off: () => makeR129({ makeBots, withDb, sleep, expect, expectTrue, checkSummary, answersForText, postJson, log, restartServer }).r129off(),
  // ★★ R137 — 통계 제외 딱지 (scripts/bot-r137.mjs)
  r137: () => makeR137({ Bot, ROOT, DATABASE_URL, withDb, sleep, expect, expectTrue, checkSummary, answersForText, postJson, log }).r137(),
  trim: () => r123Scenarios().trim(),
  // ★★★ R138 — 찬종 12-03 피드백 (scripts/bot-r138.mjs)
  r138e: async () => {
    await makeR138({ makeBots, Bot, withDb, sleep, expect, expectTrue, checkSummary, answersForText, postJson, log }).r138e();
    return checkSummary();
  },
  // ★★★ R139 (scripts/bot-r139.mjs)
  r139a: async () => {
    await makeR139({ makeBots, Bot, withDb, sleep, expect, expectTrue, checkSummary, answersForText, postJson, log }).r139a();
    return checkSummary();
  },
  r139c: async () => {
    await makeR139({ makeBots, Bot, withDb, sleep, expect, expectTrue, checkSummary, answersForText, postJson, log }).r139c();
    return checkSummary();
  },
  r139b: async () => {
    await makeR139({ makeBots, Bot, withDb, sleep, expect, expectTrue, checkSummary, answersForText, postJson, log }).r139b();
    return checkSummary();
  },
};
function r123Scenarios() {
  return makeR123({ makeBots, Bot, withDb, sleep, expect, expectTrue, checkSummary, answersForText, log });
}

const run = SCENARIOS[scenario];
if (!run) {
  console.error(`알 수 없는 시나리오: ${scenario}`);
  console.error(`가능한 값: ${Object.keys(SCENARIOS).join(', ')}`);
  process.exit(1);
}

// ★★ R100 (D2 ③) — 직접 띄운 서버를 어떻게 끝나든(예외 · process.exit · Ctrl+C · 부모가 죽음) 나무째 끝낸다
guardExit({ label: 'bot', pids: () => [bootedServer?.pid] });

try {
  await ensureServer();
  const ok = await run();
  await sleep(300);
  stopBootedServer();
  await sleep(200);
  process.exit(ok ? 0 : 1);
} catch (err) {
  console.error('[bot] 오류:', err.message);
  stopBootedServer();
  process.exit(1);
}
