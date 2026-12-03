// =============================================================================
// ★★★ R135 M — "보기에 맞는가"를 숫자로 재는 게이트(찬종 12-01 "main 에서 검사하는게 뭘 검사하는건지 모르겠네. 이런거 못잡아내는거야?")
//   찬종이 휴대폰(갤럭시 S25 · 360×640)으로 찍어 온 사진 17장이 이 검사의 정답지다 — 사진의 흠을 못 잡으면 검사가 틀린 것.
//
//   ① M135_JS — 지금 화면 하나를 재는 일반 검사(M-1 찌그러짐 · M-2 창 안 가로 스크롤 · M-3 한 줄 형제 단추 · M-4 간격 한결같음 ·
//      M-5 고아 줄 · M-6 창 자리 · M-6b 창 움직임 · M-8 위 한계 · M-9 선이 단추를 가로지름 · M-10 누르는 넓이)
//      → R135_M=1 이면 ui-check-r130.mjs measure() 가 같이 재서 모든 화면 훑기(--r130=scroll · --r132=scroll · 창 패밀리룩)에 걸린다.
//   ② `--r135=photos` — 사진 17장과 같은 화면 · 같은 상태를 크기마다 열어 M 을 재고 사진(SHOT_DIR=r135 · R135_TAG=before|after)
//      + M-7 자리 고정(혼자 하기 해설 ↔ 멈춤 · 문제 중 ↔ 정답 공개) · 긴 자료(M-11: 30자 제목 · 10자 닉네임 · 기출 · "미디어와 콘텐츠")
//   ③ `--r135=motion` — 창 열기 · 닫기 움직임(M-6b 닫힘) · 빠르게 열고 닫기(진짜 클릭) · 자판 흉내(F-2)
//   ④ `--r135=pairs` — M-7 나머지(초대 [코드 복사] 전후 · 라이어 최종 투표 고름 전후) · M-11b(PC ↔ 휴대폰 같은 부품 차례)
//   서버 스위치: GONGBANG=1 SOLO=1 BELT=1 SOLO_TEST_TIME_MS=8000
//   허락 목록(예외)은 이 파일 맨 위 M135_ALLOW 한 곳에 — 늘릴 때는 보고에 적는다(M-12).
// =============================================================================
import path from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';

/** 이번 라운드가 맨 앞에 두는 크기 = 찬종의 휴대폰(갤럭시 S25 · 삼성 인터넷 · 주소창이 아래일 때 보이는 넓이 — 사진 1080×2204 에서 잰 값) */
export const R135_SIZES = [
  { w: 360, h: 640, n: 'm360g', pc: false },
  { w: 360, h: 600, n: 'm360s', pc: false },
  { w: 390, h: 844, n: 'm390', pc: false },
  { w: 1280, h: 720, n: 'pc', pc: true },
  { w: 1920, h: 1080, n: 'fhd', pc: true },
];

/** 정한 값(0-2 · F-7) — 휴대폰 · PC 따로 · 검사는 이 값과 견준다 */
export const R135_SPEC = {
  pad: { mobile: 15, pc: 15 },
  gap: 12,
  winAnim: { mobile: 'sheet-up', pc: 'pop-in' },
  winDur: '0.22s',
  popDur: '0.14s',
};

/**
 * ★ 허락 목록(M-12) — [선택자, 까닭, 조건]
 *   cut: 일부러 줄이는 칸(줄임표) — 보이는 글자 수가 min 이상이면 통과
 */
export const M135_ALLOW = {
  cut: [
    ['.room-title h1', '방 제목(30자) — 한 줄 · 끝 "…"(R133)', 8],
    ['.dir-title, .dir-name, .gb-room-title', '공방 목록 방 제목 — 한 줄 "…"', 10],
    ['.nick, .seat-nick, .people-nick, .pc-nick, .winner-name, .rank-nick, .person-nick, .liar-person > span, .song-result-who > span', '닉네임(10자) — 한 줄 "…"(PC 자리 칸은 FitText 가 글자를 줄여 3자 남짓)', 3],
    ['.set-more-val', '요약 줄 값(옛 꼴)', 99],
    ['.yt-line-title', '영상 제목 한 줄', 8],
    ['.song-title, .song-artist, .sr-title, .sr-artist', '곡명 · 가수명 한 줄', 6],
    ['.chat-line, .chat-log *', '채팅(글은 줄바꿈)', 0],
  ],
  /** M-8 높이 한계(56)에서 빼는 것 — 단추 꼴이 아닌 큰 고르기 칸 · 목록 줄(사진 + 두 줄 글) */
  tall: [
    ['.gb-home .big-btn, .lob2-me', '첫 화면 큰 고르기 칸(같이 하기 · 혼자 하기 · 내 프로필 — 두 줄 타일)'],
    ['.solo-belt-btn', '혼자 하기 시작 화면 띠 칸(띠 그림 + 두 줄)'],
    ['.dir-kind', '공방 목록 종류 칸(아이콘 · 이름 · 방 수 — 두 줄 고르기 칸)'],
    ['.solo-stat', '혼자 하기 끝 화면 숫자 칸(이름 · 큰 숫자 · 새 기록 — 세 칸 같은 높이)'],
    ['.people-row, .dir-row, .gb-mode-item, .friend-row, .social-row', '목록 줄(사진 · 이름 · 두 줄 글)'],
  ],
};

