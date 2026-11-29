// =============================================================================
// ★★★ R128 (찬종 2026-11-29 밤) — 유튜브 기출 화면 조각 세 개(같이 하기 · 혼자 하기가 같이 쓴다)
//
//   VideoBadge — 문제 카드 머리 줄(분류 · 등급 점 옆)의 작은 딱지 "유튜브 기출 ×2"
//     · 빨간 톤(--yt 토큰 · 옅은 바탕 + 빨간 글/테두리 — 채운 덩어리 아님 · 깜빡이지 않음) · 다른 딱지와 같은 크기 · 같은 꼴
//     · 모바일 좁은 머리 줄은 한 줄 고정 — "유튜브" 글을 빼고 아이콘 + "기출 ×2"(딱지는 줄지 않고 분류 딱지가 먼저 "…")
//     · 답을 알려 주지 않는다(영상 제목 · 링크는 정답이 나온 뒤에만 — VideoLine)
//   VideoLine — 정답 공개 · 해설 끝의 한 줄: 유튜브 아이콘 + 영상 제목 앞부분(날짜는 작게) → 새 탭 · 그 문제가 시작되는 시각
//     · 주소 글자는 화면에 쓰지 않는다 · rel="noopener noreferrer" · compact = 끝 화면 틀린 문제 옆 작은 아이콘 링크
//   VideoBurst — 기출 문제를 맞혔을 때 빨간 톤 연출(있는 꽃가루 · 터짐을 바탕으로 색 · 입자 수 · 길이만 키움 · 1초 안팎)
//     · prefers-reduced-motion 이면 색만(움직임 없음 — CSS) · 글 · 해설을 가리지 않는다(pointer-events 없음 · 카드 위 가장자리)
// =============================================================================

import { videoTitleParts, type VideoReveal } from '@quiz/shared';
import { YoutubeIcon } from './YoutubeLink.js';

export function VideoBadge({ compact = false }: { compact?: boolean }) {
  return (
    <span className={`badge yt-badge${compact ? ' compact' : ''}`} data-yt-badge aria-label="유튜브 기출 2배" title="유튜브 '오늘의 상식'에 나온 문제예요. 맞히면 2배!">
      <YoutubeIcon />
      <span className="yt-badge-word">유튜브 </span>
      <span className="yt-badge-short">기출</span>
      <b className="yt-x2 mono">×2</b>
    </span>
  );
}

export function VideoLine({ video, onOpen, compact = false }: { video: VideoReveal | null | undefined; onOpen?: () => void; compact?: boolean }) {
  if (!video) return null;
  const { head, tail } = videoTitleParts(video.title);
  if (compact) {
    return (
      <a
        className="yt-mini"
        href={video.url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`유튜브 영상 「${head}」에서 보기(새 창)`}
        title={`${head}${tail ? ` ${tail}` : ''}`}
        data-yt-video={video.no}
        data-yt-t={video.t}
        onClick={onOpen}
      >
        <YoutubeIcon />
      </a>
    );
  }
  return (
    <a
      className="yt-line"
      href={video.url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`유튜브 영상 「${head}」 이 문제 장면부터 보기(새 창)`}
      data-yt-video={video.no}
      data-yt-t={video.t}
      onClick={onOpen}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <YoutubeIcon />
      <span className="yt-line-title">{head}</span>
      {tail && <small className="yt-line-date">{tail}</small>}
    </a>
  );
}

/** 기출 맞힘 연출 — 빨간 꽃가루(보통 14 → 22) + 가장자리 빛 한 번 + "+2P" */
export function VideoBurst({ label = '+2P' }: { label?: string | null }) {
  const colors = ['var(--yt)', 'var(--yt-2)', '#ffffff', 'var(--yt)', 'var(--warn)'];
  return (
    <div className="yt-burst" aria-hidden="true" data-yt-burst>
      <div className="yt-glow" />
      <div className="confetti yt-confetti">
        {Array.from({ length: 22 }, (_, i) => (
          <i
            key={i}
            style={{
              left: `${(i * 29 + 7) % 100}%`,
              background: colors[i % colors.length],
              animationDelay: `${(i % 8) * 55}ms`,
            }}
          />
        ))}
      </div>
      {label && <b className="yt-burst-pts mono">{label}</b>}
    </div>
  );
}
