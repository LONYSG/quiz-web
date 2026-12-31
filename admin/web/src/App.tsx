// ★★★ R147 2부 2-1 · ★ R148 1부 A — 관리 화면 틀(운영판 · 시안 B 구성 + 밝은 파스텔 한 테마)
//   머리 줄(왼쪽 제목 · 오른쪽 데스크탑 상태 한 줄 — 모든 화면 같은 자리) → 요약 띠 넷(도는 창 · 할 일 · 알림 · 사용량) → 내용
//   메뉴: 휴대폰 = 아래 탭 다섯(작업 · 서버 · 계정 · 문항 · 더보기) · PC = 왼쪽 세로 메뉴(전 항목 펼침 · 폭 고정) — 같은 부품 · 같은 순서
import { useEffect, useState, type ComponentType } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  Bot,
  Palette,
  DoorOpen,
  Flag,
  HardDrive,
  History,
  LayoutDashboard,
  ListChecks,
  Megaphone,
  MoreHorizontal,
  ScrollText,
  Server,
  Settings as SettingsIcon,
  Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import Icon from '../../../client/src/Icon.js';
import { ApiError, get, post, setCsrf } from './api.js';
import { A, Page, Result, Row, Sec, go, useIsMobile, usePoll } from './ui.js';
import { Dashboard } from './pages/Dashboard.js';
import { Accounts, AccountOne } from './pages/Accounts.js';
import { Reports } from './pages/Reports.js';
import { QuestionOne, Questions } from './pages/Questions.js';
import { Stats } from './pages/Stats.js';
import { Ops } from './pages/Ops.js';
import { Work } from './pages/Work.js';
import { Alerts } from './pages/Alerts.js';
import { Audit } from './pages/Audit.js';

interface Item {
  to: string;
  label: string;
  icon: LucideIcon;
  /** 아래 탭에 바로 있는 것 */
  tab?: boolean;
  count?: 'unread';
}
/** 메뉴 한 표 — PC 왼쪽 메뉴 · 휴대폰 아래 탭 + 더보기가 같은 차례로 쓴다 */
export const MENU: Item[] = [
  { to: '/', label: '작업', icon: Activity, tab: true },
  { to: '/ops/server', label: '서버', icon: Server, tab: true },
  { to: '/accounts', label: '계정', icon: Users, tab: true },
  { to: '/questions', label: '문항', icon: ListChecks, tab: true },
  { to: '/dashboard', label: '대시보드', icon: LayoutDashboard },
  { to: '/reports', label: '제보', icon: Flag },
  { to: '/stats', label: '통계', icon: BarChart3 },
  { to: '/ops/notice', label: '공지', icon: Megaphone },
  { to: '/ops/rooms', label: '방', icon: DoorOpen },
  { to: '/ops/bot', label: '도담', icon: Bot },
  { to: '/ops/drawsolo', label: '그림왕', icon: Palette },
  { to: '/ops/backups', label: '백업', icon: HardDrive },
  { to: '/ops/logs', label: '로그', icon: ScrollText },
  { to: '/alerts', label: '알림', icon: Bell, count: 'unread' },
  { to: '/audit', label: '운영 기록', icon: History },
  { to: '/settings', label: '설정', icon: SettingsIcon },
];

const usePath = (): string => {
  const [p, setP] = useState(window.location.pathname);
  useEffect(() => {
    const on = () => setP(window.location.pathname);
    window.addEventListener('popstate', on);
    window.addEventListener('qa:nav', on);
    return () => {
      window.removeEventListener('popstate', on);
      window.removeEventListener('qa:nav', on);
    };
  }, []);
  return p;
};

interface AuthState {
  hasPassword: boolean;
  loggedIn: boolean;
  csrf: string | null;
}
export interface Shell {
  desk: {
    on: boolean;
    ageSec: number | null;
    memUsedGb: number | null;
    memTotalGb: number | null;
    memUsedPct: number | null;
  };
  strip: {
    running: number;
    todo: number | null;
    unread: number;
    usage: { known: boolean; limited: boolean; who: string[] };
  };
}

