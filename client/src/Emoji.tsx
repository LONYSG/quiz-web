// ★ R039 — 이모티콘 그림 하나 (번호 → 그림). 목록을 아직 못 받았으면 빈 자리
// ★★ R074 (D-322 ①) — 사무실 모드면 그림 대신 글자 `:이름:` (같은 자리 크기 안 · 특별 이모티콘도)
// ★★ R075 (D-322 2판 · 찬종 "이모티콘이 글자로만 나오고 실제로 출력이 아예 안된다") — 옛 글자 크기(size×0.42 · 10~16px) + 칸 폭 줄임표라
//   사실상 안 보였다 → 글자 크기는 CSS(본문 0.95rem)가 정하고 칸이 글자에 맞춰 늘어난다(styles [data-theme='office'] .emoji-text)
import { useState } from 'react';
import { pictureParts } from '@quiz/shared';
import { emojiSrc, twemoji, useEmojiCatalog } from './emojiCatalog.js';
import { useIsOffice } from './office.js';

export default function Emoji({ id, size = 24, className }: { id: number; size?: number; className?: string }) {
  const cat = useEmojiCatalog();
  const office = useIsOffice();
  const e = cat?.byId.get(id);
  if (!e) return <span className={className} style={{ display: 'inline-block', width: size, height: size }} aria-hidden="true" />;
  if (office)
    return (
      <span className={className ? `emoji emoji-text ${className}` : 'emoji emoji-text'} title={e.name} data-emoji-id={e.id} role="img" aria-label={e.name}>
        :{e.name}:
      </span>
    );
  return (
    <img
      className={className ? `emoji ${className}` : 'emoji'}
      src={emojiSrc(e)}
      alt={e.char ?? e.name}
      title={e.name}
      width={size}
      height={size}
      draggable={false}
      data-emoji-id={e.id}
    />
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// ★★★ R144 A — 글 속 그림 이모지를 Twemoji 그림으로(문항 지문 · 해설 · 지난 판 문제 목록)
//   기기 글꼴에 맡기면 그 글자가 없는 기기에서 빈 네모(🪵 · 🪖)나 글자 둘(🇺🇸 → US)이 된다 — 반응 이모티콘과 같은 그림 길(twemoji)
//   크기 = 글자 크기(1em · styles .pic-emoji) · 끌기 막음 · 그림을 못 받으면(파일 없음) 그 묶음만 글자 그대로
// ─────────────────────────────────────────────────────────────────────────────
function PicEmoji({ text, code }: { text: string; code: string }) {
  const [bad, setBad] = useState(false);
  if (bad) return <>{text}</>;
  return <img className="pic-emoji" src={twemoji(code)} alt={text} draggable={false} data-pic-emoji={code} onError={() => setBad(true)} />;
}

/** 글자 + 그림 이모지 섞인 글(그림이 없으면 글 그대로) */
export function PictureText({ text }: { text: string }) {
  const parts = pictureParts(text);
  if (parts.every((p) => p.kind === 'text')) return <>{text}</>;
  return (
    <>
      {parts.map((p, i) => (p.kind === 'text' ? <span key={i}>{p.text}</span> : <PicEmoji key={i} text={p.text} code={p.code} />))}
    </>
  );
}
