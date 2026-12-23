// =============================================================================
// ★★★ R175 (찬종 12-23 "배포 1시간 전부터 공지 띄워서 잠시 끊길수도 있다고 안내해") — 새벽 업데이트 공지
//   · 화면 위 얇은 띠 하나(꼴 = 끊김 띠 .reconnect-bar 와 같은 토큰) — 덮지 않고 **제 자리를 차지한다**: <html> 의 --ub(띠 높이)만큼 화면 틀들이 줄어든다(styles R175).
//     휴대폰 키보드가 떴거나 키보드 없이 낮은 화면(viewportFit)에서는 자리가 없어 띠를 숨긴다 — 문제 · 그림 · 입력이 먼저 · 알림(토스트)만
//   · 알림(토스트): 10분 전 · 1분 전 · 같이 하기 게임이 시작될 때와 진행 중인 방에 들어올 때(막지 않음) · 미뤄졌을 때
//   시각은 서버가 준 값 하나(site.update) — 글에 시각을 박지 않는다(shared updateBand · updateToast)
// =============================================================================
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import { UPDATE_POSTPONED, updateBand, updateToast, type SiteUpdate as Msg, type UpdatePlace } from '@quiz/shared';
import { useViewportFit } from './viewportFit.js';

/** 몇 분 전에 한 번씩 더 */
const REMIND_MIN = [10, 1] as const;

/** 혼자 하기 화면은 첫 화면 안에 있다 — 화면을 보고 가른다(띠는 아래 CSS :has 가 같은 기준으로) */
const placeNow = (inRoom: boolean): UpdatePlace => (inRoom ? 'room' : document.querySelector('.solo-play') ? 'solo' : 'home');

export default function SiteUpdate({
  socket,
  roomId,
  inGame,
  serverNow,
  notify,
}: {
  socket: Socket;
  roomId: string | null;
  /** 같이 하기 게임이 도는 중인가 */
  inGame: boolean;
  serverNow: () => number;
  notify: (message: string) => void;
}) {
  const [at, setAt] = useState<number | null>(null);
  const tell = useRef(notify);
  tell.current = notify;
  const room = useRef(false);
  room.current = roomId !== null;

  useEffect(() => {
    const on = (m: Msg) => {
      setAt(m.at);
      if (m.at === null && m.postponed) tell.current(UPDATE_POSTPONED);
    };
    socket.on('site.update', on);
    return () => {
      socket.off('site.update', on);
    };
  }, [socket]);

  useEffect(() => {
    if (at === null) return undefined;
    const ts = REMIND_MIN.flatMap((m) => {
      const wait = at - m * 60_000 - serverNow();
      return wait > 0 ? [window.setTimeout(() => tell.current(updateToast(at, placeNow(room.current), m)), wait)] : [];
    });
    return () => ts.forEach((t) => window.clearTimeout(t));
  }, [at, serverNow]);

  // 게임이 시작됐다 · 진행 중인 방에 들어왔다 · 게임 중에 공지가 켜졌다 — 셋 다 "공지가 있고 게임 안"이 되는 순간
  useEffect(() => {
    if (at === null || !inGame) return undefined;
    // 한 박자 뒤 — 방에 들어온 바로 그 그림에서는 App 의 "화면이 바뀌면 알림을 지운다"가 뒤에 돌아 이 알림까지 지웠다
    const t = window.setTimeout(() => tell.current(updateToast(at, 'room', null)), 0);
    return () => window.clearTimeout(t);
  }, [at, inGame, roomId]);

  const fit = useViewportFit();
  const band = at !== null && !fit.kbOpen && !fit.low;
  useLayoutEffect(() => {
    document.documentElement.classList.toggle('has-ub', band);
    window.dispatchEvent(new Event('resize')); // 방 맞춤(글자 · 채팅 줄)을 새 높이로 다시
    return () => document.documentElement.classList.remove('has-ub');
  }, [band]);
  if (at === null || !band) return null;
  return (
    <div className="update-band" role="status" data-update-band>
      {roomId !== null ? (
        <span>{updateBand(at, 'room')}</span>
      ) : (
        <>
          <span className="ub-home">{updateBand(at, 'home')}</span>
          <span className="ub-solo">{updateBand(at, 'solo')}</span>
        </>
      )}
    </div>
  );
}
