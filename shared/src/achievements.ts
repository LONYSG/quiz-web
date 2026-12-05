// =============================================================================
// ★★ 업적 정의 (R054 · D-243) — 표시만(포인트 · 꾸미기 보상 없음 — docs/27 §11)
//
// ★★★ R139 3-A (찬종 12-04 · 12-05 확정 — docs/27 §11): '처음' 업적과 낮은 단계는 없다 · "이 정도면 잘한 거다" 싶은 **절대 수치**.
//   지운 것: 첫 정답 · 미니게임 첫 1위 · 연속 정답 3 · 5 · 분야 10 · 50 · 미니게임 1위 10번 · 타자왕 · 굽기 장인 0.05초(→ 0.02초).
//   묶음(series) 하나에 단계가 둘이면 화면이 한 줄에 "10 → 20" 으로 보인다(3-B) · 못 딴 것은 지금 내 값(progress)과 목표(target).
// ★ 판정은 기존 표로(answer_events · game_players · minigame_* · liar_rounds · draw_rounds · account_emojis) — SQL 은 server/src/db/achievementsSql.ts 한 곳.
//   달성 기록은 achievements(account_id, key) UNIQUE — 같은 업적은 한 번만. 소급 = 0048 마이그레이션(한 번) · scripts/achievements-backfill.mjs(멱등).
// ★ 순서 = 표시 순서(묶음 순서 = docs/27 §11 의 순서).
// =============================================================================

import { GAME_TOPICS } from './settings.js';

/** 지금 내 값을 재는 이름(서버 /api/me progress 의 키) — 분야는 `topic:<topic>` */
export type AchievementMetric = 'streak' | `topic:${string}` | 'total' | 'gameWins' | 'mgWins' | 'reaction' | 'cake' | 'circle' | 'liarWins' | 'drawKing' | 'video' | 'theme';

export interface AchievementDef {
  key: string;
  /** 이름(토스트 · 채팅 한 줄 · 프로필) */
  name: string;
  /** 얻는 조건(못 얻은 것은 흐리게 + 이 글) */
  desc: string;
  /** 묶음(한 줄) — 단계가 둘이면 같은 series */
  series: string;
  /** 묶음 이름(한 줄의 제목) */
  seriesName: string;
  /** 목표 값(단계 표시 "10 → 20" · 내 값 "312 / 500") — 값이 작을수록 좋은 것(반응 · 굽기)은 lower */
  target: number;
  metric: AchievementMetric;
  /** 작을수록 좋은 값(ms · 초) */
  lower?: boolean;
  /** 표시 단위(내 값 · 목표 뒤) */
  unit?: string;
}

