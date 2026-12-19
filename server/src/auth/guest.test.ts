// ★★★ R162 — 손님(게스트) 단위 시험: 임시 이름 · 다 쓰이면 다른 색 · 방장 차례 · 방 색 · 막기(guard) · 한도
//   DB 를 쓰는 시험(가입 붙이기 · 두 번 받기 · 지우기 · 막기 표 전부)은 scripts/r162-check.mjs(검사 DB · 검사 서버)
import { afterEach, describe, expect, it } from 'vitest';
import {
  GUEST_ADJECTIVES,
  GUEST_GATE,
  GUEST_NOUNS,
  bannedWordOf,
  guestNameOk,
  guestNameSpace,
  nicknameFits,
} from '@quiz/shared';
import { GUEST_LIMITS, countGuestCreate, guestLimitWait, pickGuestName, setGuestLimits } from './guest.js';
import { addPlayer, createRoomObject, generateRoomId, nextHostCandidate, pickColorIndex, resetRegistryForTest } from '../rooms/registry.js';
import { refuseGuest } from '../socket/guard.js';

type Row = { nickname: string; member: boolean; colors: (number | null)[] };
/** 가짜 DB — 쓰인 이름 표(이름 → 회원? · 손님 색들) */
function fakeDb(used: Map<string, { member: boolean; colors: number[] }>) {
  return async <R,>(_sql: string, params: unknown[]): Promise<{ rows: R[] }> => {
    const names = params[0] as string[];
    const rows: Row[] = names.filter((n) => used.has(n)).map((n) => ({ nickname: n, member: used.get(n)!.member, colors: used.get(n)!.colors }));
    return { rows: rows as unknown as R[] };
  };
}

describe('임시 이름 낱말 표', () => {
  it('꾸밈말 200 이상 × 이름 200 이상 · 겹침 없음 · 짝 4만 가지 이상', () => {
    expect(GUEST_ADJECTIVES.length).toBeGreaterThanOrEqual(200);
    expect(GUEST_NOUNS.length).toBeGreaterThanOrEqual(200);
    expect(new Set(GUEST_ADJECTIVES).size).toBe(GUEST_ADJECTIVES.length);
    expect(new Set(GUEST_NOUNS).size).toBe(GUEST_NOUNS.length);
    expect(guestNameSpace()).toBeGreaterThanOrEqual(40_000);
  });
  it('전체 짝 — 폭 10칸 안 · 금칙어 없음 · 띄어쓰기 없음', () => {
    let bad = 0;
    for (const a of GUEST_ADJECTIVES) for (const n of GUEST_NOUNS) {
      const name = a + n;
      if (!nicknameFits(name) || bannedWordOf(name) || /\s/.test(name) || !guestNameOk(name)) bad += 1;
    }
    expect(bad).toBe(0);
  });
  it('놀림 · 속된 뜻 낱말이 표에 없다(설계 금지 목록)', () => {
    for (const w of ['돼지', '원숭이', '닭', '쥐', '하마', '오징어', '여우', '물개', '복숭아', '바나나', '고추', '가지', '오이', '소시지', '조개', '핫도그', '촛불', '천사', '산타']) {
      expect(GUEST_NOUNS).not.toContain(w);
    }
    for (const w of ['뚱뚱한', '통통한', '못생긴', '멍청한', '뜨거운', '촉촉한', '축축한', '단단한', '딱딱한', '화난', '미친']) {
      expect(GUEST_ADJECTIVES).not.toContain(w);
    }
  });
});

describe('이름 뽑기', () => {
  it('안 쓰인 이름이 있으면 그것(겹침 없음)', async () => {
    const r = await pickGuestName(fakeDb(new Map()));
    expect(r.shared).toBe(false);
    expect(guestNameOk(r.nickname)).toBe(true);
    expect(r.color).toBeGreaterThanOrEqual(0);
    expect(r.color).toBeLessThan(10);
  });
  it('작은 표가 다 쓰임 → 회원이 안 쓰는 이름 + 그 이름 손님들과 다른 색', async () => {
    const adjs = ['졸린', '말랑한'];
    const nouns = ['수달', '고래'];
    const used = new Map<string, { member: boolean; colors: number[] }>([
      ['졸린수달', { member: true, colors: [] }],
      ['졸린고래', { member: true, colors: [] }],
      ['말랑한수달', { member: true, colors: [] }],
      ['말랑한고래', { member: false, colors: [0, 1, 2, 3, 4, 5, 6, 7, 8] }],
    ]);
    for (let i = 0; i < 30; i += 1) {
      const r = await pickGuestName(fakeDb(used), adjs, nouns);
      expect(r.shared).toBe(true);
      expect(r.nickname).toBe('말랑한고래'); // 회원 이름은 주지 않는다
      expect(r.color).toBe(9); // 남은 색 하나
    }
  });
  it('다 쓰임 — 같은 이름 손님이 가장 적은 이름을 고른다', async () => {
    const used = new Map<string, { member: boolean; colors: number[] }>([
      ['졸린수달', { member: false, colors: [1, 2, 3] }],
      ['졸린고래', { member: false, colors: [4] }],
    ]);
    const r = await pickGuestName(fakeDb(used), ['졸린'], ['수달', '고래']);
    expect(r.nickname).toBe('졸린고래');
    expect(r.color).not.toBe(4);
  });
});

