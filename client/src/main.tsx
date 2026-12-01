import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.js';
import { installAudioUnlock } from './sound.js';
import { initTheme } from './theme.js';
import { installPrefsSync } from './prefsSync.js';
import { installUiMode } from './uiMode.js';
import { installNoCopy } from './noCopy.js';
import { installOffice } from './office.js';
import { installWindowMotion } from './windowMotion.js';
import { setShowHiddenMinigames } from '@quiz/shared';
import { loadSiteInfo } from './site.js';
// ★★ R039 — Pretendard 를 우리 서버에서 낸다 (동적 서브셋 — 화면에 쓰인 글자 조각만 내려받는다)
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import './styles.css';

// ★ R033 — 첫 렌더 전에 테마를 붙인다 (기본 테마로 번쩍이는 것을 막는다)
initTheme();
// ★★ R050 — PC/모바일 판정(넓은 화면 + 키보드 환경만 PC) · 첫 렌더 전에 html 클래스를 붙인다 (D-232)
installUiMode();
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
// ★ R087 (D-344) — 숨긴 미니게임(빙고 · 이 노래 몇 년도 · 객관식)은 목록에 없다 · 검사(ui-check)만 이 스위치로 보이게 한다
(window as unknown as { __qwShowHidden?: (on: boolean) => void }).__qwShowHidden = setShowHiddenMinigames;

// ★★★ R109 (D-369) — 자리(공개 · 베타)를 먼저 읽고 그린다(공개 방에서 숨기는 방식 · 미니게임이 처음부터 안 보이게 · 4초 넘으면 그냥 그린다)
void loadSiteInfo().finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});
