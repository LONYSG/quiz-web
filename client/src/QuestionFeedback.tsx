// =============================================================================
// ★★★ 지난 판 문제 목록 — R056 · D-246 문제 평가(설문)에서 ★ R099 평가 입력을 뺀 것
//
// ★★★ R099 (찬종 2026-11-12 · #127 "왜 문제 평가를 안 받아?" 에 답): "평가 버튼 그냥 빼자. 평가는 나만 할게 — 제보로.
//   다른 애들은 포인트 벌 생각밖에 없어." → 공개 화면 평가 줄(R056 · R068 +1P · R071 요청 문항) · 결과 · 로비 목록의 👍 😐 👎 · 사유 · 의견을 뺐다.
// ★ 남긴 것: 문제 목록(번호 · 문항 번호 복사 · 질문 앞 60자 → 누르면 전체 · 정답) + 줄마다 제보(📝 — 그 문항이 채워진 제보 창).
//   (나) 결과 화면 — ResultFeedback: 순위 아래 접이식 "이번 판 문제" (늘 접힌 채 시작 · 펼침은 기억)
//   (다) 로비 — LastGameFeedback: "지난 판 문제" 링크 → 같은 목록을 팝업으로(D-217 — ✕ · 바깥 · Esc)
// ★ 미니게임 문항은 넣지 않는다(퀴즈 문제만).
// =============================================================================

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, ChevronRight, ClipboardList } from 'lucide-react';
import Icon from './Icon.js';
import { fetchGameFeedback, type FeedbackItem } from './api.js';
import { failed as warmFailed, useWarm, warm } from './warm.js';
import { usePopup } from './popup.js';
import Sheet from './Sheet.js';
import { QReportButton } from './AppReport.js';
import { useUiMode } from './uiMode.js';
import { PictureText } from './Emoji.js';
import { fitHalfRows, markFade } from './chatFade.js';

// ── (나)(다) 결과 · 로비 목록 ─────────────────────────────────────────────────
/** 모바일 접힌 줄에 보이는 질문 앞 글자 수 */
const MOBILE_HEAD = 28;
// ★★★ R144 A — 글자 묶음(grapheme)으로 자른다(옛: 코드 포인트 — 🇺🇸 · 👨‍🏫 가 반으로 잘릴 수 있었다)
const graphemes = (s: string) => [...new Intl.Segmenter('und', { granularity: 'grapheme' }).segment(s)].map((x) => x.segment);
const headOf = (s: string, n: number) => { const g = graphemes(s); return g.length > n ? `${g.slice(0, n).join('')}…` : s; };

function FeedbackRow({ item, open, onToggle }: { item: FeedbackItem; open: boolean; onToggle: () => void }) {
  const mobile = useUiMode() === 'mobile';
  const full = item.full ?? item.text;
  const shown = open ? full : mobile ? headOf(full, MOBILE_HEAD) : item.text;
  // ★★★ R148 2부 ③ — … 로 줄였을 때만 "누르면 전체" 표시(밑줄 점선 · 캐치 제시어와 같은 부품 .tap-more)
  const cut = !open && shown !== full;
  return (
    <li className={`fb-row${open ? ' open' : ''}`} data-fb-question={item.questionId}>
      <div className="fb-row-head">
        {/* ★ R063 — 순번은 고정폭 열 — 자릿수가 달라도 질문 시작 자리가 같다 · ★★★ R135 A-2 — 문항 번호(#id)는 뺐다 */}
        <span className="fb-no mono">{item.index}</span>
        <button type="button" className="fb-q" aria-expanded={open} onClick={onToggle}>
          {/* ★ 질문은 복사 막기 그대로(R050) */}
          <span className={cut ? 'fb-text no-copy tap-more' : 'fb-text no-copy'} data-wrap-ok={open || undefined} data-tap-more={cut ? '1' : undefined}><PictureText text={shown} /></span>
          {(open || !mobile) && (
            <span className="fb-answer dim">
              정답 <strong>{item.answer}</strong>
            </span>
          )}
        </button>
        <QReportButton questionId={item.questionId} questionIndex={item.index} />
      </div>
    </li>
  );
}

/**
 * 이번 판 문제 목록 — ★★★ R125 B1: 판 번호마다 마지막에 안 값(warm). 결과 화면이 받은 목록을 로비의 "지난 판 문제"가 그대로 쓰고
 *   (버튼이 보일 때 미리 읽음) · 열 때 한 번 새로 받아 조용히 바꾼다(평가 점이 바뀌었을 수 있다).
 */
const fbKey = (gameId: string) => `fb:${gameId}`;
const loadFb = (gameId: string) => () => fetchGameFeedback(gameId);
function useGameFeedbackItems(gameId: string, refresh = true) {
  const items = useWarm<FeedbackItem[]>(fbKey(gameId), loadFb(gameId), refresh) ?? null;
  return { items, err: !items && warmFailed(fbKey(gameId)) };
}

