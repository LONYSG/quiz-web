// ★★★ R156 A — 키보드 열림(kb-open) 판정 차례 표: 초점 · 키보드 오름/내림 · 아래 막대(주소창 + 도구 줄) 숨김/나옴 × 브라우저 꼴
//   찬종 12-16 삼성 인터넷: 뒤로 가기로 키보드만 내렸는데(초점 남음 · 막대 다시 나옴) kb-open 이 남아 라이어 표가 한 줄로 접힌 채였다.
//   가짜 window · visualViewport 로 viewportFit.ts 를 그대로 돌린다(엔진 흉내 검사 ui-check --r156=a 와 같은 차례).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let mobile = true;
vi.mock('./uiMode.js', () => ({ isMobileUi: () => mobile, formFactor: () => 'phone' }));

type L = Record<string, Array<(e?: unknown) => void>>;
const on = (ls: L) => (t: string, f: (e?: unknown) => void) => void (ls[t] ??= []).push(f);
const fire = (ls: L, t: string, e?: unknown) => (ls[t] ?? []).slice().forEach((f) => f(e));

interface Env {
  set(ih: number, vvh: number, opts?: { focus?: boolean; w?: number; top?: number }): void;
  kbOpen(): boolean;
  low(): boolean;
}

async function makeEnv(w: number, ih0: number): Promise<Env> {
  const wl: L = {}, vl: L = {}, dl: L = {};
  const cls = new Set<string>();
  const vv = { height: ih0, offsetTop: 0, addEventListener: on(vl) };
  const win = { innerWidth: w, innerHeight: ih0, scrollY: 0, visualViewport: vv, addEventListener: on(wl), dispatchEvent: () => true, scrollTo: () => {}, setTimeout: (f: () => void) => (f(), 0), clearTimeout: () => {} };
  const input = { tagName: 'INPUT' };
  const doc = {
    activeElement: null as unknown,
    addEventListener: on(dl),
    documentElement: { classList: { toggle: (c: string, v: boolean) => (v ? cls.add(c) : cls.delete(c)) }, style: { setProperty: () => {}, removeProperty: () => {} } },
  };
  vi.stubGlobal('window', win);
  vi.stubGlobal('document', doc);
  vi.stubGlobal('requestAnimationFrame', (f: () => void) => (f(), 0));
  vi.stubGlobal('HTMLInputElement', class {});
  vi.resetModules();
  const m = await import('./viewportFit.js');
  m.installViewportFit();
  return {
    set(ih, vvh, { focus, w: nw, top = 0 } = {}) {
      const wasFocus = doc.activeElement !== null;
      if (focus === true && !wasFocus) { doc.activeElement = input; fire(dl, 'focusin', { target: input }); }
      if (nw != null) win.innerWidth = nw;
      const winChanged = win.innerHeight !== ih || nw != null;
      win.innerHeight = ih;
      vv.height = vvh;
      vv.offsetTop = top;
      fire(vl, 'resize');
      if (winChanged) fire(wl, 'resize');
      if (focus === false && wasFocus) { doc.activeElement = null; fire(dl, 'focusout'); }
    },
    kbOpen: () => cls.has('kb-open'),
    low: () => cls.has('vh-low'),
  };
}

beforeEach(() => { mobile = true; });
afterEach(() => { vi.unstubAllGlobals(); });

// 삼성 인터넷 · 새 크롬(키보드가 innerHeight 를 줄이지 않음 — 보이는 높이만 준다) · 키보드 300 · 아래 막대 bar
describe('R156 A — 키보드를 내렸는데 초점이 남은 채 막대가 다시 나옴', () => {
  for (const bar of [56, 96, 120]) {
    it(`겹침 꼴(삼성 · 새 크롬) 막대 ${bar}: 키보드 오름 때 막대가 숨고 → 뒤로 가기로 키보드만 내림 → 막대 나옴 → kb-open 꺼짐`, async () => {
      const H = 638, kbH = 300;
      const E = await makeEnv(360, H);
      E.set(H, H, { focus: true });
      expect(E.kbOpen()).toBe(false); // 초점만(키보드 아직)
      E.set(H + bar, H + bar - kbH); // 키보드 오름 + 막대 숨음
      expect(E.kbOpen()).toBe(true);
      E.set(H, H); // 키보드 내림(초점 남음) + 막대 나옴 — 찬종 사진
      expect(E.kbOpen()).toBe(false);
      E.set(H + bar, H + bar - kbH); // 입력칸을 다시 눌러 키보드 오름
      expect(E.kbOpen()).toBe(true);
    });
    it(`겹침 꼴 막대 ${bar}: 글 치기 전에 화면을 밀어 막대가 숨은 채(키보드 없는 높이 = 큼) → 키보드 오름 → 내림 + 막대 나옴`, async () => {
      const H = 638, kbH = 300;
      const E = await makeEnv(360, H);
      E.set(H + bar, H + bar); // 밀어서 막대 숨음(초점 없음)
      E.set(H + bar, H + bar - kbH, { focus: true });
      expect(E.kbOpen()).toBe(true);
      E.set(H, H);
      expect(E.kbOpen()).toBe(false);
    });
    it(`겹침 꼴 막대 ${bar}: 키보드가 떠 있는 동안 막대가 숨었다 나와도 열림 그대로`, async () => {
      const H = 638, kbH = 300;
      const E = await makeEnv(360, H);
      E.set(H, H - kbH, { focus: true });
      expect(E.kbOpen()).toBe(true);
      E.set(H + bar, H + bar - kbH);
      expect(E.kbOpen()).toBe(true);
      E.set(H, H - kbH);
      expect(E.kbOpen()).toBe(true);
      E.set(H + bar, H + bar); // 내림(막대 숨은 채)
      expect(E.kbOpen()).toBe(false);
    });
    it(`옛 안드로이드 꼴(키보드가 innerHeight 를 줄임) 막대 ${bar}: 오름 = 열림 · 내림 + 막대 나옴 = 꺼짐`, async () => {
      const H = 638, kbH = 260;
      const E = await makeEnv(360, H);
      E.set(H, H, { focus: true });
      E.set(H + bar - kbH, H + bar - kbH); // 키보드 오름 + 막대 숨음 → 창 자체가 낮아짐
      expect(E.kbOpen()).toBe(true);
      E.set(H, H); // 내림 + 막대 나옴(초점 남음)
      expect(E.kbOpen()).toBe(false);
      E.set(H + bar, H + bar); // 막대 숨음(초점 남음 · 키보드 없음)
      expect(E.kbOpen()).toBe(false);
      E.set(H, H); // 막대 나옴
      expect(E.kbOpen()).toBe(false);
      E.set(H - kbH, H - kbH); // 다시 오름(막대 그대로)
      expect(E.kbOpen()).toBe(true);
    });
  }
});

