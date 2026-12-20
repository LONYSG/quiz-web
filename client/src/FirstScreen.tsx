// =============================================================================
// ★★★ R162 3-1 — 첫 화면(로그인 안 한 사람): [바로 시작] 큰 단추 하나가 주인공 + 작게 [로그인] [회원가입]
//   찬종 12-20: "처음 방문한 사람들이 대뜸 회원가입 하라고 하면 거부감 · [바로 시작] 큰 단추 + 작은 로그인/회원가입"
//   · [바로 시작] → 손님 계정(POST /api/auth/guest) → 곧장 방 목록(로그인 뒤 첫 화면) · 초대 링크로 왔으면 그 방으로(App 의 pendingRoomId 길 그대로)
//   · ★★★ R164 2 — 찬종이 시안 a(로고 + 큰 [바로 시작] + 작은 [로그인] · [회원가입]만)를 골랐다(12-20 저녁) — 시안 b(게임 넷 딱지) · c(살아 있는 숫자)
//     코드 · css · 시험용 localStorage(qw.r162.first) · c 가 쓰던 GET /api/site/live 는 지웠다
//   · 새 색 · 새 꼴 없음 — 로고(.brand) · 큰 단추(button.primary.big-btn) · 글 단추(.link-btn) 그대로
// =============================================================================

import { useState } from 'react';
import { Play } from 'lucide-react';
import BrandLogo from './BrandLogo.js';
import BusyButton from './BusyButton.js';
import Icon from './Icon.js';
import Notice from './Notice.js';

interface Props {
  /** [바로 시작] — 손님 계정을 만들고 들어간다(실패하면 글을 돌려준다) */
  onGuest: () => Promise<string | null>;
  /** [로그인] [회원가입] — 옛 로그인 화면으로 */
  onAuth: (mode: 'login' | 'signup') => void;
  /** 초대 링크 · 방 코드 주소로 왔다 */
  pendingRoomId: string | null;
}

export default function FirstScreen({ onGuest, onAuth, pendingRoomId }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = async () => {
    setBusy(true);
    setError(null);
    const err = await onGuest();
    if (err) {
      setError(err);
      setBusy(false);
    }
  };

  return (
    <div className="first-screen" data-first="a">
      <div className="brand">
        <BrandLogo />
        <h1>퀴즈도장</h1>
        <p className="sub">친구들과 실시간 퀴즈</p>
      </div>

      {pendingRoomId && <p className="info center-info first-invite">누르면 초대받은 방으로 바로 들어가요.</p>}

      <BusyButton className="primary big-btn first-start" busy={busy} onClick={() => void start()} data-first-start="">
        <Icon icon={Play} />
        바로 시작
      </BusyButton>
      <p className="first-note dim">가입 없이 손님으로 시작해요</p>
      {error && (
        <Notice tone="bad" alert name="first">
          {error}
        </Notice>
      )}

      <p className="first-auth">
        <button type="button" className="link-btn" data-first-login onClick={() => onAuth('login')}>
          로그인
        </button>
        <span className="dim" aria-hidden="true">
          ·
        </span>
        <button type="button" className="link-btn" data-first-signup onClick={() => onAuth('signup')}>
          회원가입
        </button>
      </p>
    </div>
  );
}
