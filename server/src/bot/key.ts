// =============================================================================
// ★★★ R180 — 진짜 머리를 끼운다: 열쇠 QUIZ_ANTHROPIC_API_KEY 가 있을 때만
//   실 서버(production) = 열쇠가 있으면 · 그 밖(개발 · 검사) = BOT_BRAIN=claude 를 적었을 때만(실수로 돈을 쓰지 않게).
//   ★ 읽은 뒤 환경변수에서 지운다(자식 프로세스 · 진단 화면으로 새지 않게) · 값은 어디에도 찍지 않는다.
//   검사 서버는 BOT_API_URL(이 PC 의 가짜 API 서버)로 돌릴 수 있다 — 그때는 열쇠 대신 가짜 글자를 보낸다.
// =============================================================================
import { isTestServer } from '../db/testGuard.js';
import { makeJudge, setDrawJudge } from '../drawsolo/judge.js';
import { logLine } from '../log.js';
import { setBotBrain } from './brain.js';
import { makeApi } from './claude.js';
import { makeDodam } from './dodam.js';
import { withLounge } from './loungeMind.js';
import { makeLiarDodam } from '../liar/mind.js';

const NAME = 'QUIZ_ANTHROPIC_API_KEY';
export function useClaudeBrain(env: NodeJS.ProcessEnv = process.env): boolean {
  const key = (env[NAME] ?? '').trim();
  delete env[NAME];
  const live = env.NODE_ENV === 'production';
  if (!live && env.BOT_BRAIN !== 'claude') return false;
  const fake = !live && isTestServer(env) && /^http:\/\/127\.0\.0\.1:\d+$/.test(env.BOT_API_URL ?? '') ? env.BOT_API_URL : undefined;
  if (!key && !fake) {
    logLine('bot', '열쇠가 없어 도담을 부를 수 없음', { name: NAME });
    return false;
  }
  const api = makeApi(fake ? 'fake-key' : key, fake);
  setBotBrain(withLounge(api, makeDodam(api), 'draw')); // ★ R185 — 로비에서도 말한다
  setBotBrain(withLounge(api, makeLiarDodam(api), 'liar'), 'liar'); // ★ R184
  setDrawJudge(makeJudge(api)); // ★ R181 — 솔로 그림왕의 판정기도 같은 열쇠 · 같은 장부
  logLine('bot', fake ? '★ 가짜 API 서버' : '진짜 머리 켬');
  return true;
}
