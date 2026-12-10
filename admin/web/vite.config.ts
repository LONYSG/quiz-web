// ★★★ R147 2부 — 관리 화면(admin/web) 빌드 → admin/dist/web · 게임 화면 묶음(client/dist)과 따로
//   색 · 글자 · 부품은 게임의 client/src/styles.css 를 그대로 가져온다(값을 손으로 다시 적지 않는다 — docs/31)
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { copyFileSync, mkdirSync } from 'node:fs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export default defineConfig({
  root: HERE,
  base: '/',
  plugins: [
    react(),
    // R148 — 홈 화면 아이콘 · 알림 아이콘 = 공식 로고(게임 client/public 의 같은 파일을 복사 — 그림을 두 벌 두지 않는다)
    {
      name: 'qa-icons',
      apply: 'build',
      closeBundle() {
        const out = path.join(HERE, '..', 'dist', 'web');
        mkdirSync(out, { recursive: true });
        for (const f of ['icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'favicon-32.png', 'favicon.svg']) copyFileSync(path.join(HERE, '..', '..', 'client', 'public', f), path.join(out, f));
      },
    },
  ],
  build: { outDir: path.join(HERE, '..', 'dist', 'web'), emptyOutDir: true, sourcemap: false, assetsInlineLimit: 0 },
  server: { fs: { allow: [path.join(HERE, '..', '..')] } },
});
