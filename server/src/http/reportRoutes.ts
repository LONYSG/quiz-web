// =============================================================================
// ★★ 앱 제보 (R061 / D-255) — 🐞 전반적 · 📝 문제 전용 → app_reports(0024)
//
//   POST /api/reports  { kind, text, reasons[], screen, questionIndex?, minigameKey?, questionId?, minigameItem?, device, recent?, at? } → { ok, id }
// ★ R065 — at(최근 목록에서 고른 지난 대상)이 있으면 판 · 미니게임 판은 제보자가 참가한 판에서 찾는다(pastTarget).
//
// ★ 문항 · 판 · 미니게임 판은 **서버가 채운다**(그 계정이 있는 방의 지금 것 — reportContext). 방 밖이면 null.
//   공개 전 문항도 **id 만** 담는다(정답 · 지문은 담지 않는다 — 보고 스크립트가 questions 에서 읽는다).
// ★ 글의 첫 "#2271" / "photo-0303" 은 문항 칸이 비어 있을 때 채운다(있는 id 일 때만).
// ★ 속도 제한 10초 5번(메모리 — 서버가 하나뿐 · 문제 평가와 같은 꼴). 포인트 · 업적 연동 없음.
// =============================================================================

import { createHash } from 'node:crypto';
import type { Request } from 'express';
import { safeRouter } from './safe.js';
import { sweepTimes } from '../security/limits.js';
import { resolveAlias } from '../security/aliases.js';
import { config } from '../config.js';
import { clientErrorsByIp, exemptIp, clientIp as realIp } from '../security/http.js';
import { logError } from '../log.js';
import { REPORT_RATE, parseReportInput, reportRefs, type ReportInput } from '@quiz/shared';
import { readSessionToken, resolveSession } from '../auth/session.js';
import { query } from '../db/pool.js';
import { markSent, myAnswers } from '../game/myAnswers.js';
import { getRoomOfAccount } from '../rooms/registry.js';
import type { Room } from '../rooms/types.js';

export const reportRouter = safeRouter();

const recent = new Map<string, number[]>();
function rateOk(accountId: string, now = Date.now(), max: number = REPORT_RATE.max): boolean {
  sweepTimes(recent, REPORT_RATE.windowMs, now); // ★ R131 B-6 — 오래된 열쇠 지우기
  const list = (recent.get(accountId) ?? []).filter((t) => now - t < REPORT_RATE.windowMs);
  if (list.length >= max) {
    recent.set(accountId, list);
    return false;
  }
  list.push(now);
  recent.set(accountId, list);
  return true;
}

/** ★ R063 (D-256 · R062 흡수) — 로그인 없이 받는 화면은 둘뿐(그 밖은 401) */
export const ANON_SCREENS: ReadonlySet<string> = new Set(['auth', 'password-change']);
/** 비로그인 속도 제한 — ip_hash 기준 10초 3번 */
const ANON_MAX = 3;

/** 원 IP 는 저장하지 않는다 — sha256(ip + 비밀 앞 8자) 앞 16자 */
export function ipHash(ip: string, secret: string): string {
  return createHash('sha256').update(ip + secret.slice(0, 8)).digest('hex').slice(0, 16);
}
/** ★ R107 (D-365) — 진짜 IP 는 security/http 한 곳(옛 함수는 바깥에서 보낸 CF-Connecting-IP · X-Forwarded-For 를 그대로 믿었다) */
function clientIp(req: Request): string {
  return realIp(req).ip;
}

export interface ReportContext {
  roomId: string | null;
  gameId: string | null;
  questionId: string | null;
  questionIndex: number | null;
  minigameKey: string | null;
  minigameRunId: string | null;
  minigameItem: string | null;
}

