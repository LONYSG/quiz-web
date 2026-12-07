// =============================================================================
// ★★★ R145 병렬 검사(데스크탑) — `ui-check --parallel …` 이면 실행마다 따로: 자기 포트 · 자기 검사 서버 · 자기 검사 DB
//
//   왜: 두 ui-check 가 같은 검사 서버(3101)와 같은 검사 DB(quizweb_test)를 쓰면
//     ① 둘째 서버가 같은 DB 로 부팅하며 부팅 정리(bootCleanup)가 첫째의 방 · 판을 닫는다
//     ② 시작할 때 cleanupAccounts('uic%') 가 남의 검사 계정을 지운다 ③ clearUiHints 가 남의 테스트 힌트를 되돌린다
//     → R134 에서 겪은 거짓 실패. 그래서 실행마다 DB 를 통째 복사해(CREATE DATABASE … TEMPLATE · 약 1초) 그 사본만 쓴다.
//   포트: 후보(3101 · 3301 · 4101 · 5101 · 6101)마다 잠금 파일 tmp/uic-run/port-<p>.lock(만들기 'wx' — 먼저 만든 쪽이 차지).
//     잠금의 pid 가 죽었으면 그 잠금과 그 포트의 남은 DB 는 주인 없는 것 → 치우고 차지한다. 남의 것(살아 있는 pid)은 건드리지 않는다.
//   끝: 자기 서버를 끈 뒤 자기 DB 만 DROP(WITH FORCE) · 잠금 지움. 강제로 죽으면 DB 가 남지만 같은 포트를 다음에 차지하는 실행이 지운다.
//   옛 크롬(CDP) 길은 closePreviousBrowser 가 남의 크롬을 끌 수 있어 병렬에 쓰지 않는다 — --parallel 은 Playwright 길(--catalog · --r143 · --r144 · --r145)만.
// =============================================================================
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import pg from 'pg';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pidAlive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code === 'EPERM';
  }
};
const bindable = (port) =>
  new Promise((resolve) => {
    const s = net.createServer();
    s.once('error', () => resolve(false));
    s.listen(port, '0.0.0.0', () => s.close(() => resolve(true)));
  });

function swapDb(url, name) {
  const u = new URL(url);
  u.pathname = `/${name}`;
  return u.toString();
}
function dbName(url) {
  return decodeURIComponent(new URL(url).pathname.replace(/^\//, ''));
}

async function adminQuery(baseUrl, sql) {
  const c = new pg.Client({ connectionString: swapDb(baseUrl, 'postgres') });
  await c.connect();
  try {
    return await c.query(sql);
  } finally {
    await c.end().catch(() => {});
  }
}

/** 포트 하나 · DB 사본 하나를 차지한다 → { port, dbUrl, dbName, release } */
export async function claimParallel({ ROOT, candidates, templateUrl, tag = 'ui-check' }) {
  const dir = path.join(ROOT, 'tmp', 'uic-run');
  mkdirSync(dir, { recursive: true });
  const tpl = dbName(templateUrl);
  let port = null;
  let lock = null;
  for (const cand of candidates) {
    const f = path.join(dir, `port-${cand}.lock`);
    for (let attempt = 0; attempt < 2 && port === null; attempt += 1) {
      try {
        writeFileSync(f, JSON.stringify({ pid: process.pid, at: new Date().toISOString(), argv: process.argv.slice(2).join(' ') }), { flag: 'wx' });
      } catch (e) {
        if (e.code !== 'EEXIST') throw e;
        let owner = null;
        try {
          owner = JSON.parse(readFileSync(f, 'utf8')).pid;
        } catch {
          /* 쓰는 중이거나 깨짐 */
        }
        if (owner && !pidAlive(owner)) {
          try { unlinkSync(f); } catch { /* 남이 먼저 지움 */ }
          continue; // 다시 만들어 본다
        }
        break; // 살아 있는 남의 것
      }
      if (await bindable(cand)) {
        port = cand;
        lock = f;
      } else {
        try { unlinkSync(f); } catch { /* */ }
        break;
      }
    }
    if (port !== null) break;
  }
  if (port === null) throw new Error(`[${tag}] --parallel: 빈 포트가 없다(후보 ${candidates.join(' · ')} 모두 다른 실행이 쓰는 중 또는 열 수 없음)`);
  const name = `${tpl}_p${port}`;
  // 주인 없이 남은 같은 이름 DB(앞 실행이 강제로 죽음)는 지운다 — 이 포트의 잠금을 지금 내가 가졌으니 남의 것이 아니다
  await adminQuery(templateUrl, `DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
  let made = false;
  let lastErr = null;
  for (let i = 0; i < 40 && !made; i += 1) {
    try {
      await adminQuery(templateUrl, `CREATE DATABASE "${name}" TEMPLATE "${tpl}"`);
      made = true;
    } catch (e) {
      lastErr = e;
      // 다른 실행이 같은 순간에 사본을 만드는 중 · 누가 원본에 붙어 있음 → 조금 뒤 다시
      if (!/being accessed|is being used|already exists/i.test(e.message)) break;
      await sleep(700 + Math.random() * 800);
    }
  }
  if (!made) {
    try { unlinkSync(lock); } catch { /* */ }
    throw new Error(`[${tag}] --parallel: 검사 DB 사본(${name})을 못 만들었다 — ${lastErr?.message}`);
  }
  const dbUrl = swapDb(templateUrl, name);
  console.log(`[${tag}] ★ 병렬 실행 — 포트 ${port} · 검사 DB 사본 ${name}(원본 ${tpl}) · 잠금 ${path.relative(ROOT, lock)}`);
  let released = false;
  const unlockSync = () => {
    try {
      if (existsSync(lock) && JSON.parse(readFileSync(lock, 'utf8')).pid === process.pid) unlinkSync(lock);
    } catch { /* */ }
  };
  process.on('exit', unlockSync);
  return {
    port,
    dbUrl,
    dbName: name,
    async release() {
      if (released) return;
      released = true;
      try {
        await adminQuery(templateUrl, `DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
        console.log(`[${tag}] 병렬 실행 정리 — 검사 DB 사본 ${name} 지움 · 포트 ${port} 놓음`);
      } catch (e) {
        console.log(`[${tag}] ★ 검사 DB 사본 ${name} 을 못 지웠다(다음에 이 포트를 차지하는 실행이 지운다): ${e.message}`);
      }
      unlockSync();
    },
  };
}
