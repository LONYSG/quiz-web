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
  const was = document.documentElement.classList.contains('ui-mobile');
  document.documentElement.classList.toggle('ui-mobile', m);
  document.documentElement.classList.toggle('ui-pc', !m);
  document.documentElement.dataset.form = m ? 'phone' : 'pc';
  if (was !== m) window.dispatchEvent(new Event('qa:form'));
};
ui();
window.addEventListener('resize', ui);
// ★ R148 — 관리 페이지는 밝은 파스텔 한 테마뿐(찬종 12-10 "B 구성 + A 테마로 밝게") — 옛 저장값(qa.theme)은 보지 않는다
document.documentElement.dataset.theme = 'pastel';
// 알림만 하는 서비스 워커(화면을 캐시하지 않는다 — sw.js 에 fetch 가 없다)
if ('serviceWorker' in navigator && window.isSecureContext) {
  void navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
