// 인정 답 확인 줄(role-also) · 가름(role-arbiter)의 결과를 기계가 본다 — 판 r4 · docs/33 7-3
//   판정자는 후보만 낸다. 넣는 것(add)은 여기의 문을 지나야 한다: 받은 문서의 글자 인용 · 그 안에 "독립된 낱말로" · 블로그 단독 아님 · 다른 카드의 답과 안 부딪침
import { J, canon, norm, judge } from './lib.mjs';
import { SEARCH, letters, plain } from './pages.mjs';
import { evidence, abbr, s, list } from './check.mjs';
export const BLOG = /blog\.naver|\.tistory\.|tistory\.com|brunch\.co|velog\.io|medium\.com|blogspot|wordpress\.com|egloos|blog\.daum|post\.naver|cafe\.naver|\/\/blog\.|\/blog\//i;
const CJK = /[\u3400-\u9fff\u3040-\u30ff]/;
/** 스스로 "더 넓게 쓰인다 · 책 제목이기도 하다"고 적은 더하기 — 그 말이 곧 넣지 않을 까닭이다(G185: 되살아난 지난 잘못) */
export const OWNS = /넓게 (?:쓰|쓴|부르|가리)|더 넓은 (?:뜻|말|범위)(?:이다|이고|으로|도|까지)|(?:책|저서|작품|이론)(?:의)? (?:제목|이름)이기도/;
/** 확인 줄이 "쓰임 미확인"으로 거절한 말을 되살릴 수 있는 문서 — 사전 · 백과 · 기관 · 학교 · 신문(가게 · 업체의 안내 글은 아님) */
export const SOLID = /wikipedia\.org|korean\.go\.kr|britannica|encykorea|doopedia|terms\.naver|\.(?:go|ac|or|re)\.kr|\.gov|\.edu|v\.daum\.net|news|article|ilbo|times|herald|press|sisa|\/story\//i;
const PART = '(?:은|는|이|가|을|를|의|에|에서|에게|와|과|도|로|으로|만|까지|부터|처럼|보다|이라는|라는|이라고|라고|이라|라|이란|란|이며|며|이나|나|인|이었던|였던|이다|입니다|이고|고|이라고도|라고도|이라고는|라고는|에는|에도|에서는|으로는|로는|이라면|이었다|였다)?';
const esc = (c) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** 인용 안에 후보가 독립된 낱말로 있는가 → null(있다) · 글(왜 아닌가) */
export function standalone(t, quote, raws = []) {
  const body = [...String(t).replace(/\s/g, '')].map(esc).join('\\s*'), q = plain(String(quote)).replace(/\s+/g, ' ');
  if (!new RegExp(body, 'i').test(q)) return '인용에 그 이름이 없음';
  if (!new RegExp(`(?<![\\p{L}\\p{N}])${body}${PART}(?![\\p{L}\\p{N}])`, 'iu').test(q)) return '긴 이름의 일부로만 나옴';
  // 따옴표 · 꺾쇠 · 링크로 묶인 이름이면 묶음 전체가 후보여야 한다
  const same = (x) => canon(plain(x)) === canon(t), sources = [String(quote), ...raws], bad = [];
  let good = 0;
  sources.forEach((src, n) => { for (const m of src.matchAll(/\[\[([^\]|]+)(?:\|([^\]]*))?\]\]/g)) { const show = m[2] ?? m[1]; if (!new RegExp(body, 'i').test(show)) continue;
    if (n) { const after = letters(plain(src.slice(m.index, m.index + m[0].length + 16))), k = after.slice(0, letters(show).length + 3); if (!letters(plain(String(quote))).includes(k)) continue; } // 인용한 자리의 링크만
    if (!same(show)) bad.push(`링크 「${show}」의 일부`); else if (m[2] !== undefined && !same(m[1])) bad.push(`링크 표시(「${m[1]}」을 줄여 보인 글자)`); else good++; } });
  for (const m of q.matchAll(/[「『《〈“‘"']([^」』》〉”’"']{1,40})[」』》〉”’"']/g)) if (new RegExp(body, 'i').test(m[1]) && !same(m[1]) && [...m[1].replace(/\s/g, '')].length <= [...String(t).replace(/\s/g, '')].length + 8) bad.push(`「${m[1]}」의 일부`);
  return bad.length && !good ? bad[0] : null;
}
let KM; const base = () => (KM ??= (() => { const cards = J('base.json').cards, by = new Map(), own = new Map(); for (const c of cards) { own.set(c.id, new Set([c.a, ...c.also].map(canon))); for (const k of own.get(c.id)) { if (!by.has(k)) by.set(k, []); by.get(k).push(c.id); } } return { by, own }; })());
/** 다른 활성 카드의 답과 부딪치나 — 같은 대상을 묻는 카드(답을 이미 나눠 갖는 카드 · 이모지 짝)는 부딪침이 아니다 */
export function clashOf(t, card) { const { by, own } = base(), mine = new Set([card.a, ...card.also].map(canon)); return (by.get(canon(t)) ?? []).filter((id) => id !== card.id && ![...own.get(id)].some((k) => mine.has(k))); }
export const accepts = (t, card) => judge([card.a, ...card.also])(t); // 띄어쓰기 · '의' · 너그러운 꼴은 게임이 이미 받는다
export const isReading = (x, card) => /약자 읽기/.test(x.why ?? '') && /^[가-힣\s]+$/.test(x.t) && [card.a, ...card.also].some(abbr);
/** 확인 줄 · 가름의 결정 하나 → { v, demoted?, p: [되돌릴 까닭] } */
export function checkDecision(x, card, P, { kind = 'candidate', clash = clashOf } = {}) {
  const p = [], ok = kind === 'doubt' ? ['keep', 'remove', 'hold'] : ['add', 'reject', 'hold'];
  if (!s(x.t)) return { v: x.v, p: ['이름 없음'] }; if (!ok.includes(x.v)) return { v: x.v, p: [`"${x.t}" ${kind === 'doubt' ? '이미 든 답' : '새 후보'}인데 ${x.v}`] };
  if (!s(x.why, 4)) p.push(`"${x.t}" 까닭 없음`);
  if (x.v === 'reject' && ![1, 2, 3].includes(x.ask) && !/쓰임 미확인|이미 받음|답이 아님/.test(x.why ?? '')) p.push(`"${x.t}" 거절인데 어느 물음(ask 1 · 2 · 3)에 걸렸는지 없음`);
  if (x.v === 'remove' && !(s(x.counter, 8) && /^A[1-8]$/.test(x.rule ?? ''))) p.push(`"${x.t}" 빼기인데 규칙 번호 · 반례(counter) 없음`);
  if (x.v !== 'add') return { v: x.v, p };
  if (accepts(x.t, card)) return { v: 'reject', demoted: '게임이 이미 받음', p };
  if (CJK.test(x.t) && [card.a, ...card.also].some((t) => /[가-힣]/.test(t)) && ![card.a, ...card.also].some((t) => CJK.test(t))) return { v: 'reject', demoted: '한자 · 가나 표기', p }; // 한국 사람이 그렇게 치지 않는다(V172 · G185)
  if (OWNS.test(x.counter ?? '')) return { v: 'hold', demoted: '반례 칸에 스스로 더 넓게 쓰인다고 적음', p };
  const c = clash(x.t, card); if (c.length) return { v: 'hold', demoted: `다른 카드의 답과 부딪침(가름이 본다 — 설계 12-23: 거절 대신 보류) ${c.slice(0, 4).map((i) => '#' + i).join(' ')}`, p };
  if (isReading(x, card)) return { v: 'add', p };
  if (!s(x.same, 8)) p.push(`"${x.t}" 같은 대상인 까닭(same) 없음`); if (!s(x.counter, 8)) p.push(`"${x.t}" 반례를 본 결과(counter) 없음`);
  if (BLOG.test(x.url ?? '')) return { v: 'reject', demoted: '개인 블로그뿐', p };
  const e = SEARCH.test(x.url ?? '') ? '검색 화면' : !s(x.quote) ? '글자 인용 없음' : evidence(x, P); if (e) { p.push(`"${x.t}" 넣기인데 ${e}`); return { v: x.v, p }; }
  if (/stdict\.korean/.test(x.url) && canon(new URL(x.url).searchParams.get('searchKeyword') ?? '') === canon(x.t)) return { v: 'add', p }; // 표준국어대사전의 표제어 — 이름은 표제어가, 뜻은 인용이 보인다
  const st = standalone(x.t, x.quote, P.raw?.(x.url) ?? []); if (st) return { v: 'hold', demoted: st, p };
  return { v: 'add', p };
}
export { norm, list };
