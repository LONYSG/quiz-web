// =============================================================================
// ★★ R127 E — 유튜브 채널 링크(찬종 2026-11-29 "웹 로그인 전 메인화면, 로그인 후 메인 화면에 유튜브 링크도 달아놔.
//   주소까지 써놓진 말고 유튜브 아이콘이랑 퀴즈도장 이라는 채널명만 써놓고 클릭하면 유튜브로 이동시키도록 해")
//   · 보이는 것 = 아이콘 + 채널 이름(주소 글자 없음) · 새 탭(하던 화면이 사라지지 않게) · 작고 얌전한 링크(옅은 글 토큰)
//   · 아이콘: lucide 1.54 에 유튜브 꼴이 없다 → 같은 굵기(2) · 같은 24 칸의 단색 재생 단추(currentColor — 우리 색)
//   · 주소 · 이름은 shared YOUTUBE_CHANNEL 한 곳(준비 중 한 장도 같은 값)
// =============================================================================

import { YOUTUBE_CHANNEL } from '@quiz/shared';

export function YoutubeIcon() {
  return (
    <svg className="yt-ic" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="5" width="20" height="14" rx="4" />
      <path d="m10 9 5 3-5 3z" fill="currentColor" />
    </svg>
  );
}

export default function YoutubeLink({ className = '' }: { className?: string }) {
  return (
    <a
      className={`yt-link${className ? ` ${className}` : ''}`}
      href={encodeURI(YOUTUBE_CHANNEL.url)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`유튜브 채널 ${YOUTUBE_CHANNEL.name}(새 창)`}
      data-yt-link
    >
      <YoutubeIcon />
      <span>{YOUTUBE_CHANNEL.name}</span>
    </a>
  );
}
