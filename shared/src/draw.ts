// =============================================================================
// ★★★ 캐치마인드 (R083 · D-330 ⑵ ⑷ · D-340) — 방 "방식" 의 하나(퀴즈 / 미니게임만 / 라이어 / 캐치마인드)
//
// ★ 찬종 2026-11-08: "캐치마인드 · 라이어 게임은 미니게임이 아니라 방 설정 '방식' 에 추가 … 캐치마인드 그리기 자리는 채팅창을 줄여 확보"
// ★ 출제자가 돌아가며 그림 · 나머지는 채팅으로 정답(퀴즈 판정 그대로) · 숫자는 전부 여기 한 곳.
// =============================================================================

import { generateHint } from './hint.js';

export const DRAW = {
  MIN_PLAYERS: 2,
  // ★ R123 (찬종 "라운드 수" → "문제 수" · 고르기 10 · 20 · 30 · 50 · 기본 10) — MIN 2 는 옛 저장값을 거절하지 않으려고 남김
  ROUNDS: { MIN: 2, MAX: 50, DEFAULT: 10 },
  /** 그리기 시간 · 정답 알림(다음 차례를 작게 같이 — ★★★ R139 2-C 차례 끝 요약 단계 없음) — ★ R101 (찬종 "그리기 시간 더 길어도 될듯" · 폼 120초) 90 → 120 */
  ROUND_MS: 120_000,
  REVEAL_MS: 5_000,
  /** ★★★ R170 (찬종 12-23 "최대 3번만 · 1번째는 무료, 2번째는 5포인트, 3번째는 10포인트") — 그리는 차례마다 · 길이가 곧 최대 횟수 · 그리는 동안 언제나 · 바꾸면 그림 · 힌트를 지우고 남은 시간은 그대로
   *   (옛 R139: 횟수 제한 없음 · 무료 → 3P 에서 1P 씩) */
  REROLL_COSTS: [0, 5, 10] as readonly number[],
  /** 손님은 무료 한 번만(R162) */
  REROLL_GUEST_MAX: 1,
  /** ★★★ R139 2-C — 그림왕 투표(판 끝 · 결과 직전): 20초 · 모두 고르거나 건너뛰면 바로 끝 · 점수 없음 */
  KING_MS: 20_000,
  /** 그림왕 투표 화면에 보내는 작은 그림의 격자(0~KING_GRID) — 선 좌표를 이 격자로 줄이고 겹친 점 · 곧은 줄의 가운데 점을 뺀다(drawThumb)
   *   ★★★ R169 — 200 → 500: 투표 화면이 그림을 크게(300~1000px) 보여 줘 200 격자는 선이 계단처럼 보인다(잰 양은 보고 ①) */
  KING_GRID: 500,
  /** 논리 좌표(0~SIZE · 정사각 · 기기 크기 무관) */
  SIZE: 1000,
  /** 한 차례에 받는 점 수(지운 것까지 모두) · 한 라운드 선 수 · 한 조각 점 수 상한(서버 보호)
   *   ★★★ R171 — 옛 값은 "선 하나에 2,000점": 손을 떼지 않고 오래 그으면(쓱쓱 칠하기) 2,001번째 점부터 말없이 버려져 그리는 사람 화면에만 보였다.
   *   300,000 = 1초에 점 1,000개를 보내는 마우스로 120초 내내 그어도(120,000) 닿지 않는 값 */
  MAX_POINTS_ROUND: 300_000,
  MAX_STROKES: 600,
  /** ★ R090 (D-347) — 되돌리기 · 다시 실행 보관 op 합 상한(전체 지우기 때 보관한 목록 + 다시 실행 대기) — 넘으면 가장 오래된 보관분부터 버림(그 되돌리기는 못 함) */
  HISTORY_MAX_OPS: 3000,
  MAX_CHUNK: 400,
  /** 그리는 중 조각을 보내는 간격(ms) — ★ R087 (D-344 · 찬종 "선이 뚝뚝 끊겨") 200 → 50 */
  CHUNK_MS: 50,
  /** ★★★ R171 (찬종 12-23 "마우스 클릭을 놓지 않고 쭉 그리는 상황이더라도 … 최종 그림으로") — 차례가 끝난 뒤 이 시간 안에 온 "끝나기 전에 긋기 시작한 선"의 남은 점은 받는다 */
  TAIL_MS: 2_000,
  /** ★ R171 — 긋기 시작한 때(화면이 어림한 서버 시각)의 어긋남 여유 — 수십 ms 어긋나면 끝나기 직전에 시작한 선이 통째로 버려졌다. 이 안에 시작한 선은 들어갈 수 있다(어느 쪽이든 모든 화면은 같다) */
  TAIL_SLACK_MS: 150,
  /** ★ R101 (찬종 "한 명이 맞추면 끝나는 걸로 · 선착순") — 먼저 맞힌 한 명이 나오면 그 그림은 끝.
   *   ★★★ R139 2-C (찬종 12-05) 점수 = 맞힌 사람만 +1 · 그린 사람 점수 없음(옛 맞힌 +2 · 그린 +1 — SCORE_DRAWER 지움) */
  SCORE_SOLVER: 1,
  /** ★ R088 (D-345 · 18 §12 "캐치마인드는 한 판에 섞는다") — 한 판의 diff 1 : 2 : 3 비율(세트 무관) · diff 없는 항목은 2 로 본다 */
  DIFF_MIX: [4, 4, 2] as readonly number[],
} as const;

