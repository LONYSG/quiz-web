#!/usr/bin/env node
// =============================================================================
// G128 1부 A — 노래 새 곡(web song 결과 01~07 · 273곡) → 계획 파일 data/pipeline/audit/g128-plan.json
//   제목 다듬기(feat · Clean Ver. · 괄호 영문 병기 떼기) · 가수 다듬기((feat. …) · (with …) 떼기)
//   뺌: 삭제필요.md 67곡 · 이미 있는 곡(정규화 제목 + 가수) — 세글자(song-0006 rejected)는 원곡이 있으면 그 행을 살린다(revive)
//   가수 영문(iTunes 검색 · 대응용)은 아래 EN 표(공식 영문 표기)
// 사용: node scripts/g128-song-plan.mjs
// =============================================================================
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const AUD = path.join(ROOT, 'data/pipeline/audit');
const N = (s) => String(s ?? '').normalize('NFKC').toLowerCase().replace(/\(.*?\)/g, '').replace(/[^\p{L}\p{N}]/gu, '');

// 가수 → [정본 가수(이 판에서 쓸 표기), 영문 표기들…]
export const EN = {
  '카라': ['카라', 'KARA'], '씨엔블루': ['씨엔블루', 'CNBLUE'], '이승기': ['이승기', 'Lee Seung Gi'], '옴므': ['옴므', 'Homme'],
  '소녀시대': ['소녀시대', "Girls' Generation"], '핫 포테이토': ['핫 포테이토', 'Hot Potato'], '포미닛': ['포미닛', '4MINUTE', '4Minute'],
  '애프터스쿨': ['애프터스쿨', 'After School'], '싸이': ['싸이', 'PSY'], 'DJ DOC': ['DJ DOC', 'DJ DOC'], '휘성': ['휘성', 'Wheesung', 'Realslow'],
  '다비치': ['다비치', 'Davichi'], '이효리': ['이효리', 'Lee Hyori'], 'G.NA': ['G.NA', 'G.NA', '지나'], '시크릿': ['시크릿', 'Secret'],
  'f(x)': ['f(x)', 'f(x)', '에프엑스'], '에프엑스': ['f(x)', 'f(x)', '에프엑스'], '빅뱅': ['빅뱅', 'BIGBANG'], 'BIGBANG': ['빅뱅', 'BIGBANG'], 'GG': ['GG', 'GG', '지지'],
  '김범수': ['김범수', 'Kim Bum Soo', 'Kim Bumsoo'], '박봄': ['박봄', 'Park Bom'], '2NE1': ['2NE1', '2NE1', '투애니원'], '아이유': ['아이유', 'IU'],
  '미쓰에이': ['미쓰에이', 'miss A'], '씨스타19': ['씨스타19', 'SISTAR19'], '현빈': ['현빈', 'Hyun Bin'], '버스커 버스커': ['버스커 버스커', 'Busker Busker'],
  '리쌍': ['리쌍', 'Leessang'], '처진 달팽이': ['처진 달팽이', 'Sagging Snail'], '10cm': ['10CM', '10cm', '십센치'], '10CM': ['10CM', '10cm', '십센치'],
  '현아': ['현아', 'HyunA'], '원더걸스': ['원더걸스', 'Wonder Girls'], '케이윌': ['케이윌', 'K.Will'], '정은지, 서인국': ['정은지, 서인국', 'Jung Eun Ji', 'Seo In Guk'],
  '티아라': ['티아라', 'T-ARA'], '오렌지캬라멜': ['오렌지캬라멜', 'Orange Caramel'], '비스트': ['비스트', 'BEAST'], '보아': ['보아', 'BoA'],
  '소녀시대-태티서': ['소녀시대-태티서', "Girls' Generation-TTS", 'TaeTiSeo', '태티서'], '주니엘': ['주니엘', 'JUNIEL'], '인피니트': ['인피니트', 'INFINITE'],
  '나얼': ['나얼', 'Naul'], '이하이': ['이하이', 'Lee Hi', 'LEE HI'], '트러블메이커': ['트러블메이커', 'Trouble Maker'], '슈퍼주니어': ['슈퍼주니어', 'Super Junior'],
  '샤이니': ['샤이니', 'SHINee'], '박진영': ['박진영', 'J.Y. Park', 'JYP'], '이승철': ['이승철', 'Lee Seung Chul'], '긱스, 소유': ['긱스, 소유', 'Geeks', 'Soyou'],
  '로이킴': ['로이킴', 'Roy Kim'], '윤미래': ['윤미래', 'Yoon Mi Rae', 'Tasha'], '에일리': ['에일리', 'Ailee'], '소유, 매드클라운': ['소유, 매드클라운', 'Soyou', 'Mad Clown'],
  '크레용팝': ['크레용팝', 'Crayon Pop'], '허각, 정은지': ['허각, 정은지', 'Huh Gak', 'Jung Eun Ji'], '지드래곤': ['G-DRAGON', 'G-DRAGON', '지드래곤'], 'G-DRAGON': ['G-DRAGON', 'G-DRAGON', '지드래곤'],
  '거미': ['거미', 'Gummy'], '조용필': ['조용필', 'Cho Yong Pil'], '성시경': ['성시경', 'Sung Si Kyung'], '정형돈': ['정형돈', 'Jung Hyung Don'],
  '걸스데이': ['걸스데이', "Girl's Day"], '선미': ['선미', 'SUNMI'], '소유, 정기고': ['소유, 정기고', 'Soyou', 'Junggigo'], '에이핑크': ['에이핑크', 'Apink'],
  '엠씨더맥스': ['엠씨더맥스', 'M.C the MAX'], '개리, 정인': ['개리, 정인', 'Gary', 'Jung In'], '이선희': ['이선희', 'Lee Sun Hee'], 'AOA': ['AOA', 'AOA', '에이오에이'],
  '씨스타': ['씨스타', 'SISTAR'], 'EXID': ['EXID', 'EXID'], '여자친구': ['여자친구', 'GFRIEND'], '엑소': ['엑소', 'EXO'], '박명수, 아이유': ['박명수, 아이유', 'Park Myung Soo', 'IU'],
  '혁오': ['혁오', 'HYUKOH'], '볼빨간사춘기': ['볼빨간사춘기', 'BOL4', 'Bolbbalgan4'], 'TWICE': ['TWICE', 'TWICE', '트와이스'], '방탄소년단': ['방탄소년단', 'BTS'],
  '레드벨벳': ['레드벨벳', 'Red Velvet'], 'BLACKPINK': ['BLACKPINK', 'BLACKPINK', '블랙핑크'], '제니': ['제니', 'JENNIE'], '헤이즈': ['헤이즈', 'Heize'],
  '악뮤': ['악뮤', 'AKMU', 'Akdong Musician'], 'AKMU (with 아이유)': ['악뮤', 'AKMU', 'Akdong Musician'], 'WINNER': ['WINNER', 'WINNER', '위너'], '닐로': ['닐로', 'Nilo'],
  '정승환': ['정승환', 'Jung Seung Hwan'], '워너원': ['워너원', 'Wanna One'], '마마무': ['마마무', 'MAMAMOO'], '청하': ['청하', 'CHUNG HA'],
  '박원': ['박원', 'Park Won'], '김동률': ['김동률', 'Kim Dong Ryul'], '문문': ['문문', 'MoonMoon'], '벤': ['벤', 'BEN'], '임재현': ['임재현', 'Lim Jae Hyun', 'Jaehyun Lim'],
  'ITZY': ['ITZY', 'ITZY', '있지'], '엔플라잉': ['엔플라잉', 'N.Flying'], '장혜진, 윤민수': ['장혜진, 윤민수', 'Jang Hye Jin', 'Yoon Min Soo'], '장범준': ['장범준', 'Jang Beom June'],
  '황인욱': ['황인욱', 'Hwang In Wook'], '화사': ['화사', 'Hwa Sa', 'HWASA'], '태연': ['태연', 'TAEYEON'], '조정석': ['조정석', 'Jo Jung Suk', 'Cho Jung-seok'],
  '싹쓰리': ['싹쓰리', 'SSAK3'], '오마이걸': ['오마이걸', 'OH MY GIRL'], '블루 (BLOO)': ['BLOO', 'BLOO', '블루'], '미란이, 먼치맨, 쿤디판다, 머쉬베놈': ['미란이, 먼치맨, 쿤디판다, 머쉬베놈', 'Mirani', 'Munchman', 'Khundi Panda', 'MUSHVENOM'],
  'MSG워너비 (M.O.M)': ['MSG워너비(M.O.M)', 'M.O.M', 'MSG Wannabe'], 'WSG워너비 (가야G)': ['WSG워너비(가야G)', 'WSG WANNABE', 'GAYA G'], '김민석': ['김민석', 'Kim Min Seok'],
  '경서': ['경서', 'Kyoung Seo', 'KyoungSeo'], 'sokodomo': ['sokodomo', 'sokodomo', '소코도모'], 'IVE': ['IVE', 'IVE', '아이브'], '박재범': ['박재범', 'Jay Park'],
  "BE'O": ["BE'O", "BE'O", '비오'], 'LE SSERAFIM': ['LE SSERAFIM', 'LE SSERAFIM', '르세라핌'], 'STAYC': ['STAYC', 'STAYC', '스테이씨'], 'aespa': ['aespa', 'aespa', '에스파'],
  '제시': ['제시', 'Jessi'], '최예나 (feat. BIBI)': ['최예나', 'YENA', 'Choi Ye Na'], '로제': ['로제', 'ROSÉ', 'ROSE'], '(여자)아이들': ['(여자)아이들', '(G)I-DLE', 'i-dle'],
  '지코': ['지코', 'ZICO'], 'NewJeans': ['NewJeans', 'NewJeans', '뉴진스'], 'FIFTY FIFTY': ['FIFTY FIFTY', 'FIFTY FIFTY', '피프티피프티'], '정국': ['정국', 'Jung Kook', 'JUNG KOOK'],
  '박재정': ['박재정', 'Park Jae Jung', 'Parc Jae Jung'], 'BSS(부석순)': ['부석순', 'BSS', 'SEVENTEEN'], 'BIBI': ['BIBI', 'BIBI', '비비'], '이클립스': ['이클립스', 'ECLIPSE'],
  '이무진': ['이무진', 'Lee Mu Jin'], 'RIIZE': ['RIIZE', 'RIIZE', '라이즈'], '지수': ['지수', 'JISOO'], 'HUNTR/X': ['HUNTR/X', 'HUNTR/X', 'HUNTRX', '헌트릭스'],
  'Saja Boys': ['Saja Boys', 'Saja Boys', '사자보이즈'], 'BOYNEXTDOOR': ['BOYNEXTDOOR', 'BOYNEXTDOOR', '보이넥스트도어'], 'ALLDAY PROJECT': ['ALLDAY PROJECT', 'ALLDAY PROJECT', '올데이 프로젝트'],
  'BABYMONSTER': ['BABYMONSTER', 'BABYMONSTER', '베이비몬스터'], 'QWER': ['QWER', 'QWER', '큐더블유이알'], 'SEVENTEEN': ['세븐틴', 'SEVENTEEN'], '경서예지, 전건호': ['경서예지, 전건호', 'Kyoungseo Yeji', 'GyeongseoYeji', 'Jeon Gun Ho', 'JEON KEONHO'],
  '이영지': ['이영지', 'Lee Young Ji'], 'DAY6': ['DAY6', 'DAY6', '데이식스'], '박효신': ['박효신', 'Park Hyo Shin'], '김종국': ['김종국', 'Kim Jong Kook'],
  'MC몽': ['MC몽', 'MC Mong'], '쿨': ['쿨', 'COOL', 'Cool'], 'KCM': ['KCM', 'KCM'], '엠투엠': ['엠투엠', 'M to M', 'M To M'], '채연': ['채연', 'Chae Yeon'],
  '에픽하이': ['에픽하이', 'Epik High'], '가비엔제이': ['가비엔제이', 'Gavy NJ'], '신혜성, 린': ['신혜성, 린', 'Shin Hye Sung', 'Lyn'], 'MC몽, 김태우': ['MC몽, 김태우', 'MC Mong', 'Kim Tae Woo'],
  'FT아일랜드': ['FT아일랜드', 'FTISLAND', 'FT Island'], '브라운 아이즈': ['브라운 아이즈', 'Brown Eyes'], '에이트': ['에이트', '8Eight', 'Eight'], '빅뱅, 2NE1': ['빅뱅, 2NE1', 'BIGBANG', '2NE1'],
  'Pharrell Williams': ['Pharrell Williams', 'Pharrell Williams', '퍼렐 윌리엄스'], 'John Legend': ['John Legend', 'John Legend', '존 레전드'], 'OneRepublic': ['OneRepublic', 'OneRepublic', '원리퍼블릭'],
  'Ed Sheeran': ['Ed Sheeran', 'Ed Sheeran', '에드 시런'], 'Idina Menzel': ['Idina Menzel', 'Idina Menzel', '이디나 멘젤'], 'The Chainsmokers & Coldplay': ['The Chainsmokers & Coldplay', 'The Chainsmokers', 'Coldplay', '체인스모커스', '콜드플레이'],
  'Imagine Dragons': ['Imagine Dragons', 'Imagine Dragons', '이매진 드래곤스'], 'The Weeknd': ['The Weeknd', 'The Weeknd', '위켄드'], 'Tones and I': ['Tones and I', 'Tones and I', '톤즈 앤 아이'],
  'Bruno Mars': ['Bruno Mars', 'Bruno Mars', '브루노 마스'], 'Ado': ['아도', 'Ado', 'アド'], 'LiSA': ['리사', 'LiSA'], 'Eve': ['이브', 'Eve'],
  'Official髭男dism': ['오피셜히게단디즘', 'Official HIGE DANdism', 'Official髭男dism', '히게단'], '宇多田ヒカル': ['우타다 히카루', 'Hikaru Utada', '宇多田ヒカル'],
};

