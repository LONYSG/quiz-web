// ★★★ R135 E-1 · G-5 — 켬/끔 스위치 하나(체크 상자 하나를 스위치 꼴로 · 있는 토큰만 · docs/26 2절 "둘 = 스위치")
//   방 설정 창(미니게임 · 분야 전체) · 방 만들기(잠금)가 같은 부품을 쓴다.
export default function Switch({ checked, disabled, label, onChange, data }: { checked: boolean; disabled?: boolean; label: string; onChange: (on: boolean) => void; data?: Record<string, string> }) {
  return (
    <label className={`switch${disabled ? ' off' : ''}`}>
      <input type="checkbox" role="switch" aria-label={label} aria-checked={checked} checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} {...data} />
      <span className="switch-track" aria-hidden="true" />
    </label>
  );
}