/** 지금 화면 하나 재기 — 돌려줌: { bad: [문장…], win: [창 자리 · 움직임…], pads: [카드 여백…] } */
export const M135_JS = `JSON.stringify((() => {
  const bad = [];
  const ih = window.innerHeight, iw = window.innerWidth;
  const mobile = document.documentElement.classList.contains('ui-mobile');
  const vis = (e) => { const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false; const cs = getComputedStyle(e); return cs.visibility !== 'hidden' && cs.display !== 'none' && parseFloat(cs.opacity) > 0.05; };
  const onScr = (r) => r.bottom > 0 && r.top < ih && r.right > 0 && r.left < iw;
  const nm = (e) => { const c = typeof e.className === 'string' ? e.className.trim().split(/ +/).filter((x) => x && !x.startsWith('ui-')).slice(0, 2).join('.') : ''; return e.tagName.toLowerCase() + (c ? '.' + c : ''); };
  const tx = (e) => ((e.innerText || e.getAttribute('aria-label') || '').trim().replace(/[ \\n]+/g, ' ').slice(0, 12));
  const SKIP = '.chat-log, .emoji-grid, .emoji-pick, .lab, .mg-card, .draw-board, [data-m135-skip], .r135-ghost';
  const ALLOW_CUT = ${JSON.stringify(M135_ALLOW.cut.map(([s, , n]) => [s, n]))};
  const ownText = (e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 0);
  const all = [...document.querySelectorAll('body *')].filter((e) => !e.closest(SKIP));
  const wins = [...document.querySelectorAll('.modal, .sheet-frame, .person-card, .belt-table-pop')].filter((w) => vis(w) && !w.closest('.r135-ghost') && !(w.parentElement && w.parentElement.closest('.modal, .sheet-frame')));
  // ── M-1 칸 찌그러짐(글자가 든 칸이 제 글보다 좁다 — 줄임표가 아니어도)
  for (const e of all) {
    if (e.tagName === 'INPUT' || e.tagName === 'TEXTAREA' || e.tagName === 'svg' || e.tagName === 'SVG') continue;
    if (!ownText(e) && !(e.children.length === 0 && (e.textContent || '').trim())) continue;
    const cs = getComputedStyle(e);
    const clip = cs.overflowX !== 'visible' || cs.textOverflow === 'ellipsis';
    if (!clip) continue;
    if (!(e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0)) continue;
    if (!vis(e) || !onScr(e.getBoundingClientRect())) continue;
    const fs = parseFloat(cs.fontSize) || 14;
    const chars = Math.round((e.clientWidth / fs) * 10) / 10;
    const al = ALLOW_CUT.find(([s]) => e.matches(s));
    if (al && chars >= al[1]) continue;
    bad.push('M-1 찌그러짐 ' + nm(e) + ' "' + tx(e) + '" ' + e.clientWidth + '/' + e.scrollWidth + 'px(' + chars + '자)');
  }
  // ── M-2 창 · 탭 줄 안 가로 스크롤(+ 문서 가로)
  if (document.scrollingElement.scrollWidth > iw + 1) bad.push('M-2 문서 가로 넘침 ' + document.scrollingElement.scrollWidth + '/' + iw);
  for (const w of wins) for (const e of [w, ...w.querySelectorAll('*')]) {
    const cs = getComputedStyle(e);
    if (!/(auto|scroll)/.test(cs.overflowX)) continue;
    if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0) bad.push('M-2 창 안 가로 스크롤 ' + nm(e) + ' +' + (e.scrollWidth - e.clientWidth) + 'px');
  }
  // ── M-3 한 줄 형제 단추(같은 부모 · 같은 줄) — 높이 차 · 세로 가운데 차 ≤ 1px
  const btns = all.filter((e) => (e.tagName === 'BUTTON' || (e.tagName === 'A' && e.classList.contains('btn'))) && vis(e) && onScr(e.getBoundingClientRect()));
  const byParent = new Map();
  for (const b of btns) { const p = b.parentElement; if (!byParent.has(p)) byParent.set(p, []); byParent.get(p).push(b); }
  for (const [p, list] of byParent) {
    if (list.length < 2) continue;
    const rs = list.map((b) => ({ b, r: b.getBoundingClientRect() }));
    const seen = new Set();
    for (let i = 0; i < rs.length; i += 1) for (let j = i + 1; j < rs.length; j += 1) {
      const a = rs[i].r, c = rs[j].r;
      const ov = Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top);
      if (ov < Math.min(a.height, c.height) * 0.5) continue;
      const dh = Math.abs(a.height - c.height), dc = Math.abs((a.top + a.height / 2) - (c.top + c.height / 2));
      if ((dh > 1 || dc > 1) && !seen.has(p)) { seen.add(p); bad.push('M-3 한 줄 단추 높이 ' + nm(p) + ' [' + tx(rs[i].b) + ' ' + Math.round(a.height) + '] [' + tx(rs[j].b) + ' ' + Math.round(c.height) + '] 가운데 차 ' + Math.round(dc)); }
    }
  }
  // ── M-4 간격 한결같음 ① 카드 · 창 안쪽 여백 ② 카드 안 덩어리 사이 세로 간격 ③ 설정 줄 값 칸 왼쪽 끝
  const pads = [];
  const CARDS = '.card, .modal, .sheet-frame';
  for (const c of document.querySelectorAll(CARDS)) {
    if (!vis(c) || c.closest(SKIP) || c.closest('.r135-ghost')) continue;
    const cs = getComputedStyle(c);
    const l = parseFloat(cs.paddingLeft), r = parseFloat(cs.paddingRight);
    pads.push({ el: nm(c), l, r, t: parseFloat(cs.paddingTop), b: parseFloat(cs.paddingBottom) });
  }
  const STACKS = '.question-card, .solo-wq, .settings, .sheet-body, .reveal, .solo-reveal-big, .fb-modal .sheet-body, .report-modal .sheet-body';
  for (const s of document.querySelectorAll(STACKS)) {
    if (!vis(s) || s.closest(SKIP)) continue;
    const kids = [...s.children].filter((k) => vis(k) && !['absolute', 'fixed'].includes(getComputedStyle(k).position) && k.getBoundingClientRect().height >= 4);
    if (kids.length < 3) continue;
    const rs = kids.map((k) => k.getBoundingClientRect());
    let stacked = true;
    for (let i = 1; i < rs.length; i += 1) if (rs[i].top < rs[i - 1].bottom - 2) stacked = false;
    if (!stacked) continue;
    const gaps = []; for (let i = 1; i < rs.length; i += 1) gaps.push(Math.round(rs[i].top - rs[i - 1].bottom));
    // 허락: PC 같이 하기 문제 카드는 문제 글을 남는 높이의 가운데에 둔다(R094 — 찬종 "문제 창을 좀 키워") → 문제 글 위아래 두 간격은 빼고 견준다
    // 허락: 알림 줄(.notice-line)은 바로 위 줄에 딸린 글(그 줄의 설명) — 낮은 휴대폰에서 위 줄에 4 로 붙인다(R133) → 그 간격은 견주지 않는다
    const cmp = gaps.filter((g, i) => !kids[i + 1].matches('.notice-line') && (mobile || !s.matches('.room .question-card') || !(kids[i].matches('.q-text, .song-play') || kids[i + 1].matches('.q-text, .song-play'))));
    if (cmp.length > 1 && Math.max(...cmp) - Math.min(...cmp) > 1) bad.push('M-4 덩어리 간격 ' + nm(s) + ' ' + kids.map((k, i) => (i ? gaps[i - 1] + ' ' : '') + nm(k).split('.').slice(-1)[0]).join(' '));
  }
  const rowsBox = new Map();
  for (const row of document.querySelectorAll('.set-row')) {
    if (!vis(row) || row.closest(SKIP)) continue;
    const lab = row.querySelector(':scope > .set-label');
    const val = [...row.children].find((k) => k !== lab && vis(k));
    if (!lab || !val) continue;
    const box = row.closest('.modal, .sheet-frame, .card') || document.body;
    if (!rowsBox.has(box)) rowsBox.set(box, []);
    rowsBox.get(box).push({ lab: tx(lab), x: Math.round(val.getBoundingClientRect().left - row.getBoundingClientRect().left) });
  }
  for (const [box, rows] of rowsBox) {
    const xs = rows.map((r) => r.x);
    if (rows.length > 1 && Math.max(...xs) - Math.min(...xs) > 1) bad.push('M-4 설정 줄 값 칸 ' + nm(box) + ' ' + rows.map((r) => r.lab + ' ' + r.x).join(' · '));
  }
  // ── M-5 고아 줄(정해진 문장의 마지막 줄이 문단 폭의 25% 아래)
  const FIXED = '[data-fixed-text], .confirm-note, .confirm-title, .solo-pause-note, .paused-card p, .paused p.note, .modal p.note, .sheet-frame p.note, .info-list li, .gb-lock p, .notice-line';
  for (const e of document.querySelectorAll(FIXED)) {
    if (!vis(e) || e.closest(SKIP)) continue;
    // ★★ R134 — 글쓴이가 <br> 로 나눈 문장은 문장마다 따로 잰다(나눈 줄은 고아 줄이 아니다 · 그 문장 안에서 꺾여 생긴 끝줄만 본다 — 문제 모자람 알림 두 문장)
    const brs = [...e.querySelectorAll('br')];
    const segs = [];
    if (!brs.length) { const rg = document.createRange(); rg.selectNodeContents(e); segs.push(rg); }
    else {
      let from = null;
      for (const br of [...brs, null]) { const rg = document.createRange(); if (from) rg.setStartAfter(from); else rg.setStart(e, 0); if (br) rg.setEndBefore(br); else rg.setEnd(e, e.childNodes.length); segs.push(rg); from = br; }
    }
    const cs = getComputedStyle(e);
    const inner = e.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    for (const rg of segs) {
      // 줄 = 세로 가운데가 앞 줄의 위아래 안에 드는 상자 묶음(테두리 · 안쪽 여백이 있는 kbd 같은 상자도 같은 줄)
      const qs = [...rg.getClientRects()].filter((q) => q.width >= 1 && q.height >= 1).map((q) => ({ l: q.left, r: q.right, t: q.top, b: q.bottom, c: (q.top + q.bottom) / 2 })).sort((a, b) => a.c - b.c);
      const lines = [];
      for (const q of qs) { const L = lines[lines.length - 1]; if (L && q.c <= L.b) { L.l = Math.min(L.l, q.l); L.r = Math.max(L.r, q.r); L.b = Math.max(L.b, Math.min(q.b, L.t + (L.b - L.t) * 1.5)); } else lines.push({ ...q }); }
      if (lines.length < 2) continue;
      const ws = lines.map((L) => L.r - L.l);
      const last = ws[ws.length - 1];
      if (inner > 0 && last < inner * 0.25) { bad.push('M-5 고아 줄 ' + nm(e) + ' "' + tx(e) + '…" 마지막 줄 ' + Math.round(last) + '/' + Math.round(inner) + 'px'); break; }
    }
  }
  // ── M-6 창 자리 · M-6b 창 움직임(열린 창마다 — 갈래는 게이트 쪽이 견준다)
  const win = [];
  const kb = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--kb')) || 0;
  for (const w of wins) {
    const r = w.getBoundingClientRect();
    const cs = getComputedStyle(w);
    const back = w.closest('.modal-back');
    const bcs = back ? getComputedStyle(back) : null;
    win.push({ el: nm(w), swap: w.classList.contains('sheet-swap'), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), anim: cs.animationName, dur: cs.animationDuration, ease: cs.animationTimingFunction, backAnim: bcs ? bcs.animationName + ' ' + bcs.animationDuration : '-' });
    if (mobile) {
      if (Math.abs(r.bottom - (ih - kb)) > 1.5) bad.push('M-6 창 자리(아래 끝에 안 붙음) ' + nm(w) + ' 아래 ' + Math.round(r.bottom) + ' / 화면 ' + (ih - kb));
      if (r.left > 1 || r.right < iw - 1) bad.push('M-6 창 폭(가득 아님) ' + nm(w) + ' ' + Math.round(r.left) + '~' + Math.round(r.right) + ' / ' + iw);
    } else if (r.top < -1 || r.bottom > ih + 1 || r.left < -1 || r.right > iw + 1) bad.push('M-6 창이 화면 밖 ' + nm(w) + ' ' + Math.round(r.top) + '~' + Math.round(r.bottom));
  }
  // ── M-8 위 한계(휴대폰): 단추 높이 ≤ 56 · 입력 칸 글자 사이 · 숫자 입력 칸 폭 ≤ 글자 폭 × 2
  const ALLOW_TALL = ${JSON.stringify(M135_ALLOW.tall.map(([s]) => s).join(', '))};
  if (mobile) {
    for (const b of btns) { if (b.matches(ALLOW_TALL)) continue; const h = b.getBoundingClientRect().height; if (h > 56.5) bad.push('M-8 단추가 너무 큼 ' + nm(b) + ' "' + tx(b) + '" ' + Math.round(h) + 'px'); }
  }
  const cv = document.createElement('canvas').getContext('2d');
  for (const inp of document.querySelectorAll('input')) {
    if (!vis(inp) || inp.closest(SKIP) || ['checkbox', 'radio', 'hidden', 'range', 'file'].includes(inp.type)) continue;
    const cs = getComputedStyle(inp);
    const ls = parseFloat(cs.letterSpacing) || 0;
    if (ls > 2.5) bad.push('M-8 입력 칸 글자 사이 ' + nm(inp) + ' ' + ls + 'px');
    const numeric = inp.type === 'number' || inp.inputMode === 'numeric' || inp.classList.contains('count-input');
    if (!numeric) continue;
    const digits = Number(inp.dataset.digits) || (inp.maxLength > 0 && inp.maxLength < 12 ? inp.maxLength : String(inp.max || '999').length);
    cv.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
    const need = cv.measureText('0'.repeat(digits)).width + ls * digits;
    const inner = inp.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    if (mobile && inner > need * 2 + 4) bad.push('M-8 숫자 칸이 너무 넓음 ' + nm(inp) + ' 안쪽 ' + Math.round(inner) + 'px / 글자 ' + Math.round(need) + 'px(' + digits + '자리)');
  }
  // ── M-9 선이 누르는 것을 가로지름(위 막대 · 머리 줄의 아래 선)
  for (const h of document.querySelectorAll('.room-head, .gb-head, .solo-bar, .gb-top')) {
    if (!vis(h)) continue;
    const cs = getComputedStyle(h);
    const line = /inset/.test(cs.boxShadow) || parseFloat(cs.borderBottomWidth) > 0;
    if (!line) continue;
    const y = h.getBoundingClientRect().bottom - 1.5;
    for (const b of h.querySelectorAll('button')) { if (!vis(b)) continue; const r = b.getBoundingClientRect(); if (r.top < y - 0.5 && r.bottom > y + 0.5) { bad.push('M-9 선이 단추를 가로지름 ' + nm(h) + ' × ' + nm(b) + ' "' + tx(b) + '"'); break; } }
  }
  // ── M-10 누르는 넓이(닫기 · 뒤로) ≥ 44 — 가운데에서 ±21px 네 곳을 눌러 그 단추가 받는가
  // 창의 ✕ · < (F-6) — 화면 머리 줄의 [‹ 뒤로]는 위 막대 단추 규칙(같은 높이 — docs/26 4절)을 따른다
  for (const b of document.querySelectorAll('.popup-close, .pop-back, :is(.modal, .sheet-frame) button[aria-label="닫기"], :is(.modal, .sheet-frame) button[aria-label="뒤로"]')) {
    if (!vis(b) || b.closest('.r135-ghost')) continue;
    const r = b.getBoundingClientRect(); if (!onScr(r)) continue;
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const c0 = document.elementFromPoint(cx, cy); if (!c0 || !(c0 === b || b.contains(c0))) continue;
    const miss = [];
    for (const [dx, dy] of [[-21, 0], [21, 0], [0, -21], [0, 21]]) { const x = cx + dx, y = cy + dy; if (x < 0 || y < 0 || x > iw || y > ih) continue; const h = document.elementFromPoint(x, y); if (!(h === b || (h && b.contains(h)))) miss.push(dx + ',' + dy + (h ? '→' + nm(h) : '')); }
    if (miss.length) bad.push('M-10 누르는 넓이 < 44 ' + nm(b) + ' "' + tx(b) + '" ' + Math.round(r.width) + '×' + Math.round(r.height) + ' 빗나간 곳 ' + miss.join(' '));
  }
  return { bad: [...new Set(bad)], win, pads, mobile, ih, iw };
})())`;

