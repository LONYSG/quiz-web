// =============================================================================
// HTTP API 클라이언트
//
// ★ 절대 URL을 쓰지 않는다. 같은 오리진에 상대 경로로 요청한다.
//   터널 URL이 바뀌어도 클라이언트를 고칠 필요가 없다.
//   개발 중에는 Vite 프록시가 /api 를 서버로 넘긴다.
// =============================================================================

import type { QuickJoinOpts } from '@quiz/shared';

export interface Account {
  accountId: string;
  nickname: string;
  /** ★ R043 — 프로필 사진 버전 (방 목록 화면의 내 사진) */
  avatarV?: number | null;
  /** ★ R043 — 관리자가 초기화한 계정 (새 비밀번호 화면만) */
  mustChangePassword?: boolean;
  /** ★★★ R162 — 손님(가입 전 · 임시 이름) · 손님 프로필 색(--p0~p9) */
  isGuest?: boolean;
  guestColor?: number | null;
}

/** ★★★ R162 — 손님이 가입하면 받은 것(가입 응답) */
export interface FromGuest {
  carry: number;
  gift: number;
  belt: number | null;
  beltPoints: number;
}

export interface ApiError {
  ok: false;
  field?: string;
  message?: string;
  /** ★★★ R162 — 'GUEST' = 손님은 못 하는 일(what = 막힌 것 — 화면이 가입 안내 창) */
  code?: string;
  what?: string;
}

async function post<T>(pathname: string, body?: unknown): Promise<T> {
  const res = await fetch(pathname, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    // 같은 오리진이라 기본값으로도 쿠키가 붙지만 의도를 명시한다
    credentials: 'same-origin',
  });
  const json = (await res.json().catch(() => ({}))) as T & ApiError;
  if (!res.ok) throw json;
  return json;
}

export async function signup(
  loginId: string,
  password: string,
  nickname: string,
): Promise<Account> {
  return (await signupFull(loginId, password, nickname)).account;
}

/** ★★★ R162 — 가입(손님 접속이면 그 줄을 회원으로 — fromGuest 에 받은 것) */
export async function signupFull(loginId: string, password: string, nickname: string): Promise<{ account: Account; fromGuest: FromGuest | null }> {
  const r = await post<{ ok: true; account: Account; fromGuest?: FromGuest }>('/api/auth/signup', { loginId, password, nickname });
  return { account: r.account, fromGuest: r.fromGuest ?? null };
}

/** ★★★ R162 — [바로 시작] 손님 계정(이미 접속이 있으면 그것) */
export async function startGuest(): Promise<Account> {
  const r = await post<{ ok: true; account: Account }>('/api/auth/guest');
  return r.account;
}

export async function login(loginId: string, password: string): Promise<Account> {
  const r = await post<{ ok: true; account: Account }>('/api/auth/login', { loginId, password });
  return r.account;
}

/** ★ R043 — 관리자 초기화 뒤 새 비밀번호 */
export async function setNewPassword(password: string): Promise<void> {
  await post('/api/auth/password', { password });
}

export async function logout(): Promise<void> {
  await post('/api/auth/logout');
}

export interface MeResponse {
  account: Account;
  currentRoomId: string | null;
}

export async function fetchMe(): Promise<MeResponse | null> {
  const res = await fetch('/api/auth/me', { credentials: 'same-origin' });
  if (!res.ok) return null;
  const json = (await res.json()) as { ok: true; account: Account; currentRoomId: string | null };
  return { account: json.account, currentRoomId: json.currentRoomId };
}