// 제목 다듬기(지시서 2절 — 정본 · 뗀 원래 꼴은 변형 후보)
const TITLE_FIX = {
  'Seven (feat. Latto) - Clean Ver.': 'Seven', 'Fighting (Feat. 이영지)': 'Fighting', 'UNFORGIVEN (feat. Nile Rodgers)': 'UNFORGIVEN',
  'SPOT! (feat. JENNIE)': 'SPOT!', 'Small girl (feat. 도경수)': 'Small girl', '해야 (HEYA)': '해야', '뛰어(JUMP)': '뛰어',
};

// 연도 고침(GEN · iTunes 원곡 발매 해 — web 이 차트 해를 적은 곡) — 보고에
export const YEAR_FIX = { '내 손을 잡아': 2011 }; // 최고의 사랑 OST(2011) · 2021 은 차트 해
const items = JSON.parse(readFileSync(path.join(ROOT, 'data/minigame/song/items.json'), 'utf8')).items;
const del = readFileSync(path.join(ROOT, 'web-desk/song/삭제필요.md'), 'utf8').split('\n').filter((l) => l.startsWith('- '))
  .map((l) => l.slice(2).match(/^(.*) — (.*) \((\d+)\)/)).filter(Boolean).map((m) => ({ title: m[1], artist: m[2] }));

