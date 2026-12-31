// =============================================================================
// AI 열쇠(Claude API) 넣기 · 확인 — 2026-12-31 · 도담(AI 캐치마인드 봇)
//
//   넣기(찬종):  api-key.bat 더블클릭  (= node scripts/ai-key.mjs set)
//   확인:        node scripts/ai-key.mjs check   → 끝 코드 0 = 정상 · 2 = 비어 있음 · 3 = 있는데 안 됨 · 4 = 연결 문제
//
//   ★ 열쇠는 어디에도 찍지 않는다(화면 · 기록 · 오류 글). .env(git 에 안 올라감)에만 적는다.
//   ★ 이름이 ANTHROPIC_API_KEY 가 아닌 까닭: 그 이름을 환경변수로 두면 Claude Code 창들이 구독 대신 이 열쇠로 돌 수 있다.
//   ★ 확인은 가장 싼 모델에 짧은 말 한 번(1원 미만) — 열쇠만이 아니라 크레딧이 있는지까지 본다.
// =============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const NAME = 'QUIZ_ANTHROPIC_API_KEY';
const ENV = process.env.AI_KEY_ENV_FILE ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '.env');

function readKey() {
  if (!fs.existsSync(ENV)) return '';
  const m = fs.readFileSync(ENV, 'utf8').match(new RegExp(`^${NAME}=(.*)$`, 'm'));
  return m ? m[1].trim().replace(/^["']|["']$/g, '') : '';
}

function saveKey(key) {
  const old = fs.existsSync(ENV) ? fs.readFileSync(ENV, 'utf8') : '';
  const eol = old.includes('\r\n') ? '\r\n' : '\n';
  const kept = old.split(/\r?\n/).filter((l) => !l.startsWith(`${NAME}=`));
  while (kept.length && kept[kept.length - 1] === '') kept.pop();
  const tmp = `${ENV}.new`;
  fs.writeFileSync(tmp, [...kept, `${NAME}=${key}`, ''].join(eol), { mode: 0o600 });
  fs.renameSync(tmp, ENV);
}

async function check(key) {
  if (!key) return { code: 2, text: '열쇠가 비어 있습니다.' };
  let res;
  try {
    res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2026-10-21', 'content-type': 'application/json' },
      body: JSON.stringify({ model: 'claude-haiku-5-5', max_tokens: 64, output_config: { effort: 'low' }, messages: [{ role: 'user', content: '안녕' }] }),
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    return { code: 4, text: 'Claude 서버에 연결하지 못했습니다. 인터넷을 확인하고 다시 해 주세요.' };
  }
  const body = await res.json().catch(() => null);
  if (res.ok) return { code: 0, text: '정상입니다. 열쇠와 크레딧 모두 됩니다.' };
  const msg = String(body?.error?.message ?? '').replaceAll(key, '(열쇠)');
  if (res.status === 401) return { code: 3, text: '열쇠가 맞지 않습니다. 다시 복사해서 넣어 주세요.' };
  if (/credit balance/i.test(msg)) return { code: 3, text: '열쇠는 맞는데 크레딧이 없습니다. claude.ai 설정의 결제(Billing) 화면에서 API credits 를 이 조직에 연결했는지 봐 주세요.' };
  if (/workspace/i.test(msg)) return { code: 3, text: '열쇠의 범위(Scope)가 Organization 으로 되어 있습니다. 워크스페이스 하나를 골라 새로 만들어 주세요.' };
  if (res.status === 429 || res.status >= 500) return { code: 4, text: `Claude 서버가 바쁩니다(${res.status}). 잠시 뒤 다시 해 주세요.` };
  return { code: 3, text: `안 됩니다(${res.status}): ${msg}` };
}

/** 글자를 화면에 보이지 않게 받는다(붙여넣기 됨) */
function askHidden(prompt) {
  return new Promise((resolve) => {
    process.stdout.write(prompt);
    const { stdin } = process;
    let buf = '';
    stdin.setRawMode(true);
    stdin.setEncoding('utf8');
    stdin.resume();
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === '\u0003') { process.stdout.write('\n그만둡니다.\n'); process.exit(1); }
        if (ch === '\r' || ch === '\n') {
          stdin.off('data', onData);
          stdin.setRawMode(false);
          stdin.pause();
          process.stdout.write('\n');
          resolve(buf);
          return;
        }
        if (ch === '\b' || ch === '\u007f') buf = buf.slice(0, -1);
        else { if (!buf) process.stdout.write('(받는 중 — 글자는 보이지 않습니다)'); buf += ch; }
      }
    };
    stdin.on('data', onData);
  });
}

const cmd = process.argv[2] ?? 'check';
if (cmd === 'set') {
  if (!process.stdin.isTTY) { console.log('이 명령은 창에서 직접 돌려 주세요: api-key.bat 더블클릭'); process.exit(1); }
  // 붙여넣기에 섞이는 제어 글자와 빈칸을 뺀다
  const key = (await askHidden('Claude API 열쇠를 붙여넣고 Enter 를 누르세요: ')).replace(/\u001b\[20[01]~/g, '').replace(/[^\x21-\x7e]/g, '');
  if (!/^sk-ant-[A-Za-z0-9_-]{20,}$/.test(key)) {
    console.log('Claude 열쇠 모양(sk-ant- 로 시작)이 아닙니다. 저장하지 않았습니다. 다시 복사해 주세요.');
    process.exit(3);
  }
  const r = await check(key);
  if (r.code === 0 || r.code === 4 || /크레딧/.test(r.text)) {
    saveKey(key);
    console.log(`저장했습니다. ${r.text}`);
  } else console.log(`저장하지 않았습니다. ${r.text}`);
  process.exit(r.code);
} else if (cmd === 'check') {
  const r = await check(readKey());
  console.log(r.text);
  process.exit(r.code);
} else {
  console.log('쓰는 법: node scripts/ai-key.mjs set | check');
  process.exit(1);
}
