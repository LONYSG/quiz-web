// =============================================================================
// ★★★ R162 3-1 — 첫 화면(로그인 안 한 사람): [바로 시작] 큰 단추 하나가 주인공 + 작게 [로그인] [회원가입]
//   찬종 12-20: "처음 방문한 사람들이 대뜸 회원가입 하라고 하면 거부감 · [바로 시작] 큰 단추 + 작은 로그인/회원가입"
//   · [바로 시작] → 손님 계정(POST /api/auth/guest) → 곧장 방 목록(로그인 뒤 첫 화면) · 초대 링크로 왔으면 그 방으로(App 의 pendingRoomId 길 그대로)
//   · 시안 셋(찬종이 고른다 — docs/design/r162/first/):
//       a = 단추만 있는 가장 단출한 꼴
//       b = "이런 게임이 있어요" — 게임 넷의 딱지(있는 방 종류 아이콘 · 색 토큰 · 공방 탭 꼴) ← 코드 기본(MAIN 추천)
//       c = 지금 열린 방 수 · 접속한 사람 수(GET /api/site/live · 0 이면 숫자 대신 "혼자 하기는 언제든" 한 줄)
//     검사 · 사진은 localStorage qw.r162.first = a|b|c 로 바꿔 본다(사람에게는 b 만 보인다)
//   · 새 색 · 새 꼴 없음 — 로고(.brand) · 큰 단추(button.primary.big-btn) · 공방 종류 칸(.dir-kind) · 글 단추(.link-btn) 그대로
// =============================================================================

import { useEffect, useState } from 'react';
import { Play, User } from 'lucide-react';
import type { RoomKind } from '@quiz/shared';
import BrandLogo from './BrandLogo.js';
import BusyButton from './BusyButton.js';
import Icon from './Icon.js';
import Notice from './Notice.js';
import { KIND_ICON, KIND_LABEL } from './gongbang/kinds.js';
import { siteInfo } from './site.js';

export type FirstVariant = 'a' | 'b' | 'c';
const DEFAULT_VARIANT: FirstVariant = 'b';
function readVariant(): FirstVariant {
  try {
    const v = localStorage.getItem('qw.r162.first');
    return v === 'a' || v === 'b' || v === 'c' ? v : DEFAULT_VARIANT;
  } catch {
    return DEFAULT_VARIANT;
  }
}

interface Props {
  /** [바로 시작] — 손님 계정을 만들고 들어간다(실패하면 글을 돌려준다) */
  onGuest: () => Promise<string | null>;
  /** [로그인] [회원가입] — 옛 로그인 화면으로 */
  onAuth: (mode: 'login' | 'signup') => void;
  /** 초대 링크 · 방 코드 주소로 왔다 */
  pendingRoomId: string | null;
}

const KINDS: RoomKind[] = ['quiz', 'draw', 'liar'];

export default function FirstScreen({ onGuest, onAuth, pendingRoomId }: Props) {
  const [variant] = useState<FirstVariant>(readVariant);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [live, setLive] = useState<{ rooms: number; people: number } | null>(null);
  const soloOn = siteInfo().solo;
  useEffect(() => {
    if (variant !== 'c') return undefined;
    let alive = true;
    const load = () =>
      fetch('/api/site/live', { credentials: 'same-origin' })
        .then((r) => (r.ok ? r.json() : null))
        .then((j: { rooms?: number; people?: number } | null) => {
          if (alive && j && typeof j.rooms === 'number') setLive({ rooms: j.rooms, people: j.people ?? 0 });
        })
        .catch(() => undefined);
    void load();
    const t = window.setInterval(load, 20_000);
    return () => {
      alive = false;
      window.clearInterval(t);
    };
  }, [variant]);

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
    <div className={`first-screen first-${variant}`} data-first={variant}>
      <div className="brand">
        <BrandLogo />
        <h1>퀴즈도장</h1>
        <p className="sub">친구들과 실시간 퀴즈</p>
      </div>

      {variant === 'b' && (
        <div className="first-games" aria-label="이런 게임이 있어요" data-first-games>
          {KINDS.map((k) => (
            <span key={k} className={`dir-kind first-game k-${k}`}>
              <Icon icon={KIND_ICON[k]} />
              <b>{KIND_LABEL[k]}</b>
            </span>
          ))}
          {soloOn && (
            <span className="dir-kind first-game k-solo">
              <Icon icon={User} />
              <b>혼자 하기</b>
            </span>
          )}
        </div>
      )}

      {variant === 'c' && (
        <p className="first-live" data-first-live aria-live="polite">
          {live === null ? (
            <span className="dim">&nbsp;</span>
          ) : live.rooms > 0 ? (
            <>
              지금 열린 방 <b className="mono">{live.rooms}</b>
              <span className="dim"> · </span>
              함께하는 사람 <b className="mono">{live.people}</b>
            </>
          ) : (
            <span>{soloOn ? '혼자 하기는 언제든 바로 할 수 있어요' : '친구를 불러 같이 해 보세요'}</span>
          )}
        </p>
      )}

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
