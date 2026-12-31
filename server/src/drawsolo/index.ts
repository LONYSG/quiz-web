// =============================================================================
// ★★★ R181 — 솔로 그림왕 소켓 이벤트(혼자 하기 스위치 SOLO 안에서)
//   화면 → 서버: drawsolo.start · .sync · .stroke · .fill · .undo · .redo · .clear · .item { n, kind } · .submit { n, auto } · .next { n } · .resume · .quit · .close · .report { n, text, device }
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
import { attachDrawSolo, drawSoloClose, drawSoloItem, drawSoloNext, drawSoloQuit, drawSoloReport, drawSoloResume, drawSoloSheet, drawSoloStroke, drawSoloSubmit, startDrawSolo } from './engine.js';

const none = { parse: () => ({}) };
const numOf = (v: unknown): number | null => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < 100_000 ? v : null);
const withN = { parse: (raw: unknown) => { const n = numOf(parseObject(raw)?.n); return n === null ? null : { n }; } };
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
  on<{ id: string; color: unknown; width: unknown; pts: unknown; round: number | null; rr: number | null }>(
    socket,
    'drawsolo.stroke',
    {
      parse: (raw) => {
        const o = parseObject(raw), id = parseString(o?.id, 1, 32);
        return o && id !== null ? { id, color: o.color, width: o.width, pts: o.pts, round: numOf(o.round), rr: numOf(o.rr) } : null;
      },
    },
    ({ session, payload }) => void drawSoloStroke(session.accountId, payload),
  );
  on<{ id: string; x: unknown; y: unknown; color: unknown }>(
    socket,
    'drawsolo.fill',
    {
      parse: (raw) => {
        const o = parseObject(raw), id = parseString(o?.id, 1, 32);
        return o && id !== null ? { id, x: o.x, y: o.y, color: o.color } : null;
      },
    },
    ({ session, payload }) => void drawSoloSheet(session.accountId, payload),
  );
  for (const what of ['undo', 'redo', 'clear'] as const) on(socket, `drawsolo.${what}`, none, ({ session }) => void drawSoloSheet(session.accountId, what));
  on<{ n: number; kind: DrawSoloItem }>(
    socket,
    'drawsolo.item',
    { parse: (raw) => { const o = parseObject(raw), n = numOf(o?.n); return n === null || !isDrawSoloItem(o?.kind) ? null : { n, kind: o.kind }; } },
    async ({ socket: s, session, payload }) => {
      const r = await drawSoloItem(session.accountId, payload.n, payload.kind);
      if ('error' in r) {
        if (r.error) sayError(s, 'BAD_REQUEST', r.error);
        s.emit('drawsolo.itemDone', { ok: false });
        return;
      }
      if (r.balance !== null) s.emit('points.changed', { balance: r.balance });
      s.emit('drawsolo.itemDone', { ok: true });
    },
  );
  on<{ n: number; auto: boolean }>(
    socket,
    'drawsolo.submit',
    { parse: (raw) => { const o = parseObject(raw), n = numOf(o?.n); return n === null ? null : { n, auto: o?.auto === true }; } },
    ({ session, payload }) => drawSoloSubmit(session.accountId, payload.n, payload.auto),
  );
  on<{ n: number }>(socket, 'drawsolo.next', withN, ({ session, payload }) => drawSoloNext(session.accountId, payload.n));
  on(socket, 'drawsolo.resume', none, ({ session }) => drawSoloResume(session.accountId));
  on(socket, 'drawsolo.quit', none, async ({ socket: s, session }) => {
    if (!(await drawSoloQuit(session.accountId))) s.emit('drawsolo.none', {});
  });
  on(socket, 'drawsolo.close', none, ({ session }) => drawSoloClose(session.accountId));
  on<{ n: number; text: string; device: Record<string, unknown> }>(
    socket,
    'drawsolo.report',
    {
      parse: (raw) => {
        const o = parseObject(raw), n = numOf(o?.n);
        if (n === null) return null;
        const text = typeof o?.text === 'string' ? o.text.normalize('NFC').replace(/[\s\u0000-\u001f]+/g, ' ').trim().slice(0, DRAW_SOLO_MEMO_MAX) : '';
        return { n, text, device: cleanDevice(parseObject(o?.device) ?? {}) };
      },
    },
    async ({ socket: s, session, payload }) => {
      const error = reports.hit(session.accountId) ? await drawSoloReport(session.accountId, payload.n, payload.text, payload.device) : '너무 빨라요. 잠시 뒤에 다시 보내 주세요.';
      s.emit('drawsolo.reported', { n: payload.n, error });
    },
  );
}
