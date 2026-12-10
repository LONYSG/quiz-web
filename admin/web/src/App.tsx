// ★★★ R147 2부 2-1 · 2-2 — 관리 화면 틀: 로그인 문 · 메뉴 9(PC 왼쪽 · 휴대폰 위 ☰ 창 하나에 목록) · 쪽 바꾸기(주소)
import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import Icon from '../../../client/src/Icon.js';
import { ApiError, get, post, setCsrf } from './api.js';
import { A, Page, Result, go } from './ui.js';
import { Dashboard } from './pages/Dashboard.js';
import { Accounts, AccountOne } from './pages/Accounts.js';
import { Reports } from './pages/Reports.js';
import { QuestionOne, Questions } from './pages/Questions.js';
import { Stats } from './pages/Stats.js';
import { Ops } from './pages/Ops.js';
import { Desktop } from './pages/Desktop.js';
import { Audit } from './pages/Audit.js';

const MENU: [string, string][] = [
  ['/', '대시보드'],
  ['/accounts', '계정'],
  ['/reports', '제보'],
  ['/questions', '문항'],
  ['/stats', '통계'],
  ['/ops', '운영'],
  ['/desktop', '작업'],
  ['/audit', '운영 기록'],
  ['/settings', '설정'],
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

export default function App() {
  const path = usePath();
  const [auth, setAuth] = useState<AuthState | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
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
    return () => window.removeEventListener('qa:logout', out);
  }, []);
  useEffect(() => setMenuOpen(false), [path]);

  if (path === '/setup') return <Setup />;
  if (!auth) return <div className="qa-boot dim">불러오는 중…</div>;
  if (!auth.loggedIn) return <Login hasPassword={auth.hasPassword} onIn={refresh} />;

  const page = (() => {
    const m = /^\/accounts\/(\d+)$/.exec(path);
    if (m) return <AccountOne id={m[1]!} />;
    const q = /^\/questions\/(\d+)$/.exec(path);
    if (q) return <QuestionOne id={q[1]!} />;
    if (path === '/accounts') return <Accounts />;
    if (path === '/reports') return <Reports />;
    if (path === '/questions') return <Questions />;
    if (path === '/stats') return <Stats />;
    if (path.startsWith('/ops')) return <Ops tab={path.split('/')[2] ?? 'notice'} />;
    if (path === '/desktop') return <Desktop />;
    if (path === '/audit') return <Audit />;
    if (path === '/settings') return <Settings onOut={refresh} />;
    return <Dashboard />;
  })();
  const current = MENU.find(([to]) => (to === '/' ? path === '/' : path.startsWith(to)))?.[1] ?? '대시보드';
  const nav = (
    <nav className="qa-nav" aria-label="관리 메뉴">
      {MENU.map(([to, label]) => (
        <A key={to} to={to} className={label === current ? 'qa-nav-item on' : 'qa-nav-item'}>
          {label}
        </A>
      ))}
    </nav>
  );
  return (
    <div className="qa-app" data-qa-app>
      <aside className="qa-side">
        <A to="/" className="qa-brand">
          퀴즈도장 <b>관리</b>
        </A>
        {nav}
      </aside>
      <div className="qa-top">
        <button type="button" className="ghost qa-menu-btn" aria-label="메뉴" onClick={() => setMenuOpen(true)}>
          <Icon icon={Menu} />
        </button>
        <span className="qa-top-title">{current}</span>
      </div>
      {menuOpen && (
        <div className="modal-back popup-back qa-menu-back" onPointerDown={(e) => e.target === e.currentTarget && setMenuOpen(false)}>
          <div className="modal qa-menu-sheet" role="dialog" aria-label="관리 메뉴" data-qa-menu>
            <div className="qa-menu-head">
              <b>퀴즈도장 관리</b>
              <button type="button" className="ghost tiny" aria-label="닫기" onClick={() => setMenuOpen(false)}>
                <Icon icon={X} />
              </button>
            </div>
            {nav}
          </div>
        </div>
      )}
      <main className="qa-main">{page}</main>
    </div>
  );
}

function Login({ hasPassword, onIn }: { hasPassword: boolean; onIn: () => void }) {
  const [pw, setPw] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try {
      const r = await post<{ csrf: string }>('/api/auth/login', { password: pw });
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
      setMsg({ ok: true, text: '암호를 정했어요. 이 주소는 이제 쓸 수 없어요.' });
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
  const [theme, setTheme] = useState(document.documentElement.dataset.theme ?? 'pastel');
  const change = async () => {
    try {
      await post('/api/auth/password', { current: cur, password: pw, password2: pw2 });
      setMsg({ ok: true, text: '암호를 바꿨어요. 다른 기기는 모두 로그아웃됐어요.' });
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
          <h2>화면 · 로그아웃</h2>
          <div className="qa-row">
            <span className="qa-label">테마</span>
            <div className="seg">
              {(['pastel', 'night'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  className={theme === t ? 'seg-btn active' : 'seg-btn'}
                  onClick={() => {
                    document.documentElement.dataset.theme = t;
                    setTheme(t);
                    try {
                      localStorage.setItem('qa.theme', t);
                    } catch {
                      /* 저장 안 됨 */
                    }
                  }}
                >
                  {t === 'pastel' ? '파스텔' : '밤'}
                </button>
              ))}
            </div>
          </div>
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
