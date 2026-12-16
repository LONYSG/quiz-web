// =============================================================================
// ★★★ R135 G (찬종 12-01 사진 12 "정원 - + 버튼이 너무 크고 거리도 멀어 … 박스 자체가 너무 커" · "다른 앱에서 잠금방 만들때 어떻게 하는지 참고해서 다시 만들어")
//   본 것: 카카오톡 오픈채팅 = 방 메뉴 → 오픈채팅 관리 → 참여 코드(따로 들어가 넣는다) · Zoom = 보안 칸의 한 줄.
//   → 정원 · 잠금은 참여자 창에서 빼고 방 메뉴의 "방 관리" 묶음(방장에게만)으로: 정원 › · 방 잠금 › · 방 종류 › · 게임 종료 ›(판 중에만)
//     휴대폰 = ☰ 메뉴 맨 위 묶음 · PC = ⚙ 창의 "방 관리" 탭(같은 줄 · 같은 차례 — P-0)
//   누르면 작은 창: 정원 = − 숫자 + 한 덩어리(40px) · 방 잠금 = 네 칸 숫자 상자(PinBox — 방 들어갈 때 · 방 만들 때도 같은 부품)
//   ★ 정원 숫자 단추를 한 줄에 늘어놓는 안(샘플 G-창)은 2~10 아홉 개라 360 폭에 40px 로 안 들어간다(376 > 330) → 브리프대로 한 덩어리
// =============================================================================

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { Socket } from 'socket.io-client';
import { GONGBANG, minPlayersOf, type RoomKind } from '@quiz/shared';
import { ChevronRight, CircleStop, Lock, Minus, Plus } from 'lucide-react';
import Icon from '../Icon.js';
import PopupClose from '../PopupClose.js';
import { openPopup, usePopup } from '../popup.js';
import { KIND_LABEL } from './kinds.js';

export interface ManageCtx {
  socket: Socket;
  /** 공방 방(정원 · 잠금 · 종류 줄) — 아니면 판 중 "게임 종료" 줄만 */
  gongbang: boolean;
  kind: RoomKind;
  maxPlayers: number;
  locked: boolean;
  password: string | null;
  playerCount: number;
  /** 판 중(게임 종료 줄이 보인다 · 방 종류는 못 바꾼다) */
  inGame: boolean;
}

let ctx: ManageCtx | null = null;
const listeners = new Set<() => void>();
/** Lobby 가 방장일 때만 채운다(아니면 null — 방 관리 묶음이 안 보인다) */
export function setManageCtx(c: ManageCtx | null): void {
  ctx = c;
  listeners.forEach((l) => l());
}
export function useManageCtx(): ManageCtx | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => ctx,
  );
}

/** 네 칸 숫자 상자 — 입력은 숨은 input 하나(숫자판 자판 · 붙여넣기 · 지우기) · 네 칸은 그림 */
export function PinBox({ value, onChange, onEnter, autoFocus = true, label = '숫자 4자리', name, disabled = false }: { value: string; onChange: (v: string) => void; onEnter?: () => void; autoFocus?: boolean; label?: string; name?: string; disabled?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className={`pinbox${disabled ? ' off' : ''}`} onPointerDown={() => window.setTimeout(() => ref.current?.focus(), 0)}>
      <input
        ref={ref}
        className="pinbox-input"
        value={value}
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="off"
        maxLength={4}
        autoFocus={autoFocus}
        disabled={disabled}
        aria-label={label}
        {...(name ? { [`data-${name}`]: '' } : {})}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 4))}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          // 자판 숫자 · 지우기는 여기서 바로(검사 키 · PC 자판 모두 같은 길) · 휴대폰 자판(key 229)은 onChange 가 받는다
          if (/^\d$/.test(e.key)) {
            e.preventDefault();
            if (value.length < 4) onChange(value + e.key);
          } else if (e.key === 'Backspace') {
            e.preventDefault();
            onChange(value.slice(0, -1));
          } else if (e.key === 'Enter') {
            e.preventDefault();
            onEnter?.();
          }
        }}
      />
      {[0, 1, 2, 3].map((i) => (
        <span key={i} className={`pinbox-cell${i === value.length && !disabled ? ' cur' : ''}`} aria-hidden="true">
          {value[i] ?? ''}
        </span>
      ))}
    </div>
  );
}

/** 정원 − 숫자 + 한 덩어리(40px) */
export function CapStepper({ value, low, onChange, name }: { value: number; low: number; onChange: (n: number) => void; name?: string }) {
  return (
    <div className="cap-stepper" {...(name ? { [`data-${name}`]: '' } : {})}>
      <button type="button" className="cap-btn" aria-label="정원 줄이기" disabled={value <= low} onClick={() => onChange(value - 1)}>
        <Icon icon={Minus} />
      </button>
      <b className="mono cap-num" aria-live="polite">
        {value}명
      </b>
      <button type="button" className="cap-btn" aria-label="정원 늘리기" disabled={value >= GONGBANG.MAX_PLAYERS} onClick={() => onChange(value + 1)}>
        <Icon icon={Plus} />
      </button>
    </div>
  );
}

/**
 * 방 관리 줄들 — ★★★ R139 1-G: 로비(방 대기)의 [방 관리] 창이 쓴다(정원 · 방 잠금 · 방 종류).
 *   판 중에는 방 대기 카드가 없으므로 "게임 종료"만 ⚙ · ☰ 에 남는다(endOnly — 같은 부품).
 *   ★★★ R158 ② — endIcon: 휴대폰 · 아이패드 ☰(MobileMenu — 같은 부품) 의 "게임" 묶음은 다른 메뉴 줄이 모두 아이콘 + 글이라 "게임 종료"에도 아이콘(CircleStop — 같은 Lucide 선 아이콘 묶음의 "정지" · 처음 쓴 빈 네모(Square)는 바로 위 "바로 투표"의 체크 상자 아이콘과 짝으로 읽혀 바꿈 — gpt 사진 검수) · 글 시작선 = 초대 · 바로 투표.
 *   PC ⚙ "게임" 탭은 이 줄이 혼자 서 있어(이웃 줄 없음) 그대로 · 방 관리 창(정원 · 잠금 · 방 종류)은 판 밖이라 이 줄이 없다
 */
