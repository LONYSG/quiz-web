// ★★ R131 C-2 — 서버 출력 줄 꼴 · 스택 · 같은 오류 되풀이 묶기
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushRepeats, kvText, logErr, logError, resetLogRepeats } from './log.js';

afterEach(() => {
  resetLogRepeats();
  vi.restoreAllMocks();
});

describe('R131 C-2 서버 출력 줄', () => {
  it('key=value — 빈칸 · 따옴표는 감싸고 없는 값은 -', () => {
    expect(kvText({ a: 1, b: 'x y', c: null, d: 'ok' })).toBe(' a=1 b="x y" c=- d=ok');
  });

  it('오류 줄 = [갈래] ★ 무엇 key=value err=… + 스택(들여쓰기)', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    logError('http', '처리 중 오류', new Error('터짐'), { path: '/api/x' }, 1_000);
    const line = String(spy.mock.calls[0]?.[0]);
    expect(line.split('\n')[0]).toBe('[http] ★ 처리 중 오류 path=/api/x err=터짐');
    expect(line).toMatch(/\n {4}at /);
  });

  it('같은 오류는 1분에 한 번 — 나머지는 세어 다음 줄 · 정리 때 "되풀이 n"', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const e = new Error('같은 것');
    expect(logError('socket', 'chat.send 처리 실패', e, { seq: 1 }, 0)).toBe(true);
    for (let i = 0; i < 30; i += 1) expect(logError('socket', 'chat.send 처리 실패', e, { seq: i }, 100 + i)).toBe(false);
    expect(spy).toHaveBeenCalledTimes(1);
    flushRepeats(61_000);
    expect(String(spy.mock.calls[1]?.[0])).toContain('되풀이=30');
    // 1분 뒤 다시 오면 찍는다
    expect(logError('socket', 'chat.send 처리 실패', e, {}, 62_000)).toBe(true);
  });

  it('다른 메시지는 따로 센다', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    logError('db', '쓰기 실패', new Error('a'), {}, 0);
    logError('db', '쓰기 실패', new Error('b'), {}, 1);
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it('logErr — 예전 앞머리 "[game] ★ 판 기록 실패:" 를 갈래 · 무엇으로', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    logErr('[game] ★ 판 기록 실패:', new Error('x'));
    expect(String(spy.mock.calls[0]?.[0]).split('\n')[0]).toBe('[game] ★ 판 기록 실패 err=x');
  });
});
