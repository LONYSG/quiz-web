// =============================================================================
// ★★★ R147 2부 (docs/32) — 관리 프로그램(quizdojang-admin · 다른 프로세스)과 게임 서버의 다리: 안쪽 전용 API /internal/admin/*
//   셋 중 하나라도 틀리면 **없는 길과 똑같이 404**(있다는 것도 알리지 않는다):
//   ① 루프백에서 온 요청만 ② 터널을 거친 머리(CF-Connecting-IP · X-Forwarded-For · Forwarded · CF-Ray · X-Real-IP)가 없음 ③ 두 프로그램만 아는 비밀값 머리(상수 시간 비교)
//   할 수 있는 일: 살아 있는 상태 읽기 · 방 닫기(지금 "방 없어짐" 길 그대로 · end_reason admin_closed) · 한 계정 접속 끊기(방은 나간 것으로) · 점검 공지 밀어 주기
//   + 관리 주소(admin.quizdojang.com)로 온 게임 요청은 404 · 점검 공지(site_notice)를 소켓으로
// =============================================================================
import type { NextFunction, Request, Response } from 'express';
import express from 'express';
import { siteUpdateAt, type SiteUpdate } from '@quiz/shared';
import type { Server, Socket } from 'socket.io';
import { config } from './config.js';
import { internalAllowed } from './security/internalGate.js';
import { hostOnly } from './site.js';
import { allRooms, findRoomByCodeOrId, getRoomOfAccount } from './rooms/registry.js';
import { emitToSocket, leaveIoRoom } from './rooms/emit.js';
import { destroyRoom } from './rooms/lifecycle.js';
import { soloActiveCount } from './solo/engine.js';
import { drawSoloActive } from './drawsolo/engine.js';
import { reloadDrawSolo } from './drawsolo/settings.js';
import { retryMoney } from './bot/money.js';
import { reloadBotSettings } from './bot/settings.js';
import { query } from './db/pool.js';
import { logLine } from './log.js';


let io: Server | null = null;
/** 방 닫기 · 내보내기에 쓰는 게임 쪽 함수(소켓 모듈이 넘긴다 — 고리 import 를 피한다) */
let hooks: { eject: (roomId: string, accountId: string) => void; abortQuestion: (roomId: string) => void } | null = null;
export function bindAdminBridge(server: Server, h: NonNullable<typeof hooks>): void {
  io = server;
  hooks = h;
}

/** 관리 주소 Host 인가 */
export const isAdminHost = (host: string | undefined): boolean => config.adminHostnames.includes(hostOnly(host));

const notFound = (res: Response): void => {
  res.status(404).type('text/plain').send('Not Found');
};

/** 관리 주소 Host 로 온 게임 요청 — 404(모든 길 · /healthz 포함) */
export function adminHostBlock(req: Request, res: Response, next: NextFunction): void {
  if (isAdminHost(req.headers.host)) {
    notFound(res);
    return;
  }
  next();
}

const sockets = (): Socket[] => (io ? [...io.sockets.sockets.values()] : []);
const accountOf = (s: Socket): string | null => (s.data as { session?: { accountId?: string } } | undefined)?.session?.accountId ?? null;

/** 한 계정의 접속을 끊는다 — 방에 있으면 먼저 "나간 것"으로(방장이면 넘김 — ejectPlayer 길) */
export function kickAccount(accountId: string): number {
  const room = getRoomOfAccount(accountId);
  if (room && hooks) hooks.eject(room.id, accountId);
  let n = 0;
  for (const s of sockets()) {
    if (accountOf(s) === accountId) {
      s.emit('auth.revoked', { reason: 'admin' });
      s.disconnect(true);
      n += 1;
    }
  }
  return n;
}

// ── 점검 공지(site_notice) — 켜진 것 하나 · 들어올 때 한 번 + 바뀌는 순간 모두에게
export interface NoticeView {
  id: string;
  text: string;
  endsAt: number;
}
/** ★★★ R169 — 끄기 직전 방 사람들에게 */
export const RESTART_NOTICE = '서버가 곧 다시 켜져요. 이 방은 사라지니 1분 뒤에 새로 만들어 주세요.';
let noticeCache: { at: number; v: NoticeView | null } = { at: 0, v: null };
export async function currentNotice(force = false): Promise<NoticeView | null> {
  if (!force && Date.now() - noticeCache.at < 15_000) return noticeCache.v && noticeCache.v.endsAt > Date.now() ? noticeCache.v : null;
  try {
    const r = await query<{ id: string; text: string; ends_at: Date }>(`SELECT id::text, text, ends_at FROM site_notice WHERE active AND starts_at <= now() AND ends_at > now() ORDER BY id DESC LIMIT 1`);
    const row = r.rows[0];
    noticeCache = { at: Date.now(), v: row ? { id: row.id, text: row.text, endsAt: row.ends_at.getTime() } : null };
  } catch {
    noticeCache = { at: Date.now(), v: null };
  }
  return noticeCache.v;
}
export async function pushNotice(): Promise<void> {
  const v = await currentNotice(true);
  io?.emit('site.notice', v);
}
export function sendNoticeTo(socket: Socket): void {
  void currentNotice().then((v) => {
    if (v) socket.emit('site.notice', v);
  });
}

