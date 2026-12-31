// =============================================================================
// ★★★ R181 — 솔로 그림왕의 낱말(data/minigame/drawsolo/words.json) · 정답 대조 · 다음 낱말 고르기
//   대조는 게임의 것 그대로(shared matchTopic — 정확한 판정). 문장 속에 정답이 들었는지 보는 넓은 판정(drawMentions)은 쓰지 않는다 → "동물" · "강아지 그림" 은 틀림.
// =============================================================================

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DRAW_SOLO_STAGES, buildTopicMatcher, matchTopic } from '@quiz/shared';

export interface Word {
  id: string;
  stage: number;
  word: string;
  /** 인정 답(word 말고) */
  ok: string[];
  /** 영어 이름 — 그림에 써 넣었는지 볼 때만 */
  en: string[];
}
const FILE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../data/minigame/drawsolo/words.json');

export function checkWords(raw: unknown): Word[] {
  const list = (raw as { words?: unknown } | null)?.words;
  if (!Array.isArray(list)) throw new Error('낱말 자료의 꼴이 아님');
  const strs = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string' && x.trim());
  const ids = new Set<string>();
  for (const w of list as Word[]) {
    if (typeof w?.id !== 'string' || !w.id || ids.has(w.id)) throw new Error(`낱말 번호가 없거나 겹침 ${w?.id}`);
    if (typeof w.word !== 'string' || !w.word || !Number.isInteger(w.stage) || w.stage < 1 || w.stage > DRAW_SOLO_STAGES || !strs(w.ok) || !strs(w.en)) throw new Error(`낱말 자료가 틀림 ${w.id}`);
    ids.add(w.id);
  }
  for (let s = 1; s <= DRAW_SOLO_STAGES; s += 1) if (!(list as Word[]).some((w) => w.stage === s)) throw new Error(`${s}단계 낱말이 없음`);
  return list as Word[];
}

let cache: { words: Word[]; byId: Map<string, Word>; matcher: Map<string, string> } | null = null;
function store() {
  if (cache) return cache;
  const words = checkWords(JSON.parse(readFileSync(FILE, 'utf8')));
  cache = { words, byId: new Map(words.map((w) => [w.id, w])), matcher: buildTopicMatcher(words.map((w) => ({ id: w.id, name: w.word, variants: w.ok }))) };
  return cache;
}
export const allWords = (): readonly Word[] => store().words;
export const wordById = (id: string): Word | undefined => store().byId.get(id);
export const isAnswer = (w: Word, text: string): boolean => matchTopic(store().matcher, text) === w.id;

/** 이 단계에서 이 판에 안 나온 것 가운데 가장 적게 그려 본 것들에서 하나. 다 나왔으면 가장 오래된 것부터 다시 */
export function pickWord(stage: number, used: readonly string[], seen: ReadonlyMap<string, number>, rnd: () => number = Math.random): Word {
  const all = allWords().filter((w) => w.stage === stage);
  let list = all.filter((w) => !used.includes(w.id));
  if (!list.length) {
    const recent = used.filter((id) => all.some((w) => w.id === id)).slice(-Math.floor(all.length / 2));
    list = all.filter((w) => !recent.includes(w.id));
  }
  if (!list.length) list = all;
  const n = (w: Word): number => seen.get(w.id) ?? 0;
  const low = Math.min(...list.map(n));
  list = list.filter((w) => n(w) === low);
  return list[Math.floor(rnd() * list.length)]!;
}
