// =============================================================================
// ★★★ 미니게임 4차 화면 (R054 · D-244) — 연타 10초 (풍선 불기는 ★★★ R138 M 에서 블랙잭으로 — Blackjack.tsx)
//
// ★ 연타: 10초 동안 Space · 탭 횟수 — 자동 반복(e.repeat)은 버리고 keyup 뒤에만 다시 센다(D-228 꼴).
// =============================================================================

import { useEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import { sfx } from '../sound.js';
import type { MinigameView } from '../useRoom.js';
import { useFrameNow, usePlayT0 } from './playClock.js';
import { typingTarget } from '../reportGuard.js';

interface Props {
  socket: Socket;
  view: MinigameView;
  serverNow: () => number;
  mobile: boolean;
}

function Bar({ view, t0, now }: { view: MinigameView; t0: number | null; now: number }) {
  const playMs = view.round?.playMs ?? 10000;
  const left = t0 !== null ? Math.max(0, 1 - (now - t0) / playMs) : 1;
  return (
    <div className="circle-bar" aria-hidden="true">
      <span style={{ width: `${left * 100}%` }} />
    </div>
  );
}

// ── 연타 10초
export function TapRush({ socket, view, serverNow, mobile }: Props) {
  const playing = view.phase === 'play';
  const canPlay = playing && !view.spectating;
  const { key, t0 } = usePlayT0(view, serverNow);
  const now = useFrameNow(playing);
  const playMs = view.round?.playMs ?? 10000;
  const over = t0 !== null && now - t0 >= playMs;
  const [count, setCount] = useState<{ key: string; n: number } | null>(null);
  const n = count?.key === key ? count.n : 0;
  const nRef = useRef(n);
  nRef.current = n;
  const held = useRef(false);
  const sentRef = useRef<{ key: string; n: number; final: boolean } | null>(null);

  const tap = () => {
    if (!canPlay || over || t0 === null) return;
    setCount({ key, n: nRef.current + 1 });
  };
  // 0.25초마다 지금 횟수(임시) · 끝나면 확정
  useEffect(() => {
    if (!canPlay) return undefined;
    const iv = window.setInterval(() => {
      const s = sentRef.current;
      const fin = t0 !== null && performance.now() - t0 >= playMs;
      if (s?.key === key && s.final) return;
      if (s?.key === key && s.n === nRef.current && !fin) return;
      sentRef.current = { key, n: nRef.current, final: fin };
      socket.emit('minigame.submit', { token: view.token, roundIndex: view.roundIndex, input: { count: nRef.current, elapsedMs: t0 !== null ? Math.round(performance.now() - t0) : null, final: fin } });
    }, 250);
    return () => window.clearInterval(iv);
  }, [canPlay, key, playMs, socket, t0, view.token, view.roundIndex]);
  useEffect(() => {
    if (!canPlay) return undefined;
    const onDown = (e: KeyboardEvent) => {
      if (typingTarget(e)) return;
      if (e.key !== ' ' && e.code !== 'Space' && e.key !== 'Enter') return;
      e.preventDefault();
      e.stopPropagation();
      // ★ 꾹 누름(자동 반복)은 버린다 — 떼야 다시 센다
      if (e.repeat || held.current) return;
      held.current = true;
      tap();
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.key !== ' ' && e.code !== 'Space' && e.key !== 'Enter') return;
      held.current = false;
    };
    window.addEventListener('keydown', onDown, true);
    window.addEventListener('keyup', onUp, true);
    return () => {
      window.removeEventListener('keydown', onDown, true);
      window.removeEventListener('keyup', onUp, true);
    };
  });
  return (
    <div className="quiz-stage tap-stage">
      <Bar view={view} t0={t0} now={now} />
      <p className="tap-count mono" data-count={n}>
        {n}
      </p>
      <button
        type="button"
        className="tap-btn"
        disabled={!canPlay || over}
        onPointerDown={(e) => {
          e.preventDefault();
          tap();
        }}
      >
        {over ? '끝!' : mobile ? '톡톡톡!' : 'Space 연타!'}
      </button>
      <p className="quiz-num-help dim">{view.spectating ? '구경 중이에요' : over ? `${n}번!` : ''}</p>
    </div>
  );
}
