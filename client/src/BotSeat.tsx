// =============================================================================
// ★★★ R178 — 봇 자리(도담): 참여자 칸 · 참여자 창의 줄 · 부르기 단추 · 내보내기 묻는 창
//   사람 칸(Seat · PeoplePanel)과 같은 틀 · 같은 클래스 — 이름 옆에 늘 "AI" 딱지(닉네임이 "도담"인 사람과 가른다).
//   부르기 단추는 서버가 "넣을 수 있는 방장"이라고 알려 준 사람에게만 그린다(그 밖의 사람 · 꺼짐 = 아무것도 없음).
// =============================================================================

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BOT_CALL, BOT_ID, BOT_NAME, BOT_ORDER_EXAMPLES, BOT_ORDER_MAX, BOT_TAG, botCost, type BotOrder, type BotRoomView, type BotSeatView } from '@quiz/shared';
import { Bot } from 'lucide-react';
import type { Socket } from 'socket.io-client';
import Avatar from './Avatar.js';
import ConfirmModal from './ConfirmModal.js';
import FitText from './FitText.js';
import Icon from './Icon.js';
import PopupClose from './PopupClose.js';
import type { PlayerView } from './useRoom.js';

const CALL_LABEL = `${BOT_NAME} 부르기`;

/** ★ R180 — 지금 설정으로 한 게임을 시작하면 드는 값(방장에게만 온다 · 무료면 null) */
export function botPriceText(view: BotRoomView | null | undefined, rounds: number | undefined, unit = '문제'): string | null {
  if (!view?.price || !rounds) return null;
  const p = botCost(view.price, { questions: rounds, order: Boolean(view.order?.on && view.order.text) });
  return p > 0 ? `${rounds}${unit} ${p}P` : null;
}

/** ★ R179 — 그림 · 정답 알림 · 투표가 사람과 같은 길로 이름 · 색을 찾게(누를 수 있는 사람 명단에는 넣지 않는다) */
export const botAsPlayer = (bot: BotSeatView): PlayerView => ({ accountId: BOT_ID, nickname: bot.name, colorIndex: bot.colorIndex, joinOrder: bot.joinOrder, avatarV: null, connected: true, score: bot.score ?? 0, isHost: false }) as unknown as PlayerView;

export function BotBadge({ className = '' }: { className?: string }) {
  return (
    <span className={`badge guest-badge ${className}`.trim()} data-bot-badge title="AI 친구">
      {BOT_TAG}
    </span>
  );
}

/** PC 참여자 칸 — onPick 이 있으면(방장 · 로비) 눌러 도담 창을 연다 */
export function BotSeat({ bot, onPick, note = null }: { bot: BotSeatView; onPick?: () => void; /** 로비에서만 — 사람 칸의 둘째 줄 자리 */ note?: string | null }) {
  return (
    <div
      className={onPick ? 'seat-card pickable' : 'seat-card'}
      data-bot-seat
      {...(onPick
        ? {
            role: 'button',
            tabIndex: 0,
            title: `${bot.name} — 특별 주문, 내보내기`,
            onClick: onPick,
            onKeyDown: (e: React.KeyboardEvent) => {
              if (e.key !== 'Enter' && e.key !== ' ') return;
              e.preventDefault();
              onPick();
            },
          }
        : {})}
    >
      {/* ★ R183 — 점수가 있는 게임(라이어)에서만 · 사람 칸과 같은 자리(순위는 사람끼리라 없다) */}
      {bot.score !== undefined && (
        <span key={bot.score} className="seat-score score mono" data-bot-score={bot.score}>
          {bot.score}
        </span>
      )}
      <div className="seat-top">
        <Avatar nickname={bot.name} colorIndex={bot.colorIndex} />
        <FitText text={bot.name} className="nick seat-nick" style={{ color: `var(--p${bot.colorIndex})` }} minPx={14} />
        <BotBadge />
      </div>
      {note && <span className="seat-rate dim" data-bot-note>{note}</span>}

    </div>
  );
}

/** PC — 첫 빈 칸에 들어가는 부르기 단추 */
export function BotCallSeat({ onCall, price }: { onCall: () => void; price: string | null }) {
  return (
    <button type="button" className="seat-card bot-call-seat" data-bot-call onClick={onCall}>
      <span className="bot-call-word">
        <Icon icon={Bot} /> {CALL_LABEL}
      </span>
      {price && <span className="seat-rate dim" data-bot-price>{price}</span>}
    </button>
  );
}

