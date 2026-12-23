// =============================================================================
// ★★ R065 (D-270) — 제보 메뉴의 "최근 문제 · 미니게임" 목록 (찬종: "미니게임은 템포가 워낙 빠르다보니 '이 미니게임 제보' 버튼을 사실상 쓸 수가 없어")
//
// ★ 넣는 때: 문제 — question.resolved(번호 · 순번 · 질문 앞 24자 · 정답은 안 담음) · 미니게임 — play 단계 진입(판 하나에 한 번 · 문항 있는 게임은 문항마다)
// ★★ R102 (찬종 #129 "문제 목록에 안나오네") — 질문 앞 24자만으로는 어느 문제인지 못 알아본다(#732 앞 24자에 제목이 없다) → 공개된 정답도 담는다 ·
//   한 판 50문제 + 미니게임 문항이 다 남게 200개(옛 30 · 메뉴는 20 만 보였다)
// ★ 모듈 변수 + sessionStorage('report.recent' · 200개) — 새로고침 · 방 나가기에도 남는다(결과 화면이 깨져 방을 나간 뒤 제보하려던 경우) · 로그아웃 때 비움
// =============================================================================

export interface RecentTarget {
  /** 같은 대상을 두 번 넣지 않으려는 열쇠 */
  key: string;
  questionId: string | null;
  questionIndex: number | null;
  /** 질문 앞 24자(문제만) */
  text: string | null;
  /** ★ R102 — 공개된 정답(문제만 · 공개 뒤에만 넣으므로 숨길 것 없음) · 옛 저장분은 없음 */
  answer?: string | null;
  minigameKey: string | null;
  minigameItem: string | null;
  /** ★★★ R172 — 혼자 하기에서 본 문제 */
  solo?: boolean;
  /** 기기 시각(ms) — 서버가 그 판을 찾을 때 쓴다 */
  at: number;
}

const STORE_KEY = 'report.recent';
/** ★ R102 — 30 → 200(한 판 50문제 + 미니게임 문항 전부) */
export const RECENT_MAX = 200;
const MAX = RECENT_MAX;

let list: RecentTarget[] = load();
const listeners = new Set<() => void>();

function load(): RecentTarget[] {
  try {
    const raw = sessionStorage.getItem(STORE_KEY);
    const v = raw ? (JSON.parse(raw) as unknown) : null;
    return Array.isArray(v) ? (v as RecentTarget[]).slice(0, MAX) : [];
  } catch {
    return [];
  }
}

function save() {
  try {
    sessionStorage.setItem(STORE_KEY, JSON.stringify(list));
  } catch {
    /* 저장 못 해도 이 탭에선 남는다 */
  }
  listeners.forEach((l) => l());
}

function push(t: RecentTarget) {
  if (list.some((x) => x.key === t.key)) return;
  list = [t, ...list].slice(0, MAX);
  save();
}

export function noteRecentQuestion(gameId: string | null, questionId: string, index: number, text: string, answer: string | null = null) {
  push({ key: `q:${gameId ?? ''}:${questionId}`, questionId, questionIndex: index, text: [...text].slice(0, 24).join(''), answer, minigameKey: null, minigameItem: null, at: Date.now() });
}

/** ★★★ R172 — 혼자 하기 문제도 같은 목록에(끝난 뒤 · 정답이 공개된 다음) */
export function noteRecentSolo(questionId: string, n: number, text: string, answer: string) {
  push({ key: `s:${questionId}:${n}`, questionId, questionIndex: n, text: [...text].slice(0, 24).join(''), answer, minigameKey: null, minigameItem: null, solo: true, at: Date.now() });
}

export function noteRecentMinigame(token: string, roundIndex: number, key: string, itemId: string | null) {
  // ★★ R136 B-6 — 판 중에는 겉 번호(run-123456)가 오고 정답 공개 때 진짜 번호가 온다 → 같은 줄이면 번호만 바꿔 둔다
  const k = itemId ? `m:${token}:${roundIndex}` : `m:${token}`;
  const old = list.find((x) => x.key === k);
  if (old) {
    if (old.minigameItem !== itemId) {
      list = list.map((x) => (x.key === k ? { ...x, minigameItem: itemId } : x));
      save();
    }
    return;
  }
  push({ key: itemId ? `m:${token}:${roundIndex}` : `m:${token}`, questionId: null, questionIndex: null, text: null, minigameKey: key, minigameItem: itemId, at: Date.now() });
}

export function clearRecentTargets() {
  list = [];
  save();
}

export const recentTargets = () => list;
export function subscribeRecent(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}
