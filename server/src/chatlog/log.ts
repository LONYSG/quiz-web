// =============================================================================
// ★★★ R178 — 채팅 기록(chat_logs) — 같이 하기의 모든 방에서 사람이 보낸 글(보이지 않은 글도 원문으로)
//
//   ★ 판정 · 전송 길에서 기다리지 않는다: noteChat 은 메모리 줄(queue)에 넣기만 하는 동기 함수이고 던지지 않는다.
//   ★ 뒤에서 모아 쓴다: 첫 글이 온 뒤 FLUSH_MS(또는 BATCH 만큼 모이면 바로) · 한 번에 하나씩만 쓴다(DB 연결 하나).
//   ★ DB 가 죽으면 줄을 들고 있다가 RETRY_MS 뒤 다시 · QUEUE_MAX 를 넘으면 가장 오래된 것부터 버리고 버린 수만 로그에 남긴다.
//   ★ 채팅 글은 서버 로그에 찍지 않는다 — DB 오류도 코드만 남긴다(오류 글의 detail 에 줄 내용이 실릴 수 있다).
//   타이머는 쓸 것이 있을 때만 건다(놀고 있는 서버가 DB 를 깨우지 않는다 — docs/02).
//   90일 지우기 · 하루 통계 = chatlog/daily.ts
// =============================================================================

import { query } from '../db/pool.js';
import type { Player, Room } from '../rooms/types.js';
import { logWarn } from '../log.js';

/**
 * 갈래 — 보통 · 정답 · 늦은 정답(이미 끝난 문제 · 판정에서 빠지는 사람) · 가려진 글 · 거절된 글 · 설명 · 변론 · 라이어의 답 · 이모티콘
 *   방식이 늘면 여기에 더한다(표에는 글자로 들어간다 — 마이그레이션 없음).
 */
export type ChatKind = 'chat' | 'answer' | 'late' | 'masked' | 'reject' | 'say' | 'defense' | 'guess' | 'emoji';

/** 글이 온 순간의 방(판정이 방을 바꾸기 **전에** 찍는다) */
export interface ChatContext {
  at: number;
  roomId: string;
  gameId: string | null;
  mode: string;
  phase: string;
  itemNo: number | null;
}

interface Row extends ChatContext {
  speaker: 'person' | 'bot';
  accountId: string | null;
  kind: ChatKind;
  reason: string | null;
  text: string;
  emojiIds: number[] | null;
}

export const CHATLOG = { FLUSH_MS: 3_000, RETRY_MS: 15_000, BATCH: 300, QUEUE_MAX: 10_000 };

let queue: Row[] = [];
let timer: NodeJS.Timeout | null = null;
let writing: Promise<boolean> | null = null;
/** 지금 쓰는 중인 줄 수(답이 안 온 채 서버가 꺼지면 못 쓴 것으로 센다) */
let inFlight = 0;
let dropped = 0;
/** 바로 앞 쓰기가 DB 문제로 실패했나(다음은 RETRY_MS 뒤) */
let failing = false;

/** 지금 방의 어느 자리인가 */
export function chatContext(room: Room, at = Date.now()): ChatContext {
  const g = room.game;
  let phase: string = room.state;
  let itemNo: number | null = null;
  if (g && room.state !== 'LOBBY' && room.state !== 'GAME_RESULT') {
    if (g.draw) {
      phase = `DRAW:${g.draw.king ? 'king' : (g.draw.cur?.phase ?? '-')}`;
      itemNo = g.draw.king ? null : (g.draw.cur?.no ?? null);
    } else if (g.liar) {
      phase = `LIAR:${g.liar.cur?.phase ?? '-'}`;
      itemNo = g.liar.cur?.no ?? null;
    } else if (g.mgSeries) itemNo = g.mgSeries.done + 1;
    else itemNo = g.questionIndex || null;
  }
  return { at, roomId: room.id, gameId: g?.gameId ?? null, mode: room.settings.mode, phase, itemNo };
}

/** DB 가 받지 못하는 글자(NUL · 짝 없는 대리 문자) — 한 줄 때문에 묶음이 통째로 막히지 않게 */
const clean = (s: string): string => s.replace(/\u0000/g, '').replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '\uFFFD');

function push(row: Row): void {
  queue.push(row);
  if (queue.length > CHATLOG.QUEUE_MAX) {
    dropped += queue.length - CHATLOG.QUEUE_MAX;
    queue.splice(0, queue.length - CHATLOG.QUEUE_MAX);
  }
  if (queue.length === CHATLOG.BATCH) schedule(0, true);
  else schedule(CHATLOG.FLUSH_MS);
}

/** 사람의 글 한 줄 */
export function noteChat(ctx: ChatContext, player: Pick<Player, 'accountId'>, text: string, kind: ChatKind, extra: { reason?: string; emojiIds?: number[] } = {}): void {
  push({ ...ctx, speaker: 'person', accountId: player.accountId, kind, reason: extra.reason ?? null, text: clean(text), emojiIds: extra.emojiIds ?? null });
}

