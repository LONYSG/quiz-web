// =============================================================================
// 일시정지 화면 (Phase 5 / R015)
//
// ★★★ D-030 교훈 — 화면에 아무 표시가 없으면 "멈췄다" 와 "고장났다" 가 구분되지 않는다.
//   ★★ 그래서 이 화면은 네 가지를 반드시 보여준다 —
//     (1) 왜 멈췄는가  (2) 누가 돌아왔는가  (3) 멈춘 남은 시간  (4) ★ 언제까지 안 돌아오면 방이 사라지는가
//
// ★★ 재개는 **방장만** 할 수 있다 (Q-30 확정). canResume 은 서버가 계산해 보낸다. 클라이언트가 유추하지 않는다.
//
// ★★★ R141 G (찬종 12-06 "복귀 기다리는 화면 너무 못생김 우리 다른 화면들 꾸민거처럼 다시 만들어봐") — 다시 짬(동작 · 권한 · 시간 규칙 그대로 · D-064):
//   옛: 살구색 카드 · 글 덩어리 여섯이 모두 왼쪽 맞춤 · 단추가 글 사이에 낌 · 카드가 화면 반.
//   새: 판 카드와 같은 자리 · 높이(판 화면에서 넘어올 때 틀이 안 튐) · 가운데 맞춤 · 좌우 대칭 ·
//     주인공 하나 = 방이 사라지기까지 남은 시간(크게 · 정수 초 "4:48") + 일시정지 아이콘 ·
//     그 아래 누가 돌아왔나 = 참여자 프로필 동그라미 줄(돌아온 사람 또렷 · 아직인 사람 흐림) · 멈춘 시점의 남은 시간은 작은 딱지 ·
//     글은 한 줄(방장에게만 한 줄 더) · 단추 [재개](주) [종료](보조 · 확인 창) 카드 아래 가운데 한 줄 · 방장이 아니면 그 자리에 "방장이 재개하면 이어져요".
// =============================================================================

import ConfirmModal from './ConfirmModal.js';
import { usePopup } from './popup.js';
import Icon from './Icon.js';
import Avatar from './Avatar.js';
import { Pause, Play, Square } from 'lucide-react';
import { useEffect, useLayoutEffect, useState } from 'react';
import type { Socket } from 'socket.io-client';
import type { PausedView, PlayerView } from './useRoom.js';

interface Props {
  socket: Socket;
  paused: PausedView;
  /** 서버 시각 추정치 */
  serverNow: () => number;
  /** ★ R141 — 누가 돌아왔나(connected) */
  players: PlayerView[];
  myAccountId: string;
  /** ★ R141 — 멈추기 전 판 카드 높이(같은 높이로 · 0 이면 제 높이) */
  cardH?: number;
}