/** 방의 지금 것 → 맥락 (방 밖이면 전부 null · 클라가 보낸 값은 서버가 모를 때만 쓴다) */
export async function reportContext(room: Room | undefined, input: Pick<ReportInput, 'questionIndex' | 'minigameKey' | 'questionId' | 'minigameItem'>): Promise<ReportContext> {
  const st = room?.state;
  const q = st === 'QUESTION_ACTIVE' || st === 'QUESTION_RESOLVED' || st === 'PAUSED' ? (room?.currentQuestion ?? null) : null;
  const mg = room?.minigame ?? null;
  const spec = mg ? mg.rounds[mg.roundIndex] : undefined;
  return {
    roomId: room?.id ?? null,
    gameId: room ? (room.game?.gameId ?? (st === 'GAME_RESULT' ? (room.result?.gameId ?? null) : null)) : null,
    // ★ 화면이 가리킨 문항(결과 목록 · 로비 목록의 📝)이 먼저 · 없으면 지금 문항
    questionId: input.questionId ?? q?.questionId ?? null,
    questionIndex: input.questionId ? input.questionIndex : (q?.index ?? input.questionIndex),
    minigameKey: mg?.key ?? input.minigameKey,
    minigameRunId: mg ? await mg.dbId.catch(() => null) : null,
    minigameItem: input.minigameItem ?? spec?.itemId ?? null,
  };
}

/** ★ R065 (D-270) — 최근 목록에서 고른 지난 대상: 판 · 미니게임 판은 **제보자가 참가한 판만** 붙인다(없으면 null — 거부하지 않음) */
export interface PastFinders {
  /** 그 문항이 나온 판 중 이 계정이 참가한 판 — at 에 가장 가까운 것 */
  gameOfQuestion: (accountId: string, questionId: string, at: string) => Promise<string | null>;
  /** 그 key 의 미니게임 판 중 이 계정이 참가한 판 — at ±10분 안에서 가장 가까운 것 */
  runOfMinigame: (accountId: string, key: string, at: string) => Promise<{ runId: string; gameId: string | null } | null>;
}
export async function pastTarget(
  ctx: ReportContext,
  accountId: string,
  input: Pick<ReportInput, 'questionId' | 'minigameKey' | 'minigameItem' | 'at'> & { solo?: boolean },
  find: PastFinders,
): Promise<ReportContext> {
  // ★★★ R172 — 혼자 하기에서 본 문제: 같이 하기 판에 붙이지 않는다(같은 문제를 전에 같이 풀었으면 그 판이 붙을 뻔했다)
  if (input.solo) return { ...ctx, roomId: null, gameId: null, minigameKey: null, minigameRunId: null, minigameItem: null };
  if (!input.at) return ctx;
  if (input.questionId) return { ...ctx, gameId: await find.gameOfQuestion(accountId, input.questionId, input.at), minigameKey: null, minigameRunId: null, minigameItem: null };
  if (input.minigameKey) {
    const run = await find.runOfMinigame(accountId, input.minigameKey, input.at);
    return { ...ctx, gameId: run?.gameId ?? null, questionId: null, questionIndex: null, minigameKey: input.minigameKey, minigameRunId: run?.runId ?? null, minigameItem: input.minigameItem ? ctx.minigameItem : null };
  }
  // ★ R066 (D-280) — 연 때 미니게임이 아니었다(일반 제보 · 문제 · 대기실) → 보낼 때 방의 미니게임은 붙이지 않는다
  return { ...ctx, minigameKey: null, minigameRunId: null, minigameItem: null };
}

const pastFinders: PastFinders = {
  gameOfQuestion: async (accountId, questionId, at) => {
    const r = await query<{ id: string }>(
      `SELECT gq.game_id::text AS id FROM game_questions gq
         JOIN game_players gp ON gp.game_id = gq.game_id AND gp.account_id = $1
        WHERE gq.question_id = $2
        ORDER BY abs(extract(epoch FROM gq.started_at - $3::timestamptz)) LIMIT 1`,
      [accountId, questionId, at],
    );
    return r.rows[0]?.id ?? null;
  },
  runOfMinigame: async (accountId, key, at) => {
    const r = await query<{ id: string; game_id: string | null }>(
      `SELECT mr.id::text AS id, mr.game_id::text AS game_id FROM minigame_runs mr
         JOIN minigame_players mp ON mp.run_id = mr.id AND mp.account_id = $1
        WHERE mr.minigame_key = $2 AND mr.started_at BETWEEN $3::timestamptz - interval '10 minutes' AND $3::timestamptz + interval '10 minutes'
        ORDER BY abs(extract(epoch FROM mr.started_at - $3::timestamptz)) LIMIT 1`,
      [accountId, key, at],
    );
    const row = r.rows[0];
    return row ? { runId: row.id, gameId: row.game_id } : null;
  },
};

