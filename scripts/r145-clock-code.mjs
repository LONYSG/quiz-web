// ★★★ R145 통일성 ② — 판 시계가 모든 게임에서 "같은 부품 · 같은 클래스"인지 코드로 센다(게임마다 베낀 CSS 가 남으면 실패)
//   node scripts/r145-clock-code.mjs [git 커밋 · 없으면 지금 작업 트리] [표 이름]  → tmp/r145/<이름>-code.md
//   ① 화면 코드(client/src/**/*.tsx)에서 남은 초를 그리는 자리: <PlayClock …> 인가 · 직접 <span …>{n}초 인가
//   ② CSS(client/src/styles.css): 시계 요소를 겨누는 규칙(.draw-left · .liar-left · .mg-left.mono · [data-*-left] · .mg-head .mg-left …)이 꼴(글자 · 색 · 바탕 · 둥글기 · 여백)을 바꾸는가
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const rev = process.argv[2] && process.argv[2] !== '-' ? process.argv[2] : null;
const name = process.argv[3] ?? (rev ? 'before' : 'after');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const read = (p) => (rev ? execFileSync('git', ['show', `${rev}:${p}`], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 }) : readFileSync(path.join(ROOT, p), 'utf8'));
const list = () => {
  if (rev) return execFileSync('git', ['ls-tree', '-r', '--name-only', rev, 'client/src'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter((f) => f.endsWith('.tsx'));
  const out = [];
  const walk = (d) => { for (const n of readdirSync(path.join(ROOT, d))) { const p = `${d}/${n}`; if (statSync(path.join(ROOT, p)).isDirectory()) walk(p); else if (p.endsWith('.tsx')) out.push(p); } };
  walk('client/src');
  return out;
};

// ① 남은 초를 그리는 자리
const sites = [];
for (const f of list()) {
  const src = read(f);
  const lines = src.split('\n');
  lines.forEach((l, i) => {
    if (f.endsWith('/PlayClock.tsx')) return; // 부품 자신
    if (/<PlayClock\b/.test(l)) sites.push({ f, line: i + 1, kind: 'PlayClock', text: l.trim().slice(-150) });
    // 직접 그린 숫자 시계: <span className=…(q-timer|draw-left|liar-left|mg-left)…> (넘김 점 NextDots · 퀴즈 "결과 확인 중" 글은 시계가 아님)
    else if (/<span className=\{?[`'"][^`'"]*(q-timer|draw-left|liar-left|mg-left)[^`'"]*[`'"]/.test(l) && !/dim">결과 확인/.test(l)) sites.push({ f, line: i + 1, kind: '직접 그림', text: l.trim().slice(-150) });
  });
}
// ② CSS
// 주석은 줄 수를 지키며 지운다(주석 속 글이 선택자로 읽히지 않게)
const css = read('client/src/styles.css').replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '));
const rules = [];
const re = /([^{}]+)\{([^{}]*)\}/g;
let m;
const CLOCK_SEL = /(\.draw-left|\.liar-left|\.mg-left\.mono|\.mg-head \.mg-left|\[data-(draw|liar|mg)-left\]|\[data-play-clock\])/;
const LOOK = /(^|;)\s*(font-size|font-weight|color|background|background-color|border-radius|padding|font-variant-numeric|animation)\s*:/;
while ((m = re.exec(css))) {
  const sel = m[1].trim().split('\n').filter((x) => !x.trim().startsWith('/*') && !x.trim().startsWith('*')).join(' ').replace(/\/\*[\s\S]*?\*\//g, '').trim();
  if (!CLOCK_SEL.test(sel)) continue;
  const body = m[2].replace(/\/\*[\s\S]*?\*\//g, '');
  if (!LOOK.test(body)) continue;
  const lineNo = css.slice(0, m.index).split('\n').length;
  rules.push({ line: lineNo, sel: sel.replace(/\s+/g, ' ').slice(0, 120), body: body.replace(/\s+/g, ' ').trim().slice(0, 120) });
}
const direct = sites.filter((s) => s.kind !== 'PlayClock');
const ok = direct.length === 0 && rules.length === 0;
const rows = [
  `R145 통일성 ② 코드(${rev ?? '작업 트리'}) — 시계 자리 ${sites.length} · PlayClock ${sites.length - direct.length} · 직접 그림 ${direct.length} · 시계만 겨눈 꼴 규칙 ${rules.length} → ${ok ? '통과' : '실패'}`,
  '',
  '| 파일:줄 | 그리는 법 | 코드 |',
  '|---|---|---|',
  ...sites.map((s) => `| ${s.f}:${s.line} | ${s.kind} | \`${s.text.replace(/\|/g, '\\|')}\` |`),
  '',
  '| styles.css 줄 | 선택자 | 꼴을 바꾸는 속성 |',
  '|---|---|---|',
  ...(rules.length ? rules.map((r) => `| ${r.line} | \`${r.sel.replace(/\|/g, '\\|')}\` | ${r.body.replace(/\|/g, '\\|')} |`) : ['| — | 없음 | |']),
];
mkdirSync(path.join(ROOT, 'tmp', 'r145'), { recursive: true });
writeFileSync(path.join(ROOT, 'tmp', 'r145', `${name}-code.md`), rows.join('\n') + '\n');
console.log(rows[0]);
process.exit(ok ? 0 : 1);
