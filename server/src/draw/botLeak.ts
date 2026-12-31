// =============================================================================
// ★★★ R180 — 도담의 말에서 답이 새는지(시험판 leak 그대로): 답 · 초성 · 글자 수 · 몇째 글자 · 한 글자만 · 아직 아무도 안 꺼낸 두 글자 조각 · 말로 꺼내면 답이 바로 나오는 낱말(clue)
//   ★ 돌려 말한 힌트나 농담에 섞인 단서는 막지 않는다(재미 — 찬종 12-30). 제시어 자체가 들었는지는 engine.drawMentions 도 따로 본다.
// =============================================================================
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const cho = (w: string): string => [...w].map((c) => (/[가-힣]/.test(c) ? CHO[Math.floor((c.charCodeAt(0) - 44032) / 588)] : c)).join('');
const norm = (s: string): string => s.toLowerCase().replace(/[^0-9a-z가-힣]/g, '');
const COUNT: Record<string, number> = { 한: 1, 두: 2, 세: 3, 네: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8 };

export function drawLeak(x: string, o: { word: string; topic: string; said: string; clue: readonly string[] }): boolean {
  const n = norm(x), w = norm(o.word), flat = x.replace(/\s+/g, '').toLowerCase();
  if (!w) return false;
  if (o.clue.some((c) => c.length > 1 && flat.includes(c.replace(/\s+/g, '').toLowerCase()))) return true;
  if (w.length > 1) {
    if (n.includes(w)) return true;
    if (n.length === 1 && w.includes(n)) return true;
    if (/(첫|둘째|두 ?번째|끝|마지막|앞|뒤|뒷) ?(글자|자(?=[는가를이 ]))/.test(x)) return true;
    // 따옴표 속 한 글자 · "사… ㄱ" 처럼 말끝을 흐린 한 글자(말더듬은 빼고)
    for (const m of x.matchAll(/['"‘“]([가-힣])['"’”]|(?<![가-힣])([가-힣])(?:\.\.+|…+)\s*([가-힣])?/g)) {
      if (w.includes((m[1] || m[2])!) && !(m[2] && m[3] && cho(m[2]) === cho(m[3]))) return true;
    }
    if (flat.includes(cho(w))) return true;
  }
  for (const m of x.matchAll(/(\d+|여덟|일곱|여섯|다섯|한|두|세|네)\s*(?:글자|자리|음절)/g)) if ((COUNT[m[1]!] ?? Number(m[1])) === w.length) return true;
  if (w.length >= 3) {
    const said = norm(`${o.said}${o.topic}`);
    for (let i = 0; i < w.length - 1; i += 1) {
      const p = w.slice(i, i + 2);
      if (n.includes(p) && !said.includes(p)) return true;
    }
  }
  return false;
}