/** 글의 "#번호" · "photo-0303" — 칸이 비어 있을 때만 · 있는 id 일 때만 */
export async function fillFromText(ctx: ReportContext, text: string, exists: (kind: 'q' | 'm', id: string) => Promise<boolean>): Promise<ReportContext> {
  const refs = reportRefs(text);
  const out = { ...ctx };
  if (!out.questionId && refs.questionId && (await exists('q', refs.questionId))) out.questionId = refs.questionId;
  if (!out.minigameItem && refs.minigameItem && (await exists('m', refs.minigameItem))) out.minigameItem = refs.minigameItem;
  return out;
}

async function existsInDb(kind: 'q' | 'm', id: string): Promise<boolean> {
  const r = kind === 'q' ? await query(`SELECT 1 FROM questions WHERE id = $1`, [id]) : await query(`SELECT 1 FROM minigame_items WHERE item_id = $1 LIMIT 1`, [id]);
  return (r.rowCount ?? 0) > 0;
}

// ★★★ R172 — 이 문제에 내가 낸 틀린 답(제보 창 · 로그인한 본인 것만)
reportRouter.get('/my-answers', async (req, res) => {
  const session = await resolveSession(readSessionToken(req.headers.cookie));
  if (!session) return void res.status(401).json({ ok: false });
  const q = typeof req.query.q === 'string' && /^\d{1,9}$/.test(req.query.q) ? req.query.q : null;
  if (!q) return void res.status(400).json({ ok: false });
  res.setHeader('cache-control', 'no-store');
  res.json({ ok: true, answers: await myAnswers(session.accountId, req.query.solo === '1' ? 'solo' : 'room', q) });
});

reportRouter.post('/', async (req, res) => {
  const session = await resolveSession(readSessionToken(req.headers.cookie));
  const screen = typeof (req.body as { screen?: unknown })?.screen === 'string' ? (req.body as { screen: string }).screen : '';
  // ★ 로그인 전(로그인 · 비밀번호 바꾸기 화면)만 비로그인 허용 — 맥락은 전부 null · ip_hash 로 속도 제한
  const anonHash = session ? null : ANON_SCREENS.has(screen) ? ipHash(clientIp(req), config.sessionSecret) : null;
  if (!session && !anonHash) {
    res.status(401).json({ ok: false });
    return;
  }
  if (!(session ? rateOk(session.accountId) : rateOk(`ip:${anonHash}`, Date.now(), ANON_MAX))) {
    res.status(429).json({ ok: false, message: '너무 빨라요. 잠시 뒤에 다시 보내 주세요.' });
    return;
  }
  const parsed = parseReportInput(req.body);
  if (!parsed.ok) {
    res.status(400).json({ ok: false, message: parsed.error });
    return;
  }
  // ★★ R136 B-6 — 판 중에 화면이 받은 겉 번호(run-123456)로 온 제보 → 진짜 항목 번호
  const v = { ...parsed.value, minigameItem: parsed.value.minigameItem ? (resolveAlias('item', parsed.value.minigameItem) ?? parsed.value.minigameItem) : null };
  let ctx = await reportContext(session ? getRoomOfAccount(session.accountId) : undefined, session ? v : { questionIndex: null, minigameKey: null, questionId: null, minigameItem: null });
  // 클라가 준 문항 번호는 있는 것만
  if (ctx.questionId && v.questionId === ctx.questionId && !(await existsInDb('q', ctx.questionId))) ctx = { ...ctx, questionId: null, questionIndex: null };
  if (ctx.minigameItem && v.minigameItem === ctx.minigameItem && !(await existsInDb('m', ctx.minigameItem))) ctx = { ...ctx, minigameItem: null };
  if (session) ctx = await pastTarget(ctx, session.accountId, v, pastFinders);
  if (session) ctx = await fillFromText(ctx, v.text, existsInDb);
  // ★★★ R172 — 낸 답: 서버가 본 것인지 · 직접 적은 것인지 갈라 둔다
  const submitted = session && ctx.questionId && v.answers.length ? markSent(v.answers, await myAnswers(session.accountId, v.solo ? 'solo' : 'room', ctx.questionId)) : null;
  const r = await query<{ id: string }>(
    `INSERT INTO app_reports (account_id, kind, text, reasons, screen, room_id, game_id, question_id, question_index,
                              minigame_key, minigame_run_id, minigame_item, device, recent, login_hint, ip_hash, submitted_answers)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
     RETURNING id::text`,
    [
      session?.accountId ?? null, v.kind, v.text, v.reasons, v.screen, ctx.roomId, ctx.gameId, ctx.questionId, ctx.questionIndex,
      ctx.minigameKey, ctx.minigameRunId, ctx.minigameItem, JSON.stringify(v.device), v.recent ? JSON.stringify(v.recent) : null,
      session ? null : v.loginHint, anonHash, submitted ? JSON.stringify(submitted) : null,
    ],
  );
  res.json({ ok: true, id: r.rows[0]!.id, questionId: ctx.questionId });
});

