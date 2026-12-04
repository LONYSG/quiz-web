// 캐치마인드 샘플 페이지 생성기 — 출력: docs/design/samples-1204/catch.html (정적 HTML · CSS · SVG)
import { writeFileSync } from 'node:fs';
const OUT = process.argv[2];

const COL = { 유자: '#e8526c', 모찌: '#18b26b', 하루: '#ff9f1c', 곰돌이: '#3b6fd8', 도리: '#9b59b6', 감자: '#16a2b8', 콩이: '#8d82a8' };
const ic = (n, c = '') => `<svg class="ic ${c}"><use href="#${n}"/></svg>`;
const nm = (n) => `<b style="color:${COL[n]}">${n}</b>`;
const av = (n, c = '') => `<span class="av ${c}" style="background:${COL[n]}">${n[0]}</span>`;

// ── 그림(손그림 흉내 · 색은 지금 그림판의 네 색) ─────────────────────────
const S = (inner) => `<svg viewBox="0 0 100 100" fill="none" stroke="#111" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
const D = {
  bat: `<path d="M20 79l7 8"/><path d="M23 83 L71 30 Q80 19 74 13 Q68 8 58 17 L16.5 75.5"/><path d="M33 62l6 6M37 58l6 6"/><circle cx="77" cy="68" r="9"/><path d="M71 62q6 5 3 13M83 62q-6 5-3 13" stroke="#e5383b" stroke-width="1.6"/>`,
  batHalf: `<path d="M20 79l7 8"/><path d="M23 83 L71 30 Q80 19 74 13 Q68 8 58 17 L16.5 75.5"/>`,
  melon: `<path d="M14 42 Q50 104 86 42 Z" stroke="#16a34a" stroke-width="4"/><path d="M24 46 Q50 88 76 46 Z" fill="#e5383b" stroke="none"/><path d="M40 55v3M50 62v3M60 55v3M50 50v3" stroke-width="2.6"/>`,
  umb: `<path d="M12 52 Q50 4 88 52 Q76 44 63 52 Q50 44 37 52 Q24 44 12 52Z" stroke="#2563eb" stroke-width="2.6"/><path d="M50 48V82q0 9-9 6"/>`,
  glass: `<circle cx="30" cy="52" r="15"/><circle cx="70" cy="52" r="15"/><path d="M45 50q5-5 10 0M15 48l-8-8M85 48l8-8"/>`,
  pizza: `<path d="M50 88 L18 22 Q50 8 82 22 Z" stroke="#e5383b"/><path d="M22 30 Q50 18 78 30"/><circle cx="42" cy="40" r="5" fill="#e5383b" stroke="none"/><circle cx="58" cy="50" r="5" fill="#e5383b" stroke="none"/><circle cx="49" cy="66" r="4" fill="#16a34a" stroke="none"/>`,
  cat: `<path d="M24 40 L20 14 L40 28 Q50 24 60 28 L80 14 L76 40 Q84 62 66 76 Q50 86 34 76 Q16 62 24 40Z"/><path d="M38 48v4M62 48v4M46 60q4 4 8 0M8 54l18 3M8 66l18-3M92 54l-18 3M92 66l-18-3"/>`,
  cactus: `<path d="M42 88V26q0-10 8-10t8 10v62" stroke="#16a34a" stroke-width="3"/><path d="M42 60H32q-8 0-8-8V42M58 52h10q8 0 8-8V36" stroke="#16a34a" stroke-width="3"/><path d="M30 88h40"/>`,
  rocket: `<path d="M50 8 Q70 30 64 66 H36 Q30 30 50 8Z"/><circle cx="50" cy="36" r="7" stroke="#2563eb"/><path d="M36 54 L22 72 L36 68M64 54 L78 72 L64 68"/><path d="M44 70 L50 90 L56 70" stroke="#e5383b"/>`,
  fish: `<path d="M14 50 Q40 20 70 50 Q40 80 14 50Z" stroke="#2563eb"/><path d="M70 50 L90 32 V68Z" stroke="#2563eb"/><circle cx="30" cy="46" r="2.5" fill="#111"/><path d="M44 40q6 10 0 20"/>`,
  snow: `<circle cx="50" cy="30" r="15"/><circle cx="50" cy="66" r="22"/><path d="M44 27v2M56 27v2M50 60v2M50 70v2M34 56 L18 44M66 56 L82 44"/><path d="M48 34h6" stroke="#e5383b" stroke-width="3"/>`,
};
const art = (k) => S(D[k]);

// ── 공용 부품 ──────────────────────────────────────────────────
const bar = (w = 86) => `<div class="gbar"><i style="width:${w}%"></i></div>`;
const dots = (on = 3) => `<span class="nd">${[0, 1, 2, 3, 4].map((i) => `<i class="${i < on ? '' : 'off'}"></i>`).join('')}</span>`;
const tl = (icon, cls = '') => `<span class="tl ${cls}">${ic(icon)}</span>`;
const colBtn = (c = '#e5383b') => `<span class="tl colb">${ic('palette')}<i class="cur" style="background:${c}"></i></span>`;
const colWide = (c = '#e5383b') => `<span class="colw">${ic('palette')}<span>색</span><span class="sp"></span><i class="sw" style="background:${c}"></i></span>`;
const widths = (on = 1) => `<div class="trow wd">${[4, 7, 10, 14, 18].map((w, i) => `<span class="tl ${i === on ? 'on' : ''}"><i style="width:${w}px;height:${w}px"></i></span>`).join('')}</div>`;
/** 다른 제시어 단추 — state: free | p3 | p4 | short */
const rr = (state = 'free', kind = 'pc') => {
  const cost = { free: '무료', p3: '3P', p4: '4P', short: '5P' }[state];
  const cls = state === 'short' ? 'rr off' : 'rr';
  return kind === 'pc'
    ? `<span class="${cls}">${ic('refresh')}다른 제시어<em class="${state === 'free' ? 'free' : ''}">${cost}</em></span>`
    : `<span class="${cls} m">${ic('refresh')}<em class="${state === 'free' ? 'free' : ''}">${cost}</em></span>`;
};
const warn = (t) => `<span class="warnline">${ic('alert')}${t}</span>`;
const hintGive = (done = ['topic'], m = false) =>
  `<div class="hz ${m ? 'm' : ''}">${ic('bulb')}<b class="hzl">힌트 주기</b>${[['length', '글자 수', '5글자'], ['initial', '초성', 'ㅇㄱㅂㅁㅇ'], ['topic', '주제', '사물']]
    .map(([k, l, v]) => (done.includes(k) ? `<span class="hb done">${ic('check')}${m ? l : `${l} ${v}`}</span>` : `<span class="hb">${l}</span>`))
    .join('')}</div>`;
/** 맞히는 사람 힌트 띠 — slots: 글자 배열(빈칸 '') 또는 null(아직 없음) · topic: 글자 또는 null */
const hintView = (slots, topic, m = false, fresh = false, hideNone = false) =>
  `<div class="hz view ${m ? 'm' : ''}">${ic('bulb')}<b class="hzl">힌트</b>${slots ? `<span class="slots">${slots.map((s) => `<i>${s}</i>`).join('')}</span>` : hideNone ? '' : `<span class="hnone">글자 수 ?</span>`}${topic ? `<span class="hchip">주제 <b>${topic}</b>${fresh ? '<u>새 힌트</u>' : ''}</span>` : hideNone ? '' : `<span class="hnone">주제 ?</span>`}</div>`;
const cv = (size, inner, over = '', cls = '') => `<div class="cv ${cls}" style="width:${size}px;height:${size}px">${inner}${over}</div>`;
/** 새 채팅 말풍선 — 최대 4줄 · 한 줄 4초 뒤 페이드아웃(맨 위 = 가장 오래된 줄이 먼저 흐려짐) · top: 그리는 사람용(위쪽 · 손길 통과) */
const bubbles = (lines, { fade = 0, top = false } = {}) => `<div class="bubs ${top ? 'top' : ''}">${lines.map(([n, t], i) => `<span class="bub ${i < fade ? 'fading' : ''}">${nm(n)} ${t}</span>`).join('')}</div>`;

// ── PC 틀(1280×720 을 0.6 배로) ─────────────────────────────────
const seat = (n, { score = 0, tag = '', tagc = '', me = false, cur = false, ord = '' } = {}) =>
  `<div class="seat ${me ? 'me' : ''} ${cur ? 'cur' : ''}">${ord ? `<span class="ord">${ord}</span>` : ''}<div class="srow">${av(n)}<b style="color:${COL[n]}">${n}</b></div>${tag ? `<span class="stag ${tagc}">${tag}</span>` : ''}<span class="sc">${score}</span></div>`;
const emptySeat = `<div class="seat empty"></div>`;
const SC = { 유자: 2, 모찌: 1, 하루: 0, 곰돌이: 1, 도리: 0, 감자: 1 };
/** tags: { 이름: {tag, tagc, cur, ord} } · me = 내 이름 */
const seats = (tags = {}, me = '감자', sc = SC, extra = null) => {
  const mk = (n) => seat(n, { score: sc[n], me: n === me, ...(tags[n] || {}) });
  return [
    ['유자', '모찌', '하루', '곰돌이'].map(mk).join(''),
    ['도리', '감자'].map(mk).join('') + (extra ? seat(extra.n, { score: 0, ...extra }) : emptySeat) + emptySeat,
  ];
};
const pchat = (lines, ph = '정답 입력') =>
  `<div class="pchat"><div class="plog">${lines
    .map(([n, t]) => (n === 'sys' ? `<p class="sys">${t}</p>` : n === 'ok' ? `<p class="okl">${t}</p>` : `<p>${av(n, 'xs')}${nm(n)} ${t}</p>`))
    .join('')}</div><div class="pin"><span class="emo">${ic('smile')}</span><span class="inp">${ph}</span><span class="snd">${ic('send')}전송</span></div></div>`;
const CHAT = [['sys', '3번째 그림 시작'], ['모찌', '빗자루?'], ['하루', '젓가락 ㅋㅋ'], ['곰돌이', '골프채'], ['도리', '아 뭐지'], ['모찌', '방망이!']];
const pc = ({ tags = {}, me = '감자', sc = SC, extra = null, main, chat = pchat(CHAT), center = null }) => {
  const [L, R] = seats(tags, me, sc, extra);
  return `<div class="fr"><div class="pcf"><div class="pc">
 <div class="ptop">${ic('pencil', 'pti')}<b>금요일 퀴즈방</b><span class="state">캐치마인드</span><span class="dim s13">6 / 8명</span><span class="sp"></span>${['초대', '친구', '포인트샵', '설정', '나가기'].map((t) => `<span class="pbtn">${t}</span>`).join('')}</div>
 <div class="pgrid ${center ? 'res' : ''}"><div class="pseats">${L}</div>${center ? `<div class="pcenter">${center}</div>` : `<div class="gcard">${main}</div>${chat}`}<div class="pseats">${R}</div></div>
