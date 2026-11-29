// =============================================================================
// ★★★ R128 (찬종 2026-11-29 밤) — 유튜브 기출: 서버 · 화면이 같이 쓰는 꼴과 값
//
//   문제가 나가는 동안: video = { badge: true } 만(영상 번호 · 제목은 보내지 않는다 — 제목이 정답을 흘릴 수 있다)
//   정답 공개 · 해설 때: video = { no, title, date, url, t } — url 은 그 문제가 시작되는 시각으로(https://youtu.be/<id>?t=<초>)
//   기출 문제를 맞히면: 포인트 2배(보통 1P → 2P · 같이 하기 · 혼자 하기) · 같이 하기 판 점수도 2배(1점 → 2점)
// =============================================================================

export interface VideoBadge {
  badge: true;
}

export interface VideoReveal {
  /** 영상 고유 번호(videos.id) */
  no: number;
  /** 유튜브 제목(예 "전쟁 덕분에 안 쓰러진 탑? | 오늘의 상식 26.11.24") */
  title: string;
  /** YYYY-MM-DD 또는 null */
  date: string | null;
  /** 그 문제가 시작되는 시각으로 가는 주소 */
  url: string;
  /** 그 문제가 시작되는 때(초 · 정수) */
  t: number;
}

/** 같이 하기 판 점수 배수(기출 문제를 맞히면 1점 → 2점) */
export const VIDEO_SCORE_MULT = 2;
/** 기출 문제를 맞히면 받는 포인트(보통 1P 의 2배) */
export const VIDEO_POINTS = 2;

/** 제목을 앞부분(이야기) · 뒷부분(" | 오늘의 상식 YY.MM.DD")으로 — 화면은 뒷부분을 작게 */
export function videoTitleParts(title: string): { head: string; tail: string | null } {
  const i = title.lastIndexOf(' | ');
  if (i <= 0) return { head: title, tail: null };
  return { head: title.slice(0, i).trim(), tail: title.slice(i + 3).trim() || null };
}
