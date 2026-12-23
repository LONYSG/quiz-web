// =============================================================================
// ★★★ R174 (찬종 12-23 "'구경 중'이라는 팝업과 언제부터 참가가 가능한지 설명을 띄워") — 도중에 들어와 이번 미니게임 · 판을 기다리는 사람 본인에게만
//   꼴 = 라이어 "내 차례! 설명하세요" 와 같은 가운데 알림(.liar-cue) · 누르면 닫힘 · 입력을 막지 않음
//   · 다른 창(사람 창 · 동점 창)이 떠 있으면 기다렸다가 뜬다 · 뜬 때부터 SPECTATE_CUE_MS
//   · 낼 수 없는 것을 눌렀거나(판 안) 서버가 구경 중이라고 거절하면 다시 뜬다
// =============================================================================
import { useCallback, useEffect, useState } from 'react';

/** 단계 알림(1.5초)보다 길게 — 처음 보는 말이고 한 번만 뜬다 */
export const SPECTATE_CUE_MS = 2500;

/** 언제부터 함께하나 — 다음이 없으면(마지막 판 · 마지막 미니게임) "다음 게임" */
export function spectateFrom(v: { kind: 'liar'; round: number; rounds: number } | { kind: 'minigame'; series: { index: number; total: number } | null }): string {
  if (v.kind === 'liar') return v.round < v.rounds ? '다음 판' : '다음 게임';
  if (!v.series) return '다음 문제'; // 퀴즈 사이 미니게임 — 마지막 문제 뒤에는 나오지 않는다
  return v.series.index < v.series.total ? '다음 미니게임' : '다음 게임';
}
export const spectateText = (from: string): string => `구경 중! ${from}부터 함께해요`;

/** @param key 이번에 구경하는 판(구경 중이 아니면 null) · blocked 다른 창이 떠 있나 */
export function useSpectateCue(key: string | null, blocked: boolean): { shown: boolean; show: () => void; close: () => void } {
  const [armed, setArmed] = useState(0);
  const show = useCallback(() => setArmed((n) => n + 1), []);
  const close = useCallback(() => setArmed(0), []);
  useEffect(() => {
    if (key) show();
    else close();
  }, [key, show, close]);
  const shown = key !== null && armed > 0 && !blocked;
  useEffect(() => {
    if (!shown) return undefined;
    const t = window.setTimeout(close, SPECTATE_CUE_MS);
    return () => window.clearTimeout(t);
  }, [shown, armed, close]);
  return { shown, show, close };
}

export default function SpectateCue({ text, onClose }: { text: string; onClose: () => void }) {
  return (
    <div className="liar-cue-wrap">
      <p
        className="liar-cue spectate-cue"
        role="status"
        data-spectate-cue
        onPointerDown={(e) => {
          e.preventDefault(); // 채팅 칸 커서 · 휴대폰 키보드는 그대로
          e.stopPropagation();
          onClose();
        }}
      >
        {text}
      </p>
    </div>
  );
}
