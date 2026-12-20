// =============================================================================
// ★★★ R139 1-A — 넘기기 단추 부품 하나(같이 하기 넘기기 투표 · 혼자 하기 포기)
//   찬종 12-04 "혼자하기 할때 '같이 하기'의 스킵 투표를 가져와서 혼자서 스킵 할 수 있도록 해 … 단축키 동일"
//   · 꼴 = button.skip-btn(같은 색 · 같은 높이 · 같은 아이콘 자리) — Question.tsx 의 옛 단추를 그대로 옮겼다
//   · 글이 바뀌어도(넘기기 ↔ 취소 · 포기 ↔ 한 번 더 누르면 포기) 단추 폭은 그대로: 바뀔 글을 모두 한 칸에 겹쳐 두고
//     지금 글만 보인다(나머지는 visibility: hidden — 폭만 잡는다) · docs/27 §1 "누른 뒤에 정렬이 무너지는 단추는 만들지 않는다"
// =============================================================================
import type { LucideIcon } from 'lucide-react';
import Icon from './Icon.js';

interface Props {
  icon: LucideIcon;
  /** 지금 보이는 글 */
  label: string;
  /** 같은 단추가 다른 때 보일 글(폭을 미리 잡는다) */
  alt?: readonly string[];
  /** voted = 눌러 둔 상태(흰 바탕) · confirm = 한 번 더 누르라는 상태(경고 색) */
  tone?: 'normal' | 'voted' | 'confirm';
  pressed?: boolean;
  disabled?: boolean;
  /** PC 단축키 글(휴대폰은 넘기지 않는다) */
  kbd?: string | null;
  onClick: () => void;
  ariaLabel?: string;
  data?: Record<`data-${string}`, string | number | undefined>;
}

export default function SkipButton({ icon, label, alt = [], tone = 'normal', pressed, disabled, kbd, onClick, ariaLabel, data }: Props) {
  const labels = [label, ...alt.filter((a) => a !== label)];
  return (
    <button
      type="button"
      className={['skip-btn', kbd ? 'kbd-tail' : '', tone === 'voted' ? 'voted' : '', tone === 'confirm' ? 'confirm' : ''].filter(Boolean).join(' ')}
      disabled={disabled}
      aria-pressed={pressed}
      aria-label={ariaLabel}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      {...data}
    >
      {/* ★★★ R164 0-1 — 아이콘 + 글 + 단축키를 한 묶음(변형마다)으로 겹쳐 둔다: 보이는 묶음이 단추 가운데(1px) · 폭은 가장 긴 변형 그대로
          (옛 꼴 = 아이콘 · 겹친 글 칸 · kbd 가 따로라 짧은 글("포기")일 때 보이는 묶음이 왼쪽으로 치우쳤다) */}
      <span className="skip-btn-label">
        {labels.map((l, i) => (
          <span key={l} aria-hidden={i > 0 ? true : undefined} className={i > 0 ? 'skip-btn-var skip-btn-alt' : 'skip-btn-var'}>
            <Icon icon={icon} />
            <span className="skip-btn-text">{l}</span>
            {kbd && <kbd className="dim">{kbd}</kbd>}
          </span>
        ))}
      </span>
    </button>
  );
}
