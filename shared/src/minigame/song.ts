// =============================================================================
// ★★★ 노래 — 판정 · 볼륨 (노래 방식 song 이 쓴다 · server/src/song/mode.ts · server/src/socket/index.ts)
//
// ★★★ R141 (찬종 12-06 "안하는 게임들 때문에 시간 쓰지말고 걍 다 삭제") — 미니게임 노래 둘
//   (노래 맞히기 · 이 노래 몇 년도? — R084 · R092)을 지웠다. 남은 것 = 노래 방식이 같이 쓰던 판정(제목 · 가수 맵)과 볼륨 기본값.
//   자료(minigame_items game 'song' · data/minigame/song/)는 그대로.
// ★ 판정 = 제목(title · titleVariants · iTunes trackName) — 퀴즈와 같은 정규화(normalizeAnswer · flexCanon · 끝맺음).
//   가수를 치면 'artist'(점수 없음 — "가수 말고 제목을" 알림).
// ★ 이 파일은 순수 함수 · 상수만(서버 판정 · 화면 표시가 같이 쓴다).
// =============================================================================

import { buildTopicMatcher, matchTopic } from './topics.js';

/** 볼륨 기본(0~1 — 화면 설정 · 효과음 끔과 별개) */
/** ★★★ R138 I-1 (찬종 12-03 "기본 볼륨이 좀 크다") — 0.7 → 0.45 · 자기가 키운 값은 계정에(prefs.songVolume) */
export const SONG_VOLUME_DEFAULT = 0.45;

export type SongPart = 'title' | 'artist';

/** 판정에 필요한 것(항목 payload 에서) */
export interface SongCore {
  title: string;
  titleVariants?: readonly string[];
  artist: string;
  artistVariants?: readonly string[];
  itunes?: { trackName?: string; artistName?: string } | null;
}

/** 제목 · 가수 판정 맵 (열쇠 → 'title' | 'artist') — 제목이 앞선다(같은 열쇠면 제목) */
export function songMatcher(s: SongCore): Map<string, string> {
  const tv = [...(s.titleVariants ?? []), ...(s.itunes?.trackName ? [s.itunes.trackName] : [])];
  const av = [...(s.artistVariants ?? []), ...(s.itunes?.artistName ? [s.itunes.artistName] : [])];
  return buildTopicMatcher([
    { id: 'title', name: s.title, variants: tv },
    { id: 'artist', name: s.artist, variants: av },
  ], { dropFlexConflicts: false });
}

export function matchSong(matcher: ReadonlyMap<string, string>, raw: string): SongPart | null {
  const id = matchTopic(matcher, raw);
  return id === 'title' || id === 'artist' ? id : null;
}
