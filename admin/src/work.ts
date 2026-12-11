// =============================================================================
// ★ R148 1부 B — [작업] 화면이 보는 것(순수 함수 — 시험하기 쉽게): 데스크탑 일꾼이 보낸 상태 → 창 넷 · 기록 · 요약 띠 · 알림 판단
//   상태 낱말(색 + 글자 · docs/32): 도는 중 / 기다리는 중 / 사용량 한도 / 꺼짐(끝났으면 "끝남 — <마지막 커밋 글>") / 안 떠 있음
//   기록 줄(events.log)의 시각은 데스크탑 시계(서울 · 영역 표시 없음) — +09:00 으로 읽는다
// =============================================================================

// ★ R151 D — Video = 영상 창(quiz-video · QuizVideo → video-wt.bat → main-remote.ps1 -Window Video) — 다른 창과 같은 줄 꼴 · 이어 하기 없음 · 멈춤 줄(훅) 없음 = 떠 있으면 도는 중
export const WINDOWS = ['Design', 'Main', 'Gen', 'Verify', 'Video'] as const;
export type WinName = (typeof WINDOWS)[number];
export const WIN_LABEL: Record<string, string> = {
  Design: '설계',
  Main: 'MAIN',
  Gen: 'GEN',
  Verify: 'VERIFY',
  Video: '영상',
  Gpt: 'gpt',
  Push: '올리기',
  Agent: '일꾼',
};

/** claude · gpt 가 사용량 한도에 걸렸을 때 내는 글 */
export const LIMIT_RE = /(hit your (usage )?limit|usage limit|rate limit|limit reached|limit exceeded|quota exceeded|사용량 한도|한도에 (걸|도달))/i;
/** 판 끝 — "R148 1부 끝" · "G136 끝" · "R148 끝" */
export const END_RE = /\b([RGV]\d{2,4}(?:\s?\d부)?)\s*끝(?!\s*점검)/;

export interface RawEvent {
  at: string; // ISO(+09:00)
  who: string;
  text: string;
}
export interface FeedItem {
  at: string;
  who: string;
  kind: 'start' | 'stage' | 'stop' | 'prompt' | 'commit' | 'limit' | 'gone' | 'up' | 'gpt' | 'push' | 'agent' | 'end' | 'other';
  text: string;
  machine?: boolean;
}

const one = (s: unknown, n: number): string =>
  String(s ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, n);

export function parseEvent(line: string): RawEvent | null {
  const m = /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)\s+\[([A-Za-z?]{1,12})\]\s+(.*)$/.exec(String(line));
  if (!m) return null;
  return { at: `${m[1]}+09:00`, who: m[2]!, text: m[3]! };
}
const field = (text: string, name: string): string => {
  const i = text.indexOf(`${name} `);
  if (i < 0) return '';
  const rest = text.slice(i + name.length + 1);
  const j = rest.indexOf(' · ');
  return (j < 0 ? rest : rest.slice(0, j)).trim();
};
const lastSay = (text: string): string => {
  const i = text.indexOf('마지막 말: ');
  return i < 0 ? '' : text.slice(i + 7).trim();
};

/** ★ R150 A-3 — 한도 지킴이(scripts/limit-watch.ps1 — 글은 ASCII 로 적는다)가 남긴 줄 → 사람 말 */
export function watchText(t: string): string {
  const hm = (k: string) => new RegExp(`${k} ([0-9]{2}:[0-9]{2})`).exec(t)?.[1];
  const job = / - (\S+)$/.exec(t)?.[1] ?? '';
  if (/restarting after usage limit/.test(t)) return '한도 지킴이 — 닫고 다시 띄우는 중';
  if (/restarted after usage limit/.test(t)) return `한도 지킴이 — 다시 띄움${hm('next check') ? ` · 다음 확인 ${hm('next check')}` : ''}`;
  if (/launched again after usage limit/.test(t)) return '한도 지킴이 — 다시 띄움(앞 번에 안 떠서)';
  if (/restart did not come up/.test(t)) return `한도 지킴이 — 다시 띄우기 안 됨${hm('next try') ? ` · 다음 재시도 ${hm('next try')}` : ''}`;
  if (/no resume text/.test(t)) return '한도 지킴이 — 이어 하기 글이 없어 그대로 둠';
  if (/going again after the limit reset/.test(t)) return '한도 지킴이 — 한도가 풀려 다시 돎';
  if (/gpt worker started again/.test(t)) return `한도 지킴이 — gpt 다시 띄움${job ? ` · ${one(job, 40)}` : ''}`;
  if (/gpt usage limit - waiting/.test(t)) return `한도 지킴이 — gpt 기다림${hm('next try') ? ` · 다음 재시도 ${hm('next try')}` : ''}`;
  if (/usage limit - waiting/.test(t)) {
    const a = hm('auto-continue');
    const n = hm('next check');
    return `한도 지킴이 — 기다림${a ? ` · ${a} 에 스스로 이어 감` : ''}${n ? ` · 다음 재시도 ${n}` : ''}`;
  }
  return `한도 지킴이 — ${one(t.replace(/^limit-watch:\s*/, ''), 80)}`;
}