describe('방 — 손님 색 · 방장 넘겨받기 차례', () => {
  afterEach(() => resetRegistryForTest());
  it('손님은 자기 프로필 색이 비어 있으면 그 색 · 차 있으면 가장 작은 빈 색', () => {
    const room = createRoomObject(generateRoomId(), '방', '1');
    addPlayer(room, '1', '회원', 's1');
    expect(room.players.get('1')!.colorIndex).toBe(0);
    addPlayer(room, '2', '졸린수달', 's2', null, { isGuest: true, guestColor: 7 });
    expect(room.players.get('2')!.colorIndex).toBe(7);
    addPlayer(room, '3', '졸린수달', 's3', null, { isGuest: true, guestColor: 7 });
    expect(room.players.get('3')!.colorIndex).toBe(1);
    expect(pickColorIndex(room, 7)).toBe(2);
  });
  it('방장이 나가면 회원에게 먼저 · 회원이 없으면 가장 먼저 들어온 손님', () => {
    const room = createRoomObject(generateRoomId(), '방', 'h');
    addPlayer(room, 'h', '방장', 'sh');
    addPlayer(room, 'g1', '손님1', 's1', null, { isGuest: true, guestColor: 1 });
    addPlayer(room, 'g2', '손님2', 's2', null, { isGuest: true, guestColor: 2 });
    addPlayer(room, 'm', '회원', 'sm');
    expect(nextHostCandidate(room, 'h')?.accountId).toBe('m');
    room.players.get('m')!.connected = false;
    expect(nextHostCandidate(room, 'h')?.accountId).toBe('g1');
  });
  it('방 안에서 가입하면 다시 붙을 때 손님 표시가 풀린다', () => {
    const room = createRoomObject(generateRoomId(), '방', 'h');
    addPlayer(room, 'g', '졸린수달', 's', null, { isGuest: true, guestColor: 3, ip: '1.2.3.4' });
    expect(room.players.get('g')!.guestIp).toBe('1.2.3.4');
    addPlayer(room, 'g', '새이름', 's', null, { isGuest: false, guestColor: null });
    expect(room.players.get('g')!.isGuest).toBe(false);
    expect(room.players.get('g')!.guestIp).toBeUndefined();
  });
});

describe('막기 — 소켓 guard', () => {
  it('손님이면 GUEST + 막힌 것 · 회원은 통과', () => {
    const sent: unknown[] = [];
    const socket = { emit: (ev: string, p: unknown) => sent.push([ev, p]) } as never;
    expect(refuseGuest(socket, { accountId: '1', nickname: 'a', sessionId: 's', avatarV: null, isGuest: false }, 'room')).toBe(false);
    expect(sent).toHaveLength(0);
    expect(refuseGuest(socket, { accountId: '1', nickname: 'a', sessionId: 's', avatarV: null, isGuest: true }, 'room')).toBe(true);
    expect(sent[0]).toEqual(['error', { code: 'GUEST', message: GUEST_GATE.room, detail: 'room' }]);
  });
});

describe('만들기 한도(IP)', () => {
  afterEach(() => setGuestLimits(10, 30));
  it('1시간 10개 · 하루 30개(상수) — 시험에서 바꿀 수 있다', () => {
    expect(GUEST_LIMITS).toEqual({ perIpHour: 10, perIpDay: 30 });
    setGuestLimits(3, 5);
    for (let i = 0; i < 3; i += 1) {
      expect(guestLimitWait('9.9.9.9')).toBe(0);
      countGuestCreate('9.9.9.9');
    }
    expect(guestLimitWait('9.9.9.9')).toBeGreaterThan(0);
    expect(guestLimitWait('8.8.8.8')).toBe(0); // 다른 IP 는 그대로
  });
});
