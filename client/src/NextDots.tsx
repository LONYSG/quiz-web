// =============================================================================
// ★★★ R138 G (찬종 12-03 "타이머 나타내는 점 방식으로 대체했으니까 같이하기 에서도 '5초후에 넘어갑니다' 가 아니라 점 5개 찍기로 넘기기 표시하도록
//   바꿔야지. 패밀리룩 하라고 했잖아") — "곧 넘어감" 점 부품 하나(같이 하기 정답 공개 · 미니게임 결과 · 캐치 정답 공개 · 라이어 공개 · 혼자 하기)
//   lit = 켜진 점 수. 같이 하기 · 미니게임 · 캐치 · 라이어 = 남은 초(5 → 1, 1초마다 하나씩 꺼짐) · 혼자 하기 = 켜지는 쪽(1 → 3, R135 그대로).
//   글자 "N초 후"는 없다 — 뜻은 aria-label. 꼴은 옛 혼자 하기 점(.solo-next-dots) 그대로(8px · --accent · 켜질 때 살짝 커짐).
// =============================================================================

/** ★★★ R142 D8 (찬종 12-06 "점 5개 하지 말고 3개만 · 넘기는 시간은 그대로") — 점 수 · 켜진 점: 마지막 windowMs(기본 5초)를 셋으로 나눠 하나씩 꺼진다 */
export const NEXT_DOTS = 3;
/** ★★★ R166 4 (찬종 12-22 · docs/27 §3) — 점 하나 = 1초: 마지막 3초에 하나씩 꺼진다(옛 5초 ÷ 3 = 1.67초).
 *  같이 하기 · 노래 정답 공개는 점이 이 창에서 나타난다(3 → 2 → 1 · 똑-똑-똑 1초 간격) · 캐치 · 라이어 · 미니게임은 공개 내내 보이고 마지막 3초에 꺼진다.
 *  혼자 하기(켜지는 쪽 · SoloScreen 의 dots)는 이 함수를 안 쓴다 — 그대로. */
export const NEXT_DOTS_WINDOW_MS = 3_000;
export function dotsLeft(remainMs: number, windowMs = NEXT_DOTS_WINDOW_MS, n = NEXT_DOTS): number {
  const ms = Math.max(0, Math.min(windowMs, remainMs));
  return Math.min(n, Math.ceil(ms / (windowMs / n)));
}

export default function NextDots({ total, lit, label, className = '' }: { total: number; lit: number; label: string; className?: string }) {
  return (
    <span className={`next-dots${className ? ` ${className}` : ''}`} role="img" aria-label={label} data-next-dots={lit}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={i < lit ? 'lit' : ''} />
      ))}
    </span>
  );
}