/** 창 움직임 갈래 견주기(M-6b) — 돌려줌: 틀린 문장들 */
export function winMotionBad(m) {
  const out = [];
  for (const w of m.win ?? []) {
    if (w.swap && w.anim === 'none') continue; // 창 → 창(같은 자리에서 내용만 바뀜 — R127)
    const want = m.mobile ? R135_SPEC.winAnim.mobile : R135_SPEC.winAnim.pc;
    if (w.anim !== want || w.dur !== R135_SPEC.winDur) out.push(`M-6b 창 움직임 ${w.el} ${w.anim} ${w.dur}(정한 값 ${want} ${R135_SPEC.winDur})`);
  }
  return out;
}
/** 카드 안쪽 여백 견주기(M-4 ①) — 낮은 화면(높이 < 640)은 그 조건의 줄인 값을 허락(0-3) */
export function padBad(m) {
  if (m.ih < 640) return [];
  const want = m.mobile ? R135_SPEC.pad.mobile : R135_SPEC.pad.pc;
  // ★★★ R138 O (샘플 D-1 "그림판 = 화면 폭 가득") — 휴대폰 캐치마인드 판 카드는 토큰 값(--pad-card)을 6 으로 줄인다(M-12 허락 · 보고 R138)
  const allowPad = (p) => m.mobile && /^section\.card\.draw-card/.test(p.el);
  return (m.pads ?? []).filter((p) => !allowPad(p)).filter((p) => Math.abs(p.l - want) > 0.5 || Math.abs(p.r - want) > 0.5).map((p) => `M-4 카드 안쪽 여백 ${p.el} ${p.l}/${p.r}(정한 값 ${want})`);
}
/** 한 화면의 M 전부 — measure() 가 부른다 */
export async function m135(page) {
  const m = JSON.parse(await page.evaluate(M135_JS));
  return { ...m, all: [...m.bad, ...winMotionBad(m), ...padBad(m)] };
}

