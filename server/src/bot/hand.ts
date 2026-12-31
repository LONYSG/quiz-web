// @ts-nocheck — 시험판(tmp/ai-draw/play/hand.js)을 한 글자도 고치지 않고 옮긴 것(R179). 손맛 값은 찬종이 고른 것이라 여기서 바꾸지 않는다.
//   바뀐 줄은 아래 import 하나뿐(human.js 는 같은 폴더의 human.ts). 쓰는 곳 = draw/pen.ts(긋기) · draw/raster.ts(bend)
// 손맛 — AI 가 준 모양(중요한 점 몇 개)을 사람이 마우스로 긋는 획과 시각으로 바꾼다.
//   흔들림과 빠르기는 지어낸 물결이 아니라 사람 획 표본(human.js)에서 매번 하나씩 뽑아 입힌다.
//   ① 그림 전체가 조금 뒤틀린다(짝이 딱 맞지 않게 · 이어진 곳은 같이 움직인다) ② 획마다 자리가 조금 어긋난다
//   ③ 동그라미는 찌그러지고 덜 닫히거나 지나친다 ④ 굽은 곳 · 모서리에서 느려지고, 가끔 멈칫하고, 가끔 끝을 날린다
import { LINE, LOOP } from './human.js';
export const COLORS = { 검정: '#111111', 회색: '#8a8a8a', 하양: '#ffffff', 빨강: '#e5383b', 주황: '#f7871f', 노랑: '#f6c90e', 초록: '#16a34a', 하늘: '#38bdf8', 파랑: '#2563eb', 보라: '#8b5cf6', 분홍: '#ec4899', 갈색: '#8b5a2b' };
const rnd = (a, b) => a + Math.random() * (b - a), one = (l) => l[Math.floor(Math.random() * l.length)];
const clamp = (v) => Math.max(0, Math.min(1000, v)), hyp = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
// 비슷한 크기의 사람 획 하나
const like = (l, size) => { let b = one(l); for (let i = 0; i < 5; i += 1) { const c = one(l); if (Math.abs(Math.log(c.z / size)) < Math.abs(Math.log(b.z / size))) b = c; } return b; };
// 표본(33칸)을 0~1 자리에서 부드럽게 읽는다
const read = (a, u) => { const x = Math.max(0, Math.min(1, u)) * (a.length - 1), i = Math.min(a.length - 2, Math.floor(x)), f = x - i, g = (k) => a[Math.max(0, Math.min(a.length - 1, k))]; return (g(i) + 0.5 * f * (g(i + 1) - g(i - 1) + f * (2 * g(i - 1) - 5 * g(i) + 4 * g(i + 1) - g(i + 2) + f * (3 * (g(i) - g(i + 1)) + g(i + 2) - g(i - 1))))) / 1000; };

