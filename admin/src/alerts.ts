// =============================================================================
// ★ R148 1부 D — 관리 페이지 자체 알림: 판단(순수) + 저장(admin_alerts · 같은 key 는 한 번만) + 웹 푸시 보내기
//   판단 거리(관리 프로그램이 30초마다 · 일꾼이 보낸 상태 + 게임 서버 응답):
//   ① 판 끝(기록 · 커밋에 "R148 1부 끝" · "G136 끝") ② 창이 꺼짐(떠 있던 창이 다음 소식에 없음 — 끝남과 가른다)
//   ③ 사용량 한도 걸림 / 풀림 ④ 데스크탑 소식 없음 3분(켜져 있던 것이) ⑤ 게임 서버 내려감(두 번 잇따라 응답 없음) / 살아남
//   알림 글 = 한 줄 · 비밀값 · 계정 이름 없음(창 이름 · 판 이름 · 데스크탑 · 서버만)
// =============================================================================
import type { Db } from './db.js';
import { sendPush, type PushSub } from './push.js';
import { END_RE, feedOf, type DeskStatus, type Work, windowsOf, WIN_LABEL } from './work.js';

export type AlertKind = 'end' | 'gone' | 'limit' | 'unlimit' | 'silent' | 'server' | 'serverup' | 'bot' | 'test';
export interface NewAlert {
  kind: AlertKind;
  key: string;
  text: string;
  url: string;
}
export interface AlertState {
  seenSince: string; // 이 시각(+09:00 글) 뒤 기록만 본다
  alive: Record<string, boolean>;
  limited: Record<string, boolean>;
  gptLimited: boolean;
  deskOn: boolean;
  deskAt: string | null;
  serverFails: number;
  serverDown: string | null;
}

export const SILENT_SEC = 180;
const kst = (d: Date): string => new Date(d.getTime() + 9 * 3600_000).toISOString().slice(0, 19) + '+09:00';
const one = (s: unknown, n: number): string =>
  String(s ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, n);

export interface Inputs {
  now: Date;
  desk: { at: string; data: DeskStatus; work: Work | null } | null;
  healthy: boolean;
  /** ★ R180 — 도담이 막힌 까닭(게임 서버가 적은 game_settings 'bot_state') — 같은 막힘은 key 가 같아 한 번만 간다 */
  bot?: BotState | null;
}
export interface BotState {
  why: string | null;
  since: number;
}
/** 진짜 까닭(관리 페이지와 알림에만) */
export const BOT_SHUT_TEXT: Record<string, string> = {
  cap: '이번 달 한도에 닿았어요',
  credit: 'API 크레딧이 떨어졌어요',
  key: 'API 열쇠가 막혔어요',
  model: '없는 모델 이름이에요',
};
export const botAlert = (b: BotState | null | undefined): NewAlert[] =>
  b?.why && BOT_SHUT_TEXT[b.why] ? [{ kind: 'bot', key: `bot:${b.why}:${b.since}`, text: `도담 — ${BOT_SHUT_TEXT[b.why]}`, url: '/ops/bot' }] : [];

