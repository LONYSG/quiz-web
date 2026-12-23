// =============================================================================
// ★★★ R118 (docs/24 4-2 · 4-7) — 혼자 하기 화면 상태(서버 이벤트를 받아 모은다 · 판정 · 시계의 정본은 서버)
//   solo.started · solo.question · solo.result · solo.end · solo.state(새 탭 · 다시 붙음) · solo.none(도는 판 없음)
// ★★ R123 — solo.wrong(틀린 답 즉시 · wrongSeq 가 오를 때 화면이 입력칸을 흔든다) · solo.item(힌트 · 초성 · 남은 아이템) ·
//   solo.count(해설 중 Enter → 점 카운트) · start(items) · item(n, kind) · next(n)
// ★★ R124 — start = 누른 순간 카운트다운(countEndsAt — 서버 solo.started 의 firstAt 으로 맞춤) ·
//   answer = 친 답이 분명히 틀렸으면(probe 통에 없음) 서버를 기다리지 않고 곧바로 흔든다 — 그 답의 서버 solo.wrong 은 한 번 삼킨다
// ★★★ R125 — probe 를 정답 지문(sure)으로 갈음: 지문에 걸리면 곧바로 "정답!"(잠근 상자의 정답 · 해설 · 해설 시간 · 점 카운트를 화면이 먼저) ·
//   안 걸리면 곧바로 흔든다(지문 = 서버 판정과 똑같음 · shared soloSure). 뒤에 오는 solo.result 가 점수 · 목숨 · 시계의 정본으로 조용히 갈아 끼운다(소리 · 연출은 한 번).
//   어긋남(화면은 맞음 · 서버 solo.wrong) = 서버를 따라 되돌리고 흔든다 · 시간 끝은 서버의 solo.result(timeout)를 따른다.
// =============================================================================

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import { noteRecentSolo } from '../reportRecent.js';
import { SOLO, SOLO_POINTS_PER_CORRECT, VIDEO_POINTS, openSoloSure, soloExplainMs, type SoloEndView, type SoloItemCounts, type SoloItemKind, type SoloMeView, type SoloQuestionView, type SoloResultView, type HintTags } from '@quiz/shared';

export type SoloPhase = 'start' | 'starting' | 'play' | 'end';

export interface SoloState {
  phase: SoloPhase;
  q: SoloQuestionView | null;
  last: SoloResultView | null;
  lives: number;
  correct: number;
  end: SoloEndView | null;
  error: string | null;
  /** ★ R123 — 틀린 답이 올 때마다 1 씩(같은 값이면 흔들지 않는다) */
  wrongSeq: number;
  /** ★★ R124 — 시작 카운트다운이 끝나는 때(서버 시계 · 첫 문제가 오면 null) */
  countEndsAt: number | null;
  /** ★★ R129 — "왕도는 있다"로 건너뛴 문제 수(이 판 · 시작 알림 "15개 맞힌 데서 시작") · 0 = 안 삼 */
  royalFrom: number;
  /** ★★★ R168 — 서버가 꺼져 문제 앞에서 멈춘 판(해설 화면 없음) · n = 이어 하면 나올 문제 차례 */
  held: { n: number; pausedAt: number } | null;
  /** ★★★ R168 — 멈춘 까닭이 서버 점검인가(글이 다르다) */
  byRestart: boolean;
}

const INIT: SoloState = { phase: 'start', q: null, last: null, lives: 3, correct: 0, end: null, error: null, wrongSeq: 0, countEndsAt: null, royalFrom: 0, held: null, byRestart: false };

export async function fetchSoloMe(): Promise<SoloMeView | null> {
  try {
    const r = await fetch('/api/solo/me', { credentials: 'same-origin', cache: 'no-store' });
    if (!r.ok) return null;
    return (await r.json()) as SoloMeView;
  } catch {
    return null;
  }
}

export async function fetchBeltCard(accountId: string): Promise<{ belt: number | null; bare?: boolean; best: number; at: string | null } | null> {
  try {
    const r = await fetch(`/api/solo/belt/${encodeURIComponent(accountId)}`, { credentials: 'same-origin', cache: 'no-store' });
    if (!r.ok) return null;
    return (await r.json()) as { belt: number | null; bare?: boolean; best: number; at: string | null };
  } catch {
    return null;
  }
}

