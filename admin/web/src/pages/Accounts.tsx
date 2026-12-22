// ★★★ R147 2부 2-2 · 2-4 — 계정 목록(찬종 "자세히") · 계정 한 사람(쪽) · 포인트 주기 · 비밀번호 초기화 · 지인 · 딱지 · 정지 / 풀기 · 접속 끊기
import { useState } from 'react';
import { ApiError, ago, get, n, post, when } from '../api.js';
import { A, Ask, Badge, Empty, Page, Result, Row as KRow, Sheet, Table, go, useIsMobile, usePoll } from '../ui.js';
import { KIND } from './Dashboard.js';

interface Row {
  id: string;
  login_id: string;
  nickname: string;
  created_at: string;
  stat_exclude: 'bot' | 'exception' | null;
  is_friend: boolean;
  solo_best: number;
  belt_step: number | null;
  /** ★★★ R169 — 아이템 없이 딴 띠 */
  belt_bare?: boolean;
  balance: number;
  games: number;
  solos: number;
  last_active: string | null;
  online: boolean;
  suspended: boolean;
  suspended_until: string | null;
  suspended_forever: boolean;
  /** ★★★ R162 — 손님(가입 전) · 마지막 온 때 */
  is_guest?: boolean;
  last_seen_at?: string | null;
}

export function Tags({ r }: { r: Pick<Row, 'is_friend' | 'stat_exclude' | 'suspended' | 'suspended_until' | 'suspended_forever' | 'online'> & { is_guest?: boolean } }) {
  return (
    <span className="qa-tags">
      {r.online && <Badge k="online">접속 중</Badge>}
      {r.is_guest && <Badge k="guest">손님</Badge>}
      {r.suspended && (
        <Badge k="suspended">
          정지
          {r.suspended_forever ? '' : r.suspended_until ? ` ~${when(r.suspended_until, false).slice(5)}` : ''}
        </Badge>
      )}
      {r.is_friend && <Badge k="friend">지인</Badge>}
      {r.stat_exclude === 'exception' && <Badge k="exception">예외</Badge>}
      {r.stat_exclude === 'bot' && <Badge k="bot">bot</Badge>}
    </span>
  );
}

const SORTS: [string, string][] = [
  ['joined', '가입 최근'],
  ['active', '마지막 활동'],
  ['balance', '잔액'],
  ['games', '판 수'],
];
const DAYS: [string, string][] = [
  ['', '활동 전체'],
  ['1', '1일 안'],
  ['7', '7일 안'],
  ['30', '30일 안'],
];
const FILTERS: [string, string][] = [
  ['', '딱지 전부'], // R150 gpt 사진 검수 3 — 요약 줄 · 창에서 '전부'만으로는 무엇을 거르는지 몰랐다
  ['friend', '지인'],
  ['exception', '예외'],
  ['suspended', '정지'],
  ['bot', 'bot'],
  ['none', '딱지 없음'],
  ['guest', '손님'], // ★★★ R162 — 기본은 회원만 · 손님은 여기서만(마지막 온 때 · 판 수)
];

