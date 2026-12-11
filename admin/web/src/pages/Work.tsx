// =============================================================================
// ★ R148 1부 B · C — [작업] 화면(첫 화면 · 폰만으로 작업 상태 관리) — 시안 B 구성
//   휴대폰 차례: 작업 창 넷 → 문항 흐름 → 기록 → 끝난 판 → 찬종이 할 일 → 데스크탑 · 보낸 일
//   PC(넓을 때) 두 열: 왼쪽 = 작업 창 · 문항 흐름 · 데스크탑 · 보낸 일 / 오른쪽 = 기록 · 끝난 판 · 할 일 — 열 안 차례는 휴대폰과 같다
//   일꾼이 보낸 글(기록 · 보고 · 할 일)은 글로만(HTML 아님 — md.tsx)
// =============================================================================
import { useEffect, useMemo, useState } from 'react';
import { ApiError, ago, get, n, post } from '../api.js';
import { Markdown } from '../md.js';
import { Ask, Empty, Result, Row, Sec, Sheet, State, usePoll } from '../ui.js';

interface Stage {
  round: string;
  n: number;
  m: number;
  name: string;
  at: string;
  table: { n: number; name: string }[];
  history: { n: number; name: string; at: string }[];
}
interface Win {
  name: string;
  label: string;
  state: 'running' | 'waiting' | 'limit' | 'ended' | 'off' | 'never';
  word: string;
  round: string;
  title: string;
  stage: Stage | null;
  since: string | null;
  lastSay: string;
  lastAt: string | null;
  procs: number;
  events: string[];
  /** ★ R150 A-3 — 한도인 창의 다음 재시도(한도 지킴이) */
  retry?: string | null;
}
interface Feed {
  at: string;
  who: string;
  kind: string;
  text: string;
  machine?: boolean;
}
interface Job {
  id: string;
  name: string;
  at: string;
  state: string;
  result?: string;
  stale?: boolean;
}
interface FlowRow {
  n: number | null;
  of?: number;
  judgeN?: number;
  chunks?: string[];
  why?: string;
}
interface WorkData {
  at: string | null;
  ageSec: number | null;
  on: boolean;
  desk: {
    memUsedGb: number | null;
    memTotalGb: number | null;
    memUsedPct: number | null;
    diskFreeGb: number | null;
    db: string | null;
    uptimeSec: number | null;
  } | null;
  windows: Win[];
  feed: Feed[];
  reports: {
    name: string;
    at: string;
    top: string;
    bytes: number;
    hasBody: boolean;
  }[];
  flow: {
    web?: FlowRow;
    material?: FlowRow;
    judge?: FlowRow;
    fix?: FlowRow;
    error?: string;
  } | null;
  flowAt: string | null;
  grades: { grade: number; n: number }[];
  todo: {
    title: string;
    count: number;
    section: string;
    hasMore: boolean;
  } | null;
  repo: { ahead: number | null; dirty: number; head: string } | null;
  gpt: {
    running: number;
    queued: number;
    limited: boolean;
    retry?: string | null;
    line: string;
  } | null;
  usage: { known: boolean; limited: boolean; who: string[] };
  jobs: Job[];
  canWake: boolean;
}

