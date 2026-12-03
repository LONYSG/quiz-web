// =============================================================================
// ★ 화면·소리 설정을 계정에 저장한다 (R034 / 건우 요청)
//
// ★ 로그인 전 — 지금처럼 브라우저(localStorage)에만 남는다.
// ★ 로그인하면 — 계정에 저장된 값을 불러와 적용한다.
//   ★ 계정에 아직 아무것도 없으면(처음) 이 브라우저의 값을 계정에 올린다.
// ★ 로그인한 동안 바꾸면 — 브라우저에 남기고(기존 그대로) 계정에도 저장한다 (0.6초 모아서 한 번).
// =============================================================================

import { fetchPrefs, savePrefs, type ServerPrefs } from './api.js';
import { BGM_PICK_VER, getSoundPrefs, setSoundPrefs } from './sound.js';
import { migrateBgmPick } from './soundRecipe.js';
import { getTheme, setTheme, THEMES, type ThemeId } from './theme.js';
import { getEmojiInsert, getStoredSlots, setEmojiInsert, setStoredSlots } from './emojiCatalog.js';
import { getFlag, setFlag } from './accountFlags.js';
import { getStoredQuickJoin, setQuickJoin, QUICK_JOIN_EVENT } from './gongbang/store.js';
import { setSongVolume, SONG_VOLUME_EVENT, storedSongVolume } from './minigame/songAudio.js';

let signedIn = false;
/** 계정 값을 적용하는 동안에는 다시 저장하지 않는다 (되먹임 방지) */
let applying = false;
let timer: ReturnType<typeof setTimeout> | null = null;
let installed = false;
// ★★ R073 (D-319) — 계정 값을 받았나(투어 · 가입 선물 창이 tourSeen 을 계정 값으로 보고 정하게 — 다른 기기에서 본 투어를 또 띄우지 않는다)
let loaded = false;
const loadedWaiters = new Set<() => void>();
function markLoaded(): void {
  loaded = true;
  for (const w of loadedWaiters) w();
  loadedWaiters.clear();
}
/** 계정 값을 받을 때까지(실패해도 · 최대 timeoutMs) */
export function whenPrefsLoaded(timeoutMs = 4000): Promise<void> {
  if (loaded) return Promise.resolve();
  return new Promise((resolve) => {
    const t = setTimeout(() => {
      loadedWaiters.delete(done);
      resolve();
    }, timeoutMs);
    const done = () => {
      clearTimeout(t);
      resolve();
    };
    loadedWaiters.add(done);
  });
}
export const prefsLoaded = (): boolean => loaded;

function current(): ServerPrefs {
  const s = getSoundPrefs();
  return {
    theme: getTheme(),
    bgmOn: s.bgmOn,
    bgmTrack: s.bgm,
    bgmVer: s.bgmVer,
    bgmVolume: s.bgmVol,
    // ★★★ R138 I-2 — 노래 볼륨(바꾼 적이 있을 때만 — 없으면 계정에도 없고 기본 45%)
    ...(storedSongVolume() !== null ? { songVolume: storedSongVolume()! } : {}),
    sfxOn: s.sfxOn,
    sfxVolume: s.sfxVol,
    chatOn: s.chatOn,
    chatVolume: s.chatVol,
    ...(getStoredSlots() ? { emojiSlots: getStoredSlots()! } : {}),
    emojiInsert: getEmojiInsert(),
    // ★ R066 (D-288) — 한 번만 보이는 것(포인트샵 빨간 점 · 이모티콘 가이드)
    shopOpened: getFlag('shopOpened'),
    emojiGuideSeen: getFlag('emojiGuideSeen'),
    // ★ R073 (D-318 · D-319) — 안내 카드 다시 보지 않음 · 첫 안내 투어
    emojiHelpDismissed: getFlag('emojiHelpDismissed'),
    tourSeen: getFlag('tourSeen'),
    // ★ R074 (D-321 가) — 😊 자동 시연
    emojiDemoSeen: getFlag('emojiDemoSeen'),
    // ★ R117 — 빠른 입장 옵션(바꾼 적이 있을 때만)
    ...(getStoredQuickJoin() ? { quickJoin: getStoredQuickJoin()! } : {}),
  };
}

function scheduleSave(): void {
  if (!signedIn || applying) return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    if (signedIn) void savePrefs(current()).catch(() => undefined);
  }, 600);
}

