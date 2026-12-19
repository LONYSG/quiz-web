import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.js';
import { installAudioUnlock } from './sound.js';
import { initTheme } from './theme.js';
import { installPrefsSync } from './prefsSync.js';
import { installUiMode } from './uiMode.js';
import { installImeWatch } from './imeWatch.js';
import { installAltMenuGuard } from './chatFocus.js';
import { installViewportFit } from './viewportFit.js';
import { installChatFade } from './chatFade.js';
import { installNoCopy } from './noCopy.js';
import { installOffice } from './office.js';
import { installWindowMotion } from './windowMotion.js';
import { loadSiteInfo } from './site.js';
// ★★ R039 — Pretendard 를 우리 서버에서 낸다 (동적 서브셋 — 화면에 쓰인 글자 조각만 내려받는다)
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import './styles.css';

// ★ R033 — 첫 렌더 전에 테마를 붙인다 (기본 테마로 번쩍이는 것을 막는다)
initTheme();
// ★★ R050 — PC/모바일 판정(넓은 화면 + 키보드 환경만 PC) · 첫 렌더 전에 html 클래스를 붙인다 (D-232)
installUiMode();
installImeWatch(); // ★★★ R161 1-4 — 한/영 먹통 현장 기록
installAltMenuGuard(); // ★★★ R161 1-3 — Alt 를 떼어도 브라우저 메뉴로 초점이 가지 않게
// ★★★ R146 — 키보드 열림 · 낮은 화면(보이는 영역 맞춤 한 길 — 방 · 혼자 하기가 같이 씀)
installViewportFit();
// ★★★ R148 2부 ② — 채팅 기록 칸 맨 위 "위로 더 있다" 가림(모든 .chat-log 같은 부품)
installChatFade();
// ★★ R050 — 질문 · 힌트 복사 막기 (전체 선택으로 복사할 때도 그 부분만 뺀다)
installNoCopy();
// ★ 소리는 첫 클릭·키 입력 뒤부터 (브라우저 자동재생 정책)
installAudioUnlock();
// ★ R034 — 로그인한 동안 테마·소리를 계정에 저장한다
installPrefsSync();
// ★ R074 (D-322) — 사무실 모드: 소리 끄고 되돌리기 · 탭 제목 · 파비콘
installOffice();
// ★★★ R135 F-2 · F-7 — 자판 높이(--kb · 창이 자판 위에) · 창 닫힘 움직임 한 곳
installWindowMotion();
// ★★★ R109 (D-369) — 자리(공개 · 베타)를 먼저 읽고 그린다(공개 방에서 숨기는 방식 · 미니게임이 처음부터 안 보이게 · 4초 넘으면 그냥 그린다)
void loadSiteInfo().finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});
