// =============================================================================
// ★★★ R143 E (찬종 12-06 · docs/27 §1) — 휴대폰 가로 = "세로로 돌려 주세요" 화면
//   화면 가득 안내(로고 + 돌리는 휴대폰 그림 + 한 줄). **게임 연결 · 진행은 그대로**(뒤 화면은 그려진 채 숨김 — 소켓 · 시간 · 소리 · 알림 그대로).
//   안내가 떠 있는 동안 입력은 막힌다(받아들임 · 12-06). 세로로 돌리면 바로 원래 화면(판 크기는 resize 로 다시 잰다).
//   판정 = uiMode.ts detectForm 'phone-land' → <html class="phone-land"> · 이 창은 #root 밖(body)에 붙어 #root 를 숨겨도 보인다.
// =============================================================================
import { createPortal } from 'react-dom';
import { Smartphone } from 'lucide-react';
import BrandLogo from './BrandLogo.js';
import Icon from './Icon.js';
import { useFormFactor } from './uiMode.js';

export default function RotateAsk() {
  const form = useFormFactor();
  if (form !== 'phone-land' || typeof document === 'undefined') return null;
  return createPortal(
    <div className="rotate-ask" data-rotate-ask role="alert">
      <BrandLogo size={56} className="rotate-ask-logo" />
      <span className="rotate-ask-phone" aria-hidden="true">
        <Icon icon={Smartphone} />
      </span>
      <p className="rotate-ask-text">휴대폰은 세로로 즐겨 주세요</p>
    </div>,
    document.body,
  );
}
