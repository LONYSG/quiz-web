// ★★★ R147 2부 — 관리 화면(admin/web) 빌드 → admin/dist/web · 게임 화면 묶음(client/dist)과 따로
//   색 · 글자 · 부품은 게임의 client/src/styles.css 를 그대로 가져온다(값을 손으로 다시 적지 않는다 — docs/31)
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export default defineConfig({
  root: HERE,
  base: '/',
  plugins: [react()],
  build: { outDir: path.join(HERE, '..', 'dist', 'web'), emptyOutDir: true, sourcemap: false, assetsInlineLimit: 0 },
  server: { fs: { allow: [path.join(HERE, '..', '..')] } },
});
