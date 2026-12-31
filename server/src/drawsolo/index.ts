// =============================================================================
// ★★★ R181 — 솔로 그림왕 소켓 이벤트(혼자 하기 스위치 SOLO 안에서)
//   화면 → 서버: drawsolo.start · .sync · .stroke · .fill · .undo · .redo · .clear · .item { kind, left } · .submit { auto } · .next · .resume · .quit · .close · .report { text, device }
//     ★ R182 — 그리기 · 아이템 · 제출에는 { run, n(선은 round), rr } · 다음 · 제보에는 { run, n } · 이어 하기에는 { run }. run 이 없으면 배포 전에 열어 둔 옛 화면이다 → 새로고침을 권한다
//   서버 → 화면: drawsolo.state(판의 지금 모습 전부) · drawsolo.none(판 없음) · drawsolo.reported { n, error } ·
//               그림판 부품이 듣는 draw.fill · draw.undo · draw.redo · draw.ops · draw.clear · draw.hist(같이 하기와 같은 꼴 — round = 몇 번째 그림)
// =============================================================================

import type { Socket } from 'socket.io';
import { DRAW_SOLO_MEMO_MAX, cleanDevice, isDrawSoloItem, type DrawSoloItem } from '@quiz/shared';
import { config } from '../config.js';
import { getRoomOfAccount } from '../rooms/registry.js';
import { WindowCounter } from '../security/limits.js';
import { on, parseObject, parseString, sayError, type SocketData } from '../socket/guard.js';
import { soloRunning } from '../solo/engine.js';
import { attachDrawSolo, drawSoloClose, drawSoloItem, drawSoloNext, drawSoloQuit, drawSoloReport, drawSoloResume, drawSoloSheet, drawSoloStroke, drawSoloSubmit, startDrawSolo, type At } from './engine.js';

const none = { parse: () => ({}) };
const numOf = (v: unknown): number | null => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < 100_000 ? v : null);
/** 판 · 장 · 변경 횟수 */
const atOf = (o: Record<string, unknown> | null): At => ({ run: parseString(o?.run, 1, 20), n: numOf(o?.n ?? o?.round), rr: numOf(o?.rr) });
const withAt = { parse: (raw: unknown) => ({ at: atOf(parseObject(raw)) }) };
/** 옛 화면이면 알리고 true */
const stale = (s: Socket, at: At): boolean => {
  if (at.run !== null) return false;
  sayError(s, 'BAD_REQUEST', '화면이 새로워졌어요. 새로고침한 뒤 이어 해 주세요.');
  return true;
};
const reports = new WindowCounter(60_000, 20);

export function registerDrawSoloHandlers(socket: Socket): void {
  if (!config.solo) return;
  on(socket, 'drawsolo.start', none, async ({ socket: s, session }) => {
    if (getRoomOfAccount(session.accountId)) return sayError(s, 'ALREADY_HAS_ROOM', '방에서 나온 뒤 혼자 하기를 할 수 있어요.');
    if (soloRunning(session.accountId)) return sayError(s, 'INVALID_STATE', '하던 퀴즈를 끝낸 뒤 할 수 있어요.');
    const no = await startDrawSolo(s, session.accountId, (s.data as SocketData).site ?? null);
    if (no) sayError(s, 'INVALID_STATE', no);
  });
  on(socket, 'drawsolo.sync', none, async ({ socket: s, session }) => {
    if (!(await attachDrawSolo(s, session.accountId))) s.emit('drawsolo.none', {});
  });
  on<{ at: At; id: string; color: unknown; width: unknown; pts: unknown }>(
    socket,
    'drawsolo.stroke',
    {
      parse: (raw) => {
        const o = parseObject(raw), id = parseString(o?.id, 1, 32);
        return o && id !== null ? { at: atOf(o), id, color: o.color, width: o.width, pts: o.pts } : null;
      },
    },
    ({ session, payload }) => void drawSoloStroke(session.accountId, payload.at, payload),
  );
  on<{ at: At; id: string; x: unknown; y: unknown; color: unknown }>(
    socket,
    'drawsolo.fill',
    {
      parse: (raw) => {
        const o = parseObject(raw), id = parseString(o?.id, 1, 32);
        return o && id !== null ? { at: atOf(o), id, x: o.x, y: o.y, color: o.color } : null;
      },
    },
    ({ socket: s, session, payload }) => void (stale(s, payload.at) || drawSoloSheet(session.accountId, payload.at, payload)),
  );
  for (const what of ['undo', 'redo', 'clear'] as const) on<{ at: At }>(socket, `drawsolo.${what}`, withAt, ({ socket: s, session, payload }) => void (stale(s, payload.at) || drawSoloSheet(session.accountId, payload.at, what)));
  on<{ at: At; kind: DrawSoloItem; left: number | null }>(
    socket,
    'drawsolo.item',
    { parse: (raw) => { const o = parseObject(raw); return isDrawSoloItem(o?.kind) ? { at: atOf(o), kind: o.kind, left: numOf(o.left) } : null; } },
    async ({ socket: s, session, payload }) => {
      const r = stale(s, payload.at) ? { error: '' } : await drawSoloItem(session.accountId, payload.at, payload.kind, payload.left);
      if ('error' in r) {
        if (r.error) sayError(s, 'BAD_REQUEST', r.error);
        s.emit('drawsolo.itemDone', { ok: false });
        return;
      }
      if (r.balance !== null) s.emit('points.changed', { balance: r.balance });
      s.emit('drawsolo.itemDone', { ok: true });
    },
  );
  on<{ at: At; auto: boolean }>(
    socket,
    'drawsolo.submit',
    { parse: (raw) => { const o = parseObject(raw); return { at: atOf(o), auto: o?.auto === true }; } },
    ({ socket: s, session, payload }) => void (stale(s, payload.at) || drawSoloSubmit(session.accountId, payload.at, payload.auto)),
  );
  on<{ at: At }>(socket, 'drawsolo.next', withAt, async ({ socket: s, session, payload: { at } }) => {
    if (!stale(s, at) && at.n !== null) await drawSoloNext(session.accountId, at.run, at.n);
  });
  on<{ at: At }>(socket, 'drawsolo.resume', withAt, ({ socket: s, session, payload: { at } }) => void (stale(s, at) || drawSoloResume(session.accountId, at.run)));
  on(socket, 'drawsolo.quit', none, async ({ socket: s, session }) => {
    if (!(await drawSoloQuit(session.accountId))) s.emit('drawsolo.none', {});
  });
  on(socket, 'drawsolo.close', none, ({ session }) => drawSoloClose(session.accountId));
  on<{ run: string | null; n: number; text: string; device: Record<string, unknown> }>(
    socket,
    'drawsolo.report',
    {
      parse: (raw) => {
        const o = parseObject(raw), n = numOf(o?.n);
        if (n === null) return null;
        const text = typeof o?.text === 'string' ? o.text.normalize('NFC').replace(/[\s\u0000-\u001f]+/g, ' ').trim().slice(0, DRAW_SOLO_MEMO_MAX) : '';
        return { run: parseString(o?.run, 1, 20), n, text, device: cleanDevice(parseObject(o?.device) ?? {}) };
      },
    },
    async ({ socket: s, session, payload }) => {
      const error = reports.hit(session.accountId) ? await drawSoloReport(session.accountId, payload.run, payload.n, payload.text, payload.device) : '너무 빨라요. 잠시 뒤에 다시 보내 주세요.';
      s.emit('drawsolo.reported', { n: payload.n, error });
    },
  );
}
