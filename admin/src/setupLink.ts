// =============================================================================
// ★★★ R147 2부 — 처음 설정 / 암호를 잊었을 때: 한 번 쓰면 죽는 설정 주소(30분)를 서버 터미널에 찍는다
//   sudo -u quizadmin env $(cat /etc/quizdojang/admin.env | xargs) node /srv/quizdojang/current/admin/dist/setupLink.js
//   (설계가 서버에서 돌리고 주소를 찬종에게 준다 · 주소를 쓰면 옛 암호 · 세션은 전부 죽는다)
// =============================================================================
import { loadConfig } from './config.js';
import { makeDb } from './db.js';
import { makeSetupToken } from './auth.js';
import { audit } from './audit.js';

const cfg = loadConfig();
const db = makeDb(cfg.databaseUrl, 1);
try {
  const token = await makeSetupToken(db);
  await audit(db, null, '설정 주소 만들기', null, '서버 터미널에서 · 30분', true);
  const host = cfg.hosts[0] ?? 'admin.quizdojang.com';
  const scheme = cfg.cookieSecure ? 'https' : `http`;
  const port = cfg.cookieSecure ? '' : `:${cfg.port}`;
  console.log(`설정 주소(30분 · 한 번만): ${scheme}://${host}${port}/setup#${token}`);
} finally {
  await db.end();
}