// ── ★★★ R175 — 새벽 예약 배포 공지: 예약 장치(ops/server/deploy-plan.mjs)가 1분마다 같은 시각을 알려 준다(메모리에만 — 다시 켜져도 1분 안에 다시 온다)
let updateAt: number | null = null;
const currentUpdate = (): number | null => siteUpdateAt(updateAt, Date.now());
/** 들어올 때마다(없으면 null — 배포가 끝나 다시 붙은 화면의 띠를 내린다) */
export function sendUpdateTo(socket: Socket): void {
  socket.emit('site.update', { at: currentUpdate() } satisfies SiteUpdate);
}

/** 검사 전용(/debug/site-update) — 한 계정의 화면에만 */
export function testUpdateFor(accountId: string, at: number | null): number {
  const mine = sockets().filter((s) => accountOf(s) === accountId);
  for (const s of mine) s.emit('site.update', { at } satisfies SiteUpdate);
  return mine.length;
}

export function adminInternalRouter(): express.Router {
  const r = express.Router();
  r.use((req, res, next) => {
    if (!internalAllowed(req.socket.remoteAddress, req.headers, config.adminInternalSecret)) {
      notFound(res);
      return;
    }
    next();
  });
  r.use(express.json({ limit: '4kb' }));
  r.get('/live', (_req, res) => {
    const ids = new Set<string>();
    for (const s of sockets()) {
      const a = accountOf(s);
      if (a) ids.add(a);
    }
    const rooms = [...allRooms()].map((room) => ({
      code: room.code,
      kind: room.settings.mode ?? 'quiz',
      state: room.state,
      questionIndex: room.game?.questionIndex ?? null,
      players: room.players.size,
      maxPlayers: room.maxPlayers ?? 10,
      bot: !!room.bot, // ★ R178
      host: room.players.get(room.hostAccountId)?.nickname ?? null,
      createdAt: room.createdAt,
      locked: !!room.password,
      people: [...room.players.values()].map((p) => ({ accountId: p.accountId, nickname: p.nickname, connected: p.connected })),
    }));
    res.json({ online: ids.size, onlineIds: [...ids], rooms, soloActive: soloActiveCount() + drawSoloActive() });
  });
  r.post('/close-room', (req, res) => {
    const room = findRoomByCodeOrId(String(req.body?.code ?? ''));
    if (!room) {
      res.json({ ok: false, people: 0 });
      return;
    }
    const people = room.players.size;
    hooks?.abortQuestion(room.id);
    for (const p of room.players.values()) {
      if (!p.socketId) continue;
      emitToSocket(p.socketId, 'room.kicked', { roomId: room.id, banned: false, admin: true });
      leaveIoRoom(p.socketId, room.id);
    }
    destroyRoom(room.id, 'admin_closed', '★ 운영자가 관리 페이지에서 닫음');
    logLine('admin', '방 닫음', { room: room.id, people });
    res.json({ ok: true, people });
  });
  r.post('/kick', (req, res) => {
    const id = String(req.body?.accountId ?? '');
    if (!/^\d{1,19}$/.test(id)) {
      res.json({ ok: false, sockets: 0 });
      return;
    }
    const n = kickAccount(id);
    logLine('admin', '접속 끊음', { account: id, sockets: n });
    res.json({ ok: true, sockets: n });
  });
  // ★★★ R169 — 끄기 바로 전 "곧 다시 켜져요" 한 줄: 방에 있는 사람에게만(배포 장치 · 되돌리기가 부른다 — ops/server/07-deploy-install.sh)
  //   점검 공지와 같은 토스트 부품 · DB(site_notice)에는 안 남긴다(다시 켜지면 뜻이 없다)
  r.post('/restarting', (_req, res) => {
    const v: NoticeView = { id: `restart-${Date.now()}`, text: RESTART_NOTICE, endsAt: Date.now() + 60_000 };
    let people = 0;
    for (const room of allRooms())
      for (const p of room.players.values()) {
        if (!p.socketId) continue;
        emitToSocket(p.socketId, 'site.notice', v);
        people += 1;
      }
    logLine('admin', '곧 다시 켬 알림', { people });
    res.json({ ok: true, people });
  });
  r.post('/update-plan', (req, res) => {
    const at = req.body?.at ?? null;
    const next = siteUpdateAt(at, Date.now());
    if (at !== null && next === null) {
      res.status(400).json({ ok: false });
      return;
    }
    if (next !== currentUpdate()) {
      updateAt = next;
      io?.emit('site.update', { at: next, postponed: next === null && req.body?.postponed === true } satisfies SiteUpdate);
      logLine('admin', next ? '업데이트 공지 켬' : '업데이트 공지 내림', { at: next ? new Date(next).toISOString() : null });
    }
    res.json({ ok: true });
  });
  // ★★★ R178 — 관리 페이지가 도담 설정을 바꿨다 → 다시 읽는다(값은 싣지 않는다 — DB 가 정본)
  r.post('/bot-settings', async (_req, res) => {
    const s = await reloadBotSettings();
    retryMoney(); // ★ R180 — 열쇠 · 크레딧을 고친 뒤 저장하면 바로 다시 해 본다 · 시작하는 날이 바뀌었으면 다시 센다
    res.json({ ok: true, open: s.open });
  });
  // ★ R181 — 솔로 그림왕 설정도 같은 길(다음 판부터 먹는다)
  r.post('/drawsolo-settings', async (_req, res) => {
    const s = await reloadDrawSolo();
    res.json({ ok: true, open: s.open });
  });
  r.post('/notice', async (_req, res) => {
    await pushNotice();
    res.json({ ok: true });
  });
  r.use((_req, res) => notFound(res));
  return r;
}
