// =============================================================================
// ★★ 통계에서 빼는 사람 — 딱지 하나 (R137 · 마이그레이션 0046 · 찬종 2026-12-02)
//
//   찬종: "'예외' 라는 딱지를 하나 만들어서 '예외' 딱지 붙은 사람들 기록은 우리가 서비스 개선에 사용하는 통계로 일절 사용하지 않는걸로"
//         "아이디 모양이면 일반 유저가 우연히 저 아이디로 가입하면 통계가 제외되는거 아냐? 예외 딱지를 활용하는게 좋지 않음?"
//
// ★ 규칙 하나: 통계에서 빼는 사람 = accounts.stat_exclude IS NOT NULL ('bot' · 'exception' 둘 다).
//   실 서버 동작 · 통계 스크립트는 **아이디 모양을 보지 않는다**. 계정 id 를 쿼리에 박지 않는다.
// ★ 값에 따라 다른 것(통계 밖):
//   'bot'       — 포인트 주기 · 평가 채택 거절 · 제보 보고 🤖(--no-bots 면 빠짐) · activity 기본 숨김
//   'exception' — 통계에서만 뺀다. 포인트 · 띠 · 판 진행 · 제보 · 채택은 보통 사람과 같고, 보고에는 "예외" 로 보인다
// ★ 통계 스크립트는 기록에 찍힌 is_bot 이 아니라 늘 accounts 를 이어 붙여 이 칸으로 거른다(딱지를 떼면 지난 기록이 다시 들어간다).
// =============================================================================

export const STAT_EXCLUDE_KINDS = ['bot', 'exception'] as const;
export type StatExcludeKind = (typeof STAT_EXCLUDE_KINDS)[number];

/** 메뉴 · 보고에서 부르는 말 */
export const STAT_EXCLUDE_LABEL: Record<StatExcludeKind, string> = { bot: '봇', exception: '예외' };

/** SQL 조각 — 통계에서 빼는 사람(alias = accounts 별칭) */
export const statExcludedSql = (alias: string): string => `${alias}.stat_exclude IS NOT NULL`;
/** SQL 조각 — 통계에 드는 사람 */
export const statIncludedSql = (alias: string): string => `${alias}.stat_exclude IS NULL`;
/** SQL 조각 — 봇 · 검사 계정만 */
export const isBotSql = (alias: string): string => `${alias}.stat_exclude = 'bot'`;
/** SQL 조각 — 봇이 아닌 사람(예외 사람 포함 · 로그인 전 = accounts 가 없으면 NULL → 참) */
export const notBotSql = (alias: string): string => `${alias}.stat_exclude IS DISTINCT FROM 'bot'`;

/**
 * ★ 검사 · 개발 서버 전용 — 가입 때 이 아이디 모양이면 'bot' 딱지를 저절로 붙인다(봇 스크립트 계정).
 *   **실 서버(NODE_ENV=production)에서는 쓰지 않는다** — server/src/db/accounts.ts createAccount.
 *   0046 이 지난 계정에 한 번 붙인 옛 규칙과 같은 값(옛 이름 NEAR_MISS_SKIP_LOGIN).
 */
export const TEST_BOT_LOGIN = '^(bot|uic|r10_)|^(test|test2|timer136|timer1346)$';

/** 검사 · 개발 서버에서 이 아이디가 봇 계정인가(대소문자 무시) */
export const isTestBotLogin = (loginId: string): boolean => new RegExp(TEST_BOT_LOGIN, 'i').test(loginId);
