// =============================================================================
// ★★★ 라이어 게임 화면 — R139 2-B(찬종 12-05 확정 최종본 docs/design/samples-1204/liar-final.html F1~F11)
//
//   틀(PC · 휴대폰 같은 꼴): 단계 머리(판 수 · 단계 알약 · 남은 시간 · 시간 막대) → 키워드 띠(주제 작게 · 키워드 크게) → 가운데(단계마다)
//     → 투표 줄(진행 동그라미 — VoteDots) → 맨 아래 채팅(Lobby — 휴대폰은 어떤 단계에서도 채팅 입력이 맨 아래)
//   · 설명 · 변론 · 키워드 답 = 채팅 칸 하나(liarChatMode — Lobby 의 입력 칸이 그 모드가 된다 · 서버가 단계 · 차례로 가른다)
//   · 사람 창(PersonPop · 부품 하나): ⓐ 설명 완료 강조(저절로 2초) ⓑ 표의 칸을 눌러 봄(닫기 · 창 밖) ⓒ 투표(투표하기 · 취소) — 게임 카드 위(채팅을 가리지 않음)
//   · 안내 문구 없음 · 접는 것 없음 · 누가 누구를 찍었나 없음 · 체크는 모서리 딱지(CornerCheck) · 가운데 맞춤 · 좌우 대칭
// =============================================================================

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { Socket } from 'socket.io-client';
import { Vote, X } from 'lucide-react';
import { BOT_ID } from '@quiz/shared';
import Avatar from './Avatar.js';
import { BotBadge } from './BotSeat.js';
import Icon from './Icon.js';
import NextDots, { NEXT_DOTS, dotsLeft } from './NextDots.js';
import { sfx } from './sound.js';
import type { LiarView, PlayerView } from './useRoom.js';
import { CornerCheck, VoteDots } from './VoteParts.js';
import { useShortcuts } from './shortcuts.js';
import { useFormFactor } from './uiMode.js';
import { setHostVoteMenu } from './hostVoteMenu.js';
import { PlayClock } from './PlayClock.js';
import { markFade } from './chatFade.js';
import ConfirmModal from './ConfirmModal.js';
import SpectateCue, { spectateFrom, spectateText, useSpectateCue } from './SpectateCue.js';

interface Props {
  socket: Socket;
  view: LiarView;
  players: PlayerView[];
  myAccountId: string;
  serverNow: () => number;
  mobile?: boolean;
  /** ★★★ R157 — 내가 방장인가(머리 줄 [바로 투표] — 설명 · 토론 단계에만) */
  isHost?: boolean;
}

/** ★★★ R139 2-B — 채팅 칸이 지금 무엇을 받나(서버와 같은 갈래 — liarChatGate) · null = 보통 채팅 */
export type LiarChatMode = 'say' | 'defense' | 'guess' | null;
export function liarChatMode(view: LiarView | null | undefined, me: string): LiarChatMode {
  if (!view || view.spectating || !view.participants.includes(me)) return null;
  if (view.phase === 'describe' && view.turn === me) return 'say';
  if (view.phase === 'defense' && view.accused === me) return 'defense';
  if (view.phase === 'guess' && view.amLiar) return 'guess';
  return null;
}
/**
 * ★ R151 B-1 (R150 gpt 사진 검수 2 — "키워드를 설명하…" 잘림) — 잰 것: 단추 "설명 내기"(4자)가 다른 게임 입력 줄 단추 "전송"(2자 · 78px)보다 약 30px 넓어 입력칸을 줄였다(tmp/r151/before-liar.md).
 *   단추 = 다른 게임과 같은 폭 규칙(아이콘 + 두 글자 · 같은 여백) → "내기"(무엇을 내는지는 입력칸 위 딱지가 말한다)
 *   안내 글 = 입력칸 안쪽 폭에 안 들어가는 가장 좁은 크기에서만 짧은 글(holderShort — 퀴즈 "정답 입력"과 같은 말 꼴) · 글자 크기는 그대로(Lobby useFitHolder)
 */
export const LIAR_CHAT_LABEL: Record<Exclude<LiarChatMode, null>, { badge: string; send: string; holder: string; holderShort: string }> = {
  say: { badge: '내 설명', send: '내기', holder: '키워드를 설명하세요', holderShort: '설명 입력' },
  defense: { badge: '내 변론', send: '내기', holder: '변론하세요', holderShort: '변론 입력' },
  guess: { badge: '키워드 맞히기', send: '내기', holder: '키워드는?', holderShort: '키워드는?' },
};

const STEPS = ['설명', '토론', '투표', '변론', '결과'] as const;
/** ★★★ R143 A — 마지막 5초 숫자 색(같이 하기 RULES.TIMER_URGENT_MS 와 같은 값 · 모든 판 머리 시계 같게) */
const URGENT_SEC = 5;

function stepOf(ph: LiarView['phase']): number {
  if (ph === 'assign' || ph === 'describe' || ph === 'spotlight') return 0;
  if (ph === 'discuss') return 1;
  if (ph === 'vote' || ph === 'tie' || ph === 'revote') return 2;
  if (ph === 'defense' || ph === 'final') return 3;
  return 4;
}
const SUB: Partial<Record<LiarView['phase'], string>> = { revote: '다시 투표', final: '최종 투표', appeal: '이의제기', appealVote: '이의제기' };

type Pop = { who: string; mode: 'spot' | 'see' | 'vote' } | null;