/** 봇의 글 한 줄(R179 부터 쓴다 — 계정이 없다) */
export function noteBotChat(ctx: ChatContext, text: string, kind: ChatKind): void {
  push({ ...ctx, speaker: 'bot', accountId: null, kind, reason: null, text: clean(text), emojiIds: null });
}

function schedule(ms: number, sooner = false): void {
  if (timer) {
    if (!sooner) return;
    clearTimeout(timer);
  }
  timer = setTimeout(() => {
    timer = null;
    void flushOnce();
  }, ms);
  timer.unref?.();
}

// 계정이 그 사이 지워졌으면 그 줄은 버린다(외래키로 묶음이 막히지 않게)
const INSERT_SQL = `
  INSERT INTO chat_logs (at, room_id, game_id, mode, phase, item_no, speaker, account_id, kind, reason, text, emoji_ids)
  SELECT to_timestamp(x.at / 1000.0), x."roomId", x."gameId", x.mode, x.phase, x."itemNo", x.speaker, x."accountId", x.kind, x.reason, x.text, x."emojiIds"
    FROM jsonb_to_recordset($1::jsonb) AS x(at double precision, "roomId" text, "gameId" bigint, mode text, phase text, "itemNo" int, speaker text,
         "accountId" bigint, kind text, reason text, text text, "emojiIds" int[])
   WHERE x."accountId" IS NULL OR EXISTS (SELECT 1 FROM accounts a WHERE a.id = x."accountId")`;
type Writer = (rows: readonly object[]) => Promise<unknown>;
const dbWriter: Writer = (rows) => query(INSERT_SQL, [JSON.stringify(rows)]);
let write: Writer = dbWriter;

const codeOf = (err: unknown): string => String((err as { code?: unknown })?.code ?? (err as Error)?.name ?? '?');
/** 글 자체가 문제인 오류(값 · 제약) — 다시 해도 똑같다 */
const isDataError = (err: unknown): boolean => /^(22|23)/.test(codeOf(err));

/** 한 묶음 쓰기 — 다 썼으면 true. 동시에 하나만 돈다 */
function flushOnce(): Promise<boolean> {
  writing ??= (async () => {
    const batch = queue.splice(0, CHATLOG.BATCH);
    if (batch.length === 0) return true;
    inFlight = batch.length;
    try {
      await write(batch);
    } catch (err) {
      if (isDataError(err)) {
        // 한 줄씩 다시 — 못 쓰는 줄만 버린다
        for (let i = 0; i < batch.length; i += 1) {
          try {
            await write([batch[i]!]);
          } catch (e) {
            if (!isDataError(e)) return giveBack(batch.slice(i), e);
            dropped += 1;
          }
        }
      } else return giveBack(batch, err);
    }
    failing = false;
    if (dropped > 0) {
      logWarn('chatlog', '못 남긴 채팅', { lines: dropped });
      dropped = 0;
    }
    return true;
  })().finally(() => {
    writing = null;
    inFlight = 0;
    if (queue.length > 0) schedule(failing ? CHATLOG.RETRY_MS : queue.length >= CHATLOG.BATCH ? 0 : CHATLOG.FLUSH_MS);
  });
  return writing;
}

function giveBack(rows: Row[], err: unknown): false {
  queue = [...rows, ...queue];
  if (queue.length > CHATLOG.QUEUE_MAX) {
    dropped += queue.length - CHATLOG.QUEUE_MAX;
    queue = queue.slice(-CHATLOG.QUEUE_MAX);
  }
  failing = true;
  logWarn('chatlog', '채팅 기록 쓰기 실패 — 들고 있다가 다시 쓴다', { code: codeOf(err), waiting: queue.length });
  return false;
}

/** 서버를 끌 때 — 남은 것을 쓴다(최대 maxMs · 못 쓴 줄 수를 돌려준다) */
export async function drainChatLog(maxMs = 5_000): Promise<number> {
  const until = Date.now() + maxMs;
  const late = new Promise<false>((resolve) => setTimeout(() => resolve(false), maxMs).unref());
  if (writing) await Promise.race([writing, late]);
  while (queue.length > 0 && Date.now() < until) if (!(await Promise.race([flushOnce(), late]))) break;
  if (timer) clearTimeout(timer);
  timer = null;
  return queue.length + inFlight;
}

/** 시험 전용 — 쓰는 곳을 바꾸고 비운다 */
export function resetChatLogForTest(w: Writer | null = null): void {
  if (timer) clearTimeout(timer);
  timer = null;
  queue = [];
  dropped = 0;
  inFlight = 0;
  writing = null;
  failing = false;
  write = w ?? dbWriter;
}
export const chatLogWaiting = (): number => queue.length;
