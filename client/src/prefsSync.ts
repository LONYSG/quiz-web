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
import { ACCOUNT_FLAGS } from './accountFlags.js';
import { clearStoredSlots, getEmojiInsert, getStoredSlots, switchEmojiAccount, setEmojiInsert, setStoredSlots } from './emojiCatalog.js';
import { getFlag, setFlag } from './accountFlags.js';
import { clearRecentEmojis } from './emojiRecent.js';
import { clearStoredQuickJoin, getStoredQuickJoin, setQuickJoin, QUICK_JOIN_EVENT } from './gongbang/store.js';
import { setSongVolume, SONG_VOLUME_EVENT, storedSongVolume } from './minigame/songAudio.js';

// ★★★ R169 (찬종 12-22 "계정에 귀속되어야하는데") — 이 기기에 남는 값은 두 갈래다:
//   기기 것(계정이 바뀌어도 남음): 테마 · 소리 · 노래 볼륨 — 처음 온 계정은 이 값으로 시작한다
//   계정 것(계정이 바뀌면 새 계정 값으로 · 없으면 기본값): 이모티콘 10칸 · 입력창에 넣기 · 최근 이모티콘 · 가진 특별 이모티콘 · 빠른 입장 · 한 번만 보이는 표시 · 쓰다 만 제보 글 · 혼자 하기에서 고른 아이템
//   샌 까닭: 브라우저 값을 비우는 곳이 없었고, 저장한 적 없는 계정(새 손님)이면 앞 계정이 남긴 브라우저 값을 "이 계정 것"으로 서버에 올렸다
/** 이 기기의 계정 것이 누구 것인가(R169 전에는 적지 않았다 — 없으면 모름) */
const OWNER_KEY = 'qw.owner';
export const ACCOUNT_CHANGED = 'qw:account-changed';
function readOwner(): string | null {
  try {
    return localStorage.getItem(OWNER_KEY);
  } catch {
    return null;
  }
}
/** 이 계정 것이 아닌 값을 비운다(같은 계정이면 그대로) */
function takeOver(accountId: string): void {
  const owner = readOwner();
  if (owner === accountId) return;
  applying = true;
  try {
    if (owner !== null) {
      for (const f of ACCOUNT_FLAGS) setFlag(f, false);
      clearRecentEmojis();
    }
    clearStoredSlots();
    setEmojiInsert(false);
    clearStoredQuickJoin();
  } finally {
    applying = false;
  }
  if (owner !== null) window.dispatchEvent(new CustomEvent(ACCOUNT_CHANGED));
  try {
    localStorage.setItem(OWNER_KEY, accountId);
  } catch {
    /* 이번 세션만 */
  }
}

let signedIn = false;
/** 접속할 때마다 하나 커진다 — 앞 계정으로 물은 답이 늦게 와도 버린다 */
let turn = 0;
/** 이 계정의 값을 서버에서 받았나 — 못 받은 채 저장하면 계정에 있던 값을 빈 값으로 덮는다 */
let synced = false;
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
  if (!signedIn || !synced || applying) return;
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
    // ★★★ R169 — 계정에 없으면 비운다(전에는 앞 사람 것이 남았다)
    if (Array.isArray(p.emojiSlots)) setStoredSlots(p.emojiSlots);
    else if (getStoredSlots()) clearStoredSlots();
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
export async function onSignedIn(accountId: string): Promise<void> {
  signedIn = true;
  synced = false;
  const mine = (turn += 1);
  takeOver(accountId);
  switchEmojiAccount();
  try {
    const saved = await fetchPrefs();
    if (!signedIn || mine !== turn) return;
    synced = true;
    if (saved && Object.keys(saved).length > 0) {
      // ★ R138 I-2 — 옛 이 기기 값(localStorage)이 있고 계정 값이 없으면 한 번 옮긴다
      const moveSong = typeof saved.songVolume !== 'number' && storedSongVolume() !== null;
      if (apply(saved) || moveSong) void savePrefs(current()).catch(() => undefined);
    }
    else void savePrefs(current()).catch(() => undefined);
  } catch {
    /* 불러오지 못해도 브라우저 값으로 계속한다 */
  }
  if (signedIn && mine === turn) markLoaded();
}

export function onSignedOut(): void {
  signedIn = false;
  synced = false;
  loaded = false;
  if (timer) clearTimeout(timer);
  timer = null;
}