describe('R156 A — 옛 사례 그대로(R143 D · R146)', () => {
  it('① 옛 안드로이드(키보드가 innerHeight 를 줄임) — 열림을 잡는다', async () => {
    const E = await makeEnv(360, 640);
    E.set(640, 640, { focus: true });
    E.set(380, 380);
    expect(E.kbOpen()).toBe(true);
    E.set(640, 640);
    expect(E.kbOpen()).toBe(false);
  });
  it('② 아이패드 미니 가로 짧은 키보드 막대(74 · 114) — 열림', async () => {
    mobile = true;
    for (const bar of [74, 114]) {
      const E = await makeEnv(1133, 614);
      E.set(614, 614, { focus: true });
      E.set(614, 614 - bar);
      expect(E.kbOpen()).toBe(true);
      E.set(614, 614);
      expect(E.kbOpen()).toBe(false);
    }
  });
  it('③ 사파리 — 주소창이 접히고 펴지는 양(약 50)만으로는 열림이 아니다(초점 있음)', async () => {
    const E = await makeEnv(390, 664);
    E.set(664, 664, { focus: true });
    E.set(714, 714);
    expect(E.kbOpen()).toBe(false);
    E.set(664, 664);
    expect(E.kbOpen()).toBe(false);
    // 사파리 키보드 = innerHeight 그대로 · 보이는 높이만 줆 + 위로 밀림
    E.set(664, 364, { top: 120 });
    expect(E.kbOpen()).toBe(true);
    E.set(664, 664);
    expect(E.kbOpen()).toBe(false);
  });
  it('④ 창을 낮게 줄인 것(초점 없음)은 열림이 아니다 · 낮은 화면(vh-low)', async () => {
    const E = await makeEnv(360, 800);
    E.set(520, 520);
    expect(E.kbOpen()).toBe(false);
    expect(E.low()).toBe(true);
    E.set(520, 520, { focus: true }); // 낮은 창에서 입력칸 누름(키보드 없음 — 외장)
    expect(E.kbOpen()).toBe(false);
  });
  it('⑤ 회전 — 키보드가 뜬 채 가로 → 세로 · 내림', async () => {
    const E = await makeEnv(360, 640);
    E.set(640, 640, { focus: true });
    E.set(640, 380);
    expect(E.kbOpen()).toBe(true);
    E.set(360, 160, { w: 640 });
    expect(E.kbOpen()).toBe(true);
    E.set(640, 380, { w: 360 });
    expect(E.kbOpen()).toBe(true);
    E.set(640, 640);
    expect(E.kbOpen()).toBe(false);
  });
  it('⑥ 외장 키보드(초점만 · 화면 키보드 없음)는 열림이 아니다', async () => {
    const E = await makeEnv(1133, 614);
    E.set(614, 614, { focus: true });
    expect(E.kbOpen()).toBe(false);
  });
  it('초점이 빠지면 꺼진다 · PC 꼴은 열림 아님', async () => {
    const E = await makeEnv(360, 640);
    E.set(640, 340, { focus: true });
    expect(E.kbOpen()).toBe(true);
    E.set(640, 340, { focus: false });
    expect(E.kbOpen()).toBe(false);
    mobile = false;
    const P = await makeEnv(1280, 720);
    P.set(720, 400, { focus: true });
    expect(P.kbOpen()).toBe(false);
  });
});
