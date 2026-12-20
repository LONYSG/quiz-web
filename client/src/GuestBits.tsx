// =============================================================================
// ★★★ R162 — 손님(게스트) 작은 부품: "손님" 딱지 · 첫 화면 줄 · 결과 화면 한 줄 · 혼자 하기 한 줄
//   딱지 = 있는 .badge 꼴(옅은 딱지 바탕 · 흐린 글 — docs/31 5-5) · 화면 글은 늘 "손님"(3-5)
//   결과 · 혼자 하기 줄은 본인에게만(손님일 때) · 판 도중에는 그리지 않는다(부르는 쪽이 결과 · 끝 화면에서만 그린다)
// =============================================================================

import { GUEST_WORD, SIGNUP_GIFT_POINTS, beltLabel, type SoloMeView } from '@quiz/shared';
import type { PointBalance } from './api.js';
import { openGuestSignup } from './guest.js';
import { MINE, loadPoints, loadSoloMe } from './mine.js';
import { useWarm } from './warm.js';
import { siteInfo } from './site.js';

/** 띠 자리에 들어가는 작은 "손님" 딱지 */
export function GuestBadge({ className = '' }: { className?: string }) {
  return (
    <span className={`badge guest-badge${className ? ` ${className}` : ''}`} data-guest-badge title="가입 전 손님">
      {GUEST_WORD}
    </span>
  );
}

/** 지금 받을 것 — 모은 포인트 + 가입 선물 · 가입하면 받을 띠 */
export function useGuestPending(): { points: number; carry: number; belt: number | null } {
  const carry = Math.max(0, useWarm<PointBalance>(MINE.points, loadPoints)?.balance ?? 0);
  const solo = useWarm<SoloMeView>(siteInfo().belt ? MINE.soloMe : null, loadSoloMe) ?? null;
  return { points: carry + SIGNUP_GIFT_POINTS, carry, belt: solo?.guestBelt ?? null };
}

/** 첫 화면(방 목록) 프로필 아래 — 띠 줄 자리: [손님] 가입하면 66P와 블루벨트 I(가운뎃점 안 씀 — docs/27 §2) */
export function GuestLine({ pc }: { pc: boolean }) {
  const g = useGuestPending();
  return (
    <p className="lob2-belt lob2-guest" data-gb-guest data-pc={pc ? '1' : undefined}>
      <GuestBadge />
      <span>
        가입하면 <b className="mono">{g.points.toLocaleString('ko-KR')}P</b>
        {g.belt !== null && <span>와 {beltLabel(g.belt)}</span>}
      </span>
    </p>
  );
}

/**
 * 결과 화면 한 줄(판 끝) — "가입하면 66P를 받아요 [가입하기]"(모은 포인트 + 가입 선물 50) · 혼자 하기 끝 = "가입하면 블루벨트 II [가입하기]"
 *   ★ 다른 줄을 밀어 스크롤을 만들지 않는다 — 결과 카드의 다음 단추 줄과 같은 줄 높이 · 한 줄(글이 길면 FitText 대신 짧은 글)
 */
export function GuestResultLine({ where, belt }: { where: 'game' | 'solo'; belt?: number | null }) {
  const g = useGuestPending();
  const b = belt !== undefined ? belt : g.belt;
  const text =
    where === 'solo' && b !== null ? (
      <>
        가입하면 <b>{beltLabel(b)}</b>
      </>
    ) : (
      <>
        가입하면 <b className="mono">{g.points.toLocaleString('ko-KR')}P</b>를 받아요
      </>
    );
  return (
    <p className="guest-result-line" data-guest-result={where}>
      <span className="guest-result-text">{text}</span>
      <button type="button" className="primary tiny guest-result-btn" data-guest-signup onClick={openGuestSignup}>
        가입하기
      </button>
    </p>
  );
}
