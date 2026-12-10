// ★★★ R147 2부 2-1 — 운영 기록: 날짜 · 한 일 · 대상으로 걸러 본다(관리 프로그램도 지우거나 고치지 못하는 표)
import { useState } from 'react';
import { get, when } from '../api.js';
import { Page, Table, usePoll } from '../ui.js';

export function Audit() {
  const [action, setAction] = useState('');
  const [target, setTarget] = useState('');
  const [tq, setTq] = useState('');
  const [day, setDay] = useState('');
  const qs = new URLSearchParams({ action, target: tq, day });
  const d = usePoll(() => get<{ rows: { id: string; at: string; action: string; target: string | null; summary: string | null; ip: string | null; user_agent: string | null; ok: boolean }[]; actions: string[] }>(`/api/audit?${qs}`), 30_000, [qs.toString()]);
  return (
    <Page title="운영 기록" sub="바꾸는 일은 빠짐없이 남아요 · 임시 비밀번호 · 토큰은 남기지 않아요">
      <form
        className="qa-filters"
        onSubmit={(e) => {
          e.preventDefault();
          setTq(target);
        }}
      >
        <select value={action} onChange={(e) => setAction(e.target.value)} aria-label="한 일">
          <option value="">모든 일</option>
          {(d.data?.actions ?? []).map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
        <input type="date" value={day} onChange={(e) => setDay(e.target.value)} aria-label="날짜" />
        <input placeholder="대상(예: 계정 12 · 방 · 제보)" value={target} onChange={(e) => setTarget(e.target.value)} />
      </form>
      <Table
        head={['언제', '한 일', '대상', '요약', 'IP', '결과']}
        rows={(d.data?.rows ?? []).map((r) => [when(r.at), <b>{r.action}</b>, <span className="mono">{r.target ?? '-'}</span>, <span className="qa-ell" title={r.summary ?? ''}>{r.summary}</span>, <span className="mono dim">{r.ip}</span>, r.ok ? '성공' : <b className="bad">실패</b>])}
        empty={d.loading ? '불러오는 중…' : '기록이 없어요'}
      />
    </Page>
  );
}
