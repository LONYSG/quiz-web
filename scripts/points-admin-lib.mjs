// =============================================================================
// ★ 포인트 운영 스크립트 공통 (R059 · D-254) — feedback-adopt · points-grant
//   실 DB(quizweb)가 기본 · DATABASE_URL 로 바꾼다. 검사 DB(quizweb_test)일 때만 --allow-bot 을 받는다(봇 시나리오용).
// =============================================================================
import { TEST_DB_NAME, dbNameOf } from './test-db.mjs';

/**
 * ★★ R137 — 봇 · 검사 계정 = 봇 딱지(accounts.stat_exclude = 'bot') 하나 · 아이디 모양으로 가르지 않는다.
 *   예외 딱지('exception')는 포인트 · 채택을 막지 않는다(찬종: 통계에서만 뺀다). row 에 stat_exclude 칸을 같이 읽어 넘긴다.
 */
export const isBotAccount = (row) => row?.stat_exclude === 'bot';

export function adminDb() {
  const url = process.env.DATABASE_URL ?? 'postgresql://quiz:quizlocal@localhost:5434/quizweb';
  return { url, isTest: dbNameOf(url) === TEST_DB_NAME };
}

export function die(msg) {
  console.error(`[points] ✘ ${msg}`);
  process.exit(1);
}

export const short = (s, n) => ([...(s ?? '')].length > n ? `${[...s].slice(0, n).join('')}…` : (s ?? ''));
