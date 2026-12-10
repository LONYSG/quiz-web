// =============================================================================
// ★★★ 숫자 맞히기 셋 (R052 · D-239) — 얼마게요 · 빅맥지수 · 얼마나 될까
//
// ★ 얼마게요: 그림 + 이름 + 브랜드 → 가격(원) · 빅맥지수: 품목 그림 + "한국 N원 · A국 N원 · B국 N원 → 목표국은?" · 얼마나: 질문 + 그림 + 단위.
// ★ 점수 = 비율 오차 |ln(입력/정답)| 작은 순(서버). 입력은 한 번 · 12초.
// =============================================================================

import type { Socket } from 'socket.io-client';
import type { MinigameView } from '../useRoom.js';
import { usePlayT0, useFrameNow } from './playClock.js';
import { AsOfLine, NumberInput, QuizImage, SeenBadge, dimsOf } from './QuizParts.js';

interface Props {
  socket: Socket;
  view: MinigameView;
  serverNow: () => number;
  mobile: boolean;
}


export default function QuizNumber({ socket, view, serverNow }: Props) {
  const p = view.round?.params ?? {};
  const playing = view.phase === 'play';
  const { t0 } = usePlayT0(view, serverNow);
  const now = useFrameNow(playing);
  const playMs = view.round?.playMs ?? 12000;
  const left = t0 !== null ? Math.max(0, 1 - (now - t0) / playMs) : 1;

  return (
    <div className={`quiz-stage quiz-${view.key}`}>
      <SeenBadge view={view} />
      {view.key === 'price' && (
        <div className="quiz-q">
          <QuizImage imageId={p.imageId as string | null} dims={dimsOf(p, p.imageId as string | null)} alt={String(p.name ?? '')} className="quiz-pic" />
          <div className="quiz-q-text" data-wrap-ok>
            <p className="quiz-brand dim">{String(p.brand ?? '')}</p>
            <p className="quiz-name no-copy">{String(p.name ?? '')}</p>
            <AsOfLine view={view} />
            {/* ★★★ R147 0-1 ⑤ (V129) — 단위 '원'은 입력칸 옆 한 곳만(옛 "얼마일까요? (원)" + 입력칸 옆 '원' 두 번) */}
            <p className="quiz-ask">얼마일까요?</p>
          </div>
        </div>
      )}
      {view.key === 'estimate' && (
        <div className="quiz-q">
          {Boolean(p.imageId || p.dummy) && <QuizImage imageId={p.imageId as string | null} dims={dimsOf(p, p.imageId as string | null)} alt="" className="quiz-pic" />}
          <div className="quiz-q-text" data-wrap-ok>
            <p className="quiz-name no-copy">{String(p.question ?? '')}</p>
            <AsOfLine view={view} />
            {/* ★★★ R147 1부 덧 — 단위는 입력칸 옆 한 곳만(가격 0-1 ⑤ 와 같게 · 옛 "단위: 년" 줄 + 입력칸 옆 '년' 두 번) —
                그림 옆 글 칸이 한 줄 줄어 아이폰 SE + 키보드에서 긴 문제(직지 56자)의 입력 줄 9px 넘침이 없어짐(`--r147=topic` estimate) */}
          </div>
        </div>
      )}
      <NumberInput
        view={view}
        socket={socket}
        t0={t0}
        unit={view.key === 'estimate' ? String(p.unit ?? '') : '원'}
        allowDecimal={view.key === 'estimate' && Number(p.displayDecimals ?? 0) > 0}
        placeholder={view.key === 'estimate' ? '어림한 숫자' : '가격'}
      />
    </div>
  );
}
