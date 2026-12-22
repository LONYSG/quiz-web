// =============================================================================
// ★★ 프로필 카드 · 전체 업적 창 (R056 · D-248)
//
// ★ 찬종(2026-10-21): "프사 확대 기능 있으면 좋겠고 다른 사람의 업적을 볼수도, 깰 수 있는 업적을 보는 창도 있으면 좋겠어."
// ★ 아바타(참여자 칸 · 👥 창 · 채팅 줄 · 결과 화면)를 누르면 이 카드 — 팝업 하나(popup.ts) · ✕ · 바깥 · Esc(D-217).
//   · 사진이 있으면 **크게**(저장 원본 256×256 — R039 — 을 화면 폭 안에서 그대로 확대) · 글자 아바타는 확대하지 않는다(보통 크기).
//   · 업적 칸 — 깬 것만 · 날짜 · [전체 업적] → 모든 업적(깬 것 ✓ 날짜 · 안 깬 것 흐리게 + 조건 · 숨김 없음).
// ★ 업적은 공개 정보로 본다(표시만 — 포인트 없음). 로그인한 사람만 읽는다(GET /api/profile/:id/achievements).
// =============================================================================

import { GuestBadge } from './GuestBits.js';
import { isGuestNow, openGuestSignup } from './guest.js';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { ACHIEVEMENTS, achievementDef, teamLabel, type Team } from '@quiz/shared';
import AchievementList from './AchievementList.js';
import { TeamTag } from './Team.js';
import { Award, Ban, Crown, EyeOff, Flag, UserCheck, UserMinus, UserPlus } from 'lucide-react';
import Avatar from './Avatar.js';
import Icon from './Icon.js';
import PopupClose from './PopupClose.js';
import { beltLabel } from '@quiz/shared';
import { BeltOf } from './gongbang/Belt.js';
import { siteInfo } from './site.js';
import { fetchBeltCard } from './solo/useSolo.js';
import { fetchAchievementsOf } from './api.js';
import { failed as warmFailed, useWarm, warm } from './warm.js';
import { closePopup, openPopup, useCurrentPopup } from './popup.js';
import Notice from './Notice.js';

export interface PersonRef {
  accountId: string;
  nickname: string;
  colorIndex: number;
  avatarV?: number | null;
  /** ★★★ R162 — 손님(띠 · 업적 자리는 비움 · 이름 옆 "손님" 딱지) */
  guest?: boolean;
}

// ── 누구의 카드인가 (아바타 어디서든 연다) ─────────────────────────────────────────
let target: PersonRef | null = null;
const listeners = new Set<() => void>();
const emit = () => {
  for (const l of listeners) l();
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

// ── ★★ R063 (D-262 · 찬종 #16 "프로필도 표시하면서 강퇴/차단/친구추가 같은것도 같이 … 어떻게 할까요? 같은 부자연스러운 문장 빼고. 합치자")
//   방(Lobby)이 "이 사람에게 할 수 있는 것" 을 알려 준다 → 카드 아래 버튼 줄(문장 없이). 방 밖이면 버튼 없음.
export interface PersonActions {
  /** 친구 상태 — none 이면 [친구 신청] · ★ R079 'self' = 내 카드(팀 바꾸기만) */
  friend: 'none' | 'friend' | 'pending' | 'self';
  onFriend?: () => void;
  /** 방장만 — 누르면 최종 확인(KickFlow) */
  onKick?: () => void;
  onBan?: () => void;
  onHost?: () => void;
  /** ★★★ R079 — 팀전 로비: 지금 팀 · 반대 팀으로 옮기기(방장은 누구나 · 본인은 자기만) */
  team?: { current: Team; onSet: (t: Team) => void };
  /** ★★★ R117 — 공방 방: 사람 신고(누구나 · 같은 방) · 내 화면에서 가리기(개인 차단) */
  onReport?: () => void;
  block?: { on: boolean; toggle: () => void };
}
let actionsOf: ((accountId: string) => PersonActions | null) | null = null;
export function setPersonActions(fn: ((accountId: string) => PersonActions | null) | null): void {
  actionsOf = fn;
  emit();
}

export function openPersonCard(p: PersonRef, as: 'card' | 'all' = 'card'): void {
  target = p;
  emit();
  openPopup(as === 'all' ? 'person-all' : 'person');
}

/** 날짜 — 2026-10-21 */
const day = (iso: string) => iso.slice(0, 10);

/**
 * ★★★ R125 B1 — 업적 · 띠는 "마지막에 안 값"(warm)으로 연 순간 다 그린다. 사람이 화면에 보이면(Avatar · 자리) 미리 읽어 두므로
 *   누를 때는 이미 들어 있다 · 연 뒤 한 번 새로 받아 조용히 바꾼다. 아직 한 번도 못 받은 사람(방금 들어온 사람을 곧바로 누름)은
 *   글 없이 자리만 잡는다(person-ach-wait — 높이 고정 · 밀림 없음).
 */
const achKey = (id: string) => `ach:${id}`;
const beltKey = (id: string) => `belt:${id}`;
const loadAch = (id: string) => async () => new Map((await fetchAchievementsOf(id)).map((a) => [a.key, a.earnedAt] as const));
const loadBelt = (id: string) => () => fetchBeltCard(id);
/** 사람이 화면에 보일 때 — 업적 · 띠를 미리(1분 안에 받은 값이면 다시 안 받음) */
export function warmPerson(accountId: string): void {
  void warm(achKey(accountId), loadAch(accountId), 60_000);
  if (siteInfo().belt) void warm(beltKey(accountId), loadBelt(accountId), 60_000);
}

function useEarned(accountId: string | null) {
  const earned = useWarm<Map<string, string>>(accountId ? achKey(accountId) : null, accountId ? loadAch(accountId) : async () => null);
  const err = Boolean(accountId) && !earned && warmFailed(achKey(accountId!));
  return { earned: earned ?? null, err };
}

function useEsc(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, onClose]);
}

