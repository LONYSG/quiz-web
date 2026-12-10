// ★★★ R147 2부 2-3 — 문항 현황(보기만 · 고치는 단추 없음 — 문항은 GEN 몫) · 문항 찾기 · 한 문항 쪽(기록)
import { useState } from 'react';
import { get, n, when } from '../api.js';
import { A, Bar, Page, Table, go, usePoll } from '../ui.js';

interface Sum {
  grades: { grade: number | null; n: number }[];
  byTopic: { topic: string; grade: number | null; n: number }[];
  worth: { worth: number | null; n: number }[];
  weekly: { week: string; n: number }[];
  video: number;
  total: number;
  target: Record<string, number>;
}
const TOPIC: Record<string, string> = {
  history: '역사',
  science: '과학',
  korea: '한국',
  life: '생활',
  sports: '스포츠',
  arts: '문화 · 예술',
  media: '방송 · 미디어',
};

export function Questions() {
  const s = usePoll(() => get<Sum>('/api/questions/summary'), 0);
  const [q, setQ] = useState('');
  const [qq, setQq] = useState('');
  const r = usePoll(
    () =>
      qq
        ? get<{
            rows: {
              id: string;
              text: string;
              display_answer: string;
              grade: number;
              category: string;
              status: string;
              is_active: boolean;
            }[];
          }>(`/api/questions/search?q=${encodeURIComponent(qq)}`)
        : Promise.resolve({ rows: [] }),
    0,
    [qq],
  );
  const x = s.data;
  const order = [1, 2, 3, 4, 5];
  const max = Math.max(1, ...(x?.grades.map((g) => g.n) ?? [1]));
  const topics = [...new Set(x?.byTopic.map((t) => t.topic) ?? [])];
  return (
    <Page title="문항" sub={x ? `쓰는 문항(승인 · 켜짐) ${n(x.total)}개 · 영상에 나온 문항 ${n(x.video)}개 · 보기만(고치기 · 숨기기는 GEN 몫)` : ' '}>
      <div className="qa-detail">
        <section className="qa-sec">
          <div className="qa-sec-head">
            <h2>등급 · 목표 비율</h2>
          </div>
          <div className="qa-box pad">
            <p className="qa-sub dim">목표 = 3: 30 · 2: 25 · 4: 20 · 1: 15 · 5: 10% — 모자라는 / 남는 장수는 지금 전체 수 기준</p>
            <Table
              head={['등급', '수', '', '지금 %', '목표 %', '모자람(−) / 남음(+)']}
              rows={order.map((g) => {
                const v = x?.grades.find((r) => r.grade === g)?.n ?? 0;
                const pct = x?.total ? (v / x.total) * 100 : 0;
                const tg = x?.target[String(g)] ?? 0;
                const diff = Math.round(v - ((x?.total ?? 0) * tg) / 100);
                return [
                  g,
                  <span className="mono num">{n(v)}</span>,
                  <Bar v={v} max={max} />,
                  `${pct.toFixed(1)}%`,
                  `${tg}%`,
                  <b className={diff < 0 ? 'bad mono' : 'mono'}>{diff > 0 ? `+${n(diff)}` : n(diff)}</b>,
                ];
              })}
            />
          </div>
        </section>
        <section className="qa-sec">
          <div className="qa-sec-head">
            <h2>분야 × 등급</h2>
          </div>
          <div className="qa-box pad">
            <Table
              head={['분야', ...order.map((g) => `등급 ${g}`), '합']}
              rows={topics.map((t) => {
                const cells = order.map((g) => x?.byTopic.find((r) => r.topic === t && r.grade === g)?.n ?? 0);
                return [TOPIC[t] ?? t, ...cells.map((c) => <span className="mono num">{n(c)}</span>), <b className="mono num">{n(cells.reduce((a, b) => a + b, 0))}</b>];
              })}
            />
          </div>
        </section>
        <section className="qa-sec">
          <div className="qa-sec-head">
            <h2>알가치 · 최근 30일에 실린 수</h2>
          </div>
          <div className="qa-box pad">
            <p className="qa-line">
              {x?.worth.map((w) => (
                <span key={String(w.worth)} className="qa-kv">
                  알가치 {w.worth ?? '판정 전'} <b className="mono">{n(w.n)}</b>
                </span>
              ))}
            </p>
            <p className="qa-line">
              {x?.weekly.length ? (
                x.weekly.map((w) => (
                  <span key={w.week} className="qa-kv">
                    {when(w.week, false).slice(5)} 주 <b className="mono">{n(w.n)}</b>
                  </span>
                ))
              ) : (
                <span className="dim">최근 30일에 실린 문항 없음</span>
              )}
            </p>
          </div>
        </section>
        <section className="qa-sec">
          <div className="qa-sec-head">
            <h2>문항 찾기</h2>
          </div>
          <div className="qa-box pad">
            <form
              className="qa-filters"
              onSubmit={(e) => {
                e.preventDefault();
                setQq(q.trim());
              }}
            >
              <input placeholder="번호 · 문제 글 · 정답 일부" value={q} onChange={(e) => setQ(e.target.value)} data-qa-qsearch />
              <button type="submit" className="primary tiny">
                찾기
              </button>
            </form>
            {qq && (
              <Table
                head={['번호', '문제', '정답', '등급', '분류', '상태']}
                rows={(r.data?.rows ?? []).map((q) => [
                  <span className="mono">{q.id}</span>,
                  <span className="qa-ell">{q.text}</span>,
                  q.display_answer,
                  q.grade ?? '-',
                  q.category ?? '-',
                  q.is_active ? q.status : `${q.status} · 꺼짐`,
                ])}
                onRow={(i) => go(`/questions/${r.data!.rows[i]!.id}`)}
                empty={r.loading ? '찾는 중…' : '맞는 문항이 없어요'}
              />
            )}
          </div>
        </section>
      </div>
    </Page>
  );
}

