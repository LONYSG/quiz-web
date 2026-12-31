// =============================================================================
// ★★★ R118 (docs/24 4절) — 혼자 하기 소켓 이벤트. 스위치 SOLO 가 꺼져 있으면 전부 거절(INVALID_STATE) — 오늘과 같다.
//
//   화면 → 서버: solo.start { items?, royal? }(★★ R129 왕도는 있다) · solo.answer { n, text } · solo.away { n } · solo.quit {} · solo.sync {} · ★ R123 solo.item { n, kind } · solo.next { n, skip? }(R126 skip = 곧바로 다음 문제) · ★★★ R139 solo.giveup { n }(포기 = 시간 초과 길)
//   서버 → 화면: solo.started { lives, firstAt }(★ R124 카운트다운 끝 · 첫 문제가 나가는 때) · solo.question · solo.result · solo.end · solo.state(다시 붙음) · solo.none(도는 판 없음) ·
//               ★ R123 solo.wrong { n }(틀린 답 즉시) · solo.item { n, kind, text, items } · solo.count { n, countAt, nextAt }(해설 중 Enter)
//   ★★★ R128 D — 화면 → 서버: solo.pause { n, why }(해설 때만) · solo.resume {} / 서버 → 화면: solo.paused { n, pausedAt, why } · solo.resumed { firstAt, lives, correct } ·
//               solo.state 에 pausedAt(멈춘 판) · 멈춘 판은 서버를 다시 켜도 solo.sync · 접속 때 DB 에서 되살아난다
//   ★ 방에 있는 사람은 솔로를 시작할 수 없고, 솔로 중에는 방에 들어갈 수 없다(방 쪽은 socket/index.ts 가 soloRunning 을 본다).
// =============================================================================

import type { Socket } from 'socket.io';
import { SOLO, isSoloItemKind, soloItemCounts, type SoloItemCounts, type SoloItemKind } from '@quiz/shared';
import { config } from '../config.js';
import { drawSoloRunning } from '../drawsolo/engine.js';
import { getRoomOfAccount } from '../rooms/registry.js';
import { on, parseObject, sayError, sendError, type SocketData } from '../socket/guard.js';
import { attachSoloOrPaused, isPauseWhy, soloAnswer, soloAway, soloGiveup, soloItem, soloNext, soloPause, soloQuit, soloResume, startSolo } from './engine.js';

const OFF = '혼자 하기가 아직 열리지 않았어요.';
const nOf = (obj: Record<string, unknown> | null): number | null => (obj && typeof obj.n === 'number' && Number.isInteger(obj.n) && obj.n > 0 && obj.n < 100_000 ? obj.n : null);