// 사람의 습관(Quick, Draw! 그림 14,706장에서 잰 값) ───
// a→b 로 긋는 비율: 가로선 왼→오 82% · 세로선 위→아래 79% · 내려가는 대각선(\\) 80% · 올라가는 대각선(/) 반반
const goes = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1]; if (Math.abs(y) < Math.abs(x) * 0.3) return x > 0 ? 0.8 : 0.2; if (Math.abs(x) < Math.abs(y) * 0.3) return y > 0 ? 0.76 : 0.24; return x * y > 0 ? (y > 0 ? 0.8 : 0.2) : 0.5; };
// 동그라미를 시작하는 자리(오른쪽부터 시계방향 45도씩, %) — 왼쪽 위와 위가 많다
const START = [3, 2, 3, 9, 10, 29, 27, 16];
const startAt = () => { let r = Math.random() * 99, i = 0; while (i < 7 && (r -= START[i]) > 0) i += 1; return (i * 45 + rnd(-22, 22)) * (Math.PI / 180); };
const back = (k) => { const T = k.ms.at(-1); return { pts: [...k.pts].reverse(), ms: [...k.ms].reverse().map((t) => T - t) }; };
// 옮긴 거리에 따른 획 사이 쉬는 시간(가운데값 0.37 · 0.46 · 0.57 · 0.64초, 들쭉날쭉한 정도까지)
const rest = (d) => { const m = d < 100 ? 367 : d < 250 ? 456 : d < 450 ? 571 : 637, z = Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.283 * Math.random()); return Math.min(2200, Math.max(110, m * Math.exp(z * 0.62))); };
// 닫힌 윤곽은 대개 한 획에 둘러 닫는다(동그라미 89 · 구름 81 · 네모 79 · 별 77 · 세모 74%). 모서리가 많은 옷 · 집 같은 것만 셋 중 하나쯤 나눠 긋는다
function pieces(o, ms, at, s, h, amp) {
  const n = at.length - 1, many = n >= 3 && Math.random() < 0.35 ? 3 : 2, pick = new Set(); while (pick.size < many - 1) pick.add(1 + Math.floor(Math.random() * (n - 1)));
  const c = [0, ...[...pick].sort((a, b) => a - b).map((i) => at[i]), o.length - 1], out = [];
  for (let i = 1; i < c.length; i += 1) { const a = c[i - 1], b = c[i], j = s.f ? 0 : 4.5 * Math.min(1.6, amp), d = [rnd(-j, j), rnd(-j, j)]; let k = { pts: o.slice(a, b + 1).map(([x, y]) => [clamp(x + d[0]), clamp(y + d[1])]), ms: ms.slice(a, b + 1).map((t) => t - ms[a]) }; if (Math.random() > goes(k.pts[0], k.pts.at(-1))) k = back(k); out.push(k); }
  if (Math.random() < 0.25) out.reverse();
  for (let i = 1; i < out.length; i += 1) out[i].wait = rest(hyp(out[i].pts[0], out[i - 1].pts.at(-1)));
  return out;
}