interface QOne {
  question: {
    id: string;
    question_text: string;
    display_answer: string;
    general_hint: string | null;
    hint_answer: string | null;
    explanation: string | null;
    grade: number | null;
    worth: number | null;
    status: string;
    is_active: boolean;
    approved_at: string | null;
    created_at: string;
    category: string | null;
    parent_category: string | null;
  };
  answers: { answer_text: string; is_primary: boolean }[];
  together: {
    shown: number;
    correct: number;
    skipped: number;
    median_ms: number | null;
  };
  solo: { shown: number; correct: number; median_ms: number | null };
  reports: {
    id: string;
    created_at: string;
    text: string;
    handled_at: string | null;
  }[];
  videos: { video_id: number; position: number }[];
}
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '-');
export function QuestionOne({ id }: { id: string }) {
  const d = usePoll(() => get<QOne>(`/api/questions/${id}`), 0, [id]);
  if (d.error) return <Page title="문항">{<p className="qa-result bad">{d.error}</p>}</Page>;
  if (!d.data) return <Page title="문항">불러오는 중…</Page>;
  const { question: q, together: t, solo: s } = d.data;
  return (
    <Page
      title={
        <>
          <A to="/questions" className="qa-back">
            문항
          </A>{' '}
          › #{q.id}
        </>
      }
      sub={`${q.parent_category ? `${q.parent_category} › ` : ''}${q.category ?? '-'} · 등급 ${q.grade ?? '-'} · 알가치 ${q.worth ?? '판정 전'} · ${q.status}${q.is_active ? '' : ' · 꺼짐'} · 실린 날 ${when(q.approved_at ?? q.created_at, false)}`}
    >
      <div className="qa-detail">
        <section className="qa-sec">
          <div className="qa-sec-head">
            <h2>문제</h2>
          </div>
          <div className="qa-box pad">
            <p className="qa-qtext">{q.question_text}</p>
            <p className="qa-line">
              정답 <b>{q.display_answer}</b>
              {d.data.answers.filter((a) => !a.is_primary).length ? (
                <span className="dim">
                  {' '}
                  · 인정 답{' '}
                  {d.data.answers
                    .filter((a) => !a.is_primary)
                    .map((a) => a.answer_text)
                    .join(', ')}
                </span>
              ) : null}
            </p>
            {q.general_hint && <p className="qa-line dim">힌트 {q.general_hint}</p>}
            {q.explanation && <p className="qa-line">{q.explanation}</p>}
          </div>
        </section>
        <section className="qa-sec">
          <div className="qa-sec-head">
            <h2>이 문항의 기록</h2>
          </div>
          <div className="qa-box pad">
            <Table
              head={['', '나온 횟수', '맞힌 비율', '넘긴 비율', '걸린 시간(가운데값)']}
              rows={[
                ['같이 하기', n(t.shown), pct(t.correct, t.shown), pct(t.skipped, t.shown), t.median_ms ? `${(t.median_ms / 1000).toFixed(1)}초` : '-'],
                ['혼자 하기', n(s.shown), pct(s.correct, s.shown), '-', s.median_ms ? `${(s.median_ms / 1000).toFixed(1)}초` : '-'],
              ]}
            />
            {d.data.videos.length ? <p className="qa-line dim">영상 {d.data.videos.map((v) => `${v.video_id}회 ${v.position}번`).join(' · ')}</p> : null}
            <h3>달린 제보</h3>
            {d.data.reports.length ? (
              <ul className="qa-list">
                {d.data.reports.map((r) => (
                  <li key={r.id} className="qa-ell">
                    {when(r.created_at, false)} {r.handled_at ? <span className="dim">처리됨</span> : <b>처리 안 됨</b>} {r.text}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="qa-empty dim">없음</p>
            )}
          </div>
        </section>
      </div>
    </Page>
  );
}