export function registerSoloHandlers(socket: Socket): void {
  // ★ R123 — 시작 전에 고른 아이템(0~3개씩 · 모르는 값은 0)
  // ★★ R129 — royal: true(값 확인 없이) · 숫자(화면이 본 값 — 다르면 서버가 시작하지 않는다) · 그 밖은 안 삼
  on<{ items: SoloItemCounts; royal: boolean | number }>(
    socket,
    'solo.start',
    {
      parse: (raw) => {
        const o = parseObject(raw);
        const r = o?.royal;
        return { items: soloItemCounts(o?.items), royal: r === true ? true : typeof r === 'number' && Number.isInteger(r) && r > 0 && r < 1000 ? r : false };
      },
    },
    async ({ socket: s, session, payload }) => {
    // ★★ R124 — 도착 시각 = 카운트다운의 기준(화면은 누른 순간부터 3 · 2 · 1)
    const arrivedAt = Date.now();
    if (!config.solo) return sayError(s, 'INVALID_STATE', OFF);
    if (getRoomOfAccount(session.accountId)) {
      const m = '방에서 나온 뒤 혼자 하기를 할 수 있어요.';
      return sayError(s, 'ALREADY_HAS_ROOM', m);
    }
    if (drawSoloRunning(session.accountId)) return sayError(s, 'INVALID_STATE', '그림왕을 끝낸 뒤 할 수 있어요.');
    const fail = await startSolo(s, session.accountId, (s.data as SocketData).site ?? null, payload.items, arrivedAt, payload.royal);
    // ★ R123 — 사람 말이 제목(오류 코드는 화면에 안 보인다)
    if (fail?.code === 'GUEST') sendError(s, 'GUEST', 'item', fail.message);
    else if (fail) sayError(s, fail.code === 'RATE' ? 'RATE_LIMITED' : fail.code === 'NO_QUESTIONS' ? 'NOT_ENOUGH_QUESTIONS' : 'INVALID_STATE', fail.message);
    },
  );

  on<{ n: number; text: string }>(
    socket,
    'solo.answer',
    {
      parse: (raw) => {
        const obj = parseObject(raw);
        const n = nOf(obj);
        if (n === null || typeof obj!.text !== 'string' || obj!.text.length > SOLO.ANSWER_MAX_LEN) return null;
        return { n, text: obj!.text };
      },
    },
    ({ session, payload }) => {
      if (!config.solo) return;
      // ★ 도착 시각을 먼저 — 판정은 동기(await 없음)
      soloAnswer(session.accountId, payload.n, payload.text, Date.now());
    },
  );

  on<{ n: number; why: string; key: string }>(
    socket,
    'solo.away',
    {
      parse: (raw) => {
        const o = parseObject(raw);
        const n = nOf(o);
        const s = (v: unknown) => (typeof v === 'string' ? v.replace(/[^\w+:-]/g, '').slice(0, 24) : '');
        return n === null ? null : { n, why: s(o?.why), key: s(o?.key) };
      },
    },
    ({ session, payload }) => {
      if (!config.solo) return;
      // ★★★ R161 4-3 — 벗어남 까닭을 서버 기록에(찬종 12-19 gidp "벗어난 적이 없는데") — hidden · blur2s(PC 2초 넘게 초점 잃음) · blur(휴대폰) · 직전 키
      console.log(`[solo] away ${session.accountId} n=${payload.n} why=${payload.why || '-'} key=${payload.key || '-'}`);
      soloAway(session.accountId, payload.n);
    },
  );

  // ★★★ R139 1-A — 포기(목숨 −1 · 시간 초과 길) — 문제 푸는 중만 · n 이 지금 문제와 다르면 버린다
  on<{ n: number }>(
    socket,
    'solo.giveup',
    {
      parse: (raw) => {
        const n = nOf(parseObject(raw));
        return n === null ? null : { n };
      },
    },
    ({ session, payload }) => {
      if (!config.solo) return;
      soloGiveup(session.accountId, payload.n, Date.now());
    },
  );

  // ★★ R123 — 아이템 쓰기(힌트 · 초성 · 넘기기)
  on<{ n: number; kind: SoloItemKind }>(
    socket,
    'solo.item',
    {
      parse: (raw) => {
        const obj = parseObject(raw);
        const n = nOf(obj);
        return n === null || !isSoloItemKind(obj!.kind) ? null : { n, kind: obj!.kind };
      },
    },
    ({ socket: s, session, payload }) => {
      if (!config.solo) return;
      if (soloItem(session.accountId, payload.n, payload.kind, Date.now()) !== 'ok') s.emit('solo.itemRejected', { n: payload.n, kind: payload.kind });
    },
  );

  // ★★ R123 — 해설 중 모바일 탭 → 바로 점 카운트 · ★★ R126 skip: true(버튼 · PC Enter) → 곧바로 다음 문제
  on<{ n: number; skip: boolean }>(
    socket,
    'solo.next',
    {
      parse: (raw) => {
        const o = parseObject(raw);
        const n = nOf(o);
        return n === null ? null : { n, skip: o?.skip === true };
      },
    },
    ({ session, payload }) => {
      if (!config.solo) return;
      soloNext(session.accountId, payload.n, Date.now(), payload.skip);
    },
  );

  on<Record<string, never>>(socket, 'solo.quit', { parse: () => ({}) }, async ({ socket: s, session }) => {
    if (!config.solo) return sayError(s, 'INVALID_STATE', OFF);
    // ★★★ R168 — 서버를 다시 켠 직후(아직 DB 에서 되살리는 중)에 누른 것도 그 판에 닿게
    if (!soloQuit(session.accountId) && !((await attachSoloOrPaused(s, session.accountId)) && soloQuit(session.accountId))) s.emit('solo.none', {});
  });

  // ★★★ R128 D — 메모리에 없으면 DB 의 멈춘 판을 되살려 붙인다(서버를 다시 켠 뒤 · 다른 기기)
  on<Record<string, never>>(socket, 'solo.sync', { parse: () => ({}) }, async ({ socket: s, session }) => {
    if (!config.solo) return sayError(s, 'INVALID_STATE', OFF);
    if (!(await attachSoloOrPaused(s, session.accountId))) s.emit('solo.none', {});
  });

  // ★★★ R128 D — 해설 때 일시정지(단추 · Alt+P · 화면 밖 · 유튜브 링크) · 이어 하기
  on<{ n: number; why: 'button' | 'away' | 'disconnect' | 'link' }>(
    socket,
    'solo.pause',
    {
      parse: (raw) => {
        const o = parseObject(raw);
        const n = nOf(o);
        return n === null ? null : { n, why: isPauseWhy(o?.why) ? o!.why : 'button' };
      },
    },
    ({ session, payload }) => {
      if (!config.solo) return;
      soloPause(session.accountId, payload.n, payload.why, Date.now());
    },
  );
  on<Record<string, never>>(socket, 'solo.resume', { parse: () => ({}) }, async ({ socket: s, session }) => {
    if (!config.solo) return sayError(s, 'INVALID_STATE', OFF);
    if (getRoomOfAccount(session.accountId)) return sayError(s, 'ALREADY_HAS_ROOM', '방에서 나온 뒤 이어 할 수 있어요.');
    // ★★★ R168 — 끊긴 동안 누른 [이어 하기]는 다시 붙는 순간 온다(되살리기보다 먼저) → 되살린 뒤 이어 한다
    if (!soloResume(session.accountId) && !((await attachSoloOrPaused(s, session.accountId)) && soloResume(session.accountId))) s.emit('solo.none', {});
  });
}
