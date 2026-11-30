// =============================================================================
// ★★ ⓘ 안내문 (R043 B · 건우: "정말 필요한 정보만. 웹과 모바일이 달라야 한다. 말투 통일, 간략하게.")
//
// ★ 말투 하나 ("~해요") · 한 항목 한 줄 · 모바일은 스크롤 없이 한 화면.
// ★ 출처 표기는 넣지 않는다 (R042 · 건우).
// ★★ R044 C-4 — 모바일 360 에서도 한 줄 (약 22자 이하). 검사: ui-check 가 PC 5 · 모바일 3 크기에서 줄마다 한 줄인지 잰다.
// ★★ R066 (D-287) — 묶음 넷(탭): ① 놀이 ② 포인트 ③ 이모티콘 · 단축키 ④ 제보(★ R099 평가 줄 뺌 — 찬종 "평가는 나만 · 제보로").
// ★★★ R073 (D-320 · 찬종 2026-11-05 "ⓘ 안내문은 새 기능 위주로 다시 · 뻔한 내용 빼고 · 줄바꿈 없게 짧게 · 업적도 짧게") —
//   게임 좀 하면 아는 것("답은 채팅창에 · 먼저 맞힌 1명 · 40초 · 끊겨도 이어져요")은 뺐다 · 모든 줄 ≤22자 · 업적은 한 줄.
//   이모티콘 탭은 😊 안내 카드(EmojiHelp — D-318)와 같은 줄 · 끝에 [안내 다시 보기] · 놀이 탭 끝에 [처음 안내 다시 보기](투어 — D-319).
// ★★★ R127 (찬종 2026-11-29 "안내버튼 작업 하는 김에 안내 내용 갱신 좀 해") — 지금 게임과 맞게 다시:
//   · 탭 "혼자 하기"(SOLO 스위치를 켰을 때만) — 목숨 · 문제 시간 · 해설 [다음 문제] · 아이템 값 · 띠
//   · 포인트 탭 = 버는 법 · 쓰는 곳 한 곳(혼자 하기 아이템 칸의 "더 보기"가 이 탭으로 연다)
//   · 숫자는 전부 상수에서(SOLO_TIME · SOLO_ITEMS · SOLO_POINTS_PER_CORRECT · 뽑기 값은 포인트샵의 서버 값) — 값이 바뀌면 안내가 따라간다
//   · 켜진 것만(공방 · 혼자 하기 · 띠 · 숨긴 방식은 siteInfo 로) · 화면에 '·' 를 쓰지 않는다(R125 훑기 규칙)
//   · 게임 규칙 · 출처 단계는 창 머리의 [← 뒤로] 가 안내로 돌린다(InfoHost) — 창 밖(⚙ 탭)에서는 옛 "안내로" 링크
// =============================================================================

import { useState } from 'react';
import { Award, Bug, Coins, Gamepad2, Link, MessageSquareWarning, SkipForward, Smile, User } from 'lucide-react';
import {
  ACHIEVEMENTS,
  BELT_COLORS,
  BELT_NAMES,
  DRAW,
  FEEDBACK_ADOPT_POINTS,
  LIAR,
  RULES,
  SIGNUP_GIFT_POINTS,
  SOLO,
  SOLO_ITEMS,
  SOLO_ROYAL_LABEL,
  SOLO_ROYAL_MIN_COLOR,
  SOLO_ROYAL_PRICE,
  SOLO_ITEM_MAX,
  SOLO_POINTS_PER_CORRECT,
  VIDEO_POINTS,
  SOLO_TIME,
  SONG_MODE,
  creditLinesFor,
  type RoomMode,
} from '@quiz/shared';
import { siteInfo } from './site.js';
import Icon from './Icon.js';
import { EMOJI_HELP_EXTRA, EMOJI_HELP_LINES, openEmojiHelp } from './EmojiHelp.js';
import { replayTour } from './Tour.js';
import { MINE, loadShop } from './mine.js';
import { useWarm } from './warm.js';
import type { ShopView } from './api.js';

const TABS = [
  { key: 'play', label: '놀이', icon: Gamepad2 },
  { key: 'solo', label: '혼자 하기', icon: User },
  { key: 'points', label: '포인트', icon: Coins },
  { key: 'emoji', label: '이모티콘', icon: Smile },
  { key: 'report', label: '제보', icon: MessageSquareWarning },
] as const;
export type InfoTabKey = (typeof TABS)[number]['key'];
/** ★ R127 — 안내 창 안의 단계(게임 규칙 · 출처) */
export type InfoView = 'main' | 'rules' | 'credits';

