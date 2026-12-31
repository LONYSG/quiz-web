// =============================================================================
// ★★★ R181 — 솔로 그림왕 화면 상태: 서버가 보내는 판의 모습(drawsolo.state) 하나가 정본이다. 화면은 그것만 그린다.
//   그림판 부품(DrawStage)은 같이 하기의 이벤트 이름(draw.*)으로 말한다 → 보낼 때만 drawsolo.* 로 바꾼다(받는 것은 서버가 같은 이름으로 보낸다).
// =============================================================================
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Socket } from 'socket.io-client';
import type { DrawSoloItem, DrawSoloMe, DrawSoloView } from '@quiz/shared';
import type { DrawStrokeView } from '../useRoom.js';
import { reportDevice } from '../AppReport.js';
import { isMobileUi } from '../uiMode.js';

export async function fetchDrawSoloMe(): Promise<DrawSoloMe | null> {
  try {
    const r = await fetch('/api/drawsolo/me', { credentials: 'same-origin', cache: 'no-store' });
    return r.ok ? ((await r.json()) as DrawSoloMe) : null;
  } catch {
    return null;
  }
}

export type SoloView = DrawSoloView<DrawStrokeView>;
export function useDrawSolo(socket: Socket, resume: boolean) {
  const [view, setView] = useState<SoloView | null>(null);
  /** 시작을 누르고 · 이어받기를 묻고 답을 기다리는 중 */
  const [waiting, setWaiting] = useState(resume);
  const [buying, setBuying] = useState(false);
  /** 마지막 제보의 결과 */
  const [reported, setReported] = useState<{ n: number; error: string | null } | null>(null);

  useEffect(() => {
    const onState = (v: SoloView) => {
      setView(v);
      setWaiting(false);
    };
    const onNone = () => {
      setView(null);
      setWaiting(false);
    };
    const onError = () => setWaiting(false);
    const onItem = () => setBuying(false);
    // 산 답이 끊긴 사이 사라졌어도 다시 살 수 있게
    const onConnect = () => setBuying(false);
    socket.on('drawsolo.state', onState);
    socket.on('drawsolo.none', onNone);
    socket.on('drawsolo.itemDone', onItem);
    socket.on('drawsolo.reported', setReported);
    socket.on('connect', onConnect);
    socket.on('error', onError);
    if (resume) socket.emit('drawsolo.sync', {});
    return () => {
      socket.off('drawsolo.state', onState);
      socket.off('drawsolo.none', onNone);
      socket.off('drawsolo.itemDone', onItem);
      socket.off('drawsolo.reported', setReported);
      socket.off('connect', onConnect);
      socket.off('error', onError);
    };
  }, [socket, resume]);

  /** 그림판이 쓰는 소켓 — draw.stroke 를 drawsolo.stroke 로 보낸다 */
  const board = useMemo(
    () => ({ on: socket.on.bind(socket), off: socket.off.bind(socket), emit: (ev: string, p: unknown) => socket.emit(ev.replace(/^draw\./, 'drawsolo.'), p) }) as unknown as Socket,
    [socket],
  );
  const send = useCallback((ev: string, p: object = {}) => socket.emit(`drawsolo.${ev}`, p), [socket]);
  return {
    view,
    waiting,
    buying,
    reported,
    board,
    start: () => {
      setWaiting(true);
      send('start');
    },
    item: (n: number, kind: DrawSoloItem) => {
      setBuying(true);
      send('item', { n, kind });
    },
    submit: (n: number, auto = false) => send('submit', { n, auto }),
    next: (n: number) => send('next', { n }),
    resume: () => send('resume'),
    quit: () => send('quit'),
    /** 끝 화면을 닫는다 */
    close: () => {
      send('close');
      setView(null);
    },
    report: (n: number, text: string) => {
      setReported(null);
      send('report', { n, text, device: reportDevice(isMobileUi()) });
    },
  };
}