</div></div><div class="flabel">PC 1280×720</div></div>`;
};
const pcHead = (mid, t = '104초') => `<div class="gh"><span class="badge">캐치마인드</span><span class="rnd">3 / 10</span>${mid}<span class="sp"></span><b class="tm">${t}</b></div>`;
const pcSide = ({ color = '#e5383b', colorUi = colWide(color), giveup = true } = {}) => `<div class="side">
 <div class="tgrp"><span class="tlab">도구</span><div class="trow">${tl('pencil', 'on')}${tl('eraser')}${tl('bucket')}${tl('pipette')}</div></div>
 <div class="tgrp"><span class="tlab">색</span>${colorUi}</div>
 <div class="tgrp"><span class="tlab">굵기</span>${widths()}</div>
 <div class="tgrp"><span class="tlab">고치기</span><div class="trow">${tl('undo')}${tl('redo', 'dis')}${tl('trash')}</div></div>
 <span class="sp"></span>${giveup ? `<span class="giveup">${ic('flag')}포기</span>` : ''}</div>`;

// ── 휴대폰 틀 ──────────────────────────────────────────────────
const mTop = `<div class="mtop">${ic('pencil', 'pti')}<b>금요일 퀴즈방</b><span class="sp"></span><span class="rb">${ic('users')}<small>6</small></span><span class="rb">${ic('chat')}</span><span class="rb">${ic('menu')}</span></div>`;
const mDock = (ph = '정답 또는 채팅') => `<div class="mdock"><span class="emo">${ic('smile')}</span><span class="inp">${ph}</span><span class="snd">${ic('send')}전송</span></div>`;
const KB = `<div class="kb"><div class="kr">${'ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔ'.split('').map((k) => `<i>${k}</i>`).join('')}</div><div class="kr in">${'ㅁㄴㅇㄹㅎㅗㅓㅏㅣ'.split('').map((k) => `<i>${k}</i>`).join('')}</div><div class="kr"><i class="w">⇧</i>${'ㅋㅌㅊㅍㅠㅜㅡ'.split('').map((k) => `<i>${k}</i>`).join('')}<i class="w">⌫</i></div><div class="kr"><i class="w">123</i><i class="w">한/영</i><i class="sp"></i><i class="w">.</i><i class="w go">↵</i></div></div>`;
const ph = ({ h = 640, card, dock = mDock(), top = true, kb = false, over = '', label = '' }) =>
  `<div class="fr"><div class="phf" style="height:${h}px">${top ? mTop : ''}<div class="mcard">${card}</div>${dock}${kb ? KB : ''}${over}</div><div class="flabel">${label || (h === 600 ? '휴대폰 360×600 (아이폰 SE)' : '휴대폰 360×640 (갤럭시 S25)')}</div></div>`;
const mHead = (mid, t = '104') => `<div class="mh"><span class="rnd">3/10</span>${mid}<span class="sp"></span>${t.startsWith('<') ? t : `<b class="tm">${t}<small>초</small></b>`}</div>`;
const mTools = (color = '#e5383b', colorUi = colBtn(color)) => `<div class="mt"><span class="tg">${tl('pencil', 'on')}${tl('eraser')}</span><i class="dv"></i><span class="tg">${colorUi}<span class="tl"><i class="wdot"></i></span></span><i class="dv"></i><span class="tg">${tl('undo')}${tl('more')}</span></div>`;

const variant = (id, title, rec, frames, note) => `<div class="var" id="${id.toLowerCase()}"><div class="cap"><b>${id}</b>${title}${rec ? '<span class="rec">추천</span>' : ''}</div><div class="frames">${frames}</div><p class="note">${note}</p></div>`;
const strip = (label, inner, w = 331) => `<div class="fr"><div class="stripf" style="width:${w}px">${inner}</div><div class="flabel">${label}</div></div>`;


// ════════════════════════════════════════════════════════════════
// 최종본(12-05) 부품
// ════════════════════════════════════════════════════════════════
Object.assign(COL, { 보리: '#c2783c' });
Object.assign(D, {
  sun: `<circle cx="50" cy="50" r="17" stroke="#f7871f" stroke-width="3"/><path d="M50 12v12M50 76v12M12 50h12M76 50h12M23 23l9 9M68 68l9 9M77 23l-9 9M32 68l-9 9" stroke="#f7871f"/>`,
  house: `<path d="M16 48 L50 16 L84 48" stroke="#e5383b" stroke-width="3"/><path d="M24 44V84H76V44"/><path d="M43 84V62H57V84"/><path d="M62 52h8v8h-8z" stroke="#2563eb"/>`,
  tree: `<path d="M50 12 Q24 16 26 40 Q12 52 28 62 Q40 72 50 64 Q62 72 74 62 Q88 50 74 40 Q76 14 50 12Z" stroke="#16a34a" stroke-width="3"/><path d="M45 66V88H55V66"/>`,
  heart: `<path d="M50 84 Q10 54 18 30 Q26 12 50 30 Q74 12 82 30 Q90 54 50 84Z" stroke="#e5383b" stroke-width="3"/>`,
  star: `<path d="M50 10 L61 38 L90 40 L67 58 L75 88 L50 71 L25 88 L33 58 L10 40 L39 38Z" stroke="#f7871f" stroke-width="3"/>`,
  apple: `<path d="M50 30 Q28 18 20 44 Q16 70 36 86 Q50 92 64 86 Q84 70 80 44 Q72 18 50 30Z" stroke="#e5383b" stroke-width="3"/><path d="M50 30 Q50 18 58 12"/><path d="M56 20 Q68 12 72 22 Q62 28 56 20Z" stroke="#16a34a"/>`,
  cup: `<path d="M22 30H70V66Q70 82 54 82H38Q22 82 22 66Z"/><path d="M70 40H78Q88 40 88 52Q88 64 78 64H70"/><path d="M36 20q4-6 0-12M50 20q4-6 0-12" stroke="#2563eb"/>`,
  moon: `<path d="M62 12 Q30 20 30 52 Q30 84 64 88 Q40 74 42 50 Q42 26 62 12Z" stroke="#f7871f" stroke-width="3"/><path d="M74 28l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" stroke="#2563eb" stroke-width="1.6"/>`,
  flower: `<circle cx="50" cy="38" r="8" stroke="#f7871f"/><path d="M50 30 Q42 12 50 10 Q58 12 50 30M58 38 Q76 30 78 38 Q76 46 58 38M50 46 Q58 64 50 66 Q42 64 50 46M42 38 Q24 46 22 38 Q24 30 42 38" stroke="#e5383b"/><path d="M50 66V90M50 78 Q62 70 66 78" stroke="#16a34a"/>`,
  car: `<path d="M12 62V50Q12 46 18 46L28 30H66L80 46Q90 46 90 54V62Z" stroke="#2563eb" stroke-width="2.6"/><circle cx="30" cy="66" r="8"/><circle cx="72" cy="66" r="8"/><path d="M34 44L38 36H60L68 44Z"/>`,
});

/** 다른 제시어 단추 — 새로고침 아이콘 + 모서리 값 딱지(자리 고정) · state: free | p3 | p4 | short(모자람) | deny(모자란데 누름) */
const rr2 = (state = 'free', m = false) => {
  const cost = { free: '무료', p3: '3P', p4: '4P', short: '5P', deny: '5P' }[state];
  return `<span class="rr2 ${m ? 'm' : ''} ${state === 'short' ? 'off' : ''} ${state === 'deny' ? 'deny' : ''}">${ic('refresh')}<em class="${state === 'free' ? 'free' : ''}">${cost}</em></span>`;
};
const denyTip = `<span class="denytip">${ic('alert')}포인트 부족</span>`;

/** 머리 줄 — 왼쪽 · 가운데 · 오른쪽 세 칸(가운데는 늘 한가운데) */
const pcHead3 = (L, C, R, t = '104초') =>
  `<div class="gh g3"><div class="gl"><span class="badge">캐치마인드</span><span class="rnd">3 / 10</span>${L}</div><div class="gc">${C}</div><div class="gr">${R}<span class="sp"></span>${t.startsWith('<') ? t : `<b class="tm">${t}</b>`}</div></div>`;
const mHead3 = (C, R = '', t = '104') =>
  `<div class="mh g3"><div class="gl"><span class="rnd">3/10</span></div><div class="gc">${C}</div><div class="gr">${R}<span class="sp"></span>${t.startsWith('<') ? t : `<b class="tm">${t}<small>초</small></b>`}</div></div>`;

/** 힌트 주기 띠 — 같은 폭 단추 셋을 가운데에(따로 붙는 이름표 없음 · 아이콘 자리 고정) */
const give2 = (done = ['topic'], m = false) =>
  `<div class="hz give ${m ? 'm' : ''}">${[['length', '글자 수', '5글자'], ['initial', '초성', 'ㅇㄱㅂㅁㅇ'], ['topic', '주제', '사물']]
    .map(([k, l, v]) => (done.includes(k) ? `<span class="hb done">${ic('check')}<span>${m ? l : `${l} <b>${v}</b>`}</span></span>` : `<span class="hb">${ic('bulb')}<span>${l}</span></span>`))
    .join('')}</div>`;

/** 맞히는 사람 힌트 띠 — 높이 고정 · 내용은 가운데 · kind: none | slots | text */
const view2 = ({ slots = null, topic = null, m = false, fresh = false, small = false, text = null }) => {
  const inner =
    !slots && !topic && !text
      ? `<span class="hnone2">${ic('bulb')}힌트 없음</span>`
      : `${topic ? `<span class="hchip">주제 <b>${topic}</b></span>` : ''}${slots ? `<span class="slots ${small ? 'sm' : ''}">${slots.map((s) => `<i>${s}</i>`).join('')}</span>` : ''}${text ? `<span class="hchip long"><b>${text[0]}</b><span class="el">${text[1]}</span><i class="chev"></i></span>` : ''}`;
  return `<div class="hz view2 ${m ? 'm' : ''}">${inner}${fresh ? '<u class="newdot">새 힌트</u>' : ''}</div>`;
};

/** PC 도구 줄(그림 아래 · 가운데) */
const pcBar = (color = '#e5383b') =>
  `<div class="tbar"><span class="tg">${tl('pencil', 'on')}${tl('eraser')}${tl('bucket')}${tl('pipette')}</span><i class="dv"></i><span class="tg">${colBtn(color)}</span><i class="dv"></i>${widths()}<i class="dv"></i><span class="tg">${tl('undo')}${tl('redo', 'dis')}${tl('trash')}</span></div>`;
const giveupBtn = `<span class="giveup2">${ic('flag')}포기</span>`;
const drawerTags = { 감자: { cur: true, tag: '그리는 중', tagc: 'acc' } };
const kwPc = (w) => `<b class="kw">${w}</b>`;
const pcDrawerA = ({ state = 'free', word = '야구방망이', hints = ['topic'], drawing = art('bat'), over = '', pop = '', tip = '' } = {}) =>
  pc({
    tags: drawerTags,
    chat: pchat(CHAT, '채팅'),
    main: `<div class="hgrp">${pcHead3('<span class="mine">내 차례</span>', `<i class="rrgh"></i>${kwPc(word)}<span class="rrw">${rr2(state)}${tip}</span>`, '', `${giveupBtn}<b class="tm">104초</b>`)}${bar()}</div>${give2(hints)}<div class="gbody ctr">${cv(430, drawing, over)}</div>${pcBar()}${pop}`,
  });
const mDrawer = ({ h = 600, state = 'free', word = '야구방망이', hints = ['topic'], drawing = art('bat'), cvOver = '', cvCls = '', over = '', barW = 86, tip = '', label = '' } = {}) =>
  ph({ h, dock: '', over, label, card: `<div class="hgrp">${mHead3(`<i class="rrgh"></i><b class="kw">${word}</b><span class="rrw">${rr2(state, true)}${tip}</span>`)}${bar(barW)}</div>${give2(hints, true)}${cv(330, drawing, cvOver, cvCls)}${mTools()}` });

// ── F1 그리는 사람 ──────────────────────────────────────────────
const moreSheet = `<div class="back"></div><div class="sheet more"><div class="grab"></div><div class="mgrid">${[['bucket', '채우기'], ['pipette', '색 뽑기'], ['redo', '다시 실행'], ['trash', '모두 지우기']].map(([i, l]) => `<span class="mi">${tl(i)}<small>${l}</small></span>`).join('')}</div><span class="btn white giveupRow">${ic('flag')}이 그림 포기</span></div>`;
const zoomOver = (pct, max = false) => `<span class="zchip">${pct}%${max ? '<small>최대</small>' : ''}</span><span class="zreset">${ic('shrink')}원래대로</span>`;
const f1 = [
  variant(
    'F1',
    '도구 줄을 그림 아래 가운데에 (PC 와 휴대폰이 같은 꼴)',
    false,
    pcDrawerA() + mDrawer({ h: 600 }) + mDrawer({ h: 640 }),
    '머리 줄은 <b>제시어가 정확히 한가운데</b>입니다. 다른 제시어 단추는 제시어 오른쪽에 작게 붙이고(보이는 크기 28, 누르는 영역은 44), 왼쪽에 같은 폭의 빈 자리를 두어 제시어가 밀리지 않습니다. 값 딱지(무료, 3P)도 작게. 머리 줄, 힌트 띠, 그림판, 도구 줄 사이는 <b>남는 높이를 위아래 똑같이 나눕니다</b>. 화면이 작아지면 간격이 줄 뿐 비율은 같습니다(360×600 과 360×640 을 견줘 보세요). PC 그림판은 430, 휴대폰은 두 크기 모두 <b>330</b>. 그리는 동안 휴대폰 채팅 입력 줄은 없습니다(위 말풍선 단추).',
  ),
  `<div class="var"><div class="cap"><b>F1 상태</b>휴대폰에서 [⋯] 를 눌렀을 때</div><div class="frames">${mDrawer({ h: 640, over: moreSheet, label: '휴대폰 360×640, [⋯] 를 누름' })}</div><p class="note">휴대폰 도구 줄에는 자주 쓰는 여섯(펜, 지우개, 색, 굵기, 되돌리기, ⋯)만 두고, 나머지는 [⋯] 안에 있습니다: 채우기, 색 뽑기, 다시 실행, 모두 지우기, 그리고 따로 떨어진 [이 그림 포기]. 포기는 한 번 더 묻습니다. PC 는 자리가 넉넉해 모두 도구 줄에 나와 있고 포기는 머리 줄 오른쪽(남은 시간 옆)입니다.</p></div>`,
  `<div class="var"><div class="cap"><b>F1 상태</b>휴대폰에서 그림판을 두 손가락으로 확대했을 때</div><div class="frames">${mDrawer({ h: 640, label: '휴대폰 360×640, 100% (딱지 없음)' })}${mDrawer({ h: 640, cvCls: 'zoom z180', cvOver: zoomOver(180), label: '휴대폰 360×640, 확대 중 180%' })}${mDrawer({ h: 600, cvCls: 'zoom z400', cvOver: zoomOver(400, true), label: '휴대폰 360×600, 최대 400%' })}</div><p class="note">휴대폰에서 그리는 사람은 <b>그림판만</b> 두 손가락으로 벌려 확대할 수 있습니다(세밀한 그림용). 머리 줄, 힌트, 도구 줄은 그대로이고 화면 전체는 확대되지 않습니다. <b>한 손가락 = 그리기, 두 손가락 = 확대와 옮기기</b>. 배율은 <b>100% 가 기준이자 가장 작은 값</b>이라 그보다 줄어들지 않고, 벌리고 오므리는 대로 숫자가 바로바로 바뀝니다(최대 400%). <b>100% 가 아닌 동안에는 그림판 왼쪽 위에 지금 배율 딱지가 계속 떠 있고</b>, 오른쪽 위에 [원래대로] 단추(누르는 높이 44)가 같이 있습니다. 100% 로 돌아오면 둘 다 사라집니다. 맞히는 사람에게는 늘 전체 그림이 보입니다. PC 는 해당 없습니다.</p></div>`,
].join('');

// ── F2 색 단추 ────────────────────────────────────────────────
const colPop = `<div class="cpop"><div class="cprow">${['#111111', '#8a8a8a', '#ffffff', '#e5383b', '#f7871f', '#f6c90e', '#16a34a', '#38bdf8', '#2563eb', '#8b5cf6', '#ec4899', '#8b5a2b'].map((c, i) => `<i class="${i === 3 ? 'on' : ''}" style="background:${c}"></i>`).join('')}</div><span class="cpmore">${ic('pipette')}다른 색</span></div>`;
const f2 = variant(
  'F2',
  '팔레트 그림 + 지금 색 점',
  false,
  strip('PC 도구 줄', pcBar(), 694) + strip('휴대폰 도구 줄', mTools()) + strip('누르면 색 12개와 [다른 색]', `<div class="popdemo">${mTools()}${colPop}</div>`),
  '고르신 C2-1 그대로입니다. PC 도 휴대폰과 같은 네모 단추(팔레트 그림 + 오른쪽 아래 지금 색 점).',
);

// ── F3 맞히는 사람 ─────────────────────────────────────────────
const gTags = { 유자: { cur: true, tag: '그리는 중', tagc: 'acc' } };
const gMid = `<span class="who">${ic('pencil')}${nm('유자')} 그리는 중</span>`;
const BUB = [['하루', '젓가락 ㅋㅋ'], ['모찌', '방망이!']];
const BUB4 = [['곰돌이', '골프채'], ['도리', '아 뭐지'], ['하루', '젓가락 ㅋㅋ'], ['모찌', '방망이!']];
const LONGW = ['ㅎ', 'ㄹ', 'ㅍ', 'ㅌ', 'ㅇ', 'ㅁ', 'ㅂ', 'ㅅ', 'ㅇ', 'ㄷ'];
const pcGuess = (hint, drawing = art('bat')) => pc({ tags: gTags, main: `<div class="hgrp">${pcHead3('', gMid, '')}${bar()}</div>${hint}<div class="gbody ctr">${cv(470, drawing)}</div>` });
const mGuess = (hint, { kb = false, label = '', over = '', bub = BUB, fade = 0 } = {}) =>
  kb
    ? ph({ kb: true, top: false, label: label || '휴대폰 360×640, 자판 열림', card: `<div class="hgrp">${mHead3(gMid)}${bar()}</div>${hint}<div class="ctr">${cv(204, art('bat'))}</div>` })
    : ph({ label, over, card: `<div class="hgrp">${mHead3(gMid)}${bar()}</div>${hint}${cv(330, art('bat'), bubbles(bub, { fade }))}` });
const hintSheet = `<div class="back"></div><div class="sheet"><div class="grab"></div><b class="popt ctr">힌트</b><div class="shint"><span class="hchip">주제 <b>영화</b></span><span class="slots sw5">${LONGW.map((s) => `<i>${s}</i>`).join('')}</span></div><div class="sheetrow"><span class="btn white">닫기</span></div></div>`;
const CHATLOG = [['모찌', '빗자루?'], ['하루', '젓가락 ㅋㅋ'], ['곰돌이', '골프채'], ['도리', '아 뭐지'], ['모찌', '방망이!'], ['감자', '하키채'], ['하루', '아 야구 쪽인가'], ['곰돌이', '배트?']];
const chatSheet = `<div class="back"></div><div class="sheet chatsh"><div class="grab"></div><div class="clog"><i class="sbar"></i>${CHATLOG.map(([n, t]) => `<p>${av(n, 'xs')}${nm(n)} ${t}</p>`).join('')}</div><div class="mdock in">${`<span class="emo">${ic('smile')}</span><span class="inp">정답 또는 채팅</span><span class="snd">${ic('send')}전송</span>`}</div></div>`;
const f3 = [
  variant(
    'F3',
    '힌트 띠는 처음부터 그림 위에 자리를 잡고, 내용은 가운데',
    false,
    pcGuess(view2({ slots: ['ㅇ', 'ㄱ', 'ㅂ', 'ㅁ', 'ㅇ'], topic: '사물', fresh: true })) + mGuess(view2({ slots: ['', '', '', '', ''], m: true })) + mGuess(view2({ slots: ['', '', '', '', ''], m: true }), { kb: true }),
    '힌트가 없을 때도 띠는 같은 높이로 그 자리에 있어서, 힌트가 나와도 <b>그림과 다른 것들이 밀리지 않습니다</b>. 글자 수는 빈 칸 수로, 초성이 나오면 그 칸에 채워집니다. 새 힌트는 띠 오른쪽 위 모서리에 "새 힌트" 딱지(자리를 차지하지 않음). 휴대폰은 <b>채팅 입력이 맨 아래</b>, 자판이 떠도 힌트와 입력 칸은 남고 그림만 줄어듭니다. ♪ 새 힌트가 나올 때 짧은 소리.',
  ),
  `<div class="var"><div class="cap"><b>F3 상태</b>힌트 없음, 짧은 힌트, 아주 긴 힌트</div><div class="frames">
 <div class="col">${strip('PC 힌트 없음', view2({}), 694)}${strip('PC 짧은 힌트', view2({ slots: ['ㅇ', 'ㄱ', 'ㅂ', 'ㅁ', 'ㅇ'], topic: '사물' }), 694)}${strip('PC 아주 긴 힌트 (10글자 + 긴 주제): 칸이 다 들어감', view2({ slots: LONGW, topic: '영화 제목' }), 694)}</div>
 <div class="col">${strip('휴대폰 힌트 없음', view2({ m: true }), 334)}${strip('휴대폰 짧은 힌트', view2({ slots: ['ㅇ', 'ㄱ', 'ㅂ', 'ㅁ', 'ㅇ'], topic: '사물', m: true }), 334)}${strip('휴대폰 8글자까지: 칸을 좁혀서 다 보임', view2({ slots: ['ㅇ', 'ㅇ', 'ㅅ', 'ㅋ', 'ㄹ', 'ㅋ', 'ㅇ', 'ㅋ'], topic: '사물', m: true, small: true }), 334)}${strip('휴대폰 9글자부터: 줄여 쓰고 누르면 창', view2({ topic: '영화', text: ['10글자', 'ㅎㄹㅍㅌㅇㅁㅂㅅㅇㄷ'], m: true }), 334)}</div>
 ${mGuess(view2({ topic: '영화', text: ['10글자', 'ㅎㄹㅍㅌㅇㅁㅂㅅㅇㄷ'], m: true }), { over: hintSheet, label: '휴대폰, 긴 힌트를 눌렀을 때', bub: [] })}
