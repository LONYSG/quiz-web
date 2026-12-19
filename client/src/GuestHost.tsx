// =============================================================================
// ★★★ R162 — 손님(게스트) 창 둘: 가입 안내 창(막힌 것을 누를 때) · 가입 창(손님 줄을 회원으로)
//   · 안내 창 = 있는 묻는 창(ConfirmModal) 꼴 하나로 통일: 제목(누른 것에 맞춘 한 줄 — shared GUEST_GATE) + "가입하면 받는 것" 묶음 + [나중에] [가입하기]
//   · 가입 창 = 지금 가입 화면과 같은 칸(아이디 · 닉네임 · 비밀번호 · 규칙 그대로) + 위에 "가입하면 받는 것" · 닉네임 칸에는 지금 임시 이름
//   · 판 도중에는 어느 것도 띄우지 않는다(guest.ts setPlaying)
//   App 이 손님일 때만 그린다.
// =============================================================================

import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { GUEST_GATE, NICKNAME_LIMIT_HINT, NICKNAME_TOO_LONG_MESSAGE, RULES, SIGNUP_GIFT_POINTS, beltLabel, nicknameFits, type GuestGate, type SoloMeView } from '@quiz/shared';
import ConfirmModal from './ConfirmModal.js';
import Sheet from './Sheet.js';
import BusyButton from './BusyButton.js';
import Notice from './Notice.js';
import Icon from './Icon.js';
import { GUEST_GATE_EVENT, GUEST_SIGNUP_EVENT, isPlayingNow } from './guest.js';
import { errorMessage, signupFull, type Account, type FromGuest, type PointBalance } from './api.js';
import { MINE, loadPoints, loadSoloMe } from './mine.js';
import { useWarm, warm } from './warm.js';
import { siteInfo } from './site.js';
import { closePopup, useCurrentPopup, usePopup } from './popup.js';

/** "가입하면 받는 것" 묶음 — 안내 창 · 가입 창 · (같은 글) */
export function GuestPerks({ compact = false }: { compact?: boolean }) {
  const pts = useWarm<PointBalance>(MINE.points, loadPoints)?.balance ?? 0;
  const solo = useWarm<SoloMeView>(siteInfo().belt ? MINE.soloMe : null, loadSoloMe) ?? null;
  const belt = solo?.guestBelt ?? null;
  const carry = Math.max(0, pts);
  return (
    <div className={`guest-perks${compact ? ' compact' : ''}`} data-guest-perks>
      <p className="guest-perks-title">가입하면 받는 것</p>
      <ul>
        <li data-perk="points">
          <Icon icon={Check} />
          <span>
            포인트 <b className="mono">{(carry + SIGNUP_GIFT_POINTS).toLocaleString('ko-KR')}P</b>
            <span className="dim"> {carry > 0 ? `모은 ${carry.toLocaleString('ko-KR')}P + 가입 선물 ${SIGNUP_GIFT_POINTS}P` : `가입 선물`}</span>
          </span>
        </li>
        {belt !== null && (
          <li data-perk="belt">
            <Icon icon={Check} />
            <span>{beltLabel(belt)}</span>
          </li>
        )}
        <li data-perk="record">
          <Icon icon={Check} />
          <span>지금까지 기록 그대로</span>
        </li>
        <li data-perk="nick">
          <Icon icon={Check} />
          <span>고정 닉네임</span>
        </li>
      </ul>
    </div>
  );
}

interface Props {
  account: Account;
  /** 가입했다 — App 이 계정을 바꾸고 알림 한 줄 */
  onSignedUp: (account: Account, fromGuest: FromGuest | null) => void;
}

/** 손님이 열면 바로 닫고 안내 창으로 바꾸는 창(단추는 그대로 보인다 — 누르면 안내 · 찬종 "가입 유도") */
const GATED_POPUPS: Record<string, GuestGate> = { shop: 'shop', profile: 'nickname', invite: 'invite', friends: 'friend' };

