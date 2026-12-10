// =============================================================================
// ★★★ R148 2부 ② — 채팅 기록 칸 맨 위의 "위로 더 있다" 가림(모든 .chat-log 에 같은 부품 — 퀴즈 · 노래 · 라이어 · 미니게임 · 방 대기 · 캐치 기록 창 · PC)
//   방 대기 · 정답 공개의 채팅 기록 맨 위 줄이 반쯤 걸쳐 "잘림"으로 보였다(아이폰 SE · 360×640 — R147 look/dim-m360s-pastel-lobby).
//   기록 칸 높이를 줄 높이의 배수로 깎지 않는다(줄 높이가 줄마다 다르다 — 이모티콘 · 두 줄 말 · 시스템 줄 — R147 이 짚은 까닭).
//   대신 칸이 맨 위가 아닐 때(scrollTop > 1)만 data-fade-top="1" → CSS 가 칸 맨 위에 줄 높이 반만큼 흐려지는 가림(--chat-bg → 투명)을 얹는다.
//   맨 위까지 올리면 가림이 없다. 칸 높이 · 줄 자리는 1px 도 바뀌지 않는다(가림은 자리를 먹지 않는 sticky 겹침).
//   scroll 은 거품이 없어 문서에서 잡기(capture) 한 번으로 — 화면 코드마다 따로 달지 않는다(통일성).
// =============================================================================
// ★★★ R149 C — 같은 부품을 문제 글 칸(.q-text)에도: 키보드 맞춤 · 낮은 화면에서 문제 글이 칸 안 스크롤이 되면 마지막 보이는 줄이 반쯤 걸려 "잘림"으로 보였다
//   (아이폰 SE · 키보드 · 가장 긴 문제 — R148 look g-…-가장 긺). 칸 높이를 줄 배수로 깎지 않고(글자 크기 · 이모티콘 그림으로 줄 높이가 다르다)
//   아래로 더 있으면 data-fade-bottom="1"(칸 바닥에 같은 흐림 — 카드 바탕 --q-bg → 투명) · 위로 올렸으면 data-fade-top="1".
//   칸 안 스크롤일 때만(overflow-y auto · scroll) — 넘쳐도 잘라 두는 칸 · 넘치지 않는 칸에는 아무것도 붙지 않는다.
//   문제 글은 스크롤 없이도 넘친 채 그려지므로(글 · 칸 크기가 바뀔 때) QuestionText 가 잴 때마다 markFade 를 부른다.
function setFlag(el: HTMLElement, key: 'fadeTop' | 'fadeBottom', on: boolean): void {
  if ((el.dataset[key] === '1') === on) return;
  if (on) el.dataset[key] = '1';
  else delete el.dataset[key];
}

function mark(el: HTMLElement): void {
  setFlag(el, 'fadeTop', el.scrollTop > 1);
}

export function markFade(el: HTMLElement): void {
  const oy = getComputedStyle(el).overflowY;
  const scrolls = (oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight + 1;
  setFlag(el, 'fadeTop', scrolls && el.scrollTop > 1);
  setFlag(el, 'fadeBottom', scrolls && el.scrollTop + el.clientHeight < el.scrollHeight - 1);
}

let installed = false;
export function installChatFade(): void {
  if (installed) return;
  installed = true;
  document.addEventListener(
    'scroll',
    (e) => {
      const el = e.target;
      if (!(el instanceof HTMLElement)) return;
      if (el.classList.contains('chat-log')) mark(el);
      else if (el.classList.contains('q-text')) markFade(el);
    },
    { capture: true, passive: true },
  );
}
