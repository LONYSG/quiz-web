// ★★★ R147 2부 2-3 — 플레이 통계(기간 7 · 30 · 90 · 직접 · 예외 / bot 딱지 계정은 늘 뺌) — 숫자가 주인공 · 그림은 작게 · 숫자마다 뜻 한 줄
import { useState } from 'react';
import { get, n, when } from '../api.js';
import { Bar, Page, Table, go, usePoll } from '../ui.js';
import { KIND } from './Dashboard.js';

interface St {
  ms: number;
  from: string;
  to: string;
  n: number;
  daily: {
    day: string;
    visits: number;
    signups: number;
    games: Record<string, number> | null;
    solo: number;
  }[];
  heat: { dow: number; hour: number; n: number }[];
  sizes: { players: number; n: number }[];
  endReasons: { reason: string; n: number }[];
  grades: {
    grade: number;
    shown: number;
    correct: number;
    skipped: number;
    median_ms: number | null;
  }[];
  hard: {
    id: string;
    grade: number;
    shown: number;
    rate: number;
    mean: number;
    diff: number;
    text: string;
  }[];
  easy: {
    id: string;
    grade: number;
    shown: number;
    rate: number;
    mean: number;
    diff: number;
    text: string;
  }[];
  solo: { runs: number; avg: number; best: number; dist: number[] | null };
  belts: { belt_step: number; n: number }[];
  points: { correct: number; minigame: number; grants: number; spent: number };
}
const END: Record<string, string> = {
  completed: '끝까지',
  force_ended: '방장이 끝냄',
  no_questions: '문제 바닥',
  abandoned: '버려짐',
  server_restart: '서버 재시작',
  admin_closed: '운영자가 닫음',
  '(진행 중)': '진행 중',
};
const DOW = ['', '월', '화', '수', '목', '금', '토', '일'];