/** @returns 계정 값이 옛 판이라 지금 값으로 다시 저장해야 하면 true */
function apply(p: ServerPrefs): boolean {
  // ★ R104 · R112 — 지금 판 번호가 아닌 곡은 옮긴 값(migrateBgmPick)을 계정에 다시 올린다
  const oldTrack = p.bgmVer !== BGM_PICK_VER;
  applying = true;
  try {
    if (THEMES.some((t) => t.id === p.theme)) setTheme(p.theme as ThemeId);
    // ★ R044 — 옛 원색('pop')을 저장해 둔 계정은 파스텔로 (다음 저장 때 계정 값도 바뀐다)
    else if (p.theme === 'pop') setTheme('pastel');
    const patch: Parameters<typeof setSoundPrefs>[0] = {};
    if (typeof p.bgmOn === 'boolean') patch.bgmOn = p.bgmOn;
    // ★ R112 — 옛 판(2)의 bell → bell-up · 판 2 의 bounce 는 지킨다 · 판 번호 없는 곡 → bell-up (migrateBgmPick)
    //   계정에 곡이 아예 없으면 이 브라우저의 곡을 그대로 두고 다시 올린다
    if (p.bgmTrack !== undefined || p.bgmVer !== undefined) patch.bgm = migrateBgmPick(p.bgmTrack, p.bgmVer);
    if (typeof p.bgmVolume === 'number') patch.bgmVol = p.bgmVolume;
    // ★★★ R138 I-2 — 로그인한 계정은 계정 값이 정본(어느 기기에서나 그 값으로 시작)
    if (typeof p.songVolume === 'number') setSongVolume(p.songVolume, true);
    if (typeof p.sfxOn === 'boolean') patch.sfxOn = p.sfxOn;
    if (typeof p.sfxVolume === 'number') patch.sfxVol = p.sfxVolume;
    if (typeof p.chatOn === 'boolean') patch.chatOn = p.chatOn;
    if (typeof p.chatVolume === 'number') patch.chatVol = p.chatVolume;
    if (Array.isArray(p.emojiSlots)) setStoredSlots(p.emojiSlots);
    if (typeof p.emojiInsert === 'boolean' && p.emojiInsert !== getEmojiInsert()) setEmojiInsert(p.emojiInsert);
    // ★ R066 — 계정에서 "봤다" 면 이 브라우저도(되돌리지는 않는다 — 한 번 본 것은 본 것)
    if (p.shopOpened === true) setFlag('shopOpened');
    if (p.emojiGuideSeen === true) setFlag('emojiGuideSeen');
    if (p.emojiHelpDismissed === true) setFlag('emojiHelpDismissed');
    if (p.tourSeen === true) setFlag('tourSeen');
    if (p.emojiDemoSeen === true) setFlag('emojiDemoSeen');
    if (p.quickJoin && typeof p.quickJoin === 'object') setQuickJoin(p.quickJoin);
    if (Object.keys(patch).length > 0) setSoundPrefs(patch);
  } finally {
    applying = false;
  }
  return oldTrack;
}

/** main.tsx 에서 한 번. 테마·소리가 바뀔 때마다 (로그인 중이면) 계정에 저장한다 */
export function installPrefsSync(): void {
  if (installed) return;
  installed = true;
  window.addEventListener('qw:theme', scheduleSave);
  window.addEventListener('qw:sound', scheduleSave);
  window.addEventListener('qw:emoji-slots', scheduleSave);
  window.addEventListener('qw:emoji-insert', scheduleSave);
  window.addEventListener('qw:flags', scheduleSave);
  window.addEventListener(QUICK_JOIN_EVENT, scheduleSave);
  window.addEventListener(SONG_VOLUME_EVENT, scheduleSave);
}

/** 로그인 확인 직후 부른다. 로그아웃하면 onSignedOut */
export async function onSignedIn(): Promise<void> {
  signedIn = true;
  try {
    const saved = await fetchPrefs();
    if (!signedIn) return;
    if (saved && Object.keys(saved).length > 0) {
      // ★ R138 I-2 — 옛 이 기기 값(localStorage)이 있고 계정 값이 없으면 한 번 옮긴다
      const moveSong = typeof saved.songVolume !== 'number' && storedSongVolume() !== null;
      if (apply(saved) || moveSong) void savePrefs(current()).catch(() => undefined);
    }
    else void savePrefs(current()).catch(() => undefined);
  } catch {
    /* 불러오지 못해도 브라우저 값으로 계속한다 */
  }
  if (signedIn) markLoaded();
}

export function onSignedOut(): void {
  signedIn = false;
  loaded = false;
  if (timer) clearTimeout(timer);
  timer = null;
}
