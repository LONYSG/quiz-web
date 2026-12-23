import fs from 'node:fs'; import { shuffle, rng, ROOT } from '../recheck/lib.mjs';
const C = JSON.parse(fs.readFileSync(new URL('../g187-newcards.json', import.meta.url), 'utf8')).cards, ok = shuffle(C.filter((c) => c.state === 'ok'), rng(1224)).slice(0, 10), CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', cho = (s) => [...s].map((x) => { const k = x.charCodeAt(0) - 0xac00; return k >= 0 && k < 11172 ? CHO[Math.floor(k / 588)] : x; }).join('');
fs.writeFileSync(`${ROOT}/ai-out/G187-새카드-표본.md`, `# 새 문항 카드 표본 10장 (시범 60장 가운데 "실어도 됨" ${C.filter((c) => c.state === 'ok').length}장에서 무작위)

아직 게임에 싣지 않은 새 문제입니다. 힌트는 초성보다 먼저 나오는 글입니다.

${ok.map((c, i) => `### ${i + 1}. 정답: ${c.a} (${c.path} · 등급 ${c.grade})
- 질문: ${c.q}
- 힌트(초성 전): ${c.hint}
- 초성: ${cho(c.a)}
- 해설: ${c.exp}
- 인정 답: ${c.also.join(' · ') || '(없음)'}${c.before ? `\n- (한 번 고친 칸 — 고치기 전 ${Object.entries(c.before).map(([k, v]) => `${{ question: '질문', hint: '힌트', explain: '해설' }[k]}: ${v}`).join(' / ')})` : ''}`).join('\n\n')}
`); console.log(ok.map((c) => c.a).join(' / '));