function FeedbackListView({ items, err, fitHalf = false }: { items: FeedbackItem[] | null; err: boolean; fitHalf?: boolean }) {
  const [openId, setOpenId] = useState<string | null>(null);
  // ★★★ R154 B — 목록이 칸 안 스크롤이면 "더 있다" 흐림(결과 순위표와 같은 부품 · chatFade.markFade · data-fade-scroll) — 펼친 줄 · 크기가 바뀌면 다시 잼
  //   (지난 판 문제 창 .fb-modal 은 목록이 스크롤하지 않아 표시가 붙지 않는다)
  const olRef = useRef<HTMLOListElement>(null);
  useLayoutEffect(() => {
    const ol = olRef.current;
    if (!ol) return undefined;
    // ★★★ R155 A — 칸 안 스크롤이면 칸 높이를 "온 줄 n개 + 다음 줄의 반"으로(chatFade.fitHalfRows · 결과 PC 순위표와 한꺼번에) → 흐림 표시
    //   맞춘 높이가 칸 크기를 묶어 두므로 창 크기 · 테마(글꼴)가 바뀌면 칸 ResizeObserver 말고도 다시 맞춘다
    const run = (force?: unknown) => {
      if (ol.dataset.fitHalf != null) fitHalfRows(force === true);
      markFade(ol, false);
    };
    run(true); // 목록 내용 · 펼친 줄이 바뀐 때는 꼭 다시 맞춘다
    const ro = new ResizeObserver(() => run());
    for (const el of [ol, ...Array.from(ol.children)]) ro.observe(el);
    window.addEventListener('resize', run);
    window.addEventListener('qw:theme', run);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', run);
      window.removeEventListener('qw:theme', run);
    };
  }, [items, openId]);
  if (err) return <p className="dim fb-empty">문제 목록을 불러오지 못했어요.</p>;
  if (!items) return <div className="fb-wait" aria-hidden="true" />;
  if (items.length === 0) return <p className="dim fb-empty">문제가 없어요.</p>;
  return (
    <ol className="fb-list" data-loaded="1" ref={olRef} data-fade-scroll="" data-fit-half={fitHalf ? '' : undefined}>
      {items.map((it) => (
        <FeedbackRow key={it.questionId} item={it} open={openId === it.questionId} onToggle={() => setOpenId((x) => (x === it.questionId ? null : it.questionId))} />
      ))}
    </ol>
  );
}

export function FeedbackList({ gameId }: { gameId: string }) {
  const { items, err } = useGameFeedbackItems(gameId);
  return <FeedbackListView items={items} err={err} />;
}

const OPEN_KEY = 'qw.fbResultOpen';
const readOpen = (): boolean => {
  try {
    return localStorage.getItem(OPEN_KEY) === '1';
  } catch {
    return false;
  }
};

/** 결과 화면 — 순위 아래 접이식. ★ PC 는 결과 카드가 남는 높이만 쓰고 목록만 줄어든다(안에서 스크롤)
 *  ★ R068 (찬종 #68) — 늘 접힌 채로 시작 · 직접 펼치면 그 뒤로 펼친 채(localStorage) · 접혀 있어도 머리 줄에 문제 수. */
export function ResultFeedback({ gameId }: { gameId: string }) {
  const { items, err } = useGameFeedbackItems(gameId);
  const [open, setOpenState] = useState<boolean>(readOpen);
  const setOpen = (v: boolean) => {
    setOpenState(v);
    try {
      localStorage.setItem(OPEN_KEY, v ? '1' : '0');
    } catch {
      /* 저장 못 해도 화면은 그대로 */
    }
  };
  return (
    <div className={open ? 'fb-result open' : 'fb-result'} data-fb-default={open ? 'open' : 'closed'}>
      <button type="button" className="fb-result-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon icon={open ? ChevronDown : ChevronRight} />
        <Icon icon={ClipboardList} /> 이번 판 문제
        {items && items.length > 0 && (
          <span className="mono fb-count" data-fb-count>
            {items.length}문제
          </span>
        )}
      </button>
      {open && <FeedbackListView items={items} err={err} fitHalf />}
    </div>
  );
}

/** 로비 — "지난 판 문제" 버튼 + 팝업(D-217 — ✕ · 바깥 · Esc) · ★ R123 방 설정 카드에서 빼서 위 막대 제보 버튼 옆(같은 크기 아이콘 버튼) */
export function LastGameFeedback({ gameId }: { gameId: string }) {
  const [open, setOpen] = usePopup('feedback-last');
  const close = useCallback(() => setOpen(false), [setOpen]);
  // ★★★ R125 B1 — 버튼이 보이면 목록을 미리(결과 화면이 이미 받았으면 그 값 그대로)
  useEffect(() => {
    void warm(fbKey(gameId), loadFb(gameId), 60_000);
  }, [gameId]);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      close();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, close]);
  return (
    <>
      {/* ★★ R133 A-2 — 위 막대의 다른 단추(초대 · 나가기)와 같은 꼴 · 같은 높이(옛 카드 안 margin-top 을 지움 — styles R133) · 모바일 막대에서는 숨김(☰ 안 "지난 판 문제" 줄) */}
      <button type="button" id="feedback-last-btn" className="ghost tiny fb-last-btn" title="지난 판 문제" aria-label="지난 판 문제" onClick={() => setOpen(true)}>
        <Icon icon={ClipboardList} />
        <span className="lbl">지난 판</span>
      </button>
      {open &&
        createPortal(
          <div
            className="modal-back popup-back"
            onPointerDown={(e) => {
              if (e.target === e.currentTarget) close();
            }}
          >
            {/* ★★ R133 A-1 — 창 틀 하나(Sheet · R127): PC 는 위 막대 단추 아래 · 모바일은 ☰ 메뉴 "지난 판 문제" 줄이 연다 → 메뉴 자리를 넘겨받고 [← 뒤로] = 메뉴 */}
            <Sheet id="feedback-last" className="modal fb-modal" label="지난 판 문제" title={<p className="pop-title"><Icon icon={ClipboardList} /> 지난 판 문제</p>} onClose={close}>
              <FeedbackList gameId={gameId} />
            </Sheet>
          </div>,
          document.body,
        )}
    </>
  );
}