function Shell({ label, className, onClose, children }: { label: string; className: string; onClose: () => void; children: React.ReactNode }) {
  return createPortal(
    <div
      className="modal-back popup-back"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`modal ${className}`} role="dialog" aria-label={label}>
        {children}
      </div>
    </div>,
    document.body,
  );
}

/** ★ R118 — 사람 카드의 띠 한 줄(64px · 누르면 이름은 이미 글로 보인다 — 색약 대비) */
function PersonBelt({ accountId }: { accountId: string }) {
  const card = useWarm<{ belt: number | null; bare?: boolean; best: number; at: string | null }>(beltKey(accountId), loadBelt(accountId)) ?? null;
  if (card === null) return <div className="person-belt person-belt-wait" aria-hidden="true" />;
  return (
    <div className="person-belt" data-person-belt={card.belt ?? 'none'}>
      <BeltOf step={card.belt} width={64} bare={card.bare} />
      <div>
        <b>{beltLabel(card.belt)}</b>
        <small className="dim">{card.belt === null ? '혼자 하기 한 판이면 화이트벨트' : `혼자 하기 최고 ${card.best}${card.at ? ` (${day(card.at)})` : ''}`}</small>
      </div>
    </div>
  );
}

/** 카드 (사진 크게 · 깬 업적) */
function Card({ p, onClose }: { p: PersonRef; onClose: () => void }) {
  const { earned, err } = useEarned(p.accountId);
  const acts = actionsOf ? actionsOf(p.accountId) : null;
  const list = earned ? [...earned.entries()].sort((a, b) => a[1].localeCompare(b[1])) : [];
  return (
    <Shell label={`${p.nickname} 프로필`} className="person-card" onClose={onClose}>
      <div className="pop-head">
        <p className="pop-title" style={{ color: `var(--p${p.colorIndex})` }}>
          {p.nickname}
          {/* ★ R066 (D-292 · 찬종 #32 "친구 표시가 어정쩡 · 별도로 빼고 다른 기능들이랑 분리") — 친구 상태는 이름 옆 배지 */}
          {acts?.team && <TeamTag team={acts.team.current} />}
          {p.guest && <GuestBadge />}
          {acts && (acts.friend === 'friend' || acts.friend === 'pending') && (
            <span className="badge person-friend" data-act="friend-state">
              <Icon icon={UserCheck} /> {acts.friend === 'friend' ? '친구' : '신청함'}
            </span>
          )}
        </p>
        <PopupClose onClose={onClose} />
      </div>
      {p.avatarV ? (
        // ★ 원본(256×256)을 화면 폭 안에서 크게 — 원형으로 자른 사진이라 원 그대로
        <img className="person-photo" src={`/api/avatar/${p.accountId}?v=${p.avatarV}`} alt={`${p.nickname} 프로필 사진`} draggable={false} />
      ) : (
        <div className="person-letter">
          <Avatar nickname={p.nickname} colorIndex={p.colorIndex} large />
        </div>
      )}
      {/* ★★★ R162 — 손님: 띠 · 업적 자리는 비우고 한 줄(내 카드면 [가입하기]) */}
      {p.guest && (
        <p className="person-guest dim" data-person-guest>
          가입하면 띠와 업적이 생겨요
          {isGuestNow() && (
            <button type="button" className="primary tiny" data-guest-signup onClick={() => { onClose(); openGuestSignup(); }}>
              가입하기
            </button>
          )}
        </p>
      )}
      {/* ★ R118 (docs/24 5-4) — 띠 크게 · "블루벨트 II" · 최고 기록 · 받은 날(스위치 BELT) */}
      {!p.guest && siteInfo().belt && <PersonBelt accountId={p.accountId} />}
      {/* ★★★ R142 D4 (찬종 12-06 "업적 정렬 이상함 · 공간 활용") — 띠 칸과 같은 폭 · 같은 옅은 칸 하나: 머리 줄(왼쪽 "업적 n/29" · 오른쪽 [전체 업적]) + 아래 딴 업적(없으면 한 줄) */}
      {!p.guest && <section className="person-ach" data-loaded={earned ? '1' : undefined} data-ach-block>
        <div className="person-ach-head" data-ach-head>
          <h3>
            <Icon icon={Award} /> 업적 <span className="mono dim">{earned ? `${earned.size}/${ACHIEVEMENTS.length}` : ''}</span>
          </h3>
          <button type="button" className="ghost tiny person-all-btn" onClick={() => openPersonCard(p, 'all')}>
            전체 업적
          </button>
        </div>
        {err && <Notice tone="bad">업적을 불러오지 못했어요</Notice>}
        {!earned && !err && <div className="person-ach-wait" aria-hidden="true" />}
        {earned && list.length === 0 && <p className="dim person-none">아직 깬 업적이 없어요</p>}
        {list.length > 0 && (
          <ul className="person-ach-list">
            {list.map(([k, at]) => (
              <li key={k} data-ach={k}>
                <span aria-hidden="true">🏅</span> <strong>{achievementDef(k).name}</strong> <span className="dim mono">{day(at)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>}
      {/* ★ R063 — 이 사람에게 할 수 있는 것(버튼만 · 설명 문장 없음) */}
      {acts && ((acts.friend === 'none' && acts.onFriend) || acts.onHost || acts.onKick || acts.onBan || acts.team || acts.onReport || acts.block) && (
        <div className="person-acts" data-person-acts>
          {acts.team &&
            (() => {
              const to: Team = acts.team.current === 'blue' ? 'red' : 'blue';
              return (
                <button type="button" className={`ghost person-act team-move team-${to}`} data-act={`team-${to}`} onClick={() => { acts.team?.onSet(to); onClose(); }}>
                  <TeamTag team={to} small /> {teamLabel(to)}로
                </button>
              );
            })()}
          {acts.friend === 'none' && acts.onFriend && (
            <button type="button" className="ghost person-act" data-act="friend" onClick={() => { acts.onFriend?.(); onClose(); }}>
              <Icon icon={UserPlus} /> 친구 신청
            </button>
          )}
          {acts.onHost && (
            <button type="button" className="ghost person-act" data-act="host" onClick={acts.onHost}>
              <Icon icon={Crown} /> 방장 넘기기
            </button>
          )}
          {acts.onKick && (
            <button type="button" className="ghost person-act warn" data-act="kick" onClick={acts.onKick}>
              <Icon icon={UserMinus} /> 강퇴
            </button>
          )}
          {acts.onBan && (
            <button type="button" className="ghost person-act danger" data-act="ban" onClick={acts.onBan}>
              <Icon icon={Ban} /> 차단
            </button>
          )}
          {acts.onReport && (
            <button type="button" className="ghost person-act" data-act="report" onClick={acts.onReport}>
              <Icon icon={Flag} /> 신고
            </button>
          )}
          {acts.block && (
            <button type="button" className="ghost person-act" data-act="block" aria-pressed={acts.block.on} onClick={acts.block.toggle}>
              <Icon icon={EyeOff} /> {acts.block.on ? '가리기 풀기' : '내 화면에서 가리기'}
            </button>
          )}
        </div>
      )}
    </Shell>
  );
}

/** 전체 업적 — 깬 것 ✓ 날짜 · 안 깬 것 흐리게 + 조건 */
export function AllAchievements({ p, onClose }: { p: PersonRef; onClose: () => void }) {
  const { earned, err } = useEarned(p.accountId);
  return (
    <Shell label={`${p.nickname} 전체 업적`} className="ach-all-modal" onClose={onClose}>
      <div className="pop-head">
        <p className="pop-title">
          <Icon icon={Award} /> <span style={{ color: `var(--p${p.colorIndex})` }}>{p.nickname}</span> — 전체 업적{' '}
          <span className="mono dim">{earned ? `${earned.size}/${ACHIEVEMENTS.length}` : ''}</span>
        </p>
        <PopupClose onClose={onClose} />
      </div>
      {err && <Notice tone="bad">업적을 불러오지 못했어요</Notice>}
      {!earned && !err && <div className="ach-all-wait" aria-hidden="true" />}
      {earned && (
        <AchievementList earned={earned} extraClass="ach-all" />
      )}
    </Shell>
  );
}

/** 한 번만 둔다(로비) — 아바타가 연 카드를 그린다 */
export function PersonCardHost() {
  const cur = useCurrentPopup();
  const p = useSyncExternalStore(subscribe, () => target);
  const close = useCallback(() => closePopup(), []);
  const open = cur === 'person' || cur === 'person-all';
  useEsc(open, close);
  if (!open || !p) return null;
  return cur === 'person-all' ? <AllAchievements p={p} onClose={close} /> : <Card p={p} onClose={close} />;
}
