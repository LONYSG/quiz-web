// 라이어 최종본 샘플 생성기 — node gen-liar-final.mjs <samples dir>
import fs from 'node:fs';
import path from 'node:path';
const dir = process.argv[2];
const src = fs.readFileSync(path.join(dir, 'liar.html'), 'utf8');
const baseCss = src.slice(src.indexOf('<style>') + 7, src.indexOf('</style>'));

const svg = (w, d) => `<svg class="ic" width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
  smile: svg(22, '<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><path d="M9 9h.01"/><path d="M15 9h.01"/>'),
  send: svg(16, '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>'),
  people: svg(18, '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>'),
  menu: svg(18, '<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/>'),
  box: svg(20, '<path d="m9 12 2 2 4-4"/><path d="M5 7c0-1.1.9-2 2-2h10a2 2 0 0 1 2 2v12H5V7Z"/><path d="M22 19H2"/>'),
  check: svg(13, '<path d="M20 6 9 17l-5-5"/>'),
  user: svg(20, '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>'),
  gavel: svg(20, '<path d="m14.5 12.5-8 8a2.119 2.119 0 1 1-3-3l8-8"/><path d="m16 16 6-6"/><path d="m8 8 6-6"/><path d="m9 7 8 8"/><path d="m21 11-8-8"/>'),
  ask: svg(20, '<path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>'),
};

const ALL = [
  { id: 'me', n: '감자튀김', c: 0, s: 3 },
  { id: 'mint', n: '민트초코', c: 1, s: 2 },
  { id: 'dawn', n: '새벽두시', c: 3, s: 4 },
  { id: 'tiger', n: '호랑이기운', c: 5, s: 1 },
  { id: 'ramen', n: '라면물조절', c: 6, s: 2 },
  { id: 'off', n: '퇴근요정', c: 7, s: 3 },
  { id: 'gyul', n: '귤까는중', c: 2, s: 2 },
  { id: 'mon', n: '월요병', c: 4, s: 0 },
  { id: 'cheese', n: '치즈돈까스', c: 8, s: 5 },
  { id: 'cat', n: '고양이집사', c: 9, s: 1 },
];
const P = Object.fromEntries(ALL.map((p) => [p.id, p]));
// 설명 순서
const ORD6 = ['mint', 'dawn', 'me', 'tiger', 'ramen', 'off'];
const ORD10 = ['mint', 'dawn', 'me', 'tiger', 'ramen', 'off', 'gyul', 'mon', 'cheese', 'cat'];
const T1 = {
  mint: '학교 앞에서 자주 먹었죠', dawn: '쫄깃쫄깃합니다', me: '빨갛고 매콤해요', tiger: '뜨거울 때 먹어야 맛있어요',
  ramen: '어묵이랑 같이 나오고 남은 국물에 튀김을 찍어 먹으면 진짜 맛있어서 저는 꼭 튀김을 같이 시킵니다', off: '튀김 찍어 먹으면 최고',
  gyul: '포장마차 하면 생각나요', mon: '매운맛 단계를 고를 수 있어요', cheese: '치즈 올리면 더 맛있음',
  cat: '밀이냐 쌀이냐로 늘 싸우는 음식인데 저는 무조건 쌀 쪽입니다',
};
const T2 = {
  mint: '요즘은 로제 맛도 있어요', dawn: '길쭉하게 생겼어요', me: '분식집 대표 메뉴', tiger: '누구나 좋아하는 맛이죠',
  ramen: '라면 사리를 넣어 먹기도 해요', off: '순대랑 세트로 팔아요',
};
const TX = { ...T1, dawn: '' };
const nk = (id, cls = '') => `<b class="nk ${cls}" style="color:var(--p${P[id].c})">${P[id].n}</b>`;
const av = (id, cls = '') => `<i class="av ${cls}" style="background:var(--p${P[id].c})">${P[id].n[0]}</i>`;
const meTag = '<em class="metag">나</em>';
const dots3 = '<span class="dots"><i></i><i></i><i></i></span>';
const CB = `<i class="cb">${I.check}</i>`;
const NOSUB = '<em class="nosub">미제출</em>';

function seats(ord, me, turn) {
  const ids = ['me', ...ALL.map((p) => p.id).filter((x) => x !== 'me' && ord.includes(x))];
  const seat = (id) => `<div class="seat${id === me ? ' me' : ''}${id === turn ? ' turn' : ''}">${av(id)}<b class="seat-n" style="color:var(--p${P[id].c})">${P[id].n}</b><span class="seat-s">${P[id].s}</span></div>`;
  const pad = (a) => a.concat(Array(6 - a.length).fill('<div class="seat empty"></div>')).join('');
  return [`<aside class="seats">${pad(ids.slice(0, 6).map(seat))}</aside>`, `<aside class="seats">${pad(ids.slice(6).map(seat))}</aside>`];
}
const STEPS = ['설명', '토론', '투표', '변론', '결과'];
function hdr(pcMode, step, time, pct, o = {}) {
  const low = o.low ? ' low' : '';
  const lt = time ? `<span class="lt${low}">${time}</span>` : '';
  const sub = o.sub ? `<span class="sub${o.warn ? ' warn' : ''}">${o.sub}</span>` : '';
  const bar = `<div class="bar${low}"><span style="width:${pct}%"></span></div>`;
  const fool = o.fool ? '<span class="sub foolc">바보형</span>' : '';
  if (pcMode) {
    return `<header class="lh"><span class="badge">라이어 게임</span><span class="rd">2 / 5판</span>${fool}${sub}<ol class="steps">${STEPS.map((s, i) => `<li class="${i === step ? 'on' : i < step ? 'done' : ''}">${s}</li>`).join('')}</ol><span class="sp"></span>${lt}</header>${bar}`;
  }
  return `<header class="lh"><span class="rd">2 / 5판</span><span class="stepc">${STEPS[step]}</span>${fool}${sub}<span class="sp"></span>${lt}</header>${bar}`;
}
function kw(role, hero) {
  const wd = role === 'liar' ? '<strong class="wd sent">당신은 라이어입니다.</strong>' : role === 'was' ? '<strong class="wd sent">당신이 라이어였습니다.</strong>' : role === 'fool' ? '<strong class="wd">떡꼬치</strong>' : '<strong class="wd">떡볶이</strong>';
  const fake = role === 'was' ? '<span class="fake">받은 단어 <s>떡꼬치</s></span>' : '';
  return `<div class="kw${hero ? ' hero' : ' band'}${role === 'liar' || role === 'was' ? ' liar2' : ''}${role === 'was' ? ' was' : ''}"><span class="tp">주제 <b>음식</b></span>${wd}${fake}</div>`;
}
/** 설명 표. o: {texts, upto(이 번호까지 씀), turn(id), me, vote, picked, pc, clickHint} */
function table(ord, o) {
  const n = ord.length;
  const two = !o.pc && n > 6;
  const rows = Math.ceil(n / 2);
  const li = ord.map((id, i) => {
    const done = o.upto === undefined || i < o.upto;
    const cls = [id === o.turn ? 'turn' : done ? 'done' : 'wait', id === o.me ? 'me' : '', o.vote && id === o.me ? 'self' : '', o.picked === id ? 'picked' : '', o.hot === id ? 'hot' : ''].join(' ');
    const tx = done && id !== o.turn ? (o.texts[id] || NOSUB) : id === o.turn ? (o.typing ? dots3 : '') : '';
    const pk = o.picked === id ? CB : '';
    const who = two ? `<span class="who">${av(id)}${id === o.me ? meTag : ''}</span>` : `<span class="who"><i class="no">${i + 1}</i>${nk(id)}${id === o.me ? meTag : ''}</span>`;
    return `<li class="${cls}">${who}<span class="tx">${tx}</span>${pk}</li>`;
  }).join('');
  const style = o.pc ? ` style="grid-template-rows:repeat(${rows},minmax(32px,48px))"` : '';
  return `<ol class="sl fin${two ? ' two' : ''}${o.vote ? ' vote' : ''} n${n}"${style}>${li}</ol>`;
}
function dotsRow(label, n, on, small, icon = I.box) {
  return `<div class="vp"><span>${label}</span><span class="skip-icons${small ? ' sm' : ''}">${Array.from({ length: n }, (_, i) => `<i class="${i < on ? 'on' : ''}"></i>`).join('')}</span></div>`;
}
/** 투표 공통 꼴: (단추 줄) + 진행 줄(이름, 동그라미, n / m). 카드 아래 가운데 */
function vfoot(buttons, label, n, on, small, icon, inline) {
  return `<div class="lf col vf${inline ? ' inl' : ''}">${buttons ? `<div class="fb">${buttons}</div>` : ''}${dotsRow(label, n, on, small, icon)}</div>`;
}
const vbtn = (cls, label, on, icon = '') => `<button class="b vb ${cls}${on ? ' on' : ''}">${icon}<span>${label}</span>${on ? CB : ''}</button>`;
function endBtn(n, on, voted, small) {
  return vfoot(vbtn('pink one', '토론 끝', voted, I.box), '동의', n, on, small, I.box, true);
}
/** 채팅. mode: {tag, typed, ph} → 입력 칸이 설명 · 변론 · 답 칸으로 바뀐 상태 */
function chat(lines, mode, scroll) {
  lines = scroll ? lines : [...CPRE.slice(0, Math.max(0, 6 - lines.length)), ...lines];
  const log = `<div class="log${scroll ? ' scroll' : ''}">${lines.map(([id, t]) => `<p>${nk(id)} ${t}</p>`).join('')}${scroll ? '<i class="sb"></i>' : ''}</div>`;
  const inp = mode
    ? `<div class="cin-in mode"><span class="say-tag">${mode.tag}</span>${mode.typed ? `<span class="typed">${mode.typed}</span>` : ''}<span class="caret"></span></div>`
    : '<div class="cin-in"></div>';
  return `<section class="card chat">${log}<div class="cin"><span class="emo">${I.smile}</span>${inp}${mode ? `<button class="b send say">${I.check ?? I.send}<span>${({ '내 설명': '설명 내기', '내 변론': '변론', '키워드 맞히기': '답 내기' })[mode.tag] ?? '내기'}</span></button>` : `<button class="b pri send">${I.send}</button>`}</div></section>`;
}
/** 사람 창. o: {id, me, rounds:[[label,text]], acts:'close'|'vote'|'voted', tally} */
function personPop(o) {
  const body = `<div class="rnd">${o.rounds.map(([l, t]) => `<span class="chip">${l || '설명'}</span>${t ? `<p>${t}</p>` : `<p>${NOSUB}</p>`}`).join('')}</div>`;
  const acts = o.acts === 'vote' ? '<button class="b ghost">취소</button><button class="b pri">투표하기</button>' : '<button class="b ghost">닫기</button>';
  return `<div class="ov"><div class="pop"><div class="pop-h">${av(o.id, 'xl')}<span class="nm">${nk(o.id, 'big')}</span></div>${body}<div class="acts">${acts}</div>${o.auto ? '<i class="autobar"><b></b></i>' : ''}</div></div>`;
}
function tiePop(rows) {
  return `<div class="ov"><div class="pop tie"><b class="pop-t">동점</b><ul class="tie-l">${rows.map(([id, v]) => `<li>${av(id, 'lg')}${nk(id)}<span class="sp"></span><b class="v">${v}표</b></li>`).join('')}</ul><p style="margin:0;font-size:14px;font-weight:700;color:var(--text-dim);text-align:center">한 번 더 투표합니다. 또 동점이면 라이어 승리</p><div class="acts"><button class="b ghost">닫기</button></div><i class="autobar"><b></b></i></div></div>`;
}

const tbPc = (n) => `<div class="tb"><b class="tb-t">금요일 퀴즈방</b><span class="chip">라이어 게임</span><span class="tb-c">${n} / 10명</span><span class="sp"></span><span class="tb-b">초대</span><span class="tb-b">친구</span><span class="tb-b">포인트샵</span><span class="tb-b">설정</span><span class="tb-b">나가기</span></div>`;
const tbPh = (n) => `<div class="mtb"><b class="tb-t">금요일 퀴즈방</b><span class="chip">라이어 게임</span><span class="sp"></span><span class="mtb-b">${I.people} ${n}</span><span class="mtb-b sq">${I.menu}</span></div>`;

/** 한 화면. f(pc) → {card, chat, ov} */
function pc(tag, ord, f, o = {}) {
  const r = f(true);
  const [l, rr] = seats(ord, o.me ?? 'me', o.turn);
  return `<div class="fw"><span class="tag">${tag}</span><div class="pcwrap"><div class="fr pcf">${tbPc(ord.length)}<div class="pcb">${l}<main class="mid"><section class="card lc">${r.card}${r.ov ?? ''}</section>${r.chat}</main>${rr}</div></div></div></div>`;
}
function ph(tag, ord, f, o = {}) {
  const r = f(false);
  return `<div class="fw"><span class="tag">${tag}</span><div class="fr ph${o.h600 ? ' h600' : ''}">${tbPh(ord.length)}<section class="card lc">${r.card}${r.ov ?? ''}</section>${r.chat}</div></div>`;
}
const fig = (id, cap, frames, note, snd) => `<figure class="v" id="${id}"><figcaption><b>${id}</b>${cap}</figcaption><div class="frames">${frames.join('')}</div>${note ? `<p class="note">${note}</p>` : ''}${snd ? `<p class="note snd">♪ ${snd}</p>` : ''}</figure>`;
const sec = (id, title, why, figs) => `<section id="${id}"><h2>${title}</h2><p class="why">${why}</p>${figs.join('')}</section>`;

const CPRE = [['dawn', '이번 판은 꼭 잡는다'], ['mint', '다들 준비됐지'], ['off', 'ㅋㅋㅋ 가자']];
const C1 = [['mint', '이번 주제 쉽다'], ['ramen', 'ㅋㅋㅋ 다들 조심해'], ['off', '라이어 누구야'], ['dawn', '집중']];
const C2 = [['off', '그건 아무 음식이나 다 그렇지'], ['ramen', '민트초코도 수상함 ㅋㅋ'], ['dawn', '나는 호랑이기운에 한 표'], ['mint', '나 아니라고']];

// ── 1 배정 ──────────────────────────────────────────────
const order = (ord, me) => `<div class="oc-wrap"><span class="lbl">설명 순서</span><ol class="oc">${ord.map((id, i) => `<li class="${i === 0 ? 'first' : ''}"><i class="no">${i + 1}</i>${nk(id)}${id === me ? meTag : ''}</li>`).join('')}</ol></div>`;
const assign = (role, me, hero, ord = ORD6) => (p) => ({
  card: hdr(p, 0, '3초', 100, { sub: '곧 시작' }) + (hero ? `<div class="lm">${kw(role, true)}${order(ord, me)}</div>` : kw(role) + `<div class="lm">${table(ord, { texts: T1, upto: 0, turn: ord[0], me, pc: p })}</div>`),
  chat: chat(C1),
});
const S1 = sec('F1', '1 배정', '키워드를 가운데에 크게 한 번 보여 준 뒤 위쪽 띠로 줄어듭니다. 주제는 작게, 키워드는 크게. 라이어에게는 "당신은 라이어입니다."가 뜨고 문장 전체가 빨강입니다.', [
  fig('F1-1', '크게 한 번', [pc('PC 시민', ORD6, assign('cit', 'me', true)), ph('휴대폰 시민', ORD6, assign('cit', 'me', true)), ph('휴대폰 라이어', ORD6, assign('liar', 'tiger', true))], '', '키워드 공개'),
  fig('F1-2', '띠로 줄어든 뒤', [pc('PC 라이어', ORD6, assign('liar', 'tiger', false), { me: 'tiger' }), ph('휴대폰 시민', ORD6, assign('cit', 'me', false)), ph('휴대폰 라이어', ORD6, assign('liar', 'tiger', false))], '이 띠는 판이 끝날 때까지 같은 자리에 있습니다.'),
]);

// ── 2 설명 ──────────────────────────────────────────────
const explain = (ord, o) => (p) => ({
  card: hdr(p, 0, o.time ?? '18초', o.pct ?? 60, { sub: o.sub, fool: o.fool }) + kw(o.role ?? 'cit') + `<div class="lm">${table(ord, { texts: o.texts ?? T1, upto: o.upto, turn: o.turn, me: o.me ?? 'me', pc: p, typing: o.turn && o.turn !== (o.me ?? 'me') })}</div>`,
  chat: chat(C1, o.mode),
  ov: o.pop ? personPop(o.pop) : '',
});
const S2 = sec('F2', '2 설명', '순서 표에 한 줄씩 쌓입니다. 칸에 다 안 들어가는 글은 끝을 …로 줄이고, 칸을 누르면 사람 창에서 전체를 봅니다. 한 사람이 설명을 내면 그 사람 창이 저절로 떠서 2초 뒤 닫히고 다음 사람으로 넘어갑니다. 내가 칸을 눌러서 연 창은 시간 제한이 없습니다. [닫기]를 누르거나 창 밖 회색 부분을 누를 때까지 그대로 있습니다. 설명을 못 낸 사람은 회색 [미제출] 딱지로 보입니다. 내 차례에는 맨 아래 채팅 칸이 설명 칸으로 바뀝니다(분홍 테두리와 "내 설명" 딱지, 보내기 단추도 분홍 [설명 내기]로 바뀌어 보통 채팅과 확실히 구분됩니다). 칸을 옮겨 갈 일이 없습니다.', [
  fig('F2-1', '남의 차례 (6명)', [pc('PC', ORD6, explain(ORD6, { upto: 5, turn: 'off' }), { turn: 'off' }), ph('휴대폰', ORD6, explain(ORD6, { upto: 5, turn: 'off' }))], '5번 라면물조절의 글이 긴 글 예시입니다. PC는 한 칸에 20자쯤, 휴대폰은 15자쯤 보이고 나머지는 …. 글자 수를 숫자로 자르지 않고 칸 너비에 맞춰 자르므로 화면 크기와 배율에 따라 저절로 달라집니다.'),
  fig('F2-2', '내 차례 (채팅 칸이 설명 칸으로)', [pc('PC', ORD6, explain(ORD6, { upto: 2, turn: 'me', time: '24초', pct: 80, mode: { tag: '내 설명', typed: '빨갛고 매콤' } }), { turn: 'me' }), ph('휴대폰', ORD6, explain(ORD6, { upto: 2, turn: 'me', time: '24초', pct: 80, mode: { tag: '내 설명', typed: '빨갛고 매콤' } }))], '차례가 오면 커서가 저절로 들어가 있습니다. 보내면 칸은 다시 보통 채팅 칸이 됩니다. 설명은 최대 30초.'),
  fig('F2-3', '설명을 낸 순간 저절로 뜬 창 (2초)', [pc('PC', ORD6, explain(ORD6, { upto: 5, pop: { id: 'ramen', rounds: [['', T1.ramen]], acts: 'close', auto: true } })), ph('휴대폰', ORD6, explain(ORD6, { upto: 5, pop: { id: 'ramen', rounds: [['', T1.ramen]], acts: 'close', auto: true } }))], '창은 게임 카드 위에만 뜨고 채팅은 가리지 않습니다. 저절로 뜬 창은 아래 가는 줄이 줄어들며 2초 뒤 닫힙니다(닫기를 눌러 먼저 닫아도 됨). 그 2초 동안 다음 사람 시간은 흐르지 않습니다. 설명 글은 옅은 색 상자에 담습니다(한 바퀴 창도 두 바퀴 창과 같은 꼴).', '설명 공개'),
  fig('F2-6', '내가 칸을 눌러 연 창 (닫을 때까지 유지)', [pc('PC', ORD6, explain(ORD6, { upto: 5, turn: 'off', pop: { id: 'ramen', rounds: [['', T1.ramen]], acts: 'close' } }), { turn: 'off' }), ph('휴대폰', ORD6, explain(ORD6, { upto: 5, turn: 'off', pop: { id: 'ramen', rounds: [['', T1.ramen]], acts: 'close' } }))], '표의 칸을 누르면 언제든 같은 창이 뜹니다. 이때는 줄어드는 줄이 없고 시간 제한도 없습니다. [닫기]를 누르거나 창 밖 회색 부분을 누를 때까지 닫히지 않습니다. 창을 보는 동안에도 게임 시간은 그대로 흐릅니다.'),
  fig('F2-7', '설명을 못 낸 사람', [pc('PC', ORD6, explain(ORD6, { texts: TX, upto: 5, turn: 'off' }), { turn: 'off' }), ph('휴대폰 표', ORD6, explain(ORD6, { texts: TX, upto: 5, turn: 'off' })), ph('휴대폰 사람 창', ORD6, explain(ORD6, { texts: TX, upto: 5, turn: 'off', pop: { id: 'dawn', rounds: [['', '']], acts: 'close' } }))], '30초 안에 설명을 못 내면 글 대신 회색 [미제출] 딱지가 붙습니다. 표, 사람 창, 변론 화면 모두 같은 딱지입니다.'),
  fig('F2-4', '10명', [pc('PC', ORD10, explain(ORD10, { upto: 9, turn: 'cat' }), { turn: 'cat' }), ph('휴대폰', ORD10, explain(ORD10, { upto: 9, turn: 'cat' })), ph('휴대폰 구형 360×600', ORD10, explain(ORD10, { upto: 9, turn: 'cat' }), { h600: true })], '휴대폰은 7명부터 닉네임을 숨기고 프로필 동그라미(그 사람 색, 첫 글자)와 설명만 한 줄로 보입니다. 설명이 두 배쯤 길게 보이고, 누르면 사람 창에서 닉네임을 봅니다. 줄 높이를 키워 카드 위아래를 고르게 씁니다.'),
  fig('F2-5', '두 바퀴 모드', [pc('PC 표는 2바퀴째만', ORD6, explain(ORD6, { texts: T2, upto: 4, turn: 'ramen', sub: '2바퀴' }), { turn: 'ramen' }), ph('휴대폰 표', ORD6, explain(ORD6, { texts: T2, upto: 4, turn: 'ramen', sub: '2바퀴' })), ph('휴대폰 사람 창', ORD6, explain(ORD6, { texts: T2, upto: 4, sub: '2바퀴', pop: { id: 'tiger', rounds: [['1바퀴', T1.tiger], ['2바퀴', T2.tiger]], acts: 'close' } }))], '표에는 2바퀴째 설명만 보이고, 사람 창에서 1바퀴와 2바퀴를 같이 봅니다. 2바퀴째 설명을 낸 순간에 뜨는 창도 같습니다.'),
]);

// ── 3 토론 ──────────────────────────────────────────────
const C0 = [['mint', '일단 설명 다시 보자'], ['tiger', '나는 진짜 시민임'], ['ramen', '호랑이기운 설명이 제일 두루뭉술'], ['off', '그건 아무 음식이나 다 그렇지']];
const discuss = (ord, on, voted, scroll) => (p) => ({
  card: hdr(p, 1, '41초', 68) + kw('cit') + `<div class="lm">${table(ord, { texts: T1, me: 'me', pc: p })}</div>` + endBtn(ord.length, on, voted, !p && ord.length > 6),
  chat: chat(scroll ? C0 : C2, null, scroll),
});
const S3 = sec('F3', '3 토론', '[토론 끝]은 표 아래 가운데. 전원이 눌러야 끝나고, 아니면 60초가 다 가면 끝납니다(과반이 아님). 그림은 투표함(넘기기의 ▷| 와 다른 그림), 단축키는 Alt+S. 토론은 맨 아래 채팅으로 합니다. 투표 공통 꼴: 카드 아래 가운데에 단추 줄, 그 아래 진행 줄(이름과 동그라미). 숫자는 적지 않습니다. 동그라미가 사람 수만큼 있고 동그라미는 모두 같은 꼴이고 인원수만큼 있습니다. 휴대폰의 토론 끝만 자리를 아끼려고 단추와 동그라미를 한 줄에 둡니다. 고른 것에는 오른쪽 위 모서리에 체크 딱지가 붙고 고르지 않은 쪽은 흐려집니다. 토론 끝, 지목 투표, 최종 투표, 이의제기가 모두 이 꼴이고 색과 글만 다릅니다.', [
  fig('F3-1', '6명', [pc('PC', ORD6, discuss(ORD6, 2, false)), ph('휴대폰 누르기 전', ORD6, discuss(ORD6, 2, false)), ph('휴대폰 누른 뒤', ORD6, discuss(ORD6, 3, true))], '누른 뒤에는 단추가 흰 바탕으로 바뀌고 모서리에 체크 딱지가 붙습니다. 글 자리와 단추 크기는 그대로입니다. 휴대폰 6명 표는 줄 간격(줄 + 틈)이 44 이상입니다.'),
  fig('F3-2', '10명', [pc('PC', ORD10, discuss(ORD10, 4, false)), ph('휴대폰', ORD10, discuss(ORD10, 4, false)), ph('휴대폰 구형 360×600', ORD10, discuss(ORD10, 4, false), { h600: true })], '휴대폰 7명부터는 닉네임을 숨기고 프로필 동그라미(그 사람 색)와 설명만 한 줄로 보입니다. 누르면 사람 창에서 닉네임과 설명 전체를 봅니다.', '토론 끝 성립'),
  fig('F3-3', '채팅을 올려 볼 때', [pc('PC', ORD6, discuss(ORD6, 2, false, true)), ph('휴대폰', ORD6, discuss(ORD6, 2, false, true))], '채팅 기록 칸 안에서만 스크롤이 됩니다. 휴대폰도 PC처럼 손가락으로 올려 이전 채팅을 볼 수 있고, 올려 보는 동안 오른쪽에 얇은 스크롤 표시가 보입니다. 화면 전체는 스크롤되지 않습니다. 모든 단계에 똑같이 적용됩니다.'),
]);

// ── 4 지목 투표 ─────────────────────────────────────────
const vote = (ord, o = {}) => (p) => ({
  card: hdr(p, 2, o.time ?? '14초', o.pct ?? 70, { sub: o.sub, warn: o.warn }) + kw('cit') + `<div class="lm">${table(ord, { texts: T1, me: 'me', pc: p, vote: true, picked: o.picked })}</div>${vfoot('', '투표', ord.length, o.on ?? 2, !p && ord.length > 6, I.user)}`,
  chat: chat(C2),
  ov: o.pop ? personPop(o.pop) : o.tie ? tiePop(o.tie) : '',
});
const S4 = sec('F4', '4 지목 투표', '투표 칸을 따로 두지 않습니다. 설명 표의 칸을 누르면 사람 창이 뜨고, 그 아래 [취소] [투표하기]. 내 칸은 누를 수 없습니다. 찍은 칸은 보라 테두리에 모서리 체크 딱지가 붙습니다(딱지는 칸 밖 모서리에 걸쳐 글 자리가 움직이지 않음). 진행 줄은 다른 투표와 같은 꼴입니다.', [
  fig('F4-1', '표 (찍기 전)', [pc('PC', ORD6, vote(ORD6)), ph('휴대폰', ORD6, vote(ORD6))]),
  fig('F4-2', '칸을 누르면 사람 창', [pc('PC', ORD6, vote(ORD6, { pop: { id: 'tiger', rounds: [['', T1.tiger]], acts: 'vote' } })), ph('휴대폰', ORD6, vote(ORD6, { pop: { id: 'ramen', rounds: [['', T1.ramen]], acts: 'vote' } })), ph('휴대폰 두 바퀴 모드', ORD6, vote(ORD6, { pop: { id: 'tiger', rounds: [['1바퀴', T1.tiger], ['2바퀴', T2.tiger]], acts: 'vote' } }))], '설명 때 뜨던 창과 같은 창이고 아래 단추만 다릅니다.'),
  fig('F4-3', '찍은 뒤', [pc('PC', ORD6, vote(ORD6, { picked: 'tiger', on: 4, time: '9초', pct: 45 })), ph('휴대폰', ORD6, vote(ORD6, { picked: 'tiger', on: 4, time: '9초', pct: 45 }))], '다른 칸을 눌러 다시 투표하면 바뀝니다. 누가 몇 표인지는 마감 전에는 보이지 않습니다.'),
  fig('F4-4', '10명', [pc('PC', ORD10, vote(ORD10, { picked: 'tiger', on: 6 })), ph('휴대폰', ORD10, vote(ORD10, { picked: 'tiger', on: 6 })), ph('휴대폰 구형 360×600', ORD10, vote(ORD10, { picked: 'tiger', on: 6 }), { h600: true })], '', '투표 마감'),
]);

// ── 5 동점 ──────────────────────────────────────────────
const S5 = sec('F5', '5 동점', '동점자만 다시 뽑지 않습니다. 동점 창으로 누가 몇 표씩인지 알린 뒤, 전원을 대상으로 같은 투표 화면에서 한 번만 다시 뽑습니다. 또 동점이면 못 찾은 것으로 라이어 승리입니다.', [
  fig('F5-1', '동점 창', [pc('PC', ORD6, vote(ORD6, { time: '15초', pct: 100, sub: '다시 투표', warn: true, on: 0, tie: [['tiger', 2], ['mint', 2]] })), ph('휴대폰', ORD6, vote(ORD6, { time: '15초', pct: 100, sub: '다시 투표', warn: true, on: 0, tie: [['tiger', 2], ['mint', 2]] }))], '동점 창도 저절로 뜬 창이라 2초 뒤 닫힙니다.', '동점'),
  fig('F5-2', '다시 투표 (화면은 4와 같음)', [pc('PC', ORD6, vote(ORD6, { time: '12초', pct: 80, sub: '다시 투표', warn: true, on: 1 })), ph('휴대폰', ORD6, vote(ORD6, { time: '12초', pct: 80, sub: '다시 투표', warn: true, on: 1 }))]),
]);

// ── 6 변론 ──────────────────────────────────────────────
const DEF = ['아니 진짜 나 아니야', '뜨거울 때 먹는 건 맞잖아', '민트초코가 더 수상해'];
const accBlock = (id, lines, two, me, cmp, nos) => `<div class="acc fin${cmp ? ' cmp' : ''}"><div class="acc-who">${av(id, 'xl')}${nk(id, 'big')}${me ? meTag : ''}</div><div class="bub big">${lines.length ? lines.map((t) => `<p>${t}</p>`).join('') : dots3}</div><div class="said">${(two ? [['1바퀴', T1[id]], ['2바퀴', T2[id]]] : [['설명', nos ? '' : T1[id]]]).map(([l, t]) => `<span class="chip">${l}</span><span class="st">${t || NOSUB}</span>`).join('')}</div></div>`;
const defense = (o) => (p) => ({
  card: hdr(p, 3, o.time ?? '12초', o.pct ?? 60) + kw(o.role ?? 'cit') + `<div class="lm">${accBlock('tiger', o.lines ?? DEF, o.two, o.me === 'tiger', false, o.nos)}</div>`,
  chat: chat(o.me === 'tiger' ? [['tiger', DEF[0]], ['off', '오 변명 시작'], ['tiger', DEF[1]]] : [['tiger', DEF[0]], ['off', '오 변명 시작'], ['tiger', DEF[1]], ['tiger', DEF[2]]], o.mode),
});
const S6 = sec('F6', '6 변론', '세리머니처럼 채팅 칸 하나로 칩니다. 지목된 사람이 치는 채팅이 전부 가운데 큰 말풍선에 쌓여 보이고, 그 아래 그 사람이 냈던 설명이 같이 보입니다. 20초.', [
  fig('F6-1', '보는 사람', [pc('PC', ORD6, defense({})), ph('휴대폰', ORD6, defense({}))], '', '지목 확정'),
  fig('F6-2', '지목된 나, 두 바퀴 모드', [pc('PC', ORD6, defense({ me: 'tiger', role: 'liar', two: true, lines: DEF.slice(0, 2), mode: { tag: '내 변론', typed: '민트초코가 더 수상' } }), { me: 'tiger' }), ph('휴대폰', ORD6, defense({ me: 'tiger', role: 'liar', two: true, lines: DEF.slice(0, 2), mode: { tag: '내 변론', typed: '민트초코가 더 수상' } }))], '지목된 사람의 채팅 칸에만 "내 변론" 딱지가 붙습니다. 말풍선에는 가장 최근 세 줄까지 보입니다.'),
  fig('F6-3', '지목된 사람이 설명을 못 냈던 경우', [pc('PC', ORD6, defense({ nos: true, lines: DEF.slice(0, 1) })), ph('휴대폰', ORD6, defense({ nos: true, lines: DEF.slice(0, 1) }))], '설명 자리에 [미제출] 딱지가 보입니다.'),
]);

// ── 7 최종 투표 ─────────────────────────────────────────
const fbtn = (cls, label, on) => vbtn(cls, label, on);
const final = (o) => (p) => ({
  card: hdr(p, 3, o.time ?? '11초', o.pct ?? 73, { sub: '최종 투표' }) + kw(o.role ?? 'cit') + `<div class="lm">${accBlock('tiger', DEF, false, o.me === 'tiger', true)}</div>${vfoot(o.me === 'tiger' ? '' : fbtn('danger', '죽인다', o.pick === 'kill') + fbtn('ghost', '살린다', o.pick === 'save'), '투표', 5, o.on ?? 1, false, I.gavel)}`,
  chat: chat(C2),
});
const S7 = sec('F7', '7 최종 투표', '빨강 [죽인다], 흰 [살린다]. 단추 안에는 글만 한가운데에 있습니다. 고르면 단추 오른쪽 위 모서리에 체크 딱지가 걸치고 고르지 않은 쪽이 흐려집니다. 단추 안에 아무것도 더해지지 않으므로 누르기 전이나 뒤나 좌우 대칭입니다. 체크가 붙는 모든 단추가 이 방식입니다.', [
  fig('F7-1', '누르기 전과 뒤', [ph('휴대폰 누르기 전', ORD6, final({})), ph('휴대폰 죽인다를 누른 뒤', ORD6, final({ pick: 'kill', on: 3, time: '7초', pct: 46 })), ph('휴대폰 살린다를 누른 뒤', ORD6, final({ pick: 'save', on: 3, time: '7초', pct: 46 }))]),
  fig('F7-2', 'PC, 지목된 사람', [pc('PC 누른 뒤', ORD6, final({ pick: 'kill', on: 3 })), ph('휴대폰 지목된 나', ORD6, final({ me: 'tiger', role: 'liar', on: 2 }))], '지목된 사람에게는 단추가 없고 진행 동그라미만 보입니다.', '최종 투표 마감'),
]);

// ── 8 키워드 맞히기 ─────────────────────────────────────
const guess = (o) => (p) => ({
  card: hdr(p, 4, o.time ?? '16초', o.pct ?? 80, { sub: '키워드 맞히기', fool: o.fool }) + kw(o.role ?? 'cit') + `<div class="lm"><div class="rv"><span class="rv-l">라이어</span><div class="rv-n">${av('tiger', 'xl')}${nk('tiger', 'big')}${o.me === 'tiger' ? meTag : ''}</div><div class="slot"><span>라이어의 답</span><b>${o.typed ? dots3 : '?'}</b></div></div></div>`,
  chat: chat(o.me === 'tiger' ? [['off', '잡았다 ㅋㅋㅋ'], ['mint', '거봐 나 아니라니까'], ['ramen', '맞히면 인정']] : [['off', '잡았다 ㅋㅋㅋ'], ['mint', '거봐 나 아니라니까'], ['ramen', '맞히면 인정'], ['me', '못 맞힐걸']], o.mode),
});
const S8 = sec('F8', '8 키워드 맞히기', '라이어가 누구인지 위에 크게 공개하고, 라이어는 맨 아래 채팅 칸에 답을 칩니다. PC도 휴대폰도 다음에 치는 첫 채팅이 곧 답입니다(칸에 "키워드 맞히기" 딱지).', [
  fig('F8-1', '라이어인 나', [pc('PC', ORD6, guess({ me: 'tiger', role: 'liar', mode: { tag: '키워드 맞히기', typed: '떡뽀끼' } }), { me: 'tiger' }), ph('휴대폰', ORD6, guess({ me: 'tiger', role: 'liar', mode: { tag: '키워드 맞히기', typed: '떡뽀끼' } }))], '', '정체 공개'),
  fig('F8-2', '보는 사람', [pc('PC', ORD6, guess({ typed: true })), ph('휴대폰', ORD6, guess({ typed: true }))], '답을 보내고 나면 라이어의 채팅 칸도 보통 채팅 칸으로 돌아갑니다.'),
]);

// ── 9 결과 ──────────────────────────────────────────────
function result(ord, o) {
  return (p) => {
    const tiles = `<div class="tiles${o.fool ? ' four' : ''}"><div class="tile"><span>라이어</span><b>${nk('tiger')}</b></div><div class="tile"><span>키워드</span><b>떡볶이</b></div>${o.fool ? '<div class="tile"><span>라이어가 받은 단어</span><b>떡꼬치</b></div>' : ''}<div class="tile ${o.ansOk ? 'ok' : 'bad'}"><span>라이어의 답</span><b class="ans ${o.ansOk ? 'ok' : 'bad'}">${o.ans}</b></div></div>`;
    const pts = `<ul class="pts n${ord.length}">${ord.map((id) => { const v = o.pts[id] ?? 0; return `<li class="${id === 'tiger' ? 'liar' : ''}${v ? '' : ' zero'}">${nk(id)}${id === (o.me ?? 'me') ? meTag : ''}<b class="pt">${v ? '+' + v : '0'}</b></li>`; }).join('')}</ul>`;
    const appeal = o.appeal ? `<div class="lf col vf"><div class="fb"><button class="b vb one">이의제기</button></div></div>` : '';
    return {
      card: hdr(p, 4, o.time ?? '8초', 80, { fool: o.fool }) + `<div class="lm"><div class="res fin"><p class="res-h ${o.win}">${o.win === 'citizen' ? '시민 승리' : '라이어 승리'}</p>${tiles}${pts}</div></div>${appeal}`,
      chat: chat(o.win === 'citizen' ? [['off', '잡았다 ㅋㅋㅋ'], ['ramen', '떡뽀끼는 좀'], ['mint', '거봐 나 아니라니까'], ['dawn', '다음 판 가자']] : [['off', '헐 민트초코 미안'], ['mint', '내가 아니라고 했잖아'], ['tiger', 'ㅋㅋㅋㅋㅋ'], ['dawn', '완전 속았네']]),
    };
  };
}
const PT_C6 = { mint: 1, dawn: 2, me: 2, ramen: 2, off: 1 };
const PT_L6 = { tiger: 4 };
const PT_C10 = { mint: 1, dawn: 2, me: 2, ramen: 2, off: 1, gyul: 2, mon: 1, cheese: 2, cat: 1 };
const S9 = sec('F9', '9 결과', '승패 한 줄, 세 칸(라이어, 키워드, 라이어의 답), 사람마다 이번 판에 얻은 점수. 이것만 보입니다. 누가 누구를 찍었는지는 없습니다.', [
  fig('F9-1', '시민 승리 (6명)', [pc('PC', ORD6, result(ORD6, { win: 'citizen', ans: '떡뽀끼', pts: PT_C6 })), ph('휴대폰', ORD6, result(ORD6, { win: 'citizen', ans: '떡뽀끼', pts: PT_C6 }))], '시민은 모두 +1, 라이어를 찍은 사람은 +1 더(= +2). 들킨 라이어가 키워드를 맞히면 시민 승리는 그대로이고 라이어도 +1.', '승패'),
  fig('F9-2', '라이어 승리 (6명)', [pc('PC', ORD6, result(ORD6, { win: 'liar', ans: '떡볶이', ansOk: true, pts: PT_L6 })), ph('휴대폰', ORD6, result(ORD6, { win: 'liar', ans: '떡볶이', ansOk: true, pts: PT_L6 }))], '라이어만 점수를 얻고(+3), 키워드까지 맞히면 +1 더(= +4).'),
  fig('F9-3', '10명', [pc('PC', ORD10, result(ORD10, { win: 'citizen', ans: '떡뽀끼', pts: PT_C10 })), ph('휴대폰', ORD10, result(ORD10, { win: 'citizen', ans: '떡뽀끼', pts: PT_C10 })), ph('휴대폰 구형 360×600', ORD10, result(ORD10, { win: 'citizen', ans: '떡뽀끼', pts: PT_C10 }), { h600: true })]),
]);

// ── 10 이의제기 ─────────────────────────────────────────
const appealVote = (o) => (p) => ({
  card: hdr(p, 4, o.time ?? '12초', o.pct ?? 80, { sub: '이의제기' }) + `<div class="lm"><div class="res fin"><div class="tiles two"><div class="tile big"><span>키워드</span><b>떡볶이</b></div><div class="tile big"><span>${nk('tiger')}의 답</span><b>떡뽀끼</b></div></div></div></div>${vfoot(o.me === 'tiger' ? '' : fbtn('pri', '인정', o.pick === 'ok') + fbtn('ghost', '기각', o.pick === 'no'), '투표', 5, o.on ?? 1, false, I.ask)}`,
  chat: chat([['ramen', '떡뽀끼는 좀'], ['off', '오타잖아 인정해 주자'], ['mint', 'ㅋㅋㅋ 봐줌'], ['dawn', '안 돼 안 돼']]),
});
const S10 = sec('F10', '10 이의제기', '정체가 공개된 뒤 라이어의 답이 오답일 때만, 라이어의 결과 화면에 [이의제기] 단추가 뜹니다. 누르면 나머지 사람에게 두 낱말을 나란히 보여 주고 [인정] [기각]을 받습니다. 기호는 쓰지 않습니다. 단추와 진행 동그라미는 최종 투표와 같은 꼴입니다.', [
  fig('F10-1', '라이어의 결과 화면에 단추', [pc('PC 라이어', ORD6, result(ORD6, { win: 'citizen', ans: '떡뽀끼', pts: PT_C6, me: 'tiger', appeal: true }), { me: 'tiger' }), ph('휴대폰 라이어', ORD6, result(ORD6, { win: 'citizen', ans: '떡뽀끼', pts: PT_C6, me: 'tiger', appeal: true }))]),
  fig('F10-2', '나머지 사람의 투표', [pc('PC 누른 뒤', ORD6, appealVote({ pick: 'ok', on: 3 })), ph('휴대폰 누르기 전', ORD6, appealVote({})), ph('휴대폰 누른 뒤', ORD6, appealVote({ pick: 'ok', on: 3 }))], '인정되면 결과 화면으로 돌아가 라이어의 답 칸이 초록으로 바뀌고 점수가 고쳐집니다.', '이의제기 결과'),
]);

// ── 11 바보형 ───────────────────────────────────────────
const foolReveal = (o) => (p) => ({
  card: hdr(p, 4, '16초', 100, { sub: '키워드 맞히기', fool: true }) + `<div class="lm">${kw('was', true)}</div>`,
  chat: chat([['off', '잡았다 ㅋㅋㅋ'], ['mint', '거봐 나 아니라니까'], ['ramen', '맞히면 인정']], o.mode),
});
const S11 = sec('F11', '11 바보형', '바보형에서는 라이어도 시민처럼 낱말을 받습니다(다른 낱말). 그래서 배정부터 최종 투표까지 라이어의 화면은 시민과 똑같고, 따로 그릴 것이 없습니다. 달라지는 곳은 셋뿐입니다: 머리 줄의 "바보형" 딱지, 정체가 공개되는 순간, 결과의 네 칸.', [
  fig('F11-1', '머리 줄의 바보형 딱지', [pc('PC 라이어(본인은 모름)', ORD6, explain(ORD6, { upto: 3, turn: 'tiger', me: 'tiger', role: 'fool', fool: true, time: '24초', pct: 80, mode: { tag: '내 설명', typed: '꼬치에 꽂아 먹어요' } }), { me: 'tiger', turn: 'tiger' }), ph('휴대폰 라이어(본인은 모름)', ORD6, explain(ORD6, { upto: 3, turn: 'tiger', me: 'tiger', role: 'fool', fool: true, time: '24초', pct: 80, mode: { tag: '내 설명', typed: '꼬치에 꽂아 먹어요' } })), ph('휴대폰 시민', ORD6, explain(ORD6, { upto: 3, turn: 'tiger', fool: true, time: '24초', pct: 80 }))], '딱지는 판 수 옆에 작게 붙고 판 내내 같은 자리에 있습니다. 라이어의 띠에는 "당신은 라이어입니다." 대신 받은 낱말(떡꼬치)이 시민과 같은 꼴로 보입니다.'),
  fig('F11-2', '정체 공개: 라이어 본인', [pc('PC 크게 한 번', ORD6, foolReveal({}), { me: 'tiger' }), ph('휴대폰 크게 한 번', ORD6, foolReveal({})), ph('휴대폰 띠로 줄어든 뒤', ORD6, guess({ me: 'tiger', role: 'was', fool: true, mode: { tag: '키워드 맞히기', typed: '떡볶이' } }))], '지목되어 죽는 순간, 라이어 본인에게 "당신이 라이어였습니다."가 배정 때 키워드처럼 크게 한 번 뜹니다(문장 전체 빨강). 받았던 낱말은 줄을 그어 가짜였음을 보입니다. 이어서 띠로 줄어들고 채팅 칸이 "키워드 맞히기"로 바뀝니다.', '정체 공개'),
  fig('F11-3', '정체 공개: 보는 사람', [pc('PC', ORD6, guess({ typed: true, fool: true })), ph('휴대폰', ORD6, guess({ typed: true, fool: true }))], '기본형의 맞히기 화면과 같습니다. 라이어가 받은 낱말은 맞히는 동안 숨기고 결과에서 공개합니다.'),
  fig('F11-4', '결과 네 칸', [pc('PC 6명', ORD6, result(ORD6, { win: 'citizen', ans: '떡뽀끼', pts: PT_C6, fool: true })), ph('휴대폰 6명', ORD6, result(ORD6, { win: 'citizen', ans: '떡뽀끼', pts: PT_C6, fool: true })), ph('휴대폰 10명', ORD10, result(ORD10, { win: 'citizen', ans: '떡뽀끼', pts: PT_C10, fool: true })), ph('휴대폰 구형 360×600, 10명', ORD10, result(ORD10, { win: 'citizen', ans: '떡뽀끼', pts: PT_C10, fool: true }), { h600: true })], '칸은 라이어, 키워드, 라이어가 받은 단어, 라이어의 답. PC는 한 줄 네 칸, 휴대폰은 두 칸씩 두 줄입니다.', '승패'),
]);

const extraCss = `
/* ── 최종본에서 더한 것 ───────────── */
.sub.foolc{background:var(--surface-3);color:var(--text-dim)}
.kw .fake{font-size:13px;font-weight:700;color:var(--text-dim)}
.kw .fake s{text-decoration-thickness:2px;opacity:.75}
.kw.hero .fake{font-size:18px;margin-top:4px}
.ph .kw.hero .fake{font-size:15px}
.kw.band.was .fake{position:absolute;right:16px;top:50%;transform:translateY(-50%);font-size:11.5px}
.ph .kw.band.was .fake{display:none}
.tiles.four{grid-template-columns:repeat(4,minmax(0,1fr))}
.ph .tiles.four{grid-template-columns:repeat(2,minmax(0,1fr))}
.ph .tiles.four .tile{flex-direction:row;justify-content:center;gap:8px;padding:5px 6px}
:root{--p8:#9c5b3a;--p9:#5c7cfa}
.lc{position:relative}
.note.snd{font-size:13px;color:var(--accent);font-weight:700;margin-top:4px}
.stepc{font-weight:800;font-size:12.5px;padding:2px 11px;border-radius:999px;background:var(--accent);color:#fff;white-space:nowrap}
.ph .lh{flex-wrap:nowrap}
/* 키워드 띠 */
.kw.band{min-height:52px;justify-content:center}
.pcf .kw.band{flex-direction:row;align-items:center}
.pcf .kw.band .tp{position:absolute;left:16px;top:50%;transform:translateY(-50%)}
.ph .kw.band{min-height:0;padding:4px 12px 5px}
.kw .wd.sent{color:var(--bad);font-size:28px}
.ph .kw .wd.sent{font-size:20px;line-height:1.3}
.kw.hero .wd.sent{font-size:52px}
.ph .kw.hero .wd.sent{font-size:30px}
.liarc{color:var(--bad)}
/* 설명 표 */
.sl.fin li{cursor:pointer}
.sl.fin .who{display:inline-flex;align-items:center;gap:8px;flex:0 0 auto}
.ph .sl.fin .who{gap:6px}
.sl.fin .tx{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sl.fin li.wait{cursor:default}
.pcf .sl.fin.n10 li{font-size:16px}
.sl.fin li{min-height:0}
.lm>.sl.fin{flex:1 1 0;min-height:0;align-content:center}
.ph .lm{flex:1 1 0;min-height:0}
.ph .lm>.sl.fin{grid-auto-rows:minmax(28px,42px)}
.ph .lm>.sl.fin.two{grid-auto-rows:minmax(32px,46px)}
.ph .sl.fin.two{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
.ph .sl.fin.two li{padding:2px 9px;gap:7px;font-size:13px}
.ph .sl.fin.two .who{gap:3px}
.ph .sl.fin.two .av{width:26px;height:26px;font-size:12.5px}
.ph .sl.fin.two .metag{font-size:10px;padding:0 4px;margin-left:0}
.ph .sl.fin.two li.wait .av{opacity:.45}
.sl.fin li{position:relative}
.cb{position:absolute;top:-8px;right:-6px;width:22px;height:22px;border-radius:50%;background:var(--accent);color:#fff;border:2px solid var(--surface);display:inline-flex;align-items:center;justify-content:center;z-index:2;box-shadow:0 2px 6px rgba(58,49,86,.18)}
.ph .sl .cb{width:20px;height:20px;top:-7px;right:-5px}
/* 투표 공통 꼴 */
.lf.vf{gap:10px;padding-top:14px}
.ph .lf.vf{padding-top:10px;gap:9px}
.b.vb{position:relative;min-height:48px;font-size:16px}
.b.vb{flex-direction:row;flex-wrap:nowrap;height:48px}
.b.vb>.ic{flex:0 0 auto;display:inline-block}
.b.vb>span{text-align:center;white-space:nowrap}
.fb .b.vb.one{flex:0 0 190px}
.ph .fb .b.vb.one{flex:0 0 190px}
.b.vb.pink{background:var(--accent-2);border-color:var(--accent-2);color:#fff;box-shadow:var(--shadow-pop);font-weight:900}
.b.vb.pink.on{background:var(--surface);color:var(--accent-2);box-shadow:none}
.b.vb.pink .cb{background:var(--accent-2)}
.b.vb.danger .cb{background:var(--bad)}
.b.vb.ghost.on{border-color:var(--accent);background:var(--accent-soft);color:var(--accent);box-shadow:inset 0 0 0 1.5px var(--accent)}
.fb:has(.on) .b.vb:not(.on){opacity:.45;box-shadow:none}
.vf .vp{min-height:22px}
/* 채팅 기록 칸 안 스크롤 */
.log{position:relative}
.log.scroll{justify-content:flex-start}
.log .sb{position:absolute;right:3px;top:22%;width:4px;height:44%;border-radius:2px;background:color-mix(in srgb,var(--text-dim) 45%,transparent)}
.ph .log.scroll p:nth-last-child(n+4){display:block}
/* 최종 투표 때 변론 묶음은 조금 작게 */
.pcf .acc.fin.cmp{gap:8px}
.pcf .acc.fin.cmp .av.xl{width:40px;height:40px;font-size:18px}
.pcf .acc.fin.cmp .bub.big{min-height:0;padding:10px 26px;font-size:19px;gap:2px}
.ph .acc.fin.cmp .bub.big{min-height:0;font-size:16.5px;padding:9px 14px;gap:2px}
.ph .acc.fin.cmp{gap:7px}
.pk{width:20px;height:20px;border-radius:50%;border:2px solid var(--border);background:var(--surface);flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;color:#fff}
.pk.on{background:var(--accent);border-color:var(--accent)}
.pk.none{visibility:hidden}
.sl.fin li.picked{background:var(--accent-soft);box-shadow:inset 0 0 0 1.5px var(--accent)}
.sl.fin li.self{opacity:.55;cursor:default}
.ph .pk{width:18px;height:18px}
/* 진행 동그라미 */
.vp .num{font-variant-numeric:tabular-nums}
.skip-icons.sm{gap:3px}
.skip-icons.sm i{width:13px;height:13px;border-width:1.5px}
.skip-icons.sm i.goal::after{top:-14px;left:0}
.lf.end{padding-bottom:0}
.ph .lf.end{padding-top:14px}
.pcf .lf.end{padding-top:16px}
.ph .skip-btn{padding:0 14px;min-width:0;font-size:15px}
.ph .skip-box{gap:8px}
/* 채팅 칸이 설명 · 변론 · 답 칸으로 */
.cin-in{display:flex;align-items:center;padding:0 14px;position:relative;font-weight:600;font-size:15px}
.cin-in.mode{flex:1 1 0;min-width:0;border:2px solid var(--accent-2);background:var(--surface);box-shadow:0 0 0 4px color-mix(in srgb,var(--accent-2) 22%,transparent)}
.cin-in.mode .say-tag{background:var(--accent-2)}
.send.say{flex:0 0 auto;width:auto;background:var(--accent-2);border-color:var(--accent-2);color:#fff;font-weight:900;gap:5px;padding:0 14px;white-space:nowrap;box-shadow:var(--shadow-pop)}
.send.say span{font-size:14px}
.pc .send.say span{font-size:11px}
.cin-in.mode .caret{height:20px}
.chat:has(.cin-in.mode){gap:14px}
.ph .chat:has(.cin-in.mode){gap:13px}
/* 사람 창 · 동점 창 */
.ov{position:absolute;inset:0;border-radius:inherit;background:rgba(58,49,86,.34);display:flex;align-items:center;justify-content:center;z-index:5;padding:12px}
.pop{background:var(--surface);border-radius:20px;box-shadow:var(--shadow-pop);padding:20px 22px 18px;width:460px;max-width:100%;display:flex;flex-direction:column;align-items:center;gap:12px;text-align:center}
.pop-h{display:flex;flex-direction:column;align-items:center;gap:6px}
.pop .full{font-size:20px;font-weight:700;line-height:1.45;word-break:keep-all}
.pop .rnd{display:grid;grid-template-columns:auto minmax(0,1fr);gap:8px 10px;align-items:center;text-align:left;width:100%;background:var(--surface-2);border-radius:14px;padding:12px 14px}
.pop .rnd p{font-size:17px;font-weight:700;line-height:1.4;word-break:keep-all}
.pop .acts{display:flex;gap:10px;justify-content:center;width:100%;margin-top:2px}
.pop .acts .b{flex:0 1 170px}
.ph .pop{padding:16px 16px 14px;gap:10px}
.ph .pop .full{font-size:17px}
.ph .pop .rnd p{font-size:15px}
.ph .pop .av.xl{width:48px;height:48px;font-size:21px}
.pop-t{font-size:22px;font-weight:900;color:var(--warn)}
.pop.tie{width:360px}
.tie-l{display:grid;gap:6px;width:100%}
.tie-l li{display:flex;align-items:center;gap:10px;min-height:52px;padding:4px 16px 4px 10px;border-radius:14px;background:var(--surface-2);font-size:17px}
.tie-l .v{font-size:18px;font-weight:900}
/* 변론 */
.acc.fin{gap:14px}
.bub.big{flex-direction:column;gap:4px;width:100%;max-width:620px;min-height:132px;padding:18px 28px;font-size:24px}
.ph .bub.big{min-height:104px;font-size:18px;padding:12px 16px}
.said{display:grid;grid-template-columns:auto minmax(0,auto);justify-content:center;gap:5px 8px;align-items:center;max-width:100%}
.said .st{font-size:14.5px;font-weight:600;color:var(--text-dim);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:left}
.ph .said .st{font-size:13px}
.ph .acc.fin{gap:9px}
.ph .acc.fin .av.xl{width:40px;height:40px;font-size:18px}
/* 좌우 대칭 단추 — 체크 자리를 미리 비운다 */
.b.sym{gap:8px;padding:0 16px}
.b.sym>span{flex:1;text-align:center}
.ring{width:20px;height:20px;border-radius:50%;border:2px solid currentColor;opacity:.55;flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center}
.ring.ghost{visibility:hidden}
.b.sym.on .ring{opacity:1;background:#fff;border-color:#fff;color:var(--bad)}
.b.sym.pri.on .ring{color:var(--accent)}
.b.sym.ghost.on{border-color:var(--accent);background:var(--accent-soft);color:var(--accent);box-shadow:inset 0 0 0 1.5px var(--accent)}
.b.sym.ghost.on .ring{background:var(--accent);border-color:var(--accent);color:#fff}
.b.sym.danger:not(.on),.b.sym.pri:not(.on){}
.fb:has(.on) .b.sym:not(.on){opacity:.5;box-shadow:none}
/* 결과 */
.res.fin{gap:12px;width:100%;max-width:640px;align-self:center}
.res.fin .tiles{gap:8px}
.pts{display:grid;gap:6px;grid-template-columns:repeat(3,minmax(0,1fr))}
.pcf .pts.n10{grid-template-columns:repeat(5,minmax(0,1fr))}
.pcf .res.fin:has(.pts.n10){max-width:none}
.pts li{display:flex;align-items:center;gap:6px;min-height:40px;padding:0 12px;border-radius:12px;background:var(--surface-2);font-size:15px;min-width:0}
.pts li .nk{overflow:hidden;text-overflow:ellipsis}
.pts li .pt{margin-left:auto;font-weight:900;font-size:17px;color:var(--accent)}
.pts li.zero .pt{color:var(--text-dim);font-weight:600}
.pts li.zero .nk{opacity:.6}
.pts li.liar{box-shadow:inset 0 0 0 1.5px var(--bad)}
.ph .pts{grid-template-columns:repeat(2,minmax(0,1fr));gap:5px}
.ph .pts li{min-height:32px;font-size:13.5px;padding:0 10px}
.ph .pts li .pt{font-size:15px}
.ph .pts.n10 li{min-height:29px}
.tiles.two{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.pcf .tiles.two{grid-template-columns:repeat(2,minmax(0,260px));justify-content:center}
.tiles.two .tile.big{min-width:0}
.tiles.two .tile>span{display:inline-flex;gap:0;align-items:center}
.ph .lm{justify-content:center}
.ph .lc{flex:1 1 auto}
.ph .chat{flex:0 0 auto}
.ph .log p:nth-last-child(n+4){display:block}
.pcf .log p:nth-last-child(n+5){display:none}
/* 휴대폰: 카드에 남는 높이는 먼저 채팅 기록으로(3~5줄), 그다음 카드로 */
.ph .lc{flex:1 1 auto;padding:10px 12px;gap:7px}
.ph .chat{flex:1000 1 auto;min-height:146px;max-height:190px}
.ph .chat:has(.cin-in.mode){min-height:153px;max-height:197px}
.ph .log{flex:1 1 74px;min-height:74px;height:auto}
.ph .lm{flex:1 1 auto}
.ph .lm>.sl.fin{flex:1 1 auto;gap:4px;grid-auto-rows:minmax(40px,44px)}
.ph .lm>.sl.fin.two{gap:5px;grid-auto-rows:minmax(40px,46px)}
/* 휴대폰 키워드 띠: 주제는 왼쪽 작게, 키워드는 한가운데 */
.ph .kw.band{flex-direction:row;align-items:center;justify-content:center;min-height:36px;padding:3px 12px}
.ph .kw.band .tp{position:absolute;left:12px;top:50%;transform:translateY(-50%);font-size:11.5px}
.ph .kw.band .wd{font-size:23px;line-height:1.25}
.ph .kw.band .wd.sent{font-size:18.5px;line-height:1.5}
/* 진행 줄: 마지막 동그라미에 그림 */
.skip-icons i.last{width:24px;height:24px;display:inline-flex;align-items:center;justify-content:center;color:var(--accent-2);opacity:.8;margin-left:1px}
.skip-icons i.last .ic{width:13px;height:13px;stroke-width:2.6}
.skip-icons i.last.on{color:#fff;opacity:1}
.skip-icons.sm i.last{width:19px;height:19px}
.skip-icons.sm i.last .ic{width:10.5px;height:10.5px;stroke-width:2.8}
/* 휴대폰 토론 끝: 단추와 동그라미 한 줄 */
.ph .lf.vf.inl{flex-direction:row;justify-content:center;gap:10px;padding-top:7px}
.ph .lf.vf.inl .fb{width:auto;flex:0 0 auto}
.ph .lf.vf.inl .fb .b.vb.one{flex:0 0 132px;height:44px;min-height:44px;font-size:15px;padding:0 10px}
.ph .lf.vf.inl .vp>span:first-child{display:none}
.ph .lf.vf{padding-top:8px}
/* 미제출 딱지 */
.nosub{display:inline-flex;align-items:center;height:20px;padding:0 8px;border-radius:999px;background:var(--surface-3);color:var(--text-dim);font-style:normal;font-weight:800;font-size:11.5px;white-space:nowrap;vertical-align:middle}
.pop .nosub{height:24px;font-size:13px;padding:0 10px}
/* 저절로 뜬 창: 2초 줄 */
.autobar{display:block;width:100%;height:4px;border-radius:4px;background:var(--accent-soft);overflow:hidden;margin-top:2px}
.autobar b{display:block;width:62%;height:100%;border-radius:4px;background:var(--accent)}
/* 채팅 줄 수 표 */
#cl{border-collapse:collapse;font-size:13px;margin:6px 0 14px}
#cl td,#cl th{border:1px solid #e6dcf7;padding:3px 10px;text-align:center;background:#fff}
#cl th{font-weight:800}
body.one #clw{display:none}
body.one .wrap>h1,body.one .lead,body.one .toc,body.one #fullp,body.one h2,body.one .why{display:none}
body.one figure.v:not(.show){display:none}
body.one .wrap>section{border:0;margin:0;padding:0}
`;

const html = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>샘플 12-05 — 라이어 게임 최종본</title>
<link rel="stylesheet" href="../../../node_modules/pretendard/dist/web/variable/pretendardvariable.css">
<style>${baseCss}${extraCss}</style>
</head>
<body>
<div class="wrap">
<h1>라이어 게임 — 최종본 (12-05 에 고르신 것 + 다시 만든 것)</h1>
<p class="lead">단계마다 하나씩입니다. 왼쪽은 PC(1280×720 을 줄여 보임), 오른쪽은 휴대폰(360×640). 6명 판과 10명 판을 같이 그렸습니다. 주제 음식, 키워드 떡볶이, 라이어는 호랑이기운, 나는 감자튀김.</p>
<p class="lead">전 단계 공통: 휴대폰은 어느 단계에서도 채팅 입력이 맨 아래 / 치는 것(설명, 변론, 키워드 답)은 모두 그 채팅 칸 하나로 / 안내 문장 없음 / 화면 전체 스크롤 없음(채팅 기록 칸 안에서만 올려 볼 수 있음) / 누른 뒤에도 글 자리가 움직이지 않음. 보라색 ♪ 줄은 효과음이 나는 순간입니다.</p>
<div id="clw"><p class="lead">휴대폰 채팅 기록 줄 수(카드에 텅 비는 높이만 채팅으로 돌림, 3줄에서 5줄 사이, 줄 단위로 맞춤):</p><table id="cl"></table></div>
<p id="fullp"><button id="fullbtn" style="height:36px;padding:0 14px;border-radius:999px;border:1.5px solid #e6dcf7;background:#fff;font:inherit;font-weight:700;cursor:pointer">PC 화면 실제 크기로 보기</button></p>
<nav class="toc"><a href="#F1">1 배정</a><a href="#F2">2 설명</a><a href="#F3">3 토론</a><a href="#F4">4 지목 투표</a><a href="#F5">5 동점</a><a href="#F6">6 변론</a><a href="#F7">7 최종 투표</a><a href="#F8">8 키워드 맞히기</a><a href="#F9">9 결과</a><a href="#F10">10 이의제기</a><a href="#F11">11 바보형</a></nav>
${[S1, S2, S3, S4, S5, S6, S7, S8, S9, S10, S11].join('\n')}
</div>
<script>
(function(){var b=document.getElementById('fullbtn');function set(on){document.body.classList.toggle('full',on);b.textContent=on?'PC 화면 줄여서 보기':'PC 화면 실제 크기로 보기';}
b.addEventListener('click',function(){set(!document.body.classList.contains('full'));});if(location.hash==='#full')set(true);
var m=location.search.match(/[?&]f=([\\w-]+)/);if(m){document.body.classList.add('one');m[1].split(',').forEach(function(id){var e=document.getElementById(id);if(e)e.classList.add('show');});}
// 휴대폰 채팅 기록을 줄 단위로 맞추고(3~5줄) 묶음별 줄 수 표를 만든다
var rowsBy={};document.querySelectorAll('.fr.ph').forEach(function(f){var lg=f.querySelector('.log'),ch=f.querySelector('.chat');if(!lg||!lg.offsetHeight)return;var n=Math.max(3,Math.min(5,Math.floor((lg.clientHeight-10+3)/21.2)));if(lg.classList.contains('scroll'))n=Math.max(n,3);lg.style.flex='0 0 auto';lg.style.minHeight='0';lg.style.height=Math.round(n*21.2-3+12)+'px';ch.style.flex='0 0 auto';ch.style.minHeight='0';ch.style.maxHeight='none';var ps=lg.querySelectorAll('p');if(!lg.classList.contains('scroll'))for(var i=0;i<ps.length-n;i++)ps[i].style.display='none';var id=(f.closest('figure')||{}).id||'';var k=id.replace(/-\d+$/,'');(rowsBy[k]=rowsBy[k]||[]).push([id,f.classList.contains('h600')?600:640,n]);});
var cl=document.getElementById('cl');if(cl){var h='<tr><th>단계</th><th>줄 수 (화면마다)</th></tr>';Object.keys(rowsBy).forEach(function(k){var a=rowsBy[k].map(function(r){return r[2]});var mn=Math.min.apply(null,a),mx=Math.max.apply(null,a);var six=rowsBy[k].filter(function(r){return r[1]===600}).map(function(r){return r[2]});h+='<tr><td>'+k+'</td><td>'+(mn===mx?mn+'줄':mn+'~'+mx+'줄')+(six.length?' (아이폰 SE '+Math.min.apply(null,six)+'줄)':'')+'</td></tr>';});cl.innerHTML=h;}
// 넘침 검사: ?check 를 붙이면 프레임 밖으로 나간 화면을 빨갛게
if(/[?&]check/.test(location.search)){var bad=[];document.querySelectorAll('.fr').forEach(function(f){var fr=f.getBoundingClientRect();var sc=f.classList.contains('pcf')&&!document.body.classList.contains('full')?1:1;f.querySelectorAll('.lc,.chat,.cin,.lf,.sl li,.pop,.pts li,.b').forEach(function(e){var r=e.getBoundingClientRect();if(r.bottom>fr.bottom+1||r.right>fr.right+1||r.top<fr.top-1){bad.push((f.closest('figure')||{}).id+' '+f.className+' '+e.className);e.style.outline='3px solid red';}});
f.querySelectorAll('.lm').forEach(function(m){var mr=m.getBoundingClientRect();Array.prototype.forEach.call(m.children,function(e){var r=e.getBoundingClientRect();if(r.top<mr.top-1||r.bottom>mr.bottom+1){bad.push((f.closest('figure')||{}).id+' '+f.className+' lm child overflow '+Math.round(Math.max(mr.top-r.top,r.bottom-mr.bottom)));e.style.outline='3px solid red';}});});f.querySelectorAll('.lc').forEach(function(c){if(c.scrollHeight>c.clientHeight+1)bad.push((f.closest('figure')||{}).id+' '+f.className+' card inner overflow '+(c.scrollHeight-c.clientHeight));});});document.querySelectorAll('.fr.ph .sl.fin').forEach(function(sl){var li=sl.querySelectorAll('li');if(li.length<2)return;var cols=sl.classList.contains('two')?2:1;var pitch=li[cols].getBoundingClientRect().top-li[0].getBoundingClientRect().top;if(pitch<43.5)bad.push((sl.closest('figure')||{}).id+' ph row pitch '+pitch.toFixed(1));});document.title='BAD '+bad.length+' :: '+bad.join(' | ');}
})();
</script>
</body>
</html>
`;
fs.writeFileSync(path.join(dir, 'liar-final.html'), html);
console.log('ok', html.length);
