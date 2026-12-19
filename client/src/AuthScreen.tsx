// =============================================================================
// 로그인 / 회원가입 화면
//
// ★ 비밀번호 복구 기능이 없다 (Q-04 확정). 그 사실을 화면에 알려 준다.
//   알려주지 않으면 잊어버린 사람이 무한히 시도한다.
//
// ★ <main> 을 여기서 만들지 않는다. App 의 셸 안에 들어간다 (D-027).
//   셸이 안내 배너를 항상 같은 자리에 그리기 때문이다.
// =============================================================================

import { useState } from 'react';
import { errorMessage, login, signup, type Account } from './api.js';
import { siteInfo } from './site.js';
import BusyButton from './BusyButton.js';
import { NICKNAME_LIMIT_HINT, nicknameFits, NICKNAME_TOO_LONG_MESSAGE, RULES } from '@quiz/shared';
import BrandLogo from './BrandLogo.js';
import Icon from './Icon.js';
import { ChevronLeft } from 'lucide-react';
import Notice from './Notice.js';

interface Props {
  onAuthed: (account: Account) => void;
  /** 초대 링크로 들어온 경우, 로그인 후 이 방으로 들어간다 */
  pendingRoomId: string | null;
  /** ★★★ R162 — 첫 화면에서 누른 쪽(로그인 · 회원가입) */
  initialMode?: 'login' | 'signup';
  /** ★★★ R162 — [← 뒤로] 첫 화면(손님이면 방 목록)으로 */
  onBack?: () => void;
  /** ★★★ R162 — 손님이 이미 있는 계정으로 로그인하러 왔다(한 줄 안내 · 회원가입 탭 = 지금 손님 줄을 회원으로) */
  guest?: boolean;
}

export default function AuthScreen({ onAuthed, pendingRoomId, initialMode = 'login', onBack, guest = false }: Props) {
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // ★★★ R109 (D-369) — 베타 주소(자리를 가를 때의 지인 자리): 가입 없음 · 초대받은 계정만 · 공개 주소 링크
  const site = siteInfo();
  const betaGate = site.split && site.site === 'friend';
  const [publicLink, setPublicLink] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const account =
        mode === 'login'
          ? await login(loginId, password)
          : await signup(loginId, password, nickname);
      onAuthed(account);
    } catch (err) {
      setError(errorMessage(err));
      const pu = (err as { publicUrl?: unknown })?.publicUrl;
      setPublicLink(typeof pu === 'string' ? pu : null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {onBack && (
        <div className="auth-back-row">
          <button type="button" className="ghost tiny pop-back auth-back" data-auth-back aria-label="뒤로" onClick={onBack}>
            <Icon icon={ChevronLeft} />
          </button>
        </div>
      )}
      <div className="brand">
        <BrandLogo />
        <h1>퀴즈도장</h1>
        <p className="sub">친구들과 실시간 퀴즈</p>
      </div>

      {/* ★★ R039 (건우 요청) — "회원가입을 해야 할 수 있다" 를 한눈에. 친구들이 자꾸 물어본다 */}
      {betaGate && (
        <p className="join-hint" data-beta-hint>
          베타 주소는 초대받은 계정만 들어올 수 있어요.
          {site.publicUrl && (
            <>
              {' '}
              <a className="link-btn" href={site.publicUrl}>공개 주소로</a>
            </>
          )}
        </p>
      )}
      {/* ★★★ R162 — "가입해야 들어갈 수 있어요" 는 지웠다(첫 화면의 [바로 시작] = 손님). 손님이 로그인하러 오면 한 줄 */}
      {guest && mode === 'login' && (
        <p className="join-hint" data-guest-login-hint>
          로그인하면 지금 손님 기록은 사라져요. <button type="button" className="link-btn" onClick={() => { setMode('signup'); setError(null); }}>새로 가입</button>하면 이어집니다.
        </p>
      )}

      {/* ★ 이것은 에러가 아니라 안내다. 배너(.notice)와 다른 모양을 쓴다.
          같은 모양이면 사용자가 "무슨 문제가 생겼나" 로 읽는다. */}
      {pendingRoomId && (
        <p className="info center-info">로그인하면 초대받은 방으로 바로 들어갑니다.</p>
      )}

      <section className="card">
        <div className="tabs">
          <button
            type="button"
            className={mode === 'login' ? 'tab active' : 'tab'}
            onClick={() => {
              setMode('login');
              setError(null);
            }}
          >
            로그인
          </button>
          {!betaGate && <button
            type="button"
            className={mode === 'signup' ? 'tab active' : 'tab'}
            onClick={() => {
              setMode('signup');
              setError(null);
            }}
          >
            회원가입
          </button>}
        </div>

        <form onSubmit={submit}>
          <label>
            아이디
            <input
              value={loginId}
              onChange={(e) => setLoginId(e.target.value)}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="영문 소문자와 숫자 3~20자"
              required
            />
          </label>

          {mode === 'signup' && (
            <label>
              닉네임
              <input
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                maxLength={RULES.NICKNAME_MAX_LENGTH}
                placeholder={NICKNAME_LIMIT_HINT}
                className={nicknameFits(nickname.trim()) ? undefined : 'nick-input-over'}
                aria-invalid={!nicknameFits(nickname.trim())}
                required
              />
              {/* ★ R041 — 칸 수 표시 없이: 넘으면 빨갛게 + 살짝 떨림 + 안내 (건우). 서버도 같은 함수로 다시 본다 */}
              {!nicknameFits(nickname.trim()) && <Notice as="span" tone="bad" className="nick-over">{NICKNAME_TOO_LONG_MESSAGE}</Notice>}
            </label>
          )}

          <label>
            비밀번호
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              placeholder="4자 이상"
              required
            />
          </label>

          {error && (
            <Notice tone="bad" alert name="auth">
              {error}
              {publicLink && (
                <>
                  {' '}
                  <a className="link-btn" href={publicLink}>공개 주소로</a>
                </>
              )}
            </Notice>
          )}

          {/* ★ R043 A-2 — 공통 로딩 버튼 (잠기고 돌아가는 표시 · 폭 그대로) */}
          <BusyButton type="submit" busy={busy}>
            {mode === 'login' ? '로그인' : '가입하고 시작'}
          </BusyButton>
        </form>
        {/* ★ R043 A-3 — "비밀번호를 잊으면 방장에게…" 삭제 (방장에게 그런 권한이 없다 — 건우) */}
      </section>
    </>
  );
}