/** ★ R048 — 포인트 = 맞힌 문제 수 − 쓴 포인트 (D-229) */
export interface PointBalance {
  earned: number;
  /** ★ R050 — 번 것의 두 갈래 (맞힌 문제 · 미니게임 보상) */
  correct?: number;
  rewards?: number;
  /** ★ R059 — 제보 채택 · 지급(point_grants) */
  grants?: number;
  /** ★★ R127 — 혼자 하기 맞힌 문제(1P씩) */
  solo?: number;
  /** ★★★ R128 — 같이 하기 유튜브 기출 덤 · 혼자 하기 안의 기출 덤(보여 주기만) */
  video?: number;
  soloVideo?: number;
  spent: number;
  balance: number;
}
export async function fetchPoints(): Promise<PointBalance | null> {
  const res = await fetch('/api/me/points', { credentials: 'same-origin' });
  if (!res.ok) return null;
  const json = (await res.json()) as { ok: true } & PointBalance;
  // ★★★ R128 — solo(R127 에서 빠져 있었다) · video · soloVideo 도 넘긴다
  return { earned: json.earned, correct: json.correct, rewards: json.rewards, grants: json.grants, solo: json.solo, video: json.video, soloVideo: json.soloVideo, spent: json.spent, balance: json.balance };
}

// ── ★★ R049 — 포인트샵 · 뽑기 (D-231)
export interface ShopTheme {
  key: string;
  name: string;
  price: number;
  total: number;
  owned: number[];
}
export interface ShopView {
  balance: number;
  themes: ShopTheme[];
}
export async function fetchShop(): Promise<ShopView | null> {
  const res = await fetch('/api/shop', { credentials: 'same-origin' });
  if (!res.ok) return null;
  const json = (await res.json()) as { ok: true } & ShopView;
  return { balance: json.balance, themes: json.themes };
}
export interface DrawResult {
  emoji: { id: number; name: string; themeKey: string };
  balance: number;
  owned: number[];
  total: number;
  price: number;
}
export class DrawError extends Error {
  constructor(
    public reason: 'insufficient' | 'complete' | 'other',
    message: string,
    public balance: number | null = null,
  ) {
    super(message);
  }
}
/** 뽑기 — 성공이면 결과, 모자라거나 다 모았으면 DrawError(reason) */
export async function drawEmoji(themeKey: string): Promise<DrawResult> {
  const res = await fetch('/api/shop/draw', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ themeKey }),
  });
  const json = (await res.json().catch(() => ({}))) as Partial<DrawResult> & { ok?: boolean; reason?: string; message?: string };
  if (!res.ok || !json.ok || !json.emoji) {
    const reason = json.reason === 'insufficient' || json.reason === 'complete' ? json.reason : 'other';
    throw new DrawError(reason, json.message ?? '뽑기에 실패했어요. 다시 해 주세요.', typeof json.balance === 'number' ? json.balance : null);
  }
  return { emoji: json.emoji, balance: json.balance ?? 0, owned: json.owned ?? [], total: json.total ?? 0, price: json.price ?? 0 };
}

export function errorMessage(err: unknown, fallback = '요청을 처리할 수 없습니다.'): string {
  if (err && typeof err === 'object' && 'message' in err) {
    const message = (err as { message?: unknown }).message;
    // ★★★ R125 B2 — 사람 말(한글)만 그대로 · 브라우저 · 네트워크 오류("Failed to fetch" 같은 개발 말)는 기본 문구로
    if (typeof message === 'string' && message && /[가-힣]/.test(message)) return message;
  }
  return fallback;
}

/**
 * ★ R034 — 닉네임 변경. 로비(또는 방 밖)에서만 된다. 겹치면 409 + 안내 문구.
 */
export async function changeNickname(nickname: string): Promise<string> {
  const res = await fetch('/api/auth/nickname', {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ nickname }),
    credentials: 'same-origin',
  });
  const json = (await res.json().catch(() => ({}))) as { ok?: boolean; nickname?: string } & ApiError;
  if (!res.ok || !json.nickname) throw json;
  return json.nickname;
}