const plan = []; const cut = []; let n = 0;
for (let k = 1; k <= 7; k++) {
  const piece = `0${k}`;
  const j = JSON.parse(readFileSync(path.join(ROOT, `web-desk/song/받은것/결과-${piece}.json`), 'utf8'));
  for (const s of j.songs) {
    n++;
    const en = EN[s.artist]; if (!en) throw new Error(`가수 영문 없음: ${s.artist}`);
    const title = TITLE_FIX[s.title] ?? s.title;
    const base = { key: `g128-${String(n).padStart(3, '0')}`, piece, rawTitle: s.title, title, artist: en[0], rawArtist: s.artist };
    if (del.some((d) => N(d.title) === N(title) && (N(d.artist) === N(en[0]) || en.some((e) => N(e) === N(d.artist))))) { cut.push({ ...base, why: '삭제 목록(찬종이 지움)' }); continue; }
    const same = items.find((x) => N(x.title) === N(title) && [x.artist, ...x.artistVariants].some((a) => en.some((e) => N(e) === N(a)) || N(a) === N(s.artist)));
    let revive = null;
    if (same) { if (same.status === 'rejected') revive = same.id; else { cut.push({ ...base, why: `이미 있음 ${same.id}(${same.status})` }); continue; } }
    // 출처: 곡의 chart.source 와 맞는 연 페이지(제목에 연도 · 출처 낱말) · 못 맞추면 그 조각의 opened 전부
    const src = s.chart?.source ?? ''; const yr = String(s.chart?.year ?? s.year);
    const words = src.split(/[\s()·]+/).filter((w) => w.length >= 2);
    let opened = j.opened.filter((o) => o.title.includes(yr) && words.some((w) => o.title.includes(w) || o.site.includes(w)));
    if (!opened.length) opened = j.opened.filter((o) => o.title.includes(yr));
    if (!opened.length) opened = j.opened;
    plan.push({
      ...base, revive, artistEn: en[1], artistAlt: en.slice(1).concat(s.artist !== en[0] ? [s.artist] : []),
      titleAlt: [...new Set([...(s.alt ?? []), ...(title !== s.title ? [s.title] : [])])],
      year: YEAR_FIX[title] ?? s.year, yearRaw: s.year, lang: s.lang, chart: s.chart ?? null, famous: s.famous,
      sources: opened.map((o) => ({ url: o.url, note: `${o.site} — ${o.title}` })),
    });
  }
}
writeFileSync(path.join(AUD, 'g128-plan.json'), JSON.stringify({ round: 'G128', at: new Date().toISOString(), input: n, items: plan, cut }, null, 1) + '\n');
console.log(`[g128-song-plan] 입력 ${n} · 계획 ${plan.length}(되살림 ${plan.filter((x) => x.revive).length}) · 뺌 ${cut.length}`);
for (const c of cut) console.log('  뺌', c.key, c.title, '—', c.artist, ':', c.why);
