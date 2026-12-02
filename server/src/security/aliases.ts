// =============================================================================
// ★★ R136 B-6 — 판마다 바뀌는 번호(겉 번호)
//   마감 전에 화면으로 가는 문항 · 미니게임 항목 · 그림의 **내부 번호**(questions.id · minigame_items.item_id · minigame_images.image_id)는
//   공개 저장소의 문제 자료(data/minigame/*.json 등)와 이어진다 → 번호만 알면 정답을 찾을 수 있었다(gpt 점검 1b).
//   그래서 마감 전에는 겉 번호를 보낸다. 겉 번호 → 내부 번호는 이 메모리 표 하나로만 이어진다(서버 안).
//   · 정답 공개(판정) 뒤에는 내부 번호를 그대로 보낸다(제보 · 피드백이 쓴다)
//   · 제보(/api/reports) · 그림 길(/api/minigame/image)이 겉 번호를 받으면 여기서 되돌린다
//   · 시간이 지나면(기본 6시간) · 표가 크면(최대 개수) 오래된 것부터 지운다 — 판이 끝난 뒤에는 쓸 일이 없다
// =============================================================================

import { randomBytes, randomInt } from 'node:crypto';

export type AliasKind = 'item' | 'image' | 'question';

interface Entry {
  kind: AliasKind;
  real: string;
  exp: number;
}

const TTL_MS = 6 * 60 * 60_000;
const MAX = 50_000;
const table = new Map<string, Entry>();

/** 만료된 것 · 넘친 것을 앞(오래된 것)부터 지운다 — Map 은 넣은 순서를 지킨다 */
function prune(now: number): void {
  for (const [k, e] of table) {
    if (e.exp > now && table.size <= MAX) break;
    table.delete(k);
  }
}

/**
 * 겉 번호 꼴
 *   item     = `run-` + 6자리(제보 칸 형식 `^[a-z]{2,16}-\d{2,6}$` 그대로 통과 — shared/report.ts ITEM)
 *   question = `q` + 12자(숫자만인 진짜 번호와 섞이지 않게)
 *   image    = `i` + 16자(그림 길 형식 `[A-Za-z0-9_-]{1,80}`)
 */
function fresh(kind: AliasKind): string {
  for (;;) {
    const a = kind === 'item' ? `run-${String(randomInt(0, 1_000_000)).padStart(6, '0')}` : kind === 'question' ? `q${randomBytes(9).toString('base64url')}` : `i${randomBytes(12).toString('base64url')}`;
    if (!table.has(a)) return a;
  }
}

/** 내부 번호 → 새 겉 번호(부를 때마다 새것) */
export function makeAlias(kind: AliasKind, real: string, now = Date.now()): string {
  prune(now);
  const a = fresh(kind);
  table.set(a, { kind, real, exp: now + TTL_MS });
  return a;
}

/** 겉 번호 → 내부 번호(없거나 종류가 다르면 null) */
export function resolveAlias(kind: AliasKind, alias: string, now = Date.now()): string | null {
  const e = table.get(alias);
  if (!e || e.kind !== kind || e.exp <= now) return null;
  return e.real;
}

/** 잰 값(검사) */
export function aliasCount(): number {
  return table.size;
}