export const newHand = () => {
  const f = () => [rnd(520, 900), rnd(0, 6.3), rnd(520, 900), rnd(0, 6.3)];
  return {
    wobble: rnd(0.65, 1.1), // 솜씨. 1 = 사람 표본 그대로
    speed: rnd(430, 640), // 빠르기 성향
    warp: [f(), f()], lean: rnd(-1, 1), wide: rnd(-1, 1), skew: rnd(-1, 1), loose: 0.8, slow: rnd(0.7, 1.1), // slow = 뜸 들이는 성향
    // 기울기 · 납작함 · 쏠림, loose = 비례가 틀리는 정도(솜씨)
    ccw: Math.random() < 0.75, flick: rnd(0.05, 0.22), // 끝을 날리는 버릇
    undoLeft: Math.random() < 0.45 ? 1 : 0, pen: { c: '검정', w: 4 }, at: [500, 500],
  };
};
// 그림 전체가 같이 틀어진다: 기울고, 한쪽이 처지고, 납작하거나 길쭉해진다
export const bend = ([x, y], h) => {
  const z = h.loose * Math.min(1.6, h.wobble), a = 21 * z, [p, q] = h.warp, g = (k) => Math.sin((x / k[0]) * 6.28 + k[1]) + Math.sin((y / k[2]) * 6.28 + k[3]);
  const t = h.lean * 0.08 * z, c = Math.cos(t), s = Math.sin(t), X = (x - 500) * (1 + h.wide * 0.09 * z) * 0.97, Y = (y - 500) * (1 - h.wide * 0.09 * z) * 0.97, S = X + Y * h.skew * 0.07 * z;
  return [500 + S * c - Y * s + (a * g(p)) / 1.4, 500 + S * s + Y * c + (a * g(q)) / 1.4];
};
// 부분마다 크기와 자리가 조금씩 틀린다(작은 부분일수록 크기가 제멋대로)
const off = (size, h, live) => { const z = (live ? 0.3 : 1) * h.loose * Math.min(1.6, h.wobble), k = size < 160 ? 0.2 : size < 380 ? 0.1 : 0.04, m = Math.min(15, 4 + size * 0.035) * z; return { k: 1 + rnd(-k, k) * z, x: rnd(-m, m), y: rnd(-m, m) }; };
const box = (v) => { const X = v.map((q) => q[0]), Y = v.map((q) => q[1]); return { x0: Math.min(...X), x1: Math.max(...X), y0: Math.min(...Y), y1: Math.max(...Y), size: Math.max(Math.max(...X) - Math.min(...X), Math.max(...Y) - Math.min(...Y), 10) }; };
const along = (o) => { const L = [0]; for (let i = 1; i < o.length; i += 1) L.push(L[i - 1] + hyp(o[i], o[i - 1])); return L; };
function spline(v, closed) {
  const out = [], n = v.length, g = (i) => (closed ? v[(i + n) % n] : v[Math.max(0, Math.min(n - 1, i))]);
  const sharp = (i) => { if (!closed && (i <= 0 || i >= n - 1)) return false; const a = g(i - 1), b = g(i), c = g(i + 1); let t = Math.abs(Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0])); if (t > Math.PI) t = 2 * Math.PI - t; return t > 1.6; };
  for (let i = 0; i < (closed ? n : n - 1); i += 1) {
    const b = g(i), c = g(i + 1), a = sharp(i) ? b : g(i - 1), d = sharp(i + 1) ? c : g(i + 2), m = Math.max(3, Math.ceil(hyp(b, c) / 5));
    for (let j = i ? 1 : 0; j <= m; j += 1) { const t = j / m; out.push([0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3))); }
  }
  return out;
}
// 한 토막에 사람 선의 휨을 입힌다(양 끝은 제자리)
function wear(o, amp) {
  const L = along(o), T = L.at(-1) || 1, s = like(LINE, T), flip = Math.random() < 0.5 ? -1 : 1, long = Math.min(1, 420 / T) ** 0.35;
  return o.map((p, i) => { const a = o[Math.max(0, i - 2)], b = o[Math.min(o.length - 1, i + 2)], d = hyp(a, b) || 1, w = read(s.d, L[i] / T) * flip * T * amp * long; return [p[0] - ((b[1] - a[1]) / d) * w, p[1] + ((b[0] - a[0]) / d) * w]; });
}
// 토막 하나의 시각: 사람 표본의 흐름 × 굽은 만큼 느리게
function clock(o, src, h) {
  const L = along(o), T = L.at(-1) || 1, s = like(src, box(o).size), v = Math.min(1500, Math.max(330, s.v)) * (h.speed / (src === LOOP ? 880 : 800)), ms = [0];
  for (let i = 1; i < o.length; i += 1) {
    const p = o[Math.max(0, i - 3)], q = o[i], r = o[Math.min(o.length - 1, i + 3)];
    let turn = Math.abs(Math.atan2(r[1] - q[1], r[0] - q[0]) - Math.atan2(q[1] - p[1], q[0] - p[0])); if (turn > Math.PI) turn = 2 * Math.PI - turn;
    const k = Math.min(1.3, Math.max(0.3, (0.006 / Math.max(turn / Math.max(6, hyp(p, r) / 2), 0.0005)) ** (1 / 3)));
    ms.push(ms[i - 1] + Math.max(0, read(s.t, L[i] / T) - read(s.t, L[i - 1] / T)) / k + 0.0004);
  }
  const all = ms.at(-1), dur = Math.max(70, (T / v) * 1000);
  return ms.map((t) => (t / all) * dur);
}

