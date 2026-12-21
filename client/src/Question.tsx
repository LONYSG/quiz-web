// =============================================================================
// 문제 화면 (Phase 3 / guide 10·11·13·14절)
//
// ★★★ 클라이언트 타이머는 표시 전용이다 (guide 45절 / 01-GAME-RULES 16장).
//   ★ 0 에 도달해도 **어떤 상태 전환도 하지 않는다.** "결과 확인 중…" 만 보여주고
//     서버의 question.resolved 를 기다린다.
//   ★ 이 규칙을 깨면 사람마다 다른 시점에 문제가 끝난 것처럼 보이고,
//     선착순 판정에서 "내 화면에선 아직 시간이 남았는데" 가 발생한다.
//
// ★ 남은 시간은 서버가 준 절대 시각(endsAt)과 시계 오프셋으로 계산한다.
//   ★ Phase 2 의 카운트다운에서 이미 검증된 방식이다. 같은 방식을 쓴다.
//
// ★★ 별도의 답안 입력창을 만들지 않는다 (guide 12절 절대 규칙).
//   ★ 답안 제출은 채팅 입력창 하나뿐이다. 이 컴포넌트에 입력창이 없는 것이 그 구현이다.
//
// ★ 라벨 규칙 (D-022): 새로 만드는 버튼·배지는 styles.css 의 규칙을 그대로 받는다.
//   개별 요소에 white-space 를 다시 쓰지 않는다.
// =============================================================================

import HintTagChips from './HintTagChips.js';
import NextDots, { NEXT_DOTS, NEXT_DOTS_WINDOW_MS, dotsLeft } from './NextDots.js';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import { formatGapNsString, RULES, type DifficultyLevel, type GameTopic } from '@quiz/shared';
import QuestionText from './QuestionText.js';
import Avatar from './Avatar.js';
import ChatText from './ChatText.js';
import Emoji from './Emoji.js';
import { isSpecialEmoji } from './emojiCatalog.js';
import FitText from './FitText.js';
import ExplainText from './ExplainText.js';
import ConfirmModal from './ConfirmModal.js';
import { isReportOpen } from './reportGuard.js';
import { usePopup } from './popup.js';
import type { ChatView, QuestionView, ResolutionView, SkipView } from './useRoom.js';
import Icon from './Icon.js';
import { Lock, PartyPopper, SkipForward, Undo2 } from 'lucide-react';
import SkipButton from './SkipButton.js';
import { markSkipVote } from './lateVote.js';
import { VoteDots } from './VoteParts.js';
import { syncFootSplit } from './footSplit.js';
import { SongAnswerInfo, SongPlay, useSongMusicQuiet } from './SongStage.js';
import { euroParticle } from './josa.js';
import GradeDots from './GradeDots.js';
import { VideoBadge, VideoBurst, VideoLine } from './VideoBits.js';
import { PlayClock } from './PlayClock.js';

interface Props {
  socket: Socket;
  question: QuestionView;
  resolution: ResolutionView | null;
  skip: SkipView | null;
  /** 서버 시각 추정치를 돌려주는 함수 */
  serverNow: () => number;
  isHost: boolean;
  /** 방 상태. QUESTION_ACTIVE / QUESTION_RESOLVED */
  state: string;
  /** 지금까지의 점수판 */
  players: { accountId: string; nickname: string; colorIndex: number; score: number; connected: boolean; avatarV?: number | null }[];
  myAccountId: string;
  /** ★ R069 — 이 판의 난이도 단계(초급 · 중급 · 고급). 설정이 잠겨 있으므로 방 설정이 곧 이 판의 설정이다 */
  level: DifficultyLevel;
  /** ★ R034 — 이 판의 분야 */
  topics: GameTopic[];
  /** ★ R034 — 지금 접속 인원 (넘기기 투표 현황 "몇 명 중") */
  activeCount: number;
  /** ★★ R038 — 세레머니: 정답 공개 동안 정답자가 친 채팅 (정답 메시지부터) */
  ceremony: ChatView[];
  /** ★ R056 — 이 판 번호 (문제 평가 👍/👎). 없으면(기록 실패) 버튼을 숨긴다 */
  gameId?: string | null;
}

