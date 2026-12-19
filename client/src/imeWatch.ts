// =============================================================================
// ★★★ R161 1-4 — "한/영 먹통" 현장 기록(찬종 12-20 "한영 키가 고정돼서 영타만 쳐질 때가 있어 · 원인 파악해봐")
//
// 왜: 이 결함은 개발 PC 에서 잘 재현되지 않는다(R142 · R161 재현 장치). 다음에는 짐작이 아니라 기록으로 본다.
// 무엇: PC 에서 한/영 키로 보이는 키(code Lang1 · key HangulMode · 오른쪽 Alt)를 누른 뒤에도 채팅 칸(혼자 하기 답 칸)에
//   라틴 글자만 연달아(6자 이상 · 조합 이벤트 0) 들어오면 "입력기 먹통 의심" 한 줄을 서버 기록(/api/reports/client-error)으로 보낸다.
//   ★ 정상일 때 한/영 키는 입력기가 먹어서 페이지에 keydown 이 오지 않는다(R161 재현 장치로 잰 것) — 페이지에 keydown 이 왔다 = 입력기가 꺼진 칸이다.
//   같이 보내는 것: 직전 초점 이동 10개(무엇 → 무엇 · 누가: 누름 / 키 / 코드 / 창 blur · focus) · 단계 · 브라우저. 글 내용 · 닉네임은 보내지 않는다.
//   한도: 이 브라우저에서 하루 3건(localStorage) · 서버도 계정당 하루 5건.
// 기록 보는 법: 실 서버 `journalctl -u quizdojang --since today | grep ime-suspect`(서버 출력 [client-error] 줄 · account · detail).
// =============================================================================

import { isMobileUi } from './uiMode.js';

declare const __BUILD__: string;

const TRAIL_MAX = 10;
const trail: string[] = [];
let lastPointer = 0;
let lastKey = 0;
let lastKeyName = '';
let armed: { at: number; latin: number; comp: number; key: string } | null = null;
let sentThisPage = false;

const t0 = () => Math.round(performance.now());
const nameOf = (el: EventTarget | null): string => {
  if (!(el instanceof HTMLElement)) return el === window ? 'window' : 'none';
  if (el === document.body) return 'body';
  if (el.dataset.chatInput !== undefined) return 'chat';
  if (el.dataset.soloInput !== undefined) return 'solo-input';
  const tag = el.tagName.toLowerCase();
  const cls = String(el.className || '').split(' ').filter(Boolean)[0];
  return cls ? `${tag}.${cls}` : tag;
};
const by = (): string => {
  const now = performance.now();
  if (now - lastPointer < 400) return 'pointer';
  if (now - lastKey < 400) return `key:${lastKeyName}`;
  return 'code';
};
const push = (s: string) => {
  trail.push(`${t0()} ${s}`);
  if (trail.length > TRAIL_MAX) trail.shift();
};
const isTextField = (el: EventTarget | null) => el instanceof HTMLInputElement && (el.dataset.chatInput !== undefined || el.dataset.soloInput !== undefined);

function phase(): string {
  const r = document.querySelector<HTMLElement>('.room');
  const parts = [r?.dataset.state ?? (document.querySelector('[data-solo]') ? 'SOLO' : 'other')];
  if (r?.dataset.drawPhase) parts.push(r.dataset.drawPhase);
  const l = document.querySelector<HTMLElement>('[data-liar-phase]');
  if (l?.dataset.liarPhase) parts.push(l.dataset.liarPhase);
  return parts.join('/');
}

function dayCapOk(): boolean {
  try {
    const k = 'qw.imeSuspect';
    const today = new Date().toISOString().slice(0, 10);
    const v = JSON.parse(localStorage.getItem(k) ?? '{}') as { d?: string; n?: number };
    const n = v.d === today ? (v.n ?? 0) : 0;
    if (n >= 3) return false;
    localStorage.setItem(k, JSON.stringify({ d: today, n: n + 1 }));
    return true;
  } catch {
    return true;
  }
}

function report(a: NonNullable<typeof armed>): void {
  if (sentThisPage || !dayCapOk()) return;
  sentThisPage = true;
  const ua = navigator.userAgent;
  const browser = /Edg\/(\d+)/.exec(ua)?.[0] ?? /Chrome\/(\d+)/.exec(ua)?.[0] ?? /Firefox\/(\d+)/.exec(ua)?.[0] ?? 'other';
  const detail = { key: a.key, latin: a.latin, phase: phase(), browser, focused: document.hasFocus(), active: nameOf(document.activeElement), trail: [...trail] };
  try {
    void fetch('/api/reports/client-error', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({ message: 'ime-suspect', detail: JSON.stringify(detail).slice(0, 1500), screen: 'ime', build: typeof __BUILD__ === 'string' ? __BUILD__.slice(0, 40) : '', path: location.pathname.slice(0, 80) }),
    }).catch(() => {});
  } catch {
    /* 기록이 화면을 깨면 안 된다 */
  }
}

let installed = false;
export function installImeWatch(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  window.addEventListener('pointerdown', () => (lastPointer = performance.now()), true);
  document.addEventListener(
    'keydown',
    (e) => {
      lastKey = performance.now();
      lastKeyName = e.key === 'Process' ? `P:${e.code}` : e.key.length === 1 ? 'char' : e.key;
      if (isMobileUi()) return;
      if (e.code === 'Lang1' || e.key === 'HangulMode' || e.code === 'AltRight') {
        armed = { at: performance.now(), latin: 0, comp: 0, key: e.code || e.key };
        push(`keydown ${e.code || e.key} @${nameOf(document.activeElement)}`);
      }
    },
    true,
  );
  document.addEventListener('focusin', (e) => push(`focus ${nameOf(e.relatedTarget)}→${nameOf(e.target)} (${by()})`), true);
  window.addEventListener('blur', () => push(`win-blur @${nameOf(document.activeElement)}`));
  window.addEventListener('focus', () => push(`win-focus @${nameOf(document.activeElement)}`));
  document.addEventListener('compositionstart', () => {
    if (armed) armed.comp += 1;
  }, true);
  document.addEventListener(
    'input',
    (e) => {
      if (!armed || !isTextField(e.target)) return;
      const ie = e as InputEvent;
      if (ie.isComposing) {
        armed = null; // 조합이 됨 = 한글이 쳐짐
        return;
      }
      if (performance.now() - armed.at > 15_000) {
        armed = null;
        return;
      }
      if (ie.inputType === 'insertText' && ie.data && /^[A-Za-z]+$/.test(ie.data)) {
        armed.latin += ie.data.length;
        if (armed.latin >= 6 && armed.comp === 0) {
          report(armed);
          armed = null;
        }
      }
    },
    true,
  );
}
