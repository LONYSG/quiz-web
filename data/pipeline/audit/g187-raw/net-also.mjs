// 인정 답 쪽 문장 · 구절형 그물 — node net-also.mjs <live.json> <out.json>
import fs from 'node:fs'; import { emoji } from './net.mjs'; import { canon } from '../recheck/lib.mjs';
const live = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).rows, out = [];
const S = [[/(는|은|던|한|된|할|될) (것|곳|일|사람|때|수|날|쪽|편|물건|동물|방법|현상|상태|행위|병|책|노래|나라)$/, '~는 것 꼴'], [/(한다|된다|는다|이다|있다|없다|하다|되다|았다|었다|습니다|어요|아요|해요|니다)$/, '풀이말로 끝남'], [/(하기|되기|않기|시키기|주기|내기|가기|오기|놓기|넣기|보기|읽기|쓰기|나누기|만들기|던지기|잡기|치기|차기|먹기)$/, '~기'], [/(에서|부터|으로|까지|에게)\s.*(으로|로|까지|쪽|방향|에|를|을)?$/, '조사로 이음'], [/[→←]|→|에서.*으로/, '방향'], [/(하는|되는|있는|없는|않는|위한|대한|의한|인한|때문|따라|통해)\s/, '풀어 쓴 꾸밈']];
for (const c of live) if (!emoji(c)) for (const t of c.also) { if (!/[가-힣]/.test(t)) continue; const w = t.trim().split(/\s+/), r = S.filter(([re]) => re.test(t)).map((x) => x[1]); if (w.length >= 4 && !/^\d/.test(t)) r.push('낱말 넷 이상'); if (r.length && !(canon(c.a).includes(canon(t)) && canon(t).length > 3)) out.push({ id: c.id, a: c.a, t, r, q: c.q }); }
fs.writeFileSync(process.argv[3], JSON.stringify(out)); console.log(out.length, '줄', new Set(out.map((x) => x.id)).size, '장');