export default function Question({
  socket,
  question,
  resolution,
  skip,
  serverNow,
  isHost,
  state,
  players,
  myAccountId,
  level,
  activeCount,
  ceremony,
  gameId,
}: Props) {
  const active = state === 'QUESTION_ACTIVE';
  // ★★ R099 — 남은 시간은 "어느 문제의 값인가(endsAt)" 와 같이 둔다: 다음 문제(곡)로 넘어간 첫 그림에서 앞 문제의 남은 시간(예: 3초)이 쓰여
  //   노래 표지가 한 순간 90% 열린 채 그려졌다(ui-check r096 — 새 표지 칸 첫 프레임 progress 0.898) · 퀴즈 시간 막대도 같은 한 칸(≤100ms)
  const [rem, setRem] = useState(() => ({ at: question.endsAt, ms: Math.max(0, question.endsAt - serverNow()) }));
  const remainMs = rem.at === question.endsAt ? rem.ms : Math.max(0, question.endsAt - serverNow());
  const [, setTick] = useState(0);
  /** 강제 스킵·강제 종료 확인 — ★ R041 팝업 (한 번에 하나) */
  // ★★★ R159 ② — 아래 줄(.q-foot)이 한 줄에 안 서면 "단추 줄 + 점 줄" 두 줄 꼴(data-split): [넘기기] · [방장 넘기기]가 같은 줄(세로 가운데) · 점은 그 아래 온 폭.
  //   옛: 넘기기 상자(.skip-box) 안에서만 점이 꺾여 [방장 넘기기]가 덩어리 전체 높이 가운데에 떴고 10명은 점이 두 줄(깃발이 윗줄 점에 겹침 · gpt R158 2 · 3).
  //   판정 = 폭만(단추 글은 rem · 점은 px — 맞춤의 글자 줄임 --qs · 여백 fit-snug 과 무관) → 맞춤과 오르내리지 않음. 한 줄에 서면 attribute 없음 = 옛 꼴 그대로.
  const footRef = useRef<HTMLDivElement | null>(null);
  const skipDotsN = active && skip && skip.threshold !== null ? Math.max(activeCount, skip.threshold ?? 0) : 0;
  useLayoutEffect(() => {
    const foot = footRef.current;
    if (!foot) return undefined;
    const sync = () => syncFootSplit(foot.parentElement);
    sync();
    if (typeof ResizeObserver === 'undefined') return undefined;
    // 줄 폭(창 크기) · 단추 폭(글꼴이 늦게 옴)이 바뀌면 다시
    const ro = new ResizeObserver(sync);
    ro.observe(foot);
    for (const el of foot.querySelectorAll<HTMLElement>(':scope > .skip-box > button.skip-btn, :scope > button.host-next')) ro.observe(el);
    let live = true;
    void document.fonts?.ready.then(() => live && sync());
    return () => {
      live = false;
      ro.disconnect();
    };
  }, [active, skipDotsN, isHost, Boolean(skip)]);
  const [skipOpen, setSkipOpen] = usePopup('host-skip');
  const [endOpen, setEndOpen] = usePopup('host-end');
  const confirming: 'skip' | 'end' | null = skipOpen ? 'skip' : endOpen ? 'end' : null;
  const setConfirming = (v: 'skip' | 'end' | null) => {
    if (v === 'skip') setSkipOpen(true);
    else if (v === 'end') setEndOpen(true);
    else {
      setSkipOpen(false);
      setEndOpen(false);
    }
  };
  const cardRef = useRef<HTMLElement>(null);
  // ★★★ R096 — 노래 맞히기 곡(퀴즈 카드 그대로 · 지문 대신 표지 시계 공개 + 소리 · 일반 힌트 없음 · 공개 = 곡 정보)
  const song = question.song ?? null;
  const resSong = resolution?.song ?? null;
  useSongMusicQuiet(!!song);
  const [songNotice, setSongNotice] = useState<{ text: string; at: number; epoch: number } | null>(null);
  useEffect(() => {
    if (!song) return;
    const on = (p: { epoch: number; message: string }) => setSongNotice({ text: p.message, at: Date.now(), epoch: p.epoch });
    socket.on('song.artistHint', on);
    return () => {
      socket.off('song.artistHint', on);
    };
  }, [socket, song]);

  useEffect(() => {
    // 100ms 마다 다시 그린다. 서버 tick 주기와 같아 표시가 어긋나 보이지 않는다.
    const id = setInterval(() => {
      setRem({ at: question.endsAt, ms: Math.max(0, question.endsAt - serverNow()) });
      // ★ R035 — 정답 공개 중에도 "N초 후" 안내가 줄어들도록 다시 그린다
      setTick((t) => t + 1);
    }, 100);
    return () => clearInterval(id);
  }, [question.endsAt, serverNow]);

  /**
   * ★★ 새 문제가 시작되면 문제가 보이는 위치로 스크롤한다 (R014 ui-check 실측으로 추가).
   *
   * ★★ 왜 필요한가 — 실측에서 찾은 결함이다
   *   ★ 채팅을 보려고 아래로 스크롤한 상태에서 다음 문제가 시작되면
   *     **문제 지문이 화면 위쪽 밖에 있다** (실측: top=-371px).
   *   ★★ 30초 승부에서 스크롤하는 데 시간을 쓰게 된다. 치명적이다.
   *
   * ★ 그러나 **문제 진행 중에는 사용자의 스크롤을 건드리지 않는다.**
   *   ★ 조건을 두 개로 좁혔다 —
   *     (1) epoch 가 바뀔 때만 (= 새 문제가 시작된 순간에만)
   *     (2) 문제 카드가 실제로 화면에서 벗어나 있을 때만
   *   ★ 근거: 이미 보이는데 스크롤하면 사용자가 보던 위치를 빼앗는다.
   *     ★ 그리고 매 렌더마다 하면 채팅을 읽을 수 없게 된다 (guide 36절의 취지와 같다).
   */
  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    // ★ 카드의 위쪽이 화면 밖이거나, 아래쪽이 화면 밖일 때만 끌어온다
    if (rect.top >= 0 && rect.bottom <= window.innerHeight) return;
    // ★ behavior 를 'auto'(즉시)로 둔다. 'smooth' 는 애니메이션 동안 지문을 읽을 수 없고,
    //   ★ 30초 승부에서 그 시간이 아깝다. ★ 실측에서도 애니메이션 중에는 화면 밖이었다.
    el.scrollIntoView({ block: 'start', behavior: 'auto' });
  }, [question.epoch]);

  /**
   * ★★ Q-56 — 단축키가 방장 확인창을 연다 (R015).
   *
   * ★ 왜 CustomEvent 로 받는가 — 단축키 정의는 Lobby 에 있고 확인창 상태는 여기 있다.
   *   ★ 상태를 Lobby 로 끌어올리면 문제 화면의 관심사가 밖으로 샌다.
   *   ★★ 그리고 단축키가 **확인창을 건너뛰고 바로 실행하면 안 된다** —
   *     실수로 누른 Alt+K 가 문제를 즉시 넘기면 되돌릴 수 없다.
   *     ★ 그래서 단축키도 버튼과 **같은 경로**(확인창)를 지나게 한다.
   */
  useEffect(() => {
    const openSkip = () => setConfirming('skip');
    const openEnd = () => setConfirming('end');
    window.addEventListener('qw:host-skip', openSkip);
    window.addEventListener('qw:host-end', openEnd);
    return () => {
      window.removeEventListener('qw:host-skip', openSkip);
      window.removeEventListener('qw:host-end', openEnd);
    };
  }, []);

  // ★ 문제가 바뀌면 확인창을 닫는다.
  //   ★ 근거: 확인창이 열린 채로 문제가 바뀌면 다음 문제를 스킵할 위험이 있다.
  //     ★ 서버가 epoch 로 막지만(host.forceSkip), 화면에서도 닫는 것이 맞다.
  useEffect(() => {
    setSkipOpen(false);
  }, [question.epoch, setSkipOpen]);

  /**
   * ★ Q-83 확정 — **정수 초로 표시한다.**
   *   ★ 건우: "시간 줄어드는 게 소수점 단위는 안 보여줘도 된다. 눈만 아프다."
   *   ★★ 내부 계산은 그대로 ms 다. 표시만 바꾼다 —
   *     정답 인정 경계는 서버의 endsAt 이고 화면 표기와 무관하다.
   *   ★ 올림(ceil)을 쓴다. 0.4초 남았는데 "0초" 로 보이면 이미 끝난 것처럼 읽힌다.
   */
  const sec = Math.ceil(remainMs / 1000);
  /**
   * 남은 10초 구간인가. 색을 바꿔 긴박함을 보여준다.
   * ★ R034 (40초) 판단 — **10초 주황 / 5초 빨강을 그대로 둔다.** 긴박함은 남은 "초" 의 문제라
   *   전체 시간이 늘어도 기준이 같아야 한다. 막대 길이는 비율이라 40초에 맞춰 자연히 줄어든다.
   *   (15초에는 초성 힌트가 나오는 것 자체가 신호다)
   */
  const urgent = active && remainMs <= RULES.TIMER_WARN_MS;

  const sendSkipVote = (vote: boolean) => {
    markSkipVote(); // ★★★ R143 B — 다른 사람 표로 이미 넘어간 뒤 닿으면 알림 띠를 띄우지 않는다(lateVote.ts)
    socket.emit('skip.vote', { vote, epoch: question.epoch });
  };

  // ★ R096 — 노래는 곡 길이(30초)가 분모(표지 공개 진행 — 놀이 부분 · 시계 막대가 아님)
  const durationMs = song?.durationMs ?? RULES.QUESTION_DURATION_MS;
  /** 마지막 5초 — 숫자가 빨갛게 뛴다 */
  const last5 = active && remainMs <= RULES.TIMER_URGENT_MS;
  const winner =
    resolution?.reason === 'correct'
      ? players.find((p) => p.accountId === resolution.winnerAccountId) ?? null
      : null;
  /** ★ R105 — 정답자가 정답 인정어로 맞혔으면 그 표기(정답자가 보일 때만) */
  const altAnswer = winner && resolution?.winnerAnswer ? resolution.winnerAnswer : null;

  // ★★ R035 — 정답 공개 8초 중 남은 시간 (다음 문제·결과까지). 앞 3초는 안내를 띄우지 않는다
  const nextRemainMs = resolution?.nextAt != null ? Math.max(0, resolution.nextAt - serverNow()) : null;
  const showNext = nextRemainMs !== null && nextRemainMs <= NEXT_DOTS_WINDOW_MS; // ★ R166 4 — 점은 마지막 3초에 나타나 1초에 하나씩(옛 RESOLVED_NOTICE_AT_MS 5초)
  const isLastQuestion = question.index >= question.total;

  // ★★ R035 — 가운데 **카드 하나**: 머리줄 · 지문 · 막대 · (힌트 + 행동 줄) 또는 (정답 공개)
  return (
    <section ref={cardRef} className={`card question-card${urgent ? ' urgent' : ''}`}>
      <div className="q-head">
        <span className="q-progress mono">
          {question.index} / {question.total}
        </span>
        {/* ★★★ R135 A-2 (찬종 12-01 사진 10) — 문제 번호(#6843) · 방 분야 칩("분야 역사…")은 뺐다 — 번호는 보통 사용자에게 뜻이 없고 방 분야는 대기 화면에 있다
            ★ 카테고리는 대분류다. 소분류 이름은 힌트가 되므로 서버가 보내지 않는다 · ★ R096 노래는 "노래 맞히기" 하나(분류 칩은 공개 때) */}
        <span className="badge cat">{song ? '노래 맞히기' : question.categoryName}</span>
        {/* ★★★ R125 C1 — 방 난이도(초급 · 중급 · 고급) 글 대신 이 문제의 등급 점 다섯(영상과 같은 꼴) · 방 난이도는 방 설정 · 방 머리에만 */}
        {!song && <GradeDots grade={question.grade} />}
        {/* ★★★ R128 — 유튜브 기출 딱지(맨 끝 딱지 — 있다 없다 해도 앞 딱지 자리가 안 움직인다 · ×2 = 이 문제는 2점 · 2P) */}
        {!song && question.video && <VideoBadge />}
        {question.selfExperienced && (
          /* ★ 본인에게만 보이는 배지 (01-GAME-RULES 12장) — 진행에 필요한 알림이다 */
          <span className="badge exp q-exp-head">{song ? '이미 들어 본 노래 — 이번 곡은 점수 없음' : '이미 풀어본 퀴즈 — 이번 문제는 점수 없음'}</span>
        )}
        {/* ★ 0 이 되어도 여기서 상태를 바꾸지 않는다. 서버 이벤트를 기다린다 */}
        {active &&
          (remainMs > 0 ? (
            <PlayClock sec={sec} urgent={last5} game={song ? 'song' : 'quiz'} />
          ) : (
            <span className="q-timer dim">결과 확인 중…</span>
          ))}
      </div>
      {/* ★ R068 (#61) — 모바일 머리줄은 한 줄 고정이라 이 뱃지(잘리면 안 됨)는 아래 줄에 따로 */}
      {question.selfExperienced && <p className="q-exp-line"><span className="badge exp">{song ? '이미 들어 본 노래 — 이번 곡은 점수 없음' : '이미 풀어본 퀴즈 — 이번 문제는 점수 없음'}</span></p>}

      {/* ★★ 1순위 — 문제 지문. 문장마다 줄을 바꾸고 긴 문장은 글자를 줄여 한 줄에 (R035)
          ★★★ R096 — 노래: 지문 대신 앨범 표지 시계 공개(같은 tick · 남은 시간에서 그림) + 소리 띠 · 공개 때 그 자리에서 전부 밝아진다 */}
      {song ? (
        <SongPlay
          socket={socket}
          epoch={question.epoch}
          song={song}
          progress={active ? 1 - remainMs / durationMs : 1}
          outcome={resolution ? (resolution.reason === 'correct' ? 'won' : 'open') : null}
          active={active || !!resolution}
          notice={songNotice && songNotice.epoch === question.epoch && Date.now() - songNotice.at < 3000 ? songNotice.text : null}
        />
      ) : (
        <QuestionText text={question.text} />
      )}

      {/* ★★★ R143 A (찬종 12-06 "공간을 더 적게 차지하는 방식으로 해. 통일시켜.") — 남은 시간은 머리 줄 숫자 하나 · 줄어드는 막대는 뺐다(그 높이는 판 · 채팅 칸으로) */}

      {/* ── ★★ R039 — 힌트 두 자리는 처음부터 **잠긴 칸**으로 보인다 (🔒 + 열리는 시점). 시간이 되면 열리며 내용이 나온다.
          ★ 건우: "힌트가 나타나기까지 비어 있어서 불균형해 보인다." → 빈 자리가 아니라 "곧 열릴 자리". 칸 높이는 같아 출렁이지 않는다.
          ★★ R040 — 일반 힌트가 없는 문제는 **처음부터** "없음" (서버가 문제 시작 때 있음/없음 여부만 보낸다).
            옛 R039 는 30초에 화면 시계로 "없음" 으로 바꿨다 → 힌트가 있는 문제도 서버 push 가 오기 전 잠깐 "없음" 이 떴다 */}
      {active && (
        <div className={song ? 'q-hints no-copy song-hints' : 'q-hints no-copy'}>
          {/* ★ R096 — 노래는 일반 힌트 없음(곡이 30초 · 15초 초성만) — 그 칸을 그리지 않는다 */}
          {song ? null : question.generalHint ? (
            <p key="g-open" className="q-hint q-hint-general open">
              <span className="hint-label">힌트</span> <span>{question.generalHint}</span>
            </p>
          ) : question.hasGeneralHint === false ? (
            <p className="q-hint locked none">
              <span className="hint-label">힌트</span> <span>없음</span>
            </p>
          ) : (
            <p className="q-hint locked">
              <span className="hint-label">힌트</span>{' '}
              <span>
                <Icon icon={Lock} /> {RULES.GENERAL_HINT_REVEAL_AT_MS / 1000}초
              </span>
            </p>
          )}
          {question.hintRevealed ? (
            <p key="c-open" className="q-hint open">
              <span className="hint-label">초성</span>{' '}
              {question.hint ? <span className="mono hint-value">{question.hint}</span> : <span className="dim">없음</span>}
              {/* ★★★ R138 L — 줄 끝 꼬리표("_ 숫자 2" · "_ 영문 2" · "영문 1" "숫자 1") — R094 "숫자 n자리"를 모든 경우로 넓힘 */}
              <HintTagChips tags={question.hintTags} />
            </p>
          ) : (
            <p className="q-hint locked">
              <span className="hint-label">초성</span>{' '}
              <span>
                <Icon icon={Lock} /> {RULES.HINT_REVEAL_AT_MS / 1000}초
              </span>
            </p>
          )}
        </div>
      )}

      {/* ── ★★ 정답 공개 (8초) — 정답자 가장 크게 · 정답 · 해설 크게 · ★ R038 세레머니 · 뒷북 · 3초 뒤 "N초 후" */}
      {resolution && (
        <div key={resolution.epoch} className={`${winner ? 'reveal has-winner' : 'reveal'}${winner && resolution.video ? ' yt-win' : ''}`} data-yt-reveal={resolution.video ? resolution.video.no : undefined}>
          {/* ★★★ R138 F (찬종 12-03 "정답자 나오면 위에 똑같이 뜨면 되는건데 … 몇초만에 맞힌지가 나오더라. 이 방식 이제 안쓰는 방식") —
              노래도 퀴즈와 같은 공개(정답자 띠 · 정답 줄 · 소감 · 뒷북) · 곡 정보는 정답 · 해설 자리(정답 = 제목 · 해설 자리 = 가수 · 칩 · 연도 — 표지는 위 판 칸에서 전부 밝아진 것)
              옛 노래 전용 꼴(SongReveal — "○○ 님이 n.n초 만에 맞혔어요 +1")은 지웠다 */}
          <div className={resSong ? 'reveal-main song-reveal-main' : 'reveal-main'}>
            {winner ? (
              <>
                {/* ★★★ R128 C-2 — 기출 맞힘 = 빨간 꽃가루 · 가장자리 빛 · +2P(보통 맞힘은 옛 꽃가루 그대로) */}
                {resolution.video ? <VideoBurst label="+2P" /> : <Confetti />}
                <div className="winner">
                  <Avatar nickname={winner.nickname} colorIndex={winner.colorIndex} large accountId={winner.accountId} avatarV={winner.avatarV} />
                  <div className="winner-text">
                    {/* ★ R040 (건우) — "+1" 이 오른쪽 끝에 어중간하게 떨어져 있었다 → "정답!" 바로 옆 (닉네임 바로 위) */}
                    <p className="winner-label">정답!</p>
                    {/* ★★ R040 — 화면에서 가장 큰 글씨지만 자리보다 길면 줄인다 ("…"·여러 줄 없이)
                        ★ R041 (건우) — "+1" 은 **닉네임 바로 옆** ("정답 옆은 동떨어진 느낌") */}
                    <div className="winner-name-row">
                      <FitText as="p" text={winner.nickname} className="winner-name" style={{ color: `var(--p${winner.colorIndex})` }} minPx={18} />
                      <span className="winner-plus" data-winner-plus={resolution.gain ?? 1}>+{resolution.gain ?? 1}</span>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <p className="reveal-title">{resSong?.failSkipped ? '미리듣기를 못 불러와 넘겼어요' : resolveTitle(resolution, players)}</p>
            )}
            <p className={altAnswer ? 'reveal-answer has-alt' : 'reveal-answer'}>
              정답 <strong data-song-title={resSong ? '' : undefined}>{resSong ? resSong.title : resolution.displayAnswer}</strong>
              {/* ★ R105 — 모바일은 줄을 늘릴 자리가 없다(360 · 390 에서 15px 넘침 — 보고 R105) → 같은 줄 오른쪽에 작게 · 넘치면 "…" */}
              {altAnswer && winner && (
                <span className="reveal-alt-inline">
                  ("<b style={{ color: `var(--p${winner.colorIndex})` }}>{altAnswer}</b>" 인정)
                </span>
              )}
            </p>
            {/* ★★ R105 (찬종 11.18) — 대표 정답이 아닌 정답 인정어로 맞혔을 때만 한 줄("덕아웃"으로 정답 인정) · 없으면 자리도 없다 · PC 만(모바일은 위 같은 줄) */}
            {altAnswer && winner && (
              <p className="reveal-alt">
                "<b style={{ color: `var(--p${winner.colorIndex})` }}>{altAnswer}</b>"{euroParticle(altAnswer)} 정답 인정
              </p>
            )}
            {/* ★★ R042 G — 해설은 자기 자리(최대 4줄) 안에서만: 줄바꿈 → 글자 맞춤(75%) → "…" · ★ R138 F 노래는 그 자리에 가수 · 칩 · 연도 */}
            {resSong ? <SongAnswerInfo song={resSong} /> : resolution.explanation && <ExplainText text={resolution.explanation} />}
            {/* ★★★ R128 B-2 — 해설 끝 한 줄: 유튜브 아이콘 + 영상 제목 → 새 탭 · 그 문제 시각으로(해설이 없는 문제도) */}
            <VideoLine video={resolution.video} />
          </div>

          {/* ★★★ 소감 칸 (R038 세레머니 → R040 "소감") — 정답자가 이 8초 동안 치는 채팅을 **모두에게 크게**. 정답자가 없으면 칸이 없다.
              ★ R040 — 좌우·상하 가운데 · 가로로 넘치면 줄바꿈 · 세로로 넘치면 "…" (채팅 로그에는 전체) */}
          {winner && (
            <div className="ceremony" aria-live="polite">
              <p className="ceremony-head">
                <Icon icon={PartyPopper} /> <span style={{ color: `var(--p${winner.colorIndex})` }}>{winner.nickname}</span>의 소감
              </p>
              <div className="ceremony-msgs">
                {/* ★ R040 — 정답 공개 순간에는 **빈 칸** (정답 채팅은 넣지 않는다). 그 뒤 치는 말부터 */}
                {ceremony.slice(-1).map((m) => (
                    /* ★ R039 — 최신 한 마디만. key=메시지 id 라 **같은 말이라도 새 채팅이면** 다시 튀어 오른다 */
                    <p key={m.id} className="ceremony-msg">
                      {m.emojiId ? (
                        /* ★ R064 (D-267 · 찬종 #22) — 특별 이모티콘은 세레모니에서 1.5배(56 → 84 · 모바일은 그대로 — CSS) */
                        /* ★ R068 (찬종 #66 "이모티콘 붙여서 보내면 세레모니에서 맨앞 하나만") — 채팅으로 붙여 보낸 1~3개(emojiIds)를 다 나란히(옛: 첫 번호 emojiId 만) */
                        (m.emojiIds?.length ? m.emojiIds : [m.emojiId]).map((id, i) => {
                          const sp = m.emojiIds?.length ? isSpecialEmoji(id) : !!m.special;
                          return <Emoji key={i} id={id} size={sp ? 84 : 56} className={sp ? 'ceremony-special' : undefined} />;
                        })
                      ) : (
                        <ChatText text={m.text} mine={m.accountId === myAccountId} masked={m.masked} />
                      )}
                    </p>
                ))}
              </div>
            </div>
          )}

          {/* ★★★ 뒷북 — 간발의 차로 늦은 사람 (세레머니와 대비되게 초라하게). 채팅은 강조하지 않는다 */}
          {winner && resolution.late.length > 0 && (
            <p className="late-row">
              <span className="late-label">뒷북</span>
              {resolution.late.map((l) => (
                <span key={l.accountId} className="late-item">
                  <span style={{ color: `var(--p${l.colorIndex})` }}>{l.nickname}</span>{' '}
                  <span className="mono">+{formatGapNsString(l.diffNs)}초</span>
                </span>
              ))}
            </p>
          )}

          {/* ★★★ R099 — 문제 평가 뺌 · ★★★ R135 H-2 — 진행 안내("N초 후 다음 문제")는 카드 맨 아래 줄(문제 중의 넘기기 줄과 같은 자리)로 옮겼다 */}
        </div>
      )}

      {/* ── ★★★ R135 H (찬종 12-01 사진 10 · 13 "각 기능은 고정된 자리에" — 샘플 H-2) — 카드 맨 아래 줄 하나 · 두 상태에서 같은 자리 · 같은 높이
            문제 중 = 왼쪽 [넘기기](투표) + 안내 · 오른쪽 끝 [방장 넘기기](방장만) / 정답 공개 = 왼쪽 "N초 후 다음 문제"
            [종료]는 카드에서 뺐다 → ☰ → 방 관리 → "게임 종료"(PC ⚙ → 방 관리) — 같은 확인 창(host-end) */}
      {(active || resolution) && (
        <div ref={footRef} className="action-bar q-foot" data-q-foot={active ? 'active' : 'resolved'}>
          {!active && resolution && (
            <p className="reveal-next">
              {/* ★★★ R138 G — 글 "N초 후 다음 문제" 대신 점 다섯(남은 초 · 1초마다 하나씩 꺼짐) · 뜻은 aria-label */}
              {showNext && nextRemainMs !== null ? (
                <NextDots
                  total={NEXT_DOTS}
                  lit={dotsLeft(nextRemainMs)}
                  label={`${Math.ceil(nextRemainMs / 1000)}초 후 ${isLastQuestion ? '결과 화면' : song ? '다음 곡' : '다음 문제'}`}
                />
              ) : (
                ' '
              )}
            </p>
          )}
          {active && skip && (
            <div className="skip-box">
              {/* ★★★ R139 1-A — 부품 하나(SkipButton) · 혼자 하기 포기와 같이 쓴다 */}
              <SkipButton
                icon={skip.selfVoted ? Undo2 : SkipForward}
                label={skip.selfVoted ? '취소' : '넘기기'}
                alt={['넘기기', '취소']}
                tone={skip.selfVoted ? 'voted' : 'normal'}
                disabled={skip.threshold === null}
                pressed={skip.selfVoted}
                onClick={() => sendSkipVote(!skip.selfVoted)}
              />
              {skip.threshold === null ? (
                <span className="skip-status note dim">혼자선 투표 불가</span>
              ) : (
                /* ★★ R039 (건우) — 숫자 없이: **접속 인원 수만큼** 아이콘, 투표마다 하나씩 채워진다.
                   ★ 넘어가는 지점(필요 표수)의 아이콘에는 깃발을 단다 — 몇 개 채우면 넘어가는지 숫자 없이 보인다.
                   ★ 누가 투표했는지는 표시하지 않는다 (guide 22절) — 앞에서부터 채운다 */
                /* ★★★ R139 2-B — 진행 동그라미 부품 하나(VoteDots — 라이어 · 캐치와 같이 씀 · 넘기기 쪽 꼴 그대로: 깃발 = 넘어가는 지점) */
                <VoteDots total={Math.max(activeCount, skip.threshold ?? 0)} filled={skip.votes} goal={skip.threshold} label={`넘기기 ${skip.votes}표, ${skip.threshold}표면 넘어가요`} />
              )}
            </div>
          )}
          {isHost && active && (
            <button type="button" className="host-next" data-host-next aria-label="방장 넘기기" onClick={() => setConfirming('skip')}>
              <Icon icon={SkipForward} /> 방장 넘기기
            </button>
          )}
        </div>
      )}

      {/* ── 방장 확인 — ★ R041 팝업 (방향키·Enter·Esc · 화면 가운데). 카드에 요소를 끼워 넣지 않는다 */}
      {isHost && confirming !== null && (
        <ConfirmModal
          kind={confirming === 'skip' ? 'host-skip' : 'host-end'}
          title={confirming === 'skip' ? (song ? '이 곡을 넘길까요?' : '이 문제를 넘길까요?') : '게임을 끝낼까요?'}
          note={confirming === 'end' && active ? (song ? '지금 곡은 경험 기록이 남지 않아요.' : '지금 문제는 경험 기록이 남지 않아요.') : undefined}
          actions={[
            {
              label: confirming === 'skip' ? '넘기기' : '끝내기',
              tone: confirming === 'end' ? 'danger' : 'calm',
              onClick: () => {
                if (confirming === 'skip') {
                  socket.emit('host.forceSkip', { epoch: question.epoch });
                } else {
                  // ★ 강제 종료에는 epoch 를 담지 않는다. 게임 전체 액션이다
                  socket.emit('host.forceEnd', {});
                }
                setConfirming(null);
                if (!isReportOpen()) document.querySelector<HTMLInputElement>('.chat-card input')?.focus();
              },
            },
          ]}
          onCancel={() => {
            setConfirming(null);
            // ★★ 확인창이 닫히면 포커스가 채팅 입력으로 돌아와야 한다 (Q-56)
            if (!isReportOpen()) document.querySelector<HTMLInputElement>('.chat-card input')?.focus();
          }}
        />
      )}
    </section>
  );
}

