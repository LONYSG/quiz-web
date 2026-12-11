// =============================================================================
// 게임 설정 (guide 7절 / docs/01-GAME-RULES.md 4장)
//
// ★ 방장만 바꿀 수 있고, 나머지에게는 같은 모양의 읽기 전용으로 보인다.
//   ★ 화면에서 막는 것은 편의일 뿐이다. 권한과 범위는 서버가 다시 검사한다 (guide 44절).
// ★ 검증은 shared/validateRoomSettings 하나만 쓴다 (화면과 서버가 어긋나지 않게).
//
// ★★★ R123 (찬종 첫 플레이 피드백 · "설명은 간결하게 · 설명하는 공간은 '안내' 메뉴에") —
//   · 게임 설명은 무슨 게임인지 한 줄만(GAME_LINE) · 규칙 나열 · 난이도 설명 · "낼 수 있는 문제 N개" 는 뺐다(규칙은 InfoText).
//   · 방식 = 퀴즈 · 노래(미니게임만은 TRIM.minigameOnly 로 끔) · 대결 = 개인전 / 팀전(다른 줄 · 늘 고를 수 있다 · 시작만 짝수).
//   · 캐치마인드 "문제 수" 10 · 20 · 30 · 50 · 라이어 "판 수" · 주제 고르기 · 미니게임 고르기 · 노래 연대 · 장르는 TRIM 으로 끔.
//   · 평소 안 뜨는 경고는 Notice 한 꼴.
// ★★ R035 — 카드 테두리를 없앴다. 로비 가운데 **카드 하나**(설정 + 게임 시작) 안에 들어간다.
// =============================================================================

import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { Socket } from 'socket.io-client';
import {
  DRAW,
  LIAR,
  LIAR_MODES,
  LIAR_MODE_LABEL,
  DIFFICULTY_LEVELS,
  GAME_TOPICS,
  selectableMinigameKeys,
  MINIGAME_ONLY_ROUNDS,
  minigameSlots,
  minigameInfo,
  RULES,
  validateRoomSettings,
  SONG_MODE,
  SONG_CATEGORIES,
  DEFAULT_SONG_SETTINGS,
  type DifficultyLevel,
  type GameTopic,
} from '@quiz/shared';
import type { RoomSettings } from './useRoom.js';
import Sheet from './Sheet.js';
import { useUiMode } from './uiMode.js';

import { usePopup } from './popup.js';
import TopicPicker, { loadLists } from './TopicPicker.js';
import SongSettings, { loadMetas } from './SongSettings.js';
import Notice from './Notice.js';
import Switch from './Switch.js';
import { siteInfo } from './site.js';
import type { MinigameKey, RoomKind, RoomMode } from '@quiz/shared';
import { settingsForMode, teamActive } from '@quiz/shared';
import ModeChange from './gongbang/ModeChange.js';
import { GAME_LINE } from './gongbang/kinds.js';
import Icon from './Icon.js';
import { SlidersHorizontal } from 'lucide-react';
import { ManageRows, useManageCtx } from './gongbang/RoomManage.js';

/** Q-10 확정: UI 에 프리셋을 제공한다 */
const PRESETS = [50, 100, 200] as const;
/** ★ R057 — 미니게임 수 프리셋 */
const MG_PRESETS = [5, 10, 20, 30, 50] as const; // ★ R066 — 2~50
/** ★ R123 — 캐치마인드 문제 수(그림 수) 네 버튼 */
const DRAW_PRESETS = [10, 20, 30, 50] as const;

interface Props {
  socket: Socket;
  settings: RoomSettings;
  settingsLocked: boolean;
  availableQuestionCount: number | null;
  isHost: boolean;
  /** ★ R079 — 팀전 */
  playerCount?: number;
  /** ★★★ R117 — 공방 방의 종류(없으면 옛 방 — 방식 칸 그대로). 있으면 맨 위 "방 종류" 줄 + [모드 바꾸기] · 방식 칸은 그 종류 안의 것만 */
  gongbangKind?: RoomKind | null;
}

