// 가름 1~4 → ../g187-answer-form.json + ai-out/G187-정답꼴.md
import fs from 'node:fs'; import { judge, canon, ROOT } from '../recheck/lib.mjs'; const H = new URL('form/', import.meta.url), R = (f) => JSON.parse(fs.readFileSync(new URL(f, H), 'utf8'));
const by = new Map(JSON.parse(fs.readFileSync(`${ROOT}/tmp/g187/live.json`, 'utf8')).rows.map((c) => [c.id, c])), src = new Map(), got = new Map(); for (const n of [1, 2, 3, 4]) { for (const c of R(`in/arb-${n}.json`)) src.set(c.id, c); for (const c of R(`out/arb-${n}.json`).cards) got.set(c.id, c); }
const miss = [...src.keys()].filter((i) => !got.has(i)); if (miss.length) throw new Error('가름 빠짐 ' + miss);
// GEN 이 고친 것(까닭을 note 에)
const FIX = { 10237: { v: 'A?', act: '표만', note: '눈 셋이 모두 A 라 했으나 질문이 "빗댄 표현은?"으로 관용 표현을 통째로 묻는 카드 — 지시의 "걸지 않는 것"과 부딪쳐 쉬게 하지 않고 설계에 넘김' }, 11348: { do: 'promote', to: '도버 해협 횡단 수영', note: '가름은 "도버 해협 횡단"을 권했으나 G186 에서 빼기로 한 말이라 이미 받는 말로 바꿈' } };
const cards = [...got.values()].map((g) => { const c = by.get(g.id), f = FIX[g.id] ?? {}, v = f.v ?? g.v, todo = f.do ?? g.do, to = f.to ?? g.to; return { id: g.id, a: c.a, also: c.also, q: c.q, grade: c.grade, v, why: g.why, urls: g.urls, do: v === 'A' ? 'rest' : v === 'ok' ? '' : '표만', later: v === 'ok' ? null : { do: todo, to: todo === 'rest' ? '' : to, ...(g.qfix ? { qfix: g.qfix } : {}) }, eyes: [src.get(g.id).e1?.v ?? '-', src.get(g.id).e2?.v ?? '-'], ...(f.note ? { note: f.note } : {}) }; }).sort((a, b) => a.id - b.id);
const warn = []; for (const c of cards) if (c.later?.to) { const has = c.also.some((x) => canon(x) === canon(c.later.to)); if ((c.later.do === 'promote') !== has) { warn.push(`#${c.id} ${c.a} ${c.later.do} "${c.later.to}" → ${has ? 'promote' : 'swap'}`); c.later.do = has ? 'promote' : 'swap'; } for (const o of by.values()) if (o.id !== c.id && canon(o.a) === canon(c.later.to)) { c.clash = [...(c.clash ?? []), o.id]; warn.push(`#${c.id} 바꿀 말 "${c.later.to}" 는 켜진 #${o.id} 의 정답`); } }
const A = cards.filter((c) => c.v === 'A'), B = cards.filter((c) => c.v === 'B'), Q = cards.filter((c) => c.v === 'A?'), O = cards.filter((c) => c.v === 'ok');
fs.writeFileSync(new URL('../g187-answer-form.json', import.meta.url), JSON.stringify({ done: true, at: new Date().toISOString().slice(0, 10), net: { active: by.size, emoji: 1207, machine: 1869, byHand: 88, read: 1957 }, count: { A: A.length, 'A?': Q.length, B: B.length, ok: O.length }, cards }, null, 1));
const T = { rest: '쉼', swap: '정답을 바꿀 수 있음', promote: '대표만 바꾸면 됨(이미 받는 답)' }, esc = (s) => String(s).replace(/\|/g, '/').replace(/\n/g, ' '), row = (c) => `| #${c.id} | ${esc(c.a)} | ${esc(c.q)} | ${c.v} | ${T[c.later.do]}${c.later.to ? ` → **${esc(c.later.to)}**` : ''}${c.later.qfix ? `<br>질문도: ${esc(c.later.qfix)}` : ''}${c.clash ? `<br>★ 같은 정답의 카드 #${c.clash.join(' #')}` : ''} | ${esc(c.why)}${c.note ? ` ★ ${esc(c.note)}` : ''} |`, head = '| 번호 | 정답 | 질문 | 꼴 | 할 일 | 까닭 |\n|---|---|---|---|---|---|\n', also = JSON.parse(fs.readFileSync(new URL('../g187-also-form.json', import.meta.url), 'utf8')).cards, n = (k) => B.filter((c) => c.later.do === k).length;
fs.writeFileSync(`${ROOT}/ai-out/G187-정답꼴.md`, `# 정답 꼴 표 — 문장형(A) · 굳지 않은 말(B)

켜진 ${by.size.toLocaleString()}장 가운데 이모지 1,207장을 빼고, 기계 그물 1,869장 + 손으로 더한 88장 = **1,957장**을 두 눈(Sonnet)이 서로 모르게 읽고, 걸린 ${cards.length}장을 Opus 가 문서를 다시 열어 갈랐다.
**A ${A.length} · 경계 ${Q.length} · B ${B.length} · 괜찮음 ${O.length}**

## A — 문장 · 구절형 ${A.length}장(이 판에서 쉬게 함)
"할 일"은 나중에 다시 켜려면 어떻게 고치면 되는지다.

${head}${A.map(row).join('\n')}

## 경계 ${Q.length}장(쉬게 하지 않음 — 설계가 정함)

${head}${Q.map(row).join('\n')}

## B — 굳지 않은 이어 붙인 말 ${B.length}장(켜진 그대로 · 표만)
대표만 바꾸면 됨 ${n('promote')} · 다른 말로 바꿀 수 있음 ${n('swap')} · 바꿀 말이 없어 쉼 ${n('rest')}

${head}${B.map(row).join('\n')}

## 찾아보고 괜찮다고 본 것 ${O.length}장
${O.map((c) => `#${c.id} ${c.a}`).join(' · ')}

## 인정 답 쪽 문장 · 설명 꼴 ${also.length}줄(빼기 후보 · 표만)
받는 답이 하나 더 있는 것뿐이라 화면에는 나오지 않는다. 기계로 398줄을 뜨고 GEN 이 읽어 골랐다.

| 번호 | 정답 | 인정 답 |
|---|---|---|
${also.map((x) => `| #${x.id} | ${esc(x.a)} | ${esc(x.t)} |`).join('\n')}
`); console.log({ A: A.map((c) => `${c.id} ${c.a}`), B: B.length, promote: n('promote'), swap: n('swap'), rest: n('rest'), ok: O.length, warn });
