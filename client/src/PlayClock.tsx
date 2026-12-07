// =============================================================================
// ★★★ R145 (찬종 12-07 "공간을 더 적게 차지하는 방식으로 해. 통일시켜." · 판 시계 꼴 = 같이 하기 퀴즈의 옅은 알약 + 진한 글자)
//   판의 남은 시간 — 모든 게임(같이 하기 퀴즈 · 노래 · 혼자 하기 · 캐치 · 그림왕 투표 · 라이어 · 미니게임)이 이 부품 하나를 쓴다.
//   꼴은 styles.css 의 .q-timer 하나(옅은 알약 · 진한 글자 · 정수 초 · 남은 5초 = .urgent 빨강 알약 + 뜀) — 게임마다 따로 베낀 꼴은 없다.
//   자리: 그 게임 머리 줄의 오른쪽 끝(margin-left: auto) · 세로 자리는 카드 위 끝에서 퀴즈와 같게(styles.css ★★★ R145 A 블록).
//   data-play-clock = 어느 게임의 시계인지(검사가 같은 부품인지 셈) · 옛 검사 손잡이(data-draw-left · data-liar-left · data-mg-left)는 rest 로 그대로 넘긴다.
// =============================================================================

type DataAttrs = { [k: `data-${string}`]: string | number | boolean | undefined };

export function PlayClock({ sec, urgent = false, game, ...rest }: { sec: number; urgent?: boolean; game: string } & DataAttrs) {
  return (
    <span className={`q-timer mono${urgent ? ' urgent' : ''}`} data-play-clock={game} role="timer" aria-label={`남은 시간 ${sec}초`} {...rest}>
      {sec}초
    </span>
  );
}
