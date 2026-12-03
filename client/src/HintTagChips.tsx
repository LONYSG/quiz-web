// =============================================================================
// ★★★ R138 L (찬종 12-03 "초성힌트에서 _ 로 되어있는거 사람들이 뭔지 잘 몰라해. 영문인지 숫자인지 간단하게 표기를 어디든" · 샘플 A-3)
//   초성 힌트 줄 끝 꼬리표 — "_ 숫자 2" · "_ 영문 2" · 섞이면 "영문 1" "숫자 1". 퀴즈 · 노래 · 혼자 하기 · 캐치마인드 같은 부품.
//   개수는 서버가 힌트를 만든 정답 글에서 센다(정답 글은 오지 않는다 — 개수만). 색은 사이트에 있는 칩 토큰 둘(새 색 없음).
// =============================================================================
import { hintTagLabels, type HintTags } from '@quiz/shared';

export default function HintTagChips({ tags }: { tags: HintTags | null | undefined }) {
  const list = hintTagLabels(tags);
  if (list.length === 0) return null;
  return (
    <>
      {list.map((t) => (
        <span key={t.kind} className={`hint-tag hint-tag-${t.kind}`} data-hint-tag={t.kind}>
          {t.label}
        </span>
      ))}
    </>
  );
}
