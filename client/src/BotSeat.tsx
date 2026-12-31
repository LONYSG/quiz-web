// =============================================================================
// ★★★ R178 — 봇 자리(도담): 참여자 칸 · 참여자 창의 줄 · 부르기 단추 · 내보내기 묻는 창
//   사람 칸(Seat · PeoplePanel)과 같은 틀 · 같은 클래스 — 이름 옆에 늘 "AI" 딱지(닉네임이 "도담"인 사람과 가른다).
//   부르기 단추는 서버가 "넣을 수 있는 방장"이라고 알려 준 사람에게만 그린다(그 밖의 사람 · 꺼짐 = 아무것도 없음).
// =============================================================================

import { BOT_CALL, BOT_ID, BOT_NAME, BOT_TAG, type BotSeatView } from '@quiz/shared';
import { Bot } from 'lucide-react';
import type { Socket } from 'socket.io-client';
import Avatar from './Avatar.js';
import ConfirmModal from './ConfirmModal.js';
import FitText from './FitText.js';
import Icon from './Icon.js';
import type { PlayerView } from './useRoom.js';

const CALL_LABEL = `${BOT_NAME} 부르기`;

/** ★ R179 — 그림 · 정답 알림 · 투표가 사람과 같은 길로 이름 · 색을 찾게(누를 수 있는 사람 명단에는 넣지 않는다) */
export const botAsPlayer = (bot: BotSeatView): PlayerView => ({ accountId: BOT_ID, nickname: bot.name, colorIndex: bot.colorIndex, joinOrder: bot.joinOrder, avatarV: null, connected: true, score: 0, isHost: false }) as unknown as PlayerView;

export function BotBadge({ className = '' }: { className?: string }) {
  return (
    <span className={`badge guest-badge ${className}`.trim()} data-bot-badge title="AI 친구">
      {BOT_TAG}
    </span>
  );
}

/** PC 참여자 칸 — onPick 이 있으면(방장 · 로비) 눌러 내보낸다 */
export function BotSeat({ bot, onPick, note = false }: { bot: BotSeatView; onPick?: () => void; /** 로비에서만 — 사람 칸의 둘째 줄 자리 */ note?: boolean }) {
  return (
    <div
      className={onPick ? 'seat-card pickable' : 'seat-card'}
      data-bot-seat
      {...(onPick
        ? {
            role: 'button',
            tabIndex: 0,
            title: `${bot.name} 내보내기`,
            onClick: onPick,
            onKeyDown: (e: React.KeyboardEvent) => {
              if (e.key !== 'Enter' && e.key !== ' ') return;
              e.preventDefault();
              onPick();
            },
          }
        : {})}
    >
      <div className="seat-top">
        <Avatar nickname={bot.name} colorIndex={bot.colorIndex} />
        <FitText text={bot.name} className="nick seat-nick" style={{ color: `var(--p${bot.colorIndex})` }} minPx={14} />
        <BotBadge />
      </div>
      {note && <span className="seat-rate dim">같이 그리고 맞혀요</span>}
    </div>
  );
}

/** PC — 첫 빈 칸에 들어가는 부르기 단추 */
export function BotCallSeat({ onCall }: { onCall: () => void }) {
  return (
    <button type="button" className="seat-card bot-call-seat" data-bot-call onClick={onCall}>
      <Icon icon={Bot} /> {CALL_LABEL}
    </button>
  );
}

/** 휴대폰 참여자 창의 줄(사람 줄과 같은 꼴) */
export function BotRow({ bot, onPick }: { bot: BotSeatView; onPick?: () => void }) {
  const body = (
    <>
      <Avatar nickname={bot.name} colorIndex={bot.colorIndex} />
      <span className="people-name">
        <FitText text={bot.name} className="nick" style={{ color: `var(--p${bot.colorIndex})` }} minPx={12} />
        <span className="people-badges">
          <BotBadge />
        </span>
      </span>
      <span className="people-rate" />
    </>
  );
  return (
    <li data-bot-seat>
      {onPick ? (
        <button type="button" className="people-row pickable" aria-label={`${bot.name} 내보내기`} onClick={onPick}>
          {body}
        </button>
      ) : (
        <div className="people-row">{body}</div>
      )}
    </li>
  );
}

/** 휴대폰 참여자 창 맨 아래 부르기 단추 */
export function BotCallRow({ onCall }: { onCall: () => void }) {
  return (
    <button type="button" className="ghost bot-call-row" data-bot-call onClick={onCall}>
      <Icon icon={Bot} /> {CALL_LABEL}
    </button>
  );
}

export function BotOutConfirm({ socket, onClose }: { socket: Socket; onClose: () => void }) {
  return (
    <ConfirmModal
      kind="bot-out"
      title={`${BOT_CALL}을 내보낼까요?`}
      actions={[
        {
          label: '내보내기',
          tone: 'danger',
          onClick: () => {
            socket.emit('room.botRemove', {});
            onClose();
          },
        },
      ]}
      onCancel={onClose}
    />
  );
}
