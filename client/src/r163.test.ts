// ★★★ R163 1 — 움직임 줄이기(prefers-reduced-motion) · 사무실 테마의 "모든 애니메이션 1ms" 가
//   "보이다가 끝에 사라지는" 효과(끝 = 투명 0 · forwards)를 생기자마자 끝내 안 보이게 만들던 결함(찬종 12-20 이모티콘 칸)을 다시 막는다.
//   규칙: 끝이 투명 0 인 keyframes 를 1초 이상 forwards 로 쓰는 요소는 두 곳(움직임 줄이기 · 사무실) 모두에서 animation: none 이어야 한다.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(path.join(__dirname, 'styles.css'), 'utf8');

/** 끝 상태가 투명 0 인 keyframes 이름 */
function fadeOutKeyframes(): Set<string> {
  const out = new Set<string>();
  const re = /@keyframes\s+([\w-]+)\s*\{([\s\S]*?\})\s*\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(css))) {
    const ends = m[2]!.match(/(100%|to)[^{]*\{([^}]*)\}/g);
    const end = ends ? ends[ends.length - 1]! : '';
    if (/opacity:\s*0\s*;?\s*\}/.test(end) || /opacity:\s*0;/.test(end)) out.add(m[1]!);
  }
  return out;
}

/** 클래스 하나만인 선택자에 걸린, 1초 이상 · forwards 인 사라짐 효과 */
function longFadeSelectors(): Set<string> {
  const fades = fadeOutKeyframes();
  const out = new Set<string>();
  const re = /(^|\n)(\.[\w-]+)\s*\{([^}]*)\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(css))) {
    const decl = /animation:\s*([^;]+);/.exec(m[3]!);
    if (!decl) continue;
    for (const part of decl[1]!.split(',')) {
      const name = [...fades].find((f) => new RegExp(`\\b${f}\\b`).test(part));
      const dur = /(\d+(?:\.\d+)?)(ms|s)\b/.exec(part);
      const sec = dur ? Number(dur[1]) / (dur[2] === 'ms' ? 1000 : 1) : 0;
      if (name && sec >= 1 && /forwards|both/.test(part)) out.add(m[2]!);
    }
  }
  return out;
}

describe('R163 — 움직임 줄이기 · 사무실에서 사라짐 효과가 이모티콘을 지우지 않는다', () => {
  const sels = longFadeSelectors();
  it('찾는 법이 자리 이모티콘 · 큰 반응을 찾는다', () => {
    expect(sels.has('.seat-emoji-pop')).toBe(true);
    expect(sels.has('.special-float')).toBe(true);
  });
  it('움직임 줄이기 블록에서 animation: none', () => {
    const blocks = [...css.matchAll(/@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/g)].map((b) => b[1]!).join('\n');
    // 선택자 목록(쉼표 · 줄바꿈 섞임) 뒤 { … animation: none 또는 display: none }
    for (const s of sels) expect(new RegExp(`\\${s}[\\s,][^{]*\\{[^}]*(animation: none|display: none)`).test(blocks), s).toBe(true);
  });
  it('사무실 테마에서 animation: none', () => {
    for (const s of sels) expect(new RegExp(`\\[data-theme='office'\\] \\${s}[,\\s][^{]*\\{[^}]*(animation: none !important|display: none !important)`).test(css), s).toBe(true);
  });
});
