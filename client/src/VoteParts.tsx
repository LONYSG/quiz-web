// =============================================================================
// ★★★ R139 2-B — 투표 공통 부품(찬종 12-05 "패밀리룩을 신경써야해. 재활용 가능한 컴포넌트는 최대한 그 원형을 유지하면서 같이 써야함")
//   · VoteDots   — 진행 동그라미: 인원수만큼 같은 동그라미 · 낸 만큼 채움 · 숫자 n / m 없음 · 마지막 동그라미 아이콘 없음
//                  퀴즈 넘기기 투표(Question.tsx)와 같은 부품(꼴 skip-icons 그대로 — 넘기기 쪽만 goal 깃발을 그대로 쓴다)
//   · CornerCheck — 고른 것의 오른쪽 위 모서리 체크 딱지(단추 안 글은 늘 한가운데 — 누른 뒤 정렬이 무너지지 않게 · docs/27 §1)
//   라이어(토론 끝 · 지목 · 최종 · 이의제기) · 캐치(그림왕) · 퀴즈 넘기기가 같이 쓴다
// =============================================================================
import { Check } from 'lucide-react';
import Icon from './Icon.js';

export function VoteDots({ total, filled, goal = null, label, className }: { total: number; filled: number; goal?: number | null; label?: string; className?: string }) {
  const n = Math.max(0, total);
  return (
    <span className={['skip-icons', 'vote-dots', className].filter(Boolean).join(' ')} role="img" aria-label={label ?? `${n}명 중 ${filled}명`} data-votes={filled} data-total={n} data-threshold={goal ?? undefined}>
      {Array.from({ length: n }, (_, i) => (
        <i key={i} className={[i < filled ? 'on' : '', goal !== null && i === goal - 1 ? 'goal' : ''].filter(Boolean).join(' ') || undefined} />
      ))}
    </span>
  );
}

export function CornerCheck({ on }: { on: boolean }) {
  return (
    <span className={on ? 'corner-check on' : 'corner-check'} aria-hidden="true">
      <Icon icon={Check} />
    </span>
  );
}