/** 기록 한 줄 → 사람이 읽는 한 줄(기계 글은 machine — 화면이 접는다) */
export function humanize(e: RawEvent, prevCommit?: string): FeedItem[] {
  const t = e.text;
  const out: FeedItem[] = [];
  const base = { at: e.at, who: e.who };
  if (t.startsWith('limit-watch:')) {
    out.push({ ...base, kind: 'limit', text: watchText(t) });
    return out;
  }
  if (t.startsWith('시작')) out.push({ ...base, kind: 'start', text: '창 시작' });
  else if (t.startsWith('단계 표 없음'))
    out.push({
      ...base,
      kind: 'stage',
      text: `단계 표 없음 · ${one(t.split(' · ')[1], 30)}`,
    });
  else if (/^단계 \d+ \/ \d+/.test(t)) {
    const m = /^단계 (\d+) \/ (\d+) (.*?)(?: · (\S+))?$/.exec(t);
    out.push({
      ...base,
      kind: 'stage',
      text: m ? `단계 ${m[1]} / ${m[2]} ${one(m[3], 40)}${m[4] ? ` · ${m[4]}` : ''}` : one(t, 80),
    });
  } else if (t.startsWith('말 받음')) {
    const p = t.replace(/^말 받음 · /, '');
    const machine = /^<task-notification>|^<system|^\[Request interrupted/.test(p);
    out.push({
      ...base,
      kind: 'prompt',
      text: machine ? '배경 일 알림(접음)' : `말 받음 — ${one(p, 90)}`,
      machine,
    });
  } else if (t.startsWith('멈춤')) {
    const say = lastSay(t);
    const commit = field(t, '커밋');
    if (commit && prevCommit !== undefined && commit.split(' ')[0] !== prevCommit.split(' ')[0]) out.push({ ...base, kind: 'commit', text: `커밋 ${one(commit, 100)}` });
    const end = END_RE.exec(say) ?? END_RE.exec(commit);
    if (LIMIT_RE.test(say))
      out.push({
        ...base,
        kind: 'limit',
        text: `사용량 한도 — ${one(say, 90)}`,
      });
    else if (end)
      out.push({
        ...base,
        kind: 'end',
        text: `${end[1]} 끝 — ${one(say || commit, 90)}`,
      });
    else
      out.push({
        ...base,
        kind: 'stop',
        text: say ? `멈춤 — ${one(say, 100)}` : '멈춤',
      });
  } else if (t.startsWith('창 꺼짐')) {
    // ★ R149 A-3 — 일꾼이 남긴 까닭(터미널 프로세스 끝남 · 끝난 때 · 그 사이 새로 뜬 것 · 오류 기록)이 있으면 같이
    const why = /· 까닭: (.+)$/.exec(t)?.[1];
    out.push({ ...base, kind: 'gone', text: why ? `창 꺼짐 — ${one(why, 180)}` : '창 꺼짐' });
  }
  else if (t.startsWith('창 뜸')) out.push({ ...base, kind: 'up', text: one(t, 60) });
  else if (e.who === 'Gpt') {
    const label = /--label (\S+)/.exec(t)?.[1];
    out.push({
      ...base,
      kind: 'gpt',
      text: label ? `gpt 줄 세움 — ${one(label, 40)}` : one(t, 90),
    });
  } else if (e.who === 'Push')
    out.push({
      ...base,
      kind: 'push',
      text: one(t.replace(/ · push: .*$/, ''), 100),
    });
  else
    out.push({
      ...base,
      kind: e.who === 'Agent' ? 'agent' : 'other',
      text: one(t, 100),
    });
  return out;
}

export interface GptJob {
  id: string;
  label: string;
  state: string;
  startedAt: string;
  endedAt: string;
  min: string;
  last: string;
}

/** 기록 전체 → 시간순(새 것 위) — 창마다 커밋이 바뀐 것을 잡는다 · gpt 줄 끝을 섞는다 */
export function feedOf(events: string[], gptJobs: GptJob[] = []): FeedItem[] {
  // 창들이 같은 저장소(같은 폴더)를 쓴다 — 마지막 커밋은 모든 창의 "멈춤"에 같이 찍힌다 → 커밋 줄은 저장소 전체에서 바뀐 때 한 번(그 바뀜을 처음 보인 창 이름으로)
  let lastCommit: string | undefined;
  const out: FeedItem[] = [];
  for (const ln of events) {
    const e = parseEvent(ln);
    if (!e) continue;
    const items = humanize(e, e.text.startsWith('멈춤') ? lastCommit : undefined);
    if (e.text.startsWith('멈춤') || e.text.startsWith('시작')) {
      const c = field(e.text, '커밋');
      if (c) lastCommit = c;
    }
    out.push(...items);
  }
  for (const g of gptJobs) {
    if (!g.endedAt || !['done', 'failed', 'limit'].includes(g.state)) continue;
    out.push({
      at: `${g.endedAt.replace(' ', 'T')}+09:00`,
      who: 'Gpt',
      kind: g.state === 'limit' || (g.state === 'failed' && LIMIT_RE.test(g.last)) ? 'limit' : 'gpt',
      // ★ R150 — gpt-run 은 한도를 state "limit" 로 적는다(그 일은 줄에 남아 지킴이가 다시 세운다)
      text: `gpt ${one(g.label, 30)} ${g.state === 'done' ? '끝' : g.state === 'limit' ? '한도로 멈춤' : '실패'} · ${g.min}분 · ${one(g.last, 80)}`,
    });
  }
  return out.sort((a, b) => b.at.localeCompare(a.at));
}

export interface StageInfo {
  round: string;
  n: number;
  m: number;
  name: string;
  at: string;
  table: { n: number; name: string }[];
  history: { n: number; name: string; at: string }[];
}
export interface WinRaw {
  name: string;
  alive: boolean;
  since?: string;
  procs?: number;
}
export interface WinView {
  name: string;
  label: string;
  state: 'running' | 'waiting' | 'limit' | 'ended' | 'off' | 'never';
  word: string;
  round: string;
  title: string;
  stage: StageInfo | null;
  since: string | null;
  lastSay: string;
  lastAt: string | null;
  procs: number;
  events: string[];
  /** ★ R150 A-3 — 한도인 창의 다음 재시도(한도 지킴이 상태 · ISO +09:00) — 없으면 null */
  retry: string | null;
}

/** 한도 지킴이 상태 한 칸(scripts/agent-collect.mjs watchOf) */
export interface WatchEntry {
  status: string;
  retryAt: string | null;
  resetAt: string | null;
  lastRestart: string | null;
  armed: boolean;
  pending: boolean;
  job?: string;
}

const WORD: Record<WinView['state'], string> = {
  running: '도는 중',
  waiting: '기다리는 중',
  limit: '사용량 한도',
  ended: '끝남',
  off: '꺼짐',
  never: '안 떠 있음',
};

/** 창 하나의 상태 — 그 창의 마지막 기록을 본다 */
export function windowView(
  w: WinRaw | undefined,
  name: string,
  events: string[],
  stage: StageInfo | null,
  brief: { round: string; title: string } | null,
  watch: WatchEntry | null = null,
): WinView {
  const mine = events.filter((l) => parseEvent(l)?.who === name);
  const last = mine.length ? parseEvent(mine[mine.length - 1]!) : null;
  const lastStop = [...mine]
    .reverse()
    .map((l) => parseEvent(l)!)
    .find((e) => e.text.startsWith('멈춤'));
  const say = lastStop ? lastSay(lastStop.text) : '';
  let state: WinView['state'];
  if (w?.alive) {
    if (last && (LIMIT_RE.test(last.text) || (last.text.startsWith('멈춤') && LIMIT_RE.test(say)))) state = 'limit';
    else if (last?.text.startsWith('멈춤')) state = 'waiting';
    else state = 'running';
  } else if (w?.since) {
    const end = END_RE.exec(say) ?? (lastStop ? END_RE.exec(field(lastStop.text, '커밋')) : null);
    // 끝남 = 마지막 멈춤이 판 끝을 말했고, 그 뒤에는 창이 꺼진 것 말고 다른 기록이 없음
    const same = !!(last && lastStop && last.at === lastStop.at && last.text === lastStop.text);
    state = end && (same || last?.text.startsWith('창 꺼짐')) ? 'ended' : 'off';
  } else state = 'never';
  let word = WORD[state];
  if (state === 'ended' && lastStop) word = `끝남 — ${one(field(lastStop.text, '커밋').replace(/^\S+\s/, ''), 60)}`;
  const round = stage?.round && stage.round !== '-' ? stage.round : (brief?.round ?? '');
  return {
    name,
    label: WIN_LABEL[name] ?? name,
    state,
    word,
    round,
    title: brief?.title ?? '',
    stage,
    since: w?.since ?? null,
    lastSay: one(say, 200),
    lastAt: last?.at ?? null,
    procs: Number(w?.procs ?? 0),
    events: mine.slice(-30),
    retry: state === 'limit' ? retryOf(watch) : null,
  };
}

/** 지킴이가 아직 손을 놓지 않은 칸의 다음 재시도 시각(데스크탑 시계 · +09:00) */
export function retryOf(x: WatchEntry | null | undefined): string | null {
  if (!x || !x.retryAt || !['waiting', 'restarted', 'relaunched', 'relaunch-wait'].includes(x.status)) return null;
  return /^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(x.retryAt) ? `${x.retryAt.slice(0, 19)}+09:00` : null;
}

export interface DeskStatus {
  uptimeSec?: number;
  memUsedPct?: number;
  memUsedGb?: number;
  memTotalGb?: number;
  diskFreeGb?: number;
  db?: string;
  windows?: WinRaw[];
  events?: string[];
  gpt?: string;
}
export interface Work {
  stages?: Record<string, { brief?: { round: string; title: string }; stage?: StageInfo | null }>;
  repo?: { ahead: number | null; dirty: number; head: string };
  reports?: { name: string; at: string; top: string; bytes: number }[];
  todo?: { title: string; count: number; section: string; bytes: number };
  flow?: Record<string, unknown>;
  gpt?: { jobs: GptJob[]; running: number; queued: number; limited: boolean };
  /** ★ R150 A-3 — 한도 지킴이 상태(창 이름 · Gpt → 칸) */
  watch?: ({ at?: string | null } & Partial<Record<string, WatchEntry | string | null>>) | null;
  at?: string;
}
const watchOf = (work: Work | null, k: string): WatchEntry | null => {
  const v = work?.watch?.[k];
  return v && typeof v === 'object' ? (v as WatchEntry) : null;
};
export const gptRetry = (work: Work | null): string | null => retryOf(watchOf(work, 'Gpt'));

export function windowsOf(st: DeskStatus | null, work: Work | null): WinView[] {
  const events = (st?.events ?? []).map(String);
  return WINDOWS.map((n) =>
    windowView(
      st?.windows?.find((w) => w.name === n),
      n,
      events,
      work?.stages?.[n]?.stage ?? null,
      work?.stages?.[n]?.brief ?? null,
      watchOf(work, n),
    ),
  );
}

/** 사용량 칸 — 알 수 있으면 "한도 걸림 / 정상" · 모르면 null(화면은 램으로) */
export function usageOf(wins: WinView[], work: Work | null): { known: boolean; limited: boolean; who: string[] } {
  const who = wins.filter((w) => w.state === 'limit').map((w) => w.label);
  if (work?.gpt?.limited) who.push('gpt');
  const known = wins.some((w) => w.state !== 'never') || !!work?.gpt;
  return { known, limited: who.length > 0, who };
}