// ─────────────────────────────────────────────────────────────────────────────
async function botLogin(BASE, loginId, nickname) {
  let res = await fetch(`${BASE}/api/auth/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId, password: 'uic1234', nickname }) });
  if (res.status !== 200) res = await fetch(`${BASE}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId, password: 'uic1234' }) });
  const cookie = (res.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).find((c) => /^qw_session[^=]*=/.test(c)) ?? '';
  return { cookie };
}

/** ★ A-1 — 가장 긴 조합(세 자리 순번 · 가장 긴 분야 이름 · 등급 점 · 기출 · 남은 시간)이 위 줄 한 줄에 들어가나(줄어드는 칸 없음) — 지금 머리 줄을 복제해 글만 바꿔 잰다 */
const A1_JS = (cat, prog) => `JSON.stringify((() => {
  const h = document.querySelector('.question-card .q-head');
  if (!h) return null;
  const c = h.cloneNode(true);
  c.style.position = 'absolute'; c.style.visibility = 'hidden'; c.style.left = '0'; c.style.top = '0'; c.style.width = h.clientWidth + 'px';
  h.parentElement.appendChild(c);
  const p = c.querySelector('.q-progress'); if (p) p.textContent = ${JSON.stringify(prog)};
  const k = c.querySelector('.badge.cat'); if (k) k.textContent = ${JSON.stringify(cat)};
  const t = c.querySelector('.q-timer'); if (t) t.textContent = '40초';
  const shrunk = [...c.children].filter((x) => x.scrollWidth > x.clientWidth + 1).map((x) => x.className);
  const r = { fits: c.scrollWidth <= c.clientWidth + 1 && shrunk.length === 0, need: c.scrollWidth, have: c.clientWidth, yt: !!c.querySelector('.yt-badge'), grade: !!c.querySelector('.grade-pill'), timer: !!t, shrunk };
  c.remove();
  return r;
})())`;

/** 이름 있는 단추의 자리(M-7) */
const RECT_JS = (sels) => `JSON.stringify(${JSON.stringify(sels)}.map((s) => { const e = [...document.querySelectorAll(s)].find((x) => x.getClientRects().length > 0); if (!e) return null; const r = e.getBoundingClientRect(); return { s, x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }; }))`;

