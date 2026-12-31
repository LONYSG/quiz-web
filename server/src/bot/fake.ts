// =============================================================================
// ★★★ R179 — 가짜 머리(시험용 · 정해진 대로 움직인다)
//   켜는 조건 = 검사 서버(QUIZ_TEST_SERVER=1 — 실 DB 면 부팅 자체를 거부) + BOT_BRAIN=fake + 실 서버 아님(NODE_ENV≠production). 하나라도 어긋나면 켜지지 않는다.
//   시험에서 방마다 바꿀 수 있는 것(FakeMode · 소켓 draw.testBot): 느림 · 침묵 · 오류 · 늦은 답(신호를 무시) · 엉뚱한 값 · 지금 할 행동(say).
// =============================================================================

import { isTestServer } from '../db/testGuard.js';
import type { BotAct, BotBrain, BotLook } from './brain.js';
import { setBotBrain } from './brain.js';
import { logLine } from '../log.js';

/** 전역 setTimeout 으로(시험의 가짜 시계가 먹게) */
const sleep = (ms: number, signal: AbortSignal | null): Promise<void> =>
  new Promise((ok, no) => {
    const t = setTimeout(ok, ms);
    signal?.addEventListener('abort', () => (clearTimeout(t), no(new Error('거둠'))), { once: true });
  });

export interface FakeMode {
  /** 답하기 전에 기다리기 */
  delayMs?: number;
  silent?: boolean;
  fail?: boolean;
  /** 거두라는 신호를 무시하고 끝까지 낸다 */
  deaf?: boolean;
  junk?: boolean;
  /** 다음 생각에서 이것만 낸다(한 번) */
  say?: BotAct[];
  /** 스스로는 말하지 않는다(시킨 것만) */
  quiet?: boolean;
  /** 이 kind 에만 위 고장을 낸다 */
  only?: string;
}
const modes = new Map<string, FakeMode>();
/** 머리가 받은 것(누출 시험) — 방마다 마지막 400개 */
const seen = new Map<string, string[]>();
export const setFakeMode = (roomId: string, m: FakeMode): void => void modes.set(roomId, { ...modes.get(roomId), ...m });
export const fakeSeen = (roomId: string): string[] => seen.get(roomId) ?? [];

const FACE: BotAct[] = [
  { t: 'draw', n: '얼굴', k: 'oval', o: [500, 480, 260, 240], c: '검정', w: 4, f: '노랑' },
  { t: 'draw', n: '왼눈', k: 'oval', o: [410, 420, 24, 30], c: '검정', w: 8 },
  { t: 'draw', n: '오른눈', k: 'oval', o: [590, 420, 24, 30], c: '검정', w: 8 },
  { t: 'draw', n: '입', k: 'curve', p: [[400, 560], [500, 620], [600, 555]], c: '빨강', w: 8 },
  { t: 'draw', n: '모자', k: 'corner', p: [[330, 260], [500, 70], [670, 260]], z: 1, c: '파랑', w: 8 },
];
const HAT: BotAct = { t: 'draw', n: '리본', k: 'curve', p: [[640, 700], [720, 760], [800, 700]], c: '분홍', w: 8 };
const WRONG = ['사과', '우산', '고양이', '자동차', '구름', '비행기', '달팽이', '주전자'];
const JUNK = [null, 7, 'draw', { t: 'draw' }, { t: 'draw', p: [['a', 1]] }, { t: 'draw', o: [1, 2, 3, Infinity] }, { t: 'say', x: { a: 1 } }, { t: 'say', x: '' }, { t: 'guess' }, { t: 'word', use: 'x', shake: 'big' }, { t: 'vote', no: 999 }, { t: 'pick', no: -1, x: 3 }, { t: 'hint', kind: 'answer' }, { t: 'next' }, { t: '없는것' }] as unknown as BotAct[];

export const fakeBrain: BotBrain = {
  name: 'fake',
  open: ({ roomId }) => {
    let g = 0;
    seen.set(roomId, []);
    return {
      async think(look: BotLook, act, signal) {
        const L = seen.get(roomId)!;
        L.push(JSON.stringify(look));
        if (L.length > 400) L.shift();
        const m = modes.get(roomId) ?? {};
        const bad = !m.only || m.only === look.kind;
        const wait = (ms: number) => sleep(ms, bad && m.deaf ? null : signal);
        await wait((bad && m.delayMs) || 60);
        if (bad && m.fail) throw new Error('가짜 오류');
        if (bad && m.silent) return;
        if (bad && m.junk) for (const j of JUNK) act(j);
        const v = look as unknown as { noticed?: boolean; lines?: { who: string }[]; drawings?: { no: number }[] };
        // 시킨 것은 그리기 · 맞히기에서만(그림왕 · 한마디는 그대로)
        if (m.say?.length && !v.drawings) for (const a of m.say.splice(0)) act(a);
        else if (look.kind === 'draw.start') {
          act({ t: 'word', use: 1, shake: 1, speed: 1 });
          for (const s of FACE) {
            act(s);
            await wait(30);
          }
        } else if (look.kind === 'draw.more') {
          if (m.quiet || !v.lines?.some((l) => l.who)) return;
          act({ t: 'say', x: '잠깐만, 더 그려 볼게' });
          act(HAT);
        } else if (look.kind === 'draw.guess') {
          if (m.quiet) return;
          if (v.noticed) act({ t: 'say', x: '나는 알지롱' });
          else act({ t: 'guess', x: WRONG[(g += 1) % WRONG.length] });
        } else if (v.drawings?.length) {
          const no = v.drawings.at(-1)!.no;
          act(look.kind === 'draw.king' ? { t: 'vote', no } : { t: 'pick', no, x: '선이 시원시원해서 자꾸 눈이 가요. 다음에도 그려 줘요!' });
        }
      },
      close: () => undefined,
    };
  },
};

/** 서버를 켤 때 한 번 — 켰으면 true */
export function useFakeBrainIfTest(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.BOT_BRAIN !== 'fake' || !isTestServer(env) || env.NODE_ENV === 'production') return false;
  setBotBrain(fakeBrain);
  logLine('bot', '★ 가짜 머리(검사 서버)');
  return true;
}