export default function LiarStage({ socket, view, players, myAccountId, serverNow, mobile = false, isHost = false }: Props) {
  // ★★★ R143 F — 태블릿 가로(판 열 폭 700 안팎)는 PC 꼴: 7명 이상이어도 닉네임을 보인다
  const form = useFormFactor();
  const tabLand = form === 'tablet-land';
  const [, tick] = useState(0);
  useEffect(() => {
    const iv = setInterval(() => tick((n) => n + 1), 200);
    return () => clearInterval(iv);
  }, []);
  const ph = view.phase;
  const now = serverNow();
  const left = Math.max(0, Math.ceil((view.phaseEndsAt - now) / 1000));
  const pl = (id: string | null) => (id ? (players.find((p) => p.accountId === id) ?? null) : null);
  const nameOf = (id: string | null) => pl(id)?.nickname ?? (id ? '나간 사람' : '');
  const colorOf = (id: string | null) => `var(--p${pl(id)?.colorIndex ?? 0})`;
  const me = view.participants.includes(myAccountId) ? myAccountId : null;
  // ★★★ R161 3-2 — 결과 알림(verdict): 정체가 드러나면 "결과" · 살림은 아직 "변론" 칸(다음이 다시 토론)
  const step = ph === 'verdict' && view.verdict?.kind === 'alive' ? 3 : stepOf(ph);

  // ★★★ R174 — 도중에 들어와 이번 판을 기다리는 사람에게만: "구경 중! 다음 판부터 함께해요"
  const spectateLine = view.spectating ? spectateText(spectateFrom({ kind: 'liar', round: view.round, rounds: view.rounds })) : null;
  const spectateShow = useRef<() => void>(() => undefined);

  // ── 알림(키워드 거부 · 늦은 표) — 카드 아래 한 줄(본인에게만)
  const [notice, setNotice] = useState<{ text: string; at: number } | null>(null);
  useEffect(() => {
    // ★★★ R142 E3 — 키워드가 든 글의 거부 안내는 채팅 칸의 안내 줄로(useRoom · 캐치마인드와 같은 길) — 여기는 늦은 표만
    const onRejected = (p: { reason?: string }) => {
      if (p?.reason === 'not_now') setNotice({ text: '표가 늦게 도착했어요', at: Date.now() });
      if (p?.reason === 'spectator') spectateShow.current(); // ★★★ R174
    };
    socket.on('liar.rejected', onRejected);
    return () => {
      socket.off('liar.rejected', onRejected);
    };
  }, [socket]);

  // ── 사람 창: 설명 완료 강조(저절로 2초) · 눌러 봄 · 투표
  const [pop, setPop] = useState<Pop>(null);
  const spot = ph === 'spotlight' ? view.spot : null;
  useEffect(() => {
    if (spot) setPop({ who: spot, mode: 'spot' });
    else setPop((p) => (p?.mode === 'spot' ? null : p));
  }, [spot]);
  // ★★★ R142 F3 — 휴대폰에서 칸 · [찍기]를 눌러 여는 창은 키보드를 내린다(진짜 손가락으로 누르면 저절로 내려간다 — 단추에 초점이 가므로 · 키보드가 뜬 낮은 판에 창이 갇히지 않게)
  const openPop = (who: string, mode: 'see' | 'vote') => {
    if (mobile) {
      const a = document.activeElement as HTMLElement | null;
      if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA')) a.blur();
    }
    setPop({ who, mode });
  };
  const spectate = useSpectateCue(view.spectating ? `liar:${view.round}` : null, pop !== null || ph === 'tie');
  spectateShow.current = spectate.show;
  // 투표 창은 투표 단계에서만(단계가 바뀌면 닫는다)
  useEffect(() => {
    setPop((p) => (p?.mode === 'vote' && ph !== 'vote' && ph !== 'revote' ? null : p));
  }, [ph]);

  // ── 효과음(있는 묶음에서 — 자리마다 하나 · 오답 소리 없음)
  const prevPh = useRef(ph);
  const prevRound = useRef(view.round);
  useEffect(() => {
    const was = prevPh.current;
    prevPh.current = ph;
    if (prevRound.current !== view.round) {
      prevRound.current = view.round;
      return;
    }
    if (was === ph) return;
    if (ph === 'spotlight') sfx('nextCount'); // 한 사람 설명 완료 — 짧고 작게
    else if (ph === 'vote' && was === 'discuss') sfx('go'); // 토론 끝 → 투표
    else if (ph === 'tie') sfx('hint'); // 동점
    else if (ph === 'defense' || (was === 'revote' && ph === 'guess') || (was === 'vote' && ph === 'guess')) sfx('mg-round'); // 투표 마감
    else if (ph === 'verdict') {
      /* ★★★ R161 3-2 — 결과 알림의 소리는 알림(phaseCue)이 낸다(정체 공개 mg-final · 살림 mg-round) */
    } else if (ph === 'guess' && was !== 'verdict') sfx('mg-final'); // 정체 공개
    else if (ph === 'reveal') sfx(view.appeal ? (view.appeal.passed ? 'correct' : 'result') : 'result'); // 승패 · 이의제기 결과
  }, [ph, view.round, view.appeal]);

  // 내 차례 알림(소리 · 진동) — 설명 · 변론 · 맞히기
  const mode = me ? liarChatMode(view, me) : null;
  const modeKey = mode ? `${view.round}:${ph}:${view.bout}:${view.lap ?? 1}` : '';
  const lastMode = useRef('');
  useEffect(() => {
    if (!modeKey || lastMode.current === modeKey) return;
    lastMode.current = modeKey;
    sfx('mg-final');
    try {
      navigator.vibrate?.(120);
    } catch {
      /* 진동이 없는 기기 */
    }
  }, [modeKey]);

  // ── ★★★ R142 F1 (찬종 12-06 "투표 때 알림이 없어서 놓친다") — 단계가 바뀌면 판 가운데에 한 줄(1.5초 · 누르면 닫힘 · 입력을 막지 않음)
  const cue = phaseCue(view, me, nameOf);
  const nowLine = liarNowLine(view, me, nameOf);
  const cueKey = cue ? `${view.round}:${ph}:${view.bout}:${view.lap ?? 1}:${view.turn ?? ''}` : '';
  const [cueShown, setCueShown] = useState<{ key: string; text: string; at: number } | null>(null);
  const lastCue = useRef('');
  useEffect(() => {
    if (!cueKey || !cue || lastCue.current === cueKey) return undefined;
    lastCue.current = cueKey;
    setCueShown({ key: cueKey, text: cue.text, at: Date.now() });
    if (cue.sound) sfx(cue.sound);
    const t = window.setTimeout(() => setCueShown((c) => (c?.key === cueKey ? null : c)), LIAR_CUE_MS);
    return () => window.clearTimeout(t);
  }, [cueKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // ★★★ R157 (찬종 12-16 안 1) — 방장 [바로 투표]: 설명(describe · spotlight) · 토론(discuss)에서만 · 누르면 바로(확인 창 없음 — 템포가 목적) ·
  //   누른 뒤 단계가 바뀔 때까지 다시 못 누름(꺼진 단추 꼴) · 단축키 없음(Alt+S 는 토론 끝)
  //   ★ R157 1부 — 휴대폰(세로 · 가로)에서는 아직 그리지 않는다(머리 줄 빈 폭 0~30px · 임시) — R157 2부에서 자리 정함.
  //     mobile 꼴(liarMobile)은 아이패드도 들어 있어 기준은 기기 꼴(useFormFactor)로 — 아이패드 · PC 는 단추
  //   ★★★ R157 2부 (찬종 12-17) — 휴대폰(세로 · 가로)은 ≡ 메뉴 안 "게임 종료" 바로 위 항목(hostVoteMenu.ts → MobileMenu) · 같은 신호 · 같은 연타 막기
  const phoneForm = form === 'phone' || form === 'phone-land';
  const hostVoteCan = isHost && (ph === 'describe' || ph === 'spotlight' || ph === 'discuss');
  const hostVoteOn = hostVoteCan && !phoneForm;
  const hvKey = `${view.round}:${ph}:${view.bout}:${view.lap ?? 1}:${view.turn ?? ''}`;
  const [hvSent, setHvSent] = useState('');
  // ★★★ R161 3-1(찬종 12-20 "투표 건너뛰기 할 때 확인 알림창이 떠야 · 중요한 결정 앞에는 항상 확인") — R157 의 "바로(확인 없음)"를 뒤집음:
  //   PC 머리 줄 단추 · 휴대폰 ≡ 메뉴 항목 둘 다 누르면 묻는 창([취소] [넘기기] · 보라) → [넘기기]에서 보냄. 창이 떠 있는 사이 단계가 넘어가면 저절로 닫힘.
  const [hvAsk, setHvAsk] = useState('');
  const hostVoteSend = () => {
    setHvAsk('');
    if (!hostVoteCan || hvSent === hvKey) return;
    setHvSent(hvKey);
    socket.emit('liar.hostVote', {});
  };
  const hostVote = () => {
    if (!hostVoteCan || hvSent === hvKey) return;
    setHvAsk(hvKey);
  };
  useEffect(() => {
    if (hvAsk && (hvAsk !== hvKey || !hostVoteCan)) setHvAsk('');
  }, [hvAsk, hvKey, hostVoteCan]);
  const hostVoteRef = useRef(hostVote);
  hostVoteRef.current = hostVote;
  const hvMenu = hostVoteCan && phoneForm;
  const hvMenuSent = hvSent === hvKey;
  useEffect(() => {
    setHostVoteMenu(hvMenu ? { sent: hvMenuSent, run: () => hostVoteRef.current() } : null);
  }, [hvMenu, hvMenuSent]);
  useEffect(() => () => setHostVoteMenu(null), []);

  // [토론 끝] · Alt+S(넘기기와 같은 단축키 · 다른 그림)
  const discussToggle = () => me && ph === 'discuss' && socket.emit('liar.discussEnd', { on: !view.myDiscussDone });
  useShortcuts([{ combo: 'Alt+S', fkey: null, label: '토론 끝', when: ph === 'discuss' && !!me, run: discussToggle, hideInList: true }]);

  const sayOf = (a: string) => view.says.filter((s) => s.accountId === a && s.kind === 'say');
  const defenseOf = (a: string, bout = view.bout) => view.says.filter((s) => s.accountId === a && s.kind === 'defense' && s.bout === bout);
  const isVote = ph === 'vote' || ph === 'revote';
  // ★★★ R142 F5 — 두 바퀴 판의 설명 단계는 몇 바퀴째인지 단계 딱지에(한 바퀴 판은 없음)
  const lapSub = (view.laps ?? 1) > 1 && (ph === 'describe' || ph === 'spotlight') ? `${view.lap ?? 1}바퀴` : '';
  const showNotice = notice && Date.now() - notice.at < 3000;

  // ── 키워드 띠
  const keyband =
    ph === 'reveal' || ph === 'appeal' || ph === 'appealVote' ? null : view.spectating ? (
      <div className="liar-band" data-liar-band="spect">
        <span className="liar-band-topic">
          주제 <b data-liar-topic>{view.nameKo}</b>
        </span>
        <span className="liar-band-word liar-spect dim" data-spectate-line style={spectate.shown && !view.keyword ? { visibility: 'hidden' } : undefined}>
          {view.keyword ?? spectateLine}
        </span>
      </div>
    ) : view.amLiar && ph !== 'guess' ? (
      <div className="liar-band liar-me" data-liar-band="liar" data-liar-me="liar">
        <span className="liar-band-topic">
          주제 <b data-liar-topic>{view.nameKo}</b>
        </span>
        <span className="liar-band-word liar-red">당신은 라이어입니다.</span>
      </div>
    ) : ph === 'guess' && view.amLiar ? (
      // ★ 정체 공개(라이어 본인) — 바보형은 배정 때 키워드처럼 크게 한 번 → 띠로(flash) · 받았던 낱말에 줄
      <div className={view.mode === 'fool' ? 'liar-band liar-me flash' : 'liar-band liar-me'} data-liar-band="liar-guess" data-liar-me="liar">
        <span className="liar-band-topic">
          주제 <b data-liar-topic>{view.nameKo}</b>
        </span>
        <span className="liar-band-word liar-red">{view.mode === 'fool' ? '당신이 라이어였습니다.' : '당신은 라이어입니다.'}</span>
        {view.mode === 'fool' && view.foolWord && (
          <s className="liar-band-fool dim" data-liar-fool-struck>
            {view.foolWord}
          </s>
        )}
      </div>
    ) : (
      <div className="liar-band" data-liar-band="citizen" data-liar-me="citizen">
        <span className="liar-band-topic">
          주제 <b data-liar-topic>{view.nameKo}</b>
        </span>
        <span className="liar-band-word" data-liar-keyword>
          {view.keyword}
        </span>
      </div>
    );

  // ── 설명 표(설명 · 토론 · 투표 — 같은 표 · 투표 때는 칸을 눌러 사람 창 → 투표하기)
  const many = mobile && !tabLand && view.order.length >= 7;
  // ★★★ R156 B (찬종 12-16 "전부 보이기") — 휴대폰 표가 칸 안 스크롤일 때(키보드 · 낮은 화면 · 사람이 많음):
  //   ① 차례가 바뀌면 지금 차례 칸이 표 칸 안에 온전히 보이게 **표 안에서만** 민다(scrollTop 을 직접 셈 — scrollIntoView 는 바깥 화면까지 움직일 수 있다) ·
  //      손으로 표를 밀어 본 뒤에도 다음 차례가 오면 다시 그 칸으로 · 표 칸 크기가 바뀌어도(키보드 오름 · 채팅 줄) 그 칸이 보이게
  //   ② "더 있다" 흐림 = 있는 부품(chatFade.markFade · data-fade-scroll — R154 결과 순위표와 같은 mask · 새 부품 없음)
  const tableRef = useRef<HTMLOListElement>(null);
  const turnNow = ph === 'describe' ? view.turn : null;
  const sayCount = view.says.length;
  useLayoutEffect(() => {
    const ol = tableRef.current;
    if (!ol || !mobile) return undefined;
    const fit = (): void => {
      const li = ol.querySelector<HTMLElement>('.liar-cell.turn')?.closest('li');
      if (li && ol.scrollHeight > ol.clientHeight + 1) {
        const top = li.getBoundingClientRect().top - (ol.getBoundingClientRect().top + ol.clientTop) + ol.scrollTop;
        const pt = parseFloat(getComputedStyle(ol).paddingTop) || 0;
        const bottom = top + li.getBoundingClientRect().height;
        if (top - pt < ol.scrollTop) ol.scrollTop = Math.max(0, top - pt);
        else if (bottom > ol.scrollTop + ol.clientHeight) ol.scrollTop = bottom - ol.clientHeight;
      }
      markFade(ol, false);
    };
    fit();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null;
    ro?.observe(ol);
    return () => ro?.disconnect();
  }, [mobile, turnNow, sayCount, view.order.length, ph]);
  const table = (
    <ol ref={tableRef} className={['liar-table', mobile ? 'm' : 'pc', many ? 'many' : ''].filter(Boolean).join(' ')} data-liar-table={view.order.length} data-fade-scroll={mobile ? '' : undefined} style={{ '--liar-rows': Math.ceil(view.order.length / 2) } as React.CSSProperties}>
      {view.order.map((a, i) => {
        const says = sayOf(a);
        const lastSay = says[says.length - 1] ?? null;
        const turn = view.turn === a && ph === 'describe';
        const mine = a === me;
        const voteDisabled = isVote && (mine || !me);
        const picked = isVote && view.myVote === a;
        return (
          <li key={a} className={isVote ? 'vote' : undefined}>
            <button
              type="button"
              className={['liar-cell', turn ? 'turn' : '', mine ? 'mine' : '', picked ? 'picked' : '', isVote && !picked && view.myVote ? 'other' : ''].filter(Boolean).join(' ')}
              data-liar-cell={a}
              data-liar-turn={turn ? '1' : undefined}
              disabled={voteDisabled}
              aria-label={`${nameOf(a)} ${lastSay ? (lastSay.missing ? '미제출' : lastSay.text) : ''}`}
              onClick={() => openPop(a, isVote ? 'vote' : 'see')}
            >
              {/* ★★★ R147 B — 칸 셋을 늘 그리고 꼴은 CSS 가 고른다: 표(7명 미만) = 번호 + 닉네임 · 표(휴대폰 7명 이상 · many) = 동그라미만(12-05 2차) ·
                  (R156 B — 키보드 동안 "지금 차례" 한 줄로 접던 꼴은 없앴다 — 키보드가 떠 있어도 위 두 꼴 그대로) */}
              <span className="liar-cell-av">
                <Avatar xs nickname={nameOf(a)} colorIndex={pl(a)?.colorIndex ?? 0} accountId={a} avatarV={pl(a)?.avatarV ?? null} />
                {/* ★ R184 — 동그라미만 있는 표에서도 도담인 줄 알게 */}
                {a === BOT_ID && <BotBadge className="liar-cell-ai" />}
              </span>
              <span className="liar-cell-no mono">{i + 1}</span>
              <span className="liar-cell-nick" style={{ color: colorOf(a) }}>
                {nameOf(a)}
              </span>
              {mine && <span className="liar-me-tag">나</span>}
              <span className="liar-cell-say">
                {turn ? (
                  <span className="liar-typing" aria-label="설명 중">
                    <i />
                    <i />
                    <i />
                  </span>
                ) : lastSay?.missing ? (
                  <span className="liar-missing" data-liar-missing>
                    미제출
                  </span>
                ) : (
                  (lastSay?.text ?? '')
                )}
              </span>
              <CornerCheck on={picked} />
            </button>
            {/* ★★★ R142 F2 (찬종 고름 "줄마다 [찍기] 단추 + 색 바뀜") — 투표 단계에만 · 나 · 구경꾼은 같은 폭의 빈 자리(줄 정렬이 무너지지 않게) */}
            {isVote &&
              (voteDisabled ? (
                <span className="liar-pick-slot" aria-hidden="true" data-col="pick" />
              ) : (
                <button type="button" className={picked ? 'liar-pick-btn picked' : 'liar-pick-btn'} data-liar-pick={a} data-col="pick" aria-pressed={picked} aria-label={`${nameOf(a)} 찍기`} onClick={() => openPop(a, 'vote')}>
                  찍기
                </button>
              ))}
          </li>
        );
      })}
    </ol>
  );

  // ── 투표 줄(토론 끝 · 지목 · 최종 · 이의제기 — 같은 꼴: 가운데 단추 줄(있으면) + 진행 동그라미)
  const dots = (label: string) => <VoteDots total={view.voteEligible} filled={view.votedCount} label={`${label} ${view.voteEligible}명 중 ${view.votedCount}명`} className="liar-dots" />;

  let body: ReactNode = null;
  if (ph === 'assign') {
    body = (
      <div className="liar-assign" data-liar-assign>
        {view.spectating ? (
          // 알림이 떠 있는 동안은 자리만(같은 글이 뒤에 겹쳐 비치지 않게)
          <p className="liar-assign-word liar-spect dim" data-spectate-line style={spectate.shown ? { visibility: 'hidden' } : undefined}>
            {spectateLine}
          </p>
        ) : view.amLiar ? (
          <p className="liar-assign-word liar-red">당신은 라이어입니다.</p>
        ) : (
          <p className="liar-assign-word">{view.keyword}</p>
        )}
      </div>
    );
  } else if (ph === 'describe' || ph === 'spotlight' || ph === 'tie') {
    body = table;
  } else if (ph === 'discuss') {
    body = (
      <>
        {table}
        <div className="liar-votebar" data-liar-votebar="discuss">
          {me && (
            <button type="button" className="liar-vbtn kbd-tail" data-liar-discuss-end aria-pressed={view.myDiscussDone} onClick={discussToggle}>
              <span className="liar-vbtn-label">
                <Icon icon={Vote} /> 토론 끝
                {!mobile && <kbd className="dim">Alt+S</kbd>}
              </span>
              <CornerCheck on={view.myDiscussDone} />
            </button>
          )}
          {dots('토론 끝')}
        </div>
      </>
    );
  } else if (isVote || (ph === 'verdict' && view.verdict?.from === 'revote')) {
    // ★★★ R161 3-2 — 결과 알림(verdict) 동안 판은 앞 단계 그림 그대로(재투표 동점 = 투표 표 · 최종 투표 = 변론 판)
    body = (
      <>
        {table}
        <div className="liar-votebar" data-liar-votebar={ph}>
          {dots('투표')}
        </div>
      </>
    );
  } else if (ph === 'defense' || ph === 'final' || ph === 'verdict') {
    const who = view.accused;
    const lines = who ? defenseOf(who).map((s) => s.text) : [];
    const said = who ? sayOf(who) : [];
    const can = me !== null && me !== who;
    body = (
      <div className="liar-defense" data-liar-defense>
        <div className="liar-def-who">
          <Avatar nickname={nameOf(who)} colorIndex={pl(who)?.colorIndex ?? 0} accountId={who ?? undefined} avatarV={pl(who)?.avatarV ?? null} />
          <b style={{ color: colorOf(who) }}>{nameOf(who)}</b>
        </div>
        <div className="liar-bubble" data-liar-bubble={lines.length}>
          {/* ★★★ R162 6-4 — 최종 투표 · 결과 알림 때 변론이 없었으면 "변론 없음"(점 셋은 변론 단계에서만 — 누구 말을 기다리는 것처럼 보이지 않게) */}
          {lines.length ? (
            lines.slice(-3).map((t, i) => <p key={i}>{t}</p>)
          ) : ph === 'defense' ? (
            <p className="liar-typing big" aria-label="변론 중"><i /><i /><i /></p>
          ) : (
            <p className="liar-no-defense dim" data-liar-no-defense>변론 없음</p>
          )}
        </div>
        <SayBoxes says={said} />
        {(ph === 'final' || ph === 'verdict') && (
          <div className="liar-votebar" data-liar-votebar="final">
            {can && (
              <div className="liar-vbtns two">
                <button type="button" className={['liar-vbtn', 'kill', view.myFinal === false ? 'other' : ''].filter(Boolean).join(' ')} data-liar-yes aria-pressed={view.myFinal === true} disabled={ph === 'verdict'} onClick={() => socket.emit('liar.final', { yes: true })}>
                  <span className="liar-vbtn-label">죽인다</span>
                  <CornerCheck on={view.myFinal === true} />
                </button>
                <button type="button" className={['liar-vbtn', 'save', view.myFinal === true ? 'other' : ''].filter(Boolean).join(' ')} data-liar-no aria-pressed={view.myFinal === false} disabled={ph === 'verdict'} onClick={() => socket.emit('liar.final', { yes: false })}>
                  <span className="liar-vbtn-label">살린다</span>
                  <CornerCheck on={view.myFinal === false} />
                </button>
              </div>
            )}
            {dots('최종 투표')}
          </div>
        )}
      </div>
    );
  } else if (ph === 'guess' || ph === 'appeal') {
    const lw = view.liar;
    body = (
      <div className="liar-guess" data-liar-guess>
        <div className="liar-def-who">
          <Avatar nickname={nameOf(lw)} colorIndex={pl(lw)?.colorIndex ?? 0} accountId={lw ?? undefined} avatarV={pl(lw)?.avatarV ?? null} />
          <b style={{ color: colorOf(lw) }}>{nameOf(lw)}</b>
          <span className="liar-red liar-who-tag">라이어</span>
        </div>
        <div className="liar-cells" data-liar-answer>
          <div className="liar-cellbox wide">
            <small>라이어의 답</small>
            <b>{ph === 'appeal' ? view.guess : '…'}</b>
          </div>
        </div>
        {ph === 'appeal' && view.amLiar && (
          <div className="liar-votebar">
            <button type="button" className="liar-vbtn" data-liar-appeal-btn onClick={() => socket.emit('liar.appeal', {})}>
              이의제기
            </button>
          </div>
        )}
      </div>
    );
  } else if (ph === 'appealVote') {
    const can = me !== null && me !== view.liar;
    body = (
      <div className="liar-guess" data-liar-appeal-vote>
        <div className="liar-cells">
          <div className="liar-cellbox">
            <small>키워드</small>
            <b>{view.keyword}</b>
          </div>
          <div className="liar-cellbox bad">
            <small>{nameOf(view.liar)}의 답</small>
            <b>{view.guess}</b>
          </div>
        </div>
        <div className="liar-votebar" data-liar-votebar="appeal">
          {can && (
            <div className="liar-vbtns two">
              <button type="button" className={['liar-vbtn', view.myAppealVote === false ? 'other' : ''].filter(Boolean).join(' ')} data-liar-appeal-yes aria-pressed={view.myAppealVote === true} onClick={() => socket.emit('liar.appealVote', { yes: true })}>
                인정
                <CornerCheck on={view.myAppealVote === true} />
              </button>
              <button type="button" className={['liar-vbtn', 'save', view.myAppealVote === true ? 'other' : ''].filter(Boolean).join(' ')} data-liar-appeal-no aria-pressed={view.myAppealVote === false} onClick={() => socket.emit('liar.appealVote', { yes: false })}>
                기각
                <CornerCheck on={view.myAppealVote === false} />
              </button>
            </div>
          )}
          {dots('이의제기')}
        </div>
      </div>
    );
  } else if (ph === 'reveal') {
    const liarWin = view.outcome !== 'caught';
    const fool = view.mode === 'fool';
    body = (
      <div className="liar-result" data-liar-reveal={view.outcome ?? ''}>
        <p className={liarWin ? 'liar-win liar-red' : 'liar-win ok'} data-liar-win={liarWin ? 'liar' : 'citizen'}>
          {liarWin ? '라이어 승리' : '시민 승리'}
        </p>
        <div className={fool ? 'liar-cells four' : 'liar-cells'} data-liar-result-cells={fool ? 4 : 3}>
          <div className="liar-cellbox">
            <small>라이어</small>
            <b style={{ color: colorOf(view.liar) }}>{nameOf(view.liar)}</b>
          </div>
          <div className="liar-cellbox">
            <small>키워드</small>
            <b>{view.keyword}</b>
          </div>
          {fool && (
            <div className="liar-cellbox">
              <small>라이어가 받은 단어</small>
              <b data-liar-fool-word>{view.foolWord}</b>
            </div>
          )}
          <div className={view.guessOk ? 'liar-cellbox ok' : 'liar-cellbox bad'}>
            <small>라이어의 답</small>
            <b>{view.guess ?? '—'}</b>
          </div>
        </div>
        <ol className="liar-scores" data-liar-scores={view.participants.length}>
          {view.participants.map((a) => {
            const n = view.scores?.[a] ?? 0;
            return (
              <li key={a} className={[a === view.liar ? 'liar' : '', a === me ? 'mine' : ''].filter(Boolean).join(' ')}>
                <span className="liar-score-nick" style={{ color: colorOf(a) }}>
                  {nameOf(a)}
                </span>
                {a === me && <span className="liar-me-tag">나</span>}
                <b className="mono">{n > 0 ? `+${n}` : '0'}</b>
              </li>
            );
          })}
        </ol>
      </div>
    );
  }

  return (
    <section
      className={`card liar-card liar-${ph}${mobile ? ' m' : ''}${view.spectating ? ' spectating' : ''}`}
      data-liar-phase={ph}
      data-liar-bout={view.bout}
      data-liar-step={step}
      // ★★★ R174 — 구경 중인 사람이 찍을 수 없는 칸을 누르면 같은 안내(꺼진 단추는 css 가 누름을 판으로 넘긴다)
      onPointerDown={view.spectating && isVote ? spectate.show : undefined}
    >
      <header className="liar-head">
        {!mobile && <span className="mg-badge">라이어 게임</span>}
        <span className="mono liar-round">
          {view.round} / {view.rounds}판
        </span>
        {view.mode === 'fool' && (
          <span className="chip liar-mode-chip" data-liar-mode="fool">
            바보형
          </span>
        )}
        {mobile ? (
          <span className="liar-step on" data-liar-step-item="on">
            {STEPS[step]}
          </span>
        ) : (
          <ol className="liar-steps" data-liar-steps>
            {STEPS.map((s, i) => (
              <li key={s} className={i === step ? 'liar-step on' : 'liar-step'} data-liar-step-item={i === step ? 'on' : ''}>
                {s}
              </li>
            ))}
          </ol>
        )}
        {(SUB[ph] || (view.revote && isVote) || lapSub) && <span className="chip liar-sub" data-liar-sub>{SUB[ph] ?? (lapSub || '다시 투표')}</span>}
        <span className="mg-spacer" />
        {hostVoteOn && (
          /* ★★★ R157 — 꼴 = 퀴즈 방 [방장 넘기기](host-next) 그대로 · 자리 = 판 시계 바로 왼쪽 · 아이패드 · PC 만(휴대폰 자리는 R157 2부) · css = styles.css R157 절 */
          <button
            type="button"
            className="host-next liar-host-vote"
            data-liar-host-vote=""
            aria-label="바로 투표"
            title="바로 투표"
            disabled={hvSent === hvKey}
            aria-pressed={hvSent === hvKey}
            onMouseDown={(e) => e.preventDefault() /* 채팅 칸 커서 · 휴대폰 키보드는 그대로 */}
            onClick={hostVote}
          >
            <Icon icon={Vote} />
            <span className="liar-hv-label">바로 투표</span>
          </button>
        )}
        {ph === 'reveal' ? <NextDots total={NEXT_DOTS} lit={dotsLeft(view.phaseEndsAt - now)} label={`${left}초 후 넘어가요`} className="liar-left" /> : <PlayClock sec={left} urgent={left <= URGENT_SEC && left > 0} game="liar" data-liar-left="" />}
      </header>
      {/* ★★★ R161 3-3 ⓑ — 늘 보이는 "지금 단계 + 할 일" 한 줄(휴대폰 키보드가 떠 있으면 css 가 숨김 — 단계 딱지만) */}
      {nowLine && (
        <p className="liar-now" data-liar-now={ph} aria-live="polite">
          {nowLine}
          {/* ★★★ R174 — 결과 · 이의제기에는 키워드 띠가 없다 → 언제부터 함께하나를 이 줄에 */}
          {spectateLine && !keyband && ph !== 'assign' && <span className="liar-now-spect" data-spectate-line style={spectate.shown ? { visibility: 'hidden' } : undefined}>{spectateLine}</span>}
        </p>
      )}
      {/* ★★★ R143 A — 남은 시간은 머리 줄 숫자 하나(줄어드는 막대 뺌 · 모든 게임 같게) */}
      {ph !== 'assign' && keyband}
      <div className="liar-body">{body}</div>
      {showNotice && (
        <p className="liar-notice" role="status" data-liar-notice>
          {notice!.text}
        </p>
      )}
      {pop && (
        <PersonPop
          who={pop.who}
          mode={pop.mode}
          name={nameOf(pop.who)}
          color={colorOf(pop.who)}
          player={pl(pop.who)}
          says={sayOf(pop.who)}
          picked={view.myVote === pop.who}
          startedAt={view.phaseStartedAt}
          endsAt={view.phaseEndsAt}
          serverNow={serverNow}
          onClose={() => setPop(null)}
          onVote={() => {
            socket.emit('liar.vote', { target: pop.who });
            setPop(null);
          }}
        />
      )}
      {hvAsk && hvAsk === hvKey && hostVoteCan && (
        <ConfirmModal kind="liar-host-vote" title="바로 투표로 넘길까요?" actions={[{ label: '넘기기', tone: 'calm', onClick: hostVoteSend }]} onCancel={() => setHvAsk('')} />
      )}
      {ph === 'tie' && view.tie && <TiePop tie={view.tie} nameOf={nameOf} colorOf={colorOf} />}
      {spectate.shown && spectateLine && <SpectateCue text={spectateLine} onClose={spectate.close} />}
      {cueShown && !pop && !spectate.shown && ph !== 'tie' && (
        <div className="liar-cue-wrap" aria-hidden="false">
          <p
            className="liar-cue"
            role="status"
            data-liar-cue={ph}
            key={cueShown.key}
            onPointerDown={(e) => {
              // 누르면 바로 닫힘 — 채팅 칸 커서 · 휴대폰 키보드는 그대로(포커스를 가져가지 않는다)
              e.preventDefault();
              setCueShown(null);
            }}
          >
            {cueShown.text}
          </p>
        </div>
      )}
    </section>
  );
}

/** 설명 상자(옅은 색 바탕 + "설명" 딱지) — 사람 창 · 변론 화면이 같이 쓴다(한 바퀴도 두 바퀴 꼴과 같다) */
function SayBoxes({ says }: { says: LiarView['says'] }) {
  if (!says.length) return null;
  const multi = says.length > 1;
  return (
    <div className="liar-sayboxes">
      {says.map((s, i) => (
        <div key={i} className="liar-saybox">
          <span className="liar-saybox-tag">{multi ? `${i + 1}바퀴` : '설명'}</span>
          {s.missing ? <span className="liar-missing">미제출</span> : <span className="liar-saybox-text">{s.text}</span>}
        </div>
      ))}
    </div>
  );
}

/**
 * 사람 창(부품 하나) — 세 쓰임: spot(설명 완료 강조 · 저절로 2초 · 줄어드는 가는 줄) · see(눌러 봄 · 닫기 · 창 밖) · vote([투표하기] [취소])
 *   게임 카드 위에 뜬다(채팅을 가리지 않는다 — 휴대폰도) · 창은 한 번에 하나
 */
function PersonPop({
  who,
  mode,
  name,
  color,
  player,
  says,
  picked,
  startedAt,
  endsAt,
  serverNow,
  onClose,
  onVote,
}: {
  who: string;
  mode: 'spot' | 'see' | 'vote';
  name: string;
  color: string;
  player: PlayerView | null;
  says: LiarView['says'];
  picked: boolean;
  startedAt: number;
  endsAt: number;
  serverNow: () => number;
  onClose: () => void;
  onVote: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const frac = mode === 'spot' ? Math.max(0, Math.min(1, (endsAt - serverNow()) / Math.max(1, endsAt - startedAt))) : 1;
  return (
    <div className="liar-pop-back" data-liar-pop-back onPointerDown={(e) => e.target === e.currentTarget && mode !== 'spot' && onClose()}>
      <div className={`liar-pop ${mode}`} role="dialog" aria-label={`${name} 설명`} data-liar-pop={mode} data-liar-pop-who={who}>
        {mode === 'spot' ? (
          <div className="liar-pop-bar" aria-hidden="true">
            <span style={{ transform: `scaleX(${frac})` }} />
          </div>
        ) : (
          mode === 'see' && (
            <button type="button" className="ghost tiny liar-pop-x" aria-label="닫기" data-liar-pop-close onClick={onClose}>
              <Icon icon={X} />
            </button>
          )
        )}
        <div className="liar-pop-who">
          <Avatar large nickname={name} colorIndex={player?.colorIndex ?? 0} accountId={who} avatarV={player?.avatarV ?? null} />
          <b style={{ color }}>{name}</b>
        </div>
        {/* ★★★ R157 — 낸 설명이 하나도 없는 사람(차례가 아직 안 옴 · 방장 [바로 투표]로 차례가 없었음) = 설명 상자 없음(표 칸이 빈칸인 것과 같게 · SayBoxes 가 빈 목록이면 안 그림).
            예전 자리 채움은 [미제출]이라 설명 단계에서 차례 전 사람을 눌러도 "미제출"로 보였다 — 미제출은 서버가 missing 으로 준 것만.
            ("설명" 딱지만 있는 빈 상자는 gpt 사진 검수 1 — 글이 빠진 것처럼 보였다) */}
        <SayBoxes says={says} />
        {mode === 'vote' && (
          <div className="confirm-actions liar-pop-actions">
            <button type="button" data-liar-pop-cancel onClick={onClose}>
              취소
            </button>
            <button type="button" className="primary" data-liar-pop-vote data-liar-target={who} onClick={onVote}>
              {picked ? '이 사람 그대로' : '투표하기'}
            </button>
          </div>
        )}
        {mode === 'see' && (
          <div className="confirm-actions liar-pop-actions one">
            <button type="button" data-liar-pop-ok onClick={onClose}>
              닫기
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/** 동점 창(2초 · 누가 몇 표씩 · "한 번 더 투표합니다. 또 동점이면 라이어 승리") → 같은 투표 화면 */
function TiePop({ tie, nameOf, colorOf }: { tie: NonNullable<LiarView['tie']>; nameOf: (id: string | null) => string; colorOf: (id: string | null) => string }) {
  const rows = tie.top.map((a) => [a, tie.counts[a] ?? 0] as const);
  return (
    <div className="liar-pop-back" data-liar-tie-back>
      <div className="liar-pop tie" role="alertdialog" aria-label="동점" data-liar-tie>
        <p className="liar-tie-title">동점</p>
        <ol className="liar-tie-rows">
          {rows.length ? (
            rows.map(([a, n]) => (
              <li key={a}>
                <b style={{ color: colorOf(a) }}>{nameOf(a)}</b>
                <span className="mono">{n}표</span>
              </li>
            ))
          ) : (
            // ★★★ R162 6-3 — 아무도 안 찍음(같은 수 표인 동점과 헷갈리지 않게)
            <li className="dim">아무도 투표하지 않았어요</li>
          )}
        </ol>
        <p className="liar-tie-note">한 번 더 투표합니다.</p>
        <p className="liar-tie-warn liar-red">또 동점이면 라이어 승리</p>
      </div>
    </div>
  );
}


/** ★★★ R142 F1 — 단계 알림 팝업이 보이는 시간 */
export const LIAR_CUE_MS = 1500;

/**
 * ★★★ R142 F1 — 단계마다 "지금 뭘 하나" 한 줄(줄바꿈 없음 · 360×600 한 줄 · 가운뎃점 없음) · 소리는 기존 소리 중 이 단계에 아직 소리가 없는 것만.
 *   spotlight(사람 창 2초) · tie(동점 창) · assign(큰 키워드) · reveal(결과)은 따로 창이 있어 알림 없음.
 */
export function phaseCue(view: LiarView, me: string | null, nameOf: (id: string | null) => string): { text: string; sound: Parameters<typeof sfx>[0] | null } | null {
  const ph = view.phase;
  switch (ph) {
    // ★★★ R161 3-3(찬종 12-20 "단계마다 현재 단계 안내창을 많이 · 다들 무슨 단계인지 헷갈려한다") — 빠진 전환마다 알림을 더했다:
    //   배정 · 설명 두 바퀴째 · 지목 결과 · 결과(verdict) · 몇 번째 투표(다시 토론). 글은 정체를 드러내지 않는다(배정은 모두 같은 글)
    case 'assign':
      // ★ R183 — 도담이 멎어 무효가 된 문제를 다시 하는 중(까닭은 채팅의 시스템 줄에)
      if (view.redo) return { text: '무효! 새 제시어로 다시 해요', sound: 'hint' };
      return view.spectating ? null : { text: '제시어를 확인하세요', sound: null };
    case 'describe': {
      const lap2 = (view.laps ?? 1) > 1 && (view.lap ?? 1) > 1 && view.order[0] === view.turn ? '두 바퀴째! ' : '';
      if (view.turn && view.turn === me) return { text: `${lap2}내 차례! 설명하세요`, sound: null };
      return view.turn ? { text: `${lap2}${nameOf(view.turn)} 님 설명 차례`, sound: null } : null;
    }
    case 'discuss':
      return view.bout > 1 ? { text: `${view.bout}번째 투표! 다시 토론하세요`, sound: 'hint' } : { text: '누가 라이어일까요? 토론하세요', sound: 'hint' };
    case 'vote':
      return { text: me ? '라이어를 찍으세요!' : '라이어 투표 중', sound: null };
    case 'revote':
      return { text: me ? '한 번 더 찍으세요!' : '다시 투표 중', sound: 'go' };
    case 'defense':
      return { text: view.accused === me ? '내가 지목됐어요! 변론하세요' : `${nameOf(view.accused)} 님이 지목됐습니다`, sound: null };
    case 'final':
      return { text: view.accused === me ? '죽일까 살릴까 투표 중' : me ? '죽일까요, 살릴까요?' : '죽일까 살릴까 투표 중', sound: 'go' };
    case 'verdict': {
      // ★★★ R161 3-2 — 결과 알림(본인 화면도 같은 글 · 바보형 라이어 본인은 "당신이 라이어였습니다."가 먼저)
      const v = view.verdict;
      if (!v) return null;
      if (v.kind === 'liar' && v.who === me && view.mode === 'fool') return { text: '당신이 라이어였습니다.', sound: 'mg-final' };
      return { text: verdictText(v, nameOf), sound: v.kind === 'alive' ? 'mg-round' : 'mg-final' };
    }
    case 'guess':
      return { text: view.amLiar ? '키워드를 맞혀 보세요!' : '라이어가 키워드를 맞히는 중', sound: null };
    case 'appeal':
      return view.amLiar ? { text: '이의제기할까요?', sound: 'hint' } : null;
    case 'appealVote':
      return { text: view.amLiar || !me ? '이의제기 투표 중' : '라이어의 답, 인정할까요?', sound: 'go' };
    default:
      return null;
  }
}

/** ★★★ R161 3-2 — 결과 알림 글(서버 liarVerdictText 와 같은 글 — 채팅 시스템 줄) */
export function verdictText(v: NonNullable<LiarView['verdict']>, nameOf: (id: string | null) => string): string {
  if (v.kind === 'liar') return `${nameOf(v.who)} 님은 라이어였습니다`;
  if (v.kind === 'citizen') return `${nameOf(v.who)} 님은 시민이었습니다`;
  if (v.kind === 'alive') return `${nameOf(v.who)} 님이 살았습니다`;
  return v.from === 'revote' ? '또 동점! 라이어를 찾지 못했습니다' : '라이어를 찾지 못했습니다'; // ★★★ R161 덧 1
}

/**
 * ★★★ R161 3-3 ⓑ — 알림이 사라진 뒤에도 늘 보이는 "지금 단계 + 내가 할 일" 한 줄(판 머리 줄 바로 아래 · 휴대폰 키보드가 떠 있으면 숨김 — 단계 딱지만)
 *   짧은 한 줄 · 로직 설명 없음(docs/27 §2) · 가운뎃점 대신 띄어쓰기 · 정체를 드러내지 않는다
 */
export function liarNowLine(view: LiarView, me: string | null, nameOf: (id: string | null) => string): string {
  const ph = view.phase;
  switch (ph) {
    case 'assign':
      return view.spectating ? '제시어를 나누는 중' : '제시어를 확인하세요';
    case 'describe':
      if (view.turn && view.turn === me) return '내 차례  채팅 칸에 설명을 쓰세요';
      return view.turn ? `${nameOf(view.turn)} 님 설명 차례` : '설명 차례';
    case 'spotlight':
      return view.spot ? `${nameOf(view.spot)} 님이 설명했어요` : '설명 차례';
    case 'discuss':
      if (!me) return '토론 중';
      return view.myDiscussDone ? '토론 끝  다른 사람을 기다리는 중' : '누가 라이어일까요  다 됐으면 토론 끝';
    case 'vote':
      if (!me) return '투표 중';
      if (view.myVote) return '투표했어요  다른 사람을 기다리는 중';
      return '라이어 같은 사람을 찍으세요';
    case 'revote':
      // ★★★ R161 덧 1 — 재투표 동안 "또 동점이면 라이어 승리"가 늘 보이게
      if (!me) return '다시 투표 중  또 동점이면 라이어 승리';
      return view.myVote ? '투표했어요  또 동점이면 라이어 승리' : '다시 투표  또 동점이면 라이어 승리';
    case 'tie':
      return '동점  모두 다시 투표해요';
    case 'defense':
      return view.accused === me ? '변론하세요  채팅 칸에 쓰세요' : `${nameOf(view.accused)} 님 변론 듣는 중`;
    case 'final':
      if (!me || view.accused === me) return '죽일까 살릴까 투표 중';
      return view.myFinal === null ? '죽인다 또는 살린다를 누르세요' : '투표했어요  다른 사람을 기다리는 중';
    case 'verdict':
      return view.verdict ? verdictText(view.verdict, nameOf) : '';
    case 'guess':
      return view.amLiar ? '키워드를 맞혀 보세요  채팅 칸에 쓰세요' : '라이어가 키워드를 맞히는 중';
    case 'appeal':
      return view.amLiar ? '이의제기할까요?' : '라이어가 이의제기를 고르는 중';
    case 'appealVote':
      return view.amLiar || !me ? '이의제기 투표 중' : '라이어의 답  인정할까요?';
    case 'reveal':
      return '이번 판 결과';
    default:
      return '';
  }
}