export function Accounts() {
  const [q, setQ] = useState('');
  const [qq, setQq] = useState('');
  const [sort, setSort] = useState('joined');
  const [tag, setTag] = useState('');
  const [online, setOnline] = useState(false);
  const [bots, setBots] = useState(false);
  const [days, setDays] = useState('');
  const [page, setPage] = useState(1);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [grant, setGrant] = useState(false);
  // ★ R150 B-4 — 휴대폰: 검색 칸 하나 + "거르기 — 지금 값 ›" 한 줄 → 누르면 아래 창(찬종 "나열하지 않는다" · docs/27 §1 · docs/26) · PC 는 한 줄에 펼친 꼴 그대로
  const mobile = useIsMobile();
  const [sheet, setSheet] = useState(false);
  const label = (xs: [string, string][], v: string) => xs.find(([k]) => k === v)?.[1] ?? v;
  const controls = (
    <>
      <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="정렬">
        {SORTS.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
      <select
        value={tag}
        onChange={(e) => {
          setTag(e.target.value);
          setPage(1);
        }}
        aria-label="딱지"
      >
        {FILTERS.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
      <select
        value={days}
        onChange={(e) => {
          setDays(e.target.value);
          setPage(1);
        }}
        aria-label="기간"
      >
        {DAYS.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
      <label className="qa-check">
        <input
          type="checkbox"
          checked={online}
          onChange={(e) => {
            setOnline(e.target.checked);
            setPage(1);
          }}
        />{' '}
        접속 중
      </label>
      <label className="qa-check">
        <input
          type="checkbox"
          checked={bots}
          onChange={(e) => {
            setBots(e.target.checked);
            setPage(1);
          }}
        />{' '}
        bot 보이기
      </label>
    </>
  );
  const filterSum = [label(SORTS, sort), label(FILTERS, tag), label(DAYS, days), online ? '접속 중' : '', bots ? 'bot 보임' : ''].filter(Boolean).join(' · ');
  const qs = new URLSearchParams({
    q: qq,
    sort,
    tag,
    online: online ? '1' : '',
    bots: bots ? '1' : '',
    days,
    page: String(page),
  });
  const d = usePoll(
    () =>
      get<{
        rows: Row[];
        total: number;
        page: number;
        pageSize: number;
        ms: number;
      }>(`/api/accounts?${qs}`),
    0,
    [qs.toString()],
  );
  const rows = d.data?.rows ?? [];
  const pages = Math.max(1, Math.ceil((d.data?.total ?? 0) / (d.data?.pageSize ?? 50)));
  const toggle = (id: string) =>
    setPicked((s) => {
      const x = new Set(s);
      if (x.has(id)) x.delete(id);
      else x.add(id);
      return x;
    });
  return (
    <Page
      title="계정"
      sub={d.data ? `${n(d.data.total)}명${bots ? '' : ' · bot 숨김'} · ${d.data.ms}ms` : ' '}
      tools={
        <button type="button" className="primary tiny" disabled={!picked.size} onClick={() => setGrant(true)} data-qa-grant-open>
          포인트 주기{picked.size ? ` ${picked.size}명` : ''}
        </button>
      }
    >
      <form
        className="qa-filters"
        data-qa-filters
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setQq(q);
        }}
      >
        <input placeholder="아이디 · 닉네임 찾기" value={q} onChange={(e) => setQ(e.target.value)} data-qa-search />
        {mobile ? (
          <div className="qa-box qa-filter-sum">
            <KRow k="거르기" onClick={() => setSheet(true)} chev>
              <span data-qa-filter-sum>{filterSum}</span>
            </KRow>
          </div>
        ) : (
          controls
        )}
      </form>
      {sheet && (
        <Sheet title="거르기" onClose={() => setSheet(false)} kind="filters">
          <div className="qa-filters qa-filters-sheet">{controls}</div>
        </Sheet>
      )}
      <Table
        head={['', '아이디', '닉네임', '가입', '마지막 활동', '잔액', '띠', '혼자 최고', '판(같이/혼자)', '딱지']}
        cols="accounts"
        rows={rows.map((r) => [
          // ★ R149 B-2 — 휴대폰(쌓인 표) 첫 줄 = 체크칸 · 닉네임 굵게 · 아이디 오른쪽 흐리게(긴 것은 …) — 펼친 표(PC)에서는 체크칸만 보이고 아이디 · 닉네임은 제 칸(admin.css .qa-acc-who)
          <span key="c" className="qa-acc-who">
            <input
              type="checkbox"
              aria-label="고르기"
              checked={picked.has(r.login_id)}
              onClick={(e) => e.stopPropagation()}
              onChange={() => toggle(r.login_id)}
            />
            <b className="qa-acc-nick">{r.nickname}</b>
            <span className="qa-acc-id mono dim">{r.login_id}</span>
          </span>,
          <span className="mono">{r.login_id}</span>,
          <b className="qa-nick">{r.nickname}</b>,
          // 날짜 · 'n일 전'은 한 줄(휴대폰 좁은 칸에서 "2026-" / "12-10" 두 줄로 접혔다 — 표는 칸 안 가로 스크롤)
          <span className="nowrap">{when(r.created_at, false)}</span>,
          <span className="nowrap">{ago(r.last_active)}</span>,
          <span className="mono num">{n(r.balance)}</span>,
          // ★★★ R169 — 맨손 띠 = 게임 화면의 띠와 같은 금실
          <span className="nowrap">
            {r.belt_step ?? '-'}
            {r.belt_bare && <i className="qa-belt-gold" role="img" title="아이템 없이 딴 띠" aria-label="아이템 없이 딴 띠" />}
          </span>,
          <span className="mono num">{r.solo_best}</span>,
          <span className="mono num">
            {n(r.games)} / {n(r.solos)}
          </span>,
          <Tags r={r} />,
        ])}
        onRow={(i) => go(`/accounts/${rows[i]!.id}`)}
        empty={d.loading ? '불러오는 중…' : '맞는 계정이 없어요'}
      />
      <div className="qa-pager">
        <button type="button" className="ghost tiny" disabled={page <= 1} onClick={() => setPage(page - 1)}>
          이전
        </button>
        <span className="mono">
          {page} / {pages}
        </span>
        <button type="button" className="ghost tiny" disabled={page >= pages} onClick={() => setPage(page + 1)}>
          다음
        </button>
      </div>
      {grant && (
        <GrantFlow
          logins={[...picked]}
          onDone={() => {
            setGrant(false);
            setPicked(new Set());
            d.reload();
          }}
          onCancel={() => setGrant(false)}
        />
      )}
    </Page>
  );
}

interface PlanRow {
  login: string;
  ok: boolean;
  why?: string;
  nickname?: string;
  before?: number;
  after?: number;
}
/** 포인트 주기: 입력 → 확인 창(누구에게 얼마 · 전 → 후 잔액 표) → 결과 한 줄 */
export function GrantFlow({ logins, onDone, onCancel }: { logins: string[]; onDone: () => void; onCancel: () => void }) {
  const [ids, setIds] = useState(logins.join(', '));
  const [points, setPoints] = useState('');
  const [reason, setReason] = useState('admin');
  const [note, setNote] = useState('');
  const [plan, setPlan] = useState<PlanRow[] | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const body = { logins: ids, points: Number(points), reason, note };
  const preview = async () => {
    try {
      const r = await post<{ plan: PlanRow[] }>('/api/accounts/grant/preview', body);
      setPlan(r.plan);
    } catch (e) {
      setMsg({ ok: false, text: (e as ApiError).message });
    }
  };
  const run = async () => {
    setPlan(null);
    try {
      const r = await post<{ ok: boolean; message: string }>('/api/accounts/grant', body);
      setMsg({ ok: r.ok, text: r.message });
      setTimeout(onDone, 1500);
    } catch (e) {
      setMsg({ ok: false, text: (e as ApiError).message });
    }
  };
  return (
    <div className="modal-back popup-back" onPointerDown={(e) => e.target === e.currentTarget && onCancel()}>
      <form
        className="modal qa-modal"
        role="dialog"
        aria-label="포인트 주기"
        data-qa-grant
        onSubmit={(e) => {
          e.preventDefault();
          void preview();
        }}
      >
        <h2>포인트 주기</h2>
        <label className="qa-field">
          <span>아이디(쉼표 · 띄어쓰기로 여럿)</span>
          <input value={ids} onChange={(e) => setIds(e.target.value)} data-qa-grant-logins />
        </label>
        <div className="qa-row2">
          <label className="qa-field">
            <span>포인트(1~1000)</span>
            <input inputMode="numeric" value={points} onChange={(e) => setPoints(e.target.value.replace(/[^0-9]/g, ''))} data-qa-grant-points />
          </label>
          <label className="qa-field">
            <span>까닭</span>
            <select value={reason} onChange={(e) => setReason(e.target.value)}>
              <option value="admin">운영자 지급</option>
              <option value="feedback_monthly_top">이달의 제보왕</option>
            </select>
          </label>
        </div>
        <label className="qa-field">
          <span>메모(200자까지 · 받는 사람에게는 안 보임)</span>
          <input value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />
        </label>
        <Result msg={msg} />
        <div className="confirm-actions">
          <button type="button" className="confirm-cancel" onClick={onCancel}>
            취소
          </button>
          <button type="submit" className="primary tone-calm" disabled={!ids.trim() || !points}>
            확인 보기
          </button>
        </div>
      </form>
      {plan && (
        <Ask
          kind="qa-grant"
          title={`${plan.filter((p) => p.ok).length}명에게 +${points}P 줄까요?`}
          label="주기"
          note={
            <span className="qa-plan">
              {plan.map((p) => (
                <span key={p.login} className={p.ok ? 'qa-plan-row' : 'qa-plan-row bad'}>
                  <b>{p.nickname ?? p.login}</b> <span className="mono dim">{p.login}</span>{' '}
                  {p.ok ? (
                    <span className="mono">
                      {n(p.before)} → {n(p.after)}
                    </span>
                  ) : (
                    <span>{p.why}</span>
                  )}
                </span>
              ))}
            </span>
          }
          onOk={() => void run()}
          onCancel={() => setPlan(null)}
        />
      )}
    </div>
  );
}

interface One {
  account: Row & {
    stat_exclude_note: string | null;
    suspended_note: string | null;
    suspended_at: string | null;
    must_change_password: boolean;
  };
  points: {
    correct: number;
    video: number;
    minigame: number;
    solo: number;
    grants: number;
    spent: number;
  };
  grants: {
    id: string;
    created_at: string;
    amount: number;
    reason: string;
    note: string | null;
  }[];
  spends: { id: string; created_at: string; amount: number; reason: string }[];
  games: {
    id: string;
    started_at: string;
    mode: string;
    end_reason: string | null;
    final_rank: number | null;
    final_score: number | null;
    players: number;
  }[];
  solo: {
    recent: {
      id: string;
      started_at: string;
      correct: number;
      asked: number;
      end_reason: string | null;
    }[];
    best: number;
    runs: number;
  };
  logins: {
    at: string;
    kind: string;
    ip: string | null;
    user_agent: string | null;
  }[];
  reportsBy: {
    id: string;
    created_at: string;
    kind: string;
    text: string;
    handled_at: string | null;
  }[];
  reportsAbout: {
    id: string;
    created_at: string;
    kind: string;
    text: string;
    handled_at: string | null;
  }[];
  room: { code: string; kind: string; state: string } | null;
  audit: { at: string; action: string; summary: string; ok: boolean }[];
}
const AUTH_KIND: Record<string, string> = {
  login: '로그인',
  login_fail: '실패',
  locked: '잠금',
  logout: '로그아웃',
  signup: '가입',
  password_change: '비밀번호 바꿈',
};
const GRANT_REASON: Record<string, string> = {
  admin: '운영자 지급',
  feedback_monthly_top: '이달의 제보왕',
  feedback_adopted: '제보 채택',
  team_win: '팀전 승리',
};

export function AccountOne({ id }: { id: string }) {
  const d = usePoll(() => get<One>(`/api/accounts/${id}`), 0, [id]);
  const [ask, setAsk] = useState<null | 'reset' | 'friend' | 'tag' | 'suspend' | 'unsuspend' | 'kick' | 'grant'>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [temp, setTemp] = useState<string | null>(null);
  const [tagKind, setTagKind] = useState<'exception' | 'bot' | ''>('');
  const [note, setNote] = useState('');
  const [days, setDays] = useState('7');
  const doIt = async (url: string, body: unknown = {}) => {
    setAsk(null);
    try {
      const r = await post<{ message?: string; temp?: string }>(url, body);
      if (r.temp) setTemp(r.temp);
      setMsg({ ok: true, text: r.message ?? '했어요' });
      d.reload();
    } catch (e) {
      setMsg({ ok: false, text: (e as ApiError).message });
    }
  };
  if (d.error) return <Page title="계정">{<p className="qa-result bad">{d.error}</p>}</Page>;
  if (!d.data) return <Page title="계정">불러오는 중…</Page>;
  const { account: a, points: p } = d.data;
  const earned = p.correct + p.video + p.minigame + p.solo + p.grants;
  return (
    <Page
      title={
        <>
          <A to="/accounts" className="qa-back">
            계정
          </A>{' '}
          › {a.nickname}
        </>
      }
      sub={
        <>
          <span className="mono">{a.login_id}</span> · 가입 {when(a.created_at)} · 마지막 활동 {ago(a.last_active)} <Tags r={a} />
        </>
      }
    >
      <div className="qa-actions" data-qa-account-actions>
        <button type="button" className="primary tiny" onClick={() => setAsk('grant')}>
          포인트 주기
        </button>
        <button type="button" className="ghost tiny" onClick={() => setAsk('reset')}>
          비밀번호 초기화
        </button>
        <button type="button" className="ghost tiny" onClick={() => setAsk('friend')}>
          지인 {a.is_friend ? '끄기' : '켜기'}
        </button>
        <button
          type="button"
          className="ghost tiny"
          onClick={() => {
            setTagKind(a.stat_exclude ? '' : 'exception');
            setNote('');
            setAsk('tag');
          }}
        >
          {a.stat_exclude ? '딱지 떼기' : '예외 · bot 딱지'}
        </button>
        {a.suspended ? (
          <button type="button" className="ghost tiny" onClick={() => setAsk('unsuspend')}>
            정지 풀기
          </button>
        ) : (
          <button
            type="button"
            className="ghost tiny qa-danger"
            onClick={() => {
              setNote('');
              setAsk('suspend');
            }}
          >
            정지
          </button>
        )}
        <button type="button" className="ghost tiny" onClick={() => setAsk('kick')}>
          접속 끊기
        </button>
      </div>
      <Result msg={msg} />
      <div className="qa-detail">
        <section className="qa-sec">
          <div className="qa-sec-head">
            <h2>포인트</h2>
          </div>
          <div className="qa-box pad">
            <p className="qa-big">
              <b>{n(a.balance)}</b>
              <small>P 잔액</small>
            </p>
            <p className="qa-line dim">
              번 것 {n(earned)} = 맞힘 {n(p.correct)} · 유튜브 덤 {n(p.video)} · 미니게임 {n(p.minigame)} · 혼자 {n(p.solo)} · 지급 {n(p.grants)} / 쓴 것{' '}
              {n(p.spent)}
            </p>
            <h3>지급</h3>
            {d.data.grants.length ? (
              <ul className="qa-list">
                {d.data.grants.map((g) => (
                  <li key={g.id}>
                    {when(g.created_at)} <b className="mono">+{g.amount}</b> {GRANT_REASON[g.reason] ?? g.reason} <span className="dim">{g.note}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>지급 없음</Empty>
            )}
            <h3>쓴 것</h3>
            {d.data.spends.length ? (
              <ul className="qa-list">
                {d.data.spends.map((g) => (
                  <li key={g.id}>
                    {when(g.created_at)} <b className="mono">−{g.amount}</b> {g.reason}
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>쓴 것 없음</Empty>
            )}
          </div>
        </section>
        <section className="qa-sec">
          <div className="qa-sec-head">
            <h2>최근 판 20</h2>
          </div>
          <div className="qa-box pad">
            {d.data.room && (
              <p className="qa-line">
                지금 방 <b className="mono">{d.data.room.code}</b> {KIND[d.data.room.kind] ?? d.data.room.kind} · {d.data.room.state}
              </p>
            )}
            {d.data.games.length ? (
              <ul className="qa-list">
                {d.data.games.map((g) => (
                  <li key={g.id}>
                    {when(g.started_at)} {KIND[g.mode] ?? g.mode} · {g.final_rank ? `${g.final_rank}위` : '-'} / {g.players}명 ·{' '}
                    <span className="mono">{n(g.final_score)}점</span> {g.end_reason === 'admin_closed' ? <span className="dim">운영자가 닫음</span> : null}
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>같이 한 판 없음</Empty>
            )}
            <h3>
              혼자 하기 — 최고 <b className="mono">{d.data.solo.best}</b> · {n(d.data.solo.runs)}판
            </h3>
            {d.data.solo.recent.length ? (
              <ul className="qa-list">
                {d.data.solo.recent.map((s) => (
                  <li key={s.id}>
                    {when(s.started_at)} <b className="mono">{s.correct}</b> / {s.asked} <span className="dim">{s.end_reason}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>혼자 한 판 없음</Empty>
            )}
          </div>
        </section>
        <section className="qa-sec">
          <div className="qa-sec-head">
            <h2>로그인 기록 30</h2>
          </div>
          <div className="qa-box pad">
            {d.data.logins.length ? (
              <ul className="qa-list">
                {d.data.logins.map((l, i) => (
                  <li key={i} className="qa-ell">
                    {when(l.at)} <b className={l.kind === 'login' ? undefined : 'bad'}>{AUTH_KIND[l.kind] ?? l.kind}</b>{' '}
                    <span className="mono dim">{l.ip}</span> <span className="dim">{(l.user_agent ?? '').slice(0, 60)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>기록 없음(180일)</Empty>
            )}
          </div>
        </section>
        <section className="qa-sec">
          <div className="qa-sec-head">
            <h2>제보</h2>
          </div>
          <div className="qa-box pad">
            <h3>이 사람이 낸 제보</h3>
            {d.data.reportsBy.length ? (
              <ul className="qa-list">
                {d.data.reportsBy.map((r) => (
                  <li key={r.id} className="qa-ell">
                    {when(r.created_at, false)} {r.handled_at ? <span className="dim">처리됨</span> : <b>처리 안 됨</b>} {r.text}
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>없음</Empty>
            )}
            <h3>이 사람이 신고된 제보</h3>
            {d.data.reportsAbout.length ? (
              <ul className="qa-list">
                {d.data.reportsAbout.map((r) => (
                  <li key={r.id} className="qa-ell">
                    {when(r.created_at, false)} {r.text}
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>없음</Empty>
            )}
            <h3>운영 기록</h3>
            {d.data.audit.length ? (
              <ul className="qa-list">
                {d.data.audit.map((r, i) => (
                  <li key={i} className="qa-ell">
                    {when(r.at)} <b className={r.ok ? undefined : 'bad'}>{r.action}</b> <span className="dim">{r.summary}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>없음</Empty>
            )}
            {a.stat_exclude_note && <p className="qa-line dim">딱지 메모: {a.stat_exclude_note}</p>}
            {a.suspended && <p className="qa-line dim">정지 까닭: {a.suspended_note}</p>}
          </div>
        </section>
      </div>

      {ask === 'grant' && (
        <GrantFlow
          logins={[a.login_id]}
          onDone={() => {
            setAsk(null);
            d.reload();
          }}
          onCancel={() => setAsk(null)}
        />
      )}
      {ask === 'reset' && (
        <Ask
          title={`${a.nickname} 비밀번호를 초기화할까요?`}
          note="임시 비밀번호(6자)를 한 번만 보여 줘요 · 이 사람의 로그인은 모두 끊겨요"
          label="초기화"
          tone="danger"
          onOk={() => void doIt(`/api/accounts/${id}/reset-password`)}
          onCancel={() => setAsk(null)}
        />
      )}
      {ask === 'friend' && (
        <Ask
          title={`${a.nickname} 지인 표시를 ${a.is_friend ? '끌' : '켤'}까요?`}
          label={a.is_friend ? '끄기' : '켜기'}
          onOk={() => void doIt(`/api/accounts/${id}/friend`, { on: !a.is_friend })}
          onCancel={() => setAsk(null)}
        />
      )}
      {ask === 'kick' && (
        <Ask
          title={`${a.nickname} 접속을 끊을까요?`}
          note="로그인 세션을 지우고 접속을 끊어요 — 다시 로그인하면 돼요"
          label="끊기"
          tone="danger"
          onOk={() => void doIt(`/api/accounts/${id}/kick`)}
          onCancel={() => setAsk(null)}
        />
      )}
      {ask === 'unsuspend' && (
        <Ask title={`${a.nickname} 정지를 풀까요?`} label="풀기" onOk={() => void doIt(`/api/accounts/${id}/unsuspend`)} onCancel={() => setAsk(null)} />
      )}
      {ask === 'tag' &&
        (a.stat_exclude ? (
          <Ask
            title={`${a.nickname} 딱지(${a.stat_exclude === 'bot' ? 'bot' : '예외'})를 뗄까요?`}
            note="떼면 지난 기록도 통계에 다시 들어가요"
            label="떼기"
            onOk={() => void doIt(`/api/accounts/${id}/tag`, { kind: null })}
            onCancel={() => setAsk(null)}
          />
        ) : (
          <Ask
            title={`${a.nickname} 에게 딱지를 붙일까요?`}
            note={
              <span className="qa-form-in">
                <span className="seg">
                  {(['exception', 'bot'] as const).map((k) => (
                    <button key={k} type="button" className={tagKind === k ? 'seg-btn active' : 'seg-btn'} onClick={() => setTagKind(k)}>
                      {k === 'bot' ? 'bot(포인트 · 채택 거절)' : '예외(통계에서만 뺌)'}
                    </button>
                  ))}
                </span>
                <input placeholder="메모(필수 · 200자)" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
              </span>
            }
            label="붙이기"
            onOk={() => (note.trim() ? void doIt(`/api/accounts/${id}/tag`, { kind: tagKind, note }) : setMsg({ ok: false, text: '메모를 적어 주세요' }))}
            onCancel={() => setAsk(null)}
          />
        ))}
      {ask === 'suspend' && (
        <Ask
          title={`${a.nickname} 을(를) 정지할까요?`}
          tone="danger"
          note={
            <span className="qa-form-in">
              <span className="seg">
                {[
                  ['1', '1일'],
                  ['7', '7일'],
                  ['30', '30일'],
                  ['forever', '끝없이'],
                ].map(([v, l]) => (
                  <button key={v} type="button" className={days === v ? 'seg-btn active' : 'seg-btn'} onClick={() => setDays(v!)}>
                    {l}
                  </button>
                ))}
              </span>
              <input
                placeholder="까닭(필수 · 200자 · 본인에게는 안 보임)"
                maxLength={200}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                data-qa-suspend-note
              />
              <span className="dim">정지하는 순간 로그인이 끊기고 방에서 나가요</span>
            </span>
          }
          label="정지"
          onOk={() =>
            note.trim()
              ? void doIt(`/api/accounts/${id}/suspend`, {
                  days: days === 'forever' ? 'forever' : Number(days),
                  note,
                })
              : setMsg({ ok: false, text: '까닭을 적어 주세요' })
          }
          onCancel={() => setAsk(null)}
        />
      )}
      {temp && (
        <div className="modal-back popup-back">
          <div className="modal qa-modal" role="dialog" aria-label="임시 비밀번호" data-qa-temp>
            <h2>임시 비밀번호</h2>
            <p className="dim">이 창을 닫으면 다시 볼 수 없어요. 다음 로그인 때 바꾸게 돼요.</p>
            <p className="qa-temp mono">{temp}</p>
            <div className="confirm-actions">
              <button type="button" className="confirm-cancel" onClick={() => setTemp(null)}>
                닫기
              </button>
              <button type="button" className="primary tone-calm" onClick={() => void navigator.clipboard?.writeText(temp)}>
                복사
              </button>
            </div>
          </div>
        </div>
      )}
    </Page>
  );
}