export function Stats() {
  const [days, setDays] = useState('30');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [minN, setMinN] = useState('5');
  const qs = days === 'custom' ? `days=custom&from=${from}&to=${to}&n=${minN}` : `days=${days}&n=${minN}`;
  const d = usePoll(() => get<St>(`/api/stats?${qs}`), 0, [qs]);
  const x = d.data;
  const total = (g: Record<string, number> | null) => Object.values(g ?? {}).reduce((a, b) => a + b, 0);
  const maxDay = Math.max(1, ...(x?.daily.map((r) => total(r.games) + r.solo) ?? [1]));
  const maxHeat = Math.max(1, ...(x?.heat.map((h) => h.n) ?? [1]));
  const modes = [...new Set(x?.daily.flatMap((r) => Object.keys(r.games ?? {})) ?? [])];
  const inv = (x?.grades ?? [])
    .map((g, i, a) => (i > 0 && g.shown && a[i - 1]!.shown && g.correct / g.shown > a[i - 1]!.correct / a[i - 1]!.shown ? g.grade : null))
    .filter(Boolean);
  return (
    <Page
      title="통계"
      sub={x ? `${when(x.from, false)} ~ ${when(x.to, false)} · ${x.ms}ms · 예외 · bot 딱지 계정은 늘 뺌` : ' '}
      tools={
        <div className="seg">
          {[
            ['7', '7일'],
            ['30', '30일'],
            ['90', '90일'],
            ['custom', '직접'],
          ].map(([v, l]) => (
            <button key={v} type="button" className={days === v ? 'seg-btn active' : 'seg-btn'} onClick={() => setDays(v!)}>
              {l}
            </button>
          ))}
        </div>
      }
    >
      {days === 'custom' && (
        <div className="qa-filters">
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="시작" />
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="끝" />
        </div>
      )}
      {d.error && <p className="qa-result bad">{d.error}</p>}
      <div className="qa-detail">
        <section className="qa-sec qa-wide">
          <div className="qa-sec-head">
            <h2>날짜별</h2>
          </div>
          <div className="qa-box pad">
            <p className="qa-sub dim">방문 = 그날 로그인에 성공한 계정 수 · 가입 = 그날 만든 계정 · 판 = 그날 끝난 판(같이 하기 종류별 · 혼자 하기)</p>
            <Table
              head={['날짜', '방문', '가입', ...modes.map((m) => KIND[m] ?? m), '혼자', '']}
              rows={(x?.daily ?? [])
                .slice()
                .reverse()
                .map((r) => [
                  when(r.day, false).slice(5),
                  <span className="mono num">{n(r.visits)}</span>,
                  <span className="mono num">{n(r.signups)}</span>,
                  ...modes.map((m) => <span className="mono num">{n(r.games?.[m] ?? 0)}</span>),
                  <span className="mono num">{n(r.solo)}</span>,
                  <Bar v={total(r.games) + r.solo} max={maxDay} />,
                ])}
            />
          </div>
        </section>
        <section className="qa-sec">
          <div className="qa-sec-head">
            <h2>등급별 실제 정답률</h2>
          </div>
          <div className="qa-box pad">
            <p className="qa-sub dim">
              같이 하기 문제 · 맞힘 = 누가 맞혀 끝남 · 넘김 = 투표 · 방장이 넘김 · 시간 = 맞힌 답의 걸린 시간 가운데값
              {inv.length ? ` · ★ 등급 차례가 뒤집힌 곳: ${inv.join(', ')}` : ''}
            </p>
            <Table
              head={['등급', '나온 수', '맞힌 비율', '넘긴 비율', '가운데 시간']}
              rows={(x?.grades ?? []).map((g) => [
                inv.includes(g.grade) ? <b className="bad">{g.grade} ↕</b> : g.grade,
                <span className="mono num">{n(g.shown)}</span>,
                g.shown ? `${Math.round((g.correct / g.shown) * 100)}%` : '-',
                g.shown ? `${Math.round((g.skipped / g.shown) * 100)}%` : '-',
                g.median_ms ? `${(g.median_ms / 1000).toFixed(1)}초` : '-',
              ])}
            />
          </div>
        </section>
        <section className="qa-sec">
          <div className="qa-sec-head">
            <h2>판 크기 · 끝난 까닭</h2>
          </div>
          <div className="qa-box pad">
            <p className="qa-line">
              {(x?.sizes ?? []).map((s) => (
                <span key={s.players} className="qa-kv">
                  {s.players}명 <b className="mono">{n(s.n)}</b>
                </span>
              ))}
            </p>
            <p className="qa-line">
              {(x?.endReasons ?? []).map((s) => (
                <span key={s.reason} className="qa-kv">
                  {END[s.reason] ?? s.reason} <b className="mono">{n(s.n)}</b>
                </span>
              ))}
            </p>
          </div>
        </section>
        <section className="qa-sec qa-wide">
          <div className="qa-sec-head">
            <h2>요일 × 시(판이 시작된 때)</h2>
          </div>
          <div className="qa-box pad">
            <div className="qa-heat" role="table" aria-label="요일 시간대 판 수">
              {[1, 2, 3, 4, 5, 6, 7].map((dow) => (
                <div key={dow} className="qa-heat-row" role="row">
                  <span className="qa-heat-label">{DOW[dow]}</span>
                  {Array.from({ length: 24 }, (_, h) => {
                    const v = x?.heat.find((r) => r.dow === dow && r.hour === h)?.n ?? 0;
                    return (
                      <span
                        key={h}
                        className="qa-heat-cell"
                        title={`${DOW[dow]} ${h}시 ${v}판`}
                        style={{
                          opacity: v ? 0.15 + (0.85 * v) / maxHeat : 0.06,
                        }}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </section>
        <section className="qa-sec qa-wide">
          <div className="qa-sec-head">
            <h2>너무 어려운 / 너무 쉬운 문항</h2>
          </div>
          <div className="qa-box pad">
            <p className="qa-sub dim">
              나온 횟수
              <select value={minN} onChange={(e) => setMinN(e.target.value)} aria-label="최소 나온 횟수">
                {['3', '5', '10', '20'].map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
              번 이상인 문항 중 같은 등급 평균 맞힌 비율에서 가장 많이 벗어난 위 / 아래 30
            </p>
            <div className="qa-grid2">
              {[
                ['어려운 쪽(평균보다 낮음)', x?.hard ?? []],
                ['쉬운 쪽(평균보다 높음)', x?.easy ?? []],
              ].map(([l, list]) => (
                <div key={l as string}>
                  <h3>{l as string}</h3>
                  <Table
                    head={['번호', '등급', '나옴', '맞힘', '등급 평균', '문제']}
                    rows={(list as St['hard']).map((q) => [
                      <span className="mono">{q.id}</span>,
                      q.grade,
                      q.shown,
                      `${Math.round(q.rate * 100)}%`,
                      `${Math.round(q.mean * 100)}%`,
                      <span className="qa-ell">{q.text}</span>,
                    ])}
                    onRow={(i) => go(`/questions/${(list as St['hard'])[i]!.id}`)}
                  />
                </div>
              ))}
            </div>
          </div>
        </section>
        <section className="qa-sec">
          <div className="qa-sec-head">
            <h2>혼자 하기 · 띠 · 포인트</h2>
          </div>
          <div className="qa-box pad">
            <p className="qa-line">
              판 <b className="mono">{n(x?.solo.runs)}</b> · 평균 맞힘 <b className="mono">{(x?.solo.avg ?? 0).toFixed(1)}</b> · 최고{' '}
              <b className="mono">{x?.solo.best ?? 0}</b>
            </p>
            <p className="qa-line">
              {(x?.belts ?? []).map((b) => (
                <span key={b.belt_step} className="qa-kv">
                  띠 {b.belt_step} <b className="mono">{n(b.n)}</b>
                </span>
              ))}
            </p>
            <p className="qa-sub dim">포인트(기간 안) = 맞혀서 번 것 · 미니게임 보상 · 지급(혼자 하기 포함) · 쓴 것</p>
            <p className="qa-line">
              번 것 <b className="mono">{n(x?.points.correct)}</b> · 미니게임 <b className="mono">{n(x?.points.minigame)}</b> · 지급{' '}
              <b className="mono">{n(x?.points.grants)}</b> · 쓴 것 <b className="mono">{n(x?.points.spent)}</b>
            </p>
          </div>
        </section>
      </div>
    </Page>
  );
}
