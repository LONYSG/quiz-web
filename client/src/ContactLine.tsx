// =============================================================================
// ★★★ R139 1-H — 연락처 한 줄(찬종 12-04 "사이트 메인 화면 하단에 개발자의 메일이나 연락처 … 각종 제보나 어떠한 연락을 받을 수 있도록")
//   고름: 문의 메일 + 제보 · © 2026 퀴즈도장(약관 · 유튜브 · 출처 · GitHub 는 넣지 않는다 — docs/27 §5)
//   자리: PC = 공방 첫 화면 맨 아래 얇은 한 줄 · 휴대폰 = ☰ → 안내 창 맨 아래(첫 화면에는 없다) · 방 안 · 판 화면에는 없다
//   메일 = mailto 링크 + 누르면 주소를 복사하고 작은 알림(메일 앱이 없는 PC) · 제보 = 지금 있는 제보 창 · 줄 안 구분 = 간격(가운뎃점 없음)
// =============================================================================
import { useEffect, useState } from 'react';
import { useOpenBugReport } from './AppReport.js';

export const CONTACT_MAIL = 'quizdojang@gmail.com';

export default function ContactLine({ where }: { where: 'home' | 'info' }) {
  const openReport = useOpenBugReport();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return undefined;
    const t = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(t);
  }, [copied]);
  const copy = () => {
    const done = () => setCopied(true);
    try {
      if (navigator.clipboard?.writeText) void navigator.clipboard.writeText(CONTACT_MAIL).then(done, done);
      else done();
    } catch {
      done();
    }
  };
  return (
    <p className={`contact-line contact-${where}`} data-contact-line={where}>
      <span className="contact-mail-wrap">
        <a className="contact-mail" href={`mailto:${CONTACT_MAIL}`} data-contact-mail onClick={copy}>
          문의 {CONTACT_MAIL}
        </a>
        {copied && (
          <span className="contact-copied" role="status" data-contact-copied>
            주소를 복사했어요
          </span>
        )}
      </span>
      <button type="button" className="link-btn contact-report" data-contact-report onClick={openReport}>
        제보
      </button>
      <span className="contact-copy">© 2026 퀴즈도장</span>
    </p>
  );
}
