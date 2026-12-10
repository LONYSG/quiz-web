// ★★★ R147 2부 — 관리 화면(admin.quizdojang.com) — docs/32
//   글꼴 · 색 · 부품 = 게임과 같은 파일(client/src/styles.css · Pretendard) · 관리 화면만의 배치는 admin.css(토큰만 씀 — 새 색 없음)
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import '../../../client/src/styles.css';
import './admin.css';
import App from './App.js';

// 게임과 같은 PC / 휴대폰 꼴 클래스(부품 크기 규칙이 이 클래스를 본다) · 테마(기본 파스텔 · 저장한 것)
const ui = () => {
  const m = window.innerWidth < 760;
  document.documentElement.classList.toggle('ui-mobile', m);
  document.documentElement.classList.toggle('ui-pc', !m);
  document.documentElement.dataset.form = m ? 'phone' : 'pc';
};
ui();
window.addEventListener('resize', ui);
try {
  const t = localStorage.getItem('qa.theme');
  if (t === 'night' || t === 'pastel') document.documentElement.dataset.theme = t;
  else document.documentElement.dataset.theme = 'pastel';
} catch {
  document.documentElement.dataset.theme = 'pastel';
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
