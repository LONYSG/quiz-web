// ★★★ R147 2부 2-6 — 작업(데스크탑): 켜짐 / 꺼짐(마지막 알림 3분 넘으면 꺼짐) · 세 창 · 기록 끝 30줄 · gpt 줄 · 전원 · 창 띄우기(고정 이름만)
import { useState } from 'react';
import { ApiError, ago, get, post, when } from '../api.js';
import { Ask, Page, Result, usePoll } from '../ui.js';

interface Job {
  id: string;
  name: string;
  at: string;
  state: string;
  takenAt?: string;
  doneAt?: string;
  result?: string;
  stale?: boolean;
}
interface Desk {
  status: { uptimeSec?: number; memUsedPct?: number; diskFreeGb?: number; db?: string; windows?: { name: string; alive: boolean; since?: string }[]; events?: string[]; gpt?: string } | null;
  at: string | null;
  ageSec: number | null;
  on: boolean;
  jobs: Job[];
  canWake: boolean;
}
const STATE: Record<string, string> = { queued: '기다림', taken: '가져감', done: '끝', failed: '실패', dropped: '버림' };
const WINDOWS = ['Main', 'Gen', 'Verify'];

export function Desktop() {
  const d = usePoll(() => get<Desk>('/api/desktop'), 15_000);
  const [ask, setAsk] = useState<null | { name: string; title: string; tone: 'danger' | 'calm'; type: string | null }>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const x = d.data;
  const alive = (x?.status?.windows ?? []).filter((w) => w.alive).map((w) => w.name);
  const run = async (url: string, body: unknown) => {
    setAsk(null);
    try {
      const r = await post<{ message?: string }>(url, body);
      setMsg({ ok: true, text: r.message ?? '넣었어요' });
      d.reload();
    } catch (e) {
      setMsg({ ok: false, text: (e as ApiError).message });
    }
  };
  return (
    <Page title="작업" sub={x?.at ? `데스크탑 마지막 알림 ${ago(x.at)} · 1분마다 스스로 알리고 할 일을 가져가요` : '데스크탑 알림 없음'}>
      <div className="qa-detail qa-scroll" data-qa-scroll>
        <section className="card qa-sec">
          <h2>
            데스크탑 {x ? x.on ? <b className="ok-text">켜짐</b> : <b className="dim">꺼짐</b> : '-'}
          </h2>
          <p className="qa-line dim">
            {x?.status ? `메모리 ${x.status.memUsedPct ?? '-'}% · 디스크 남음 ${x.status.diskFreeGb ?? '-'}GB · DB ${x.status.db ?? '-'}` : '상태 없음'}
          </p>
          <div className="qa-actions">
            <button type="button" className="primary tiny" disabled={!x?.canWake || x?.on} onClick={() => void run('/api/desktop/wake', {})}>
              켜기
            </button>
            <button type="button" className="ghost tiny qa-danger" disabled={!x?.on} onClick={() => setAsk({ name: 'shutdown', title: '데스크탑을 끌까요?', tone: 'danger', type: alive.length ? '끄기' : null })}>
              끄기
            </button>
            <button type="button" className="ghost tiny qa-danger" disabled={!x?.on} onClick={() => setAsk({ name: 'restart', title: '데스크탑을 다시 시작할까요?', tone: 'danger', type: alive.length ? '다시 시작' : null })}>
              다시 시작
            </button>
          </div>
          <h3>작업 창</h3>
          <ul className="qa-list">
            {WINDOWS.map((w) => {
              const on = alive.includes(w);
              return (
                <li key={w} className="qa-win">
                  <b>{w}</b> {on ? <span className="ok-text">떠 있음</span> : <span className="dim">없음</span>}
                  <span className="qa-sp" />
                  <button type="button" className="primary tiny" disabled={!x?.on || on} onClick={() => setAsk({ name: `open ${w}`, title: `${w} 창을 띄울까요?`, tone: 'calm', type: null })} data-qa-open={w}>
                    띄우기
                  </button>
                  <button type="button" className="ghost tiny" disabled={!x?.on || !on} onClick={() => setAsk({ name: `close ${w}`, title: `${w} 창을 닫을까요?`, tone: 'danger', type: null })}>
                    닫기
                  </button>
                </li>
              );
            })}
          </ul>
          <Result msg={msg} />
        </section>
        <section className="card qa-sec">
          <h2>보낸 일</h2>
          <ul className="qa-list">
            {(x?.jobs ?? []).map((j) => (
              <li key={j.id} className="qa-ell">
                {when(j.at)} <b>{j.name}</b> {j.stale ? <span className="bad">1분 넘게 안 가져감 — 데스크탑이 꺼져 있거나 일꾼이 안 돎</span> : <span className={j.state === 'failed' ? 'bad' : 'dim'}>{STATE[j.state] ?? j.state}</span>} <span className="dim">{j.result}</span>
              </li>
            ))}
            {!x?.jobs.length && <li className="dim">없음</li>}
          </ul>
          {x?.status?.gpt && <p className="qa-line dim">gpt: {x.status.gpt}</p>}
        </section>
        <section className="card qa-sec qa-wide">
          <h2>기록 끝 30줄</h2>
          <pre className="qa-log qa-log-short">{(x?.status?.events ?? []).join('\n') || '없음'}</pre>
        </section>
      </div>
      {ask && (
        <Ask
          title={ask.title}
          note={ask.type ? `도는 창이 있어요: ${alive.join(' · ')}` : undefined}
          tone={ask.tone}
          typeToConfirm={ask.type}
          label={ask.tone === 'danger' ? ask.name.startsWith('close') ? '닫기' : ask.name === 'shutdown' ? '끄기' : '다시 시작' : '띄우기'}
          onOk={() => void run('/api/desktop/job', { name: ask.name, confirmText: ask.type ?? undefined })}
          onCancel={() => setAsk(null)}
        />
      )}
    </Page>
  );
}