export default function GuestHost({ account, onSignedUp }: Props) {
  const [gate, setGate] = useState<GuestGate | null>(null);
  const [signupOpen, setSignupOpen] = usePopup('guest-signup');
  // ★ 그리기 전에(useLayoutEffect) 닫는다 — 창이 한 번 번쩍이지 않게
  const popup = useCurrentPopup();
  useLayoutEffect(() => {
    const what = popup ? GATED_POPUPS[popup] : undefined;
    if (!what || !popup) return;
    closePopup(popup);
    if (isPlayingNow()) return; // 판 도중에는 권유 창 없음(3-4)
    void warm(MINE.points, loadPoints);
    void warm(MINE.soloMe, loadSoloMe);
    setGate(what);
  }, [popup]);
  useEffect(() => {
    const onGate = (e: Event) => {
      // 안내 창을 열 때 받을 것(포인트 · 띠)을 새로 — 판 사이에 쌓인 것까지
      void warm(MINE.points, loadPoints);
      void warm(MINE.soloMe, loadSoloMe);
      setGate((e as CustomEvent<GuestGate>).detail);
    };
    const onSignup = () => {
      void warm(MINE.points, loadPoints);
      void warm(MINE.soloMe, loadSoloMe);
      setGate(null);
      setSignupOpen(true);
    };
    window.addEventListener(GUEST_GATE_EVENT, onGate);
    window.addEventListener(GUEST_SIGNUP_EVENT, onSignup);
    return () => {
      window.removeEventListener(GUEST_GATE_EVENT, onGate);
      window.removeEventListener(GUEST_SIGNUP_EVENT, onSignup);
    };
  }, [setSignupOpen]);
  const closeGate = useCallback(() => setGate(null), []);

  return (
    <>
      {gate && (
        <ConfirmModal
          kind="guest-gate"
          title={GUEST_GATE[gate]}
          extra={<GuestPerks />}
          cancelLabel="나중에"
          actions={[
            {
              label: '가입하기',
              tone: 'calm',
              onClick: () => {
                setGate(null);
                setSignupOpen(true);
              },
            },
          ]}
          onCancel={closeGate}
        />
      )}
      {signupOpen && <GuestSignup account={account} onClose={() => setSignupOpen(false)} onDone={onSignedUp} />}
    </>
  );
}

/** 가입 창 — 지금 손님 줄을 회원으로(서버 POST /api/auth/signup 이 쿠키의 손님 세션을 본다) */
function GuestSignup({ account, onClose, onDone }: { account: Account; onClose: () => void; onDone: (a: Account, f: FromGuest | null) => void }) {
  const [loginId, setLoginId] = useState('');
  const [nickname, setNickname] = useState(account.nickname);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.isComposing) return;
      e.preventDefault();
      e.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await signupFull(loginId, password, nickname.trim());
      onClose();
      onDone(r.account, r.fromGuest);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div
      className="modal-back popup-back"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <Sheet id="guest-signup" className="modal guest-signup" title="가입하기" onClose={onClose} data={{ 'guest-signup': '' }}>
        <GuestPerks compact />
        <form onSubmit={submit} className="guest-signup-form">
          <label>
            아이디
            <input value={loginId} onChange={(e) => setLoginId(e.target.value)} autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder="영문 소문자와 숫자 3~20자" required autoFocus />
          </label>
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
            {!nicknameFits(nickname.trim()) && <Notice as="span" tone="bad" className="nick-over">{NICKNAME_TOO_LONG_MESSAGE}</Notice>}
          </label>
          <label>
            비밀번호
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" placeholder="4자 이상" required />
          </label>
          {error && (
            <Notice tone="bad" alert name="guest-signup">
              {error}
            </Notice>
          )}
          <BusyButton type="submit" busy={busy}>
            가입하고 이어 하기
          </BusyButton>
        </form>
      </Sheet>
    </div>
  );
}
