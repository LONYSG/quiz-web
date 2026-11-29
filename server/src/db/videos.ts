// =============================================================================
// ★★★ R128 (찬종 2026-11-29 밤) — 유튜브 기출: 영상 표(videos) · 연결 표(video_questions · 0044)를 메모리 한 벌로
//
//   "기출"의 뜻(한 곳 — 서버 · 포인트 · 화면이 이 함수만 쓴다 · airedVideoOf):
//     그 문제가 연결 표에 있고, 그 영상이 유튜브 주소가 있고 공개 시각이 지났다
//     (공개 시각이 없으면 올린 시각 · 그것도 없으면 주소가 있는 것만으로). 안 올린 영상의 문제는 기출이 아니다.
//     한 문제가 기출 영상 여러 편에 걸리면 가장 먼저 공개된 'daily' 영상 · 없으면 가장 먼저 공개된 영상이 대표.
//   ★ 언제 읽나: 판 시작 때(같이 하기 loadQuestionPool · 혼자 하기 loadSoloPool) 지문(두 표의 행 수 + xmin 합)을 보고 달라졌으면 다시 읽는다
//     → 설계가 video-sync 를 돌리면 서버를 다시 켜지 않아도 다음 판부터 보인다. 공개 시각이 지나는 것은 문제를 낼 때(now)로 본다.
//   ★ 문제를 낼 때는 메모리만 본다(DB 조회 없음 · 동기). 표가 없으면(0044 전) 빈 한 벌 — 게임은 그대로 돈다.
// =============================================================================

import { query } from './pool.js';

/** 영상 하나(메모리) */
export interface VideoRef {
  /** 영상 고유 번호(videos.id) */
  no: number;
  series: string;
  title: string;
  /** YYYY-MM-DD 또는 null */
  date: string | null;
  url: string;
  youtubeId: string | null;
  /** 공개된 때(ms · publish_at → uploaded_at → null = 주소만으로 공개) */
  airAt: number | null;
  /** 그 문제가 시작되는 때(초 · 소수 한 자리) */
  t: number;
}

/** 정답 공개 때 화면에 보내는 것(B-3) */
export interface VideoRevealView {
  no: number;
  title: string;
  date: string | null;
  url: string;
  t: number;
}

interface VideoMap {
  fp: string;
  byQuestion: Map<string, VideoRef[]>;
}
let current: VideoMap = { fp: '', byQuestion: new Map() };
let inflight: Promise<void> | null = null;

const FP_SQL = `SELECT (SELECT count(*) || ':' || coalesce(sum(xmin::text::bigint), 0) FROM videos) || '|' ||
                       (SELECT count(*) || ':' || coalesce(sum(xmin::text::bigint), 0) FROM video_questions) AS fp`;

/** 지문을 보고 필요하면 다시 읽는다(판 시작 때 · 실패하면 옛 한 벌 그대로) */
export function ensureVideoMap(): Promise<void> {
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const fp = String((await query<{ fp: string }>(FP_SQL)).rows[0]?.fp ?? '');
      if (fp === current.fp) return;
      const r = await query<{
        no: number;
        series: string;
        title: string;
        date: string | null;
        url: string;
        youtube_id: string | null;
        air_at: Date | null;
        question_id: string;
        t: string;
      }>(
        `SELECT v.id AS no, v.series, v.title, to_char(v.video_date, 'YYYY-MM-DD') AS date, v.youtube_url AS url, v.youtube_id,
                coalesce(v.publish_at, v.uploaded_at) AS air_at, vq.question_id::text AS question_id, vq.t_question::text AS t
           FROM video_questions vq JOIN videos v ON v.id = vq.video_id
          WHERE vq.question_id IS NOT NULL AND v.youtube_url IS NOT NULL AND v.youtube_url <> ''`,
      );
      const byQuestion = new Map<string, VideoRef[]>();
      for (const x of r.rows) {
        const ref: VideoRef = {
          no: Number(x.no),
          series: x.series,
          title: x.title,
          date: x.date,
          url: x.url,
          youtubeId: x.youtube_id,
          airAt: x.air_at ? x.air_at.getTime() : null,
          t: Number(x.t),
        };
        const list = byQuestion.get(x.question_id);
        if (list) list.push(ref);
        else byQuestion.set(x.question_id, [ref]);
      }
      current = { fp, byQuestion };
      console.log(`[videos] 영상 연결 한 벌 — 주소가 있는 영상의 문제 ${byQuestion.size}개`);
    } catch (err) {
      // ★ 0044 전(표 없음) · DB 잠깐 끊김 — 옛 한 벌 그대로(게임을 멈추지 않는다)
      if (current.fp === '') current = { fp: '', byQuestion: new Map() };
      const msg = (err as Error).message;
      if (!/relation .* does not exist/.test(msg)) console.warn('[videos] ★ 영상 연결 읽기 실패 — 옛 한 벌 그대로:', msg);
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

/** ★ 공개됐나(주소는 읽을 때 이미 거름) */
export function isAired(v: VideoRef, now: number): boolean {
  return v.airAt === null || v.airAt <= now;
}

/** 대표 고르기 — 공개된 것 가운데 가장 먼저 공개된 daily · 없으면 가장 먼저 공개된 것(같으면 번호가 작은 것) */
export function pickAired(list: readonly VideoRef[], now: number): VideoRef | null {
  const aired = list.filter((v) => isAired(v, now));
  if (aired.length === 0) return null;
  const key = (v: VideoRef) => v.airAt ?? -Infinity;
  const by = (a: VideoRef, b: VideoRef) => key(a) - key(b) || a.no - b.no;
  const daily = aired.filter((v) => v.series === 'daily').sort(by);
  return daily[0] ?? aired.sort(by)[0] ?? null;
}

/** ★★ "기출" 한 곳 — 그 문제의 대표 기출 영상(지금 시각으로) · 아니면 null. 동기 · 메모리만 */
export function airedVideoOf(questionId: string, now = Date.now()): VideoRef | null {
  const list = current.byQuestion.get(questionId);
  return list ? pickAired(list, now) : null;
}

/** 그 문제 시각으로 가는 주소(https://youtu.be/<id>?t=<초> — t 는 내림한 정수) · id 를 못 뽑으면 주소 그대로 */
export function videoLinkOf(v: VideoRef): string {
  const t = Math.max(0, Math.floor(v.t));
  if (v.youtubeId) return `https://youtu.be/${v.youtubeId}?t=${t}`;
  return v.url;
}

export function videoRevealView(v: VideoRef): VideoRevealView {
  return { no: v.no, title: v.title, date: v.date, url: videoLinkOf(v), t: Math.max(0, Math.floor(v.t)) };
}

/** 검사용 — 지문을 비워 다음 판에 다시 읽게 */
export function resetVideoMapForTest(): void {
  current = { fp: '', byQuestion: new Map() };
}
