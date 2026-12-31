// ★★★ R178 — 채팅 기록: 모아 쓰기 · DB 끊김 · 나쁜 한 줄 · 끝 있는 줄 · 서버 끌 때
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../db/pool.js', () => ({ query: vi.fn() }));
const log = await import('./log.js');

const ctx = { at: 1, roomId: 'R', gameId: null, mode: 'quiz', phase: 'LOBBY', itemNo: null };
const who = { accountId: '1' };
const dbDown = () => Object.assign(new Error('x'), { code: 'ECONNREFUSED' });
let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => { vi.useFakeTimers(); warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined); });
afterEach(() => { log.resetChatLogForTest(); vi.useRealTimers(); warn.mockRestore(); });

describe('chatContext', () => {
  const room = (o: object) => ({ id: 'R', state: 'LOBBY', settings: { mode: 'draw' }, game: null, ...o }) as any;
  it('로비 · 캐치 · 그림왕 · 라이어 · 퀴즈 · 결과', () => {
    const at = (o: object) => { const c = log.chatContext(room(o), 5); return [c.phase, c.itemNo, c.gameId]; };
    expect(at({})).toEqual(['LOBBY', null, null]);
    expect(at({ state: 'DRAW', game: { gameId: '9', draw: { cur: { phase: 'draw', no: 3 }, king: null } } })).toEqual(['DRAW:draw', 3, '9']);
    expect(at({ state: 'DRAW', game: { gameId: '9', draw: { cur: { phase: 'reveal', no: 3 }, king: {} } } })).toEqual(['DRAW:king', null, '9']);
    expect(at({ state: 'LIAR', game: { gameId: '9', liar: { cur: { phase: 'describe', no: 2 } } } })).toEqual(['LIAR:describe', 2, '9']);
    expect(at({ state: 'QUESTION_ACTIVE', game: { gameId: '9', questionIndex: 4 } })).toEqual(['QUESTION_ACTIVE', 4, '9']);
    expect(at({ state: 'GAME_RESULT', game: { gameId: '9', questionIndex: 4 } })).toEqual(['GAME_RESULT', null, '9']);
  });
});

describe('모아 쓰기', () => {
  it('바로 돌아오고 · 모아서 한 번에 · 봇은 계정 없음', async () => {
    const w = vi.fn(async (_r: readonly any[]) => undefined);
    log.resetChatLogForTest(w);
    log.noteChat(ctx, who, '하나', 'chat');
    log.noteChat(ctx, who, '둘', 'reject', { reason: 'keyword' });
    log.noteBotChat(ctx, '셋', 'chat');
    expect(w).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(log.CHATLOG.FLUSH_MS);
    expect(w).toHaveBeenCalledTimes(1);
    expect(w.mock.calls[0]![0].map((r) => [r.speaker, r.accountId, r.kind, r.reason, r.text])).toEqual([
      ['person', '1', 'chat', null, '하나'], ['person', '1', 'reject', 'keyword', '둘'], ['bot', null, 'chat', null, '셋'],
    ]);
    expect(log.chatLogWaiting()).toBe(0);
  });
  it('DB 가 받지 못하는 글자는 고쳐 넣는다', async () => {
    const w = vi.fn(async (_r: readonly any[]) => undefined);
    log.resetChatLogForTest(w);
    log.noteChat(ctx, who, 'a\u0000b\uD800c😂', 'chat');
    await vi.advanceTimersByTimeAsync(log.CHATLOG.FLUSH_MS);
    expect(w.mock.calls[0]![0][0].text).toBe('ab\uFFFDc😂');
  });
  it('DB 가 죽어도 던지지 않고 들고 있다가 차례대로 다시 쓴다 · 로그에 글이 없다', async () => {
    let up = false;
    const got: string[] = [];
    log.resetChatLogForTest(async (rows: readonly any[]) => { if (!up) throw dbDown(); got.push(...rows.map((r) => r.text)); });
    log.noteChat(ctx, who, '비밀말', 'chat');
    await vi.advanceTimersByTimeAsync(log.CHATLOG.FLUSH_MS);
    expect(() => log.noteChat(ctx, who, '다음', 'chat')).not.toThrow();
    expect(log.chatLogWaiting()).toBe(2);
    up = true;
    await vi.advanceTimersByTimeAsync(log.CHATLOG.RETRY_MS);
    expect(got).toEqual(['비밀말', '다음']);
    expect(JSON.stringify(warn.mock.calls)).not.toContain('비밀말');
  });
  it('못 쓰는 한 줄만 버리고 나머지는 쓴다', async () => {
    const got: string[] = [];
    log.resetChatLogForTest(async (rows: readonly any[]) => {
      if (rows.some((r) => r.text === '나쁨')) throw Object.assign(new Error('x'), { code: '22P05' });
      got.push(...rows.map((r) => r.text));
    });
    for (const t of ['가', '나쁨', '다']) log.noteChat(ctx, who, t, 'chat');
    await vi.advanceTimersByTimeAsync(log.CHATLOG.FLUSH_MS);
    expect(got).toEqual(['가', '다']);
    expect(log.chatLogWaiting()).toBe(0);
  });
  it('줄에 끝이 있다 — 넘으면 오래된 것부터 버린다', async () => {
    const got: string[] = [];
    let up = false;
    log.resetChatLogForTest(async (rows: readonly any[]) => { if (!up) throw dbDown(); got.push(...rows.map((r) => r.text)); });
    for (let i = 0; i < log.CHATLOG.QUEUE_MAX + 50; i += 1) log.noteChat(ctx, who, String(i), 'chat');
    await vi.advanceTimersByTimeAsync(log.CHATLOG.FLUSH_MS);
    expect(log.chatLogWaiting()).toBe(log.CHATLOG.QUEUE_MAX);
    up = true;
    await vi.advanceTimersByTimeAsync(log.CHATLOG.RETRY_MS * 3);
    expect(got[0]).toBe('50');
    expect(got).toHaveLength(log.CHATLOG.QUEUE_MAX);
  });
});

describe('서버를 끌 때', () => {
  it('남은 것을 다 쓴다(여러 묶음)', async () => {
    let n = 0;
    log.resetChatLogForTest(async (rows) => { n += rows.length; });
    for (let i = 0; i < 700; i += 1) log.noteChat(ctx, who, 'x', 'chat');
    expect(await log.drainChatLog()).toBe(0);
    expect(n).toBe(700);
  });
  it('DB 가 답하지 않으면 정한 시간만 기다리고 못 쓴 수를 알린다', async () => {
    log.resetChatLogForTest(() => new Promise(() => undefined));
    log.noteChat(ctx, who, 'x', 'chat');
    const d = log.drainChatLog(1000);
    await vi.advanceTimersByTimeAsync(1100);
    expect(await d).toBe(1);
  });
});