// 모양 하나 → { pts, ms(점마다 획 시작부터), size }
// s.live = 그림판을 보고 덧그린 것. 제자리를 찾아가야 하니 부분 어긋남은 줄인다(전체 틀어짐은 같이 받는다)
export function stroke(s, h, extra = 1) {
  const amp = h.wobble * extra; let o, parts;
  if (s.k === 'oval') {
    let [cx, cy, rx, ry] = s.o; [cx, cy] = bend([cx, cy], h); const e = off(Math.max(rx, ry) * 2, h, s.live); cx += e.x; cy += e.y; rx *= e.k * (1 + rnd(-0.07, 0.07) * amp); ry *= e.k * (1 + rnd(-0.07, 0.07) * amp);
    const a0 = startAt(), dir = h.ccw === Math.random() < 0.93 ? -1 : 1, tilt = rnd(-0.12, 0.12) * amp, n = Math.max(18, Math.ceil((rx + ry) / 1.6)); o = [];
    for (let i = 0; i <= n; i += 1) { const a = a0 + dir * 2 * Math.PI * (i / n), x = rx * Math.cos(a), y = ry * Math.sin(a); o.push([cx + x * Math.cos(tilt) - y * Math.sin(tilt), cy + x * Math.sin(tilt) + y * Math.cos(tilt)]); }
  } else {
    const b0 = box(s.p), z = b0.size, j = Math.min(9, 1.5 + z * 0.013) * amp, e = off(z, h, s.live), mx = (b0.x0 + b0.x1) / 2, my = (b0.y0 + b0.y1) / 2;
    const v = s.p.map(([x, y]) => bend([mx + (x - mx) * e.k, my + (y - my) * e.k], h)).map(([x, y]) => [x + e.x + rnd(-j, j) * 0.7, y + e.y + rnd(-j, j) * 0.7]);
    if (s.k === 'corner') { const w = s.z ? [...v, v[0]] : v; parts = []; for (let i = 1; i < w.length; i += 1) { const m = Math.max(3, Math.ceil(hyp(w[i - 1], w[i]) / 5)), a = w[i - 1], b = w[i]; parts.push(wear(Array.from({ length: m + 1 }, (_, k) => [a[0] + (b[0] - a[0]) * (k / m), a[1] + (b[1] - a[1]) * (k / m)]), amp)); } } else { o = spline(v, s.z); if (!s.z) o = wear(o, amp * 0.8); }
  }
  const round = !!o && !!s.z;
  if (round) {
    // 닫힌 곡선: 사람 동그라미가 타원에서 벗어난 만큼 벗어난다. 시작과 끝이 저절로 어긋난다
    const b = box(o), c = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2], L = along(o), T = L.at(-1), r = like(LOOP, b.size), g = (s.k === 'oval' ? 0.72 : 0.5) * amp, d0 = read(r.d, 0), d1 = read(r.d, 1);
    o = o.map((p, i) => { const u = L[i] / T, w = (read(r.d, u) - (s.f ? d0 + (d1 - d0) * u : 0)) * g; return [c[0] + (p[0] - c[0]) * (1 + w), c[1] + (p[1] - c[1]) * (1 + w)]; });
  }
  let ms;
  if (parts) { o = []; ms = []; parts.forEach((q, i) => { const c = clock(q, LINE, h), t0 = i ? ms.at(-1) + (Math.random() < 0.25 ? rnd(40, 200) : 0) : 0; q.forEach((p, k) => { if (i && !k) return; o.push(p); ms.push(t0 + c[k]); }); }); } else ms = clock(o, round ? LOOP : Math.random() < 0.5 ? LINE : LOOP, h);
  if (ms.at(-1) > 6500) { const k = 6500 / ms.at(-1); ms = ms.map((t) => t * k); } // 한 획이 너무 길어지지 않게
  if (s.z && (parts ? parts.length > 2 : s.k !== 'oval') && Math.random() < (box(o).size < 90 ? 0.04 : !parts ? 0.1 : parts.length >= 7 ? 0.33 : 0.19)) {
    let at = [0]; if (parts) for (const q of parts) at.push(at.at(-1) + q.length - 1); else at = [0, 0.25, 0.4, 0.5, 0.6, 0.75, 1].map((u) => Math.round(u * (o.length - 1)));
    return { pts: o.map(([x, y]) => [clamp(x), clamp(y)]), ms, size: box(o).size, total: along(o).at(-1), parts: pieces(o, ms, at, s, h, amp) };
  }
  if (!s.z && hyp(o[0], o.at(-1)) > along(o).at(-1) * 0.6 && Math.random() > goes(o[0], o.at(-1))) { const k = back({ pts: o, ms }); o = k.pts; ms = k.ms; }
  const size = box(o).size, n = o.length, step = () => ms.at(-1) - ms[Math.max(0, ms.length - 4)];
  if (s.z) {
    // 색칠할 것은 닫고 조금 지나친다 · 아니면 덜 닿거나 지나친다
    const m = Math.round(n * (s.f ? 0.03 : Math.min(0.07, Math.abs(rnd(-0.05, 0.06)) * amp)));
    if (s.f || Math.random() < 0.55) { const e = o.at(-1), a = o[0], dt = Math.min(22, Math.max(4, step() / 3)); for (let i = 1; i <= m; i += 1) { const t = i / m; o.push([o[i][0] + (e[0] - a[0]) * (1 - t * 0.4), o[i][1] + (e[1] - a[1]) * (1 - t * 0.4)]); ms.push(ms.at(-1) + dt); } } else if (n > 12) { o.splice(n - m); ms.splice(n - m); }
  } else if (Math.random() < h.flick && n > 8 && amp > 0.35) {
    // 끝을 날린다: 가던 쪽으로 빠르게 조금 더
    const a = o[n - 5], b = o[n - 1], d = hyp(a, b) || 1, far = Math.min(34, size * rnd(0.03, 0.09));
    for (let i = Math.floor(n * 0.8) + 1; i < n; i += 1) ms[i] = ms[Math.floor(n * 0.8)] + (ms[i] - ms[Math.floor(n * 0.8)]) * 0.55;
    const e = ms.at(-1); for (let i = 1; i <= 5; i += 1) { o.push([b[0] + ((b[0] - a[0]) / d) * far * (i / 5), b[1] + ((b[1] - a[1]) / d) * far * (i / 5)]); ms.push(e + (far / 1500) * 1000 * (i / 5)); }
  }
  if (n > 40 && Math.random() < 0.08) { const i = Math.floor(rnd(0.3, 0.75) * n), w = rnd(150, 380); for (let k = i; k < ms.length; k += 1) ms[k] += w; } // 멈칫
  const main = { pts: o.map(([x, y]) => [clamp(x), clamp(y)]), ms, size, total: along(o).at(-1) };
  const hole = s.z ? hyp(o[0], o.at(-1)) : 0; let fix = null;
  if (!s.f && !s.k2 && amp > 0.3 && size > 70) {
    if (hole > 14 && hole < size * 0.3 && Math.random() < 0.14) fix = [o.at(-1), [(o[0][0] + o.at(-1)[0]) / 2 + rnd(-3, 3), (o[0][1] + o.at(-1)[1]) / 2 + rnd(-3, 3)], o[Math.min(o.length - 1, 3)]];
    else if (size > 120 && Math.random() < 0.06) { const m = o.length, a = Math.floor(m * rnd(0.05, 0.6)), b = Math.min(m - 1, a + Math.floor(m * rnd(0.2, 0.38))), d = [rnd(-5, 5) * amp, rnd(-5, 5) * amp]; fix = [0, 0.33, 0.66, 1].map((u) => { const p = o[Math.round(a + (b - a) * u)]; return [p[0] + d[0] + rnd(-2, 2), p[1] + d[1] + rnd(-2, 2)]; }); }
  }
  if (!fix) return main;
  const q = spline(fix, false).map(([x, y]) => [clamp(x), clamp(y)]), more = { pts: q, ms: clock(q, LINE, h) };
  more.wait = rest(hyp(q[0], main.pts.at(-1))) * 0.8 + rnd(150, 600);
  return { ...main, parts: [main, more], touch: true };
}