/** ★ R034 — 계정에 저장된 화면·소리 설정. null = 아직 저장한 적 없음 */
export interface ServerPrefs {
  theme?: string;
  bgmOn?: boolean;
  bgmTrack?: string;
  /** ★ R104 — 곡을 고른 판 번호(없거나 옛 번호면 그 bgmTrack 은 옛 기본값 — 한 번 bell 로) */
  bgmVer?: number;
  bgmVolume?: number;
  /** ★★★ R138 I-2 — 노래 맞히기 볼륨(0~1 · 바꾼 적이 있을 때만) */
  songVolume?: number;
  sfxOn?: boolean;
  sfxVolume?: number;
  /** ★ R038 */
  chatOn?: boolean;
  chatVolume?: number;
  /** ★ R039 — 이모티콘 10칸 (번호) */
  emojiSlots?: number[];
  /** ★ R057 — 고르기 창: 입력창에 넣기(true) · 바로 보내기(false) */
  emojiInsert?: boolean;
  /** ★ R066 — 포인트샵을 열어 봤나 · 이모티콘 가이드를 봤나 */
  shopOpened?: boolean;
  emojiGuideSeen?: boolean;
  /** ★ R073 — 😊 안내 카드 다시 보지 않음(D-318) · 첫 안내 투어를 봤나(D-319) */
  emojiHelpDismissed?: boolean;
  tourSeen?: boolean;
  /** ★ R074 — 😊 창 자동 시연을 봤나(D-321) */
  emojiDemoSeen?: boolean;
  /** ★ R117 — 빠른 입장 옵션(docs/24 3-7) */
  quickJoin?: QuickJoinOpts;
}

export async function fetchPrefs(): Promise<ServerPrefs | null> {
  const res = await fetch('/api/auth/prefs', { credentials: 'same-origin' });
  if (!res.ok) throw new Error(`prefs ${res.status}`);
  const json = (await res.json()) as { ok: true; prefs: ServerPrefs | null };
  return json.prefs;
}

export async function savePrefs(prefs: ServerPrefs): Promise<void> {
  await fetch('/api/auth/prefs', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(prefs),
    credentials: 'same-origin',
  });
}

/** ★ R039 — 프로필 사진 올리기 (브라우저에서 자른 이미지). 성공하면 새 버전 */
export async function uploadAvatar(blob: Blob): Promise<number> {
  const res = await fetch('/api/avatar', {
    method: 'PUT',
    headers: { 'content-type': blob.type || 'image/png' },
    body: blob,
    credentials: 'same-origin',
  });
  const json = (await res.json().catch(() => ({}))) as { ok?: boolean; avatarV?: number } & ApiError;
  if (!res.ok || !json.avatarV) throw json;
  return json.avatarV;
}

/** ★ R039 — 프로필 사진 지우기 */
export async function deleteAvatar(): Promise<void> {
  const res = await fetch('/api/avatar', { method: 'DELETE', credentials: 'same-origin' });
  if (!res.ok) throw (await res.json().catch(() => ({}))) as ApiError;
}

// =============================================================================
// ★★★ R056 — 문제 평가(설문) · 다른 사람 업적
// =============================================================================
export interface FeedbackItem {
  questionId: string;
  index: number;
  text: string;
  /** ★ R063 — 전체 질문(줄을 누르면 펼침) */
  full?: string;
  answer: string;
}

/** 그 판 문제 목록(★ R099 — 평가 값은 없다 · 줄마다 제보 📝) */
export async function fetchGameFeedback(gameId: string): Promise<FeedbackItem[]> {
  const res = await fetch(`/api/feedback/game/${gameId}/mine`, { credentials: 'same-origin' });
  const json = (await res.json().catch(() => ({}))) as { ok?: boolean; items?: FeedbackItem[] } & ApiError;
  if (!res.ok || !json.items) throw json;
  return json.items;
}

/** 내가 참가한 마지막 끝난 판 (없으면 null) */
export async function fetchLastFeedbackGame(): Promise<string | null> {
  const res = await fetch('/api/feedback/last-game', { credentials: 'same-origin' });
  if (!res.ok) return null;
  const json = (await res.json().catch(() => ({}))) as { gameId?: string | null };
  return json.gameId ?? null;
}

/** 다른 사람(또는 나)의 얻은 업적 */
export async function fetchAchievementsOf(accountId: string): Promise<{ key: string; earnedAt: string }[]> {
  const res = await fetch(`/api/profile/${accountId}/achievements`, { credentials: 'same-origin' });
  const json = (await res.json().catch(() => ({}))) as { ok?: boolean; achievements?: { key: string; earnedAt: string }[] };
  if (!res.ok || !json.achievements) throw new Error(`achievements ${res.status}`);
  return json.achievements;
}