</div><p class="note">띠 높이는 세 상태 모두 같습니다. PC 는 폭이 넉넉해 20글자까지 칸으로 다 보입니다. 휴대폰은 8글자까지 칸으로(7글자부터 칸을 좁힘), <b>9글자부터는 "10글자 ㅎㄹㅍ…" 처럼 줄여 쓰고 누르면 아래 창에서 전체</b>를 봅니다. 창은 [닫기] 하나.</p></div>`,
  `<div class="var"><div class="cap"><b>F3 상태</b>휴대폰 채팅: 새 채팅만 말풍선으로 떴다가 사라짐</div><div class="frames">${mGuess(view2({ slots: ['', '', '', '', ''], m: true }), { bub: BUB4, fade: 1, label: '① 새 채팅이 떠 있음 (최대 4줄, 맨 위 줄이 사라지는 중)' })}${mGuess(view2({ slots: ['', '', '', '', ''], m: true }), { bub: [], label: '② 다 사라진 뒤 (그림만 보임)' })}${mGuess(view2({ slots: ['', '', '', '', ''], m: true }), { over: chatSheet, label: '③ 말풍선이나 위 채팅 단추를 누름', bub: [] })}${mDrawer({ h: 640, cvOver: bubbles(BUB4.slice(1), { top: true }), label: '그리는 사람 휴대폰 (최대 3줄, 그림판 위쪽)' })}</div><p class="note">휴대폰에는 채팅 기록 칸이 없습니다. <b>새 채팅만 그림판 아래쪽 모서리에 말풍선으로 뜨고, 한 줄마다 4초 뒤 0.4초 동안 흐려지며 사라집니다</b>(한 번에 최대 4줄, 다섯째가 오면 가장 오래된 줄부터 밀려남). 채팅이 없으면 그림만 보입니다. 지난 채팅은 <b>말풍선을 누르거나 위 막대의 채팅 단추를 누를 때만</b> 아래 창으로 올라오고, 창 안의 기록 칸에서만 위아래로 밀어 봅니다(오른쪽 얇은 막대가 스크롤 표시, 화면 전체 스크롤 없음). 입력 칸은 늘 맨 아래입니다. 그리는 사람 휴대폰도 같은 방식인데, 그리는 손을 막지 않도록 말풍선은 <b>그림판 위쪽에 최대 3줄, 반투명</b>으로 뜨고 손길은 그대로 그림판에 닿습니다(지난 채팅은 위 채팅 단추로만). PC 는 채팅 칸이 늘 옆에 있어 그대로입니다.</p></div>`,
].join('');

// ── F4 정답 알림 ───────────────────────────────────────────────
const confetti = `<span class="cf">${[[8, 12, '#e8526c', 20], [22, 70, '#18b26b', -15], [80, 10, '#ff9f1c', 35], [90, 62, '#3b6fd8', -30], [50, 4, '#9b59b6', 10], [12, 44, '#ff9f1c', 50], [86, 36, '#e8526c', -40], [66, 84, '#8a6bff', 15], [36, 88, '#3b6fd8', 70], [70, 20, '#18b26b', 60]].map(([x, y, c, r]) => `<i style="left:${x}%;top:${y}%;background:${c};transform:rotate(${r}deg)"></i>`).join('')}</span>`;
const nextChip = (n = '하루') => `<span class="nxt"><small>다음 차례</small>${av(n, 'xs')}${nm(n)}</span>`;
const lastChip = `<span class="nxt">${ic('crown')}<small>그림왕 투표로</small></span>`;
const annFull2 = ({ m = false, kind = 'ok', next = nextChip() } = {}) => {
  const mid =
    kind === 'ok'
      ? `${av('모찌', 'big')}<div class="annt">${nm('모찌')} 정답!</div><div class="annw">야구방망이</div><div class="annp">+1점</div>`
      : kind === 'time'
        ? `<div class="annt dimt">시간 끝</div><div class="annw">야구방망이</div><div class="annp none">맞힌 사람 없음</div>`
        : `<div class="annt dimt">${nm('유자')} 포기</div><div class="annw">야구방망이</div><div class="annp none">맞힌 사람 없음</div>`;
  return `<div class="annfull ${m ? 'm' : ''} ${kind}">${kind === 'ok' ? confetti : ''}<div class="thumb">${art('bat')}</div>${mid}<div class="annfoot">${next}${dots(1)}</div></div>`;
};
const revTags = { 유자: { tag: '그림', tagc: '' }, 모찌: { cur: true, tag: '정답 +1', tagc: 'ok' } };
const SC2 = { ...SC, 모찌: 2 };
const CHAT2 = [...CHAT.slice(1, 5), ['ok', '모찌 님 정답!']];
const f4 = [
  variant(
    'F4',
    '판 전체가 바뀜 + 다음 차례를 작게',
    false,
    pc({ tags: revTags, sc: SC2, chat: pchat(CHAT2), main: annFull2() }) + ph({ card: annFull2({ m: true }) }),
    '고르신 C4-3 에 <b>다음 차례 사람</b>을 아래에 작게 붙였습니다. 차례 끝 요약 화면(C5)은 없고, 이 화면이 점 다섯 개가 찰 동안 떠 있다가 바로 다음 그림으로 넘어갑니다. 점수는 PC 는 양옆 자리 칸, 휴대폰은 위 사람 단추에서 봅니다. ♪ 정답 소리(딩동댕).',
  ),
  `<div class="var"><div class="cap"><b>F4 상태</b>못 맞혔을 때, 마지막 그림일 때</div><div class="frames">${ph({ card: annFull2({ m: true, kind: 'time' }), label: '시간이 끝났을 때' })}${ph({ card: annFull2({ m: true, kind: 'giveup' }), label: '그리던 사람이 포기했을 때' })}${ph({ card: annFull2({ m: true, next: lastChip }), label: '마지막 그림: 다음 차례 자리에 "그림왕 투표로"' })}</div><p class="note">같은 틀에서 가운데 글만 바뀝니다. 못 맞힌 경우는 색종이와 점수가 없고 조용한 소리.</p></div>`,
].join('');

// ── F5 차례 알림 ───────────────────────────────────────────────
const turnSplash = (m = false, mine = false) =>
  mine
    ? `<div class="ann turn ${m ? 'm' : ''}">${av('감자', 'big')}<div class="annt">내 차례!</div><div class="annw">선인장</div></div>`
    : `<div class="ann turn ${m ? 'm' : ''}">${av('하루', 'big')}<div class="annt">${nm('하루')} 차례!</div></div>`;
const f5 = variant(
  'F5',
  '순서는 숨기고, 차례가 올 때 크게 알림',
  false,
  pcDrawerA({ word: '선인장', hints: [], drawing: '', over: turnSplash(false, true) }).replace('104초', '120초') +
    mDrawer({ h: 600, word: '선인장', hints: [], drawing: '', cvOver: turnSplash(true, true), barW: 100, label: '휴대폰 360×600, 내 차례가 왔을 때' }).replace('104<small>', '120<small>') +
    ph({ card: `<div class="hgrp">${mHead3(`<span class="who">${ic('pencil')}${nm('하루')} 그리는 중</span>`, '', '120')}${bar(100)}</div>${view2({ m: true })}${cv(330, '', turnSplash(true, false))}`, label: '휴대폰 360×640, 다른 사람 차례가 시작될 때' }),
  '순서는 바퀴마다 새로 섞고(바퀴가 바뀔 때 같은 사람이 연달아 그리지 않음, 늦게 온 사람은 다음 바퀴부터) 화면에는 보여 주지 않습니다. 다음 사람은 F4 정답 화면에서만 작게 보입니다. 차례가 시작되면 "하루 차례!"가 1초, 내 차례면 "내 차례!"와 제시어가 크게 뜨고 휴대폰은 진동. ♪ 내 차례 소리.',
);

// ── F6 다른 제시어 ─────────────────────────────────────────────
const askPop = `<div class="popw ask" style="left:330px;top:62px"><b class="popt ctr">그림이 지워져요</b><div class="askb"><span class="btn white">취소</span><span class="btn pri">바꾸기 3P</span></div></div>`;
const askSheet = `<div class="back"></div><div class="sheet"><div class="grab"></div><b class="popt ctr">그림이 지워져요</b><div class="sheetrow two"><span class="btn white">취소</span><span class="btn pri">바꾸기 3P</span></div></div>`;
const rrStates = `<div class="var"><div class="cap"><b>F6 상태</b>단추가 바뀌는 차례</div><div class="frames">
 ${strip('PC', `<div class="rrgrid"><div><small>처음</small>${rr2('free')}</div><div><small>두 번째</small>${rr2('p3')}</div><div><small>세 번째</small>${rr2('p4')}</div><div><small>포인트 모자람</small>${rr2('short')}</div><div><small>모자란데 누르면</small><span class="rrw">${rr2('deny')}${denyTip}</span></div></div>`, 560)}
 ${strip('휴대폰', `<div class="rrgrid"><div><small>처음</small>${rr2('free', true)}</div><div><small>두 번째</small>${rr2('p3', true)}</div><div><small>세 번째</small>${rr2('p4', true)}</div><div><small>모자람</small>${rr2('short', true)}</div><div><small>누르면</small><span class="rrw">${rr2('deny', true)}${denyTip}</span></div></div>`, 470)}
