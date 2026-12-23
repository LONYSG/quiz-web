// 근거 검사(판 r3.1) — 주소가 실제로 받아 둔 문서인가(seen) · 인용이 그 문서에 정말 있는가. V169 의 tmp/recheck/v169/seen.mjs 를 옮기고 인용 대조를 더했다
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, DIR } from './lib.mjs';
const PAGES = path.join(ROOT, 'tmp/recheck/pages');
/** 검색 결과 화면은 근거가 아니다(사전 낱말 찾기 화면은 뜻풀이가 그대로 나오므로 문서로 친다) */
export const SEARCH = /search\.naver|google\.[a-z.]+\/search|bing\.com\/search|search\.daum|duckduckgo|[?&]list=search|Special:Search|특수:검색|[?&](srsearch|search)=/i;
export const normUrl = (u) => { try { return decodeURIComponent(String(u)).replace(/ /g, '_').replace(/&action=raw/, '').replace('/w/index.php?title=', '/wiki/').replace(/#.*$/, '').replace(/^http:/, 'https:'); } catch { return String(u); } };
export const letters = (t) => t.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
const entity = (t) => t.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&(nbsp|amp|quot|lt|gt|ndash|mdash);/g, ' ');
export const plain = (t) => entity(t.replace(/<ref[^>]*\/>|<ref[\s\S]*?<\/ref>/g, '').replace(/<!--[\s\S]*?-->/g, '')).replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/<[^>]+>/g, ' ').replace(/'''?/g, '');
export function loadPages(dir = PAGES) {
  const at = new Map(), text = new Map(), known = new Set();
  const add = (u, f) => { const k = normUrl(u); known.add(k); if (f) at.set(k, [...new Set([...(at.get(k) ?? []), f])]); };
  try { for (const l of fs.readFileSync(path.join(dir, '.index.jsonl'), 'utf8').split('\n')) if (l) { const x = JSON.parse(l); add(x.url, x.file); } } catch {}
  const read = (f) => { if (!text.has(f)) { let t = ''; try { t = fs.readFileSync(path.join(dir, f), 'utf8'); } catch {} text.set(f, [letters(plain(t)), letters(entity(t))]); } return text.get(f); };
  return {
    /** 받은 글 그대로(위키는 [[링크]] 꼴이 남아 있다) */
    raw: (u) => (at.get(normUrl(u)) ?? []).map((f) => { try { return fs.readFileSync(path.join(dir, f), 'utf8'); } catch { return ''; } }),
    opened: (u) => !!u && !SEARCH.test(u) && known.has(normUrl(u)),
    /** true 있음 · false 없음 · null 받은 글이 없어 못 봄 */
    has: (u, q) => { const fs_ = at.get(normUrl(u)); if (!fs_) return null; const seg = String(q).split(/…|\.{3}|⋯/).map(letters).filter((x) => x.length >= 3); if (!seg.length) return false; return fs_.some((f) => read(f).some((t) => seg.every((x) => t.includes(x)))); } };
}
