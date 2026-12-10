// =============================================================================
// ★★★ R147 2부 — 관리 프로그램 시작(quizdojang-admin.service · 127.0.0.1:4040 만 · 게임과 다른 프로세스) — docs/32
// =============================================================================
import { loadConfig, configProblems } from './config.js';
import { makeDb } from './db.js';
import { makeGame } from './game.js';
import { makeRunner } from './commands.js';
import { makeApp } from './app.js';
import { startAlertLoop } from './routes/work.js';

const cfg = loadConfig();
const probs = configProblems(cfg);
if (probs.length) {
  console.error(`[admin] ✘ 설정 — ${probs.join(' · ')}`);
  process.exit(78);
}
const db = makeDb(cfg.databaseUrl, 3);
const deps = {
  cfg,
  db,
  game: makeGame(cfg.gameUrl, cfg.internalSecret),
  run: makeRunner(cfg.cmdMode),
};
const app = makeApp(deps);
// R148 — 관리 페이지 자체 알림(30초마다 판단 · 같은 일은 한 번만 · VAPID 열쇠가 있으면 웹 푸시)
const stopAlerts = cfg.alertEveryMs > 0 ? startAlertLoop(deps, cfg.alertEveryMs) : () => {};
const server = app.listen(cfg.port, cfg.host, () => console.log(`[admin] 듣는 중 ${cfg.host}:${cfg.port} · 주소 ${cfg.hosts.join(', ')} · 명령 ${cfg.cmdMode}`));
const stop = () => {
  stopAlerts();
  server.close(() => void db.end().finally(() => process.exit(0)));
  setTimeout(() => process.exit(0), 5000).unref();
};
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