</div><p class="note">작은 새로고침 그림 하나에 작은 값 딱지만 붙습니다(무료, 3P, 4P, 5P … 한 번에 1P 씩). 보이는 크기는 28이지만 누르는 영역은 44입니다. 딱지는 단추 모서리에 걸쳐 있어 값이 바뀌어도 <b>단추 크기와 옆 글자 자리가 그대로</b>입니다. 내 포인트는 보여 주지 않습니다. 모자라면 회색으로 꺼지고, 그래도 누르면 0.4초 동안 빨갛게 흔들리며(이 페이지에서 실제로 흔들림) 단추 아래에 "포인트 부족"이 1.5초 떴다 사라집니다.</p></div>`;
const f6 =
  variant(
    'F6',
    '그림이 있으면 한 번 묻고 바꿈',
    false,
    pcDrawerA({ state: 'p3', pop: askPop }) + mDrawer({ h: 600, state: 'p3', barW: 60, over: askSheet }) + mDrawer({ h: 600, state: 'deny', tip: denyTip, barW: 60, label: '휴대폰, 포인트가 모자란데 눌렀을 때' }),
    '그리는 내내 누를 수 있습니다. 선을 하나라도 그었으면 "그림이 지워져요"를 한 번 묻고(PC 는 단추 아래 작은 창, 휴대폰은 아래 창), 빈 그림판이면 묻지 않고 바로 바꿉니다. 바꾸면 <b>남은 시간은 그대로 흐르고 준 힌트는 지워집니다</b>.',
  ) +
  rrStates +
  `<div class="var"><div class="cap"><b>F6 참고</b>맞히는 사람에게 보이는 것</div><div class="frames">${strip('휴대폰 그림판', `${cv(331, '', `<div class="toast m big">${av('유자', 'xs')}${nm('유자')} 제시어 바꿈</div>`, 'short')}`)}</div><p class="note">그림이 지워지는 까닭을 그림판 가운데에 2초 알림. 힌트 띠도 "힌트 없음"으로 돌아갑니다.</p></div>`;

// ── F7 그림왕 투표 ─────────────────────────────────────────────
const GAL = [
  ['bat', '야구방망이', '유자'], ['melon', '수박', '모찌'], ['umb', '우산', '감자'], ['glass', '안경', '하루'], ['pizza', '피자', '곰돌이'], ['cat', '고양이', '도리'],
  ['cactus', '선인장', '감자'], ['rocket', '로켓', '유자'], ['fish', '물고기', '모찌'], ['snow', '눈사람', '하루'], ['sun', '해', '곰돌이'], ['house', '집', '도리'],
  ['tree', '나무', '유자'], ['heart', '하트', '모찌'], ['star', '별', '하루'], ['apple', '사과', '곰돌이'], ['cup', '컵', '도리'], ['moon', '달', '콩이'], ['flower', '꽃', '보리'], ['car', '자동차', '콩이'],
];
const vdots = (n, of) => `<span class="vdots">${Array.from({ length: of }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}<b>${n} / ${of}</b></span>`;
/** 한 쪽 — per 장씩 · page 쪽(0부터) · cols 칸 · size 그림 한 칸 · 그림 모서리에 프로필 딱지 */
const vpage = (n, { per = 12, page = 0, cols = 4, size = 132, pick = -1, me = '감자' } = {}) =>
  `<div class="vgrid pg" style="grid-template-columns:repeat(${cols},${size}px)">${GAL.slice(0, n)
    .map((g, i) => [g, i])
    .slice(page * per, page * per + per)
    .map(([[k, , d], i]) => `<div class="vi ${i === pick ? 'on' : ''} ${d === me ? 'own' : ''}"><div class="gt">${art(k)}${i === pick ? `<span class="vck">${ic('check')}</span>` : ''}${d === me ? '<span class="vmine">내 그림</span>' : ''}${av(d, `xs vav ${size >= 120 ? 'lg' : ''}`)}</div></div>`)
    .join('')}</div>`;
/** 쪽 점 — 지금 쪽은 길쭉한 점 · 고른 그림이 있는 쪽은 점에 체크 · PC 는 좌우 화살표 */
const vpager = (pages, page, pickPage = -1, arrows = false) =>
  pages < 2
    ? '<div class="vpgr none"></div>'
    : `<div class="vpgr">${arrows ? `<span class="pgb ${page === 0 ? 'dis' : ''}">${ic('left')}</span>` : ''}<span class="pgd">${Array.from({ length: pages }, (_, i) => `<i class="${i === page ? 'cur' : ''} ${i === pickPage ? 'pk' : ''}">${i === pickPage ? ic('check') : ''}</i>`).join('')}</span>${arrows ? `<span class="pgb ${page === pages - 1 ? 'dis' : ''}">${ic('right')}</span>` : ''}</div>`;
const skipRow = `<div class="vfoot"><span class="btn white skip">${ic('skip')}건너뛰기</span></div>`;
const voteHeadPc = (n, of, t = '17초') => `<div class="gh g3"><div class="gl"><span class="badge">그림왕 투표</span>${vdots(n, of)}</div><div class="gc"><b class="vt">최고의 그림은?</b></div><div class="gr"><span class="sp"></span><b class="tm">${t}</b></div></div>`;
const voteHeadM = (n, of, t = '18') => `<div class="mh g3"><div class="gl">${vdots(n, of).replace('vdots', 'vdots m')}</div><div class="gc"><b class="vt">최고의 그림은?</b></div><div class="gr"><span class="sp"></span><b class="tm">${t}<small>초</small></b></div></div>`;
const voteChat = pchat([['sys', '그림왕 투표'], ['모찌', '수박 누구야 ㅋㅋ'], ['하루', '고양이 잘 그렸다'], ['유자', '로켓 뽑아 줘']], '채팅');
/** 한 화면에 다 들어가면 쪽을 만들지 않는다(누를 만한 크기일 때만) · 안 들어갈 때만 쪽으로 나눔
 *  PC: 12장 4칸 3줄(138) · 20장 5칸 4줄(106) — 둘 다 1쪽
 *  360×640: 12장 4칸 3줄(75) 1쪽 · 그보다 많으면 한 쪽 12장
 *  360×600: 12장 4칸 3줄(75) 1쪽 · 그보다 많으면 한 쪽 9장(3칸 3줄 · 88) */
const vp = (kind, n) => {
  if (kind === 'pc') return n <= 12 ? { per: 12, cols: 4, size: 138 } : { per: 20, cols: 5, size: 106 };
  if (n <= 12) return { per: 12, cols: 4, size: 75 };
  return kind === 640 ? { per: 12, cols: 4, size: 75 } : { per: 9, cols: 3, size: 88 };
};
const pcVote = (n, { page = 0, pick = -1 } = {}) => {
  const v = vp('pc', n), pages = Math.ceil(n / v.per);
  return pc({ tags: {}, sc: Object.fromEntries([['모찌', 4], ['유자', 3], ['감자', 2], ['곰돌이', 1], ['하루', 0], ['도리', 0]]), chat: voteChat, main: `${voteHeadPc(3, 6)}${bar(60)}${vpage(n, { ...v, page, pick })}${vpager(pages, page, pick < 0 ? -1 : Math.floor(pick / v.per), true)}${skipRow}` }).replace('PC 1280×720', `PC 1280×720, ${n}장 = ${pages}쪽${pages > 1 ? ` (${page + 1}쪽째)` : ''}`);
};
const mVote = (n, h, { page = 0, pick = -1 } = {}) => {
  const v = vp(h, n), pages = Math.ceil(n / v.per);
  return ph({ h, label: `휴대폰 360×${h}, ${n}장 = ${pages}쪽${pages > 1 ? ` (${page + 1}쪽째)` : ''}`, dock: mDock('채팅'), card: `${voteHeadM(3, 6)}${bar(60)}${vpage(n, { ...v, page, pick })}${vpager(pages, page, pick < 0 ? -1 : Math.floor(pick / v.per))}${skipRow}` });
};
const f7 = [
  variant(
    'F7',
    '결과 직전, 이번 판 그림 가운데 하나 고르기 (12장)',
    false,
    pcVote(12, { pick: 5 }) + mVote(12, 640, { pick: 5 }) + mVote(12, 600, { pick: 5 }),
    '마지막 그림이 끝나면 이번 판 그림을 모아 보여 줍니다. 그림을 누르면 고른 것(보라 테두리 + 체크, 다른 그림을 누르면 바뀜), <b>하나만</b> 고를 수 있고 [건너뛰기]도 됩니다. 모두 고르거나 건너뛰었거나 시간이 끝나면 결과로. 왼쪽 위는 지금까지 고르거나 건너뛴 사람 수. <b>그린 순서대로</b> 놓이고, 누가 그렸는지는 <b>그림 왼쪽 위 모서리의 프로필 딱지</b>로 보입니다(그 사람 색). 닉네임과 제시어 글줄을 빼서 그림이 커졌습니다. 못 맞힌 그림도 후보이고, 내 그림은 흐리게 나와 고를 수 없습니다. 시간은 20초. <b>한 화면에 누를 만한 크기로 다 들어가면 쪽을 만들지 않습니다</b>(12장은 PC 와 휴대폰 모두 한 화면). 정말 안 들어갈 때만 <b>쪽으로 나눠 옆으로 넘깁니다</b>: 아래 점이 쪽 수, 길쭉한 점이 지금 쪽. 휴대폰은 옆으로 밀고, PC 는 좌우 화살표(점을 눌러도 됨). 한 쪽에 담는 장수는 화면 크기와 배율에 따라 달라집니다(아래 표). 휴대폰은 채팅 입력이 맨 아래. ♪ 투표 시작, 고를 때 톡.',
  ),
  `<div class="var"><div class="cap"><b>F7 상태</b>그림이 20장일 때, 고른 그림이 다른 쪽에 있을 때</div><div class="frames">${pcVote(20, { pick: 5 })}${mVote(20, 640, { page: 1, pick: 5 })}${mVote(20, 600, { page: 1, pick: 5 })}</div><table class="t"><tr><th>화면</th><th>12장</th><th>20장</th></tr><tr><td>PC 1280×720</td><td>1쪽 (4칸 3줄, 그림 138)</td><td>1쪽 (5칸 4줄, 그림 106)</td></tr><tr><td>갤럭시 S25 (360×640)</td><td>1쪽 (4칸 3줄, 그림 75)</td><td>2쪽 (한 쪽 12장)</td></tr><tr><td>아이폰 SE (360×600)</td><td>1쪽 (4칸 3줄, 그림 75)</td><td>3쪽 (한 쪽 9장, 그림 88)</td></tr></table><p class="note">PC 는 20장도 한 화면에 들어가 쪽이 없습니다. 휴대폰은 20장이 한 화면에 누를 만한 크기로 안 들어가 쪽으로 나눕니다(갤럭시 S25 2쪽, 아이폰 SE 3쪽). 어느 화면에도 스크롤은 없습니다. 고른 그림(6번째 고양이)이 지금 보는 쪽에 없을 때는 <b>그 쪽의 점에 체크</b>가 남아, 내가 이미 골랐고 어느 쪽에 있는지 알 수 있습니다. 쪽을 넘겨도 [건너뛰기]와 남은 시간은 제자리입니다. 화면 크기와 배율이 달라지면 같은 규칙(한 칸이 누를 만한 크기인가)으로 한 쪽 장수가 정해집니다.</p></div>`,
].join('');

// ── F8 결과 ───────────────────────────────────────────────────
const RANK = [['모찌', 4], ['유자', 3], ['감자', 2], ['곰돌이', 1], ['하루', 0], ['도리', 0]];
const RANK8 = [['모찌', 5], ['유자', 4], ['감자', 3], ['곰돌이', 3], ['콩이', 2], ['하루', 1], ['보리', 1], ['도리', 0]];
const rankRows = (R = RANK, me = '감자') => {
  let last = null, pos = 0;
  return R.map(([p, s], i) => {
    if (s !== last) { pos = i + 1; last = s; }
    return `<div class="rk ${i === 0 ? 'first' : ''} ${p === me ? 'me' : ''}"><span class="rno">${pos}위</span>${av(p, 'sm')}${nm(p)}<span class="sp"></span><b class="pt">${s}점</b></div>`;
  }).join('');
};
const winner = `<div class="win"><span class="tro">🏆</span><span class="wl">우승!</span>${nm('모찌')}</div>`;
const resBtns = `<div class="rbtns"><span class="btn pri">${ic('redo2')}다시 하기</span><span class="btn white">로비로</span></div>`;
const award = (m = false) => `<div class="award2 ${m ? 'm' : ''}"><div class="al">${ic('crown')}<small>그림왕</small></div><div class="ac">${av('도리', 'sm')}${nm('도리')}</div><div class="ar"><span class="gt">${art('cat')}</span><b>고양이</b><em>3표</em></div></div>`;
const resTags = { 모찌: { tag: '1위', tagc: 'ok' } };
const SCR = Object.fromEntries(RANK);
const pcRes = (inner) => pc({ tags: resTags, sc: SCR, center: `<div class="rcard">${inner}</div>${pchat([['유자', 'ㅋㅋㅋ 선인장 뭐냐고'], ['하루', '한 판 더?'], ['모찌', 'ㄱㄱ']], '채팅')}` });
const mRes = (inner, h = 640, label = '') => ph({ h, label, card: inner, dock: mDock('채팅') });
const f8 = [
  variant(
    'F8',
    '순위 + 그림왕 한 줄',
    false,
    pcRes(`${winner}<div class="rks two">${rankRows()}</div>${award()}${resBtns}`) + mRes(`${winner}<div class="rks">${rankRows()}</div>${award(true)}<span class="sp"></span>${resBtns}`),
    '순위(점수 = 맞힌 수) 아래에 그림왕 한 줄: 왕관, 이름, 뽑힌 그림과 표 수. 표가 같으면 그중 가장 빨리 맞혀진 그림이 이깁니다. 아무도 투표하지 않았으면 이 줄은 없습니다. 그림왕은 점수는 없지만 <b>업적("그림왕 5번")</b>으로 셉니다. ♪ 그림왕 발표 소리. <b>아이콘</b>: 12-04 샘플의 붓은 제가 Lucide 원본 선을 잘못 옮겨 자루가 짧게 끊겨 있었습니다(원본도 붓털과 자루 사이가 조금 떠 있는 그림). 그림왕에는 붓보다 뜻이 바로 읽히는 왕관으로 바꿨습니다.',
  ),
  `<div class="var"><div class="cap"><b>F8 상태</b>8명일 때</div><div class="frames">${mRes(`${winner}<div class="rks two8">${rankRows(RANK8)}</div>${award(true)}<span class="sp"></span>${resBtns}`, 600, '휴대폰 360×600 (아이폰 SE), 8명').replace('<small>6</small>', '<small>8</small>')}</div><p class="note">7명부터 휴대폰 순위는 두 줄로 나눕니다(가장 작은 휴대폰에서도 스크롤 없음). PC 는 지금도 두 줄이라 그대로 들어갑니다.</p></div>`,
].join('');
// ════════════════════════════════════════════════════════════════
const CSS = `
:root{
  --font:'Pretendard Variable','Pretendard','Malgun Gothic',system-ui,sans-serif;
  --page:radial-gradient(600px 300px at 10% -10%,#ffe3f1 0%,transparent 60%),radial-gradient(500px 350px at 110% 10%,#dcefff 0%,transparent 55%),radial-gradient(450px 300px at 50% 120%,#fff2c9 0%,transparent 60%),#fff8f0;
  --surface:#fff;--surface-2:#f7f3ff;--surface-3:#efe8ff;--border:#e6dcf7;--text:#3a3156;--text-dim:#8d82a8;
  --accent:#8a6bff;--accent-2:#ff7eb3;--accent-soft:#efe9ff;--ok:#18b26b;--ok-soft:#e3f8ee;--bad:#f2486a;--warn:#ff9f1c;
  --chat-bg:#fbf9ff;--radius:20px;--radius-sm:12px;
  --shadow:0 2px 0 rgba(138,107,255,.08),0 10px 26px rgba(90,64,160,.09);
  --shadow-pop:0 4px 0 rgba(138,107,255,.18),0 16px 34px rgba(90,64,160,.16);
  --bar-bg:#ece6fb;--bar:linear-gradient(90deg,#8a6bff,#b39bff);
  --shell:#f3f0f9;--shell-line:#ddd5ee;--shell-text:#5d5478;
}
*{box-sizing:border-box}
body{margin:0;font-family:var(--font);color:var(--text);background:var(--shell);font-size:15px;line-height:1.45}
.wrap{max-width:1240px;margin:0 auto;padding:20px 16px 80px}
h1{font-size:22px;margin:0 0 6px}
.lead{color:var(--shell-text);margin:0 0 8px;max-width:880px}
section{margin-top:36px;border-top:2px solid var(--shell-line);padding-top:18px}
h2{font-size:19px;margin:0 0 4px}
h2 small{font-weight:600;color:var(--text-dim);font-size:13px;margin-left:6px}
.why{margin:0 0 14px;color:var(--shell-text);max-width:900px;font-size:14px}
.why b{color:var(--text)}
.rec{display:inline-block;background:var(--accent);color:#fff;font-size:12px;font-weight:800;border-radius:999px;padding:1px 9px;margin-left:8px;vertical-align:2px}
table.t{border-collapse:collapse;font-size:13.5px;background:var(--surface);border-radius:12px;overflow:hidden;box-shadow:var(--shadow);margin:10px 0 0}
table.t th,table.t td{border-bottom:1px solid var(--border);padding:6px 12px;text-align:left;vertical-align:top}
table.t th{background:var(--surface-2);font-size:12.5px;color:var(--text-dim)}
.var{margin:0 0 30px}
.cap{font-weight:800;font-size:15.5px;margin-bottom:8px}
.cap>b{display:inline-block;background:var(--text);color:#fff;border-radius:6px;padding:1px 8px;margin-right:8px;font-size:13px}
.frames{display:flex;flex-wrap:wrap;gap:16px 20px;align-items:flex-start}
.col{display:flex;flex-direction:column;gap:14px}
.flabel{font-size:12px;font-weight:700;color:var(--text-dim);margin-top:4px}
.note{font-size:13.5px;color:var(--shell-text);margin:8px 2px 0;max-width:1000px}
.note b{color:var(--text)}
.ic{width:1.15em;height:1.15em;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;flex:0 0 auto}
.sp{flex:1 1 0;min-width:0}
.dim{color:var(--text-dim)}
.s13{font-size:13px}
.ctr{display:flex;justify-content:center}

/* ── 틀 ── */
.pcf{width:768px;height:432px;overflow:hidden;border-radius:12px;border:1px solid #d6cdea;position:relative}
.pc{width:1280px;height:720px;transform:scale(.6);transform-origin:0 0;background:var(--page);padding:10px 14px 14px;display:flex;flex-direction:column;gap:10px;font-size:15px}
.phf{width:360px;background:var(--page);border:1px solid #d6cdea;border-radius:22px;padding:8px;display:flex;flex-direction:column;gap:6px;position:relative;overflow:hidden}
.stripf{background:var(--surface);border:1.5px solid var(--border);border-radius:16px;padding:10px;position:relative}
.stripf:has(.cv),.stripf:has(.sum){padding:0;border:0;background:none}
.stripf:has(.mt){padding:8px 0}

/* 위 막대 */
.ptop{height:44px;display:flex;align-items:center;gap:10px;border-bottom:2px solid #f5a56a;padding:0 2px 4px;flex:0 0 auto}
.ptop b{font-size:18px;font-weight:900}
.pti{color:#f08a3c;font-size:18px}
.state{background:var(--accent-soft);color:var(--accent);font-weight:800;font-size:12.5px;border-radius:999px;padding:2px 10px}
.pbtn{height:28px;display:inline-flex;align-items:center;padding:0 12px;border-radius:999px;border:1.5px solid var(--border);background:#fff;font-size:12.5px;font-weight:700}
.mtop{height:44px;display:flex;align-items:center;gap:6px;padding:0 4px;flex:0 0 auto}
.mtop b{font-size:16px;font-weight:900}
.rb{height:40px;min-width:40px;padding:0 9px;border-radius:999px;border:1.5px solid var(--border);background:#fffc;display:inline-flex;align-items:center;justify-content:center;gap:4px;font-size:17px}
.rb small{font-size:12.5px;font-weight:800;color:var(--text-dim)}

/* PC 격자 · 자리 */
.pgrid{flex:1;min-height:0;display:grid;grid-template-columns:118px 1fr 256px 118px;gap:12px}
.pgrid.res{grid-template-columns:118px 1fr 118px}
.pseats{display:flex;flex-direction:column;gap:8px}
.seat{height:100px;background:#fff;border:1.5px solid var(--border);border-radius:14px;padding:8px;position:relative;box-shadow:var(--shadow);display:flex;flex-direction:column;gap:4px}
.seat.me{border-color:var(--accent-2);box-shadow:0 0 0 2px #ffd0e3}
.seat.cur{background:var(--accent-soft)}
.seat.empty{background:none;border-style:dashed;box-shadow:none}
.srow{display:flex;align-items:center;gap:6px;min-width:0}
.srow b{font-size:15px;font-weight:900;white-space:nowrap}
.sc{position:absolute;right:10px;bottom:6px;font-size:20px;font-weight:900}
.stag{align-self:flex-start;font-size:11.5px;font-weight:800;border-radius:999px;padding:1px 8px;background:var(--surface-3);color:var(--text-dim);white-space:nowrap}
.stag.acc{background:var(--accent);color:#fff}
.stag.ok{background:var(--ok-soft);color:var(--ok)}
.stag.nxt{background:#fff;color:var(--accent);box-shadow:inset 0 0 0 1.5px var(--accent)}
.ord{position:absolute;left:-6px;top:-6px;width:22px;height:22px;border-radius:50%;background:var(--text);color:#fff;font-size:12px;font-weight:900;display:flex;align-items:center;justify-content:center}
.av{width:30px;height:30px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;color:#fff;font-size:13px;font-weight:900;flex:0 0 auto}
.av.xs{width:22px;height:22px;font-size:11px}
.av.sm{width:28px;height:28px}
.av.mid{width:40px;height:40px;font-size:17px}
.av.big{width:64px;height:64px;font-size:28px;box-shadow:0 0 0 4px #fff,var(--shadow)}

/* 판 카드 */
.gcard{background:#fff;border:1.5px solid var(--border);border-radius:20px;box-shadow:var(--shadow);padding:14px 15px;display:flex;flex-direction:column;gap:10px;position:relative;min-height:0;overflow:hidden}
.gh{height:40px;display:flex;align-items:center;gap:12px;flex:0 0 auto}
.badge,.mine{white-space:nowrap}
.badge{background:var(--accent);color:#fff;font-weight:800;font-size:12.5px;border-radius:999px;padding:3px 11px}
.rnd{font-weight:800;color:var(--text-dim);font-variant-numeric:tabular-nums;white-space:nowrap}
.mine{background:var(--accent-2);color:#fff;font-weight:800;font-size:12.5px;border-radius:999px;padding:3px 11px}
.kwl{font-size:13px;font-weight:700;color:var(--text-dim);margin-right:-4px}
.kw{font-size:24px;font-weight:900;color:var(--accent);white-space:nowrap}
.tm{font-size:19px;font-weight:900;color:var(--accent);font-variant-numeric:tabular-nums;white-space:nowrap}
.tm small{font-size:13px}
.who{display:inline-flex;align-items:center;gap:5px;font-weight:700;white-space:nowrap}
.who .ic{color:var(--text-dim)}
.nextc{font-size:12.5px;font-weight:700;color:var(--text-dim);background:var(--surface-2);border-radius:999px;padding:3px 10px;white-space:nowrap}
.gbar{height:7px;border-radius:999px;background:var(--bar-bg);overflow:hidden;flex:0 0 auto}
.gbar i{display:block;height:100%;background:var(--bar);border-radius:999px}
.gbody{display:flex;gap:14px;min-height:0;flex:0 0 auto}
.gbody.ctr{justify-content:center}
.cv{background:#fff;border:2px solid #cfc8de;border-radius:14px;position:relative;overflow:hidden;flex:0 0 auto}
.cv.short{height:150px!important}
.cv>svg{position:absolute;inset:0;width:100%;height:100%}

/* 다른 제시어 */
.rr{height:36px;display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:0 6px 0 12px;border-radius:999px;border:1.5px solid var(--border);background:#fff;font-size:13.5px;font-weight:800;white-space:nowrap}
.rr em{font-style:normal;font-size:12.5px;font-weight:900;border-radius:999px;padding:2px 9px;background:var(--surface-3);color:var(--text)}
.rr em.free{background:var(--ok-soft);color:var(--ok)}
.rr.m{height:44px;padding:0 7px 0 10px;gap:5px;font-size:16px}
.rr.off{opacity:.45}
.warnline{display:inline-flex;align-items:center;gap:4px;font-size:12.5px;font-weight:800;color:#b86a00;background:color-mix(in srgb,var(--warn) 14%,#fff);border:1.5px solid color-mix(in srgb,var(--warn) 55%,#fff);border-radius:8px;padding:2px 8px;white-space:nowrap}
.warnline .ic{color:var(--warn)}

/* 힌트 띠 */
.hz{display:flex;align-items:center;gap:8px;min-height:50px;padding:5px 12px;border:1.5px solid var(--accent);background:var(--accent-soft);border-radius:14px;flex:0 0 auto}
.hz>.ic{color:var(--accent);font-size:19px}
.hzl{font-size:13.5px;font-weight:900;color:var(--accent);margin-right:6px;white-space:nowrap}
.hb{height:38px;display:inline-flex;align-items:center;justify-content:center;gap:4px;padding:0 16px;border-radius:999px;background:#fff;border:1.5px solid var(--border);font-size:13.5px;font-weight:800;white-space:nowrap}
.hb.done{background:transparent;border-style:dashed;border-color:#c6b8ee;color:var(--text-dim)}
.hb.done .ic{color:var(--ok)}
.hz.m{min-height:52px;padding:3px 8px;gap:5px}
.hz.m .hzl{margin-right:0;font-size:12.5px}
.hz.m .hb{height:44px;padding:0 10px;flex:1 1 0}
.hz.m>.ic{font-size:17px}
.hz.view{min-height:46px}
.hz.view.m{min-height:42px}
.slots{display:inline-flex;gap:4px}
.slots i{width:28px;height:32px;border-radius:8px;background:#fff;border:1.5px solid #c6b8ee;font-style:normal;font-size:17px;font-weight:900;display:flex;align-items:center;justify-content:center}
.hz.m .slots i{width:25px;height:30px}
.hchip{display:inline-flex;align-items:center;gap:5px;height:32px;padding:0 12px;border-radius:999px;background:#fff;border:1.5px solid #c6b8ee;font-size:13.5px;font-weight:700;white-space:nowrap;margin-left:6px}
.hchip u{text-decoration:none;font-size:11px;font-weight:900;color:#fff;background:var(--accent-2);border-radius:999px;padding:1px 7px;margin-left:2px}
.hnone{font-size:13px;font-weight:700;color:#b5abd0;border:1.5px dashed #c6b8ee;border-radius:999px;height:30px;padding:0 11px;display:inline-flex;align-items:center;white-space:nowrap;margin-left:2px}
.hfloat{position:absolute;left:8px;top:8px;right:8px;display:flex}
.hfloat .hz{background:#f4f0fff2;box-shadow:var(--shadow)}
.hfloat .hzl{display:none}
.hopen{height:36px;display:inline-flex;align-items:center;justify-content:center;gap:5px;padding:0 8px 0 12px;border-radius:999px;border:1.5px solid var(--accent);background:var(--accent-soft);color:var(--accent);font-size:13.5px;font-weight:800;white-space:nowrap}
.hopen em{font-style:normal;font-size:12px;background:#fff;border-radius:999px;padding:1px 8px;color:var(--text)}
.hopen.m{height:44px;font-size:17px;padding:0 7px 0 10px}
.hopen.fl{position:absolute;right:8px;top:8px;box-shadow:var(--shadow)}

/* 도구 */
.side{flex:1;display:flex;flex-direction:column;gap:12px;min-width:0}
.side.demo{gap:8px}
.tgrp{display:flex;flex-direction:column;gap:5px}
.tlab{font-size:11.5px;font-weight:800;color:var(--text-dim)}
.trow{display:flex;gap:8px}
.tl{width:44px;height:44px;border-radius:12px;background:var(--surface-2);border:1.5px solid transparent;display:inline-flex;align-items:center;justify-content:center;font-size:21px;flex:0 0 auto;position:relative}
.tl.on{border-color:var(--accent);background:#fff;color:var(--accent);box-shadow:0 0 0 2px var(--accent-soft)}
.tl.dis{color:#c9c2dc}
.trow.wd{gap:4px}
.trow.wd .tl{width:36px;height:36px}
.tl>i{border-radius:50%;background:var(--text);display:block}
.wdot{width:8px;height:8px}
.tl.colb .ic{font-size:24px}
.tl .cur{position:absolute;right:3px;bottom:3px;width:16px;height:16px;border-radius:50%;box-shadow:0 0 0 2px #fff}
.colw{height:44px;border-radius:12px;background:var(--surface-2);display:flex;align-items:center;gap:8px;padding:0 10px;font-weight:800;font-size:14px}
.colw .ic{font-size:24px}
.colw.sm{height:36px;font-size:13px;justify-content:center}
.colw.sm .ic{font-size:18px}
.sw{width:26px;height:26px;border-radius:8px;box-shadow:0 0 0 2px #fff,0 0 0 3.5px #cfc8de;display:block;flex:0 0 auto}
.sw.rain{background:var(--c)!important;border-radius:50%;box-shadow:0 0 0 2px #fff;position:relative;width:24px;height:24px}
.sw.rain::before{content:"";position:absolute;inset:-6px;border-radius:50%;background:conic-gradient(#e5383b,#f7871f,#f6c90e,#16a34a,#2563eb,#8b5cf6,#e5383b);z-index:-1}
.tl:has(.rain),.colw:has(.rain){isolation:isolate}
.colw .rain{margin:0 8px 0 6px}
.tl.qs>i{width:24px;height:24px}
.side.demo .tl.qs{width:40px;height:40px}
.side.demo .trow{gap:6px}
.giveup{height:40px;border-radius:999px;border:1.5px solid var(--border);display:flex;align-items:center;justify-content:center;gap:6px;font-weight:800;font-size:13.5px;color:var(--text-dim)}
.mt{display:flex;align-items:center;justify-content:space-between;height:46px;flex:0 0 auto;padding:0 6px}
.mt.two{justify-content:center;gap:12px;margin-bottom:6px}
.tg{display:inline-flex;gap:8px}
.dv{width:1.5px;height:26px;background:var(--border);border-radius:2px}
.cpop{position:absolute;left:24px;bottom:58px;background:#fff;border:1.5px solid var(--border);border-radius:14px;box-shadow:var(--shadow-pop);padding:10px;display:flex;flex-direction:column;gap:8px}
.cprow{display:grid;grid-template-columns:repeat(6,36px);gap:8px}
.cprow i{width:36px;height:36px;border-radius:10px;display:block;box-shadow:inset 0 0 0 1.5px #0000001f}
.cprow i.on{box-shadow:0 0 0 2px #fff,0 0 0 4px var(--accent)}
.cpmore{height:36px;border-radius:999px;background:var(--surface-2);display:flex;align-items:center;justify-content:center;gap:6px;font-size:13px;font-weight:800}
.popdemo{padding-top:150px;position:relative}

/* 휴대폰 판 */
.mcard{flex:1;min-height:0;background:#fff;border:1.5px solid var(--border);border-radius:20px;box-shadow:var(--shadow);padding:5px;display:flex;flex-direction:column;gap:6px;overflow:hidden;position:relative}
.mh{height:44px;display:flex;align-items:center;gap:8px;padding:0 6px;flex:0 0 auto}
.mh .kw{font-size:20px}
.mcard>.gbar{margin:0 6px;height:6px}
.mcard>.cv{align-self:center}
.mdock{height:60px;background:#fff;border:1.5px solid var(--border);border-radius:20px;box-shadow:var(--shadow);padding:0 8px;display:flex;align-items:center;gap:8px;flex:0 0 auto}
.mdock.hint{padding:0 3px}
.mdock.hint .hz{flex:1;border:0;background:none}
.emo{width:44px;height:44px;border-radius:50%;border:1.5px solid var(--border);background:var(--surface-2);display:inline-flex;align-items:center;justify-content:center;font-size:21px;flex:0 0 auto}
.inp{flex:1;height:44px;border-radius:14px;border:1.5px solid var(--border);background:var(--surface-2);display:flex;align-items:center;padding:0 12px;color:#b5abd0;font-size:14.5px;min-width:0;white-space:nowrap}
.snd{height:44px;padding:0 15px;border-radius:999px;background:var(--accent);color:#fff;font-weight:800;display:inline-flex;align-items:center;justify-content:center;gap:5px;flex:0 0 auto}
.bubs{position:absolute;left:8px;bottom:8px;display:flex;flex-direction:column;align-items:flex-start;gap:5px}
.bub.fading{opacity:.35}
.bubs.top{bottom:auto;top:8px}
.bubs.top .bub{background:#ffffffd0}
.bub{background:#fffffff2;border:1.5px solid var(--border);border-radius:999px;padding:3px 11px;font-size:13px;font-weight:600;box-shadow:var(--shadow)}
.kb{flex:0 0 auto;margin:0 -8px -8px;background:#d5d8de;padding:8px 4px 10px;display:flex;flex-direction:column;gap:8px}
.kr{display:flex;gap:5px;justify-content:center}
.kr.in{padding:0 17px}
.kr i{flex:1;height:42px;border-radius:6px;background:#fff;font-style:normal;font-size:17px;display:flex;align-items:center;justify-content:center;color:#222;box-shadow:0 1px 0 #9a9da3}
.kr i.w{flex:1.5;background:#aeb3bd;font-size:13px}
.kr i.sp{flex:5}
.kr i.go{background:var(--accent);color:#fff}

/* PC 채팅 */
.pchat{background:#fff;border:1.5px solid var(--border);border-radius:20px;box-shadow:var(--shadow);padding:14px;display:flex;flex-direction:column;gap:10px;min-height:0}
.plog{flex:1;min-height:0;background:var(--chat-bg);border:1.5px solid var(--border);border-radius:14px;padding:10px 12px;overflow:hidden;display:flex;flex-direction:column;justify-content:flex-end;gap:7px}
.plog p{margin:0;display:flex;align-items:center;gap:6px;font-size:14.5px;white-space:nowrap}
.plog .sys{justify-content:center;color:var(--text-dim);font-size:12.5px}
.plog .okl{justify-content:center;color:var(--ok);font-weight:900;background:var(--ok-soft);border-radius:999px;padding:3px 0}
.pin{display:flex;gap:8px;align-items:center}

/* 창 · 알림 */
.popw{position:absolute;background:#fff;border:1.5px solid var(--border);border-radius:16px;box-shadow:var(--shadow-pop);padding:14px;display:flex;flex-direction:column;gap:8px;z-index:5;min-width:200px}
.popw .hb{background:var(--surface-2);height:44px}
.popw .hb.done{background:transparent}
.popt{font-size:15px;font-weight:900}
.popt.ctr{text-align:center;justify-content:center;font-size:17px}
.askb{display:flex;gap:8px}
.btn{height:44px;display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:0 18px;border-radius:999px;border:1.5px solid var(--border);background:var(--surface-2);font-weight:800;font-size:14.5px;white-space:nowrap;flex:1 1 0}
.btn.pri{background:var(--accent);border-color:var(--accent);color:#fff;box-shadow:var(--shadow)}
.btn.white{background:#fff}
.back{position:absolute;inset:0;background:rgba(58,49,86,.42);z-index:4}
.sheet{position:absolute;left:0;right:0;bottom:0;background:#fff;border-radius:22px 22px 0 0;padding:10px 16px 18px;box-shadow:0 -8px 30px rgba(58,49,86,.2);z-index:5;display:flex;flex-direction:column;gap:12px}
.grab{width:36px;height:4px;border-radius:4px;background:#ddd5ee;margin:0 auto}
.sheetrow{display:flex;gap:8px}
.sheetrow .hb{flex:1;height:48px;background:var(--surface-2)}
.sheetrow .hb.done{background:transparent}
.veil{position:absolute;inset:0;background:#ffffffb8}
.ann{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:330px;padding:22px 16px 18px;border-radius:24px;background:linear-gradient(150deg,#fff5fb,#f1fff7);border:2px solid #ffb3d1;box-shadow:var(--shadow-pop);display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center}
.ann.m{width:270px;padding:18px 12px 14px}
.annt{font-size:38px;font-weight:900;line-height:1.15;white-space:nowrap}
.ann.m .annt{font-size:32px}
.annw{font-size:19px;font-weight:900;background:#fff;border:1.5px solid var(--border);border-radius:999px;padding:3px 16px;white-space:nowrap}
.annp{font-size:22px;font-weight:900;color:var(--ok)}
.annp.dim2{font-size:14px;color:var(--text-dim)}
.cf{position:absolute;inset:-34px;pointer-events:none}
.ann.m .cf{inset:-26px}
.cf i{position:absolute;width:10px;height:16px;border-radius:3px}
.annband{min-height:64px;margin:-4px -5px 0;padding:8px 16px;border-radius:16px;background:linear-gradient(150deg,#fff5fb,#f1fff7);border:2px solid #ffb3d1;display:flex;align-items:center;gap:12px;flex:0 0 auto}
.annband .annt{font-size:28px}
.annband.m{min-height:56px;margin:0;padding:6px 10px;gap:7px}
.annband.m .annt{font-size:20px}
.annband.m .annw{font-size:13px;padding:2px 9px}
.annband.m .annp{font-size:16px}
.annfull{flex:1;margin:-4px -5px;border-radius:16px;background:linear-gradient(150deg,#fff5fb,#f1fff7);border:2px solid #ffb3d1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;position:relative;overflow:hidden}
.annfull.m{margin:0}
.annfull .cf{inset:30px}
.annfull .annt{font-size:52px}
.annfull.m .annt{font-size:36px}
.thumb{width:190px;height:190px;background:#fff;border:2px solid #cfc8de;border-radius:14px;position:relative;margin-bottom:6px}
.annfull.m .thumb{width:150px;height:150px}
.thumb svg{position:absolute;inset:0;width:100%;height:100%}
.nd{display:inline-flex;gap:5px;align-items:center}
.nd i{width:10px;height:10px;border-radius:50%;background:var(--accent)}
.nd i.off{background:#ddd3fb}
.toast{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);background:#fff;border:1.5px solid var(--accent);color:var(--accent);border-radius:999px;padding:8px 20px;font-size:17px;font-weight:900;display:flex;align-items:center;gap:8px;box-shadow:var(--shadow-pop);white-space:nowrap}
.toast.big{color:var(--text);border-color:var(--border)}

/* 요약 */
.sum{display:grid;grid-template-columns:1fr 1fr 1fr;border:1.5px solid #ffb3d1;background:linear-gradient(150deg,#fff5fb,#f1fff7);border-radius:14px;flex:0 0 auto}
.cell{padding:9px 16px;display:flex;flex-direction:column;gap:1px;min-width:0}
.cell+.cell{border-left:1.5px solid #f6d5e4}
.cell small{font-size:12px;font-weight:800;color:var(--text-dim)}
.cell .v{display:flex;align-items:center;gap:6px;font-size:19px;font-weight:900;white-space:nowrap;height:28px}
.kwv{color:var(--accent)}
.plus{font-style:normal;color:var(--ok);font-weight:900}
.sum.m .cell{padding:7px 8px}
.sum.m .cell .v{font-size:15px;gap:4px}
.sum.m{grid-template-columns:1.15fr 1fr 1fr}
.board{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:320px;background:#fff;border:1.5px solid var(--border);border-radius:18px;box-shadow:var(--shadow-pop);padding:12px;display:flex;flex-direction:column;gap:4px}
.board.m{width:280px;padding:10px}
.bh{display:flex;align-items:baseline;gap:8px;padding:0 6px 6px}
.bh small,.bn small{font-size:12px;font-weight:800;color:var(--text-dim)}
.bh b{font-size:22px;font-weight:900}
.br{height:36px;display:flex;align-items:center;gap:7px;padding:0 10px;border-radius:10px;background:var(--surface-2);font-size:15px}
.board.m .br{height:32px}
.br.hit{background:var(--ok-soft)}
.bn{display:flex;align-items:center;gap:7px;padding:8px 6px 0;font-size:15px}

/* 결과 */
.pcenter{display:flex;flex-direction:column;gap:12px;min-height:0}
.pcenter .pchat{flex:1}
.rcard{background:#fff;border:1.5px solid var(--border);border-radius:20px;box-shadow:var(--shadow);padding:14px 15px;display:flex;flex-direction:column;gap:10px;flex:0 0 auto}
.win{height:46px;border:1.5px solid #ffb3d1;background:linear-gradient(150deg,#fff5fb,#f1fff7);border-radius:14px;display:flex;align-items:center;gap:10px;padding:0 16px;font-size:20px;font-weight:900;flex:0 0 auto}
.tro{font-size:22px}.wl{color:var(--ok);font-size:14px}
.rks{display:flex;flex-direction:column;gap:6px}
.rks.two{display:grid;grid-template-columns:1fr 1fr;grid-auto-flow:column;grid-template-rows:repeat(3,auto);gap:6px 10px}
.rks.three{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px 10px}
.rk{height:40px;display:flex;align-items:center;gap:8px;padding:0 14px;border-radius:12px;background:var(--surface-2);font-size:16.5px}
.rk.first{background:linear-gradient(150deg,#fff5fb,#f1fff7);box-shadow:inset 0 0 0 1.5px #ffb3d1}
.rk.me{box-shadow:inset 0 0 0 2px var(--accent-2)}
.rno{font-size:12.5px;font-weight:800;color:var(--text-dim);min-width:34px;white-space:nowrap}
.pt{font-size:17px;font-weight:900}
.rks.tight .rk{height:36px}
.award{height:44px;border-radius:12px;border:1.5px solid var(--accent);background:var(--accent-soft);display:flex;align-items:center;gap:8px;padding:0 14px;font-size:15.5px;flex:0 0 auto}
.award small{font-weight:900;color:var(--accent);font-size:13px}
.award .ic{color:var(--accent);font-size:19px}
.award .dim{font-size:13px;font-weight:700}
.rbtns{display:flex;gap:10px;flex:0 0 auto}
.rbtns .btn{flex:0 0 auto;height:44px;padding:0 24px;font-size:15.5px}
.mcard .rbtns .btn{flex:1 1 0}
.mcard:has(.win){padding:10px;gap:8px}
.gal{display:grid;grid-template-columns:repeat(10,1fr);gap:8px;flex:0 0 auto}
.mcard .gal{grid-template-columns:repeat(3,1fr)}
.gi{display:flex;flex-direction:column;align-items:center;font-size:12.5px;line-height:1.3;min-width:0}
.gi b{font-weight:800;white-space:nowrap}
.gi small{font-size:11.5px;font-weight:800}
.gt{width:100%;aspect-ratio:1;background:#fff;border:1.5px solid #cfc8de;border-radius:10px;position:relative;margin-bottom:2px}
.mcard .gt{width:68px}
.gt svg{position:absolute;inset:0;width:100%;height:100%}
.pager{display:flex;align-items:center;justify-content:center;gap:8px;font-size:12px;font-weight:800;flex:0 0 auto}
.nd.pg i{width:7px;height:7px}
.nd.pg i:nth-child(n+3){display:none}
.nd.pg i:first-child{background:var(--accent)}

/* 다른 제시어 상태 */
.rrgrid{display:grid;grid-template-columns:repeat(4,auto);gap:10px 22px;justify-content:start;align-items:start}
.rrgrid>div{display:flex;flex-direction:column;align-items:flex-start;gap:6px}
.rrgrid small{font-size:12px;font-weight:800;color:var(--text-dim)}
.rrgrid.m{gap:10px 12px}

/* 순서 */
.ordstrip{display:flex;align-items:center;gap:6px;min-height:40px;padding:4px 12px;border-radius:14px;background:var(--surface-2);flex:0 0 auto;font-size:13px}
.ordstrip small{font-size:12px;font-weight:800;color:var(--text-dim);margin-right:4px;white-space:nowrap}
.oi{display:inline-flex;align-items:center;gap:4px;height:30px;padding:0 9px 0 4px;border-radius:999px;font-weight:800;white-space:nowrap}
.oi.done{opacity:.5}
.oi.done .ic{color:var(--ok)}
.oi.now{background:#fff;box-shadow:inset 0 0 0 1.5px var(--accent)}
.oi.wait{border:1.5px dashed #c6b8ee;color:var(--text-dim)}
.oi em{font-style:normal;font-size:11.5px}
.arr{width:5px;height:5px;border-top:1.5px solid #b5abd0;border-right:1.5px solid #b5abd0;transform:rotate(45deg);flex:0 0 auto}
.ordstrip.m{padding:2px 6px;gap:3px;min-height:34px;margin:0 2px}
.ordstrip.m .oi{padding:0 4px;height:28px;gap:1px}
.ordstrip.m .oi.done .ic{display:none}
.ordstrip.m small{font-size:11px;margin-right:2px}
body:has(section:target) section:not(:target),body:has(section:target) .intro{display:none}
`;

const SYMBOLS = `<svg width="0" height="0" style="position:absolute">
 <symbol id="pencil" viewBox="0 0 24 24"><path d="M21.2 6.8a1 1 0 0 0-4-4L3.8 16.2a2 2 0 0 0-.5.8L2 21.4a.5.5 0 0 0 .6.6l4.4-1.3a2 2 0 0 0 .8-.5zM15 5l4 4"/></symbol>
 <symbol id="eraser" viewBox="0 0 24 24"><path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21M22 21H7M5 11l9 9"/></symbol>
 <symbol id="bucket" viewBox="0 0 24 24"><path d="m19 11-8-8-8.6 8.6a2 2 0 0 0 0 2.8l5.2 5.2c.8.8 2 .8 2.8 0zM5 2l5 5M2 13h15M22 20a2 2 0 1 1-4 0c0-1.6 1.7-2.4 2-4 .3 1.6 2 2.4 2 4z"/></symbol>
 <symbol id="pipette" viewBox="0 0 24 24"><path d="m2 22 1-1h3l9-9M3 21v-3l9-9M15 6l3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3z"/></symbol>
 <symbol id="undo" viewBox="0 0 24 24"><path d="M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></symbol>
 <symbol id="redo" viewBox="0 0 24 24"><path d="m15 14 5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/></symbol>
 <symbol id="redo2" viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5"/></symbol>
 <symbol id="trash" viewBox="0 0 24 24"><path d="M3 6h18M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2M10 11v6M14 11v6"/></symbol>
 <symbol id="refresh" viewBox="0 0 24 24"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8M21 3v5h-5M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16M8 16H3v5"/></symbol>
 <symbol id="bulb" viewBox="0 0 24 24"><path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5M9 18h6M10 22h4"/></symbol>
 <symbol id="flag" viewBox="0 0 24 24"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7"/></symbol>
 <symbol id="chat" viewBox="0 0 24 24"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22z"/></symbol>
 <symbol id="users" viewBox="0 0 24 24"><circle cx="9" cy="7" r="4"/><path d="M2 21v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2M16 3.1a4 4 0 0 1 0 7.8M22 21v-2a4 4 0 0 0-3-3.9"/></symbol>
 <symbol id="menu" viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></symbol>
 <symbol id="send" viewBox="0 0 24 24"><path d="m22 2-7 20-4-9-9-4zM22 2 11 13"/></symbol>
 <symbol id="smile" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/></symbol>
 <symbol id="check" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></symbol>
 <symbol id="more" viewBox="0 0 24 24"><path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.2"/></symbol>
 <symbol id="alert" viewBox="0 0 24 24"><path d="m21.7 18-8-14a2 2 0 0 0-3.4 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3zM12 9v4M12 17h.01"/></symbol>
 <symbol id="brush" viewBox="0 0 24 24"><path d="m14.6 12.6 6.8-6.8a2 2 0 0 0-3-3l-6.8 6.8M7 14.9c-1.7 0-3 1.4-3 3 0 1.4-2.5 1.5-2 2 1 1.1 2.5 2 4 2 2.200 0 4-1.800 4-4a3 3 0 0 0-3-3z"/></symbol>
 <symbol id="palette" viewBox="0 0 24 24"><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.93 0 1.65-.75 1.65-1.69 0-.44-.18-.83-.44-1.12-.29-.29-.44-.65-.44-1.13a1.64 1.64 0 0 1 1.67-1.67h2c3.05 0 5.55-2.5 5.55-5.55C21.97 6.01 17.46 2 12 2z"/><circle cx="13.5" cy="6.5" r="1.7" fill="#e5383b" stroke="none"/><circle cx="17.3" cy="10.5" r="1.7" fill="#2563eb" stroke="none"/><circle cx="8.5" cy="7.5" r="1.7" fill="#16a34a" stroke="none"/><circle cx="6.5" cy="12.5" r="1.7" fill="#f6c90e" stroke="none"/></symbol>
</svg>`;

const CSS2 = `
/* ── 최종본(12-05) 더한 것 ── */
.g3{display:grid!important;grid-template-columns:1fr auto 1fr;align-items:center;gap:12px}
.gl,.gr{display:flex;align-items:center;gap:10px;min-width:0}
.gc{display:flex;align-items:center;justify-content:center;gap:8px;min-width:0}
.mh.g3{gap:6px}
.mh .gl,.mh .gr{gap:2px}
.rr2{position:relative;width:28px;height:28px;border-radius:50%;border:1.5px solid var(--border);background:#fff;display:inline-flex;align-items:center;justify-content:center;font-size:14px;flex:0 0 auto;color:var(--text-dim)}
.rr2::after{content:"";position:absolute;inset:-8px}
.rrgh{display:block;width:37px;flex:0 0 auto}
.rr2 em{position:absolute;right:-9px;bottom:-6px;min-width:20px;height:14px;padding:0 4px;border-radius:999px;font-style:normal;font-size:9.5px;font-weight:900;background:var(--surface-3);color:var(--text);display:flex;align-items:center;justify-content:center;box-shadow:0 0 0 2px #fff;white-space:nowrap}
.rr2 em.free{background:var(--ok-soft);color:var(--ok)}
.rr2.m{width:28px;height:28px;font-size:14px}
.rr2.off{background:var(--surface-3);color:#b5abd0;border-color:transparent}
.rr2.off em{color:#b5abd0;background:#e4dcf5}
.rr2.deny{border-color:var(--bad);color:var(--bad);background:color-mix(in srgb,var(--bad) 10%,#fff);animation:shake 1.8s infinite}
.rr2.deny em{background:var(--bad);color:#fff}
@keyframes shake{0%,22%,100%{transform:translateX(0)}4%{transform:translateX(-4px)}8%{transform:translateX(4px)}12%{transform:translateX(-3px)}16%{transform:translateX(3px)}20%{transform:translateX(-1px)}}
.rrw{position:relative;display:inline-flex;margin-right:9px}
.denytip{position:absolute;top:calc(100% + 9px);left:50%;transform:translateX(-50%);display:inline-flex;align-items:center;gap:4px;height:28px;padding:0 10px;border-radius:999px;background:#fff;border:1.5px solid var(--bad);color:var(--bad);font-size:12.5px;font-weight:800;white-space:nowrap;box-shadow:var(--shadow-pop);z-index:6}
.hz.give{justify-content:center;gap:10px}
.hz.give .hb{width:176px;gap:6px;padding:0 10px}
.hz.give .hb .ic{font-size:16px;color:var(--accent)}
.hz.give .hb.done .ic{color:var(--ok)}
.hz.give .hb b{font-weight:900;color:var(--text)}
.hz.give.m{gap:6px;padding:3px 4px}
.hz.give.m .hb{flex:1 1 0;width:auto;padding:0 4px;gap:4px;height:44px}
.hz.view2{justify-content:center;position:relative;height:46px;min-height:46px;gap:10px}
.hz.view2.m{height:44px;min-height:44px;padding:3px 6px;gap:6px}
.hz.view2 .hchip{margin-left:0}
.hnone2{display:inline-flex;gap:5px;align-items:center;color:#b5abd0;font-weight:700;font-size:13px}
.hnone2 .ic{color:#c6b8ee;font-size:16px}
.slots.sm{gap:3px}
.slots.sm i{width:20px!important;height:28px!important;font-size:14px;border-radius:6px}
.slots.sw5{display:grid;grid-template-columns:repeat(5,28px);gap:6px 4px}
.hchip.long{max-width:196px;gap:6px;min-width:0}
.hchip.long .el{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;font-weight:800;letter-spacing:1px}
.chev{width:6px;height:6px;border-top:2px solid var(--accent);border-right:2px solid var(--accent);transform:rotate(45deg);flex:0 0 auto;margin:0 2px 0 0}
.newdot{position:absolute;right:10px;top:-9px;text-decoration:none;font-size:11px;font-weight:900;color:#fff;background:var(--accent-2);border-radius:999px;padding:1px 8px;box-shadow:0 0 0 2px #fff}
.shint{display:flex;flex-direction:column;align-items:center;gap:12px}
.sheet .sheetrow .btn{flex:1}
.tbar{display:flex;align-items:center;justify-content:center;gap:14px;height:46px;flex:0 0 auto}
.giveup2{height:34px;padding:0 13px;border-radius:999px;border:1.5px solid var(--border);display:inline-flex;align-items:center;justify-content:center;gap:5px;font-weight:800;font-size:13px;color:var(--text-dim);white-space:nowrap;flex:0 0 auto}
.giveup2.wide{height:40px}
.gbody.flank{align-items:stretch;gap:14px}
.fcol{width:96px;display:flex;flex-direction:column;gap:8px}
.tl.ghost{background:none}
.annfoot{display:flex;flex-direction:column;align-items:center;gap:12px;margin-top:10px}
.nxt{display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 14px;border-radius:999px;background:#fff;border:1.5px solid var(--border);font-size:14.5px;white-space:nowrap}
.nxt small{font-size:12px;font-weight:800;color:var(--text-dim)}
.nxt .ic{color:var(--accent)}
.annt.dimt{color:var(--text)}
.annp.none{font-size:15px;color:var(--text-dim)}
.annfull.time,.annfull.giveup{background:var(--surface-2);border-color:var(--border)}
.vt{font-size:19px;font-weight:900;white-space:nowrap}
.mh .vt{font-size:16.5px}
.vdots{display:inline-flex;align-items:center;gap:4px;white-space:nowrap}
.vdots i{width:10px;height:10px;border-radius:50%;border:1.5px solid #c6b8ee;display:block}
.vdots i.on{background:var(--accent);border-color:var(--accent)}
.vdots b{font-size:12.5px;font-weight:800;color:var(--text-dim);margin-left:4px;font-variant-numeric:tabular-nums}
.vdots.m i{display:none}
.vdots.m b{margin:0;font-size:14px}
.vgrid{display:grid;gap:10px;justify-content:center;align-content:center;flex:1 1 0;min-height:0}
.vgrid.n12{grid-template-columns:repeat(4,132px)}
.vgrid.n20{grid-template-columns:repeat(5,93px);gap:8px 10px}
.mcard .vgrid{gap:6px}
.mcard .vgrid.n12{grid-template-columns:repeat(4,76px)}
.mcard .vgrid.n20{grid-template-columns:repeat(5,61px);gap:9px 6px}
.vi{display:flex;flex-direction:column;align-items:center;min-width:0;font-size:12.5px;line-height:1.3}
.vcap{display:flex;align-items:center;justify-content:center;gap:4px;max-width:100%;white-space:nowrap;font-size:12.5px;margin-top:2px}
.vcap .av.xs{width:18px;height:18px;font-size:10px}
.vcap small{font-size:11.5px;font-weight:700;color:var(--text-dim);margin-left:2px}
.mcard .vcap{font-size:11.5px;gap:3px}
.mcard .vcap .av.xs{width:16px;height:16px;font-size:9px}
.vav{position:absolute;left:3px;top:3px;width:18px!important;height:18px!important;font-size:9.5px!important;box-shadow:0 0 0 2px #fff;z-index:1}
.vi.own .vcap{opacity:.55}
.hgrp{display:flex;flex-direction:column;gap:6px;flex:0 0 auto}
.gcard>.hgrp{gap:8px}
.mcard>.hgrp>.gbar{margin:0 6px;height:6px}
.gcard:has(>.hgrp),.mcard:has(>.hgrp){justify-content:space-evenly}
.mgrid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.mi{display:flex;flex-direction:column;align-items:center;gap:5px}
.mi .tl{width:56px;height:52px}
.mi small{font-size:12px;font-weight:800;color:var(--text)}
.giveupRow{flex:0 0 auto;color:var(--text-dim)}
.mcard .vi{font-size:11.5px}
.vgrid .gt{width:100%!important;margin-bottom:2px;border-width:2px}
.vi.on .gt{border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft)}
.vck{position:absolute;top:-8px;right:-6px;width:22px;height:22px;border-radius:50%;background:var(--accent);color:#fff;border:2px solid var(--surface);display:inline-flex;align-items:center;justify-content:center;font-size:13px;z-index:2;box-shadow:0 2px 6px rgba(58,49,86,.18)} /* 라이어 투표 체크 딱지(.cb)와 같은 부품 */
.vck .ic{stroke-width:3}
.vi.own .gt svg{opacity:.3}
.vmine{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);font-size:11.5px;font-weight:800;color:var(--text-dim);background:#fff;border:1.5px solid var(--border);border-radius:999px;padding:1px 8px;white-space:nowrap}
.mcard .vmine{font-size:10.5px;padding:0 6px}
.vfoot{display:flex;justify-content:center;flex:0 0 auto}
.btn.skip{flex:0 0 auto;min-width:160px}
.award2{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;height:52px;border-radius:12px;border:1.5px solid var(--accent);background:var(--accent-soft);padding:0 14px;gap:8px;flex:0 0 auto;font-size:15.5px}
.al{display:flex;gap:6px;align-items:center;min-width:0}
.al small{font-weight:900;color:var(--accent);font-size:13.5px;white-space:nowrap}
.al .ic{color:var(--accent);font-size:20px}
.ac{display:flex;gap:6px;align-items:center;font-size:17px}
.ar{display:flex;gap:7px;align-items:center;justify-content:flex-end;font-size:13.5px;min-width:0;white-space:nowrap}
.ar b{font-weight:800}
.ar em{font-style:normal;font-weight:900;color:var(--accent)}
.award2 .gt{width:40px!important;margin:0;border-radius:8px;flex:0 0 auto}
.award2.m{padding:0 10px;gap:4px}
.award2.m .ar{gap:5px;font-size:12.5px}
.award2.m .gt{width:36px!important}
.rks.two8{display:grid;grid-template-columns:1fr 1fr;grid-auto-flow:column;grid-template-rows:repeat(4,auto);gap:6px}
.rks.two8 .rk{height:38px;padding:0 8px;gap:5px;font-size:14.5px}
.rks.two8 .rno{min-width:24px;font-size:11.5px}
.rks.two8 .av.sm{width:24px;height:24px;font-size:11px}
.rks.two8 .pt{font-size:14.5px}
.rrgrid{grid-template-columns:repeat(5,auto);padding-bottom:38px}
.popw.ask{min-width:232px}

.vgrid.pg{gap:10px}
.mcard .vgrid.pg{gap:8px}
.vgrid.pg .gt{margin-bottom:0;border-radius:14px}
.vav.lg{width:26px!important;height:26px!important;font-size:13px!important;left:6px;top:6px}
.mcard .vav{width:22px!important;height:22px!important;font-size:11px!important;left:4px;top:4px}
.mcard .vck{width:20px;height:20px;top:-7px;right:-5px}
.vpgr{display:flex;align-items:center;justify-content:center;gap:14px;height:28px;flex:0 0 auto}
.vpgr.none{height:0}
.mcard .vpgr{height:24px}
.pgd{display:inline-flex;align-items:center;gap:8px}
.pgd i{width:10px;height:10px;border-radius:999px;background:#ddd5ee;display:flex;align-items:center;justify-content:center;color:#fff}
.pgd i.cur{width:26px;background:var(--accent)}
.pgd i.pk{width:18px;height:18px;background:#fff;border:2px solid var(--accent);color:var(--accent)}
.pgd i.pk.cur{width:30px;background:var(--accent);color:#fff}
.pgd i .ic{width:11px;height:11px;stroke-width:3.4}
.pgb{width:44px;height:28px;display:inline-flex;align-items:center;justify-content:center;border-radius:999px;border:1.5px solid var(--border);background:#fff;color:var(--text)}
.pgb .ic{width:16px;height:16px}
.pgb.dis{opacity:.35}
.cv.zoom>svg{transform:scale(1.8);transform-origin:68% 74%}
.cv.zoom.z400>svg{transform:scale(4);transform-origin:76% 80%}
.zchip small{margin-left:5px;font-size:10.5px;font-weight:700;opacity:.8}
.zchip{position:absolute;left:8px;top:8px;height:26px;padding:0 10px;border-radius:999px;background:rgba(58,49,86,.82);color:#fff;font-size:12.5px;font-weight:800;display:inline-flex;align-items:center;z-index:2}
.zreset{position:absolute;right:6px;top:6px;height:44px;padding:0 14px;border-radius:999px;background:#fff;border:1.5px solid var(--border);box-shadow:var(--shadow);font-size:13.5px;font-weight:800;display:inline-flex;align-items:center;gap:5px;z-index:2}
.zreset .ic{width:16px;height:16px}
.sheet.chatsh{padding:10px 10px 10px;gap:8px}
.clog{height:232px;background:var(--chat-bg);border:1.5px solid var(--border);border-radius:14px;padding:10px 18px 10px 12px;overflow:hidden;display:flex;flex-direction:column;justify-content:flex-end;gap:9px;position:relative}
.clog p{margin:0;display:flex;align-items:center;gap:6px;font-size:14.5px;white-space:nowrap}
.clog .sbar{position:absolute;right:5px;top:46%;width:4px;height:46%;border-radius:4px;background:#c9bfe6}
.mdock.in{border:0;box-shadow:none;padding:0;height:48px}
`;
const SYM2 = SYMBOLS.replace('</svg>', ` <symbol id="left" viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></symbol>
 <symbol id="right" viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"/></symbol>
 <symbol id="shrink" viewBox="0 0 24 24"><path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/></symbol>
 <symbol id="crown" viewBox="0 0 24 24"><path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294zM5 21h14"/></symbol>
 <symbol id="skip" viewBox="0 0 24 24"><path d="M5 4l10 8-10 8zM19 5v14"/></symbol>
</svg>`);
const sec = (id, title, small, why, body) => `<section id="${id}"><h2>${title}${small ? ` <small>${small}</small>` : ''}</h2><p class="why">${why}</p>${body}</section>`;

const html = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>샘플 12-05 — 캐치마인드 최종본</title>
<link rel="stylesheet" href="../../../node_modules/pretendard/dist/web/variable/pretendardvariable.css">
<style>${CSS}${CSS2}</style>
</head>
<body>
${SYM2}
<div class="wrap">
<div class="intro">
<h1>샘플 — 캐치마인드 최종본 (2026-12-05)</h1>
<p class="lead">12-05 에 고르신 안과 다시 만들라고 하신 것을 합친 한 벌입니다. 왼쪽이 PC(1280×720 을 줄인 그림), 오른쪽이 휴대폰(실제 크기). 12-05 두 번째 말씀(F1 은 A안, 새로고침 작게, 세로 간격 고르게, 투표에 그린 사람 보이기)까지 반영했습니다. 이대로 좋은지만 봐 주시면 됩니다. 어느 화면에도 스크롤이 없습니다.</p>
<table class="t">
<tr><th>화면</th><th>12-05 에 하신 말</th><th>이 최종본</th></tr>
<tr><td>F1 그리는 사람</td><td>C1-1. 힌트 주기와 고치기가 가운데가 아니라 아쉽다, 좌우 대칭이 좋다</td><td>제시어를 한가운데로, 힌트 단추 셋을 같은 폭으로 가운데에, 도구 줄도 가운데에</td></tr>
<tr><td>F2 색 단추</td><td>C2-1</td><td>그대로</td></tr>
<tr><td>F3 맞히는 사람</td><td>C3-1. 힌트 자리를 미리 빼 두고 정렬, 긴 힌트 표기도 정하기</td><td>힌트 띠는 처음부터 같은 높이로 있고 내용은 가운데, 휴대폰 9글자부터는 줄여 쓰고 누르면 창</td></tr>
<tr><td>F4 정답 알림</td><td>C4-3. 차례 끝 요약은 필요 없다, 다음 차례를 여기에 작게</td><td>판 전체가 바뀌는 알림 + 다음 차례, 요약 화면 없음</td></tr>
<tr><td>F5 차례</td><td>C8-3</td><td>순서 숨김, 차례가 올 때 크게</td></tr>
<tr><td>F6 다른 제시어</td><td>C7-1. 새로고침 아이콘만, 내 포인트는 안 보여도 됨, 모자라면 회색, 누르면 빨갛게 흔들리고 알림</td><td>아이콘 + 값 딱지, 회색 꺼짐, 빨강 흔들림 + "포인트 부족"</td></tr>
<tr><td>F7 그림왕 투표</td><td>결과 직전에 그림들을 간략히 보여 주고 하나에 투표, 필수 아님</td><td>새 화면 (12장, 20장). 그린 순서대로, 그림 모서리 프로필 딱지, 많으면 쪽 넘김</td></tr>
<tr><td>F8 결과</td><td>C6-1. 붓 아이콘이 이상하다, 그림왕은 투표로</td><td>순위 + 그림왕 한 줄(왕관, 뽑힌 그림, 표 수)</td></tr>
</table>
</div>
${sec('f1', 'F1. 그리는 사람', '제시어, 힌트 주기, 그림판, 도구', '가운데 맞춤과 좌우 대칭으로 다시 짰습니다.', f1)}
${sec('f2', 'F2. 색 바꾸기 단추', '', '', f2)}
${sec('f3', 'F3. 맞히는 사람', '힌트 띠, 자판이 열렸을 때, 긴 힌트', '', f3)}
${sec('f4', 'F4. 정답 알림', '다음 차례까지', '', f4)}
${sec('f5', 'F5. 차례 알림', '', '', f5)}
${sec('f6', 'F6. 다른 제시어', '첫 번 무료, 그다음 3P 부터 1P 씩', '', f6)}
${sec('f7', 'F7. 그림왕 투표', '새 화면', '', f7)}
${sec('f8', 'F8. 게임 결과', '', '', f8)}
</div>
<script>{const o=new URLSearchParams(location.search).get('only');if(o)document.querySelectorAll('section,.intro,table.t,h1,nav').forEach(e=>{if(e.id!==o)e.style.display='none'})}</script>
<script>if(location.search.includes('check')){const bad=[];document.querySelectorAll('.pc,.phf,.gcard,.mcard,.pchat,.mdock,.hz,.mh,.gh,.vgrid,.sheet').forEach(e=>{if(e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+1)bad.push(e.className+' '+e.scrollWidth+'/'+e.clientWidth+' '+e.scrollHeight+'/'+e.clientHeight)});document.title='CHECK '+bad.length+' :: '+bad.join(' | ')}</script>
</body></html>
`;
writeFileSync(OUT, html, 'utf8');
console.log('ok', html.length);
