// =============================================================================
// ★★★ R138 G (찬종 12-03 "타이머 나타내는 점 방식으로 대체했으니까 같이하기 에서도 '5초후에 넘어갑니다' 가 아니라 점 5개 찍기로 넘기기 표시하도록
//   바꿔야지. 패밀리룩 하라고 했잖아") — "곧 넘어감" 점 부품 하나(같이 하기 정답 공개 · 미니게임 결과 · 캐치 정답 공개 · 라이어 공개 · 혼자 하기)
//   lit = 켜진 점 수. 같이 하기 · 미니게임 · 캐치 · 라이어 = 남은 초(5 → 1, 1초마다 하나씩 꺼짐) · 혼자 하기 = 켜지는 쪽(1 → 3, R135 그대로).
//   글자 "N초 후"는 없다 — 뜻은 aria-label. 꼴은 옛 혼자 하기 점(.solo-next-dots) 그대로(8px · --accent · 켜질 때 살짝 커짐).
// =============================================================================

export default function NextDots({ total, lit, label, className = '' }: { total: number; lit: number; label: string; className?: string }) {
  return (
    <span className={`next-dots${className ? ` ${className}` : ''}`} role="img" aria-label={label} data-next-dots={lit}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={i < lit ? 'lit' : ''} />
      ))}
    </span>
  );
}