// -----------------------------------------------------------------------------
// ★★ R131 C-4 — 화면 오류 자동 보고: POST /api/reports/client-error { message, stack, screen, build, path }
//   DB 에 쓰지 않는다 — 서버 출력 한 줄 `[client-error] …` + 스택 앞 5줄(journald 가 시각을 붙인다).
//   로그인 안 해도 받는다(로그인 화면 오류도) · IP 당 분당 10(SEC_CLIENT_ERROR_PER_IP_MINUTE) · 본문 2KB · 같은 줄은 log.ts 가 1분에 한 번.
// -----------------------------------------------------------------------------
const CLIENT_ERROR_MAX_BYTES = 2048;
const imeSuspectCount = new Map<string, number>();
const short = (v: unknown, n: number): string => (typeof v === 'string' ? v.replace(/[\r\n]+/g, ' ').slice(0, n) : '');

reportRouter.post('/client-error', async (req, res) => {
  const ipc = realIp(req);
  if (!exemptIp(ipc) && !clientErrorsByIp.hit(ipc.ip)) return void res.status(429).json({ ok: false });
  const body = (req.body ?? {}) as Record<string, unknown>;
  if (Buffer.byteLength(JSON.stringify(body)) > CLIENT_ERROR_MAX_BYTES) return void res.status(413).json({ ok: false });
  const message = short(body.message, 300);
  if (!message) return void res.status(400).json({ ok: false });
  const session = await resolveSession(readSessionToken(req.headers.cookie)).catch(() => null);
  // 스택 앞 5줄 — 자리 줄만(크롬 "at f (파일:줄:칸)" · 사파리/파이어폭스 "f@파일:줄:칸") · 첫 줄(메시지 되풀이)은 뺀다
  const frames =
    typeof body.stack === 'string'
      ? body.stack
          .split('\n')
          .map((l) => l.trim().slice(0, 200))
          .filter((l) => /:\d+(:\d+)?\)?$/.test(l))
          .slice(0, 5)
      : [];
  const err = Object.assign(new Error(message), { stack: [message, ...frames].join('\n') });
  logError('client-error', '화면 오류', err, {
    screen: short(body.screen, 40) || '-',
    build: short(body.build, 40) || '-',
    path: short(body.path, 80) || '-',
    account: session?.accountId ?? null,
    ip: ipc.ip,
  });
  res.json({ ok: true });
});