/** 휴대폰 참여자 창의 줄(사람 줄과 같은 꼴) */
export function BotRow({ bot, onPick, price }: { bot: BotSeatView; onPick?: () => void; price: string | null }) {
  const body = (
    <>
      <Avatar nickname={bot.name} colorIndex={bot.colorIndex} />
      <span className="people-name">
        <FitText text={bot.name} className="nick" style={{ color: `var(--p${bot.colorIndex})` }} minPx={12} />
        <span className="people-badges">
          <BotBadge />
        </span>
      </span>
      {bot.score !== undefined ? <span className="people-score mono" data-bot-score={bot.score}>{bot.score}점</span> : <span className="people-rate dim mono">{price ?? ''}</span>}
    </>
  );
  return (
    <li data-bot-seat>
      {onPick ? (
        <button type="button" className="people-row pickable" aria-label={`${bot.name} — 특별 주문, 내보내기`} onClick={onPick}>
          {body}
        </button>
      ) : (
        <div className="people-row">{body}</div>
      )}
    </li>
  );
}

/** 휴대폰 참여자 창 맨 아래 부르기 단추 */
export function BotCallRow({ onCall, price }: { onCall: () => void; price: string | null }) {
  return (
    <button type="button" className="ghost bot-call-row" data-bot-call onClick={onCall}>
      <Icon icon={Bot} /> {CALL_LABEL}
      {price && <span className="dim bot-call-price" data-bot-price>{price}</span>}
    </button>
  );
}

/**
 * ★★★ R180 — 도담 창(방장 · 로비): 특별 주문(자유롭게 쓰는 칸 하나 · 켜고 끄기) + 값 + 내보내기.
 *   쓰는 대로 저장된다(저장 단추 없음). 끄면 글은 남고 기본 도담으로 돌아간다. 주문 칸을 관리 설정이 껐으면 그 묶음이 없다.
 */
export function BotPanel({ socket, view, price, liar = false, onOut, onClose }: { socket: Socket; view: BotRoomView; price: string | null; /** ★ R183 — 라이어 방(그림 이야기를 뺀 보기 글) */ liar?: boolean; onOut: () => void; onClose: () => void }) {
  const [text, setText] = useState(view.order?.text ?? '');
  const [on, setOn] = useState(view.order?.on ?? false);
  const [examples] = useState(() => [...BOT_ORDER_EXAMPLES].sort(() => Math.random() - 0.5).slice(0, 2));
  const box = useRef<HTMLTextAreaElement>(null);
  const sent = useRef<BotOrder>({ text, on });
  const now = useRef<BotOrder>({ text, on });
  now.current = { text, on };
  const send = useRef(() => {
    const o = now.current;
    if (o.text === sent.current.text && o.on === sent.current.on) return;
    sent.current = o;
    socket.emit('room.botOrder', o);
  }).current;
  useEffect(() => {
    const t = window.setTimeout(send, 400);
    return () => window.clearTimeout(t);
  }, [text, on, send]);
  // 닫히는 순간 아직 안 보낸 글을 보낸다
  useEffect(() => send, [send]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.isComposing) return;
      e.preventDefault();
      e.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);
  const pick = (v: boolean) => {
    setOn(v);
    if (v) window.setTimeout(() => box.current?.focus(), 0);
  };
  return createPortal(
    <div
      className="modal-back popup-back clear"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal bot-modal" role="dialog" aria-label={BOT_CALL} data-bot-panel>
        <div className="pop-head">
          <p className="pop-title">{BOT_CALL}</p>
          <PopupClose onClose={onClose} />
        </div>
        {view.order && (
          <>
            <div className="seg bot-seg" role="group" aria-label="도담 고르기">
              {[false, true].map((v) => (
                <button key={String(v)} type="button" className={on === v ? 'seg-btn active' : 'seg-btn'} aria-pressed={on === v} data-bot-order-on={v} onClick={() => pick(v)}>
                  {v ? '특별 주문' : '기본 도담'}
                </button>
              ))}
            </div>
            <textarea
              ref={box}
              className="bot-order"
              data-bot-order
              data-off={on ? undefined : ''}
              aria-label="특별 주문"
              maxLength={BOT_ORDER_MAX}
              value={text}
              placeholder={liar ? '누구인지, 언제 발끈하는지, 말버릇까지 마음대로 써 보세요.' : `누구인지, 언제 발끈하는지, 그림 버릇까지 마음대로 써 보세요.\n예) ${examples[0]}\n예) ${examples[1]}`}
              onFocus={() => setOn(true)}
              onChange={(e) => setText(e.target.value)}
            />
          </>
        )}
        <div className="bot-foot">
          <span className="dim" data-bot-price>
            {price ?? ''}
          </span>
          <button type="button" className="ghost" data-bot-out onClick={onOut}>
            내보내기
          </button>
        </div>
      </div>
    </div>,
    document.body,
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