/**
 * ★ R088 — 라운드 n 개의 난이도 계획(1 · 2 · 3) — DIFF_MIX 비율로 나눈 뒤(큰 나머지 순) 섞는다.
 *   rnd: 0~1 난수(검사에서 고정)
 */
export function drawDiffPlan(rounds: number, rnd: () => number = Math.random): number[] {
  const mix = DRAW.DIFF_MIX;
  const total = mix.reduce((a, b) => a + b, 0);
  const exact = mix.map((w) => (w / total) * rounds);
  const n = exact.map((x) => Math.floor(x));
  let left = rounds - n.reduce((a, b) => a + b, 0);
  const order = exact.map((x, i) => ({ i, r: x - Math.floor(x) })).sort((a, b) => b.r - a.r || a.i - b.i);
  for (const o of order) {
    if (left <= 0) break;
    n[o.i]! += 1;
    left -= 1;
  }
  const out: number[] = [];
  n.forEach((k, i) => {
    for (let j = 0; j < k; j += 1) out.push(i + 1);
  });
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

export const DRAW_COLORS = ['#111111', '#e5383b', '#2563eb', '#16a34a'] as const;
export type DrawColor = (typeof DRAW_COLORS)[number] | 'erase';
export const DRAW_WIDTHS = [6, 18] as const;

export const DRAW_START_BLOCK = `캐치마인드는 ${DRAW.MIN_PLAYERS}명부터 할 수 있어요`;

/** ★ R089 (D-346) — 색은 팔레트 밖도(세부 색 · 스포이드) → '#rrggbb' 아무거나 · 'erase' = 흰색 선 */
export function isDrawColor(v: unknown): v is DrawColor {
  return v === 'erase' || (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v));
}

// ── ★★ R089 (D-346 · 찬종 "펜 굵기 · 되돌리기 · 색 팔레트 + 세부 색 · 지우개 굵기 · 페인트통 · 스포이드") ──
/** 기본 팔레트 12 */
export const DRAW_PALETTE = ['#111111', '#8a8a8a', '#ffffff', '#e5383b', '#f7871f', '#f6c90e', '#16a34a', '#38bdf8', '#2563eb', '#8b5cf6', '#ec4899', '#8b5a2b'] as const;
/** 펜 · 지우개 굵기 단계(공용 격자 1000 기준 px) */
export const DRAW_WIDTH_STEPS = [2, 4, 8, 14, 24] as const;
/** 페인트통 경계 허용 오차(채널 최대 차) — 안티앨리어싱 가장자리를 같이 칠한다 */
export const DRAW_FILL_TOL = 40;
/** 지우개 = 흰색으로 칠한다(공용 격자는 흰 바탕 — 페인트통이 지운 자리도 같은 색으로 본다) */
export const DRAW_ERASE_HEX = '#ffffff';

