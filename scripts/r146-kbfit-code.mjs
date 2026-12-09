// =============================================================================
// ★★★ R146 통일성 ① — 키보드 · 낮은 화면 맞춤이 "게임마다 다른 길"이 아니라 한 길인가(코드로 센다)
//   node scripts/r146-kbfit-code.mjs [커밋(기본 작업 트리)] → 표를 stdout 에
//   센 것: ① 키보드 열림을 재서 <html class="kb-open"> 을 붙이는 곳(JS) ② 보이는 영역에 판을 묶는 틀 규칙(position fixed + top --vvt + height --vvh)
//          ③ 맞춤 틀을 쓰는 화면 · 단계(방 KB_FIT_STATES · 혼자 하기) ④ 문턱(비율 0.8 / 줄어든 px) ⑤ 게임마다 키보드 높이를 따로 재는 곳(visualViewport 를 읽는 화면 코드)
//   실패 = ① 이 둘 이상 · ② 가 화면 종류(방 · 혼자 하기)보다 많음 · ⑤ 가 맞춤 모듈 밖에서 늘어남
// =============================================================================
import { execSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

const rev = process.argv[2] ?? null;
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const files = () => {
  if (rev) return execSync(`git ls-tree -r --name-only ${rev} client/src`, { cwd: ROOT, encoding: 'utf8' }).split('\n').filter((f) => /\.(tsx?|css)$/.test(f) && !/\.test\./.test(f));
  const out = [];
  const walk = (d) => { for (const n of readdirSync(path.join(ROOT, d))) { const p = `${d}/${n}`; if (statSync(path.join(ROOT, p)).isDirectory()) walk(p); else if (/\.(tsx?|css)$/.test(n) && !/\.test\./.test(n)) out.push(p); } };
  walk('client/src');
  return out;
};
const read = (f) => (rev ? execSync(`git show ${rev}:${f}`, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }) : readFileSync(path.join(ROOT, f), 'utf8'));
const rows = [];
let kbMark = [], frames = [], vvRead = [], focusKb = [], states = '', solo = false, thr = [];
for (const f of files()) {
  const t = read(f);
  if (/classList\.toggle\('kb-open'/.test(t)) kbMark.push(f);
  if (f.endsWith('.css')) {
    // 틀 규칙: 같은 규칙 몸 안에 position: fixed · top: var(--vvt · height: var(--vvh
    for (const m of t.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const body = m[2];
      if (/position:\s*fixed/.test(body) && /top:\s*var\(--vvt/.test(body) && /height:\s*var\(--vvh/.test(body)) frames.push(`${f}: ${m[1].trim().replace(/\s+/g, ' ').slice(0, 80)}`);
    }
  } else {
    // 주석은 빼고(설명 글은 길이 아니다) 코드에서 visualViewport 를 읽는 곳
    const code = t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
    if (/visualViewport/.test(code) && !/viewportFit\.ts$|windowMotion\.ts$/.test(f)) vvRead.push(f);
    // ★★★ R147 E — 맞춤 모듈 밖에서 "입력칸에 초점 = 키보드"로 따로 판정하는 곳(옛 Lobby typing() — R075 · R135)
    if (/client\/src\/Lobby\.tsx$/.test(f) && /const typing = \(\) => \{[\s\S]{0,120}activeElement[\s\S]{0,120}tagName === 'INPUT'/.test(code)) focusKb.push(f);
    const ks = /KB_FIT_STATES = new Set\(\[([^\]]*)\]/.exec(t);
    if (ks) states = ks[1].replace(/'/g, '').replace(/\s+/g, ' ');
    if (/solo-fit/.test(t)) solo = true;
    for (const m of t.matchAll(/vv\.height < ([^\n;{)]+)/g)) thr.push(`${f}: vv.height < ${m[1].trim()}`);
  }
}
const ok1 = kbMark.length === 1;
const ok2 = frames.length <= 2;
const ok5 = vvRead.length === 0;
const ok6 = focusKb.length === 0;
rows.push(`R146 키보드 맞춤 코드(${rev ?? '작업 트리'})`, '');
rows.push('| 무엇 | 센 값 | 판정 |', '|---|---|---|');
rows.push(`| ① kb-open 을 붙이는 곳(JS) | ${kbMark.length} — ${kbMark.join(', ') || '없음'} | ${ok1 ? '한 곳' : '✗'} |`);
rows.push(`| ② 보이는 영역 틀 규칙(fixed + --vvt + --vvh) | ${frames.length} — ${frames.join(' / ')} | ${ok2 ? '화면 종류 수 이하' : '✗'} |`);
rows.push(`| ③ 맞춤을 쓰는 방 단계 | ${states || '없음'} | ${/MINIGAME/.test(states) ? '미니게임 포함' : '미니게임 없음'} |`);
rows.push(`| ③ 혼자 하기 맞춤(solo-fit) | ${solo ? '있음' : '없음'} | ${solo ? '○' : '✗ 길 없음'} |`);
rows.push(`| ④ 키보드 문턱 | ${thr.join(' / ') || '-'} | - |`);
rows.push(`| ⑤ 화면 코드가 visualViewport 를 따로 읽는 곳(맞춤 모듈 · 창 자판 높이 밖) | ${vvRead.length} — ${vvRead.join(', ') || '없음'} | ${ok5 ? '0' : '✗'} |`);
rows.push(`| ⑥ 방 맞춤(Lobby)이 키보드를 따로 판정하는 곳(초점 = 키보드 · R147 E) | ${focusKb.length} — ${focusKb.join(', ') || '없음'} | ${ok6 ? '0' : '✗'} |`);
rows.push('', `판정: ${ok1 && ok2 && ok5 && ok6 && solo && /MINIGAME/.test(states) ? '한 길' : '한 길 아님'}`);
console.log(rows.join('\n'));
