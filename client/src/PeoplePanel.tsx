// =============================================================================
// ★★★ 모바일 참여자 창 (R041 · 건우: "모바일에서는 다른 참여자가 아예 안 보여서 불편했다")
//
// ★ 상단 👥 → 이 창 (팝업 — 한 번에 하나 · 화면 가운데 · ✕ / Esc / 바깥 누르면 닫힘)
// ★ 사람마다: 프로필 사진 · 닉네임(색) · 순위 · 점수 + 👑 방장 · 나 · 접속 종료 · 닉네임 변경 필요 · 경험
//   ★ 로비에서는 점수 대신 경험률(로비 칸과 같은 정보)
// ★ 순서 (판단): 게임 중·결과 = 점수 높은 순(같으면 들어온 순) / 로비 = 들어온 순
// ★ 창을 열어 둔 채로도 점수·순위가 바로 바뀐다 — 방 상태(snapshot)를 그대로 그린다
// ★ 방장에게는 사람마다 강퇴/차단 입구 (KickFlow — 고르기 → 최종 확인). 자기 자신은 없다
// ★ 최대 10명이 스크롤 없이 한 화면 (한 줄 약 46px)
// =============================================================================

import { GuestBadge } from './GuestBits.js';
import { Fragment } from 'react';
import type { BotSeatView } from '@quiz/shared';
import { BotCallRow, BotRow } from './BotSeat.js';
import { useEffect } from 'react';
import { BeltOf } from './gongbang/Belt.js';
import { createPortal } from 'react-dom';
import { nicknameFits } from '@quiz/shared';
import Avatar from './Avatar.js';
import FitText from './FitText.js';
import type { PlayerView } from './useRoom.js';
import Icon from './Icon.js';
import { Crown, Lock } from 'lucide-react';
import PopupClose from './PopupClose.js';
import DeviceIcon from './DeviceIcon.js';
import { TeamTag } from './Team.js';

interface Props {
  players: PlayerView[];
  myAccountId: string;
  isHost: boolean;
  /** 게임 중·결과 — 점수·순위를 보인다 */
  showScore: boolean;
  rankOf: ((score: number) => number) | null;
  rateOf: (accountId: string) => string | null;
  experiencedIds: Set<string>;
  onPick: (p: PlayerView) => void;
  /** ★ R043 C — 누를 수 있는 사람 (방장: 모두 · 아니면 친구 신청할 수 있는 사람) */
  canPick: (accountId: string) => boolean;
  onClose: () => void;
  /** ★★★ R135 G-1 — 공방 방: 제목 옆 "참여자 1 / 8" + 잠겼으면 자물쇠(정원 · 잠금 바꾸기는 ☰ → 방 관리) */
  maxPlayers?: number;
  locked?: boolean;
  /** ★★★ R178 — 봇 자리: 들어온 순서로 볼 때는 앉은 차례에 · 점수 순일 때는 맨 아래 */
  bot: BotSeatView | null;
  botIndex: number;
  onPickBot?: () => void;
  onCallBot?: () => void;
  /** ★ R180 — 방장에게만: 이 설정으로 한 게임의 값 */
  botPrice?: string | null;
}

export default function PeoplePanel({ players, myAccountId, isHost, showScore, rankOf, rateOf, experiencedIds, onPick, canPick, onClose, maxPlayers, locked = false, bot, botIndex, onPickBot, onCallBot, botPrice = null }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const byScore = showScore ? [...players].sort((a, b) => b.score - a.score) : players;
  // ★ R079 — 팀전이면 블루 먼저 · 레드 다음(안에서는 위 순서 그대로)
  const teamRank = (p: PlayerView) => (p.team === 'blue' ? 0 : p.team === 'red' ? 1 : 2);
  const list = players.some((p) => p.team) ? [...byScore].sort((a, b) => teamRank(a) - teamRank(b)) : byScore;
  const taken = players.length + (bot ? 1 : 0);
  const botAt = showScore ? list.length : botIndex;
  const botRow = bot && <BotRow bot={bot} onPick={onPickBot} price={botPrice} />;
  return createPortal(
    <div
      className="modal-back popup-back clear"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal people-modal" role="dialog" aria-label="참여자">
        <div className="pop-head">
          <p className="pop-title" data-people-title>
            {maxPlayers ? (
              <>
                참여자 <span className="mono">{taken} / {maxPlayers}</span>
                {locked && (
                  <span className="people-lock" aria-label="잠긴 방" title="잠긴 방">
                    <Icon icon={Lock} />
                  </span>
                )}
              </>
            ) : (
              <>참여자 {taken}명</>
            )}
          </p>
          <PopupClose onClose={onClose} />
        </div>
        <ul className="people-list">
          {list.map((p, i) => {
            const me = p.accountId === myAccountId;
            // ★ R079 — 팀전 로비에선 내 줄도 눌러 팀을 바꾼다(canPick 이 정한다)
            const pickable = canPick(p.accountId);
            const body = (
              <>
                <Avatar nickname={p.nickname} colorIndex={p.colorIndex} accountId={p.accountId} avatarV={p.avatarV} zoom guest={p.guest === true} />
                <span className="people-name">
                  <FitText text={p.nickname} className="nick" style={{ color: `var(--p${p.colorIndex})` }} minPx={12} />
                  <span className="people-badges">
                    {/* ★ R118 — 띠(스위치 BELT 를 켠 서버만 belt 칸을 보낸다 · 없으면 안 그린다) */}
                    {p.guest ? <GuestBadge /> : p.belt !== undefined && <BeltOf step={p.belt} width={28} bare={p.beltBare} />}
                    <DeviceIcon device={p.device} />
                    {p.isHost && (
                      <span className="host-mark" title="방장">
                        <Icon icon={Crown} fill="currentColor" />
                      </span>
                    )}
                    {p.team && <TeamTag team={p.team} small />}
                    {me && <span className="badge me">나</span>}
                    {experiencedIds.has(p.accountId) && <span className="badge exp">경험</span>}
                    {!p.connected && <span className="badge off">접속 종료</span>}
                    {!nicknameFits(p.nickname) && <span className="badge off">닉네임 변경 필요</span>}
                  </span>
                </span>
                {showScore ? (
                  <span className="people-score mono">
                    {rankOf && p.score > 0 && <span className="people-rank">{rankOf(p.score)}위</span>}
                    {p.score}점
                  </span>
                ) : (
                  <span className="people-rate dim mono">{rateOf(p.accountId) ?? ''}</span>
                )}
              </>
            );
            return (
              <Fragment key={p.accountId}>
              {i === botAt && botRow}
              <li data-account={p.accountId} className={p.connected ? undefined : 'offline'}>
                {pickable ? (
                  <button type="button" className="people-row pickable" onClick={() => onPick(p)} aria-label={isHost ? `${p.nickname} — 친구 신청, 강퇴, 차단` : `${p.nickname} — 친구 신청`}>
                    {body}
                  </button>
                ) : (
                  <div className="people-row">{body}</div>
                )}
              </li>
              </Fragment>
            );
          })}
          {botAt >= list.length && botRow}
        </ul>
        {onCallBot && <BotCallRow onCall={onCallBot} price={botPrice} />}
        {players.some((p) => p.accountId !== myAccountId && canPick(p.accountId)) && <p className="people-tip dim">{isHost ? '사람을 누르면 친구 신청, 강퇴, 차단' : '사람을 누르면 친구 신청'}</p>}
      </div>
    </div>,
    document.body,
  );
}
