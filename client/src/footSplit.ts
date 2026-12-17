// =============================================================================
// ★★★ R159 ② — 문제 카드 아래 줄(.action-bar.q-foot) 두 줄 꼴 판정 한 곳
//   한 줄에 다 안 서면([넘기기] + 틈 + 점 + 줄 틈 + [방장 넘기기] > 줄 안 폭) data-split → css "R159 ②": 단추 줄 + 점 줄.
//   판정은 폭만 본다(단추 글 = rem · 점 = px — 맞춤의 글자 줄임 --qs · 여백 fit-snug 과 무관) → 맞춤과 오르내리지 않는다.
//   부르는 곳: Question.tsx(줄 · 단추 크기 바뀜 · 글꼴) + Lobby.tsx 맞춤 fit() 맨 앞 — 창 크기가 바뀌면 resize 의 맞춤이 ResizeObserver 보다 먼저 돌아
//   옛 폭의 두 줄 높이로 넘침을 재고 표지를 줄였다(412 폭 10명 손님 + 키보드 325 → 290 · tmp/r159/cmp-base-b2.md)
// =============================================================================
export function syncFootSplit(root: ParentNode | null | undefined): void {
  const foot = root?.querySelector<HTMLElement>('.question-card .action-bar.q-foot');
  if (!foot) return;
  const btn = foot.querySelector<HTMLElement>(':scope > .skip-box > button.skip-btn');
  const dots = foot.querySelector<HTMLElement>(':scope > .skip-box > .vote-dots');
  const host = foot.querySelector<HTMLElement>(':scope > button.host-next');
  const box = foot.querySelector<HTMLElement>(':scope > .skip-box');
  if (!btn || !dots || !box || dots.children.length === 0) {
    if (foot.dataset.split !== undefined) delete foot.dataset.split;
    return;
  }
  const fcs = getComputedStyle(foot);
  const inner = foot.clientWidth - parseFloat(fcs.paddingLeft) - parseFloat(fcs.paddingRight);
  const dot = (dots.children[0] as HTMLElement).offsetWidth;
  const n = dots.children.length;
  const dotsW = n * dot + (n - 1) * (parseFloat(getComputedStyle(dots).columnGap) || 0);
  const need = btn.offsetWidth + (parseFloat(getComputedStyle(box).columnGap) || 0) + dotsW + (host ? (parseFloat(fcs.columnGap) || 0) + host.offsetWidth : 0);
  const split = need > inner + 0.5;
  if (split && foot.dataset.split === undefined) foot.dataset.split = '';
  else if (!split && foot.dataset.split !== undefined) delete foot.dataset.split;
}
