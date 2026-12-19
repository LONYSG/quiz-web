// ★★★ R139 2-A — 라이어 규칙(찬종 12-04 · 12-05 최종본): 설명 = 채팅 첫 글 · 강조 2초(다음 사람 시간을 깎지 않음) · 미제출 ·
//   토론 끝 = 전원(취소 · 나간 사람 빠짐) · 동점 → 동점 창 → 전원 재투표 한 번 → 또 동점 = 못 찾음 · 변론 여러 글 · 맞히기 = 다음 첫 글(널널한 판정) · 점수
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LIAR, liarGuessForms } from '@quiz/shared';

vi.mock('../rooms/systemChat.js', () => ({ broadcastSystem: () => undefined }));
vi.mock('../rooms/emit.js', () => ({ emitRoomPerPlayer: () => undefined }));
vi.mock('../game/question.js', () => ({ broadcastPlayers: () => undefined, finishGame: (room: any) => { room.finished = true; } }));
vi.mock('../db/liar.js', () => ({ insertLiarRound: vi.fn(async () => undefined), recordLiarExperience: vi.fn(async () => undefined) }));

const { makeTopicSet } = await vi.importActual<typeof import('../db/topics.js')>('../db/topics.js');
const eng = await import('./engine.js');

const SET = makeTopicSet({ topic: 'food', nameKo: '음식', kind: 'open', liar: true }, [
  { id: 'f1', name: '떡볶이', variants: ['떡뽀끼'], liar: true },
  { id: 'f2', name: '돈가스', variants: ['돈까스', '포크커틀릿'], liar: true },
  { id: 'f3', name: '김밥', liar: true },
]);

function room(n: number) {
  const players = new Map<string, any>();
  for (let i = 0; i < n; i += 1) players.set(`p${i}`, { accountId: `p${i}`, nickname: `p${i}`, connected: true, score: 0, joinOrder: i });
  return { id: 'R', state: 'LIAR', players, settings: { liarMode: 'basic', minigameRounds: 2 }, game: { gameId: '1', liar: null } } as any;
}
const cur = (r: any) => r.game.liar.cur;
const tick = (r: any, ms: number) => eng.checkLiar(r, Date.now() + ms);

function begin(n = 4) {
  const r = room(n);
  expect(eng.startLiarGame(r, { sets: [SET], loadedAt: 0 }, new Map())).toBe(true);
  // 배정 → 설명
  vi.setSystemTime(Date.now() + LIAR.ASSIGN_MS + 1);
  eng.checkLiar(r, Date.now());
  expect(cur(r).phase).toBe('describe');
  return r;
}