export async function r135Flow(ctx, part = 'photos') {
  const { browser, BASE, ROOT, sleep, record, realClick, realType, signUp, newPage, touchDevice, setTheme, withPg, ACCOUNT_PREFIX, snap } = ctx;
  const site = await (await fetch(`${BASE}/api/site`)).json();
  if (!site.gongbang || !site.solo || !site.belt) {
    record('★ R135 — 서버 스위치 GONGBANG=1 SOLO=1 BELT=1 로 돌려야 한다', false, JSON.stringify(site));
    return;
  }
  const TAG = process.env.R135_TAG ?? 'after';
  const sizes = process.env.R135_SIZES ? R135_SIZES.filter((z) => process.env.R135_SIZES.split(',').includes(z.n)) : R135_SIZES;
  const shots = !process.env.R130_NO_SHOTS;
  const table = [];
  const short = String(ACCOUNT_PREFIX).slice(-4);
  const has = (P, sel) => P.evaluate(`[...document.querySelectorAll(${JSON.stringify(sel)})].some((e) => e.getClientRects().length > 0)`);
  const press = async (P, key) => {
    const code = key === 'Escape' ? 27 : key === 'Enter' ? 13 : 0;
    await P.send('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key, windowsVirtualKeyCode: code });
    await P.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode: code });
    await sleep(250);
  };
  const POPS = '.modal, .sheet-frame, .person-card, .belt-table-pop';
  const closeAll = async (P) => {
    for (let i = 0; i < 5; i += 1) {
      if (!(await has(P, POPS))) break;
      await press(P, 'Escape');
    }
    await sleep(350);
  };
  const clickFirst = async (P, sels) => {
    for (const s of sels) if (await has(P, s)) {
      await realClick(P, s);
      return s;
    }
    return null;
  };
  /** 한 상태를 잰다 — 사진 번호(p01~p17) · 이름 · 크기 */
  const take = async (P, no, label, sz) => {
    await sleep(380); // 창 움직임(0.22초)이 끝난 뒤
    const m = await m135(P);
    table.push({ no, label, size: `${sz.w}×${sz.h}`, n: m.all.length, bad: m.all });
    record(`★★★ R135 M — ${no} ${label} ${sz.w}×${sz.h}`, m.all.length === 0, m.all.slice(0, 8).join(' / '));
    if (shots) await snap(P, `${no}-${TAG}-${sz.w}x${sz.h}`);
    return m;
  };

  // 기출 — 활성 짧은 답 문제 전부를 검사 영상에 걸어 늘 기출 딱지가 뜨게(끝나면 지운다)
  const VNO = 913500;
  await withPg(async (c) => {
    await c.query(`DELETE FROM video_questions WHERE video_id = $1`, [VNO]);
    await c.query(`DELETE FROM videos WHERE id = $1`, [VNO]);
    await c.query(
      `INSERT INTO videos (id, series, series_no, title, youtube_url, youtube_id, publish_at, state)
       VALUES ($1, 'daily', 913500, '전쟁 덕분에 안 쓰러진 탑? | 오늘의 상식 26.11.24', 'https://youtu.be/r135testvid', 'r135testvid', now() - interval '1 day', 'uploaded')`,
      [VNO],
    );
    await c.query(
      `INSERT INTO video_questions (video_id, position, question_id, answer_text, t_question)
       SELECT $1, row_number() OVER (ORDER BY q.id), q.id, q.display_answer, 1.5
         FROM questions q WHERE q.status = 'approved' AND q.is_active AND q.question_type = 'short_answer'
           AND q.id NOT IN (SELECT question_id FROM video_questions WHERE question_id IS NOT NULL)`,
      [VNO],
    );
  });
  const ansOf = async (text) =>
    withPg(async (c) => (await c.query(`SELECT qa.answer_text FROM question_answers qa JOIN questions q ON q.id = qa.question_id WHERE q.question_text = $1 ORDER BY qa.is_primary DESC, qa.id LIMIT 1`, [text])).rows[0]?.answer_text ?? '');

  const a1Rows = [];
  let longestCat = '미디어와 콘텐츠';
  try {
    longestCat = await withPg(async (c) => (await c.query(`SELECT name FROM categories WHERE parent_id IS NULL ORDER BY char_length(name) DESC, name LIMIT 1`)).rows[0]?.name ?? longestCat);
  } catch {
    /* 표가 다르면 브리프의 예(가장 긴 분야 이름) */
  }
  try {
    if (part === 'photos' || part === 'all') {
      // ══ 혼자 하기(사진 1 · 2 · 4 · 5 · 6 · 7) ══
      const S = await newPage(browser, 'r135-solo', true);
      await touchDevice(S, 1280, 720, false);
      await signUp(S, 'r135s', `혼자검사열자닉${short.slice(0, 1)}`.slice(0, 10));
      const pairs = [];
      for (const sz of sizes) {
        await touchDevice(S, sz.w, sz.h, !sz.pc);
        await S.goto(`${BASE}/`);
        await S.waitFor("document.querySelector('[data-gb-solo]') !== null", 8000);
        await setTheme(S, 'pastel');
        await sleep(400);
        await realClick(S, '[data-gb-solo]');
        await S.waitFor("document.querySelector('[data-solo-start]') !== null", 8000);
        await sleep(400);
        // p01 — 혼자 하기에서 연 안내 창
        const via = await clickFirst(S, ['[data-solo-help]', '[data-info-open]']);
        if (via) {
          await S.waitFor(`[...document.querySelectorAll(${JSON.stringify(POPS)})].some((e) => e.getClientRects().length > 0)`, 3000);
          const tab = await S.evaluate("(document.querySelector('.info-tab.on, .info-tab.active')?.innerText ?? document.querySelector('.sheet-frame .pop-title')?.innerText ?? '').trim()");
          await take(S, 'p01', `혼자 하기 · 안내 창(열린 탭 ${tab})`, sz);
          // I-2: 탭을 고르지 않고 열면 혼자 · 시작 화면의 포인트 "더 보기" 링크는 포인트 탭 그대로(브리프)
          const want = via === '[data-solo-help]' ? /혼자/ : /포인트/;
          record(`★★★ R135 I-2 혼자 하기에서 연 안내 = ${via === '[data-solo-help]' ? '혼자' : '포인트("더 보기" 링크)'} 탭 ${sz.n}`, want.test(tab), tab);
          // 탭 넷이 한 줄 · 같은 폭(I-1)
          const tabs = JSON.parse(await S.evaluate("JSON.stringify([...document.querySelectorAll('.info-tabs .info-tab')].map((t) => { const r = t.getBoundingClientRect(); return { w: Math.round(r.width), t: Math.round(r.top), txt: t.innerText.trim() }; }))"));
          record(`★★★ R135 I-1 안내 탭 한 줄 · 같은 폭 · 아이콘 없음 ${sz.n}`, tabs.length >= 4 && new Set(tabs.map((t) => t.t)).size === 1 && Math.max(...tabs.map((t) => t.w)) - Math.min(...tabs.map((t) => t.w)) <= 1, JSON.stringify(tabs));
          await closeAll(S);
        } else record(`★★★ R135 — p01 안내 여는 단추 ${sz.n}`, false, '없음');
        await realClick(S, '[data-solo-start]');
        // p02 — 문제(기출 딱지 · 분야 · 난이도)
        const okQ = await S.waitFor("document.querySelector('[data-solo-q]')?.dataset.soloPhase === 'question' && document.querySelector('[data-solo] .q-text') !== null", 15000);
        if (!okQ) {
          record(`★★★ R135 — 혼자 하기 문제 안 뜸 ${sz.n}`, false, '');
          continue;
        }
        await sleep(300);
        await take(S, 'p02', '혼자 하기 · 문제(기출)', sz);
        const a1s = JSON.parse(await S.evaluate(A1_JS(longestCat, '100번째')));
        a1Rows.push({ where: '혼자 하기', size: `${sz.w}×${sz.h}`, cat: longestCat, ...a1s });
        record(`★★★ R135 A-1 위 줄 가장 긴 조합(100번째 · ${longestCat} · 점 · 기출 · 40초) — 혼자 하기 ${sz.n}`, Boolean(a1s?.fits), JSON.stringify(a1s));
        // p04 — 맞히고 해설(곧 넘어가요)
        const text = await S.evaluate("document.querySelector('[data-solo] .q-text')?.dataset.text ?? ''");
        await S.setInput('[data-solo-input]', await ansOf(text));
        await S.key('Enter');
        await S.waitFor("document.querySelector('[data-solo-reveal]') !== null", 6000);
        await sleep(500);
        const m4 = await take(S, 'p04', '혼자 하기 · 해설(곧 넘어가요)', sz);
        const before = JSON.parse(await S.evaluate(RECT_JS(['[data-solo-pause]', '[data-solo-next-btn]'])));
        // p05 — 멈춤
        if (await has(S, '[data-solo-pause]')) {
          await realClick(S, '[data-solo-pause]');
          await S.waitFor("document.querySelector('[data-solo-paused]') !== null", 4000);
          await sleep(300);
          await take(S, 'p05', '혼자 하기 · 멈춤', sz);
          const after = JSON.parse(await S.evaluate(RECT_JS(['[data-solo-paused-quit]', '[data-solo-resume]'])));
          // M-7 왼쪽 단추 · 오른쪽 단추가 같은 자리(±1)
          const same = (a, b) => a && b && Math.abs(a.x - b.x) <= 1 && Math.abs(a.y - b.y) <= 1 && Math.abs(a.h - b.h) <= 1;
          const ok7 = same(before[0], after[0]) && same(before[1], after[1]);
          pairs.push({ what: '혼자 하기 해설 ↔ 멈춤', size: sz.n, ok: ok7, detail: JSON.stringify({ before, after }) });
          record(`★★★ R135 M-7 혼자 하기 해설 ↔ 멈춤 단추 같은 자리 ${sz.n}`, ok7, JSON.stringify({ before, after }));
          // p07 — [다시하기] 확인 창
          if (await clickFirst(S, ['[data-solo-paused-quit]'])) {
            await S.waitFor(`[...document.querySelectorAll('.confirm-modal')].some((e) => e.getClientRects().length > 0)`, 3000);
            await take(S, 'p07', '혼자 하기 · 다시하기 확인 창', sz);
            await closeAll(S);
          }
          await realClick(S, '[data-solo-resume]');
        }
        void m4;
        // p06 — 끝 화면(틀린 문제 셋 — 시간이 다 가게 둔다 · 목숨 3)
        const end = await S.waitFor("document.querySelector('[data-solo=\"end\"]') !== null", 70000);
        if (!end) {
          record(`★★★ R135 — 혼자 하기 끝 화면 안 뜸 ${sz.n}`, false, '');
          continue;
        }
        await sleep(1200);
        await closeAll(S);
        await S.evaluate("document.querySelector('[data-solo-promo]')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))");
        await sleep(300);
        await take(S, 'p06', '혼자 하기 · 끝(틀린 문제)', sz);
        // C-2 포인트 내역 창
        if (await clickFirst(S, ['[data-solo-pts-open]'])) {
          await sleep(300);
          await take(S, 'p06b', '혼자 하기 · 끝 · 포인트 내역 창', sz);
          await closeAll(S);
        }
      }
      S.close();

      // ══ 같이 하기 방(사진 8 ~ 15 · 17) — 방장 P(30자 제목) + 손님 봇(10자 닉네임 · 정답을 맞힌다) ══
      const P = await newPage(browser, 'r135-room', true);
      await touchDevice(P, 1280, 720, false);
      await signUp(P, 'r135h', '방장열글자닉네임검사');
      await P.waitFor("document.querySelector('[data-gb-home]') !== null", 8000);
      await sleep(400);
      await realClick(P, '.gb-make');
      await P.waitFor("document.querySelector('[data-gb-title]') !== null", 5000);
      await realType(P, '[data-gb-title]', '대기 화면 검사 방 제목이 아주 길게 서른 글자까지 가요');
      await realClick(P, '.modal .gb-wide');
      await P.waitFor("location.pathname.startsWith('/r/') && document.querySelector('.stage') !== null", 10000);
      const code = await P.evaluate("location.pathname.split('/')[2]");
      const { io: ioc } = await import('socket.io-client');
      const gb = await botLogin(BASE, `${ACCOUNT_PREFIX}_r135g`.toLowerCase(), '손님열글자닉네임검사');
      const g = ioc(BASE, { transports: ['websocket'], extraHeaders: { cookie: gb.cookie }, reconnection: false });
      await new Promise((r) => g.once('connect', r));
      await sleep(600);
      g.emit('room.join', { roomId: code });
      await sleep(800);
      // 분야 일부만(한국 · 미디어와 콘텐츠 빼고) — PC 크기에서 설정 창
      const stateOf = () => P.evaluate("document.querySelector('.room')?.dataset.state ?? ''");
      const roomUrl = `${BASE}/r/${code}`;
      const toRoom = async () => {
        await P.goto(roomUrl);
        await P.waitFor("document.querySelector('.stage') !== null", 10000);
        await setTheme(P, 'pastel');
        await sleep(600);
      };
      const openMenu = async () => clickFirst(P, ['#menu-btn', '[data-gear-btn]']);
      for (const sz of sizes) {
        await touchDevice(P, sz.w, sz.h, !sz.pc);
        await toRoom();
        await take(P, 'p08', '방 대기 · 방장', sz);
        // p09 — 방 설정 창(자세히 / 요약 칸)
        if (await clickFirst(P, ['[data-sum="topics"]', '[data-set-more]', '.set-more', '[data-topic-open]'])) {
          await sleep(300);
          await take(P, 'p09', '방 설정 창', sz);
          await closeAll(P);
        } else record(`★★★ R135 — p09 방 설정 창 여는 칸 ${sz.n}`, false, '없음');
        // p12 — 참여자 창(휴대폰)
        if (!sz.pc && (await clickFirst(P, ['#people-btn']))) {
          await sleep(300);
          await take(P, 'p12', '참여자 창(방장)', sz);
          await closeAll(P);
        }
        // p15 — ☰ → 안내
        if (await openMenu()) {
          await sleep(300);
          if (await clickFirst(P, ['[data-menu="info"]', '[data-gear-tab="info"]'])) {
            await sleep(300);
            const tab = await P.evaluate("(document.querySelector('.info-tab.on, .info-tab.active')?.innerText ?? '').trim()");
            await take(P, 'p15', `방 · 안내 창(열린 탭 ${tab})`, sz);
            record(`★★★ R135 I-2 방에서 연 안내 = 같이 하기 탭 ${sz.n}`, /같이|놀이/.test(tab), tab);
          }
          await closeAll(P);
        }
        // p17 — ☰ → 나가기 확인 창
        if (!sz.pc && (await openMenu())) {
          await sleep(300);
          if (await clickFirst(P, ['[data-menu="leave"]'])) {
            await sleep(300);
            await take(P, 'p17', '방 나가기 확인 창', sz);
          }
          await closeAll(P);
        } else if (sz.pc && (await clickFirst(P, ['.room-tools [aria-label="나가기"]']))) {
          await sleep(300);
          await take(P, 'p17', '방 나가기 확인 창', sz);
          await closeAll(P);
        }
      }
      // 판(사진 10 · 13 · 14) — 문제 수 = 크기 수 · 문제마다 크기 하나
      await touchDevice(P, 1280, 720, false);
      await toRoom();
      await P.setInput('.settings .count-input:not(.mg-rounds-input)', String(Math.max(5, sizes.length)));
      await sleep(700);
      await realClick(P, '[data-start-btn]');
      for (const sz of sizes) {
        const ok = await P.waitFor("document.querySelector('.room')?.dataset.state === 'QUESTION_ACTIVE' && document.querySelector('.q-text') !== null", 30000);
        if (!ok) {
          record(`★★★ R135 — 판 문제 안 뜸 ${sz.n}`, false, await stateOf());
          break;
        }
        await touchDevice(P, sz.w, sz.h, !sz.pc);
        await sleep(500);
        await take(P, 'p10', '같이 하기 · 문제 중(방장)', sz);
        // A-1 가장 긴 조합
        const a1 = JSON.parse(await P.evaluate(A1_JS(longestCat, '100 / 200')));
        a1Rows.push({ where: '같이 하기', size: `${sz.w}×${sz.h}`, cat: longestCat, ...a1 });
        record(`★★★ R135 A-1 위 줄 가장 긴 조합(100 / 200 · ${longestCat} · 점 · 기출 · 40초) 한 줄 · 줄어드는 칸 없음 — 같이 하기 ${sz.n}`, Boolean(a1?.fits), JSON.stringify(a1));
        const qRect = JSON.parse(await P.evaluate(RECT_JS(['[data-host-next]', '.action-bar', '.q-foot'])));
        const qFit = await P.evaluate("[...document.querySelector('.room')?.classList ?? []].filter((c) => c.startsWith('fit-')).join(',')");
        // p14 — ☰ → 제보(문제 제보)
        if (await openMenu()) {
          await sleep(250);
          if (await clickFirst(P, ['.sheet [data-menu-report]', '[data-gear-tab="report"]'])) {
            await sleep(300);
            await clickFirst(P, ['[data-report-pick="question"]', '[data-report-pick="general"]']);
            await sleep(400);
            await take(P, 'p14', '제보 창(판 중)', sz);
          }
          await closeAll(P);
        }
        // p13 — 손님이 맞힘 → 정답 공개
        const text = await P.evaluate("document.querySelector('.q-text')?.dataset.text ?? ''");
        const epoch = Number(await P.evaluate("document.querySelector('.room')?.dataset.epoch ?? 0"));
        g.emit('chat.send', { text: await ansOf(text), epoch });
        const r = await P.waitFor("document.querySelector('.room')?.dataset.state === 'QUESTION_RESOLVED'", 12000);
        if (r) {
          await sleep(600);
          await take(P, 'p13', '같이 하기 · 정답 공개(방장)', sz);
          const rRect = JSON.parse(await P.evaluate(RECT_JS(['[data-host-next]', '.action-bar', '.q-foot'])));
          // H-2: 아래 줄 = 카드의 마지막 줄 · 두 상태에서 같은 높이 · 같은 가로 자리(카드는 정답 공개 때 길어지니 세로 좌표가 아니라 "카드 안 맨 아래"로 잰다)
          //   같은 맞춤 단계(fit-tight · fit-snug)일 때만 높이를 견준다(맞춤은 덩어리 간격을 함께 줄인다)
          const lastRow = await P.evaluate("(() => { const c = document.querySelector('.question-card'); const f = c?.querySelector(':scope > .q-foot'); const kids = c ? [...c.children].filter((k) => k.getClientRects().length && getComputedStyle(k).position !== 'absolute') : []; return f && kids[kids.length - 1] === f; })()");
          const fitR = await P.evaluate("[...document.querySelector('.room')?.classList ?? []].filter((c) => c.startsWith('fit-')).join(',')");
          // 허락(중간 7): 낮은 휴대폰 맞춤(fit-snug)에서는 정답 공개 줄(글만)이 40 을 잡지 않는다 → 높이는 맞춤이 없을 때만 견준다 ·
          //   마지막 맞춤(squeeze2)에서는 그 줄을 뺀다(스크롤보다 낫다) → 그때는 "넘침 없음"으로 본다
          const sq2 = await P.evaluate("document.querySelector('.room')?.classList.contains('squeeze2') ?? false");
          const sameH = qRect[2] && rRect[2] && (qFit !== fitR || fitR.includes('fit-snug') || Math.abs(qRect[2].h - rRect[2].h) <= 1) && Math.abs(qRect[2].x - rRect[2].x) <= 4 && Math.abs(qRect[2].w - rRect[2].w) <= 8;
          const noScroll = await P.evaluate('document.documentElement.scrollHeight <= innerHeight');
          const ok = sq2 ? !rRect[2] && noScroll : Boolean(sameH && lastRow);
          record(`★★ R135 M-7 문제 중 ↔ 정답 공개 아래 줄 같은 자리 · 같은 높이 ${sz.n}${sq2 ? '(마지막 맞춤 — 줄 뺌 허락)' : ''}`, ok, JSON.stringify({ qRect, rRect, lastRow, qFit, fitR, sq2, noScroll }));
        }
        await touchDevice(P, 1280, 720, false);
      }
      g.close();
      P.close();

      // ══ 첫 화면 ☰ → 방 코드(사진 16) ══
      const H = await newPage(browser, 'r135-home', true);
      await touchDevice(H, 1280, 720, false);
      await signUp(H, 'r135o', `첫화면${short}`);
      for (const sz of sizes) {
        await touchDevice(H, sz.w, sz.h, !sz.pc);
        await H.goto(`${BASE}/`);
        await H.waitFor("document.querySelector('[data-gb-home]') !== null", 8000);
        await setTheme(H, 'pastel');
        await sleep(400);
        await realClick(H, '#gb-menu-btn');
        await sleep(300);
        if (await clickFirst(H, ['[data-menu="code"]'])) {
          await sleep(300);
          await take(H, 'p16', '방 코드 입장 창', sz);
          await closeAll(H);
        }
      }
      H.close();
      // 표
      const dir = path.join(ROOT, 'tmp', 'r135');
      mkdirSync(dir, { recursive: true });
      const lines = ['| 사진 | 화면 · 상태 | 크기 | M FAIL 수 | 걸린 것 |', '|---|---|---|---|---|'];
      for (const t of table) lines.push(`| ${t.no} | ${t.label} | ${t.size} | ${t.n} | ${t.bad.join('<br>').replace(/\|/g, '/') || '-'} |`);
      lines.push('', '| 자리 고정(M-7) | 크기 | 판정 | 값 |', '|---|---|---|---|');
      for (const p of pairs) lines.push(`| ${p.what} | ${p.size} | ${p.ok ? 'OK' : 'FAIL'} | ${p.detail} |`);
      lines.push('', '| A-1 가장 긴 조합 | 크기 | 분야 | 필요 폭 | 있는 폭 | 한 줄 | 줄어든 칸 |', '|---|---|---|---|---|---|---|');
      for (const a of a1Rows) lines.push(`| ${a.where} | ${a.size} | ${a.cat} | ${a.need} | ${a.have} | ${a.fits ? 'OK' : 'FAIL'} | ${(a.shrunk ?? []).join(',') || '-'} |`);
      writeFileSync(path.join(dir, `photos-${TAG}.md`), lines.join('\n') + '\n');
      console.log(`  ★ R135 표 → tmp/r135/photos-${TAG}.md (${table.length}줄 · FAIL ${table.filter((t) => t.n > 0).length})`);
    }

    if (part === 'motion' || part === 'all') {
      // ══ F-7 창 움직임 · F-2 자판 · M-7 복사 전후 · M-11b PC ↔ 휴대폰 같은 부품 ══
      const P = await newPage(browser, 'r135-motion', true);
      await touchDevice(P, 1280, 720, false);
      await signUp(P, 'r135m', `움직임${short}`);
      await P.waitFor("document.querySelector('[data-gb-home]') !== null", 8000);
      await sleep(400);
      await realClick(P, '.gb-make');
      await P.waitFor("document.querySelector('[data-gb-title]') !== null", 5000);
      await realType(P, '[data-gb-title]', '움직임 검사 방');
      await realClick(P, '.modal .gb-wide');
      await P.waitFor("location.pathname.startsWith('/r/') && document.querySelector('.stage') !== null", 10000);
      const roomUrl = await P.evaluate('location.href');
      const WIN = "[...document.querySelectorAll('.modal, .sheet-frame')].filter((w) => w.getClientRects().length && !w.closest('.r135-ghost'))";
      const winInfo = () => P.evaluate(`JSON.stringify(${WIN}.map((w) => { const cs = getComputedStyle(w); return { el: w.className.split(' ').slice(0, 3).join('.'), anim: cs.animationName, dur: cs.animationDuration, ease: cs.animationTimingFunction }; }))`).then(JSON.parse);
      const ghostInfo = () => P.evaluate("JSON.stringify([...document.querySelectorAll('.r135-ghost')].map((g) => { const cs = getComputedStyle(g); return { anim: cs.animationName, dur: cs.animationDuration, ease: cs.animationTimingFunction, pe: cs.pointerEvents }; }))").then(JSON.parse);
      const motionRows = [];
      for (const sz of [R135_SIZES[0], R135_SIZES[3]]) {
        await touchDevice(P, sz.w, sz.h, !sz.pc);
        await P.goto(roomUrl);
        await P.waitFor("document.querySelector('.stage') !== null", 10000);
        await sleep(600);
        const opener = sz.pc ? '[data-gear-btn]' : '#menu-btn';
        // 열림 — 이름 · 속도 · 곡선
        await realClick(P, opener);
        await sleep(60);
        const open = await winInfo();
        await sleep(400);
        // 닫힘 — ✕ 를 진짜로 누른 직후 그림자의 움직임
        // (realClick 은 누른 뒤 250ms 쉬어 0.22s 움직임이 이미 끝난다 → 여기서는 진짜 누름만 보내고 40ms 뒤에 본다)
        const cxy = JSON.parse(await P.evaluate("(() => { const b = document.querySelector('.sheet-frame .sheet-close'); const r = b.getBoundingClientRect(); return JSON.stringify({ x: r.left + r.width / 2, y: r.top + r.height / 2 }); })()"));
        for (const type of ['mousePressed', 'mouseReleased']) await P.send('Input.dispatchMouseEvent', { type, x: cxy.x, y: cxy.y, button: 'left', clickCount: 1 });
        await sleep(40);
        const close = await ghostInfo();
        const decided = await P.evaluate('JSON.stringify(window.__qwWinMotion ?? null)');
        if (!close.length) console.log(`  · 닫힘 판단 ${sz.n}: ${decided}`);
        await sleep(500);
        const leftover = await P.evaluate("document.querySelectorAll('.r135-ghost, .r135-ghost-back').length");
        const wantOpen = sz.pc ? 'pop-in' : 'sheet-up';
        const wantClose = sz.pc ? 'win-pop-out' : 'sheet-down';
        const okOpen = open.length > 0 && open.every((o) => o.anim === wantOpen && o.dur === R135_SPEC.winDur);
        const okClose = close.length > 0 && close.every((c) => c.anim === wantClose && c.dur === R135_SPEC.winDur && c.pe === 'none') && leftover === 0;
        motionRows.push({ size: sz.n, open, close, leftover });
        record(`★★★ R135 M-6b 창 열림 = ${wantOpen} ${R135_SPEC.winDur} — ${sz.n}`, okOpen, JSON.stringify(open));
        record(`★★★ R135 M-6b 창 닫힘 = ${wantClose} ${R135_SPEC.winDur} · 누름 통과 · 끝나면 지움 — ${sz.n}`, okClose, JSON.stringify({ close, leftover }));
        // 빠르게 열고 닫기 다섯 번(진짜 클릭) → 마지막 열기가 씹히지 않고 · 남은 그림자 없음
        for (let i = 0; i < 5; i += 1) {
          await realClick(P, opener);
          await sleep(30);
          await realClick(P, '.sheet-frame .sheet-close').catch(() => undefined);
          await sleep(30);
        }
        await sleep(500);
        await realClick(P, opener);
        await sleep(350);
        const openNow = (await winInfo()).length;
        await press(P, 'Escape');
        await sleep(500);
        const ghosts = await P.evaluate("document.querySelectorAll('.r135-ghost, .r135-ghost-back').length");
        record(`★★ R135 F-7 빠르게 열고 닫기 5번 → 다시 열림 · 그림자 남지 않음 — ${sz.n}`, openNow === 1 && ghosts === 0, JSON.stringify({ openNow, ghosts }));
      }
      // F-2 — 자판 흉내(휴대폰): 방 코드 창 · 제보 창이 자판 바로 위 · 입력 칸 · 주 단추가 가리지 않음
      await touchDevice(P, 360, 640, true);
      await P.goto(roomUrl);
      await P.waitFor("document.querySelector('.stage') !== null", 10000);
      await sleep(500);
      const KB = 300;
      const fakeKb = (on) => P.evaluate(`(() => { const vv = window.visualViewport; Object.defineProperty(vv, 'height', { configurable: true, get: () => innerHeight - ${on ? KB : 0} }); vv.dispatchEvent(new Event('resize')); return getComputedStyle(document.documentElement).getPropertyValue('--kb'); })()`);
      await realClick(P, '#menu-btn');
      await sleep(300);
      await realClick(P, '.sheet [data-menu-report]');
      await sleep(400);
      await clickFirst(P, ['[data-report-pick="general"]']);
      await sleep(400);
      const kbv = await fakeKb(true);
      await sleep(300);
      const kbm = JSON.parse(await P.evaluate(`JSON.stringify((() => { const w = ${WIN}[0]; if (!w) return null; const r = w.getBoundingClientRect(); const ta = w.querySelector('textarea, input'); const go = [...w.querySelectorAll('button.primary')].pop(); return { bottom: Math.round(r.bottom), ih: innerHeight, input: ta ? Math.round(ta.getBoundingClientRect().bottom) : null, go: go ? Math.round(go.getBoundingClientRect().bottom) : null }; })())`));
      const kbOk = kbm && Math.abs(kbm.bottom - (kbm.ih - KB)) <= 2 && (kbm.input ?? 0) <= kbm.ih - KB && (kbm.go ?? 0) <= kbm.ih - KB;
      record(`★★★ R135 F-2 자판 위에 붙음(자판 ${KB}px 흉내 · --kb ${kbv.trim()}) — 제보 창 · 글 칸 · [보내기]가 자판 위`, Boolean(kbOk), JSON.stringify(kbm));
      if (shots) await snap(P, `f2-keyboard-${TAG}-360x640`);
      await fakeKb(false);
      await press(P, 'Escape');
      await sleep(400);
      // M-7 — 초대 [코드 복사] 전 · 후 두 단추 자리(±1)
      for (const sz of [R135_SIZES[0], R135_SIZES[3]]) {
        await touchDevice(P, sz.w, sz.h, !sz.pc);
        await P.goto(roomUrl);
        await P.waitFor("document.querySelector('.stage') !== null", 10000);
        await sleep(500);
        if (sz.pc) await realClick(P, '#invite-btn');
        else {
          await realClick(P, '#menu-btn');
          await sleep(300);
          await realClick(P, '[data-menu="invite"]');
        }
        await sleep(400);
        const rects = () => P.evaluate("JSON.stringify([...document.querySelectorAll('.invite-actions > button')].map((b) => { const r = b.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; }))").then(JSON.parse);
        const b0 = await rects();
        await realClick(P, '.invite-actions > button:first-child');
        await sleep(250);
        const b1 = await rects();
        const same = b0.length === 2 && b1.length === 2 && b0.every((r, i) => r.every((v, j) => Math.abs(v - b1[i][j]) <= 1));
        record(`★★★ R135 M-7 초대 [코드 복사] → "복사됨" 동안 두 단추 자리 그대로 — ${sz.n}`, same, JSON.stringify({ b0, b1 }));
        await press(P, 'Escape');
        await sleep(300);
      }
      // M-11b — PC ↔ 휴대폰 같은 부품 · 같은 차례(방 설정 창 · 방 관리 줄)
      const orderOf = async (sz, open, root) => {
        await touchDevice(P, sz.w, sz.h, !sz.pc);
        await P.goto(roomUrl);
        await P.waitFor("document.querySelector('.stage') !== null", 10000);
        await sleep(500);
        await open(sz);
        await sleep(400);
        const o = await P.evaluate(`JSON.stringify([...document.querySelectorAll(${JSON.stringify(root)})].filter((e) => e.getClientRects().length).map((e) => (e.querySelector('.set-label, .manage-name')?.innerText ?? e.innerText).trim().split('\\n')[0]))`).then(JSON.parse);
        await press(P, 'Escape');
        await sleep(300);
        return o;
      };
      const openSet = async () => realClick(P, '[data-sum]');
      const openManage = async (sz) => {
        if (sz.pc) {
          await realClick(P, '[data-gear-btn]');
          await sleep(300);
          await realClick(P, '[data-gear-tab="manage"]');
        } else await realClick(P, '#menu-btn');
      };
      for (const [name, open, root] of [['방 설정 창', openSet, '.set-sheet .set-row'], ['방 관리 줄', openManage, '[data-manage]']]) {
        const pc = await orderOf(R135_SIZES[3], open, root);
        const mo = await orderOf(R135_SIZES[0], open, root);
        record(`★★★ R135 M-11b PC ↔ 휴대폰 같은 줄 · 같은 차례 — ${name}`, pc.length > 0 && JSON.stringify(pc) === JSON.stringify(mo), JSON.stringify({ pc, mo }));
      }
      const dir = path.join(ROOT, 'tmp', 'r135');
      mkdirSync(dir, { recursive: true });
      writeFileSync(path.join(dir, `motion-${TAG}.json`), JSON.stringify(motionRows, null, 1));
      P.close();
    }
  } finally {
    await withPg(async (c) => {
      await c.query(`DELETE FROM video_questions WHERE video_id = $1`, [VNO]);
      await c.query(`DELETE FROM videos WHERE id = $1`, [VNO]);
    });
  }
}