export default function GameSettings({
  socket,
  settings,
  settingsLocked,
  availableQuestionCount,
  isHost,
  playerCount = 1,
  gongbangKind = null,
}: Props) {
  /**
   * ★ 입력 중인 값은 로컬 상태로 둔다 (숫자를 지우는 순간 커서가 튀지 않게).
   *   ★ 정본은 언제나 서버가 보낸 settings 다.
   */
  const [draft, setDraft] = useState<RoomSettings>(settings);
  useEffect(() => {
    setDraft(settings);
  }, [settings]);
  // ★★★ R125 B1 — 노래 곡 수 · 주제 목록을 방에 들어올 때 미리(모드를 바꿔 연 순간 숫자까지 다 그려져 있다)
  useEffect(() => {
    const t = setTimeout(() => {
      void loadMetas();
      if (!siteInfo().trim.topicPick) void loadLists();
    }, 500);
    return () => clearTimeout(t);
  }, []);

  const editable = isHost && !settingsLocked;
  const [modeOpen, setModeOpen] = usePopup('gb-mode');
  // ★★★ R135 E — "방 설정" 창 하나(PC · 휴대폰 — 방식 · 대결 · 미니게임 · 분야) · 연 칸의 줄로 · 분야 "전체"를 끄면 목록이 펼쳐짐(서버에 보내기 전)
  const [moreOpen, setMoreOpen] = usePopup('room-more');
  const [focusRow, setFocusRow] = useState<string | null>(null);
  const [customTopics, setCustomTopics] = useState(false);
  // ★★★ R138 D — 미니게임 종류도 같은 꼴("전체" 스위치를 끄면 목록이 펼쳐짐 · 서버에는 하나를 빼는 순간 보냄)
  const [customMg, setCustomMg] = useState(false);
  useEffect(() => {
    if (!moreOpen) {
      setCustomTopics(false);
      setCustomMg(false);
    }
  }, [moreOpen]);
  const mobile = useUiMode() === 'mobile';
  const valid = validateRoomSettings(draft, { trim: siteInfo().trim });

  /** 서버로 보낸다. 통과하지 못하는 값은 보내지 않는다 */
  const push = (next: RoomSettings) => {
    setDraft(next);
    const check = validateRoomSettings(next, { trim: siteInfo().trim });
    if (!check.ok) return;
    socket.emit('lobby.updateSettings', check.settings);
  };

  const shown = editable ? draft : settings;
  const shortage = availableQuestionCount !== null && shown.questionCount > availableQuestionCount;

  /** ★ 분야는 **마지막 하나는 끌 수 없다** (빈 선택 상태를 만들지 않는다 — R025 판단) */
  const [lastHint, setLastHint] = useState<'topic' | null>(null);
  // ★ R068 (찬종 #56) — 마지막 분야를 누르면 그 버튼이 흔들리고 아래 안내
  const [shake, setShake] = useState<string | null>(null);
  const bump = (k: string) => {
    setShake(null);
    window.requestAnimationFrame(() => setShake(k));
    window.setTimeout(() => setShake((s) => (s === k ? null : s)), 500);
  };
  /** ★★★ R069 — 난이도 = 초급 · 중급 · 고급 중 하나 */
  const pickLevel = (level: DifficultyLevel) => {
    if (draft.level === level) return;
    push({ ...draft, level });
  };
  const toggleTopic = (topic: GameTopic) => {
    const has = draft.topics.includes(topic);
    if (has && draft.topics.length === 1) {
      setLastHint('topic');
      bump(topic);
      return;
    }
    setLastHint(null);
    const next = has
      ? draft.topics.filter((t) => t !== topic)
      : GAME_TOPICS.map((i) => i.topic).filter((t) => t === topic || draft.topics.includes(t));
    push({ ...draft, topics: next });
  };
  /** ★★ R133 — 창 맨 위 "전체": 켬 = 전부 · 끔 = 첫 분야 하나만 남김(빈 선택 없음 — 안내를 같이 보인다) */
  const toggleAll = () => {
    if (draft.topics.length !== GAME_TOPICS.length) {
      setLastHint(null);
      push({ ...draft, topics: GAME_TOPICS.map((i) => i.topic) });
      return;
    }
    const first = GAME_TOPICS[0]!.topic;
    setLastHint('topic');
    bump(first);
    push({ ...draft, topics: [first] });
  };
  const topics = shown.topics ?? [];
  const allTopics = topics.length === GAME_TOPICS.length;
  // ★★★ R082 — 방식. 옛 설정(mode 없음)은 minigameOnly 로 · ★ R123 TRIM 이면 미니게임만 = 퀴즈
  const mode0 = shown.mode ?? (shown.minigameOnly === true ? 'minigame' : 'quiz');
  const mode = siteInfo().trim.minigameOnly && mode0 === 'minigame' ? 'quiz' : mode0;
  const liar = mode === 'liar';
  const drawM = mode === 'draw';
  const topicM = liar || drawM;
  const songM = mode === 'song';
  const songHidden = siteInfo().hidden.modes.includes('song');
  const liarMode = shown.liarMode ?? 'basic';
  const liarLaps = shown.liarLaps ?? LIAR.LAPS.DEFAULT;
  const mgOnly = mode === 'minigame';
  const roundsMin = drawM ? DRAW.ROUNDS.MIN : liar ? LIAR.ROUNDS.MIN : MINIGAME_ONLY_ROUNDS.MIN;
  const roundsMax = drawM ? DRAW.ROUNDS.MAX : liar ? LIAR.ROUNDS.MAX : MINIGAME_ONLY_ROUNDS.MAX;
  const clampFor = (k: 'draw' | 'liar', n: number | undefined) => {
    const R = k === 'draw' ? DRAW.ROUNDS : LIAR.ROUNDS;
    // ★ R123 — 캐치마인드는 네 버튼 중 하나로(옛 값이 버튼에 없으면 기본 10)
    if (k === 'draw') return DRAW_PRESETS.includes(n as (typeof DRAW_PRESETS)[number]) ? (n as number) : R.DEFAULT;
    return Math.min(R.MAX, Math.max(R.MIN, Number.isFinite(n) ? (n as number) : R.DEFAULT));
  };
  const mgRounds = shown.minigameRounds ?? MINIGAME_ONLY_ROUNDS.DEFAULT;
  const keysOf = (s: RoomSettings) => s.minigameKeys ?? selectableMinigameKeys();
  // ★★★ R079 — 팀전 · ★ R123 늘 고를 수 있다(시작만 짝수 인원 — 시작 버튼 아래 한 줄)
  const teamOn = teamActive(shown);
  /** ★★★ R139 1-C — 방식 바꾸기 한 곳(shared settingsForMode) — 퀴즈 · 노래 설정은 그대로 남는다(팀전도 지우지 않는다) */
  const toMode = (k: RoomMode): RoomSettings =>
    settingsForMode(draft, k, { liarRounds: (n) => clampFor('liar', n), drawRounds: (n) => clampFor('draw', n), allKeys: () => keysOf(draft) });
  /** ★ R117 — 모드 바꾸기 = 그 종류의 첫 방식으로(옛 방식 버튼과 같은 값) */
  const toKind = (k: RoomKind) => {
    setModeOpen(false);
    push(toMode(k));
  };
  const gbQuiz = gongbangKind === 'quiz';
  const modeName = songM ? '노래' : drawM ? '캐치마인드' : liar ? '라이어' : mgOnly ? '미니게임만' : '퀴즈';
  const line = GAME_LINE[songM ? 'song' : drawM ? 'draw' : liar ? 'liar' : 'quiz'];

  const modeBtn = (key: string, on: boolean, label: string, next: () => RoomSettings) => (
    <button
      key={key}
      type="button"
      data-mode={key}
      aria-pressed={on}
      className={on ? 'preset active' : 'preset'}
      onClick={() => !on && push(next())}
    >
      {label}
    </button>
  );

  // ★★★ R142 D1 (찬종 12-06 "방관리 버튼이 너무 크게 · '방 관리'라는 말도 필요 없고 문제 수 5문제와 같은 라인 맨 우측") —
  //   방장 · 공방 방에게만 · 카드 첫 줄(퀴즈 = 문제 수 · 라이어 = 모드 · 캐치 · 미니게임만 = 판 수 · 노래 = 곡 수) 맨 오른쪽 작은 동그라미 아이콘 단추(PC · 휴대폰 같은 자리 · 같은 꼴)
  const manageCtx = useManageCtx();
  const showManage = manageCtx !== null && manageCtx.gongbang && !manageCtx.inGame;
  const [manageOpen, setManageOpen] = usePopup('room-manage');
  const manageBtn = showManage ? (
    <button type="button" className="set-manage-btn" data-room-manage aria-haspopup="dialog" aria-label="방 관리" title="방 관리" onClick={() => setManageOpen(true)}>
      <Icon icon={SlidersHorizontal} />
    </button>
  ) : null;
  const manageOn = (row: 'count' | 'liar' | 'rounds' | 'song') => (row === (liar ? 'liar' : drawM || mgOnly ? 'rounds' : songM ? 'song' : 'count') ? manageBtn : null);

  // ───────────────────────── 줄 부품(PC 카드 · 휴대폰 카드 · "자세히" 창이 같은 부품을 쓴다) ─────────────────────────
  /** (★★★ R117 의 "방 종류 + [모드 바꾸기]" 줄은 ★★★ R135 D-3 이 ☰ → 방 관리 "방 종류 ›"로 옮겼다 — 창(ModeChange)은 그대로 여기서 연다 · popup 'gb-mode') */
  /** 방식 — 공방 캐치 · 라이어 방은 방식 칸이 비어 줄째 숨긴다 · ★ R132 같은 글을 이 줄의 title 로도 */
  const modeRow = (
    <div className={gongbangKind && !gbQuiz ? 'set-row mode-row gb-hide' : 'set-row mode-row'} title={line} data-focus-row="mode">
      <span className="set-label">방식</span>
      <div className="preset-row">
        {editable && gongbangKind && !gbQuiz ? null : editable ? (
          <>
            {modeBtn('quiz', mode === 'quiz', '퀴즈', () => toMode('quiz'))}
            {!siteInfo().trim.minigameOnly &&
              modeBtn('minigame', mgOnly, '미니게임만', () => toMode('minigame'))}
            {!gongbangKind && modeBtn('liar', liar, '라이어', () => toMode('liar'))}
            {!gongbangKind && modeBtn('draw', drawM, '캐치마인드', () => toMode('draw'))}
            {/* ★ R109 — 공개 주소에서는 노래 방식이 없다(지인 전용 · 서버도 막는다) */}
            {!songHidden && modeBtn('song', songM, '노래', () => toMode('song'))}
          </>
        ) : gongbangKind && !gbQuiz ? null : (
          <span className="set-value" data-mode-value>{modeName}</span>
        )}
      </div>
    </div>
  );
  /** ★ R123 — 무슨 게임인지 한 줄만 */
  const gameLine = (
    <p className="set-note dim game-line" data-game-line={mode} data-wrap-ok>
      {line}
    </p>
  );
  /** ★★ R123 — 대결: 개인전 / 팀전(캐치 · 라이어는 줄이 없다) */
  const teamRow = !topicM && (
    <div className="set-row team-row" data-team-row data-focus-row="team">
      <span className="set-label">대결</span>
      <div className="preset-row">
        {editable ? (
          <>
            <button type="button" data-team-solo aria-pressed={!teamOn} className={!teamOn ? 'preset active' : 'preset'} onClick={() => teamOn && push({ ...draft, teamMode: false })}>
              개인전
            </button>
            <button type="button" data-team-toggle aria-pressed={teamOn} className={teamOn ? 'preset active team-toggle' : 'preset team-toggle'} onClick={() => !teamOn && push({ ...draft, teamMode: true })}>
              팀전
            </button>
            {teamOn && (
              <button type="button" className="preset team-auto" data-team-auto onClick={() => socket.emit('lobby.autoTeams', {})}>
                자동 배정
              </button>
            )}
          </>
        ) : (
          <span className="set-value" data-team-chip={teamOn ? '' : undefined}>
            {teamOn ? '팀전' : '개인전'}
          </span>
        )}
      </div>
    </div>
  );
  /** ★ R088 — 라이어 모드(기본형 · 바보형) + 제시어 주제(TRIM 이면 없음) */
  const liarRows = liar && (
    <>
      <div className="set-row liar-mode-row" data-liar-mode-row>
        <span className="set-label">모드</span>
        {editable ? (
          <div className="preset-row">
            {LIAR_MODES.map((m) => (
              <button
                key={m}
                type="button"
                data-liar-mode-btn={m}
                aria-pressed={liarMode === m}
                className={liarMode === m ? 'preset active' : 'preset'}
                onClick={() => liarMode !== m && push({ ...draft, liarMode: m })}
              >
                {LIAR_MODE_LABEL[m]}
              </button>
            ))}
          </div>
        ) : (
          <span className="set-value" data-liar-mode-chip>
            {LIAR_MODE_LABEL[liarMode]}
          </span>
        )}
        {manageOn('liar')}
      </div>
      {/* ★★★ R142 F5 (찬종 12-06 "설명 바퀴 1,2 만") — 설명 바퀴 1 · 2(알약 둘 · 기본 1) */}
      <div className="set-row liar-laps-row" data-liar-laps-row>
        <span className="set-label">설명</span>
        {editable ? (
          <div className="preset-row">
            {[1, 2].map((n) => (
              <button
                key={n}
                type="button"
                data-liar-laps-btn={n}
                aria-pressed={liarLaps === n}
                className={liarLaps === n ? 'preset active' : 'preset'}
                onClick={() => liarLaps !== n && push({ ...draft, liarLaps: n })}
              >
                {n}바퀴
              </button>
            ))}
          </div>
        ) : (
          <span className="set-value" data-liar-laps-chip>
            {liarLaps}바퀴
          </span>
        )}
      </div>
      {!siteInfo().trim.topicPick && <TopicPicker kind="liar" picked={shown.liarTopics} editable={editable} onChange={(next) => push({ ...draft, liarTopics: next })} />}
    </>
  );
  const drawTopics = drawM && !siteInfo().trim.topicPick && <TopicPicker kind="draw" picked={shown.drawTopics} editable={editable} onChange={(next) => push({ ...draft, drawTopics: next })} />;
  const songValue = { songCount: shown.songCount ?? SONG_MODE.ROUNDS.DEFAULT, songCategories: shown.songCategories ?? DEFAULT_SONG_SETTINGS.songCategories, songDecades: shown.songDecades ?? DEFAULT_SONG_SETTINGS.songDecades, songLegend: shown.songLegend ?? true, songGenres: shown.songGenres ?? DEFAULT_SONG_SETTINGS.songGenres };
  const song = (part: 'all' | 'count' | 'rest') => songM && <SongSettings part={part} value={songValue} editable={editable} onChange={(next) => push({ ...draft, ...next })} trailing={part !== 'rest' ? manageOn('song') : null} />;
  /** ★ R123 — 캐치마인드 "문제 수"(네 버튼) · 라이어 "판 수" · 미니게임만 "미니게임 수" */
  const roundsRow = (mgOnly || topicM) && (
    <div className="set-row" data-rounds-row>
      <span className="set-label">{drawM ? '문제 수' : liar ? '판 수' : '미니게임 수'}</span>
      {editable ? (
        <div className="preset-row">
          {!drawM && (
            <input
              type="number"
              className="count-input mg-rounds-input"
              inputMode="numeric"
              min={roundsMin}
              max={roundsMax}
              aria-label={`${liar ? '판 수' : '미니게임 수'} (${roundsMin}~${roundsMax})`}
              value={Number.isFinite(draft.minigameRounds) ? draft.minigameRounds : ''}
              onChange={(e) => push({ ...draft, minigameRounds: Number.parseInt(e.target.value, 10) })}
            />
          )}
          {(drawM ? DRAW_PRESETS : MG_PRESETS.filter((n) => n <= roundsMax)).map((n) => (
            <button
              key={n}
              type="button"
              data-rounds={n}
              className={draft.minigameRounds === n ? 'preset active' : 'preset'}
              onClick={() => push({ ...draft, minigameRounds: n })}
            >
              {n}
            </button>
          ))}
        </div>
      ) : (
        <span className="set-value mono">
          {mgRounds}
          {drawM ? '문제' : liar ? '판' : '개'}
        </span>
      )}
      {manageOn('rounds')}
    </div>
  );
  /**
   * 문제 수 — ★★ R133 B-2: 한 줄 안에(입력칸 + 50 · 100 + 셋째 칸). 셋째 칸 = 200, 낼 수 있는 문제가 200 보다 적으면 "최대 (N)".
   * 옛 꼴은 200 옆에 "최대 (200)" 이 늘 붙어(같은 값) 넷째 칸이 둘째 줄로 내려갔다.
   */
  const capN = availableQuestionCount !== null && availableQuestionCount > 0 ? Math.min(availableQuestionCount, RULES.QUESTION_COUNT_MAX) : null;
  const countRow = mode === 'quiz' && (
    <div className="set-row count-row">
      <span className="set-label">문제 수</span>
      {editable ? (
        <div className="preset-row">
          <input
            type="number"
            className="count-input"
            inputMode="numeric"
            min={RULES.QUESTION_COUNT_MIN}
            max={RULES.QUESTION_COUNT_MAX}
            aria-label={`문제 수 (${RULES.QUESTION_COUNT_MIN}~${RULES.QUESTION_COUNT_MAX})`}
            value={Number.isFinite(draft.questionCount) ? draft.questionCount : ''}
            onChange={(e) => push({ ...draft, questionCount: Number.parseInt(e.target.value, 10) })}
          />
          {/* ★ Q-10 확정: 50 / 100 / 200 프리셋 */}
          {PRESETS.filter((n) => n !== RULES.QUESTION_COUNT_MAX || capN === null || capN >= RULES.QUESTION_COUNT_MAX).map((n) => (
            <button key={n} type="button" className={draft.questionCount === n ? 'preset active' : 'preset'} onClick={() => push({ ...draft, questionCount: n })}>
              {n}
            </button>
          ))}
          {capN !== null && capN < RULES.QUESTION_COUNT_MAX && (
            <button type="button" className={draft.questionCount === capN ? 'preset active' : 'preset'} data-count-max onClick={() => push({ ...draft, questionCount: capN })}>
              최대 ({capN})
            </button>
          )}
        </div>
      ) : (
        <span className="set-value mono">{settings.questionCount}문제</span>
      )}
      {manageOn('count')}
    </div>
  );
  /** ★ 출제 가능 수 (Q-21) — ★ R123 모자랄 때만 */
  const shortageNote = mode === 'quiz' && shortage && (
    <Notice tone="bad" name="avail" className="avail-line">
      지금 낼 수 있는 문제는 {availableQuestionCount}개예요
      <br />
      문제 수를 줄여야 시작할 수 있어요
    </Notice>
  );
  /** ★★★ 난이도 (R069) — 초급 · 중급 · 고급 중 하나
   *  ★ R151 B-2 (R150 gpt 사진 검수 4 — 손님에게 칩 셋이 다 보여 누를 수 있는 것처럼 보였다) — 손님은 고른 값만 글로(바로 위 "문제 수 20문제" 줄과 같은 꼴) · 방장은 칩 셋 그대로 */
  const levelRow = mode === 'quiz' && (
    <div className="set-row level-row">
      <span className="set-label">난이도</span>
      {editable ? (
        <div className="preset-row" role="radiogroup" aria-label="난이도">
          {DIFFICULTY_LEVELS.map((info) => {
            const on = shown.level === info.level;
            return (
              <button key={info.level} type="button" role="radio" data-level={info.level} aria-checked={on} className={on ? 'preset active' : 'preset'} onClick={() => pickLevel(info.level)}>
                {info.label}
              </button>
            );
          })}
        </div>
      ) : (
        <span className="set-value" data-level-value={shown.level}>
          {DIFFICULTY_LEVELS.find((info) => info.level === shown.level)?.label ?? '-'}
        </span>
      )}
    </div>
  );
  /**
   * ★★ R133 B-2 (찬종 12-01 "'분야'를 저렇게 나열하는 식으로 하지 마" · docs/26 2절 — 여덟 · 여러 개 고름 = 요약 한 줄 + 창)
   *   창 안 = 맨 위 "전체" + 분야 여덟(누를 때마다 바로 반영 — 방 사람 모두에게) · 마지막 하나는 끌 수 없다(흔들림 + 안내 — R068 그대로)
   */
  /**
   * ★★★ R135 E-2 (찬종 12-01 사진 9 "카테고리를 저런 버튼식으로 나열하니까 굉장히 못생겼어" · 샘플 E-2 · eBay Playbook · SAP Fiori · Baymard —
   *   고를 것이 많고 여러 개를 고를 때는 알약 나열이 아니라 체크 목록) — "전체" 스위치가 켜져 있으면 목록을 숨기고, 끄면 두 줄 체크 목록이 펼쳐진다.
   *   ★ 끄는 것만으로는 서버에 아무것도 보내지 않는다(목록만 펼침) — 하나를 빼는 순간 보낸다 · 마지막 하나는 뺄 수 없다(흔들림 + 안내 — R068 그대로)
   */
  const allOn = allTopics && !customTopics;
  const topicBlock = mode === 'quiz' && (
    <>
      <div className="set-row topic-sheet-row" data-focus-row="topics">
        <span className="set-label">분야</span>
        <span className="set-value" data-topic-sum>
          {allOn ? '전체' : `${topics.length}개 고름`}
        </span>
        <Switch
          checked={allOn}
          disabled={!editable}
          label="분야 전체"
          data={{ 'data-topic-all': '' }}
          onChange={(on) => {
            if (on) {
              setCustomTopics(false);
              if (!allTopics) toggleAll();
            } else setCustomTopics(true);
          }}
        />
      </div>
      {!allOn && (
        <div className="topic-checks" role="group" aria-label="분야" data-topic-list>
          {GAME_TOPICS.map((info) => {
            const on = topics.includes(info.topic);
            return (
              <label key={info.topic} className={`topic-check-row${shake === info.topic ? ' shake' : ''}`}>
                <input type="checkbox" data-topic={info.topic} aria-pressed={on} checked={on} disabled={!editable} onChange={() => toggleTopic(info.topic)} />
                <span>{info.label}</span>
              </label>
            );
          })}
          {lastHint === 'topic' && (
            <Notice name="last-topic">
              분야는 하나는 남겨야 해요
              <br />
              다른 분야를 먼저 켜 주세요
            </Notice>
          )}
        </div>
      )}
    </>
  );
  /** ★★★ R050 — 미니게임 포함 · ★★★ R135 E-1 — 켬/끔 = 스위치(docs/26 2절 "둘 = 스위치")
   *  ★★★ R138 D (찬종 12-03 "미니게임 종류 선택도 할 수 있게") — 켜면 아래 "종류 전체" 스위치 · 끄면 체크 목록(분야와 같은 꼴 · 알약 나열 없음) */
  const mgAllKeys = selectableMinigameKeys();
  const mgKeys = shown.minigameKeys ?? mgAllKeys;
  const mgAllOn = mgKeys.length >= mgAllKeys.length && !customMg;
  const [mgShake, setMgShake] = useState<string | null>(null);
  const [mgLast, setMgLast] = useState(false);
  const toggleMg = (k: MinigameKey) => {
    const cur = draft.minigameKeys ?? mgAllKeys;
    const has = cur.includes(k);
    if (has && cur.length === 1) {
      setMgLast(true);
      setMgShake(null);
      window.requestAnimationFrame(() => setMgShake(k));
      window.setTimeout(() => setMgShake((s) => (s === k ? null : s)), 500);
      return;
    }
    setMgLast(false);
    push({ ...draft, minigameKeys: has ? cur.filter((x) => x !== k) : mgAllKeys.filter((x) => x === k || cur.includes(x)) });
  };
  const mgRow = !topicM && !songM && (
    <>
      <div className="set-row mg-set-row" data-focus-row="mg">
        <span className="set-label">미니게임</span>
        <div className="preset-row">
          {mgOnly ? null : (
            <Switch
              checked={shown.minigames === true}
              disabled={!editable}
              label="미니게임 포함"
              onChange={(on) => push({ ...draft, minigames: on, minigameKeys: siteInfo().trim.minigamePick ? mgAllKeys : (draft.minigameKeys ?? mgAllKeys) })}
            />
          )}
        </div>
      </div>
      {!siteInfo().trim.minigamePick && (shown.minigames || mgOnly) && (
        <>
          <div className="set-row topic-sheet-row" data-focus-row="mg-kinds">
            <span className="set-label">종류</span>
            <span className="set-value" data-mg-sum title={mgKeys.map((k) => minigameInfo(k).name).join(', ')}>
              {mgAllOn ? '전체' : `${mgKeys.length}개 고름`}
            </span>
            <Switch
              checked={mgAllOn}
              disabled={!editable}
              label="미니게임 종류 전체"
              data={{ 'data-mg-all': '' }}
              onChange={(on) => {
                setMgLast(false);
                if (on) {
                  setCustomMg(false);
                  if (mgKeys.length < mgAllKeys.length) push({ ...draft, minigameKeys: mgAllKeys });
                } else setCustomMg(true);
              }}
            />
          </div>
          {!mgAllOn && (
            <div className="topic-checks" role="group" aria-label="미니게임 종류" data-mg-list>
              {mgAllKeys.map((k) => {
                const on = mgKeys.includes(k);
                return (
                  <label key={k} className={`topic-check-row${mgShake === k ? ' shake' : ''}`}>
                    <input type="checkbox" data-mg-key={k} aria-pressed={on} checked={on} disabled={!editable} onChange={() => toggleMg(k)} />
                    <span>{minigameInfo(k).name}</span>
                  </label>
                );
              })}
              {mgLast && <Notice name="last-mg">미니게임은 하나는 남겨야 해요</Notice>}
            </div>
          )}
        </>
      )}
    </>
  );
  // ★ R138 끝 점검 — 문제 수가 비었으면(잘못된 값 알림이 이미 뜸) 이 알림은 겹쳐 띄우지 않는다(360×600 두 줄 알림 8px 넘침)
  const mgSlotsNote = !topicM && !songM && shown.minigames && !mgOnly && valid.ok && minigameSlots(Number.isFinite(shown.questionCount) ? shown.questionCount : 0).length === 0 && (
    <Notice name="mg-slots">문제가 5개 이상이어야 미니게임이 나와요</Notice>
  );
  const invalidNote = editable && !valid.ok && <Notice tone="bad" name="invalid">{valid.message}</Notice>;

  // ───────────────────────── ★★★ R135 D (찬종 12-01 사진 8 · 11 "개인전/분야/미니게임 여부 가 구분이 전혀 안되잖아" · 13 "각 기능은 고정된 자리에" · 샘플 D-2) ─────────────────────────
  //   카드(휴대폰 · PC 같은 꼴 — P-0) = 자주 바꾸는 줄(문제 수 · 난이도 / 캐치 · 라이어는 그 방의 줄) + 요약 칸 셋(대결 | 분야 | 미니게임) · [게임 시작]은 Lobby 가 맨 아래.
  //   칸을 누르면 "방 설정" 창 하나(누른 칸의 줄로) · 분야 값은 이름 대신 개수(길이가 늘 같다 — "…" 없음) · 방 종류(모드 바꾸기)는 ☰ → 방 관리(G).
  //   손님에게는 같은 칸(값만) — 누르면 같은 창이 읽기 전용으로.
  const quizKind = !topicM; // 퀴즈 방(퀴즈 · 노래 · 미니게임만) — 캐치 · 라이어 방은 고를 것이 적어 칸이 없다(D-7)
  const songCats = songValue.songCategories;
  const cells: { k: string; name: string; val: string }[] = !quizKind
    ? []
    : [
        ...(songM || mgOnly ? [{ k: 'mode', name: '방식', val: modeName }] : []),
        { k: 'team', name: '대결', val: teamOn ? '팀전' : '개인전' },
        ...(mode === 'quiz' ? [{ k: 'topics', name: '분야', val: allTopics ? '전체' : `${topics.length}개` }] : []),
        ...(songM ? [{ k: 'song', name: '분류', val: songCats.length === SONG_CATEGORIES.length ? '전체' : `${songCats.length}개` }] : []),
        ...(mode === 'quiz' ? [{ k: 'mg', name: '미니게임', val: !shown.minigames ? '끔' : mgKeys.length >= mgAllKeys.length || siteInfo().trim.minigamePick ? '켬' : `${mgKeys.length}개` }] : []),
      ];
  const openAt = (k: string) => {
    setFocusRow(k);
    setMoreOpen(true);
  };
  // ★★★ R139 1-G (찬종 12-04 "방관리 메뉴가 '설정'에 들어가있는건 좀 찾기 어려운거 같아. 로비 화면에서 할 수 있도록") —
  //   [방 설정] 요약 칸 줄 끝에 "방 관리" 칸(방장 · 공방 방에게만 · 다른 사람에게는 자리도 없음) → 창 하나(정원 · 방 잠금 · 방 종류) · PC 가운데 · 휴대폰 아래 끝
  const sumCells = cells.length > 0 && (
    <div className="sum-cells" role="group" aria-label="방 설정 요약" data-sum-cells>
      {cells.map((c) => (
        <button
          key={c.k}
          type="button"
          className="sum-cell"
          data-sum={c.k}
          data-wrap-ok
          aria-haspopup="dialog"
          aria-label={`${c.name} ${c.val} — ${editable ? '바꾸기' : '보기'}`}
          title={c.k === 'topics' ? topicNames(topics) : undefined}
          onClick={() => openAt(c.k)}
        >
          <small>{c.name}</small>
          <b data-topic-sum={c.k === 'topics' ? '' : undefined}>{c.val}</b>
        </button>
      ))}
    </div>
  );

  return (
    <div className={editable ? 'settings' : 'settings readonly'} data-settings-mode={mode} data-settings-ui={mobile ? 'mobile' : 'pc'}>
      {!gongbangKind && modeRow}
      {liarRows}
      {drawTopics}
      {roundsRow}
      {song('count')}
      {countRow}
      {shortageNote}
      {levelRow}
      {sumCells}
      {mgSlotsNote}
      {invalidNote}
      {manageOpen && showManage && (
        <SetSheet id="room-manage" title="방 관리" onClose={() => setManageOpen(false)}>
          <ManageRows />
        </SetSheet>
      )}
      {modeOpen && gongbangKind && <ModeChange current={gongbangKind} onPick={toKind} onClose={() => setModeOpen(false)} />}
      {moreOpen && quizKind && (
        <SetSheet id="room-more" title="방 설정" focus={focusRow} onClose={() => setMoreOpen(false)}>
          {/* E-1 차례: 방식(+ 한 줄 설명) · 대결 · 미니게임 · 분야 / 노래: 방식 · 대결 · 분류 · 연대 … — 코드 방(공방 아님)은 방식 줄이 카드에 있다 */}
          {gbQuiz && modeRow}
          {gbQuiz && gameLine}
          {teamRow}
          {song('rest')}
          {mgRow}
          {topicBlock}
        </SetSheet>
      )}
    </div>
  );
}

/** 분야 이름 전부(요약 칸 title) — ★ R135 D-2 칸의 값은 개수만("전체" · "4개") */
function topicNames(topics: readonly string[]): string {
  const names = GAME_TOPICS.filter((t) => topics.includes(t.topic)).map((t) => t.label);
  return names.length === GAME_TOPICS.length ? '전체' : names.join(', ');
}

/** ★★ R133 — 설정 창(창 틀 하나 Sheet) · ★ R135 D-2 — 연 칸의 줄(data-focus-row)이 보이게 */
function SetSheet({ id, title, focus = null, onClose, children }: { id: string; title: string; focus?: string | null; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    if (!focus) return;
    const t = window.setTimeout(() => document.querySelector(`.set-sheet [data-focus-row="${focus}"]`)?.scrollIntoView({ block: 'nearest' }), 30);
    return () => window.clearTimeout(t);
  }, [focus]);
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
  return createPortal(
    <div
      className="modal-back popup-back clear"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <Sheet id={id} className="modal set-sheet" title={title} onClose={onClose}>
        <div className="settings sheet-settings">{children}</div>
      </Sheet>
    </div>,
    document.body,
  );
}
