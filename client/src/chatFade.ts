// =============================================================================
// ★★★ R148 2부 ② — 채팅 기록 칸 맨 위의 "위로 더 있다" 가림(모든 .chat-log 에 같은 부품 — 퀴즈 · 노래 · 라이어 · 미니게임 · 방 대기 · 캐치 기록 창 · PC)
//   방 대기 · 정답 공개의 채팅 기록 맨 위 줄이 반쯤 걸쳐 "잘림"으로 보였다(아이폰 SE · 360×640 — R147 look/dim-m360s-pastel-lobby).
//   기록 칸 높이를 줄 높이의 배수로 깎지 않는다(줄 높이가 줄마다 다르다 — 이모티콘 · 두 줄 말 · 시스템 줄 — R147 이 짚은 까닭).
//   대신 칸이 맨 위가 아닐 때(scrollTop > 1)만 data-fade-top="1" → CSS 가 칸 맨 위에 줄 높이 반만큼 흐려지는 가림(--chat-bg → 투명)을 얹는다.
//   맨 위까지 올리면 가림이 없다. 칸 높이 · 줄 자리는 1px 도 바뀌지 않는다(가림은 자리를 먹지 않는 sticky 겹침).
//   scroll 은 거품이 없어 문서에서 잡기(capture) 한 번으로 — 화면 코드마다 따로 달지 않는다(통일성).
// =============================================================================
const ATTR = 'fadeTop';

function mark(el: HTMLElement): void {
  const on = el.scrollTop > 1;
  if ((el.dataset[ATTR] === '1') === on) return;
  if (on) el.dataset[ATTR] = '1';
  else delete el.dataset[ATTR];
}

let installed = false;
export function installChatFade(): void {
  if (installed) return;
  installed = true;
  document.addEventListener(
    'scroll',
    (e) => {
      const el = e.target;
      if (el instanceof HTMLElement && el.classList.contains('chat-log')) mark(el);
    },
    { capture: true, passive: true },
  );
}
