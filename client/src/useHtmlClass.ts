// =============================================================================
// ★★★ R144 D — <html> 의 클래스 하나가 붙어 있는지(바뀌면 다시 그림)
//   키보드 열림(kb-open)은 Lobby.tsx 가 <html> 에 붙였다 뗀다(R075 · R143 D) — 그 값을 읽는 화면(캐치 머리 줄 힌트)이 따라 바뀌게
// =============================================================================
import { useEffect, useState } from 'react';

export function useHtmlClass(name: string): boolean {
  const root = typeof document !== 'undefined' ? document.documentElement : null;
  const [on, setOn] = useState(() => !!root?.classList.contains(name));
  useEffect(() => {
    if (!root) return undefined;
    const sync = () => setOn(root.classList.contains(name));
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => mo.disconnect();
  }, [root, name]);
  return on;
}