const JOB_STATE: Record<string, string> = {
  queued: '기다림',
  taken: '가져감',
  done: '끝',
  failed: '실패',
  dropped: '버림',
};
const TARGET: Record<number, number> = { 3: 30, 2: 25, 4: 20, 1: 15, 5: 10 };
const kstHm = (iso: string): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  const k = new Date(d.getTime() + 9 * 3600_000);
  const p = (x: number) => String(x).padStart(2, '0');
  const today = new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
  const day = k.toISOString().slice(0, 10);
  return day === today ? `${p(k.getUTCHours())}:${p(k.getUTCMinutes())}` : `${p(k.getUTCMonth() + 1)}-${p(k.getUTCDate())}`;
};
const dur = (iso: string | null): string => {
  if (!iso) return '';
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}시간 ${m}분째` : `${m}분째`;
};
const isMobile = (): boolean => document.documentElement.classList.contains('ui-mobile');

export function Work() {
  const d = usePoll(() => get<WorkData>('/api/work'), 20_000);
  const x = d.data;
  const [open, setOpen] = useState<string | null>(() => new URLSearchParams(window.location.search).get('w'));
  const [ask, setAsk] = useState<null | {
    kind: 'open' | 'close' | 'power';
    w?: Win;
    job?: string;
  }>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [report, setReport] = useState<string | null>(null);
  const [todoAll, setTodoAll] = useState(false);
  const run = async (body: { name: string; confirmText?: string }, url = '/api/desktop/job') => {
    setAsk(null);
    try {
      const r = await post<{ message?: string }>(url, body);
      setMsg({ ok: true, text: r.message ?? '넣었어요' });
      d.reload();
    } catch (e) {
      setMsg({ ok: false, text: (e as ApiError).message });
    }
  };
  const openWin = x?.windows.find((w) => w.name === open) ?? null;
  const alive = (x?.windows ?? []).filter((w) => ['running', 'waiting', 'limit'].includes(w.state));

  const winsSec = (
    <Sec
      title="작업 창"
      id="windows"
      tools={x && <span className="dim qa-line">{x.on ? `소식 ${ago(x.at)}` : x.at ? `데스크탑 소식 없음 · ${ago(x.at)}` : '소식 없음'}</span>}
    >
      {(x?.windows ?? []).map((w) => (
        <WinRow
          key={w.name}
          w={w}
          on={!!x?.on}
          open={open === w.name}
          repo={x?.repo ?? null}
          onToggle={() => setOpen(open === w.name ? null : w.name)}
          onAct={(kind) => setAsk({ kind, w })}
        />
      ))}
      {!x && <Empty>불러오는 중…</Empty>}
    </Sec>
  );
  const flowSec = <FlowSec x={x} />;
  const feedSec = <FeedSec feed={x?.feed ?? []} />;
  const repSec = (
    <Sec title="끝난 판" id="reports" tools={<span className="dim qa-line">최근 {x?.reports.length ?? 0}</span>}>
      {(x?.reports ?? []).map((r) => (
        <button key={r.name} type="button" className="qa-r qa-repline" onClick={() => setReport(r.name)} data-qa-report={r.name}>
          <span className="nm mono">{r.name}</span>
          <span className="dt">{kstHm(r.at)}</span>
          <span className="tp">{r.top}</span>
        </button>
      ))}
      {x && !x.reports.length && <Empty>보고 목록이 아직 안 왔어요</Empty>}
    </Sec>
  );
  const todoSec = (
    <Sec
      title={`찬종이 할 일${x?.todo?.count ? ` · ${x.todo.count}` : ''}`}
      id="todo"
      tools={
        x?.todo?.hasMore && (
          <button type="button" className="ghost tiny" onClick={() => setTodoAll(true)} data-qa-todo-more>
            더 보기
          </button>
        )
      }
    >
      <div className="qa-box pad" style={{ border: 0 }}>
        {x?.todo?.section ? <Markdown text={x.todo.section} /> : <Empty>찬종-확인 00 절이 아직 안 왔어요</Empty>}
      </div>
    </Sec>
  );
  const deskSec = (
    <Sec title="데스크탑" id="desk">
      <div className="qa-r">
        <span className="k">상태</span>
        <span className="v">
          {x ? x.on ? <State k="running">켜짐</State> : <State k="off">꺼짐</State> : '-'}
          {x?.desk && x.on ? (
            <span className="dim">
              {' '}
              · 램 {x.desk.memUsedGb ?? '-'} / {x.desk.memTotalGb ?? '-'}GB · 디스크 남음 {x.desk.diskFreeGb ?? '-'}GB · DB {x.desk.db ?? '-'}
            </span>
          ) : null}
        </span>
      </div>
      {x?.gpt && (
        <div className="qa-r">
          <span className="k">gpt 줄</span>
          <span className="v">
            {x.gpt.limited ? <State k="limit">한도 걸림</State> : x.gpt.running ? <State k="running">도는 중</State> : <State k="never">쉼</State>}
            {x.gpt.limited && x.gpt.retry ? <span className="dim num" data-qa-retry="Gpt"> · 다음 재시도 {x.gpt.retry.slice(11, 16)}</span> : null}
            <span className="dim"> · 기다림 {x.gpt.queued}</span>
          </span>
        </div>
      )}
      <div className="qa-r">
        <div className="qa-actions grid3" style={{ width: '100%' }}>
          <button type="button" className="primary" disabled={!x?.canWake || x?.on} onClick={() => void run({ name: 'wake' }, '/api/desktop/wake')} data-qa-power="wake">
            켜기
          </button>
          <button type="button" className="ghost qa-danger" disabled={!x?.on} onClick={() => setAsk({ kind: 'power', job: 'restart' })} data-qa-power="restart">
            다시 시작
          </button>
          <button type="button" className="ghost qa-danger" disabled={!x?.on} onClick={() => setAsk({ kind: 'power', job: 'shutdown' })} data-qa-power="shutdown">
            끄기
          </button>
        </div>
      </div>
    </Sec>
  );
  const jobsSec = (
    <Sec title="보낸 일" id="jobs">
      {(x?.jobs ?? []).slice(0, 8).map((j) => (
        <div key={j.id} className="qa-r">
          <span className="k mono">{kstHm(j.at)}</span>
          <span className="v" style={{ textAlign: 'left' }}>
            <b>{j.name}</b>{' '}
            {j.stale ? (
              <span className="bad">1분 넘게 안 가져감 — 데스크탑이 꺼졌거나 일꾼이 안 돎</span>
            ) : (
              <span className={j.state === 'failed' ? 'bad' : 'dim'}>{JOB_STATE[j.state] ?? j.state}</span>
            )}{' '}
            <span className="dim">{j.result}</span>
          </span>
        </div>
      ))}
      {x && !x.jobs.length && <Empty>보낸 일 없음</Empty>}
    </Sec>
  );

  return (
    <section className="qa-page" data-qa-page="work">
      <Result msg={msg} />
      {d.error && <p className="qa-result bad">{d.error}</p>}
      <div className="qa-cols">
        <div className="qa-col">
          {winsSec}
          {flowSec}
          {!isMobile() && deskSec}
          {!isMobile() && jobsSec}
        </div>
        <div className="qa-col">
          {feedSec}
          {repSec}
          {todoSec}
          {isMobile() && deskSec}
          {isMobile() && jobsSec}
        </div>
      </div>
      {openWin && isMobile() && (
        <Sheet title={`${openWin.label} — ${openWin.round || '판 없음'}`} onClose={() => setOpen(null)} kind="window">
          <WinDetail w={openWin} repo={x?.repo ?? null} />
        </Sheet>
      )}
      {report && <ReportSheet name={report} onClose={() => setReport(null)} />}
      {todoAll && <TodoSheet onClose={() => setTodoAll(false)} />}
      {ask?.kind === 'open' && ask.w && <OpenAsk w={ask.w} onCancel={() => setAsk(null)} onOk={(job) => void run({ name: job })} />}
      {ask?.kind === 'close' && ask.w && (
        <Ask
          kind="qa-close"
          title={`${ask.w.label} 창을 닫을까요?`}
          note={
            <>
              {ask.w.name === 'Design' ? '설계 창이 일하는 중이면 그 일이 끊깁니다.' : '그 창이 하던 일이 끊깁니다.'} 지금: <b>{ask.w.word}</b>
              {ask.w.round ? ` · ${ask.w.round}` : ''}
            </>
          }
          tone="danger"
          typeToConfirm="닫기"
          label="닫기"
          onOk={() => void run({ name: `close ${ask.w!.name}`, confirmText: '닫기' })}
          onCancel={() => setAsk(null)}
        />
      )}
      {ask?.kind === 'power' && (
        <Ask
          kind="qa-power"
          title={ask.job === 'shutdown' ? '데스크탑을 끌까요?' : '데스크탑을 다시 시작할까요?'}
          note={alive.length ? `도는 창: ${alive.map((w) => w.label).join(' · ')} — 모두 끊깁니다.` : '도는 창은 없어요.'}
          tone="danger"
          typeToConfirm={alive.length ? (ask.job === 'shutdown' ? '끄기' : '다시 시작') : null}
          label={ask.job === 'shutdown' ? '끄기' : '다시 시작'}
          onOk={() =>
            void run({
              name: ask.job!,
              confirmText: alive.length ? (ask.job === 'shutdown' ? '끄기' : '다시 시작') : undefined,
            })
          }
          onCancel={() => setAsk(null)}
        />
      )}
    </section>
  );
}

function WinRow({
  w,
  on,
  open,
  repo,
  onToggle,
  onAct,
}: {
  w: Win;
  on: boolean;
  open: boolean;
  repo: WorkData['repo'];
  onToggle: () => void;
  onAct: (k: 'open' | 'close') => void;
}) {
  const isAlive = ['running', 'waiting', 'limit'].includes(w.state);
  const st = w.stage;
  const pct = st && st.m > 0 ? Math.round((Math.min(st.n, st.m) / st.m) * 100) : 0;
  const stageText = st && st.n > 0 ? `단계 ${st.n} / ${st.m} ${st.name}` : st ? '단계 표 없음' : '';
  return (
    <>
      <div
        className={open ? 'qa-win open' : 'qa-win'}
        role="button"
        tabIndex={0}
        aria-expanded={open}
        onClick={onToggle}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onToggle())}
        data-qa-win={w.name}
        data-qa-win-state={w.state}
      >
        <span className="qa-win-name">{w.label}</span>
        <span className="qa-win-main">
          <span className="qa-win-round">
            {w.round || (w.name === 'Design' ? '설계 창' : '판 없음')}
            {stageText ? ` · ${stageText}` : ''}
          </span>
          {st && st.m > 0 && st.n > 0 ? (
            <span
              className={isAlive ? 'qa-prog' : 'qa-prog off'}
              role="progressbar"
              aria-valuenow={pct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`${w.label} 진행`}
            >
              <i style={{ width: `${pct}%` }} />
            </span>
          ) : null}
        </span>
        <span className="qa-win-btn" onClick={(e) => e.stopPropagation()}>
          {isAlive ? (
            <button type="button" className="ghost qa-danger" disabled={!on} onClick={() => onAct('close')} data-qa-close={w.name} aria-label={`${w.label} 창 닫기`}>
              닫기
            </button>
          ) : (
            <button type="button" className="primary" disabled={!on} onClick={() => onAct('open')} data-qa-open={w.name} aria-label={`${w.label} 창 띄우기`}>
              띄우기
            </button>
          )}
        </span>
        <span className="qa-win-meta">
          <State k={w.state}>{w.word}</State>
          {w.state === 'limit' && w.retry ? (
            <span className="num" data-qa-retry={w.name}>
              · 다음 재시도 {w.retry.slice(11, 16)}
            </span>
          ) : null}
          {isAlive && w.since ? <span className="num">· {dur(w.since)}</span> : null}
          {w.lastSay ? <span className="say">· “{w.lastSay}”</span> : null}
        </span>
      </div>
      {open && !isMobile() && (
        <div className="qa-wsheet" data-qa-wsheet={w.name}>
          <WinDetail w={w} repo={repo} />
        </div>
      )}
    </>
  );
}

function WinDetail({ w, repo }: { w: Win; repo: WorkData['repo'] }) {
  const st = w.stage;
  const startOf = (k: number) => st?.history.find((h) => h.n === k)?.at;
  return (
    <div className="qa-form" data-qa-windetail={w.name}>
      {w.title && <p className="qa-line dim">{w.title}</p>}
      {st && st.table.length > 0 ? (
        <ol className="qa-steps" aria-label="단계 표">
          {st.table.map((t) => {
            const cls = t.n < st.n ? 'done' : t.n === st.n ? 'now' : 'todo';
            const at = startOf(t.n);
            return (
              <li key={t.n} className={cls} data-qa-step={cls}>
                <span className="mark">{cls === 'done' ? '✓' : cls === 'now' ? '▶' : ''}</span>
                <span>
                  {t.n}. {t.name}
                </span>
                <span className="when">{at ? at.slice(5, 16).replace('T', ' ') : ''}</span>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="qa-line dim">{st ? '단계 표 없음 — 이 판의 지시서에 단계 표가 없어요' : '단계 기록 없음'}</p>
      )}
      <div className="qa-kvline">
        <span>
          안 올린 커밋 <b>{repo?.ahead ?? '-'}</b>
        </span>
        <span>
          커밋 안 한 파일 <b>{repo?.dirty ?? '-'}</b>
        </span>
        <span>저장소 전체(창들이 같은 폴더)</span>
        {w.procs > 1 && <span className="bad">같은 창 claude {w.procs}개 — 둘 이상 떠 있음</span>}
      </div>
      <pre className="qa-pre" style={{ maxHeight: isMobile() ? undefined : '18rem' }} data-qa-winlog>
        {w.events.length ? w.events.join('\n') : '이 창의 기록 없음'}
      </pre>
    </div>
  );
}

function OpenAsk({ w, onCancel, onOk }: { w: Win; onCancel: () => void; onOk: (job: string) => void }) {
  const canResume = w.name !== 'Design' && w.name !== 'Video'; // R151 D — 영상 창은 제 기억 · 상태 메모가 정본(고정 이어 하기 글 없음)
  const [resume, setResume] = useState(false);
  const fixed =
    w.name === 'Design'
      ? '고정 명령: 기억 폴더의 현재 상태 메모를 읽고 지금 상황을 표 하나로 말한 뒤 기다림'
      : w.name === 'Video'
        ? '영상 창: 지난 세션을 이어서 엶(할 말 없이)'
        : `고정 명령: ai-out/briefs/${w.name.toLowerCase()}.md 읽고 진행`;
  return (
    <Ask
      kind="qa-open"
      title={`${w.label} 창을 띄울까요?`}
      note={
        <span className="qa-form-in">
          {canResume && (
            <span className="seg" role="radiogroup" aria-label="할 말">
              <button
                type="button"
                role="radio"
                aria-checked={!resume}
                className={!resume ? 'seg-btn active' : 'seg-btn'}
                onClick={() => setResume(false)}
                data-qa-say="fixed"
              >
                처음부터
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={resume}
                className={resume ? 'seg-btn active' : 'seg-btn'}
                onClick={() => setResume(true)}
                data-qa-say="resume"
              >
                이어 하기
              </button>
            </span>
          )}
          <span className="dim">{resume ? '앞 창이 꺼졌다 — 끝난 것은 두고 남은 것만(같은 지시서)' : fixed}</span>
          <span className="dim">데스크탑이 1분 안에 Windows Terminal 로 띄워요 · 이미 떠 있으면 새로 띄우지 않아요</span>
        </span>
      }
      tone="calm"
      label="띄우기"
      onOk={() => onOk(`open ${w.name}${resume ? ' resume' : ''}`)}
      onCancel={onCancel}
    />
  );
}

function FlowSec({ x }: { x: WorkData | null }) {
  const [pick, setPick] = useState<string | null>(null);
  const f = x?.flow;
  const total = (x?.grades ?? []).reduce((a, g) => a + g.n, 0);
  const rows: {
    k: string;
    label: string;
    n: number | null;
    tail?: string;
    chunks: string[];
    tone: string;
    why?: string;
  }[] = [
    {
      k: 'web',
      label: 'web 대기',
      n: f?.web?.n ?? null,
      tail: f?.web?.of !== undefined ? `/ ${f.web.of}` : '',
      chunks: f?.web?.chunks ?? [],
      tone: 't-warnbar',
      why: f?.web?.why,
    },
    {
      k: 'material',
      label: '재료',
      n: f?.material?.n ?? null,
      chunks: f?.material?.chunks ?? [],
      tone: '',
    },
    {
      k: 'judge',
      label: '판정 대기',
      n: f?.judge?.n ?? null,
      chunks: f?.judge?.chunks ?? [],
      tone: '',
    },
    {
      k: 'fix',
      label: '고침 대기',
      n: f?.fix?.n ?? null,
      tail: f?.fix?.judgeN ? `/ ${f.fix.judgeN}` : '',
      chunks: f?.fix?.chunks ?? [],
      tone: '',
    },
    {
      k: 'db',
      label: '실 DB 활성',
      n: x ? total : null,
      chunks: [],
      tone: 't-okbar',
    },
  ];
  const max = Math.max(1, ...rows.filter((r) => r.k !== 'db').map((r) => r.n ?? 0));
  const gradeLine = (x?.grades ?? [])
    .filter((g) => TARGET[g.grade])
    .sort((a, b) => b.grade - a.grade)
    .map((g) => `${g.grade}: ${total ? ((g.n / total) * 100).toFixed(1) : '-'}%(목표 ${TARGET[g.grade]})`)
    .join(' · ');
  return (
    <Sec title="문항 흐름" id="flow" tools={x?.flowAt && <span className="dim qa-line">센 때 {ago(x.flowAt)}</span>}>
      {rows.map((r) => {
        const inner = (
          <>
            <span className="lab">{r.label}</span>
            <span className={`qa-hbar ${r.tone}`} aria-hidden="true">
              <i style={{ width: `${r.k === 'db' ? 100 : r.n ? Math.max(2, ((r.n ?? 0) / max) * 100) : 0}%` }} />
            </span>
            <span className="n">{r.n === null ? '—' : `${n(r.n)}${r.tail ? ` ${r.tail}` : ''}`}</span>
          </>
        );
        return (
        <div key={r.k}>
          {r.k === 'db' ? (
            <div className="qa-r qa-flow-row" data-qa-flow={r.k}>
              {inner}
            </div>
          ) : (
            <button type="button" className="qa-r qa-flow-row" onClick={() => setPick(pick === r.k ? null : r.k)} aria-expanded={pick === r.k} data-qa-flow={r.k}>
              {inner}
            </button>
          )}
          {pick === r.k && (
            <div className="qa-chips" data-qa-flow-list={r.k}>
              {r.k === 'fix' && (
                <span className="dim qa-line">
                  판정이 fix 인데 고침 결과 없음 {n(f?.fix?.n ?? 0)} · 고침 결과는 왔는데 판정 없음 {n(f?.fix?.judgeN ?? 0)} —
                </span>
              )}
              {r.chunks.length ? (
                r.chunks.slice(0, 120).map((c) => (
                  <span key={c} className="badge mono">
                    {c}
                  </span>
                ))
              ) : (
                <span className="dim qa-line">{r.why ?? '묶음 없음'}</span>
              )}
            </div>
          )}
        </div>
        );
      })}
      <div className="qa-note">
        {total ? `등급 ${gradeLine}` : '등급 분포 —'}
        {f?.error ? ` · 못 셈: ${f.error}` : ''}
      </div>
    </Sec>
  );
}

const WHO: [string, string][] = [
  ['all', '전부'],
  ['Design', '설계'],
  ['Main', 'MAIN'],
  ['Gen', 'GEN'],
  ['Verify', 'VERIFY'],
  ['Video', '영상'],
  ['Gpt', 'gpt'],
];
const WHO_LABEL: Record<string, string> = {
  Design: '설계',
  Main: 'MAIN',
  Gen: 'GEN',
  Verify: 'VERIFY',
  Video: '영상',
  Gpt: 'gpt',
  Push: '올리기',
  Agent: '일꾼',
};

function FeedSec({ feed }: { feed: Feed[] }) {
  const [who, setWho] = useState('all');
  const [more, setMore] = useState(false);
  const list = useMemo(() => feed.filter((f) => !f.machine && (who === 'all' || f.who === who)), [feed, who]);
  const folded = useMemo(() => feed.filter((f) => f.machine && (who === 'all' || f.who === who)).length, [feed, who]);
  useEffect(() => setMore(false), [who]);
  const shown = more ? list.slice(0, 200) : list.slice(0, 30);
  return (
    <Sec
      title="기록"
      id="feed"
      tools={
        <div className="qa-pills" role="group" aria-label="창 거르기">
          {WHO.map(([k, l]) => (
            <button key={k} type="button" aria-pressed={who === k} onClick={() => setWho(k)} data-qa-feed-who={k}>
              {l}
            </button>
          ))}
        </div>
      }
    >
      {shown.map((f, i) => (
        <div key={`${f.at}-${i}`} className={`qa-feed-row k-${f.kind}`} data-qa-feed={f.kind}>
          <span className="t">{kstHm(f.at)}</span>
          <span className={`who who-${f.who}`}>{WHO_LABEL[f.who] ?? f.who}</span>
          <span className="msg">{f.text}</span>
        </div>
      ))}
      {!list.length && <Empty>기록 없음</Empty>}
      {(list.length > shown.length || folded > 0) && (
        <div className="qa-note qa-row" style={{ justifyContent: 'space-between' }}>
          <span>{folded ? `배경 일 알림 ${folded}줄 접음` : ''}</span>
          {list.length > shown.length && (
            <button type="button" className="ghost tiny" onClick={() => setMore(true)}>
              더 보기({list.length - shown.length})
            </button>
          )}
        </div>
      )}
    </Sec>
  );
}

// ★ R149 B-3 (R148 gpt 사진 검수 5) — 보고 맨 위 머리(첫 빈 줄 앞 · 12줄 안)의 상태 줄(STATUS · COMMIT · MIGRATION…)을 요약 칸으로 위에(글은 그대로 옮김 · 없으면 요약 칸 없음) · 본문은 글 그대로 전부
const SUM_RE = /^(STATUS|COMMIT|MIGRATION)(\([^)]*\))?:\s*(.+)$/;
const SUM_LABEL: Record<string, string> = { STATUS: '상태', COMMIT: '커밋', MIGRATION: '마이그레이션' };
export function reportSummary(text: string): { k: string; v: string }[] {
  const out: { k: string; v: string }[] = [];
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < Math.min(lines.length, 12); i += 1) {
    const l = lines[i]!;
    if (i > 0 && !l.trim()) break;
    const m = SUM_RE.exec(l);
    if (m) out.push({ k: `${SUM_LABEL[m[1]!]}${m[2] ?? ''}`, v: m[3]! });
  }
  return out;
}
function ReportSheet({ name, onClose }: { name: string; onClose: () => void }) {
  const [t, setT] = useState<{ text: string } | { err: string } | null>(null);
  useEffect(() => {
    get<{ text: string }>(`/api/work/report/${encodeURIComponent(name)}`)
      .then((r) => setT({ text: r.text }))
      .catch((e: ApiError) => setT({ err: e.message }));
  }, [name]);
  return (
    <Sheet title={`보고 ${name}`} onClose={onClose} kind="report">
      {!t ? (
        <Empty>불러오는 중…</Empty>
      ) : 'err' in t ? (
        <p className="qa-result bad">{t.err}</p>
      ) : (
        <>
          {reportSummary(t.text).length > 0 && (
            <div className="qa-box qa-sum" data-qa-report-sum>
              {reportSummary(t.text).map((x) => (
                <Row key={x.k} k={x.k}>
                  {x.v}
                </Row>
              ))}
            </div>
          )}
          <pre className="qa-pre" data-qa-report-body>
            {t.text}
          </pre>
        </>
      )}
    </Sheet>
  );
}

function TodoSheet({ onClose }: { onClose: () => void }) {
  const [t, setT] = useState<{ text: string } | { err: string } | null>(null);
  useEffect(() => {
    get<{ text: string }>('/api/work/todo')
      .then((r) => setT({ text: r.text }))
      .catch((e: ApiError) => setT({ err: e.message }));
  }, []);
  return (
    <Sheet title="찬종-확인 전체" onClose={onClose} kind="todo">
      {!t ? <Empty>불러오는 중…</Empty> : 'err' in t ? <p className="qa-result bad">{t.err}</p> : <Markdown text={t.text} />}
    </Sheet>
  );
}