// 실력(0~10, 5 = 보통)에 따라 비례가 틀리는 정도와 손의 흔들림이 바뀐다
export function skill(h, q = 5) { h.loose = q <= 5 ? 0.8 + (5 - q) * 0.2 : Math.max(0.05, 0.8 - (q - 5) * 0.16); h.wobble *= q <= 5 ? 1 + (5 - q) * 0.07 : 1 - (q - 5) * 0.11; h.slow *= q > 5 ? 1 + (q - 5) * 0.03 : 1; return h; }

// 획을 대기 전의 틈 — 사람 획 사이(가운데값 0.48초) + 색 · 굵기를 고르러 다녀오는 시간
export function gap(s, first, h) {
  let t = rest(hyp(first, h.at)) * h.slow; h.trip = 0;
  if (s.c !== h.pen.c) t += h.trip = rnd(600, 1050);
  if (s.w !== h.pen.w) { const w = rnd(280, 560); h.trip += w; t += w; }
  // 생각하는 틈: 멀리 있는 새 부분으로 갈 때 더 자주 · 더 길게
  const far = hyp(first, h.at) > 260; h.think = Math.random() < (far ? 0.24 : 0.04); if (h.think) t += rnd(600, far ? 2100 : 900) * h.slow;
  h.pen = { c: s.c, w: s.w };
  return t;
}

