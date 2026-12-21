// ★★★ R166 2-2 (찬종 12-22 "최근 고른 색이 같으면 하나만 들어가야 하는데 연속해서 계속 쌓임 · 하나의 색으로 가득 차더라")
//   최근 색 4칸 = **서로 다른 색만**. 같은 색을 다시 고르면 맨 앞으로 옮긴다(겹쳐 넣지 않음).
//   같은 색 = 꼴 차이(대소문자 · #rgb/#rrggbb) 없이 같은 값 + 눈으로 못 가르는 차이(세 채널 모두 ±SAME_TOL 안 — 세부 색 창에서 살짝 끌거나
//   스포이드로 선 가장자리를 찍어 생기는 #3a7bd5 / #3a7bd6 같은 것).
//   팔레트 12색은 최근에 넣지 않는다(이미 늘 보임 — R089 그대로).
//   언제 넣나: 세부 색 창은 **창을 닫을 때(change)** 또는 **그 색으로 실제로 그렸을 때**만 — 끄는 동안(input) 지나간 색은 안 쌓인다.
export const RECENT_MAX = 4;
export const SAME_TOL = 6;

/** '#ABC' · '#aabbcc' · 'AABBCC' → '#aabbcc'(아니면 null) */
export function normHex(c: string): string | null {
  const s = c.trim().toLowerCase().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/.test(s)) return `#${s[0]}${s[0]}${s[1]}${s[1]}${s[2]}${s[2]}`;
  if (/^[0-9a-f]{6}$/.test(s)) return `#${s}`;
  return null;
}

export function sameColor(a: string, b: string): boolean {
  const x = normHex(a), y = normHex(b);
  if (!x || !y) return a === b;
  for (let i = 1; i < 7; i += 2) if (Math.abs(parseInt(x.slice(i, i + 2), 16) - parseInt(y.slice(i, i + 2), 16)) > SAME_TOL) return false;
  return true;
}

/** 최근 목록에 c 를 맨 앞으로(같은 색은 빼고) · 팔레트 색이면 그대로 */
export function pushRecent(list: readonly string[], c: string, palette: readonly string[]): string[] {
  const h = normHex(c);
  if (!h) return [...list];
  if (palette.some((p) => normHex(p) === h)) return [...list];
  return [h, ...list.filter((x) => !sameColor(x, h))].slice(0, RECENT_MAX);
}
