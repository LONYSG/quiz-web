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
import { Check, ChevronRight, Gamepad2 } from 'lucide-react';
import Sheet from './Sheet.js';
import { useUiMode } from './uiMode.js';
import Icon from './Icon.js';
import { usePopup } from './popup.js';
import MinigameCatalog from './minigame/MinigameCatalog.js';
import TopicPicker, { loadLists } from './TopicPicker.js';
import SongSettings, { loadMetas } from './SongSettings.js';
import Notice from './Notice.js';
import { siteInfo } from './site.js';
import { ArrowLeftRight } from 'lucide-react';
import type { RoomKind } from '@quiz/shared';
import ModeChange from './gongbang/ModeChange.js';
import { GAME_LINE, KIND_ICON, KIND_LABEL } from './gongbang/kinds.js';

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
  const [catOpen, setCatOpen] = usePopup('minigame-catalog');
  const [modeOpen, setModeOpen] = usePopup('gb-mode');
  // ★★ R133 B — 분야 창(PC · 요약 줄이 연다) · "자세히" 창(휴대폰 — 방식 · 대결 · 분야 · 미니게임)
  const [topicsOpen, setTopicsOpen] = usePopup('topics');
  const [moreOpen, setMoreOpen] = usePopup('room-more');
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
  const teamOn = shown.teamMode === true;
  /** ★ R117 — 모드 바꾸기 = 그 종류의 첫 방식으로(옛 방식 버튼과 같은 값) */
  const toKind = (k: RoomKind) => {
    setModeOpen(false);
    if (k === 'quiz') push({ ...draft, mode: 'quiz', minigameOnly: false });
    else push({ ...draft, mode: k, minigameOnly: false, teamMode: false, minigameRounds: clampFor(k, draft.minigameRounds) });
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

  // ───────────────────────── 줄 부품(PC 카드 · 휴대폰 카드 · "자세히" 창이 같은 부품을 쓴다) ─────────────────────────
  /** ★★★ R117 — 공방 방: 방 종류 + [모드 바꾸기](방장 · 대기실) */
  const kindRow = gongbangKind && (
    <div className="set-row gb-kind-row" data-gb-kind-row={gongbangKind} title={line}>
      <span className="set-label">방 종류</span>
      <div className="preset-row mode-now">
        <span className={`kind-tag k-${gongbangKind}`}>
          <Icon icon={KIND_ICON[gongbangKind]} /> {KIND_LABEL[gongbangKind]}
        </span>
        {isHost && (
          <button
            type="button"
            className="preset"
            data-gb-mode-btn
            disabled={!editable}
            title={editable ? undefined : '이 판이 끝나면 바꿀 수 있어요'}
            onClick={() => setModeOpen(true)}
          >
            <Icon icon={ArrowLeftRight} /> 모드 바꾸기
          </button>
        )}
      </div>
    </div>
  );
  /** 방식 — 공방 캐치 · 라이어 방은 방식 칸이 비어 줄째 숨긴다 · ★ R132 같은 글을 이 줄의 title 로도 */
  const modeRow = (
    <div className={gongbangKind && !gbQuiz ? 'set-row mode-row gb-hide' : 'set-row mode-row'} title={line}>
      <span className="set-label">방식</span>
      <div className="preset-row">
        {editable && gongbangKind && !gbQuiz ? null : editable ? (
          <>
            {modeBtn('quiz', mode === 'quiz', '퀴즈', () => ({ ...draft, mode: 'quiz', minigameOnly: false }))}
            {!siteInfo().trim.minigameOnly &&
              modeBtn('minigame', mgOnly, '미니게임만', () => ({ ...draft, mode: 'minigame', minigameOnly: true, minigameKeys: keysOf(draft), minigameRounds: draft.minigameRounds ?? MINIGAME_ONLY_ROUNDS.DEFAULT }))}
            {!gongbangKind && modeBtn('liar', liar, '라이어', () => ({ ...draft, mode: 'liar', minigameOnly: false, teamMode: false, minigameRounds: clampFor('liar', draft.minigameRounds) }))}
            {!gongbangKind && modeBtn('draw', drawM, '캐치마인드', () => ({ ...draft, mode: 'draw', minigameOnly: false, teamMode: false, minigameRounds: clampFor('draw', draft.minigameRounds) }))}
            {/* ★ R109 — 공개 주소에서는 노래 방식이 없다(지인 전용 · 서버도 막는다) */}
            {!songHidden && modeBtn('song', songM, '노래', () => ({ ...draft, mode: 'song', minigameOnly: false }))}
          </>
        ) : gongbangKind && !gbQuiz ? null : (
          <span className="chip on">{modeName}</span>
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
    <div className="set-row team-row" data-team-row>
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
          <span className="chip on" data-team-chip={teamOn ? '' : undefined}>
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
          <span className="chip on" data-liar-mode-chip>
            {LIAR_MODE_LABEL[liarMode]}
          </span>
        )}
      </div>
      {!siteInfo().trim.topicPick && <TopicPicker kind="liar" picked={shown.liarTopics} editable={editable} onChange={(next) => push({ ...draft, liarTopics: next })} />}
    </>
  );
  const drawTopics = drawM && !siteInfo().trim.topicPick && <TopicPicker kind="draw" picked={shown.drawTopics} editable={editable} onChange={(next) => push({ ...draft, drawTopics: next })} />;
  const songValue = { songCount: shown.songCount ?? SONG_MODE.ROUNDS.DEFAULT, songCategories: shown.songCategories ?? DEFAULT_SONG_SETTINGS.songCategories, songDecades: shown.songDecades ?? DEFAULT_SONG_SETTINGS.songDecades, songLegend: shown.songLegend ?? true, songGenres: shown.songGenres ?? DEFAULT_SONG_SETTINGS.songGenres };
  const song = (part: 'all' | 'count' | 'rest') => songM && <SongSettings part={part} value={songValue} editable={editable} onChange={(next) => push({ ...draft, ...next })} />;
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
  /** ★★★ 난이도 (R069) — 초급 · 중급 · 고급 중 하나 */
  const levelRow = mode === 'quiz' && (
    <div className="set-row level-row">
      <span className="set-label">난이도</span>
      <div className="preset-row" role="radiogroup" aria-label="난이도">
        {DIFFICULTY_LEVELS.map((info) => {
          const on = shown.level === info.level;
          return editable ? (
            <button key={info.level} type="button" role="radio" data-level={info.level} aria-checked={on} className={on ? 'preset active' : 'preset'} onClick={() => pickLevel(info.level)}>
              {info.label}
            </button>
          ) : (
            <span key={info.level} data-level={info.level} className={on ? 'chip on' : 'chip'}>
              {info.label}
            </span>
          );
        })}
      </div>
    </div>
  );
  /**
   * ★★ R133 B-2 (찬종 12-01 "'분야'를 저렇게 나열하는 식으로 하지 마" · docs/26 2절 — 여덟 · 여러 개 고름 = 요약 한 줄 + 창)
   *   창 안 = 맨 위 "전체" + 분야 여덟(누를 때마다 바로 반영 — 방 사람 모두에게) · 마지막 하나는 끌 수 없다(흔들림 + 안내 — R068 그대로)
   */
  const topicList = (
    <div className="topic-list" role="group" aria-label="분야" data-topic-list>
      <button type="button" data-topic-all aria-pressed={allTopics} disabled={!editable} className={allTopics ? 'preset active topic-item all' : 'preset topic-item all'} onClick={toggleAll}>
        <Icon icon={Check} className="topic-check" /> 전체
      </button>
      {GAME_TOPICS.map((info) => {
        const on = topics.includes(info.topic);
        return (
          <button
            key={info.topic}
            type="button"
            data-topic={info.topic}
            aria-pressed={on}
            disabled={!editable}
            className={`${on ? 'preset active' : 'preset'} topic-item${shake === info.topic ? ' shake' : ''}`}
            onClick={() => toggleTopic(info.topic)}
          >
            <Icon icon={Check} className="topic-check" /> {info.label}
          </button>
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
  );
  const topicSum = topicSummary(topics);
  /** PC — 분야 줄 = "분야  전체 ›" (누르면 창) */
  const topicRow = mode === 'quiz' && (
    <div className="set-row topic-sum-row">
      <span className="set-label">분야</span>
      <button type="button" className="preset set-more" data-topic-open aria-haspopup="dialog" title={topicNames(topics)} onClick={() => setTopicsOpen(true)}>
        <span className="set-more-val" data-topic-sum>
          {topicSum}
        </span>
        <Icon icon={ChevronRight} />
      </button>
    </div>
  );
  /** ★★★ R050 — 미니게임 포함 · ★ R123 고르기 버튼 없음(TRIM.minigamePick) */
  const mgRow = !topicM && !songM && (
    <div className="set-row mg-set-row">
      <span className="set-label">미니게임</span>
      <div className="preset-row">
        {mgOnly ? null : editable ? (
          <label className="mg-check">
            <input
              type="checkbox"
              checked={shown.minigames === true}
              onChange={(e) => push({ ...draft, minigames: e.target.checked, minigameKeys: siteInfo().trim.minigamePick ? selectableMinigameKeys() : (draft.minigameKeys ?? selectableMinigameKeys()) })}
            />
            포함
          </label>
        ) : (
          <span className={shown.minigames ? 'chip on' : 'chip'}>{shown.minigames ? '포함' : '안 함'}</span>
        )}
        {!siteInfo().trim.minigamePick && (shown.minigames || mgOnly) && (
          <button
            type="button"
            className="ghost tiny mg-cat-open"
            data-mg-catalog-open
            title={editable ? undefined : (shown.minigameKeys ?? selectableMinigameKeys()).map((k) => minigameInfo(k).name).join(', ')}
            onClick={() => setCatOpen(true)}
          >
            <Icon icon={Gamepad2} /> {editable ? '미니게임 고르기' : '미니게임 보기'}{' '}
            <span className="mono dim">
              {(shown.minigameKeys ?? selectableMinigameKeys()).length}/{selectableMinigameKeys().length}
            </span>
          </button>
        )}
      </div>
    </div>
  );
  const catalog = catOpen && !siteInfo().trim.minigamePick && (
    <MinigameCatalog
      mode="select"
      editable={editable}
      selected={shown.minigameKeys ?? selectableMinigameKeys()}
      onClose={() => setCatOpen(false)}
      onConfirm={(keys) => {
        setCatOpen(false);
        push({ ...draft, minigames: mgOnly ? draft.minigames : true, minigameKeys: keys });
      }}
    />
  );
  const mgSlotsNote = !topicM && !songM && shown.minigames && !mgOnly && minigameSlots(Number.isFinite(shown.questionCount) ? shown.questionCount : 0).length === 0 && (
    <Notice name="mg-slots">문제가 5개 이상이어야 미니게임이 나와요</Notice>
  );
  const invalidNote = editable && !valid.ok && <Notice tone="bad" name="invalid">{valid.message}</Notice>;

  // ───────────────────────── 휴대폰: 주인공 = [게임 시작] + 채팅 → 자주 바꾸는 것(문제 수 · 난이도)만 펼치고 나머지는 "자세히" 한 줄 + 창 ─────────────────────────
  /** "자세히" 줄에 보이는 지금 값(빈 "자세히" 금지 — docs/26 3절) */
  const moreParts = songM
    ? [modeName, `분류 ${songCatSummary(songValue.songCategories)}`]
    : mgOnly
      ? [modeName, teamOn ? '팀전' : '개인전']
      : [teamOn ? '팀전' : '개인전', null, shown.minigames ? '미니게임 포함' : '미니게임 끔'];
  const quizKind = !topicM; // 퀴즈 방(퀴즈 · 노래 · 미니게임만) — 캐치 · 라이어 방은 줄이 적어 "자세히"가 없다
  const moreRow = quizKind && (
    <div className="set-row more-row">
      <span className="set-label">자세히</span>
      <button
        type="button"
        className="preset set-more"
        data-more-open
        aria-haspopup="dialog"
        title={[...moreParts.filter(Boolean), mode === 'quiz' ? `분야 ${topicNames(topics)}` : null].filter(Boolean).join(' · ')}
        onClick={() => setMoreOpen(true)}
      >
        <span className="set-more-val">
          {moreParts.map((p, i) =>
            p === null ? (
              mode === 'quiz' ? (
                <span key={i}>
                  {i > 0 ? ' · ' : ''}분야 <span data-topic-sum>{topicSum}</span>
                </span>
              ) : null
            ) : (
              <span key={i}>
                {i > 0 ? ' · ' : ''}
                {p}
              </span>
            ),
          )}
        </span>
        <Icon icon={ChevronRight} />
      </button>
    </div>
  );

  return (
    <div className={editable ? 'settings' : 'settings readonly'} data-settings-mode={mode} data-settings-ui={mobile ? 'mobile' : 'pc'}>
      {mobile ? (
        <>
          {kindRow}
          {!gongbangKind && modeRow}
          {topicM && gameLine}
          {liarRows}
          {drawTopics}
          {roundsRow}
          {song('count')}
          {countRow}
          {shortageNote}
          {levelRow}
          {moreRow}
        </>
      ) : (
        <>
          {kindRow}
          {modeRow}
          {gameLine}
          {teamRow}
          {liarRows}
          {drawTopics}
          {song('all')}
          {roundsRow}
          {countRow}
          {shortageNote}
          {levelRow}
          {topicRow}
          {mgRow}
        </>
      )}
      {mgSlotsNote}
      {invalidNote}
      {modeOpen && gongbangKind && <ModeChange current={gongbangKind} onPick={toKind} onClose={() => setModeOpen(false)} />}
      {catalog}
      {topicsOpen && (
        <SetSheet id="topics" title="분야" onClose={() => setTopicsOpen(false)}>
          {topicList}
        </SetSheet>
      )}
      {moreOpen && (
        <SetSheet id="room-more" title="자세히" onClose={() => setMoreOpen(false)}>
          {/* 코드 방(공방 아님)은 방식 줄이 카드에 있다 → 창에는 공방 퀴즈 방만 */}
          {gbQuiz && modeRow}
          {gameLine}
          {teamRow}
          {song('rest')}
          {mode === 'quiz' && (
            <div className="set-row topic-sheet-row">
              <span className="set-label">분야</span>
              <span className="dim set-more-val">{topicSum}</span>
            </div>
          )}
          {mode === 'quiz' && topicList}
          {mgRow}
        </SetSheet>
      )}
    </div>
  );
}

/** 분야 요약 — 전부면 "전체" · 아니면 앞 둘 + "외 n"(docs/26 3절 · R133 B-2) */
export function topicSummary(topics: readonly string[]): string {
  const names = GAME_TOPICS.filter((t) => topics.includes(t.topic)).map((t) => t.label);
  if (names.length === GAME_TOPICS.length) return '전체';
  return `${names.slice(0, 2).join(' · ')}${names.length > 2 ? ` 외 ${names.length - 2}` : ''}`;
}
function topicNames(topics: readonly string[]): string {
  const names = GAME_TOPICS.filter((t) => topics.includes(t.topic)).map((t) => t.label);
  return names.length === GAME_TOPICS.length ? '전체' : names.join(', ');
}
function songCatSummary(cats: readonly string[]): string {
  const names = SONG_CATEGORIES.filter((c) => cats.includes(c.key)).map((c) => c.label);
  return names.length === SONG_CATEGORIES.length ? '전체' : names.join(' · ');
}

/** ★★ R133 — 설정 창(창 틀 하나 Sheet · R127 자리 규칙 — 연 줄 아래 · 오른쪽 끝) */
function SetSheet({ id, title, onClose, children }: { id: string; title: string; onClose: () => void; children: ReactNode }) {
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