/** 판단 — 지난 상태와 지금을 견줘 새 알림 · 다음 상태(처음이면 알림 없이 지금으로 맞춤) */
export function detect(prev: AlertState | null, x: Inputs): { alerts: NewAlert[]; next: AlertState } {
  const st = x.desk?.data ?? null;
  const work = x.desk?.work ?? null;
  const age = x.desk ? (x.now.getTime() - new Date(x.desk.at).getTime()) / 1000 : Infinity;
  const deskOn = age < SILENT_SEC;
  const wins = windowsOf(st, work);
  const next: AlertState = {
    seenSince: kst(x.now),
    alive: Object.fromEntries(wins.map((w) => [w.name, w.state !== 'off' && w.state !== 'ended' && w.state !== 'never'])),
    limited: Object.fromEntries(wins.map((w) => [w.name, w.state === 'limit'])),
    gptLimited: !!work?.gpt?.limited,
    deskOn,
    deskAt: x.desk?.at ?? null,
    serverFails: x.healthy ? 0 : (prev?.serverFails ?? 0) + 1,
    serverDown: prev?.serverDown ?? null,
  };
  const alerts: NewAlert[] = [];
  if (!prev) {
    if (!x.healthy) next.serverFails = 1;
    return { alerts: botAlert(x.bot), next };
  }
  // 데스크탑 소식이 끊긴 동안은 창 · 한도 판단을 하지 않는다(옛 상태로 "꺼짐"을 보내지 않게)
  if (deskOn && st) {
    const feed = feedOf((st.events ?? []).map(String), work?.gpt?.jobs ?? []).filter((f) => f.at > prev.seenSince);
    const endedNow = new Set<string>();
    const recentWatch = feedOf((st.events ?? []).map(String)).filter(
      (f) => f.text.startsWith('한도 지킴이 — 닫고 다시 띄우는 중') && x.now.getTime() - new Date(f.at).getTime() < 5 * 60_000,
    );
    for (const f of feed) {
      if (f.kind !== 'end') continue;
      const m = END_RE.exec(f.text);
      if (!m) continue;
      endedNow.add(f.who);
      alerts.push({
        kind: 'end',
        key: `end:${m[1]!.replace(/\s+/g, ' ')}`,
        text: `${WIN_LABEL[f.who] ?? f.who} — ${m[1]} 끝`,
        url: `/?w=${f.who}`,
      });
    }
    for (const w of wins) {
      const was = prev.alive[w.name];
      const isAlive = next.alive[w.name];
      // ★ R150 A-3 — 한도 지킴이가 닫고 다시 띄우는 짧은 틈은 "창 꺼짐"이 아니다(지킴이는 닫기 전에 그 줄을 먼저 적는다 · 새 알림 종류 없음)
      //   (지난 판단 뒤의 줄만 보지 않고 최근 5분 — 그 줄과 "창 없음"이 서로 다른 판단 때 보일 수 있다)
      const restarting = recentWatch.some((f) => f.who === w.name);
      if (was && !isAlive && w.state !== 'ended' && !endedNow.has(w.name) && !restarting) {
        // ★ R149 A-3 — 일꾼이 같은 때 남긴 "창 꺼짐 — <까닭>" 이 있으면 알림 글에도(없으면 지금 그대로) · 글은 아래 120자 상한 그대로(전체 까닭은 [작업] 기록 줄)
        const why = [...feed].reverse().find((f) => f.kind === 'gone' && f.who === w.name && f.text.startsWith('창 꺼짐 — '))?.text.slice(7);
        alerts.push({
          kind: 'gone',
          key: `gone:${w.name}:${w.since ?? ''}`,
          text: `${w.label} 창이 꺼졌어요 — 끝나지 않은 채로${why ? ` · ${why}` : ''}`, // 120자 상한은 아래 한 곳(푸시 본문)
          url: `/?w=${w.name}`,
        });
      }
      if (!prev.limited[w.name] && next.limited[w.name])
        alerts.push({
          kind: 'limit',
          key: `limit:${w.name}:${w.lastAt ?? kst(x.now)}`,
          text: `${w.label} — 사용량 한도에 걸렸어요`,
          url: `/?w=${w.name}`,
        });
      if (prev.limited[w.name] && !next.limited[w.name] && isAlive)
        alerts.push({
          kind: 'unlimit',
          key: `unlimit:${w.name}:${kst(x.now).slice(0, 16)}`,
          text: `${w.label} — 다시 돌아요(한도 풀림)`,
          url: `/?w=${w.name}`,
        });
    }
    if (!prev.gptLimited && next.gptLimited)
      alerts.push({
        kind: 'limit',
        key: `limit:gpt:${kst(x.now).slice(0, 13)}`,
        text: 'gpt — 사용량 한도에 걸렸어요',
        url: '/',
      });
    if (prev.gptLimited && !next.gptLimited)
      alerts.push({
        kind: 'unlimit',
        key: `unlimit:gpt:${kst(x.now).slice(0, 16)}`,
        text: 'gpt — 한도가 풀렸어요',
        url: '/',
      });
  } else {
    // 소식이 끊기면 창 상태는 지난 것을 그대로 들고 간다
    next.alive = prev.alive;
    next.limited = prev.limited;
    next.gptLimited = prev.gptLimited;
    next.seenSince = prev.seenSince;
  }
  if (prev.deskOn && !deskOn && x.desk)
    alerts.push({
      kind: 'silent',
      key: `silent:${x.desk.at}`,
      text: `데스크탑 소식이 ${Math.floor(age / 60)}분째 없어요`,
      url: '/',
    });
  alerts.push(...botAlert(x.bot));
  // ⑤ 게임 서버 — 두 번 잇따라 응답 없으면 내려감 · 다시 응답하면 살아남
  if (!x.healthy && next.serverFails >= 2 && !prev.serverDown) {
    next.serverDown = kst(x.now);
    alerts.push({
      kind: 'server',
      key: `server:${next.serverDown}`,
      text: '게임 서버가 응답하지 않아요',
      url: '/ops/server',
    });
  }
  if (x.healthy && prev.serverDown) {
    alerts.push({
      kind: 'serverup',
      key: `serverup:${prev.serverDown}`,
      text: '게임 서버가 다시 응답해요',
      url: '/ops/server',
    });
    next.serverDown = null;
  }
  return {
    alerts: alerts.map((a) => ({ ...a, text: one(a.text, 120) })),
    next,
  };
}