// 획과 획 사이에 커서가 가는 길. a → b 를 T(ms) 동안.
//   긋고 나서 잠깐 머문다 → (색을 고르면 그림판 밖에 다녀온다) → 휘어서 간다(가운데가 빠르다) → 조금 지나치거나 못 미친다 → 고쳐 간다 → 대기 전에 맴돈다
export function travel(a, b, T, h) {
  const P = [], put = (p, t) => P.push([p[0], p[1], t]); let t = 0, at = a;
  const ease = (u) => u * u * u * (10 - 15 * u + 6 * u * u);
  const move = (to, ms, bow) => { const d = hyp(at, to) || 1, nx = -(to[1] - at[1]) / d, ny = (to[0] - at[0]) / d, k = d * bow, pk = rnd(0.35, 0.65), n = Math.max(2, Math.round(ms / 16)), s0 = at; for (let i = 1; i <= n; i += 1) { const u = i / n, e = ease(u ** 0.85), w = Math.sin(Math.PI * e ** (Math.log(0.5) / Math.log(pk))) * k; put([s0[0] + (to[0] - s0[0]) * e + nx * w, s0[1] + (to[1] - s0[1]) * e + ny * w], t + ms * u); } t += ms; at = to; };
  const hover = (ms, r) => { const c = at; for (let left = ms; left > 0;) { const m = Math.min(left, rnd(110, 260)); if (Math.random() < 0.45) { put(at, t + m); t += m; } else move([c[0] + rnd(-r, r), c[1] + rnd(-r, r)], m, rnd(-0.2, 0.2)); left -= m; } };
  const cost = (d) => 110 + 95 * Math.log2(d / 26 + 1); // 멀수록 오래
  put(a, 0);
  const d = hyp(a, b), trip = Math.min(h.trip || 0, T * 0.75); h.trip = 0;
  let left = T, spend = (ms) => { const m = Math.min(left, Math.max(0, ms)); left -= m; return m; };
  hover(spend(Math.min(T * 0.2, rnd(40, 170))), 5);
  if (trip > 300) { const side = [1000 + rnd(30, 90), Math.max(80, Math.min(920, at[1] + rnd(-220, 220)))]; move(side, spend(trip * 0.38), rnd(-0.12, 0.12)); hover(spend(trip * 0.24), 8); move([b[0] + rnd(40, 130), b[1] + rnd(-70, 70)], spend(trip * 0.38), rnd(-0.12, 0.12)); }
  if (h.think && left > 500) { const m = spend(left * 0.55); h.think = false; if (Math.random() < 0.5) hover(m, 14); else { const q = [(at[0] + b[0]) / 2 + rnd(-140, 140), (at[1] + b[1]) / 2 + rnd(-140, 140)]; move(q, m * 0.45, rnd(-0.15, 0.15)); hover(m * 0.55, 12); } }
  const d2 = hyp(at, b), go = Math.min(left * 0.72, cost(d2)); left -= go;
  if (d2 > 25) { const miss = Math.min(34, 5 + d2 * 0.055), over = Math.random() < 0.3 ? 1 : -0.6, ux = (b[0] - at[0]) / d2, uy = (b[1] - at[1]) / d2; move([b[0] + ux * miss * over + rnd(-miss, miss) * 0.45, b[1] + uy * miss * over + rnd(-miss, miss) * 0.45], go, rnd(-0.09, 0.09)); } else { put(at, t + go); t += go; }
  const fix = Math.min(left * 0.6, rnd(90, 230)), wait = left - fix; if (wait > 160 && Math.random() < 0.5) hover(wait * 0.6, 7), move(b, fix, rnd(-0.1, 0.1)), hover(wait * 0.4, 2); else move(b, fix, rnd(-0.1, 0.1)), hover(wait, 3);
  put(b, T); return P;
}