describe('R139 2-A 라이어 규칙', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(1_700_000_000_000);
  });

  it('설명 = 차례인 사람의 채팅 첫 글(채팅 줄에 안 남김) · 강조 2초 · 그 뒤 다음 사람은 30초를 온전히 받는다', () => {
    const r = begin(4);
    const first = cur(r).order[0];
    const other = cur(r).order[1];
    // 차례 아닌 사람의 글 = 보통 채팅
    expect(eng.liarChatGate(r, other, '아무 말')).toEqual({ ok: true });
    const g = eng.liarChatGate(r, first, '빨갛고 매워요');
    expect(g).toEqual({ ok: true, consumed: true });
    expect(cur(r).phase).toBe('spotlight');
    expect(cur(r).spot).toBe(first);
    expect(cur(r).says[0]).toMatchObject({ accountId: first, text: '빨갛고 매워요', missing: false, kind: 'say' });
    // 강조 중에 같은 사람이 또 쳐도 설명이 아니다
    expect(eng.liarChatGate(r, first, '한 번 더')).toEqual({ ok: true });
    vi.setSystemTime(Date.now() + LIAR.SPOTLIGHT_MS + 1);
    eng.checkLiar(r, Date.now());
    expect(cur(r).phase).toBe('describe');
    expect(cur(r).order[cur(r).turn]).toBe(other);
    expect(cur(r).phaseEndsAt - Date.now()).toBe(LIAR.SAY_MS);
  });

  it('키워드가 든 글은 설명이어도 거부 · 시간 안에 못 내면 강조 없이 [미제출](missing)', () => {
    const r = begin(3);
    const first = cur(r).order[0];
    const kw = cur(r).keyword;
    expect(eng.liarChatGate(r, first, `${kw} 맛있다`)).toMatchObject({ ok: false, reason: 'keyword' });
    vi.setSystemTime(Date.now() + LIAR.SAY_MS + 1);
    eng.checkLiar(r, Date.now());
    expect(cur(r).says[0]).toMatchObject({ accountId: first, missing: true, text: '' });
    expect(cur(r).phase).toBe('describe');
    expect(cur(r).turn).toBe(1);
  });

  function toDiscuss(r: any) {
    while (cur(r).phase === 'describe' || cur(r).phase === 'spotlight') {
      vi.setSystemTime(Date.now() + LIAR.SAY_MS + 1);
      eng.checkLiar(r, Date.now());
    }
    expect(cur(r).phase).toBe('discuss');
  }

  it('토론 끝 = 접속한 참가자 전원 · 취소 · 나간 사람은 빠진다', () => {
    const r = begin(4);
    toDiscuss(r);
    for (const a of ['p0', 'p1', 'p2']) eng.liarDiscussEnd(r, a, true);
    expect(cur(r).phase).toBe('discuss'); // 셋 / 넷 — 과반이어도 안 끝남
    eng.liarDiscussEnd(r, 'p2', false); // 취소
    expect(cur(r).discussDone.size).toBe(2);
    eng.liarDiscussEnd(r, 'p2', true);
    r.players.get('p3').connected = false; // 한 사람 나감 → 남은 셋 전원
    eng.checkLiar(r, Date.now());
    expect(cur(r).phase).toBe('vote');
  });

  it('동점 → 동점 창 2초 → 전원 재투표(동점자 아닌 사람도 찍을 수 있다) → 또 동점 = 못 찾음(맞히기 단계)', () => {
    const r = begin(4);
    toDiscuss(r);
    vi.setSystemTime(Date.now() + LIAR.DISCUSS_MS + 1);
    eng.checkLiar(r, Date.now());
    expect(cur(r).phase).toBe('vote');
    // p0 → p1 · p1 → p0 · p2 → p1 · p3 → p0  = 2 : 2
    eng.liarVote(r, 'p0', 'p1');
    eng.liarVote(r, 'p1', 'p0');
    eng.liarVote(r, 'p2', 'p1');
    eng.liarVote(r, 'p3', 'p0');
    expect(cur(r).phase).toBe('tie');
    expect(cur(r).tie.top.sort()).toEqual(['p0', 'p1']);
    vi.setSystemTime(Date.now() + LIAR.TIE_MS + 1);
    eng.checkLiar(r, Date.now());
    expect(cur(r).phase).toBe('revote');
    expect(eng.liarVote(r, 'p0', 'p2')).toBe('ok'); // 동점자 아닌 사람도
    eng.liarVote(r, 'p1', 'p3');
    eng.liarVote(r, 'p2', 'p3');
    eng.liarVote(r, 'p3', 'p2');
    // ★★★ R161 3-2 · 덧 1 — 결과 알림(verdict "또 동점! …") 뒤 맞히기
    expect(cur(r).phase).toBe('verdict');
    expect(cur(r).verdict).toEqual({ kind: 'notfound', who: null, next: 'guess', from: 'revote' });
    vi.setSystemTime(Date.now() + LIAR.VERDICT_MS + 1);
    eng.checkLiar(r, Date.now());
    expect(cur(r).phase).toBe('guess');
    expect(cur(r).outcome).toBe('notfound');
  });

  it('표가 하나도 없어도 동점과 같다(재투표 → 또 없으면 못 찾음)', () => {
    const r = begin(3);
    toDiscuss(r);
    vi.setSystemTime(Date.now() + LIAR.DISCUSS_MS + 1);
    eng.checkLiar(r, Date.now());
    vi.setSystemTime(Date.now() + LIAR.VOTE_MS + 1);
    eng.checkLiar(r, Date.now());
    expect(cur(r).phase).toBe('tie');
    vi.setSystemTime(Date.now() + LIAR.TIE_MS + 1);
    eng.checkLiar(r, Date.now());
    vi.setSystemTime(Date.now() + LIAR.REVOTE_MS + 1);
    eng.checkLiar(r, Date.now());
    expect([cur(r).phase, cur(r).outcome]).toEqual(['verdict', 'notfound']);
    vi.setSystemTime(Date.now() + LIAR.VERDICT_MS + 1);
    eng.checkLiar(r, Date.now());
    expect([cur(r).phase, cur(r).outcome]).toEqual(['guess', 'notfound']);
  });

  it('변론 = 지목된 사람이 20초 동안 보낸 모든 글(채팅에도 남음) → 죽일까 · 라이어를 죽이면 맞히기 = 라이어의 다음 첫 글(채팅 줄에 안 남김)', () => {
    const r = begin(3);
    toDiscuss(r);
    vi.setSystemTime(Date.now() + LIAR.DISCUSS_MS + 1);
    eng.checkLiar(r, Date.now());
    const liar = cur(r).liar;
    const others = cur(r).participants.filter((a: string) => a !== liar);
    for (const a of others) eng.liarVote(r, a, liar);
    eng.liarVote(r, liar, others[0]);
    expect([cur(r).phase, cur(r).accused]).toEqual(['defense', liar]);
    expect(eng.liarChatGate(r, liar, '저 아니에요')).toEqual({ ok: true });
    expect(eng.liarChatGate(r, liar, '진짜로요')).toEqual({ ok: true });
    expect(cur(r).says.filter((s: any) => s.kind === 'defense').map((s: any) => s.text)).toEqual(['저 아니에요', '진짜로요']);
    vi.setSystemTime(Date.now() + LIAR.DEFENSE_MS + 1);
    eng.checkLiar(r, Date.now());
    expect(cur(r).phase).toBe('final');
    for (const a of others) eng.liarFinal(r, a, true);
    expect([cur(r).phase, cur(r).outcome]).toEqual(['verdict', 'caught']);
    expect(cur(r).verdict).toMatchObject({ kind: 'liar', who: liar, next: 'guess' });
    const t0 = Date.now();
    vi.setSystemTime(t0 + LIAR.VERDICT_MS + 1);
    eng.checkLiar(r, Date.now());
    expect([cur(r).phase, cur(r).outcome]).toEqual(['guess', 'caught']);
    expect(cur(r).phaseEndsAt - cur(r).phaseStartedAt).toBe(LIAR.GUESS_MS); // 맞히기 시간은 줄지 않는다
    const g = eng.liarChatGate(r, liar, `정답은 ${cur(r).keyword}인가요?`);
    expect(g).toEqual({ ok: true, consumed: true });
    expect(cur(r).phase).toBe('reveal');
    expect(cur(r).guessOk).toBe(true);
    // 점수: 시민 전원 +1 · 찍은 사람(둘 다) +1 더 = 2 · 들킨 라이어가 맞힘 +1
    expect(cur(r).scores).toEqual({ ...Object.fromEntries(others.map((a: string) => [a, 2])), [liar]: 1 });
  });
});

describe('R139 2-A 7 키워드 답 판정(널널하게 · 오타는 아님)', () => {
  const ok = (t: string, id = 'f2') => eng.liarGuessOk({ set: SET, itemId: id }, t);
  it.each([
    ['돈가스', true],
    ['돈 가스', true],
    ['돈까스', true], // 항목 데이터의 다른 이름
    ['포크 커틀릿', true],
    ['돈가스요', true],
    ['돈가스입니다', true],
    ['돈가스!', true],
    ['정답은 돈가스', true],
    ['답은 돈까스!', true],
    ['아마 돈가스', true],
    ['돈가스인가?', true],
    ['돈가스인가요', true],
    ['돈가스 같아요', true],
    ['돈가스인 것 같아요', true],
    ['돈가스를', true],
    ['돈가수', false], // 오타 — 이의제기로
    ['돈가', false],
    ['김밥', false],
  ])('%s → %s', (t, want) => expect(ok(t)).toBe(want));
  it('떼어 본 꼴 목록', () => {
    expect(liarGuessForms('정답은 떡볶이인 것 같아요?')).toContain('떡볶이');
  });
});
