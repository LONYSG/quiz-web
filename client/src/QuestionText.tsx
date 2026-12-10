// =============================================================================
// 문제 지문 (R035) — 문장마다 줄을 바꾸고, 긴 문장은 글자를 조금 줄여 한 줄에 넣는다
//
// ★ 건우: "2문장 이상이면 중간에 줄바꿈을 해서 글이 최대한 끊기지 않게. 한 문장이 줄이 바뀌어 버리면 가독성이 확 떨어진다."
// ★ 방법
//   1. shared/splitSentences 로 문장을 나눈다 (기준과 예외는 그 파일 헤더)
//   2. 문장 한 줄씩 그린다 (줄바꿈 금지 상태로 잰다)
//   3. 가장 긴 줄이 칸보다 넓으면 글자를 1px 씩 줄인다 — 최소 MIN_PX 까지
//   4. 그래도 넘치는 아주 긴 문장만 **어절 단위로** 줄을 바꾼다 (예외)
//   ★ 칸 폭이 바뀌면(창 크기) 다시 잰다.
// =============================================================================

import { splitSentences } from '@quiz/shared';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { PictureText } from './Emoji.js';
import { markFade } from './chatFade.js';

/** 기본 글자 크기(px) — R034 의 1.28rem(20.5px)에서 조금 줄였다 */
const BASE_PX = 19;
/** 긴 문장을 위해 여기까지 줄인다 */
const MIN_PX = 15;
/**
 * ★★ R069 (R068 240자 검사 권고) — 좁은 칸(지문 칸 폭 ≤ 400px · 휴대폰)은 **글자 수로 정한다**(재는 때에 따라 안 흔들리게).
 *   R068 실측(360 · 높이 740): 140자 19px 7줄 · 197자 19px 11줄(입력칸 66px 아래) · 15px 9줄(보임) · 240자 15px 9줄(보임).
 *   → 150자 넘음 15px · 120~150자 17px · 그 밖 19px 를 **위 끝**으로(옛 자동 맞춤 값이 더 작으면 그것) · 늘 줄바꿈. PC(넓은 칸)는 옛 자동 맞춤 그대로.
 */
const NARROW_MAX_W = 400;
/**
 * ★ R094 (D-351 · 찬종 #125 "채팅창을 약간 줄이고 문제창을 넓게") — 넓은 PC 칸은 기본 글자를 키운다(긴 문장은 예전처럼 줄여 맞춘다).
 *   R094 실측 전: 2560 칸 1912px 에 27px(19 × 1.42) — 오른쪽 절반이 비었다.
 */
function basePxFor(width: number): number {
  if (width >= 1400) return 24;
  if (width >= 960) return 21;
  return BASE_PX;
}
export function narrowPx(chars: number): number {
  if (chars > 150) return 15;
  if (chars >= 120) return 17;
  return BASE_PX;
}

export default function QuestionText({ text }: { text: string }) {
  const lines = useMemo(() => splitSentences(text), [text]);
  const boxRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<{ px: number; wrap: boolean }>({ px: BASE_PX, wrap: false });

  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return undefined;
    const measure = () => {
      const spans = [...box.querySelectorAll<HTMLElement>('.q-line')];
      const width = box.clientWidth;
      // ★ R041 — 화면이 클수록 뿌리 글자(html)가 커진다 → 지문의 기본·하한도 같은 비율로 (16px 기준)
      const k = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 || 1;
      const narrow = width > 0 && width <= NARROW_MAX_W;
      if (narrow) box.dataset.narrow = '1';
      else delete box.dataset.narrow;
      const base = Math.round(basePxFor(width) * k);
      const min = Math.round(MIN_PX * k);
      let px = base;
      const widest = () => Math.max(0, ...spans.map((el) => el.scrollWidth));
      box.style.setProperty('--q-px', `${px}px`);
      box.dataset.wrap = '0';
      while (px > min && widest() > width) {
        px -= 1;
        box.style.setProperty('--q-px', `${px}px`);
      }
      let wrap = widest() > width;
      // ★ R069 — 좁은 칸은 글자 수 규칙이 **위 끝**(옛 맞춤보다 크게는 안 한다 — 긴 문장이 있는 짧은 글은 옛 값이 더 작다) · 늘 줄바꿈
      if (narrow) {
        px = Math.min(px, Math.round(narrowPx([...text].length) * k));
        box.style.setProperty('--q-px', `${px}px`);
        wrap = true;
      }
      // ★★ R039 — 잴 때 바꾼 줄바꿈 상태를 **DOM 에도 다시** 적는다.
      //   ★ 옛 코드의 결함: 재측정(창 크기·글꼴 로딩) 때 data-wrap 을 '0' 으로 바꿔 놓고, 결과가 이전과 같으면 React 가
      //     다시 그리지 않아 '0'(줄바꿈 금지) 이 그대로 남았다 → 긴 문장이 **칸 밖으로 잘렸다** (R039 1장)
      box.dataset.wrap = wrap ? '1' : '0';
      setFit((prev) => (prev.px === px && prev.wrap === wrap ? prev : { px, wrap }));
      // ★★★ R149 C — 칸 안 스크롤이 되면 "아래로 더 있다" 흐림(chatFade.ts 같은 부품) — 그린 뒤 다시 잰다(글자 크기가 바뀐 줄바꿈까지)
      requestAnimationFrame(() => markFade(box));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    return () => ro.disconnect();
  }, [lines, text]);

  return (
    <div
      ref={boxRef}
      className="q-text no-copy"
      data-text={text}
      data-wrap-ok
      data-wrap={fit.wrap ? '1' : '0'}
      style={{ ['--q-px' as string]: `${fit.px}px` }}
    >
      {lines.map((line, i) => (
        <span key={i} className="q-line">
          {/* ★★★ R144 A — 그림 이모지는 Twemoji 그림(기기 글꼴에 없는 글자 = 빈 네모였다 · 🪵 🪖 🇺🇸) */}
          <PictureText text={line} />
        </span>
      ))}
    </div>
  );
}