/** ★ 정답 꽃가루 — 정답이 나왔을 때만. 조각 몇 개만 (과하지 않게) */
function Confetti() {
  // ★★★ R144 C — 경고 색(--warn)이 대비 때문에 진한 주황(갈색)이 됨 → 꽃가루 주황은 있던 사람 색 --p1
  const colors = ['var(--accent)', 'var(--accent-2)', 'var(--ok)', 'var(--p1)', 'var(--p5)'];
  return (
    <div className="confetti" aria-hidden="true">
      {Array.from({ length: 14 }, (_, i) => (
        <i
          key={i}
          style={{
            left: `${(i * 37) % 100}%`,
            background: colors[i % colors.length],
            animationDelay: `${(i % 7) * 70}ms`,
          }}
        />
      ))}
    </div>
  );
}

function resolveTitle(
  r: ResolutionView,
  players: { accountId: string; nickname: string }[],
): string {
  switch (r.reason) {
    case 'correct': {
      const w = players.find((p) => p.accountId === r.winnerAccountId);
      return `정답! ${w?.nickname ?? ''}`;
    }
    case 'timeout':
      return '시간 종료';
    case 'skip_vote':
      return '투표로 넘겼습니다';
    case 'host_skip':
      return '방장이 넘겼습니다';
    default:
      return '문제 종료';
  }
}
