// ★★★ R147 2부 2-2 — 제보: 처리 안 됨(기본) · 전부 · 종류 거르기 · 글 찾기 · [처리 표시](메모 필수 · 여러 줄) · [처리 풀기]
import { useState } from 'react';
import { FEEDBACK_ADOPT_POINTS, feedbackReasonLabel, type DrawThumbOp } from '@quiz/shared';
import { Thumb } from '../../../../client/src/Thumb.js';
import { ApiError, get, post, when } from '../api.js';
import { A, Ask, Badge, Page, Result, usePoll } from '../ui.js';

interface Rep {
  id: string;
  created_at: string;
  kind: string;
  text: string;
  reasons: string[];
  screen: string;
  handled_at: string | null;
  adopted_at: string | null;
  note: string | null;
  game_id: string | null;
  account_id: string | null;
  login_id: string | null;
  nickname: string | null;
  stat_exclude: string | null;
  target_account_id: string | null;
  target_login: string | null;
  target_nickname: string | null;
  chat_excerpt: { nickname?: string; text?: string }[] | null;
  submitted_answers: { t: string; sent: boolean }[] | null;
  question_id: string | null;
  question_text: string | null;
  display_answer: string | null;
  grade: number | null;
  category: string | null;
  /** ★ R181 — 그림왕 판정(90일이 지나면 그림은 비어 있다) */
  drawing: { word: string; stage: number; why: string; guesses: { text: string; ok: boolean }[]; letters: { read: string; by: string; why?: string } | null; ops: DrawThumbOp[] | null; grid: number | null } | null;
}
const kindOf = (r: Rep) => (r.target_account_id ? ['person', '사람'] : r.kind === 'draw_judge' ? ['draw', '그림왕'] : r.kind === 'question' ? ['question', '문제'] : ['general', '전반']);
/** ★★★ R172 — 사유 칩 이름(글 없이 사유만 고른 제보가 빈 줄로 보이던 것) */
const reasonsOf = (r: Rep) => (r.reasons ?? []).map(feedbackReasonLabel).join(' · ');
const KLABEL: Record<string, string> = {
  bug: '버그',
  awkward: '어색함',
  idea: '제안',
  other: '기타',
  question: '이 문제',
  draw_judge: '그림왕 판정',
};
const DRAW_WHY: Record<string, string> = { blank: '빈 그림', letters: '글자를 써서 탈락', miss: '답 셋이 모두 틀림' };