/**
 * ★★★ R125 — 화면이 먼저 아는 판정: 'ok'(지문에 걸림 · 정답 · 해설을 연 값) · 'wrong'(안 걸림 = 서버도 틀림) · null(모름 — 서버를 기다린다:
 *   지문이 없음(옛 서버) · 마감이 지남(서버가 시간 끝을 정한다) · 검사용 옛 길 qw.solo.noSure)
 */
export function soloLocalJudge(q: SoloQuestionView, text: string, now: number): { ok: true; answer: string; explanation: string | null } | { ok: false } | null {
  if (!q.sure || now > q.endsAt) return null;
  // 검사용(ui-check --r124 · r125 가 옛 길 = 서버를 기다리는 길을 잰다) — 사람 화면에는 이 값이 없다
  try {
    if (localStorage.getItem('qw.solo.noSure') === '1') return null;
  } catch {
    /* 저장소 없음 — 그대로 */
  }
  const o = openSoloSure(q.sure, text);
  return o ? { ok: true, ...o } : { ok: false };
}

export function useSolo(socket: Socket, resume: boolean, serverNow: () => number) {
  const [s, setS] = useState<SoloState>(resume ? { ...INIT, phase: 'starting' } : INIT);
  const phaseRef = useRef(s.phase);
  phaseRef.current = s.phase;
  /** 화면이 먼저 흔든 틀린 답 수(문제 번호별) — 서버의 solo.wrong 을 그만큼 삼킨다 */
  const early = useRef<{ n: number; k: number }>({ n: 0, k: 0 });
  /** ★★★ R125 — 화면이 먼저 "정답!"을 띄운 문제 번호(서버 solo.result 가 오면 0) */
  const localOk = useRef(0);
  /** ★★★ R172 — 지금 화면의 문제(제보의 최근 목록에 넣을 글) */
  const shown = useRef<SoloQuestionView | null>(null);

  useEffect(() => {
    // ★★ R129 — 왕도는 있다면 맞힌 개수가 그 출발점에서(서버 값)
    const onStarted = (p: { lives: number; firstAt?: number; correct?: number; royal?: { from: number } }) =>
      setS((x) => ({
        ...x,
        phase: 'play',
        lives: p.lives,
        correct: p.correct ?? 0,
        royalFrom: p.royal?.from ?? 0,
        q: null,
        last: null,
        end: null,
        error: null,
        held: null,
        byRestart: false,
        countEndsAt: p.firstAt ?? x.countEndsAt,
      }));
    // ★★ R129 — 첫 문제가 나오면 시작 알림(royalFrom)은 끝(이어 하기 카운트다운에 다시 뜨지 않게)
    const onQuestion = (q: SoloQuestionView) => {
      shown.current = q;
      setS((x) => ({ ...x, phase: 'play', q, last: null, lives: q.lives, correct: q.correct, error: null, countEndsAt: null, royalFrom: 0, held: null, byRestart: false }));
    };
    const onResult = (r: SoloResultView) => {
      if (localOk.current === r.n) localOk.current = 0;
      // ★★★ R172 — 제보의 최근 목록(같은 문제는 한 번만)
      if (r.questionId && shown.current?.n === r.n) noteRecentSolo(r.questionId, r.n, shown.current.text, r.answer);
      setS((x) => ({ ...x, last: r, lives: r.lives, correct: r.correct }));
    };
    const onEnd = (e: SoloEndView) => setS((x) => ({ ...x, phase: 'end', end: e, q: x.q }));
    const onState = (p: { lives: number; correct: number; question: SoloQuestionView | null; last: SoloResultView | null; firstAt?: number | null; pausedAt?: number | null; pausedWhy?: string | null; heldN?: number | null }) => {
      if (p.question) shown.current = p.question;
      setS((x) => ({
        ...x,
        phase: 'play',
        lives: p.lives,
        correct: p.correct,
        // ★★★ R128 — 이어 하기 카운트다운 중(firstAt)이면 카드를 비운다
        // ★★★ R168 — 문제 앞에서 멈춘 판이면 옛 카드도 비운다
        q: p.firstAt || p.heldN ? null : (p.question ?? x.q),
        held: p.pausedAt && p.heldN ? { n: p.heldN, pausedAt: p.pausedAt } : null,
        byRestart: Boolean(p.pausedAt) && p.pausedWhy === 'restart',
        last: p.last ? { ...p.last, pausedAt: p.pausedAt ?? p.last.pausedAt ?? null } : null,
        error: null,
        countEndsAt: p.firstAt ?? null,
      }));
    };
    // ★★★ R128 D — 해설 때 멈춤 · 이어 하기(3 · 2 · 1 뒤 새 문제)
    const onPaused = (p: { n: number; pausedAt: number }) =>
      setS((x) => (x.last?.n === p.n ? { ...x, last: { ...x.last, countAt: null, pausedAt: p.pausedAt }, byRestart: false } : x));
    const onResumed = (p: { firstAt: number; lives: number; correct: number }) =>
      setS((x) => ({ ...x, phase: 'play', q: null, last: null, lives: p.lives, correct: p.correct, countEndsAt: p.firstAt, error: null, held: null, byRestart: false }));
    const onNone = () => setS((x) => (x.phase === 'starting' || x.phase === 'play' ? { ...INIT } : x));
    const onWrong = (p: { n: number }) => {
      // 화면이 이미 흔든 답이면 한 번 삼킨다(같은 답에 두 번 흔들지 않게)
      if (early.current.n === p.n && early.current.k > 0) {
        early.current.k -= 1;
        return;
      }
      // ★★★ R125 1-3 — 화면은 맞다고 했는데 서버는 틀렸다(있으면 안 된다) → 서버를 따라 문제로 되돌리고 흔든다(서버 로그에 한 줄은 서버가 남긴다)
      if (localOk.current === p.n) {
        localOk.current = 0;
        setS((x) => (x.q?.n === p.n && x.last?.n === p.n ? { ...x, last: null, correct: x.q.correct, wrongSeq: x.wrongSeq + 1 } : x));
        return;
      }
      setS((x) => (x.q?.n === p.n && !x.last ? { ...x, wrongSeq: x.wrongSeq + 1 } : x));
    };
    const onItem = (p: { n: number; kind: SoloItemKind; text: string | null; tags?: HintTags | null; items: SoloItemCounts; usedHere: SoloItemKind[] }) =>
      setS((x) =>
        x.q?.n === p.n
          ? { ...x, q: { ...x.q, items: p.items, usedHere: p.usedHere, ...(p.kind === 'hint' ? { hint: p.text } : p.kind === 'initial' ? { initial: p.text, initialTags: p.tags ?? null } : {}) } }
          : x,
      );
    const onCount = (p: { n: number; countAt: number; nextAt: number }) =>
      setS((x) => (x.last?.n === p.n ? { ...x, last: { ...x.last, countAt: p.countAt, nextAt: p.nextAt } } : x));
    const onError = (e: { code: string; message: string; detail?: string | null }) => {
      if (phaseRef.current !== 'starting') return;
      setS((x) => ({ ...x, phase: 'start', error: e.message }));
    };
    socket.on('solo.started', onStarted);
    socket.on('solo.question', onQuestion);
    socket.on('solo.result', onResult);
    socket.on('solo.end', onEnd);
    socket.on('solo.state', onState);
    socket.on('solo.none', onNone);
    socket.on('solo.wrong', onWrong);
    socket.on('solo.item', onItem);
    socket.on('solo.count', onCount);
    socket.on('solo.paused', onPaused);
    socket.on('solo.resumed', onResumed);
    socket.on('error', onError);
    // 다시 붙으면(소켓이 새로 이어지면) 서버가 solo.state 를 보낸다 · 처음 열 때 도는 판이 있으면 묻는다
    if (resume) socket.emit('solo.sync', {});
    return () => {
      socket.off('solo.started', onStarted);
      socket.off('solo.question', onQuestion);
      socket.off('solo.result', onResult);
      socket.off('solo.end', onEnd);
      socket.off('solo.state', onState);
      socket.off('solo.none', onNone);
      socket.off('solo.wrong', onWrong);
      socket.off('solo.item', onItem);
      socket.off('solo.count', onCount);
      socket.off('solo.paused', onPaused);
      socket.off('solo.resumed', onResumed);
      socket.off('error', onError);
    };
  }, [socket, resume]);

  const start = useCallback(
    (items?: SoloItemCounts, royal?: { from: number; price: number } | null) => {
      // ★★ R124 — 누른 순간 3 · 2 · 1(서버의 firstAt 이 오면 그 값으로 맞춘다 · 준비는 그 사이 서버에서)
      // ★★ R129 — 왕도는 있다: 화면이 본 값(price)을 같이 보낸다(서버가 지금 띠로 다시 정하고 다르면 시작하지 않는다)
      setS({ ...INIT, phase: 'starting', countEndsAt: serverNow() + SOLO.START_COUNT_MS, correct: royal?.from ?? 0, royalFrom: royal?.from ?? 0 });
      socket.emit('solo.start', { ...(items ? { items } : {}), ...(royal ? { royal: royal.price } : {}) });
    },
    [socket, serverNow],
  );
  const answer = useCallback(
    (q: SoloQuestionView, text: string) => {
      socket.emit('solo.answer', { n: q.n, text });
      const now = serverNow();
      const j = soloLocalJudge(q, text, now);
      if (!j) return;
      if (j.ok) {
        // 곧바로 "정답!" — 서버 resolve 와 같은 셈(해설 시간 = 글자 수 · 점 카운트 = COUNT_MS · 맞힌 수 + 1 · 목숨 그대로) · 정본은 뒤에 오는 solo.result
        localOk.current = q.n;
        const explainUntil = now + soloExplainMs(j.answer, j.explanation);
        const last: SoloResultView = {
          n: q.n,
          ok: true,
          end: 'correct',
          answer: j.answer,
          explanation: j.explanation,
          lives: q.lives,
          correct: q.correct + 1,
          countAt: explainUntil,
          nextAt: explainUntil + SOLO.COUNT_MS,
          explainUntil,
          ms: Math.max(0, now - (q.endsAt - q.limitMs)),
          // ★★★ R128 — 기출이면 2P(영상 줄은 뒤에 오는 solo.result 가 채운다)
          points: q.video ? VIDEO_POINTS : SOLO_POINTS_PER_CORRECT,
        };
        setS((x) => (x.q?.n === q.n && !x.last ? { ...x, last, correct: last.correct } : x));
        return;
      }
      if (early.current.n !== q.n) early.current = { n: q.n, k: 0 };
      early.current.k += 1;
      setS((x) => (x.q?.n === q.n && !x.last ? { ...x, wrongSeq: x.wrongSeq + 1 } : x));
    },
    [socket, serverNow],
  );
  // ★★★ R161 4-3 — 까닭(hidden · blur2s · blur(휴대폰)) · 직전 키를 같이(서버 기록)
  const away = useCallback((n: number, why = 'blur', key = '') => socket.emit('solo.away', { n, why, key }), [socket]);
  const quit = useCallback(() => socket.emit('solo.quit', {}), [socket]);
  const item = useCallback((n: number, kind: SoloItemKind) => socket.emit('solo.item', { n, kind }), [socket]);
  // ★★★ R139 1-A — 포기(목숨 −1 · 서버가 시간 초과 길로 끝낸다)
  const giveup = useCallback((n: number) => socket.emit('solo.giveup', { n }), [socket]);
  const next = useCallback((n: number, skip = false) => socket.emit('solo.next', skip ? { n, skip: true } : { n }), [socket]);
  const reset = useCallback(() => setS(INIT), []);
  // ★★★ R128 D — 해설 때 일시정지(단추 · Alt+P · 화면 밖 · 유튜브 링크) · 이어 하기
  const pause = useCallback((n: number, why: 'button' | 'away' | 'link') => socket.emit('solo.pause', { n, why }), [socket]);
  const resumePaused = useCallback(() => socket.emit('solo.resume', {}), [socket]);
  return { s, start, answer, away, quit, item, giveup, next, reset, pause, resumePaused };
}