/** 지금 쪽이 메뉴의 어느 것인가 */
const currentOf = (path: string): Item | undefined => {
  if (path === '/' || path === '/desktop' || path === '/work') return MENU[0];
  if (path === '/more') return undefined;
  return [...MENU].sort((a, b) => b.to.length - a.to.length).find((m) => m.to !== '/' && path.startsWith(m.to));
};

export default function App() {
  const path = usePath();
  const [auth, setAuth] = useState<AuthState | null>(null);
  const refresh = () =>
    get<AuthState>('/api/auth/state')
      .then((s) => {
        setCsrf(s.csrf);
        setAuth(s);
      })
      .catch(() => setAuth({ hasPassword: true, loggedIn: false, csrf: null }));
  useEffect(() => {
    void refresh();
    const out = () => void refresh();
    window.addEventListener('qa:logout', out);
    // 알림을 눌러 열린 창 — 서비스 워커가 보낸 주소로
    const onMsg = (e: MessageEvent) => {
      const d = e.data as { type?: string; url?: string } | null;
      if (d?.type === 'qa:open' && typeof d.url === 'string' && /^\/[A-Za-z0-9/_?=&#.-]*$/.test(d.url)) go(d.url);
    };
    navigator.serviceWorker?.addEventListener('message', onMsg);
    return () => {
      window.removeEventListener('qa:logout', out);
      navigator.serviceWorker?.removeEventListener('message', onMsg);
    };
  }, []);

  if (path === '/setup') return <Setup />;
  if (!auth) return <div className="qa-boot dim">불러오는 중…</div>;
  if (!auth.loggedIn) return <Login hasPassword={auth.hasPassword} onIn={refresh} />;
  return <Frame path={path} onOut={refresh} />;
}

function Frame({ path, onOut }: { path: string; onOut: () => void }) {
  const mobile = useIsMobile();
  const sh = usePoll(() => get<Shell>('/api/shell'), 30_000);
  // 쪽을 옮기면 요약 띠 · 알림 수도 새로
  useEffect(() => sh.reload(), [path]); // eslint-disable-line react-hooks/exhaustive-deps
  const page = (() => {
    const m = /^\/accounts\/(\d+)$/.exec(path);
    if (m) return <AccountOne id={m[1]!} />;
    const q = /^\/questions\/(\d+)$/.exec(path);
    if (q) return <QuestionOne id={q[1]!} />;
    if (path === '/accounts') return <Accounts />;
    if (path === '/reports') return <Reports />;
    if (path === '/questions') return <Questions />;
    if (path === '/stats') return <Stats />;
    if (path.startsWith('/ops')) return <Ops tab={path.split('/')[2] ?? 'server'} />;
    if (path === '/dashboard') return <Dashboard />;
    if (path === '/alerts') return <Alerts onChange={sh.reload} />;
    if (path === '/audit') return <Audit />;
    if (path === '/settings') return <Settings onOut={onOut} />;
    if (path === '/more') return <More shell={sh.data} />;
    return <Work />;
  })();
  const cur = currentOf(path);
  const s = sh.data;
  const count = (it: Item) => (it.count === 'unread' && s?.strip.unread ? s.strip.unread : 0);
  const moreCount = MENU.filter((m) => !m.tab).reduce((a, m) => a + count(m), 0);
  return (
    <div className="qa-app" data-qa-app>
      <header className="qa-head" data-qa-head>
        <h1>
          <A to="/">퀴즈도장 관리</A>
        </h1>
        <DeskLine s={s} />
      </header>
      <nav className="qa-strip" aria-label="요약" data-qa-strip>
        <A to="/">
          <b className="t-accent" data-qa-strip-n="running">
            {s ? s.strip.running : '-'}
          </b>
          <small>도는 창</small>
        </A>
        <A to="/#todo">
          <b data-qa-strip-n="todo">{s?.strip.todo ?? '-'}</b>
          <small>할 일</small>
        </A>
        <A to="/alerts">
          <b className={s?.strip.unread ? 't-warn' : undefined} data-qa-strip-n="unread">
            {s ? s.strip.unread : '-'}
          </b>
          <small>알림</small>
        </A>
        {s?.strip.usage.known ? (
          <A to="/">
            <b className={s.strip.usage.limited ? 't-bad' : 't-ok'} data-qa-strip-n="usage">
              {s.strip.usage.limited ? '한도' : '정상'}
            </b>
            <small>{s.strip.usage.limited ? `사용량 · ${s.strip.usage.who.join(' ')}` : '사용량'}</small>
          </A>
        ) : (
          <A to="/">
            <b data-qa-strip-n="ram">{s?.desk.memUsedPct != null ? `${s.desk.memUsedPct}%` : '-'}</b>
            <small>램</small>
          </A>
        )}
      </nav>
      {!mobile && (
        <aside className="qa-side" aria-label="관리 메뉴">
          {MENU.map((it, i) => [
            i === 4 ? <span key="sep" className="qa-side-sep" aria-hidden="true" /> : null,
            <A key={it.to} to={it.to} className={cur?.to === it.to ? 'qa-nav-item on' : 'qa-nav-item'}>
              <Icon icon={it.icon} />
              <span>{it.label}</span>
              {count(it) > 0 && <span className="qa-count">{count(it)}</span>}
            </A>,
          ])}
        </aside>
      )}
      <main className="qa-main" data-qa-main>
        {page}
      </main>
      {mobile && (
        <nav className="qa-tabs" aria-label="관리 메뉴" data-qa-tabs>
          {MENU.filter((m) => m.tab).map((it) => (
            <A key={it.to} to={it.to} className={cur?.to === it.to ? 'qa-tab on' : 'qa-tab'}>
              <Icon icon={it.icon} />
              <span>{it.label}</span>
            </A>
          ))}
          <A to="/more" className={!cur || !cur.tab ? 'qa-tab on' : 'qa-tab'}>
            <Icon icon={MoreHorizontal} />
            <span>더보기</span>
            {moreCount > 0 && <span className="qa-count">{moreCount}</span>}
          </A>
        </nav>
      )}
    </div>
  );
}

/** 머리 줄 오른쪽 — "● 데스크탑 켜짐 · 램 14 / 32GB" / "● 꺼짐 · 마지막 소식 n분 전" */
function DeskLine({ s }: { s: Shell | null }) {
  if (!s) return <span className="qa-desk">-</span>;
  const d = s.desk;
  const ago = d.ageSec == null ? '소식 없음' : d.ageSec < 3600 ? `${Math.max(1, Math.round(d.ageSec / 60))}분 전` : `${Math.round(d.ageSec / 3600)}시간 전`;
  return (
    <A to="/#desk" className={d.on ? 'qa-desk on' : 'qa-desk off'}>
      <i className="qa-dot" aria-hidden="true" />
      <span data-qa-desk={d.on ? 'on' : 'off'}>
        {d.on ? `데스크탑 켜짐 · 램 ${d.memUsedGb ?? '-'} / ${d.memTotalGb ?? '-'}GB` : `데스크탑 꺼짐 · 마지막 소식 ${ago}`}
      </span>
    </A>
  );
}

/** 휴대폰 더보기 — 아래 탭에 없는 메뉴 전부(같은 차례) */
function More({ shell }: { shell: Shell | null }) {
  return (
    <Page title="더보기">
      <Sec title="메뉴">
        {MENU.filter((m) => !m.tab).map((it) => (
          <Row
            key={it.to}
            to={it.to}
            chev
            k={
              <span className="qa-row" style={{ gap: 8, flexWrap: 'nowrap' }}>
                <Icon icon={it.icon} /> {it.label}
              </span>
            }
          >
            {it.count === 'unread' && shell?.strip.unread ? <span className="qa-count">{shell.strip.unread}</span> : null}
          </Row>
        ))}
      </Sec>
    </Page>
  );
}

function Login({ hasPassword, onIn }: { hasPassword: boolean; onIn: () => void }) {
  const [pw, setPw] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try {
      const r = await post<{ csrf: string }>('/api/auth/login', {
        password: pw,
      });
      setCsrf(r.csrf);
      onIn();
    } catch (e) {
      setMsg({ ok: false, text: (e as ApiError).message });
    } finally {
      setBusy(false);
      setPw('');
    }
  };
  return (
    <div className="qa-gate" data-qa-gate="login">
      <form
        className="card qa-gate-card"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <h1>퀴즈도장 관리</h1>
        {hasPassword ? (
          <>
            <label className="qa-field">
              <span>관리 암호</span>
              <input type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus data-qa-password />
            </label>
            <button type="submit" className="primary" disabled={busy || !pw} data-qa-login>
              들어가기
            </button>
          </>
        ) : (
          <p className="dim">아직 관리 암호가 없어요. 서버에서 설정 주소를 받아 열어 주세요.</p>
        )}
        <Result msg={msg} />
      </form>
    </div>
  );
}

function Setup() {
  const token = window.location.hash.slice(1);
  const [state, setState] = useState<string | null>(null);
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => {
    get<{ setup: string | null }>(`/api/auth/state?setup=${encodeURIComponent(token)}`)
      .then((s) => setState(s.setup ?? 'none'))
      .catch(() => setState('none'));
  }, [token]);
  const submit = async () => {
    try {
      await post('/api/auth/setup', { token, password: pw, password2: pw2 });
      setMsg({
        ok: true,
        text: '암호를 정했어요. 이 주소는 이제 쓸 수 없어요.',
      });
      window.history.replaceState(null, '', '/');
      setTimeout(() => go('/'), 1200);
    } catch (e) {
      setMsg({ ok: false, text: (e as ApiError).message });
    }
  };
  return (
    <div className="qa-gate" data-qa-gate="setup">
      <form
        className="card qa-gate-card"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <h1>관리 암호 정하기</h1>
        {state === 'ok' ? (
          <>
            <p className="dim">8자 이상 · 이 주소는 한 번만 쓸 수 있어요(30분).</p>
            <label className="qa-field">
              <span>새 암호</span>
              <input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} data-qa-new />
            </label>
            <label className="qa-field">
              <span>한 번 더</span>
              <input type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} data-qa-new2 />
            </label>
            <button type="submit" className="primary" disabled={!pw || !pw2} data-qa-setup>
              정하기
            </button>
          </>
        ) : state === null ? (
          <p className="dim">확인하는 중…</p>
        ) : (
          <p className="dim">{state === 'expired' ? '설정 주소가 만료됐어요(30분). 서버에서 새로 받아 주세요.' : '이미 썼거나 틀린 설정 주소예요.'}</p>
        )}
        <Result msg={msg} />
      </form>
    </div>
  );
}

