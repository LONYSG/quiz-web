// ★★★ R142 F — 라이어: 설명 바퀴 2(같은 순서로 두 번 → 토론) · 도중에 나가 3명 미만이면 즉시 끝 · 설명 · 변론 글자 수 자름 · 키워드 거부 안내 문구
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LIAR, SHORT_HANDED_NOTE, validateRoomSettings } from '@quiz/shared';

vi.mock('../rooms/systemChat.js', () => ({ broadcastSystem: () => undefined }));
vi.mock('../rooms/emit.js', () => ({ emitRoomPerPlayer: () => undefined }));
vi.mock('../game/question.js', () => ({ broadcastPlayers: () => undefined, finishGame: (room: any, reason: string, note: string | null) => { room.finished = { reason, note }; } }));
vi.mock('../db/liar.js', () => ({ insertLiarRound: vi.fn(async () => undefined), recordLiarExperience: vi.fn(async () => undefined) }));

const { makeTopicSet } = await vi.importActual<typeof import('../db/topics.js')>('../db/topics.js');
const eng = await import('./engine.js');

const SET = makeTopicSet({ topic: 'food', nameKo: '음식', kind: 'open', liar: true }, [
  { id: 'f1', name: '떡볶이', liar: true },
  { id: 'f2', name: '돈가스', liar: true },
  { id: 'f3', name: '김밥', liar: true },
]);

function room(n: number, laps?: number) {
  const players = new Map<string, any>();
  for (let i = 0; i < n; i += 1) players.set(`p${i}`, { accountId: `p${i}`, nickname: `p${i}`, connected: true, score: 0, joinOrder: i });
  return { id: 'R', state: 'LIAR', players, settings: { liarMode: 'basic', minigameRounds: 2, ...(laps ? { liarLaps: laps } : {}) }, game: { gameId: '1', liar: null } } as any;
}
const cur = (r: any) => r.game.liar.cur;
function begin(n = 4, laps?: number) {
  const r = room(n, laps);
  expect(eng.startLiarGame(r, { sets: [SET], loadedAt: 0 }, new Map())).toBe(true);
  vi.setSystemTime(Date.now() + LIAR.ASSIGN_MS + 1);
  eng.checkLiar(r, Date.now());
  expect(cur(r).phase).toBe('describe');
  return r;
}
const sayAll = (r: any, tag: string) => {
  const order = [...cur(r).order];
  for (const a of order) {
    expect(cur(r).phase).toBe('describe');
    expect(cur(r).order[cur(r).turn]).toBe(a);
    expect(eng.liarChatGate(r, a, `${tag}-${a}`)).toEqual({ ok: true, consumed: true });
    vi.setSystemTime(Date.now() + LIAR.SPOTLIGHT_MS + 1);
    eng.checkLiar(r, Date.now());
  }
};

