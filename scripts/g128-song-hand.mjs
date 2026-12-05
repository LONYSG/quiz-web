// =============================================================================
// G128 1부 A — GEN 이 손으로 정한 칸: 장르(9종 · 한 줄 까닭) · titleKo 덮어쓰기 · 더할 표기 변형
//   키 = g128-plan 의 번호(1~273 · 결과 01~07 순서)
//   장르 글자: I 아이돌 · B 발라드 · D 댄스 · H 힙합 · R R&B · K 록/밴드 · O OST · T 트로트 · F 포크/인디 (pop · jpop 은 글 그대로)
// =============================================================================
export const GENRE_CODE = { I: '아이돌', B: '발라드', D: '댄스', H: '힙합', R: 'R&B', K: '록/밴드', O: 'OST', T: '트로트', F: '포크/인디' };
const WHY = { I: '아이돌 그룹 곡', B: '느린 이별 · 사랑 노래(발라드)', D: '솔로 · 예능 댄스곡', H: '랩 중심 곡', R: 'R&B · 소울 창법 곡', K: '밴드 편성 곡', O: '드라마 · 영화 OST 로 알려진 곡', F: '어쿠스틱 · 싱어송라이터 곡' };

// 1~257 = kr (한 글자씩 · 번호 순)
const KR_CHUNKS = [
  ['IKBBIKIIDHRBDDIIIIDBDIOIBIIIOKHIDFDIIBOIIBIIDIFIRRIIIDK', 55],
  ['BBDRFODHIBKDHDHBKIIRKODIIIDDBIRIBHBIIIIIIIIIDKII', 48],
  ['FFFFIIIIIIIIIIIDDRBIBBOBIIIDDDIBBFIBBIKBFBDOO', 45],
  ['OIIIIIIDDIIIHDDOFDDHBBBBIIBHIHHIIIIIHDFIIIIIDIH', 47],
  ['IIIIIIIDFFBIIIIIDFOFBHIIIBIOODDIIIIKIBRKH', 41],
  ['OBHBBBRBDHHBBBIHKIRBI', 21],
]; // 1~55 · 56~103 · 104~148 · 149~195 · 196~236 · 237~257
for (const [c, n] of KR_CHUNKS) if (c.length !== n) throw new Error(`장르 조각 ${c.length} ≠ ${n}`);
const KR = KR_CHUNKS.map(([c]) => c).join('');
// 까닭이 글자 기본과 다른 곡(번호 → 까닭)
const WHY_ONE = {
  23: '드라마 드림하이 OST', 29: '드라마 시크릿가든 OST', 39: '드라마 응답하라 1997 OST', 61: '드라마 주군의 태양 OST', 77: '드라마 응답하라 1994 OST(리메이크)',
  126: '드라마 또 오해영 OST', 147: '드라마 호텔 델루나 OST', 148: '드라마 호텔 델루나 OST', 149: '드라마 슬기로운 의사생활 OST', 164: '드라마 최고의 사랑 OST',
  214: '드라마 선재 업고 튀어 OST', 223: '애니메이션 케이팝 데몬 헌터스 OST', 224: '애니메이션 케이팝 데몬 헌터스 OST', 237: '드라마 미안하다 사랑한다 OST',
  9: '싸이 솔로 댄스곡', 19: '무한도전 가요제 곡(댄스)', 33: '무한도전 가요제 곡(댄스)', 78: '무한도전 가요제 곡(댄스)', 100: '무한도전 가요제 곡(댄스)', 157: '놀면 뭐하니 싹쓰리 댄스곡',
  102: '빅뱅 곡 — 기존 빅뱅 곡과 같이 아이돌', 189: '빅뱅 곡 — 기존 빅뱅 곡과 같이 아이돌', 231: 'QWER — 기존 곡과 같이 록/밴드',
};
// pop · jpop(258~273)
const OTHER = {
  258: '팝', 259: '팝', 260: '팝', 261: '팝', 262: '팝', 263: '댄스', 264: '팝', 265: '댄스', 266: '팝', 267: '팝',
  268: 'J-pop', 269: '애니 OST', 270: '애니 OST', 271: '애니 OST', 272: '애니 OST', 273: 'J-pop',
};
const OTHER_WHY = { 262: '디즈니 겨울왕국 OST 이지만 팝 분류는 칩이 없어 팝', 269: '귀멸의 칼날 무한열차편 주제가', 270: '주술회전 오프닝', 271: 'SPY×FAMILY 오프닝', 272: '도쿄 리벤저스 오프닝' };

export function genreOf(n) {
  if (n <= 257) { const c = KR[n - 1]; if (!GENRE_CODE[c]) throw new Error(`장르 글자 없음 ${n}`); return { genre: GENRE_CODE[c], genreWhy: WHY_ONE[n] ?? WHY[c] }; }
  return { genre: OTHER[n], genreWhy: OTHER_WHY[n] ?? null };
}
if (KR.length !== 257) throw new Error(`KR 장르 ${KR.length} ≠ 257`);

// titleKo 덮어쓰기(자동 = 한글 제목 그대로 · 아니면 alt 중 첫 한글 꼴)
export const TITLE_KO = { 112: '디엔에이', 175: '나의 엑스에게', 191: '마피아 인 더 모닝', 207: '파이팅' };
// 더할 표기 변형(번호 → [제목 변형…]) — 지시서 4절 "빠진 걸로 알려진 것" + GEN 이 본 것
export const ADD = {
  112: ['디엔에이'], 175: ['나의 엑스에게', '나의 X 에게'], 191: ['마피아 인 더 모닝', '마피아'],
  273: ['퍼스트러브', 'ファースト·ラヴ'], 269: ['호무라', '불꽃'], 262: ['렛잇고'],
};
// 가수 변형 더하기(번호 → [가수 변형…])
export const ADD_ARTIST = {};
// legend(1999 First Love — 지시서 4절)
export const LEGEND = { 273: '우타다 히카루 데뷔 앨범 표제곡 · 일본 앨범 판매 역대 1위 · 드라마 첫사랑(2022)으로 다시 알려짐' };
