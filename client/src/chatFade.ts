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

// ★★★ R154 B — 결과 카드(휴대폰) · 결과 순위표(PC)에도 같은 부품(data-fade-scroll 이 붙은 칸 — GameResult) · fit=false 는 줄 맞춘 띠(R150 B-1)를 재지 않는다
//   (줄 = 순위 줄 상자라 글 줄 상자로 재는 fitBands 가 맞지 않음 · 흐림 높이는 R149 값 1.5em 그대로)
export function markFade(el: HTMLElement, fit = true): void {
  const oy = getComputedStyle(el).overflowY;
  const scrolls = (oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight + 1;
  const top = scrolls && el.scrollTop > 1;
  const bottom = scrolls && el.scrollTop + el.clientHeight < el.scrollHeight - 1;
  if (fit && (top || bottom)) fitBands(el, top, bottom);
  // ★ R154 B (gpt 사진 검수 1 · 2) — sticky 겹침의 top/bottom 은 칸 안쪽 여백 안에서 재진다 → 여백만큼 바깥으로(흐림 띠가 보이는 칸 바닥 · 꼭대기에 닿게).
  //   맞춤 단계마다 카드 여백이 달라 잰 값을 넘긴다(--fade-pt · --fade-pb)
  if (!fit && (top || bottom)) {
    const cs = getComputedStyle(el);
    el.style.setProperty('--fade-pt', cs.paddingTop);
    el.style.setProperty('--fade-pb', cs.paddingBottom);
  }
  setFlag(el, 'fadeTop', top);
  setFlag(el, 'fadeBottom', bottom);
}

// ★★★ R150 B-1 — 흐림 띠를 줄 자리에 맞춘다(gpt 사진 검수 R149-1 · 설계: 흐려진 반 줄이 "잘린 글"로 보였다 — 띠가 1.5em 고정이라 줄 경계와 어긋남)
//   아래 띠 = [마지막 온 줄 하나: 투명 → 칸 바탕] + [그 아래 걸친 조각: 칸 바탕으로 꽉] · 위 띠는 거꾸로.
//   글 줄 상자(텍스트 Range 의 사각형)를 재서 띠 높이(--q-band-b · -t)와 꽉 찬 부분(--q-solid-b · -t)을 px 로 넘긴다 — 새 꼴 · 새 색 없음(--q-fade 그대로).
//   줄 높이는 글자 크기 · 이모티콘 그림으로 줄마다 달라 CSS 만으로는 못 맞춘다(R149 C 가 칸 높이를 줄 배수로 깎지 않은 까닭과 같다).
function lineBoxes(el: HTMLElement): { t: number; b: number }[] {
  const out: { t: number; b: number }[] = [];
  const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    if (!(n as Text).data.trim()) continue;
    const rg = document.createRange();
    rg.selectNodeContents(n);
    for (const r of rg.getClientRects()) {
      if (r.width < 1 || r.height < 1) continue;
      const l = out.find((x) => Math.abs(x.t - r.top) < 3);
      if (l) l.b = Math.max(l.b, r.bottom);
      else out.push({ t: r.top, b: r.bottom });
    }
  }
  return out.sort((a, b) => a.t - b.t);
}
const px = (n: number): string => `${Math.max(0, Math.round(n * 10) / 10)}px`;
function fitBands(el: HTMLElement, top: boolean, bottom: boolean): void {
  const ls = lineBoxes(el);
  if (!ls.length) return;
  const r = el.getBoundingClientRect();
  const vt = r.top + el.clientTop;
  const vb = vt + el.clientHeight;
  if (bottom) {
    const cut = ls.find((l) => l.t < vb - 0.5 && l.b > vb + 0.5); // 바닥에 걸친 줄
    const above = ls.filter((l) => l.b <= (cut ? cut.t : vb) + 0.5 && l.t >= vt - 0.5);
    const last = above[above.length - 1]; // 마지막 온 줄
    const solidTop = cut ? cut.t - 1 : last ? last.b : vb;
    const bandTop = last ? Math.min(last.t - 2, solidTop) : solidTop;
    el.style.setProperty('--q-band-b', px(vb - bandTop));
    el.style.setProperty('--q-solid-b', px(vb - solidTop));
  }
  if (top) {
    const cut = ls.find((l) => l.t < vt - 0.5 && l.b > vt + 0.5); // 맨 위에 걸친 줄
    const below = ls.filter((l) => l.t >= (cut ? cut.b : vt) - 0.5 && l.b <= vb + 0.5);
    const first = below[0]; // 첫 온 줄
    const solidBot = cut ? cut.b + 1 : first ? first.t : vt;
    const bandBot = first ? Math.max(first.b + 2, solidBot) : solidBot;
    el.style.setProperty('--q-band-t', px(bandBot - vt));
    el.style.setProperty('--q-solid-t', px(solidBot - vt));
  }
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
      else if (el.dataset.fadeScroll != null) markFade(el, false);
    },
    { capture: true, passive: true },
  );
}