export function hexToRgb(hex: string): [number, number, number] {
  const h = hex === 'erase' ? DRAW_ERASE_HEX : hex;
  const n = Number.parseInt(h.slice(1, 7), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * ★ R089 — 영역 채우기(4-연결 · 스캔라인) — 공용 격자 RGBA 를 제자리에서 바꾼다 · 칠한 픽셀 수.
 *   시작 픽셀 색과 채널 최대 차가 tol 이하인 픽셀을 이어서 칠한다(같은 색이면 0). 순수 함수 — 같은 입력이면 어느 기기에서나 같은 결과.
 */
export function floodFill(data: Uint8ClampedArray, w: number, h: number, x0: number, y0: number, rgb: readonly [number, number, number], tol: number = DRAW_FILL_TOL): number {
  const x = Math.max(0, Math.min(w - 1, Math.floor(x0)));
  const y = Math.max(0, Math.min(h - 1, Math.floor(y0)));
  const i0 = (y * w + x) * 4;
  const sr = data[i0]!;
  const sg = data[i0 + 1]!;
  const sb = data[i0 + 2]!;
  const [fr, fg, fb] = rgb;
  if (sr === fr && sg === fg && sb === fb) return 0;
  const seen = new Uint8Array(w * h);
  const match = (p: number) => {
    if (seen[p]) return false;
    const i = p * 4;
    return Math.abs(data[i]! - sr) <= tol && Math.abs(data[i + 1]! - sg) <= tol && Math.abs(data[i + 2]! - sb) <= tol;
  };
  const paint = (p: number) => {
    seen[p] = 1;
    const i = p * 4;
    data[i] = fr;
    data[i + 1] = fg;
    data[i + 2] = fb;
    data[i + 3] = 255;
  };
  let n = 0;
  const stack: number[] = [x, y];
  while (stack.length) {
    const cy = stack.pop()!;
    const cx = stack.pop()!;
    let lx = cx;
    const row = cy * w;
    if (!match(row + lx)) continue;
    while (lx > 0 && match(row + lx - 1)) lx -= 1;
    let rx = cx;
    while (rx < w - 1 && match(row + rx + 1)) rx += 1;
    for (let xx = lx; xx <= rx; xx += 1) {
      paint(row + xx);
      n += 1;
    }
    for (const ny of [cy - 1, cy + 1]) {
      if (ny < 0 || ny >= h) continue;
      const nrow = ny * w;
      let xx = lx;
      while (xx <= rx) {
        while (xx <= rx && !match(nrow + xx)) xx += 1;
        if (xx > rx) break;
        stack.push(xx, ny);
        while (xx <= rx && match(nrow + xx)) xx += 1;
      }
    }
  }
  return n;
}

/** ★ R089 — 격자 해시(FNV-1a · 검사에서 두 화면의 결과가 같은지) */
export function gridHash(data: Uint8ClampedArray): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < data.length; i += 1) {
    h ^= data[i]!;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/** ★ R101 — 맞힌 순서(0부터) → 점수: 선착순 한 명만(첫째 SCORE_SOLVER · 그 뒤는 없다 — 첫 정답에 그림이 끝난다) */
export function drawSolverScore(order: number): number {
  return order === 0 ? DRAW.SCORE_SOLVER : 0;
}

/** ★★★ R170 — 한 차례에 바꿀 수 있는 최대 횟수(회원 3 · 손님 1) */
export function drawRerollMax(guest = false): number {
  return guest ? DRAW.REROLL_GUEST_MAX : DRAW.REROLL_COSTS.length;
}

/** ★★★ R170 — 이번 차례에 이미 바꾼 횟수 → 이번에 바꾸는 값(0 = 무료 · 5 · 10 · null = 다 써서 못 바꿈) */
export function drawRerollCost(used: number, guest = false): number | null {
  return used >= drawRerollMax(guest) ? null : (DRAW.REROLL_COSTS[Math.max(0, used)] ?? null);
}

/** 값 적기 — 0 = "무료" · 5 = "5P" */
export const drawRerollPrice = (cost: number): string => (cost > 0 ? `${cost}P` : '무료');

/** 값이 오르는 것을 알리는 한 줄 — "첫 번째 무료 · 두 번째 5P · 세 번째 10P" */
export const DRAW_REROLL_STEPS = DRAW.REROLL_COSTS.map((c, i) => `${['첫', '두', '세', '네', '다섯'][i] ?? i + 1} 번째 ${drawRerollPrice(c)}`).join(' · ');

/** 다 쓴 뒤 누를 때(화면 알림 · 서버 거절 같은 글) — 손님은 GUEST_REROLL_TEXT */
export const DRAW_REROLL_USED_TEXT = '이번 차례에는 더 바꿀 수 없어요';

/**
 * ★★★ R139 2-C — 한 바퀴의 차례 순서: 그 바퀴를 시작할 때 접속한 사람을 섞고,
 *   앞 바퀴 마지막 사람(last)이 첫 차례면 다른 자리와 바꾼다(두 번 잇따라 그리지 않게 · 혼자면 그대로).
 *   중간에 들어온 사람은 이 목록에 없다 → 다음 바퀴부터 그린다(이번 바퀴는 맞히기만).
 *   rnd(n) = 0 ~ n-1 정수
 * ★★★ R161 2-3(찬종 12-20 "그린 지 오래된 사람이 새 턴에 앞쪽에 배치될 확률을 높게 · 강제는 아니어도") —
 *   prev = 앞 바퀴에 실제로 그린 순서. 있으면 고르게 섞지 않고 **무게대로 한 명씩 뽑아 앞자리부터** 채운다:
 *   무게 = 앞 바퀴 맨 처음 3 → 맨 끝 1 사이 고르게(n명이면 1 + 2 × (n−1−자리) / (n−1)) · 앞 바퀴에 안 그린 사람(중간에 옴 · 끊겨 건너뜀) 3.
 *   첫 바퀴(prev 없음)는 지금처럼 고르게. 10만 번 잰 값(r161.test.ts): 앞 바퀴 첫 사람이 새 바퀴 앞 절반 ≈ 67~71% · 끝 사람 ≈ 20~27%.
 */
export const DRAW_LAP_WEIGHT_MAX = 3;
export function drawLapWeight(person: string, prev: readonly string[] | null | undefined): number {
  const n = prev?.length ?? 0;
  if (!n) return 1;
  const i = prev!.indexOf(person);
  if (i < 0 || n <= 1) return DRAW_LAP_WEIGHT_MAX;
  return 1 + ((DRAW_LAP_WEIGHT_MAX - 1) * (n - 1 - i)) / (n - 1);
}
export function drawLapOrder(people: readonly string[], last: string | null, rnd: (n: number) => number, prev: readonly string[] | null = null): string[] {
  let out: string[];
  if (prev && prev.length) {
    const pool = [...people];
    out = [];
    const SCALE = 1_000_000;
    while (pool.length) {
      const ws = pool.map((p) => drawLapWeight(p, prev));
      const total = ws.reduce((a, b) => a + b, 0);
      let x = (rnd(SCALE) / SCALE) * total;
      let k = 0;
      for (; k < pool.length - 1; k += 1) {
        x -= ws[k]!;
        if (x < 0) break;
      }
      out.push(pool.splice(k, 1)[0]!);
    }
  } else {
    out = [...people];
    for (let i = out.length - 1; i > 0; i -= 1) {
      const j = rnd(i + 1);
      [out[i], out[j]] = [out[j]!, out[i]!];
    }
  }
  if (out.length > 1 && last !== null && out[0] === last) {
    const j = 1 + rnd(out.length - 1);
    [out[0], out[j]] = [out[j]!, out[0]!];
  }
  return out;
}

/**
 * ★★★ R139 2-C — 그림왕: 표가 가장 많은 그림 · 동률이면 가장 빨리 맞혀진 그림(못 맞힌 그림 = 가장 느림) · 그래도 같으면 먼저 그린 그림.
 *   표가 하나도 없으면 null(그림왕 없음 · 건너뛰기만 있어도 없음).
 */
export function drawKingPick(drawings: readonly { no: number; drawer: string; solvedMs: number | null }[], votes: Iterable<number | null>): { no: number; drawer: string; votes: number } | null {
  const count = new Map<number, number>();
  for (const v of votes) if (v !== null) count.set(v, (count.get(v) ?? 0) + 1);
  let best: { no: number; drawer: string; votes: number; ms: number } | null = null;
  for (const d of drawings) {
    const n = count.get(d.no) ?? 0;
    if (n === 0) continue;
    const ms = d.solvedMs ?? Number.POSITIVE_INFINITY;
    if (!best || n > best.votes || (n === best.votes && (ms < best.ms || (ms === best.ms && d.no < best.no)))) best = { no: d.no, drawer: d.drawer, votes: n, ms };
  }
  return best ? { no: best.no, drawer: best.drawer, votes: best.votes } : null;
}

/** 점 셋 (a, b, c) 에서 b 가 a–c 곧은 줄 위(격자 한 칸 안)에 있나 */
function nearLine(ax: number, ay: number, bx: number, by: number, cx: number, cy: number): boolean {
  const dx = cx - ax;
  const dy = cy - ay;
  const len = Math.hypot(dx, dy);
  if (len === 0) return bx === ax && by === ay;
  return Math.abs(dy * (bx - ax) - dx * (by - ay)) / len < 1;
}

/** 작은 그림 점 글자: 앞 점과의 차이 -31 ~ +31 = 글자 하나(DELTA_CHARS) · 그보다 크면 "~" + 절대 좌표 두 글자(36진) */
const DELTA_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_';
export function drawThumbEncode(pts: readonly number[]): string {
  let out = '';
  for (let i = 0; i < pts.length; i += 1) {
    const v = pts[i]!;
    const prev = i >= 2 ? pts[i - 2]! : null;
    const d = prev === null ? null : v - prev;
    if (d !== null && d >= -31 && d <= 31) out += DELTA_CHARS[d + 31];
    else out += '~' + v.toString(36).padStart(2, '0');
  }
  return out;
}
export function drawThumbDecode(s: string): number[] {
  const out: number[] = [];
  for (let i = 0; i < s.length; ) {
    if (s[i] === '~') {
      out.push(parseInt(s.slice(i + 1, i + 3), 36));
      i += 3;
    } else {
      out.push(out[out.length - 2]! + DELTA_CHARS.indexOf(s[i]!) - 31);
      i += 1;
    }
  }
  return out;
}

/** 작은 그림 op — 선 = 점 글자(p · drawThumbEncode) · 채우기 = 격자 좌표 */
export type DrawThumbOp = { kind: 'fill'; color: string; x: number; y: number } | { kind?: undefined; color: string; width: number; p: string };

/**
 * ★★★ R139 2-C — 그림왕 투표용 작은 그림: 좌표 0~SIZE → 0~KING_GRID(정수) · 굵기도 같은 비율 ·
 *   잇단 같은 점 · 곧은 줄(격자 한 칸 안) 가운데 점을 빼고 · 점은 앞 점과의 차이를 글자 하나로(drawThumbEncode) · 순서 그대로.
 *   까닭(잰 값은 보고 2-C): 원본 그림 20장을 숫자 배열로 보내면 1MB 를 넘는다 — 투표 화면의 큰 그림(R169)에는 500 격자면 한 칸이 1~2px 이다.
 */
export function drawThumb<T extends { kind?: 'stroke' | 'fill'; color: string; width: number; pts: number[]; x?: number; y?: number }>(ops: readonly T[], grid: number = DRAW.KING_GRID): DrawThumbOp[] {
  const k = grid / DRAW.SIZE;
  const out: DrawThumbOp[] = [];
  for (const op of ops) {
    if (op.kind === 'fill') {
      out.push({ kind: 'fill', color: op.color, x: Math.min(grid - 1, Math.round((op.x ?? 0) * k)), y: Math.min(grid - 1, Math.round((op.y ?? 0) * k)) });
      continue;
    }
    const q: number[] = [];
    for (let i = 0; i + 1 < op.pts.length; i += 2) {
      const x = Math.round(op.pts[i]! * k);
      const y = Math.round(op.pts[i + 1]! * k);
      const n = q.length;
      if (n >= 2 && q[n - 2] === x && q[n - 1] === y) continue;
      if (n >= 4 && nearLine(q[n - 4]!, q[n - 3]!, q[n - 2]!, q[n - 1]!, x, y)) {
        q[n - 2] = x;
        q[n - 1] = y;
        continue;
      }
      q.push(x, y);
    }
    if (q.length) out.push({ color: op.color, width: Math.max(1, Math.round(op.width * k * 10) / 10), p: drawThumbEncode(q) });
  }
  return out;
}

/** 점 배열 검사 — [x, y, x, y, …] 정수 0~SIZE · 짝수 길이 · 상한 */
export function drawPointsOk(pts: unknown, max: number = DRAW.MAX_CHUNK): pts is number[] {
  return (
    Array.isArray(pts) &&
    pts.length >= 2 &&
    pts.length % 2 === 0 &&
    pts.length <= max * 2 &&
    pts.every((v) => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= DRAW.SIZE)
  );
}

/** ★ 출제자 채팅의 "글자 수 힌트"(3글자 · 세 글자 · 2음절 …) */
export function drawLengthHint(text: string): boolean {
  return /[0-9]+\s*(글자|자|음절)|(한|두|세|네|다섯|여섯|일곱|여덟)\s*(글자|음절)/.test(text);
}

// ★★ R087 (D-344 · 찬종 "그리는 사람이 글자수 공개/초성 공개/주제 공개를 할 수 있는 버튼") — 출제자 힌트 셋 · 각 1회 · 패널티 없음
//   주제는 기본 숨김(버튼 뜻이 있게) · 출제자 채팅의 글자 수 힌트 거부는 그대로(힌트는 버튼으로만)
export type DrawHintKind = 'length' | 'initial' | 'topic';
export const DRAW_HINT_KINDS: readonly DrawHintKind[] = ['length', 'initial', 'topic'];
export const DRAW_HINT_LABEL: Record<DrawHintKind, string> = { length: '글자 수', initial: '초성', topic: '주제' };
export function isDrawHintKind(v: unknown): v is DrawHintKind {
  return typeof v === 'string' && (DRAW_HINT_KINDS as readonly string[]).includes(v);
}

/**
 * ★★ R095 (D-352 · 찬종 제보 #116 "캐치마인드 초성이 왜 한 글자만 나와?") — 초성 힌트 = **제시어 전체 초성**(D-344 "첫 글자" 개정)
 * 퀴즈 초성과 같은 함수(generateHint)를 **낱말마다** 불러 띄어쓰기를 남긴다: "구두" → "ㄱㄷ" · "라이온 킹" → "ㄹㅇㅇ ㅋ" · "Big Ben" → "B__ B__"
 * 숫자는 "_"(표시 쪽이 R138 L 꼬리표 "_ 숫자 n") · 힌트를 못 만드는 한 글자 낱말(영문 · 숫자 · 기호)은 "_"(정답을 그대로 보이지 않게)
 */
export function drawInitials(keyword: string): string {
  return keyword
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => generateHint(w) ?? '_')
    .join(' ');
}

/** 글자 수 힌트 — "○○ ○○○ · 5글자(띄어쓰기 있음)" */
export function drawLengthPattern(keyword: string): string {
  const chars = [...keyword.trim()];
  const pattern = chars.map((c) => (/\s/.test(c) ? ' ' : '○')).join('').replace(/ +/g, ' ');
  const n = chars.filter((c) => !/\s/.test(c)).length;
  return `${pattern} (${n}글자${chars.some((c) => /\s/.test(c)) ? ', 띄어쓰기 있음' : ''})`;
}
