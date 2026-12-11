// =============================================================================
// ★ R151 B-1 — 입력칸 안내 글(placeholder) 고르기: 긴 글이 입력칸 글 자리(안쪽 폭)에 다 들어가면 긴 글, 아니면 짧은 글
//   글자 크기는 바꾸지 않는다(줄여서 끼우지 않음 — 찬종 규칙). 잰 값 = 입력칸의 계산된 글꼴로 캔버스에 그린 글 폭 ↔ clientWidth − 좌우 안쪽 여백.
//   다시 재는 때: 글이 바뀔 때 · 입력칸 폭이 바뀔 때(ResizeObserver — 키보드 · 회전 · 창 크기) · 테마가 바뀔 때(qw:theme — 사무실 글꼴은 고정폭) · 글꼴을 다 읽었을 때
// =============================================================================
import { useEffect, useState, type RefObject } from 'react';

let cv: CanvasRenderingContext2D | null = null;
export function textFits(el: HTMLInputElement, text: string): boolean {
  const cs = getComputedStyle(el);
  cv ??= document.createElement('canvas').getContext('2d');
  if (!cv) return true;
  cv.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const inner = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  return cv.measureText(text).width <= inner + 0.5;
}

export function useFitHolder(ref: RefObject<HTMLInputElement | null>, long: string, short: string): string {
  const [fit, setFit] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el || !long || long === short) {
      setFit(true);
      return;
    }
    const check = () => setFit(textFits(el, long));
    check();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(check) : null;
    ro?.observe(el);
    window.addEventListener('qw:theme', check);
    window.addEventListener('resize', check);
    // 테마를 바꾸면 그 글꼴을 그때 읽는다(사무실 = 고정폭) — 다 읽은 뒤 한 번 더
    document.fonts?.addEventListener?.('loadingdone', check);
    void document.fonts?.ready.then(check);
    return () => {
      ro?.disconnect();
      window.removeEventListener('qw:theme', check);
      window.removeEventListener('resize', check);
      document.fonts?.removeEventListener?.('loadingdone', check);
    };
  }, [ref, long, short]);
  return fit ? long : short;
}
