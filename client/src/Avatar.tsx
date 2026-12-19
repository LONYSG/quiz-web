// =============================================================================
// 아바타 (R033) — 닉네임 첫 글자 + 플레이어 색. 캐치마인드의 캐릭터 자리를 대신한다.
// ★ 색만으로 사람을 가르지 않는다 — 글자가 함께 있어 색약에도 구분된다 (Q-34 의 그 부분은 유지).
// ★★ R039 — 프로필 사진이 있으면 사진(원형). 주소에 버전(?v=)을 붙여 바뀌면 새로 받는다.
//   사진을 못 불러오면 첫 글자로 돌아간다.
// ★★ R056 — zoom 이면 누를 때 프로필 카드(사진 크게 · 업적 — PersonCard). 감싼 칸(참여자 칸의 강퇴 · 친구 신청)으로 번지지 않게 막고,
//   입력창(답안) 포커스를 빼앗지 않는다.
// =============================================================================

import { useEffect, useState } from 'react';
import { openPersonCard, warmPerson } from './PersonCard.js';
import { useIsOffice } from './office.js';

interface Props {
  nickname: string;
  colorIndex: number;
  large?: boolean;
  /** 아주 작게 (채팅 줄) */
  xs?: boolean;
  accountId?: string;
  /** 사진 버전. 없으면(null/undefined) 첫 글자 */
  avatarV?: number | null;
  /** ★ R056 — 누르면 프로필 카드 */
  zoom?: boolean;
  /** ★★★ R162 — 손님(카드에 띠 · 업적 자리를 비움) */
  guest?: boolean;
}

export default function Avatar({ nickname, colorIndex, large, xs, accountId, avatarV, zoom, guest }: Props) {
  const [broken, setBroken] = useState(false);
  // ★ R074 (D-322 ①) — 사무실 모드: 사진 대신 첫 글자(`[닉]` 꼴 — 색 칸 없음)
  const office = useIsOffice();
  const initial = [...nickname.trim()][0]?.toUpperCase() ?? '?';
  const canZoom = Boolean(zoom && accountId);
  // ★★★ R125 B1 — 누를 수 있는 사람이 화면에 보이면 업적 · 띠를 미리 읽어 둔다(누를 때 다 그려진 카드)
  useEffect(() => {
    if (!canZoom || !accountId) return undefined;
    const t = setTimeout(() => warmPerson(accountId), 300);
    return () => clearTimeout(t);
  }, [canZoom, accountId]);
  const cls = ['avatar', large ? 'lg' : '', xs ? 'xs' : '', canZoom ? 'zoomable' : ''].filter(Boolean).join(' ');
  const click = canZoom
    ? {
        role: 'button',
        'aria-label': `${nickname} 프로필`,
        'aria-hidden': undefined,
        title: `${nickname} 프로필`,
        'data-person': accountId,
        onMouseDown: (e: React.MouseEvent) => e.preventDefault(),
        onClick: (e: React.MouseEvent) => {
          e.stopPropagation();
          e.preventDefault();
          openPersonCard({ accountId: accountId!, nickname, colorIndex, avatarV: broken ? null : avatarV, guest });
        },
      }
    : {};
  if (accountId && avatarV && !broken && !office) {
    return (
      <img
        className={`${cls} photo`}
        src={`/api/avatar/${accountId}?v=${avatarV}`}
        alt=""
        aria-hidden="true"
        draggable={false}
        onError={() => setBroken(true)}
        {...click}
      />
    );
  }
  return (
    <span className={cls} style={{ background: `var(--p${colorIndex})` }} aria-hidden="true" {...click}>
      {initial}
    </span>
  );
}