function Settings({ onOut }: { onOut: () => void }) {
  const [cur, setCur] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const change = async () => {
    try {
      await post('/api/auth/password', {
        current: cur,
        password: pw,
        password2: pw2,
      });
      setMsg({
        ok: true,
        text: '암호를 바꿨어요. 다른 기기는 모두 로그아웃됐어요.',
      });
      setCur('');
      setPw('');
      setPw2('');
    } catch (e) {
      setMsg({ ok: false, text: (e as ApiError).message });
    }
  };
  const out = async (all: boolean) => {
    await post(all ? '/api/auth/logout-all' : '/api/auth/logout').catch(() => {});
    onOut();
  };
  return (
    <Page title="설정" sub="관리 암호는 게임 비밀번호(4자)와 따로예요 — 8자 이상">
      <div className="qa-grid2">
        <form
          className="card qa-form"
          onSubmit={(e) => {
            e.preventDefault();
            void change();
          }}
        >
          <h2>암호 바꾸기</h2>
          <label className="qa-field">
            <span>지금 암호</span>
            <input type="password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} />
          </label>
          <label className="qa-field">
            <span>새 암호</span>
            <input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
          </label>
          <label className="qa-field">
            <span>한 번 더</span>
            <input type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
          </label>
          <button type="submit" className="primary" disabled={!cur || !pw || !pw2}>
            바꾸기
          </button>
          <Result msg={msg} />
        </form>
        <div className="card qa-form">
          <h2>로그아웃</h2>
          <button type="button" className="ghost" onClick={() => void out(false)} data-qa-logout>
            이 기기 로그아웃
          </button>
          <button type="button" className="ghost" onClick={() => void out(true)} data-qa-logout-all>
            모든 기기 로그아웃
          </button>
        </div>
      </div>
    </Page>
  );
}
