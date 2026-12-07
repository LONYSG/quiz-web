// =============================================================================
// ★★★ R146 B — 묻는 창(ConfirmModal) 18 곳의 [하는 일] 단추 꼴(tone)을 코드에서 읽는다 — node scripts/r146-confirm-code.mjs [커밋]
//   kind(검사 이름) · 파일 · 단추 글 · tone(없으면 calm = 보라) → 빨강/보라 둘 · 주황(warn) 0 이어야
// =============================================================================
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
const rev = process.argv[2] ?? null;
const list = execSync(rev ? `git ls-tree -r --name-only ${rev} client/src` : 'git ls-files client/src', { encoding: 'utf8' }).split('\n').filter((f) => f.endsWith('.tsx'));
const rows = ['| # | 파일 | kind | [하는 일] 단추 | tone | 색 |', '|---|---|---|---|---|---|'];
let i = 0, warn = 0;
for (const f of list) {
  const t = rev ? execSync(`git show ${rev}:${f}`, { encoding: 'utf8' }) : readFileSync(f, 'utf8');
  for (const m of t.matchAll(/<ConfirmModal\b/g)) {
    // 블록 = 다음 묻는 창 또는 1600 글자 앞까지에서 "actions" 배열 끝(]})까지 — 속의 <b … /> 같은 것에 걸리지 않게
    const rest = t.slice(m.index + 13, m.index + 1600);
    const end = rest.indexOf(']}');
    const b = rest.slice(0, end < 0 ? rest.length : end + 2);
    const kind = /kind=\{?["'`]?([^"'`}\s]+(?:\s*\?\s*'[^']*'\s*:\s*'[^']*')?)/.exec(b)?.[1] ?? '?';
    const acts = [...b.matchAll(/label:\s*([^,\n]+),[\s\S]*?(?:tone:\s*([^,\n}]+)|danger:\s*true|onClick)/g)].map((a) => ({ label: a[1].trim(), tone: a[2]?.trim() ?? (/danger:\s*true/.test(a[0]) ? "'danger'" : '(없음)') }));
    for (const a of acts.length ? acts : [{ label: '?', tone: '?' }]) {
      i += 1;
      if (/warn/.test(a.tone)) warn += 1;
      const col = /danger/.test(a.tone) ? '빨강' : /warn/.test(a.tone) ? '주황 ✗' : '보라';
      rows.push(`| ${i} | ${f.replace('client/src/', '')} | ${kind} | ${a.label.replace(/\|/g, '/')} | ${a.tone} | ${col} |`);
    }
  }
}
rows.unshift(`묻는 창 단추 꼴(${rev ?? '작업 트리'}) — 단추 ${i} · 주황(warn) ${warn}`, '');
console.log(rows.join('\n'));
