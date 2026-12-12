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

// ★★★ R155 A — 칸 안 스크롤 목록의 보이는 높이를 "온 줄 n개 + 다음 줄의 반"으로 내림해 맞춘다(R154 gpt 확인 3 — PC "이번 판 문제" 목록이 줄 사이 틈에서 끝나
//   흐림이 틈 위에만 걸려 "7문제" 중 3번부터가 아래 있는지 몰랐다 · 순위표도 같은 잣대에 걸림 — tmp/r155/a-before.md).
//   대상 = data-fit-half 가 붙은 칸 전부(결과 PC 순위표 · "이번 판 문제" 목록). 새 부품 없음 — 칸 높이만 줄인다.
//   ① 모든 대상의 맞춤을 한꺼번에 풀고 제 높이(칸이 받은 높이 H)를 잰다(순위표 · 목록은 같은 결과 카드 안에서 같이 줄어드는 칸).
//   ② 칸 안 스크롤일 때만: 줄(보이는 자식 · 세로로 겹치면 한 줄 — 두 열 격자) j 마다 목표 = 줄 j 의 위 + 줄 j 높이의 반(줄 높이 · 틈은 잰 값)
//      → H 이하인 가장 큰 목표 T(j ≥ 1 — 온 줄이 적어도 하나 · 칸 최소 높이(순위표 48 · 목록 64) 이상). 줄어드는 쪽으로만.
//   ③ 칸 바깥 크기는 거의 그대로(1px 작게): 보이는 높이 = T(max-height) · 줄인 만큼(H − T − 1)은 칸 아래 바깥 여백 · 줄어들지 않게(flex-shrink 0) 묶음.
//      바깥 크기를 줄이면(after1 · after2 측정) 결과 카드가 작아진 것을 방 맞춤(Lobby.tsx — fit-tight 여백 · 채팅 줄 수)이 다시 재 여백을 넓히고,
//      그다음 맞춤에서 목록 제 높이가 더 작아져 목록이 계속 줄었다(pc1080 286 → 148) · 한 칸만 묶으면 flex 가 줄어드는 몫을 기준 크기 비례로 다시 나눠
//      다른 칸이 늘었다. 맞출 목표가 없어도 스크롤 칸은 제 높이에 묶는다(같은 까닭).
//      1px 작게 하는 까닭: 소수점까지 같으면 방 맞춤(over = ceil)이 1px 넘침으로 보고 fit-tight 를 켜고 → 줄이 작아져 다시 맞추면 끄고를 쉬지 않고
//      되풀이했다(그림왕 10명 PC · 102 ↔ 128 · 끝까지 민 스크롤 자리가 깎여 R154 B 6칸). 맞추기 전에도 이 반올림 넘침으로 fit-tight 가 켜지고
//      채팅이 5줄로 깎여 있던 판(fitOver 1)은 이제 넘침이 없어 여백 · 채팅이 기본으로 돌아온다 — 칸 밖 좌표가 전과 다른 곳은 이것뿐(tmp/r155/a-after.md).
//   ④ 칸 크기 · 창 크기 · 펼침 · 테마가 바뀌면 다시(부르는 쪽의 ResizeObserver · resize · qw:theme) — 바깥 조건(fitSig)이 그대로면 건너뜀(고리 막이).
//      채팅 칸까지 보고 다시 맞추게 해 봤더니(a4) 얻은 것 없이 위 고리만 잦아져 뺐다.
//   ⑤ 눌린 칸은 이웃 맞춘 칸이 줄인 몫을 빌린다(아래 코드 ⑤).
const fitSigs = new WeakMap<HTMLElement, string>();
/** 맞춤에 들어가는 조건(창 크기 · 테마 · 줄 수 · 칸 폭 · 내용 높이 · 같은 부모 안 이웃 상자 높이) — 맞춘 칸 자신의 보이는 높이는 넣지 않는다 */
function fitSig(el: HTMLElement, fitted: HTMLElement[]): string {
  const sib = Array.from(el.parentElement?.children ?? [])
    .filter((c) => c !== el && !fitted.some((f) => c.contains(f)))
    .map((c) => Math.round(c.getBoundingClientRect().height))
    .join(',');
  return [innerWidth, innerHeight, document.documentElement.dataset.theme ?? '', el.children.length, el.clientWidth, el.scrollHeight, sib].join('|');
}
export function fitHalfRows(force = false): void {
  const els = Array.from(document.querySelectorAll<HTMLElement>('[data-fit-half]'));
  if (!els.length) return;
  // ★ R155 A — 바깥 조건이 그대로면 다시 맞추지 않는다(force = 처음 · 목록 내용 · 펼침이 바뀐 때) — 맞춤이 부른 ResizeObserver 로 다시 도는 고리 막이(③)
  const sigs = els.map((el) => fitSig(el, els));
  if (!force && els.every((el, i) => fitSigs.get(el) === sigs[i])) return;
  const st = els.map((el) => el.scrollTop); // 잠깐 맞춤을 풀 때 끝 쪽 스크롤 자리가 깎이지 않게 되돌린다
  for (const el of els) {
    el.style.maxHeight = '';
    el.style.marginBottom = '';
    el.style.flexShrink = '';
  }
  const fits = els.map((el) => {
    const cs = getComputedStyle(el);
    if (!(cs.overflowY === 'auto' || cs.overflowY === 'scroll') || el.scrollHeight <= el.clientHeight + 1) return null;
    const H = el.clientHeight;
    const top0 = el.getBoundingClientRect().top + el.clientTop - el.scrollTop;
    const rows: { t: number; b: number }[] = [];
    const boxes = Array.from(el.children)
      .map((c) => c.getBoundingClientRect())
      .filter((r) => r.height > 0.5 && r.width > 0.5)
      .map((r) => ({ t: r.top - top0, b: r.bottom - top0 }))
      .sort((x, y) => x.t - y.t);
    for (const x of boxes) {
      const l = rows[rows.length - 1];
      if (l && x.t < l.b - 0.5) l.b = Math.max(l.b, x.b);
      else rows.push({ ...x });
    }
    const extra = el.offsetHeight - el.clientHeight;
    const minH = parseFloat(cs.minHeight) || 0;
    let T = H;
    for (let j = 1; j < rows.length; j += 1) {
      const r = rows[j]!;
      const t = Math.floor(r.t + (r.b - r.t) / 2);
      if (t > H) break;
      if (t + extra >= minH - 0.5) T = t;
    }
    // 온 줄 하나 + 반이 들어갈 가장 작은 목표(H 를 넘으면 ⑤ 에서 이웃 칸이 줄인 몫을 빌린다)
    const need = rows.length > 1 ? Math.floor(rows[1]!.t + (rows[1]!.b - rows[1]!.t) / 2) : T;
    // 다 못 빌려도 다음 줄이 30% 는 보이면 빌린다(잣대 25% · 한 끗 여유)
    const need30 = rows.length > 1 ? Math.ceil(rows[1]!.t + (rows[1]!.b - rows[1]!.t) * 0.3) : T;
    return { T, extra, d: H - T, mb: parseFloat(cs.marginBottom) || 0, need, need30, el };
  });
  // ⑤ 칸이 눌려 온 줄 하나 + 반도 안 들어가면(PC 10명 결과 · 문제 목록 펼침 — 순위표가 최소 48 < 58) 같은 결과 카드 안 다른 맞춘 칸이
  //    줄여서 여백으로 돌린 몫(d − 1)에서 모자란 만큼만 빌린다 — 그 칸의 아래 여백이 그만큼 줄어 카드 바깥 크기는 그대로.
//    몫이 모자라도 다 빌려 다음 줄이 30% 이상 보이면 빌린다(R155 gpt 1 — webkit 1번 문제 펼침 · 순위표 두째 줄 윗테두리만).
  for (const f of fits) {
    if (!f || f.T >= f.need) continue;
    const g = f.need - f.T;
    const box = f.el.closest('.result-card') ?? f.el.parentElement;
    const o = fits.find((x) => x && x !== f && box?.contains(x.el) && x.d - 1 >= g) ??
      fits.find((x) => x && x !== f && box?.contains(x.el) && f.T + x.d - 1 >= f.need30);
    if (!o) continue;
    const b = Math.min(g, o.d - 1); // 다 빌리거나(위) · 그 칸이 줄인 몫(−1px) 전부(아래 — 다음 줄 30% 이상일 때만)
    o.d -= b;
    f.T += b;
    f.d -= b;
  }
  els.forEach((el, i) => {
    const f = fits[i];
    if (f) {
      el.style.maxHeight = `${f.T + f.extra}px`;
      // 바깥 크기는 1px 작게 — 맞추기 전과 소수점까지 같으면 방 맞춤(Lobby.tsx over = ceil)이 반올림 1px 넘침으로 보고 fit-tight(여백 줄임)를 켜고 →
      // 줄이 작아져 다시 맞추면 끄고를 쉬지 않고 되풀이했다(그림왕 10명 PC · 끝까지 민 스크롤 자리가 깎여 R154 B 6칸)
      el.style.marginBottom = `${f.mb + Math.max(0, f.d - 1)}px`;
      el.style.flexShrink = '0';
    }
    if (el.scrollTop !== st[i]) el.scrollTop = st[i] ?? 0;
    fitSigs.set(el, fitSig(el, els));
  });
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
