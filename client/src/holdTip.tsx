// =============================================================================
// ★★★ R169 — 손가락으로 길게 누르면 작은 설명 한 줄(마우스는 title 이 한다 — 휴대폰에는 올려놓기가 없다)
//   누른 자리 위에 1.8초 · 뒤이은 누름(자리 칸의 사람 창 열기 등)은 한 번 삼킨다 · text 가 null 이면 아무것도 안 한다
// =============================================================================
import { useEffect, useMemo, useRef, type PointerEvent as RPointerEvent } from 'react';

const HOLD_MS = 450;
const SHOW_MS = 1800;

function show(el: Element, text: string): void {
  document.querySelector('.hold-tip')?.remove();
  const r = el.getBoundingClientRect();
  const tip = document.createElement('div');
  tip.className = 'hold-tip';
  tip.setAttribute('role', 'status');
  tip.textContent = text;
  document.body.appendChild(tip);
  const w = tip.offsetWidth;
  const h = tip.offsetHeight;
  tip.style.left = `${Math.max(8 + w / 2, Math.min(window.innerWidth - 8 - w / 2, r.left + r.width / 2))}px`;
  tip.style.top = `${Math.max(8 + h, r.top - 6)}px`;
  setTimeout(() => tip.remove(), SHOW_MS);
}

export function useHoldTip(text: string | null) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => stop, []);
  return useMemo(() => {
    if (text === null) return {};
    return {
      onPointerDown: (e: RPointerEvent) => {
        if (e.pointerType === 'mouse') return;
        const el = e.currentTarget;
        stop();
        timer.current = setTimeout(() => {
          timer.current = null;
          show(el, text);
          const eat = (c: Event) => {
            c.preventDefault();
            c.stopPropagation();
          };
          window.addEventListener('click', eat, { capture: true, once: true });
          // 손을 떼도 누름이 안 오는 브라우저가 있다 — 다음 진짜 누름을 삼키지 않게 뗀 뒤 곧 푼다
          window.addEventListener('pointerup', () => setTimeout(() => window.removeEventListener('click', eat, true), 80), { once: true });
          window.addEventListener('pointercancel', () => window.removeEventListener('click', eat, true), { once: true });
        }, HOLD_MS);
      },
      onPointerUp: stop,
      onPointerCancel: stop,
      onPointerLeave: stop,
      onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
    };
  }, [text]);
}