// ★ R127 — 다음에 열 탭(openInfo('points') — 혼자 하기 아이템 칸의 "더 보기")
let nextTab: InfoTabKey | null = null;
export function setNextInfoTab(t: InfoTabKey): void {
  nextTab = t;
}
export function takeInfoTab(): InfoTabKey | null {
  const t = nextTab;
  nextTab = null;
  return t;
}

// ★ R123 (찬종 "설명하는 공간은 '안내' 메뉴에") — 방 설정에서 뺀 규칙 줄을 게임마다 짧게. 숫자는 상수에서 · 한 줄 ≤22자
const sec = (ms: number) => ms / 1000;
const GAME_RULES: readonly { mode: RoomMode; label: string; lines: readonly string[] }[] = [
  {
    mode: 'quiz',
    label: '퀴즈',
    lines: [
      '답은 채팅창에 쳐요.',
      '제일 먼저 맞힌 사람만 +1점이에요.',
      `한 문제는 ${sec(RULES.QUESTION_DURATION_MS)}초예요.`,
      `${sec(RULES.HINT_REVEAL_AT_MS)}초 남으면 초성 힌트가 나와요.`,
      '팀전은 짝수 인원일 때 시작해요.',
      '팀 점수는 팀원 점수를 더한 거예요.',
      '미니게임을 켜면 문제 사이에 나와요.',
    ],
  },
  {
    mode: 'draw',
    label: '캐치마인드',
    lines: [
      '출제자가 돌아가며 그려요.',
      `한 그림에 ${sec(DRAW.ROUND_MS)}초, 먼저 맞히면 끝나요.`,
      `맞힌 사람 +${DRAW.SCORE_SOLVER}점, 그린 사람 +${DRAW.SCORE_DRAWER}점이에요.`,
      `제시어는 선 긋기 전 ${sec(DRAW.REROLL_MS)}초 안에 바꿔요.`,
      `한 번은 무료, 그 뒤엔 ${DRAW.REROLL_PAID_COST}P씩(${DRAW.REROLL_PAID_MAX}번까지)`,
      `${DRAW.MIN_PLAYERS}명부터 할 수 있어요.`,
    ],
  },
  {
    mode: 'liar',
    label: '라이어',
    lines: [
      '한 명이 라이어, 키워드를 몰라요.',
      '차례로 키워드를 한 줄씩 설명해요.',
      `${sec(LIAR.DISCUSS_MS)}초 토론하고 라이어를 투표해요.`,
      '지목되면 변론하고, 죽일지 정해요.',
      `살리면 다시 투표, ${LIAR.VOTE_BOUTS}바퀴까지예요.`,
      '라이어는 끝에 키워드를 맞혀 볼 수 있어요.',
      '바보형은 라이어도 비슷한 단어를 받아요.',
      '그래서 자기가 라이어인 줄 몰라요.',
      `${LIAR.MIN_PLAYERS}명부터 할 수 있어요.`,
    ],
  },
  {
    mode: 'song',
    label: '노래',
    lines: [
      `${sec(SONG_MODE.PLAY_MS)}초 듣고 채팅으로 제목을 쳐요.`,
      `제일 먼저 맞힌 사람이 +${SONG_MODE.POINT}점이에요.`,
      `${sec(SONG_MODE.HINT_AT_MS)}초 남으면 초성 힌트가 나와요.`,
      '모르면 넘기기 투표를 해요.',
      '방 사람들이 덜 들은 곡부터 나와요.',
    ],
  },
];

interface Props {
  /** ★ R127 — 안내 창(InfoHost)이 단계를 쥔다(머리의 [← 뒤로]) · 없으면 이 안에서(⚙ 탭) */
  view?: InfoView;
  onView?: (v: InfoView) => void;
  tab?: InfoTabKey;
  onTab?: (t: InfoTabKey) => void;
}