export default function Paused({ socket, paused, serverNow, players, myAccountId, cardH = 0 }: Props) {
  /** ★ 방이 사라지기까지 남은 시간. 이것만 흐른다 */
  const [abandonInMs, setAbandonInMs] = useState(() => Math.max(0, paused.abandonAt - serverNow()));

  useEffect(() => {
    const id = setInterval(() => {
      setAbandonInMs(Math.max(0, paused.abandonAt - serverNow()));
    }, 500);
    return () => clearInterval(id);
  }, [paused.abandonAt, serverNow]);

  // ★ R035 — 일시정지 중에는 문제 카드를 그리지 않으므로 강제 종료(Alt+Q) 확인창을 여기서 연다
  const [confirmEnd, setConfirmEnd] = usePopup('host-end');
  useEffect(() => {
    const open = () => setConfirmEnd(true);
    window.addEventListener('qw:host-end', open);
    return () => window.removeEventListener('qw:host-end', open);
  }, [setConfirmEnd]);

  // ★ Q-83 — 정수 초로 표시한다(D-070)
  const abandonSec = Math.ceil(abandonInMs / 1000);
  const mm = Math.floor(abandonSec / 60);
  const ss = String(abandonSec % 60).padStart(2, '0');
  /** ★ 멈춘 시점의 남은 시간. **고정값이다.** 흐르지 않는다 */
  const frozenSec = Math.ceil(paused.remainingMs / 1000);
  const back = players.filter((p) => p.connected).length;
  // ★ R141 — 판 카드 높이를 받되 화면 전체 스크롤이 생기면 그만큼 덜 받는다(일시정지 때는 채팅 칸이 판 때보다 덜 줄어 1명 방 360×640 에서 4px 넘쳤다)
  const [minH, setMinH] = useState(cardH);
  useEffect(() => setMinH(cardH), [cardH]);
  useLayoutEffect(() => {
    if (minH <= 0) return;
    const se = document.scrollingElement ?? document.documentElement;
    const over = Math.ceil(se.scrollHeight - window.innerHeight);
    if (over > 0) setMinH((h) => Math.max(0, h - over));
  }, [minH]);

  return (
    <section className="card paused-card" data-paused data-returned={`${paused.returned}/${paused.total}`} style={minH > 0 ? { minHeight: minH } : undefined}>
      <div className={`paused-hero${abandonSec <= 60 ? ' soon' : ''}`} role="timer" aria-label={`방이 사라지기까지 ${mm > 0 ? `${mm}분 ` : ''}${abandonSec % 60}초`}>
        <span className="paused-ico" aria-hidden="true">
          <Icon icon={Pause} />
        </span>
        <span className="paused-time mono" data-paused-left={abandonSec}>
          {mm}:{ss}
        </span>
      </div>
      <p className="paused-cap">방이 사라지기까지</p>
      {/* ★ 왜 멈췄나(한 줄 · 정해진 문장) */}
      <p className="paused-what fixed-text">{abandonSec > 0 ? '모두 접속이 끊겨 게임이 멈췄어요' : '곧 방이 사라져요'}</p>
      {/* ★ 누가 돌아왔나 — 돌아온 사람 또렷 · 아직인 사람 흐림 · 멈춘 시점의 남은 시간 딱지 */}
      <ul className="paused-people" data-paused-people={`${back}/${players.length}`} aria-label={`${players.length}명 중 ${back}명 돌아옴`}>
        {players.map((p) => (
          <li key={p.accountId} className={p.connected ? 'on' : 'off'} title={`${p.nickname}${p.connected ? '' : ' (아직)'}`} data-me={p.accountId === myAccountId ? '1' : undefined}>
            <Avatar nickname={p.nickname} colorIndex={p.colorIndex} accountId={p.accountId} avatarV={p.avatarV ?? null} />
          </li>
        ))}
      </ul>
      <p className="paused-chip-row">
        <span className="badge paused-chip mono" data-paused-frozen={frozenSec}>
          남은 시간 {frozenSec}초에서 멈춤
        </span>
      </p>
      {/* ★ 단추 자리 하나 — 방장 = [재개] [종료] · 아니면 같은 자리 한 줄 */}
      {paused.canResume ? (
        <>
          <div className="paused-actions">
            <button type="button" className="primary" data-paused-resume onClick={() => socket.emit('game.resume', {})}>
              <Icon icon={Play} /> 재개
            </button>
            {/* ★★ R043 — 일시정지 중 강제 종료 — 확인 창을 거친다 */}
            <button type="button" className="ghost" data-paused-end onClick={() => setConfirmEnd(true)}>
              <Icon icon={Square} /> 종료
            </button>
          </div>
          <p className="paused-note fixed-text">돌아오면 재개를 눌러 주세요</p>
        </>
      ) : (
        <p className="paused-actions paused-wait fixed-text" data-paused-wait>
          방장이 재개하면 이어져요
        </p>
      )}
      {confirmEnd && (
        <ConfirmModal
          kind="host-end"
          title="게임을 끝낼까요?"
          actions={[
            {
              label: '끝내기',
              danger: true,
              onClick: () => {
                socket.emit('host.forceEnd', {});
                setConfirmEnd(false);
              },
            },
          ]}
          onCancel={() => setConfirmEnd(false)}
        />
      )}
    </section>
  );
}