export function Reports() {
  const [all, setAll] = useState(false);
  const [kind, setKind] = useState('');
  const [q, setQ] = useState('');
  const [qq, setQq] = useState('');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [ask, setAsk] = useState<null | 'handle' | 'undo'>(null);
  const [note, setNote] = useState('');
  const [adopt, setAdopt] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const qs = new URLSearchParams({ all: all ? '1' : '', kind, q: qq });
  const d = usePoll(() => get<{ rows: Rep[]; open: number }>(`/api/reports?${qs}`), 0, [qs.toString()]);
  const rows = d.data?.rows ?? [];
  const toggle = (id: string) =>
    setPicked((s) => {
      const x = new Set(s);
      if (x.has(id)) x.delete(id);
      else x.add(id);
      return x;
    });
  const run = async (undo: boolean) => {
    setAsk(null);
    try {
      const r = await post<{ message: string }>('/api/reports/handle', {
        ids: [...picked],
        note,
        undo,
        adopt: !undo && adopt,
      });
      setMsg({ ok: true, text: r.message });
      setPicked(new Set());
      setNote('');
      setAdopt(false);
      d.reload();
    } catch (e) {
      setMsg({ ok: false, text: (e as ApiError).message });
    }
  };
  return (
    <Page
      title="제보"
      sub={d.data ? `처리 안 됨 ${d.data.open}건 · 보이는 것 ${rows.length}건` : ' '}
      tools={
        <>
          <button type="button" className="primary tiny" disabled={!picked.size} onClick={() => setAsk('handle')} data-qa-handle>
            처리 표시{picked.size ? ` ${picked.size}` : ''}
          </button>
          <button type="button" className="ghost tiny" disabled={!picked.size} onClick={() => setAsk('undo')}>
            처리 풀기
          </button>
        </>
      }
    >
      <form
        className="qa-filters"
        onSubmit={(e) => {
          e.preventDefault();
          setQq(q);
        }}
      >
        <div className="seg">
          <button type="button" className={!all ? 'seg-btn active' : 'seg-btn'} onClick={() => setAll(false)}>
            처리 안 됨
          </button>
          <button type="button" className={all ? 'seg-btn active' : 'seg-btn'} onClick={() => setAll(true)}>
            전부
          </button>
        </div>
        <select value={kind} onChange={(e) => setKind(e.target.value)} aria-label="종류">
          <option value="">모든 종류</option>
          <option value="general">전반</option>
          <option value="question">문제</option>
          <option value="person">사람</option>
          <option value="draw">그림왕 판정</option>
        </select>
        <input placeholder="글 찾기" value={q} onChange={(e) => setQ(e.target.value)} />
      </form>
      <Result msg={msg} />
      <div className="qa-rep-list qa-box">
        {rows.length === 0 && <p className="qa-empty dim">{d.loading ? '불러오는 중…' : '제보가 없어요'}</p>}
        {rows.map((r) => {
          const [k, kl] = kindOf(r);
          return (
            <label key={r.id} className={picked.has(r.id) ? 'qa-rep-card on' : 'qa-rep-card'} data-qa-rep={r.id}>
              <input type="checkbox" checked={picked.has(r.id)} onChange={() => toggle(r.id)} aria-label="고르기" />
              <div className="qa-rep-body">
                <p className="qa-rep-head">
                  <Badge k={k!}>{kl}</Badge> <span className="dim">{KLABEL[r.kind] ?? r.kind}</span> <span className="mono dim">#{r.id}</span> {when(r.created_at)}{' '}
                  {r.handled_at ? (
                    <span className="dim">
                      · 처리 {when(r.handled_at, false)}{r.adopted_at ? ' · 채택' : ''} {r.note}
                    </span>
                  ) : null}
                </p>
                {r.reasons?.length ? <p className="qa-rep-meta dim">{reasonsOf(r)}</p> : null}
                {r.text && <p className="qa-rep-text">{r.text}</p>}
                <p className="qa-rep-meta dim">
                  낸 사람{' '}
                  {r.account_id ? (
                    <A to={`/accounts/${r.account_id}`}>
                      {r.nickname}({r.login_id})
                    </A>
                  ) : (
                    '로그인 전'
                  )}
                  {r.stat_exclude === 'bot' ? ' 🤖' : ''} · 화면 {r.screen}
                  {r.game_id ? ` · 판 #${r.game_id}` : ''}
                </p>
                {r.question_id && (
                  <p className="qa-rep-q">
                    <A to={`/questions/${r.question_id}`}>문항 #{r.question_id}</A> {r.question_text} <b>→ {r.display_answer}</b>{' '}
                    <span className="dim">
                      {r.category} · 등급 {r.grade ?? '-'}
                    </span>
                  </p>
                )}
                {r.submitted_answers?.length ? (
                  <p className="qa-rep-q" data-qa-rep-answers={r.submitted_answers.length}>
                    낸 답{' '}
                    {r.submitted_answers.map((a, i) => (
                      <span key={i}>
                        {i > 0 ? ', ' : ''}
                        <b>{a.t}</b>
                        {a.sent ? '' : <span className="dim"> (직접 적음)</span>}
                      </span>
                    ))}
                  </p>
                ) : null}
                {r.drawing && (
                  <div className="qa-rep-draw" data-qa-rep-draw>
                    {r.drawing.ops ? <Thumb ops={r.drawing.ops} grid={r.drawing.grid ?? undefined} size={180} /> : <span className="dim">그림은 90일이 지나 지웠어요</span>}
                    <div>
                      <p>
                        제시어 <b>{r.drawing.word}</b> <span className="dim">{r.drawing.stage}단계</span>
                      </p>
                      <p>{DRAW_WHY[r.drawing.why] ?? r.drawing.why}</p>
                      <p>AI 답 {r.drawing.guesses.length ? r.drawing.guesses.map((g) => g.text).join(', ') : '없음'}</p>
                      {r.drawing.letters && (
                        <p>
                          읽은 글자 <b>{r.drawing.letters.read}</b> <span className="dim">{[r.drawing.letters.by, r.drawing.letters.why].filter(Boolean).join(', ')}</span>
                        </p>
                      )}
                    </div>
                  </div>
                )}
                {r.target_account_id && (
                  <p className="qa-rep-q">
                    대상{' '}
                    <A to={`/accounts/${r.target_account_id}`}>
                      {r.target_nickname}({r.target_login})
                    </A>
                    {r.chat_excerpt?.length ? (
                      <span className="dim">
                        {' '}
                        ·{' '}
                        {r.chat_excerpt
                          .slice(-3)
                          .map((c) => `${c.nickname}: ${c.text}`)
                          .join(' / ')}
                      </span>
                    ) : null}
                  </p>
                )}
              </div>
            </label>
          );
        })}
      </div>
      {ask === 'handle' && (
        <Ask
          title={`제보 ${picked.size}건을 처리로 표시할까요?`}
          note={
            <>
              <input placeholder="메모(필수 · 200자 · 예: R148 반영)" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} data-qa-handle-note />
              <label className="qa-adopt">
                <input type="checkbox" checked={adopt} onChange={(e) => setAdopt(e.target.checked)} data-qa-handle-adopt /> 채택 — 낸 사람에게 제보마다 {FEEDBACK_ADOPT_POINTS}P{rows.some((r) => picked.has(r.id) && r.kind === 'draw_judge') ? ' (그림왕 판정은 처리만, 포인트 없음)' : ''}
              </label>
            </>
          }
          label="처리 표시"
          onOk={() => (note.trim() ? void run(false) : setMsg({ ok: false, text: '메모를 적어 주세요' }))}
          onCancel={() => {
            setAsk(null);
            setAdopt(false);
          }}
        />
      )}
      {ask === 'undo' && <Ask title={`제보 ${picked.size}건의 처리 표시를 풀까요?`} note="채택으로 준 포인트도 되돌려요" label="풀기" onOk={() => void run(true)} onCancel={() => setAsk(null)} />}
    </Page>
  );
}