// ── 설정(종류별 켜고 끄기 · 조용한 시간)
export const KIND_GROUPS = ['end', 'gone', 'limit', 'silent', 'server', 'bot'] as const;
export type KindGroup = (typeof KIND_GROUPS)[number];
export const KIND_LABEL: Record<KindGroup, string> = {
  end: '판 끝',
  gone: '창 꺼짐',
  limit: '사용량 한도',
  silent: '데스크탑 소식 없음',
  server: '게임 서버',
  bot: '도담',
};
export const groupOf = (k: AlertKind): KindGroup | 'test' => (k === 'unlimit' ? 'limit' : k === 'serverup' ? 'server' : k);
export interface PushSettings {
  kinds: Record<KindGroup, boolean>;
  quiet: { on: boolean; from: string; to: string };
}
export const DEFAULT_SETTINGS: PushSettings = {
  kinds: { end: true, gone: true, limit: true, silent: true, server: true, bot: true },
  quiet: { on: false, from: '00:00', to: '07:00' },
};
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
export function cleanSettings(x: unknown): PushSettings | null {
  const s = x as Partial<PushSettings> | null;
  if (!s || typeof s !== 'object' || !s.kinds || !s.quiet) return null;
  const kinds = Object.fromEntries(KIND_GROUPS.map((k) => [k, s.kinds![k] !== false])) as Record<KindGroup, boolean>;
  if (!HHMM.test(String(s.quiet.from)) || !HHMM.test(String(s.quiet.to))) return null;
  return {
    kinds,
    quiet: {
      on: s.quiet.on === true,
      from: String(s.quiet.from),
      to: String(s.quiet.to),
    },
  };
}
/** 지금(서울)이 조용한 시간인가 — from > to 면 밤을 넘는 구간 */
export function isQuiet(s: PushSettings, now: Date): boolean {
  if (!s.quiet.on) return false;
  const k = new Date(now.getTime() + 9 * 3600_000);
  const m = k.getUTCHours() * 60 + k.getUTCMinutes();
  const p = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  const a = p(s.quiet.from);
  const b = p(s.quiet.to);
  return a === b ? false : a < b ? m >= a && m < b : m >= a || m < b;
}

export async function readSettings(db: Db): Promise<PushSettings> {
  const r = await db.query<{ value: unknown }>(`SELECT value FROM admin_settings WHERE key = 'push'`);
  return cleanSettings(r.rows[0]?.value) ?? DEFAULT_SETTINGS;
}

export interface Vapid {
  publicKey: string;
  privateKey: string;
  subject: string;
}

/** 저장 + 보내기 — 같은 key 는 한 번만(고유 색인) · 죽은 구독(404 · 410)은 지운다 */
export async function deliver(
  db: Db,
  vapid: Vapid | null,
  alerts: NewAlert[],
  now = new Date(),
  send = sendPush,
): Promise<{ saved: number; pushed: number; removed: number }> {
  let saved = 0;
  let pushed = 0;
  let removed = 0;
  if (!alerts.length) return { saved, pushed, removed };
  const settings = await readSettings(db);
  const quiet = isQuiet(settings, now);
  const subs = vapid ? (await db.query<PushSub & { id: string }>(`SELECT id::text, endpoint, p256dh, auth FROM admin_push_subs ORDER BY id`)).rows : [];
  for (const a of alerts) {
    const ins = await db.query<{ id: string }>(
      `INSERT INTO admin_alerts (kind, key, text, url) VALUES ($1, $2, $3, $4) ON CONFLICT (key) DO NOTHING RETURNING id::text`,
      [a.kind, a.key.slice(0, 200), a.text, a.url],
    );
    if (!ins.rowCount) continue;
    saved += 1;
    const g = groupOf(a.kind);
    if (!vapid || quiet || (g !== 'test' && !settings.kinds[g])) continue;
    let n = 0;
    for (const s of subs) {
      const r = await send(
        s,
        {
          title: '퀴즈도장 관리',
          body: a.text,
          url: a.url,
          tag: a.key.slice(0, 60),
          id: ins.rows[0]!.id,
        },
        vapid,
      );
      if (r.gone) {
        await db.query(`DELETE FROM admin_push_subs WHERE id = $1`, [s.id]);
        removed += 1;
      } else if (r.status >= 200 && r.status < 300) {
        n += 1;
        await db.query(`UPDATE admin_push_subs SET last_ok_at = now(), fail_count = 0 WHERE id = $1`, [s.id]);
      } else await db.query(`UPDATE admin_push_subs SET fail_count = fail_count + 1 WHERE id = $1`, [s.id]);
    }
    if (n) {
      pushed += n;
      await db.query(`UPDATE admin_alerts SET pushed = $2 WHERE id = $1`, [ins.rows[0]!.id, n]);
    }
  }
  return { saved, pushed, removed };
}
