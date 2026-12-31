// ★★★ R181 — 솔로 그림왕의 낱말 · 정답 대조 · 글자 규칙(시험 화면 unit.mjs 를 옮김)
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildTopicMatcher, matchTopic } from '@quiz/shared';
import { hasLetters, tells } from './letters.js';
import { parseLetters, parseLook } from './judge.js';
import { allWords, checkWords, isAnswer, pickWord } from './words.js';

const W = (name: string) => allWords().find((w) => w.word === name)!;

describe('낱말 자료', () => {
  it('단계마다 있고 · 정답과 인정 답은 자기 낱말로 · 넓은 답은 틀림', () => {
    for (let s = 1; s <= 5; s += 1) expect(allWords().filter((w) => w.stage === s).length).toBeGreaterThanOrEqual(20);
    for (const w of allWords()) {
      for (const x of [w.word, ...w.ok, ` ${w.word}입니다 `]) expect([x, isAnswer(w, x)]).toEqual([x, true]);
      for (const x of ['동물', '물건', '사람', '음식', '운동', '탈것', `${w.word} 그림`]) expect([w.word, x, isAnswer(w, x)]).toEqual([w.word, x, false]);
    }
  });
  it.each([['거북이', '거북', true], ['열쇠', '키', true], ['사과나무', '나무', false], ['경찰차', '자동차', false], ['경찰차', '순찰차', true], ['나비', '곤충', false], ['이어달리기', '계주', true], ['탱크', '전차', true]])('%s ← %s = %s', (w, x, want) => expect(isAnswer(W(w), x)).toBe(want));
  it('캐치마인드의 판정(분야 한 벌)과 갈리는 답이 없다', () => {
    const dir = path.resolve('data/minigame/topics'), extra = new Map(allWords().map((w) => [w.id, w.ok]));
    const bad: string[] = [];
    for (const f of readdirSync(dir).filter((x) => /^draw-.*\.json$/.test(x))) {
      const items = (JSON.parse(readFileSync(path.join(dir, f), 'utf8')).items as { id: string; name: string; variants?: string[] }[]).map((i) => ({ ...i, variants: [...new Set([...(i.variants ?? []), ...(extra.get(i.id) ?? [])])] }));
      const m = buildTopicMatcher(items), mine = items.filter((i) => extra.has(i.id));
      for (const i of items) for (const x of [i.name, ...i.variants]) for (const k of mine) if ((matchTopic(m, x) === k.id) !== isAnswer(allWords().find((w) => w.id === k.id)!, x)) bad.push(`${k.name} ← ${x}`);
    }
    expect(bad).toEqual([]);
  });
  it('꼴이 틀린 자료는 받지 않는다', () => {
    for (const bad of [null, {}, { words: [] }, { words: [{ id: 'a', word: 'x', stage: 9, ok: [], en: [] }] }, { words: [...allWords(), allWords()[0]] }]) expect(() => checkWords(bad)).toThrow();
  });
  it('안 나온 것 · 덜 그려 본 것부터 · 다 나오면 오래된 것부터', () => {
    const one = allWords().filter((w) => w.stage === 1), used: string[] = [];
    for (let i = 0; i < one.length; i += 1) used.push(pickWord(1, used, new Map()).id);
    expect(new Set(used).size).toBe(one.length);
    const again = pickWord(1, used, new Map());
    expect(used.slice(0, Math.ceil(one.length / 2))).toContain(again.id);
    const seen = new Map(one.slice(1).map((w) => [w.id, 1]));
    expect(pickWord(1, [], seen).id).toBe(one[0]!.id);
  });
});

describe('읽은 글자', () => {
  it('둘째 물음을 물을 것인가', () => {
    for (const r of '출구|축구|STOP|OPEN|TAXI|KTX|ㅋㅋ|ㅠㅠ|하하|빵~|메가네|メガネ|ROLEX 아님|ㅅㄱ|ㅇㄴㅇ|BOX|FOX|27가 3812|A+ B|ㅇㅅ|VIP|30cm|OK|Zz쿨'.split('|')) for (const k of ['글자', '기호']) expect([r, k, hasLetters(r, k)]).toEqual([r, k, true]);
    for (const r of '|O X|OX|X X X|O X O X|Zzz|Z z z|?|?!|♥|♪|12 3 6 9|3:2|010-1234|+ - =|→|1234567|XII III VI|V V V|O|ㅇ|✓|30 20 10|☆'.split('|')) for (const k of ['글자', '기호']) expect([r, k, hasLetters(r, k)]).toEqual([r, k, false]);
    for (const r of ['H', 'A', 'A+', 'T', 'ㅅ', 'ㅅ ㅅ', 'A♥']) expect([r, hasLetters(r, '글자'), hasLetters(r, '기호')]).toEqual([r, true, false]);
  });
  it('답을 그대로 쓴 것은 정답 · 인정 답 · 영어 이름 · 초성과 같을 때만', () => {
    const t = (w: string, x: string) => tells(x, [W(w).word, ...W(w).ok], W(w).en);
    for (const [w, x, want] of [['햄버거', 'Burger!', true], ['아이스크림', 'icecream', true], ['열쇠', 'monkey', false], ['열쇠', '키', true], ['열쇠', 'ㅋ', false], ['버스', 'bus stop', false], ['윷놀이', 'ㅇㄴㅇ', true], ['우산', ' 우 산 ', true], ['우산', '우산 가게', false], ['경찰차', 'POLICE', false]] as const) expect([w, x, t(w, x)]).toEqual([w, x, want]);
  });
});

describe('AI 의 답 읽기', () => {
  it('정한 꼴만', () => {
    expect(parseLook('```json\n{"guess":["우산"," 양산 ","버섯","모자"],"read":"O \\"X\\"","kind":"기호"}\n```')).toEqual({ guess: ['우산', '양산', '버섯'], read: 'O X', kind: '기호' });
    expect(parseLook('{"guess":[],"read":"야옹","kind":"글자"}')).toEqual({ guess: [], read: '야옹', kind: '글자' });
    for (const bad of ['', '우산', '{"guess":"우산"}', '{"guess":[1,null]}', '[1]', '{"guess":["우산"']) expect(parseLook(bad)).toBeNull();
    expect(parseLook(JSON.stringify({ guess: ['가'], read: '글'.repeat(99), kind: '글자' }))!.read.length).toBe(30);
    expect(parseLetters('{"why":"소리","is":"꼼수"}')).toEqual({ is: '꼼수', why: '소리' });
    for (const bad of ['', '{"is":"통과"}', '꼼수']) expect(parseLetters(bad)).toBeNull();
  });
});
