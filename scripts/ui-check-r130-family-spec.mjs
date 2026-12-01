// =============================================================================
// ★★ R130 D — 정본 표(메인 화면 + 게임 진행 중 화면에서 잰 값 · tmp/r130/family-before*.md) · 견주기
//   창 · 화면의 요소가 역할마다 이 값과 같아야 한다 — 새 창이 어긋나면 ui-check --r130=family 가 FAIL
//   정본 화면 자체("정본 · …")는 견주지 않는다(바꾸지 않는 기준)
// =============================================================================

/** 역할마다 허용 값(PC · 모바일 같은 값 — 모바일 뿌리 글자가 같다) */
export const FAMILY = {
  // 창 틀 = 정본 카드(.card · .question-card · .chat-card 둥근 20 · 테두리) + 바탕 글 15px
  frame: { rad: ['20px', '20px 20px 0px 0px'], fs: [15], why: '정본 카드: 둥근 20 · 바탕 글 15px(메인 · 퀴즈 판 카드) · ★ R135 F-1 휴대폰 창은 아래 끝에 붙어 위 모서리만 둥글다' },
  // 창 제목 — 모든 창 같은 꼴
  title: { fs: [14.4, 19.2], fw: [800, 900], why: '창 제목 0.9rem 900 · 화면 제목 1.2rem 800' },
  // 칸 제목
  section: { fs: [13.1], fw: [800], dim: true, why: '칸 제목 0.82rem 800 옅은 글' },
  // 주 단추(정본: 퀴즈 판 [전송] · 혼자 하기 [보내기] · 끝 [다시] — 15px 700 · 높이 42~44 · 둥근 999 / 메인 큰 단추 · 혼자 하기 [시작])
  primary: { fs: [15, 17.6], fw: [700], h: [38, 56], radIn: ['999px', '20px'], why: '주 단추 15px 700 높이 42~44(큰 단추 1.1rem)' },
  // 보통 단추(작은 단추 .tiny 는 따로)
  button: { fs: [15, 17.6, 20.8], fw: [700, 400], h: [38, 56], why: '보통 단추 15px 700 높이 42~44' },
  tiny: { fs: [12.5], fw: [700], h: [26, 34], why: '작은 단추 .ghost.tiny 0.78rem 700 높이 28' },
  'icon-btn': { h: [27, 44], why: '아이콘 단추 28~29 동그라미 · 알약(모바일 방 머리 35) · ★ R135 F-6 창 ✕ · < 는 누르는 상자 44(보이는 동그라미 28)' },
  tab: { fs: [13.1], fw: [800], h: [30, 36], radIn: ['999px'], activeBorder: true, why: '탭 0.82rem 800 높이 30 · ★ R135 I-1 안내 탭 = 같은 폭 한 줄 36 · 고르면 --accent 테두리(채우지 않음)' },
  choice: { fs: [12.8, 13.6], fw: [700], h: [28, 41], radIn: ['999px'], why: '하나 고르기(.seg · .preset) — ★ R133 휴대폰 방 설정 · 방 만들기 · 빠른 입장 옵션은 누르는 것 40px(docs/26 5절)' },
  row: { fs: [15], fw: [700], radIn: ['12px'], why: '목록 줄 15px 700 둥근 12(--radius-sm)' },
  input: { fs: [15, 14.4], radIn: ['12px'], why: '입력칸 15px 둥근 12 높이 44(정본 퀴즈 판 입력칸)' },
};

const inRange = (v, [a, b]) => v >= a - 0.5 && v <= b + 0.5;

/** 한 창의 요소 목록 → 어긋남 글(없으면 []) */
export function compareFamily(sig, where) {
  if (/^정본/.test(where)) return [];
  const bad = [];
  for (const s of sig) {
    let role = s.role;
    if ((role === 'button' || role === 'primary') && /\btiny\b/.test(s.cls)) role = 'tiny';
    // 공방 목록의 종류 칸(퀴즈 · 캐치 · 라이어)은 메인 화면(PC) 안 요소 = 정본
    if (role === 'tab' && /\bdir-kind\b/.test(s.cls)) continue;
    // 그림 · 아바타 · 띠 단추처럼 글 단추가 아닌 것(정본에도 같은 꼴로 있다)은 뺀다
    if (role === 'button' && /(profile-photo|lob2-me|solo-belt-btn|emoji-btn|qno|fb-chip|ach-|stat-|shop-item|gacha|avatar|swatch|belt-row|mg-|dir-|qj-|gb-make|ys-|yt-)/.test(s.cls)) continue;
    // ★ R131 E-3 — 창 아홉에서 나온 글 단추가 아닌 것: 두 줄 고르기 칸(모드 바꾸기 gb-mode-item) · 펼치는 문제 줄(fb-q) ·
    //   문제 📝 칩(qreport-btn — 정본 퀴즈 판 문제 머리 줄에 같은 꼴) · 사진 + 이름 줄(people-row — 친구 창 줄과 같은 꼴) · 번호판 키(numpad-key — 44 높이 누름 칸)
    if (role === 'button' && /(gb-mode-item|fb-q|qreport-btn|people-row|numpad-key)/.test(s.cls)) continue;
    // ★ R135 — 두 줄 요약 칸(대결 | 분야 | 미니게임) · 끝 화면 숫자 칸 · 띠 줄 · 정원 −/+(40 동그라미) — 글 단추가 아니다
    if (role === 'button' && /(sum-cell|solo-stat|solo-strip|cap-btn)/.test(s.cls)) continue;
    if (role === 'button' && s.iconOnly) role = 'icon-btn'; // 글 없는 아이콘 단추(정원 − · +)
    if (role === 'frame' && (!/(sheet-frame|modal|ach-all-modal|notices-pop)/.test(s.cls) || /mg-cat/.test(s.cls))) continue;
    // ★ R135 G-4 — 네 칸 숫자 상자의 숨은 입력(보이지 않는다 · 칸 그림이 보인다)
    if (/pinbox-input/.test(s.cls)) continue;
    const f = FAMILY[role];
    if (!f) continue;
    const why = [];
    if (f.fs && !f.fs.some((x) => Math.abs(x - s.fs) <= 0.3)) why.push(`글자 ${s.fs}`);
    if (f.fw && !f.fw.includes(s.fw)) why.push(`굵기 ${s.fw}`);
    if (f.h && !inRange(s.h, f.h)) why.push(`높이 ${s.h}`);
    if (f.rad && !f.rad.includes(s.rad)) why.push(`둥근 ${s.rad}`);
    if (f.radIn && !f.radIn.includes(s.rad) && !(f.radIn.includes('999px') && /^(50%|[3-9]\d{2,}px)$/.test(s.rad))) why.push(`둥근 ${s.rad}`);
    if (f.dim && (s.dim === undefined ? !/141, 130, 168|154, 160, 207|163, 163, 163/.test(s.color) : !s.dim)) why.push(`글색 ${s.color}(--text-dim 아님)`);
    if (f.activeBorder && s.active && /^rgb\((138, 107, 255|143, 155, 255)\)$/.test(s.bg)) why.push(`고른 탭이 채움 ${s.bg}`);
    if (why.length) bad.push(`${role} ${s.cls}「${s.text}」 ${why.join(' · ')}`);
  }
  return bad;
}