describe('R142 F 라이어', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(1_700_000_000_000);
  });

  it('F5 설정: 설명 바퀴 1 · 2 만(기본 1) · 그 밖은 거절', () => {
    const base = { questionCount: 10, mode: 'liar', minigameRounds: 5 };
    const ok1 = validateRoomSettings(base);
    expect(ok1.ok && ok1.settings.liarLaps).toBe(1);
    const ok2 = validateRoomSettings({ ...base, liarLaps: 2 });
    expect(ok2.ok && ok2.settings.liarLaps).toBe(2);
    expect(validateRoomSettings({ ...base, liarLaps: 3 }).ok).toBe(false);
    expect(validateRoomSettings({ ...base, liarLaps: 0 }).ok).toBe(false);
  });

  it('F5 한 바퀴(기본) — 모두 한 번 설명하면 토론', () => {
    const r = begin(4);
    sayAll(r, 'a');
    expect(cur(r).phase).toBe('discuss');
    expect(cur(r).says.filter((s: any) => s.kind === 'say')).toHaveLength(4);
  });

  it('F5 두 바퀴 — 같은 순서로 한 번 더 돈 뒤 토론 · 설명마다 바퀴 번호 · 보기에 lap · laps', () => {
    const r = begin(4, 2);
    const order = [...cur(r).order];
    expect(eng.liarView(r, 'p0')).toMatchObject({ lap: 1, laps: 2 });
    sayAll(r, 'a');
    expect(cur(r).phase).toBe('describe');
    expect(cur(r).lap).toBe(2);
    expect(cur(r).order).toEqual(order);
    expect(eng.liarView(r, 'p0')).toMatchObject({ lap: 2, laps: 2 });
    sayAll(r, 'b');
    expect(cur(r).phase).toBe('discuss');
    const says = cur(r).says.filter((s: any) => s.kind === 'say');
    expect(says).toHaveLength(8);
    expect(says.slice(0, 4).every((s: any) => s.lap === 1)).toBe(true);
    expect(says.slice(4).every((s: any) => s.lap === 2)).toBe(true);
  });

  it('F5 두 바퀴 — 둘째 바퀴에 시간 안에 못 내면 [미제출](바퀴 2)', () => {
    const r = begin(3, 2);
    sayAll(r, 'a');
    const first = cur(r).order[0];
    vi.setSystemTime(Date.now() + LIAR.SAY_MS + 1);
    eng.checkLiar(r, Date.now());
    expect(cur(r).says.at(-1)).toMatchObject({ accountId: first, missing: true, lap: 2 });
  });

  it('F3 설명 · 변론 글은 SAY_MAX_CHARS 에서 자른다', () => {
    const r = begin(3);
    const first = cur(r).order[0];
    const long = '가'.repeat(LIAR.SAY_MAX_CHARS + 25);
    eng.liarChatGate(r, first, long);
    expect([...cur(r).says[0].text].length).toBe(LIAR.SAY_MAX_CHARS);
  });

  it('E3 키워드가 든 글 거부 문구', () => {
    const r = begin(3);
    const first = cur(r).order[0];
    expect(eng.liarChatGate(r, first, `${cur(r).keyword}`)).toMatchObject({ ok: false, reason: 'keyword', message: '키워드가 들어간 말은 보낼 수 없어요' });
  });

  it('F4 도중에 방을 나가 2명이 되면 즉시 끝(사람이 모자라 …) · 3명이면 그대로', () => {
    const r = begin(4);
    const liar = cur(r).liar;
    // R143 — 먼저 나가는 사람은 라이어가 아닌 사람(예전엔 order[1] — 4번에 1번 꼴로 라이어라, 둘째 나감이 헛돌아 시험이 흔들렸다)
    r.players.delete(cur(r).order.find((id: string) => id !== liar)!);
    eng.checkLiar(r, Date.now());
    expect(r.finished).toBeUndefined();
    r.players.delete(liar);
    eng.checkLiar(r, Date.now());
    expect(r.finished).toEqual({ reason: 'no_questions', note: SHORT_HANDED_NOTE });
  });

  it('F4 끊기기만 한 사람은 방에 남아 있으면 세지 않는다(복귀 기다림 그대로)', () => {
    const r = begin(3);
    r.players.get(cur(r).order[0]).connected = false;
    eng.checkLiar(r, Date.now());
    expect(r.finished).toBeUndefined();
  });

  it('F4 판을 하나 끝낸 뒤면 completed + 같은 한 줄', () => {
    const r = begin(3);
    r.game.liar.done = 1;
    r.players.delete('p1');
    eng.checkLiar(r, Date.now());
    expect(r.finished).toEqual({ reason: 'completed', note: SHORT_HANDED_NOTE });
  });

  it('C 검사 길 — 배정 단계에서 정한 사람이 설명 순서 맨 앞', () => {
    const r = room(5);
    expect(eng.startLiarGame(r, { sets: [SET], loadedAt: 0 }, new Map())).toBe(true);
    eng.liarTestFirstSpeaker(r, 'p3');
    expect(cur(r).order[0]).toBe('p3');
    expect(new Set(cur(r).order).size).toBe(5);
  });
});
