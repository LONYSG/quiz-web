// =============================================================================
// ★★★ R179 — 머리를 한 번 부르는 길(하나뿐)
//   기다리지 않는다 · 던지지 않는다. valid() 가 거짓이 되면(판 · 그림 · 제시어 · 차례가 달라짐 · 방이 닫힘) 0.2초 안에 거두고, 그 전에 온 답도 버린다.
// =============================================================================

import { bareError, BotStop, type BotAct, type BotLook, type BotMind } from './brain.js';
import { logError } from '../log.js';

/** stop = 더 부르면 안 된다(한도 · 크레딧 · 열쇠) */
export type ThinkEnd = 'ok' | 'error' | 'timeout' | 'stale' | 'stop';
export interface ThinkJob {
  /** 끝났나 */
  readonly over: boolean;
  cancel(): void;
}

const WATCH_MS = 200;

export function think(
  mind: BotMind,
  look: BotLook,
  o: { valid: () => boolean; onAct: (a: BotAct) => void; onEnd?: (why: ThinkEnd) => void; timeoutMs: number },
): ThinkJob {
  const ctl = new AbortController();
  let over = false;
  const end = (why: ThinkEnd): void => {
    if (over) return;
    over = true;
    clearInterval(watch);
    clearTimeout(timer);
    if (why !== 'ok') ctl.abort();
    try {
      o.onEnd?.(why);
    } catch (err) {
      logError('bot', '생각 끝 처리 중 오류', err);
    }
  };
  const watch = setInterval(() => !o.valid() && end('stale'), WATCH_MS);
  // ★ R183 — 실패도 "지금 것"일 때만 실패다(지난 차례의 늦은 오류 · 멈춤이 새 차례를 망치지 않게)
  const fail = (why: ThinkEnd): void => end(o.valid() ? why : 'stale');
  const timer = setTimeout(() => fail('timeout'), o.timeoutMs);
  watch.unref?.();
  timer.unref?.();
  const act = (a: BotAct): void => {
    if (over) return;
    if (!o.valid()) return end('stale');
    if (!a || typeof a !== 'object') return;
    try {
      o.onAct(a);
    } catch (err) {
      logError('bot', '행동 처리 중 오류', bareError(err));
    }
  };
  // 머리가 그 자리에서 던져도 부른 쪽(판정 · tick)으로 새지 않게 다음 차례에 부른다
  void Promise.resolve()
    .then(() => (over ? undefined : mind.think(look, act, ctl.signal)))
    .then(
      () => end(o.valid() ? 'ok' : 'stale'),
      (err) => {
        if (err instanceof BotStop) return fail('stop');
        if (!over) logError('bot', '머리 오류', bareError(err), { kind: look.kind });
        fail('error');
      },
    );
  return {
    get over() {
      return over;
    },
    cancel: () => end('stale'),
  };
}
