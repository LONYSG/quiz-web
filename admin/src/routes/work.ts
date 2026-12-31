// =============================================================================
// ★ R148 1부 — [작업] 화면 · 머리 줄 · 요약 띠 · 알림 · 웹 푸시 API(모두 세션 · 바꾸는 요청은 Origin + CSRF — app.ts 문지기)
//   GET  /api/shell                 머리 줄(데스크탑 켜짐 · 램) + 요약 띠 넷(도는 창 · 할 일 · 알림 안 읽은 수 · 사용량)
//   GET  /api/work                  창 넷 · 기록(사람 말) · 끝난 판 20 · 문항 흐름 · 할 일 00 · 저장소 · 보낸 일
//   GET  /api/work/report/:name     보고 본문(글 그대로) · GET /api/work/todo  찬종-확인.md 전체(글 그대로)
//   GET  /api/alerts · POST /api/alerts/read
//   GET  /api/push · POST /api/push/subscribe · /api/push/unsubscribe · /api/push/settings · /api/push/test
// =============================================================================
import type express from 'express';
import { type Act, type Deps, UserError } from '../app.js';
import { readBodies } from '../agentRecv.js';
import { cleanSettings, DEFAULT_SETTINGS, deliver, detect, KIND_GROUPS, KIND_LABEL, readSettings, type AlertState, type Vapid } from '../alerts.js';
import { subProblem } from '../push.js';
import { feedOf, gptRetry, usageOf, windowsOf, type DeskStatus, type Work } from '../work.js';
import { readBotState } from './bot.js';
import { readDesktopStatus, readJobs } from './ops.js';
import { existsSync, readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs';
import path from 'node:path';

type Stored = { at: string; data: DeskStatus; work: Work | null } | null;
const desk = (dir: string): Stored => readDesktopStatus(dir) as Stored;

export function vapidOf(d: Deps): Vapid | null {
  const { vapidPublic, vapidPrivate, vapidSubject } = d.cfg;
  return vapidPublic && vapidPrivate
    ? {
        publicKey: vapidPublic,
        privateKey: vapidPrivate,
        subject: vapidSubject,
      }
    : null;
}

/** 30초마다 — 알림 판단 · 저장 · 보내기(상태는 자료 폴더 alert-state.json) */
export function startAlertLoop(d: Deps, everyMs = 30_000): () => void {
  const f = path.join(d.cfg.dataDir, 'alert-state.json');
  let busy = false;
  const tick = async () => {
    if (busy) return;
    busy = true;
    try {
      let prev: AlertState | null = null;
      try {
        prev = existsSync(f) ? (JSON.parse(readFileSync(f, 'utf8')) as AlertState) : null;
      } catch {
        prev = null;
      }
      const r = detect(prev, {
        now: new Date(),
        desk: desk(d.cfg.dataDir),
        healthy: await d.game.health(),
        bot: await readBotState(d.db).catch(() => null),
      });
      await deliver(d.db, vapidOf(d), r.alerts);
      mkdirSync(d.cfg.dataDir, { recursive: true });
      writeFileSync(`${f}.tmp`, JSON.stringify(r.next));
      renameSync(`${f}.tmp`, f);
    } catch (e) {
      console.error('[admin] 알림 판단 실패', (e as Error)?.message);
    } finally {
      busy = false;
    }
  };
  void tick();
  const t = setInterval(() => void tick(), everyMs);
  t.unref?.();
  return () => clearInterval(t);
}

const REPORT_NAME = /^[RGV]\d{1,4}[A-Za-z0-9가-힣_.-]{0,40}$/;

export function workRoutes(app: express.Express, d: Deps, act: Act): void {
  const { db, cfg } = d;

  app.get('/api/shell', async (_req, res) => {
    const s = desk(cfg.dataDir);
    const age = s ? Math.round((Date.now() - new Date(s.at).getTime()) / 1000) : null;
    const on = age !== null && age < 180;
    const wins = windowsOf(on ? (s?.data ?? null) : null, s?.work ?? null);
    const unread = Number((await db.query<{ n: string }>(`SELECT count(*)::text AS n FROM admin_alerts WHERE read_at IS NULL`)).rows[0]?.n ?? 0);
    const usage = on ? usageOf(wins, s?.work ?? null) : { known: false, limited: false, who: [] as string[] };
    res.json({
      desk: {
        on,
        ageSec: age,
        memUsedGb: s?.data?.memUsedGb ?? null,
        memTotalGb: s?.data?.memTotalGb ?? null,
        memUsedPct: s?.data?.memUsedPct ?? null,
      },
      strip: {
        running: on ? wins.filter((w) => ['running', 'waiting', 'limit'].includes(w.state)).length : 0,
        todo: s?.work?.todo?.count ?? null,
        unread,
        usage,
      },
    });
  });

  app.get('/api/work', async (_req, res) => {
    const s = desk(cfg.dataDir);
    const age = s ? Math.round((Date.now() - new Date(s.at).getTime()) / 1000) : null;
    const on = age !== null && age < 180;
    const st = s?.data ?? null;
    const work = s?.work ?? null;
    const wins = windowsOf(
      on
        ? st
        : st
          ? {
              ...st,
              windows: (st.windows ?? []).map((w) => ({ ...w, alive: false })),
            }
          : null,
      work,
    );
    const feed = feedOf((st?.events ?? []).map(String), work?.gpt?.jobs ?? []).slice(0, 200);
    const grades = (
      await db.query<{ grade: number; n: string }>(
        `SELECT difficulty_score AS grade, count(*)::text AS n FROM questions WHERE status = 'approved' AND is_active GROUP BY 1 ORDER BY 1`,
      )
    ).rows;
    const bodies = readBodies(cfg.dataDir);
    res.json({
      at: s?.at ?? null,
      ageSec: age,
      on,
      desk: st
        ? {
            memUsedGb: st.memUsedGb ?? null,
            memTotalGb: st.memTotalGb ?? null,
            memUsedPct: st.memUsedPct ?? null,
            diskFreeGb: st.diskFreeGb ?? null,
            db: st.db ?? null,
            uptimeSec: st.uptimeSec ?? null,
          }
        : null,
      windows: wins,
      feed,
      reports: (work?.reports ?? []).map((r) => ({
        ...r,
        hasBody: !!bodies?.reports?.[r.name],
      })),
      flow: work?.flow ?? null,
      flowAt: work?.at ?? null,
      grades: grades.map((g) => ({ grade: g.grade, n: Number(g.n) })),
      todo: work?.todo
        ? {
            title: work.todo.title,
            count: work.todo.count,
            section: work.todo.section,
            hasMore: !!bodies?.todo,
          }
        : null,
      repo: work?.repo ?? null,
      gpt: work?.gpt
        ? {
            running: work.gpt.running,
            queued: work.gpt.queued,
            limited: work.gpt.limited,
            retry: work.gpt.limited ? gptRetry(work) : null,
            line: st?.gpt ?? '',
          }
        : null,
      usage: usageOf(wins, work),
      jobs: readJobs(cfg.dataDir)
        .slice(-15)
        .reverse()
        .map((j) => (j.state === 'queued' && Date.now() - new Date(j.at).getTime() > 60_000 ? { ...j, stale: true } : j)),
      canWake: !!cfg.desktopMac,
    });
  });

  app.get('/api/work/report/:name', async (req, res) => {
    const name = String(req.params.name);
    if (!REPORT_NAME.test(name)) throw new UserError('없는 보고예요', 404);
    const b = readBodies(cfg.dataDir);
    const text = b?.reports?.[name];
    if (typeof text !== 'string') throw new UserError('이 보고 본문은 아직 안 왔어요 — 데스크탑이 켜져 있으면 1분 안에 와요', 404);
    res.json({ name, text, at: b!.at });
  });
  app.get('/api/work/todo', async (_req, res) => {
    const b = readBodies(cfg.dataDir);
    if (!b?.todo) throw new UserError('찬종-확인 전체가 아직 안 왔어요', 404);
    res.json({ text: b.todo, at: b.at });
  });

  // ── 알림
  app.get('/api/alerts', async (_req, res) => {
    const rows = (await db.query(`SELECT id::text, at, kind, text, url, pushed, read_at FROM admin_alerts ORDER BY at DESC, id DESC LIMIT 100`)).rows;
    res.json({ rows });
  });
  app.post('/api/alerts/read', async (req, res) => {
    const ids = Array.isArray(req.body?.ids)
      ? (req.body.ids as unknown[])
          .map(String)
          .filter((x) => /^\d{1,18}$/.test(x))
          .slice(0, 200)
      : null;
    const r = ids
      ? await db.query(`UPDATE admin_alerts SET read_at = now() WHERE read_at IS NULL AND id = ANY($1::bigint[])`, [ids])
      : await db.query(`UPDATE admin_alerts SET read_at = now() WHERE read_at IS NULL`);
    res.json({ ok: true, n: r.rowCount });
  });

  // ── 웹 푸시
  app.get('/api/push', async (_req, res) => {
    const v = vapidOf(d);
    const subs = (await db.query(`SELECT id::text, device, created_at, last_ok_at, fail_count, endpoint FROM admin_push_subs ORDER BY id`)).rows.map((r) => {
      const x = r as { endpoint: string } & Record<string, unknown>;
      // 구독 주소 전체는 화면에 보이지 않는다(그 주소를 아는 사람이 알림을 보낼 수는 없지만 — 호스트만)
      const { endpoint, ...rest } = x;
      let host = '';
      try {
        host = new URL(endpoint).host;
      } catch {
        host = '?';
      }
      return { ...rest, host, endpointTail: endpoint.slice(-12) };
    });
    res.json({
      publicKey: v?.publicKey ?? null,
      subs,
      settings: await readSettings(db),
      kinds: KIND_GROUPS.map((k) => ({ k, label: KIND_LABEL[k] })),
    });
  });
  app.post('/api/push/subscribe', async (req, res) => {
    if (!vapidOf(d)) throw new UserError('알림 열쇠가 서버에 없어요(설치 스크립트가 만든다)', 503);
    const sub = req.body?.subscription as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } } | undefined;
    const flat = {
      endpoint: sub?.endpoint,
      p256dh: sub?.keys?.p256dh,
      auth: sub?.keys?.auth,
    };
    const prob = subProblem(flat, cfg.pushTestHosts);
    if (prob) throw new UserError(prob);
    const device =
      String(req.body?.device ?? '')
        .replace(/[\u0000-\u001f<>]/g, '')
        .trim()
        .slice(0, 40) || '이름 없는 기기';
    const r = await act(req, '알림 켜기', `기기 ${device}`, async () => {
      const n = Number((await db.query<{ n: string }>(`SELECT count(*)::text AS n FROM admin_push_subs`)).rows[0]?.n ?? 0);
      if (n >= 10) throw new UserError('기기는 10대까지예요 — 안 쓰는 기기를 먼저 꺼 주세요');
      const x = await db.query<{ id: string }>(
        `INSERT INTO admin_push_subs (endpoint, p256dh, auth, device) VALUES ($1, $2, $3, $4)
         ON CONFLICT (endpoint) DO UPDATE SET p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth, device = EXCLUDED.device, fail_count = 0 RETURNING id::text`,
        [flat.endpoint, flat.p256dh, flat.auth, device],
      );
      return {
        summary: `알림 받을 기기 "${device}"`,
        result: {
          ok: true,
          id: x.rows[0]!.id,
          message: `이 기기(${device})로 알림을 보내요`,
        },
      };
    });
    res.json(r);
  });
  app.post('/api/push/unsubscribe', async (req, res) => {
    const id = String(req.body?.id ?? '');
    const endpoint = typeof req.body?.endpoint === 'string' ? req.body.endpoint.slice(0, 1000) : '';
    if (!/^\d{1,18}$/.test(id) && !endpoint) throw new UserError('끌 기기를 골라 주세요');
    const r = await act(req, '알림 끄기', id ? `기기 #${id}` : '이 기기', async () => {
      const x = id
        ? await db.query(`DELETE FROM admin_push_subs WHERE id = $1 RETURNING device`, [id])
        : await db.query(`DELETE FROM admin_push_subs WHERE endpoint = $1 RETURNING device`, [endpoint]);
      return {
        summary: x.rowCount ? `"${(x.rows[0] as { device: string }).device}" 끔` : '그 기기 없음',
      };
    });
    res.json(r);
  });
  app.post('/api/push/settings', async (req, res) => {
    const s = cleanSettings(req.body?.settings);
    if (!s) throw new UserError('설정 꼴이 틀렸어요(시각은 00:00 꼴)');
    const r = await act(req, '알림 설정', '알림', async () => {
      await db.query(`INSERT INTO admin_settings (key, value) VALUES ('push', $1::jsonb) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`, [
        JSON.stringify(s),
      ]);
      const off = KIND_GROUPS.filter((k) => !s.kinds[k]).map((k) => KIND_LABEL[k]);
      return {
        summary: `끈 종류: ${off.join(' · ') || '없음'} · 조용한 시간 ${s.quiet.on ? `${s.quiet.from}~${s.quiet.to}` : '끔'}`,
      };
    });
    res.json(r);
  });
  app.post('/api/push/test', async (req, res) => {
    const r = await act(req, '알림 시험', '알림', async () => {
      const x = await deliver(db, vapidOf(d), [
        {
          kind: 'test',
          key: `test:${Date.now()}`,
          text: '시험 알림 — 이 기기로 잘 와요',
          url: '/alerts',
        },
      ]);
      return {
        summary: `시험 알림 · 보낸 기기 ${x.pushed} · 지운 죽은 구독 ${x.removed}`,
        result: {
          ok: true,
          ...x,
          message: x.pushed ? `${x.pushed}대로 보냈어요` : '보낸 기기 없음 — 알림 켜기를 먼저',
        },
      };
    });
    res.json(r);
  });
  void DEFAULT_SETTINGS;
}