const S = (series: string, seriesName: string, metric: AchievementMetric, steps: readonly { key: string; name: string; desc: string; target: number }[], extra: Partial<AchievementDef> = {}): AchievementDef[] =>
  steps.map((s) => ({ ...s, series, seriesName, metric, ...extra }));

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  ...S('streak', '연속 정답', 'streak', [
    { key: 'streak-10', name: '연속 정답 10', desc: '한 판에서 문제를 10개 연달아 맞혔다', target: 10 },
    { key: 'streak-20', name: '연속 정답 20', desc: '한 판에서 문제를 20개 연달아 맞혔다', target: 20 },
  ]),
  ...GAME_TOPICS.flatMap((t) =>
    S(`topic-${t.topic}`, t.label, `topic:${t.topic}`, [
      { key: `topic-${t.topic}-100`, name: `${t.label} 100`, desc: `${t.label} 분야 문제를 100개 맞혔다`, target: 100 },
      { key: `topic-${t.topic}-500`, name: `${t.label} 500`, desc: `${t.label} 분야 문제를 500개 맞혔다`, target: 500 },
    ]),
  ),
  ...S('total', '정답', 'total', [
    { key: 'total-500', name: '정답 500', desc: '퀴즈 문제를 모두 500개 맞혔다', target: 500 },
    { key: 'total-2000', name: '정답 2000', desc: '퀴즈 문제를 모두 2000개 맞혔다', target: 2000 },
  ]),
  ...S('game-win', '1위', 'gameWins', [
    { key: 'game-win-30', name: '1위 30번', desc: '3명 이상 게임에서 1위를 30번 했다', target: 30 },
    { key: 'game-win-100', name: '1위 100번', desc: '3명 이상 게임에서 1위를 100번 했다', target: 100 },
  ]),
  ...S('mg-win', '미니게임 1위', 'mgWins', [
    { key: 'mg-win-50', name: '미니게임 1위 50번', desc: '미니게임 최종 1위 50번(2명 이상)', target: 50 },
    { key: 'mg-win-200', name: '미니게임 1위 200번', desc: '미니게임 최종 1위 200번(2명 이상)', target: 200 },
  ]),
  ...S('reaction', '반응속도', 'reaction', [{ key: 'reaction-200', name: '번개', desc: '반응속도 테스트에서 200ms 미만', target: 200 }], { lower: true, unit: 'ms' }),
  ...S('cake', '고기 굽기', 'cake', [{ key: 'cake-20ms', name: '굽기 장인', desc: '고기 굽기에서 오차 0.02초 이내', target: 0.02 }], { lower: true, unit: '초' }),
  ...S('circle', '완벽한 원', 'circle', [{ key: 'circle-95', name: '컴퍼스 손', desc: '완벽한 원에서 95% 이상', target: 95 }], { unit: '%' }),
  ...S('liar', '라이어', 'liarWins', [{ key: 'liar-win-5', name: '완벽한 거짓말', desc: '라이어로 들키지 않고 5번 이겼다', target: 5 }]),
  ...S('draw-king', '캐치마인드', 'drawKing', [{ key: 'draw-king-5', name: '그림왕 5번', desc: '캐치마인드 그림왕으로 5번 뽑혔다', target: 5 }]),
  ...S('video', '기출 문제', 'video', [{ key: 'video-50', name: '기출 50', desc: '기출(영상) 문제를 50개 맞혔다', target: 50 }]),
  ...S('collect', '모으기', 'theme', [{ key: 'theme-chiikawa', name: '치이카와 완성', desc: '치이카와 테마 이모티콘을 모두 모았다', target: 1 }]),
];

/** ★★★ R139 3-A — 지운 업적 키(0048 마이그레이션이 행을 지운다 · 화면 · 알림에 남지 않게) */
export const RETIRED_ACHIEVEMENT_KEYS: readonly string[] = [
  'first-correct',
  'streak-3',
  'streak-5',
  ...GAME_TOPICS.flatMap((t) => [`topic-${t.topic}-10`, `topic-${t.topic}-50`]),
  'mg-win-1',
  'mg-win-10',
  'typing-10s',
  'cake-50ms',
];

/** 키 → 정의 (테마는 새 테마가 생겨도 이름이 나오게) */
export function achievementDef(key: string): AchievementDef {
  const d = ACHIEVEMENTS.find((a) => a.key === key);
  if (d) return d;
  if (key.startsWith('theme-')) return { key, name: '테마 완성', desc: '한 테마의 이모티콘을 모두 모았다', series: 'collect', seriesName: '모으기', target: 1, metric: 'theme' };
  return { key, name: key, desc: '', series: key, seriesName: key, target: 0, metric: 'total' };
}

/** 묶음 순서대로 — [{ series, seriesName, steps: AchievementDef[] }] (화면 한 줄 = 한 묶음) */
export function achievementSeries(): { series: string; seriesName: string; steps: AchievementDef[] }[] {
  const out: { series: string; seriesName: string; steps: AchievementDef[] }[] = [];
  for (const a of ACHIEVEMENTS) {
    const s = out.find((x) => x.series === a.series);
    if (s) s.steps.push(a);
    else out.push({ series: a.series, seriesName: a.seriesName, steps: [a] });
  }
  return out;
}
