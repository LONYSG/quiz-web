// =============================================================================
// ★★★ R143 B (R142 사진 dots-vote-skip-after-m360g — 투표로 넘긴 화면 맨 위 "지금은 할 수 없습니다. [닫기]" 띠가 문제 카드 머리를 가림)
//   원인(잰 값 · tmp/r143/before-b.md): 3명 방의 넘기기 문턱은 2표(shared skipThreshold) — 다른 두 사람의 표로 서버가 이미 넘긴 순간 내가 [넘기기]를 누르면
//   내 표는 정답 공개(QUESTION_RESOLVED) 뒤에 닿고, 서버는 상태 검사(guard allowedStates)에서 INVALID_STATE 를 돌려준다 → 화면 맨 위 알림 띠.
//   사람도 만드는 길(같이 누름 · 네트워크 지연)이다 · 단추를 회색으로 막을 틈이 없다(서버는 문턱에 닿는 표에서 곧바로 넘긴다).
//   고침(클라이언트 — 이 판은 서버를 건드리지 않음): 방금(1.5초 안) 넘기기 표를 보냈는데 "지금은 할 수 없습니다"가 오면 이미 넘어간 문제에 대한 것이라 알릴 것이 없다 → 띠를 띄우지 않는다.
// =============================================================================
let lastSkipVoteAt = 0;

/** 넘기기 표를 보낸 시각(Question 의 sendSkipVote) */
export function markSkipVote(): void {
  lastSkipVoteAt = Date.now();
}

/** 이 오류가 늦게 닿은 넘기기 표의 것인가 */
export function isLateSkipVote(code: string | undefined): boolean {
  return code === 'INVALID_STATE' && Date.now() - lastSkipVoteAt < 1500;
}