export default function InfoText({ view: viewP, onView, tab: tabP, onTab }: Props = {}) {
  const site = siteInfo();
  const tabs = TABS.filter((t) => t.key !== 'solo' || site.solo);
  const [tabS, setTabS] = useState<InfoTabKey>('play');
  const tab0 = tabP ?? tabS;
  const tab: InfoTabKey = tabs.some((t) => t.key === tab0) ? tab0 : 'play';
  const setTab = (t: InfoTabKey) => (onTab ? onTab(t) : setTabS(t));
  // ★★★ R109 (D-369) — 맨 아래 작은 글 한 줄 "출처 · 라이선스" → 이 자리에서 열린다(새 창 없이 · 내용은 자리에 따라 — shared/credits.ts 정본)
  const [viewS, setViewS] = useState<InfoView>('main');
  const view = viewP ?? viewS;
  const setView = (v: InfoView) => (onView ? onView(v) : setViewS(v));
  // 창 머리에 [← 뒤로] 가 있으면(InfoHost) "안내로" 링크는 겹치므로 숨긴다
  const backLink = !onView;
  const games = GAME_RULES.filter((g) => !site.hidden.modes.includes(g.mode));
  const [game, setGame] = useState<RoomMode>('quiz');
  // 포인트샵 뽑기 값(테마 값 — 서버 값 · 모든 테마가 같을 때만 숫자로)
  const shop = useWarm<ShopView>(tab === 'points' ? MINE.shop : null, loadShop, false) ?? null;
  const prices = [...new Set((shop?.themes ?? []).map((t) => t.price))];
  const drawPrice = prices.length === 1 ? prices[0]! : null;
  const soloSec = `${sec(SOLO_TIME.minMs)}~${sec(SOLO_TIME.maxMs)}`;
  // ★★ R129 — 왕도는 있다 값(띠 색마다 · 가장 싼 값~비싼 값)은 띠가 켜졌을 때만 같은 줄 뒤에
  const royalPrices = Object.values(SOLO_ROYAL_PRICE).filter((p): p is number => p !== null);
  const itemPrices =
    SOLO_ITEMS.map((it) => `${it.label} ${it.price}P`).join(', ') +
    (site.belt && royalPrices.length ? `, ${SOLO_ROYAL_LABEL} ${Math.min(...royalPrices)}~${Math.max(...royalPrices)}P` : '');
  const drawOn = !site.hidden.modes.includes('draw');
  if (view === 'rules') {
    const cur = games.find((g) => g.mode === game) ?? games[0]!;
    return (
      <div className="credits" data-rules>
        <div className="credits-head">
          <strong>게임 규칙</strong>
          {backLink && (
            <button type="button" className="link-btn" data-rules-back onClick={() => setView('main')}>
              안내로
            </button>
          )}
        </div>
        <div className="info-tabs" role="tablist" aria-label="게임 규칙">
          {games.map((g) => (
            <button key={g.mode} type="button" role="tab" aria-selected={cur.mode === g.mode} className={cur.mode === g.mode ? 'info-tab on' : 'info-tab'} data-rules-tab={g.mode} onClick={() => setGame(g.mode)}>
              {g.label}
            </button>
          ))}
        </div>
        <ul className="info-list" data-rules-list={cur.mode}>
          {cur.lines.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      </div>
    );
  }
  if (view === 'credits') {
    return (
      <div className="credits" data-credits>
        <div className="credits-head">
          <strong>출처와 라이선스</strong>
          {backLink && (
            <button type="button" className="link-btn" data-credits-back onClick={() => setView('main')}>
              안내로
            </button>
          )}
        </div>
        <ul className="credit-list">
          {creditLinesFor(site.site).map((l) => (
            <li key={l.what} data-credit={l.friendOnly ? 'friend' : 'all'}>
              <span className="credit-what">{l.what}</span>
              <span className="credit-text">{l.text}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  }
  return (
    <>
      <div className="info-tabs" role="tablist" aria-label="안내">
        {tabs.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className={tab === t.key ? 'info-tab on' : 'info-tab'} data-info-tab={t.key} onClick={() => setTab(t.key)}>
            <Icon icon={t.icon} /> {t.label}
          </button>
        ))}
      </div>
      {tab === 'play' && (
        <>
          <ul className="info-list" data-info-play>
            {site.gongbang && <li>공방에서 방을 고르거나 만들어요.</li>}
            {site.gongbang && <li>잠긴 방은 숫자 4자리로 들어가요.</li>}
            <li>방 난이도는 초급, 중급, 고급이에요.</li>
            <li>문제 옆 점 다섯 개가 문제 난이도예요.</li>
            {/* ★★★ R128 — 유튜브 기출 */}
            <li>유튜브 기출 표시가 있는 문제는 점수와 포인트가 2배예요.</li>
            <li>미니게임은 방 설정에서 포함해요.</li>
            <li className="pc-only">
              <Icon icon={SkipForward} /> 넘기기 단축키는 <kbd>Alt+S</kbd>예요.
            </li>
            <li>
              <Icon icon={Link} /> 초대 링크나 6자리 코드로 들어와요.
            </li>
            <li>
              <Icon icon={Award} /> 업적 {ACHIEVEMENTS.length}종 — 프로필 → 전적과 업적
            </li>
          </ul>
          <button type="button" className="link-btn info-guide-btn" data-info-rules onClick={() => setView('rules')}>
            게임 규칙 보기
          </button>
          &emsp;
          <button type="button" className="link-btn info-guide-btn" data-info-tour onClick={() => replayTour()}>
            처음 안내 다시 보기
          </button>
        </>
      )}
      {tab === 'solo' && (
        <ul className="info-list" data-info-solo>
          <li>목숨 {SOLO.LIVES}개, 맞힐수록 어려워져요.</li>
          <li>한 문제는 {soloSec}초예요.</li>
          <li>화면을 벗어나면 그 문제는 실패예요.</li>
          {/* ★★★ R128 D-4 — 해설 때 일시정지 */}
          <li>해설에서는 일시정지할 수 있어요. 화면 밖으로 나가도 자동으로 멈추니 언제든지 이어 할 수 있어요.</li>
          <li className="pc-only">
            해설에서 <kbd>Enter</kbd>면 바로 다음 문제예요.
          </li>
          <li className="mobile-only">해설에서 [다음 문제]로 바로 가요.</li>
          <li>아이템은 판마다 0~{SOLO_ITEM_MAX}개씩 사요.</li>
          <li data-info-item-prices>{itemPrices}</li>
          <li>안 쓴 아이템은 끝나면 돌려받아요.</li>
          <li className="pc-only">
            아이템 단축키는 <kbd>Alt+1</kbd>, <kbd>2</kbd>, <kbd>3</kbd>이에요.
          </li>
          {site.belt && <li>최고 기록이 오르면 띠가 올라요.</li>}
          {site.belt && <li>띠는 {BELT_COLORS.length}색, 색마다 I~V 단계예요.</li>}
          {site.belt && (
            <li data-info-royal>
              {BELT_NAMES[SOLO_ROYAL_MIN_COLOR]}부터 '{SOLO_ROYAL_LABEL}'로 쉬운 구간을 건너뛰어요. 건너뛴 문제는 포인트가 없어요.
            </li>
          )}
        </ul>
      )}
      {tab === 'points' && (
        <div data-info-points>
          <p className="info-sub dim">버는 법</p>
          <ul className="info-list" data-info-points-earn>
            <li>같이 하기에서 맞히면 1P예요.</li>
            {site.solo && <li>혼자 하기에서 맞히면 {SOLO_POINTS_PER_CORRECT}P예요.</li>}
            {/* ★★★ R128 — 유튜브 기출 2배 */}
            <li>유튜브 기출 문제는 {VIDEO_POINTS}P예요(2배).</li>
            {site.solo && site.belt && <li>띠가 오르면 보너스 P예요.</li>}
            <li>미니게임 1~3위는 보너스 P예요.</li>
            <li>팀전에서 이기면 보너스 P예요.</li>
            <li>채택된 제보는 +{FEEDBACK_ADOPT_POINTS}P예요.</li>
            <li>가입 선물로 {SIGNUP_GIFT_POINTS}P를 드려요.</li>
          </ul>
          <p className="info-sub dim">쓰는 곳</p>
          <ul className="info-list" data-info-points-spend>
            <li>{drawPrice !== null ? `포인트샵 뽑기 한 번 ${drawPrice}P예요.` : '포인트샵에서 이모티콘을 뽑아요.'}</li>
            {site.solo && <li>혼자 하기 아이템을 사요.</li>}
            {drawOn && <li>캐치마인드 제시어 다시 뽑기(둘째부터)</li>}
          </ul>
        </div>
      )}
      {tab === 'emoji' && (
        <>
          <ul className="info-list pc-only" data-info-emoji>
            {EMOJI_HELP_LINES.pc.map((l) => (
              <li key={l}>{l}</li>
            ))}
            <li>{EMOJI_HELP_EXTRA.pc}</li>
            <li>이모티콘은 횟수 제한이 없어요.</li>
          </ul>
          <ul className="info-list mobile-only" data-info-emoji>
            {EMOJI_HELP_LINES.mobile.map((l) => (
              <li key={l}>{l}</li>
            ))}
            <li>{EMOJI_HELP_EXTRA.mobile}</li>
            <li>이모티콘은 횟수 제한이 없어요.</li>
          </ul>
          <button type="button" className="link-btn info-guide-btn" data-info-guide onClick={() => openEmojiHelp()}>
            안내 다시 보기
          </button>
        </>
      )}
      {tab === 'report' && (
        <ul className="info-list" data-info-report>
          <li>
            <Icon icon={Bug} /> 메뉴의 제보에서 보내요.
          </li>
          <li className="pc-only">
            제보 단축키는 <kbd>Alt+B</kbd>예요.
          </li>
          <li>최근 문제나 미니게임을 골라 제보해요.</li>
          <li>채택된 제보는 +{FEEDBACK_ADOPT_POINTS}P예요.</li>
        </ul>
      )}
      <button type="button" className="link-btn info-credit" data-credits-open onClick={() => setView('credits')}>
        출처와 라이선스
      </button>
    </>
  );
}
