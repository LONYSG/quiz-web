#!/usr/bin/env node
// =============================================================================
// ★★ R160 — 사이트 아이콘(홈 화면 · 즐겨찾기 · 탭)을 뽑는다 — 찬종 안 B(2026-12-19)
//   node scripts/logo-icons.mjs   → client/public 의 아이콘 다섯을 전부 다시 만든다
//     · apple-touch-icon.png(180) · icon-192.png · icon-512.png ← docs/design/logo/icon-20261219/app-icon.svg
//         보라→분홍 번짐을 512 전체에 꽉 채운 네모(불투명 · 모서리는 기기가 깎는다) + 흰 테두리 + Q
//         읽히는 것은 가운데 지름 80% 원(maskable 안전 구역) 안 → manifest purpose "any maskable"
//     · favicon.svg · favicon-32.png ← docs/design/logo/icon-20261219/tab-icon.svg
//         지금 로고(바탕 투명)를 가운데에서 1.2배 · 안쪽 흰 테 22 — 16px 탭에서 로고가 칸에 닿게
//   ★ 앱 안의 로고(BrandLogo.tsx · docs/design/logo/quizdojang-logo.svg)와는 따로다 — 여기 그림만 바꾼다.
//   ★ admin/web 은 빌드 때 client/public 의 이 다섯을 그대로 복사한다(admin/web/vite.config.ts).
//   ★ png 는 이 PC 의 Chrome(headless --screenshot)으로 그린다.
//   ★ 그림을 바꾸면: 이 스크립트를 다시 돌리고 · client/index.html · 두 manifest · server/src/closedPage.ts 의 ?v= 꼬리를 새 날짜로(옛 그림 캐시 끊기).
//   (R110 의 옛 판은 공식 로고를 그대로 뽑았다 — 투명 바탕 · 로고가 칸의 74% 라 작아 보였다)
// =============================================================================
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'docs/design/logo/icon-20261219');
const OUT = path.join(ROOT, 'client/public');
const app = readFileSync(path.join(DIR, 'app-icon.svg'), 'utf8');
const tab = readFileSync(path.join(DIR, 'tab-icon.svg'), 'utf8');

const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', process.env.CHROME_PATH]
  .filter(Boolean)
  .find((p) => existsSync(p));
if (!CHROME) throw new Error('Chrome 을 못 찾았다(CHROME_PATH 로 알려 준다)');

writeFileSync(path.join(OUT, 'favicon.svg'), tab);
console.log(`[icon] client/public/favicon.svg ← tab-icon.svg`);
const tmp = mkdtempSync(path.join(os.tmpdir(), 'icon-'));
try {
  for (const [name, size, src, bg] of [
    ['favicon-32.png', 32, tab, 'transparent'],
    ['apple-touch-icon.png', 180, app, '#8a6bff'],
    ['icon-192.png', 192, app, '#8a6bff'],
    ['icon-512.png', 512, app, '#8a6bff'],
  ]) {
    const html = path.join(tmp, `${size}.html`);
    writeFileSync(html, `<!doctype html><html><body style="margin:0;background:${bg}">${src.replace('<svg ', `<svg width="${size}" height="${size}" style="display:block" `)}</body></html>`);
    const out = path.join(OUT, name);
    rmSync(out, { force: true });
    execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--default-background-color=00000000', `--window-size=${size},${size}`, `--screenshot=${out}`, `file:///${html.replace(/\\/g, '/')}`], { stdio: 'ignore' });
    if (!existsSync(out)) throw new Error(`${name} 를 못 만들었다`);
    console.log(`[icon] client/public/${name} (${size}px) ← ${src === app ? 'app-icon.svg' : 'tab-icon.svg'}`);
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
