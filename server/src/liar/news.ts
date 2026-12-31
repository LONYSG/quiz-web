// =============================================================================
// ★★★ R184 — 라이어의 도담에게 건네는 게임 소식 글(도담의 눈 botLook.ts 의 LiarScene 만 읽는다 · 대본 시험 tmp/liar-bot/sim.mjs 의 글 그대로)
//   단계가 바뀔 때마다 한 번 → 머리가 차례대로 지녔다가 다음에 부를 때 건넨다. fact = 새 대화를 열 때도 빠지지 않는 사실
// =============================================================================
import type { BotLine } from '../bot/brain.js';
import { safe } from '../bot/card.js';
import type { LiarScene } from './botLook.js';

export const seatName = (k: LiarScene, no: number | null): string => k.seats.find((s) => s.no === no)?.name ?? '나간 사람';
export const isMe = (k: LiarScene, no: number | null): boolean => no !== null && k.seats.some((s) => s.no === no && s.me);

/** 이 단계에 들어서며 알게 된 것(없으면 null) — 결과 알림(verdict)은 방의 시스템 줄 그대로라 bot.ts 가 넣는다 */
export function newsOf(k: LiarScene): BotLine | null {
  const n = (no: number | null) => seatName(k, no), who = (no: number | null) => (isMe(k, no) ? '네가' : `${n(no)}이(가)`);
  const say = (x: string, o: Partial<BotLine> = {}): BotLine => ({ who: '', x, fact: true, ...o });
  switch (k.phase) {
    case 'assign':
      return say(`${k.round}번째 문제 시작. ${k.mode === 'fool' ? '바보형' : '기본형'} · 주제 ${k.topic} · ${k.word ? `네 낱말은 "${k.word}"` : '너는 라이어다. 제시어는 모른다'} · 설명 차례 ${k.order.map(n).join(' → ')}${k.laps > 1 ? ' (두 바퀴)' : ''}`);
    case 'spotlight': {
      const s = k.says.at(-1);
      // 내 설명은 이미 대화에 있다 — 새 대화를 열 때 건넬 기억에만
      return s ? say(`${n(s.no)}의 ${k.laps > 1 ? `${s.lap}바퀴 ` : ''}설명: "${s.text}"`, isMe(k, s.no) ? { own: true } : {}) : null;
    }
    case 'discuss':
      return say(k.bout === 1 ? '설명이 끝났다. 토론 시작' : `다시 토론. ${k.bout}번째 투표를 앞두고 있다`, { fact: undefined });
    case 'tie':
      return say(`동점: ${k.tie?.map((t) => `${n(t.no)} ${t.votes}표`).join(', ') || '표 없음'}. 모두 다시 찍는다`);
    case 'defense':
      return say(`${who(k.accused)} 가장 많이 찍혀 지목됐다. 변론 시작`);
    case 'guess':
      return say(`라이어는 ${k.amLiar ? '너' : n(k.liar)}였다. 이제 라이어가 제시어를 맞힌다`);
    case 'appeal':
      return say(`제시어는 "${k.word}". 라이어의 답 "${k.guess}"은(는) 오답`);
    case 'appealVote':
      return say('라이어가 이의를 냈다. 나머지가 인정할지 정한다', { fact: undefined });
    case 'reveal':
      return say(`결과: ${k.outcome === 'caught' ? '시민 승' : '라이어 승'}. 라이어 ${n(k.liar)} · 제시어 "${k.word}"${k.foolWord ? ` · 라이어가 받은 낱말 "${k.foolWord}"` : ''} · 라이어의 답 ${k.guess ? `"${k.guess}"(${k.guessOk ? '맞음' : '틀림'})` : '없음'}${k.appeal ? ` · 이의 ${k.appeal.passed ? '인정' : '기각'}` : ''} · 점수 ${(k.scores ?? []).map((s) => `${n(s.no)} +${s.got}`).join(', ')}`);
    default:
      return null;
  }
}

/** 듣기에게 알리는 지금 장면 — play = 놀자는 말을 따로 듣는 글(B) */
export function sceneFor(k: LiarScene, play: boolean): string {
  const mine = isMe(k, k.accused), a = seatName(k, k.accused);
  const what: Partial<Record<LiarScene['phase'], string>> = {
    describe: '설명 차례가 도는 중',
    spotlight: '설명 차례가 도는 중',
    discuss: '토론 중',
    vote: '지목 투표 중',
    revote: '재투표 중',
    defense: mine
      ? play ? '도담이 지목되어 변론 중. 도담의 설명을 따지는 말도 있고 친구들끼리 하는 말도 있다' : '도담이 지목되어 변론 중. 친구들 말은 이름이 없어도 거의 도담에게 한 말이다'
      : `${a}이(가) 지목되어 변론 중${play ? '. 이 친구가 이어 쓰는 말은 한 변론이다' : ''}`,
    final: mine ? '도담을 죽일지 살릴지 투표 중' : `${a}을(를) 죽일지 살릴지 투표 중`,
    reveal: '결과가 나온 뒤',
  };
  // ★ R185 — 이번 문제에서 누가 무슨 설명을 했는지 늘 곁에(남의 설명을 짚은 말을 도담 얘기로 듣지 않게)
  const says = k.phase === 'describe' || k.phase === 'spotlight' ? '' : k.says.filter((s) => !s.missing).map((s) => `${seatName(k, s.no)} "${safe(s.text)}"`).join(' · ');
  return `[라이어 게임 · ${what[k.phase] ?? '다음 단계로 넘어가는 중'}]${says ? `\n<채팅>\n이번 문제의 설명: ${says}\n</채팅>` : ''}`;
}