export function ManageRows({ endOnly = false, endIcon = false, children = null }: { endOnly?: boolean; endIcon?: boolean; children?: ReactNode } = {}) {
  const c = useManageCtx();
  if (!c) return null;
  return (
    <div className="manage-rows" data-manage-rows>
      {/* ★★★ R157 2부 — 휴대폰 ☰ 의 "바로 투표"(라이어 설명 · 토론 · 방장) — "게임 종료" 바로 위(MobileMenu 가 넣는다 · PC ⚙ 는 넣지 않는다) */}
      {children}
      {c.gongbang && !endOnly && (
        <>
      <button type="button" className="menu-item manage-row" data-manage="cap" onClick={() => openPopup('room-cap')}>
        <span className="manage-name">정원</span>
        <span className="manage-val mono">{c.maxPlayers}명</span>
        <Icon icon={ChevronRight} />
      </button>
      <button type="button" className="menu-item manage-row" data-manage="lock" onClick={() => openPopup('room-lock')}>
        <span className="manage-name">방 잠금</span>
        <span className="manage-val mono">
          {c.locked ? (
            <>
              <Icon icon={Lock} /> {c.password ?? '••••'}
            </>
          ) : (
            '꺼짐'
          )}
        </span>
        <Icon icon={ChevronRight} />
      </button>
      <button type="button" className="menu-item manage-row" data-manage="kind" disabled={c.inGame} title={c.inGame ? '이 판이 끝나면 바꿀 수 있어요' : undefined} onClick={() => openPopup('gb-mode')}>
        <span className="manage-name">방 종류</span>
        <span className="manage-val">{KIND_LABEL[c.kind]}</span>
        <Icon icon={ChevronRight} />
      </button>
        </>
      )}
      {c.inGame && (
        <button type="button" className={endIcon ? 'menu-item manage-row has-ico' : 'menu-item manage-row'} data-manage="end" onClick={() => openPopup('host-end')}>
          {endIcon && <Icon icon={CircleStop} />}
          <span className="manage-name">게임 종료</span>
          <span className="manage-val" />
          <Icon icon={ChevronRight} />
        </button>
      )}
    </div>
  );
}

function useEsc(onClose: () => void) {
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
}

function SmallWin({ title, name, onClose, children }: { title: string; name: string; onClose: () => void; children: ReactNode }) {
  useEsc(onClose);
  return createPortal(
    <div
      className="modal-back popup-back"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`modal manage-pop ${name}`} role="dialog" aria-label={title} data-manage-pop={name}>
        <div className="pop-head">
          <p className="pop-title">{title}</p>
          <PopupClose onClose={onClose} />
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

/** 방 관리 작은 창 둘(정원 · 방 잠금) — Lobby 가 방장일 때 늘 얹어 둔다(열림은 popup id) */
export function ManageWindows() {
  const c = useManageCtx();
  const [capOpen, setCapOpen] = usePopup('room-cap');
  const [lockOpen, setLockOpen] = usePopup('room-lock');
  const [pin, setPin] = useState('');
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    if (!lockOpen) {
      setPin('');
      setEditing(false);
    }
  }, [lockOpen]);
  if (!c) return null;
  const send = (p: { maxPlayers?: number; password?: string | null }) => c.socket.emit('room.updateAccess', p);
  const low = Math.max(minPlayersOf(c.kind), c.playerCount);
  const savePin = () => {
    if (!/^\d{4}$/.test(pin)) return;
    send({ password: pin });
    setLockOpen(false);
  };
  return (
    <>
      {capOpen && (
        <SmallWin title="정원" name="cap-pop" onClose={() => setCapOpen(false)}>
          <CapStepper value={c.maxPlayers} low={low} name="gb-access-max" onChange={(n) => send({ maxPlayers: n })} />
          <div className="confirm-actions">
            <button type="button" className="primary" data-cap-done onClick={() => setCapOpen(false)}>
              확인
            </button>
          </div>
        </SmallWin>
      )}
      {lockOpen && (
        <SmallWin title={c.locked && !editing ? '방 잠금' : '방 잠그기'} name="lock-pop" onClose={() => setLockOpen(false)}>
          {c.locked && !editing ? (
            <>
              <p className="lock-now" data-gb-access-pw>
                <Icon icon={Lock} /> <b className="mono">{c.password ?? '••••'}</b>
              </p>
              <div className="confirm-actions">
                <button type="button" data-gb-access-unlock onClick={() => {
                  send({ password: null });
                  setLockOpen(false);
                }}>
                  잠금 풀기
                </button>
                <button type="button" className="primary" data-gb-access-change onClick={() => setEditing(true)}>
                  번호 바꾸기
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="confirm-note fixed-text">들어올 때 넣을 숫자 4자리를 정해요.</p>
              <PinBox value={pin} onChange={setPin} onEnter={savePin} name="gb-access-pin" label="비밀번호 숫자 4자리" />
              <div className="confirm-actions">
                <button type="button" onClick={() => setLockOpen(false)}>
                  취소
                </button>
                <button type="button" className="primary" data-gb-access-save disabled={pin.length !== 4} onClick={savePin}>
                  잠그기
                </button>
              </div>
            </>
          )}
        </SmallWin>
      )}
    </>
  );
}
