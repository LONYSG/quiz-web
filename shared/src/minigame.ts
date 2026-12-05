// =============================================================================
// ★★★ 미니게임 공통 규칙 (R050 · D-234 — 찬종 확정 + 설계 판단)
//
// ★ 찬종: "중간 중간 미니게임이 들어가면 재밌을거 같아 … 로비 게임 설정에 미니게임 포함 여부를 체크박스로 … 확장성 고려해.
//   일단은 체험판 느낌으로 상식퀴즈에 껴넣는걸로." · "모든 미니게임은 단판이 아니라 3~5판정도" ·
//   "미니게임 점수가 높아도 상관 없을것 같음 … 사람이 많으면 최대 3위까지도 포인트 줘도될듯."
// ★ 이 파일은 서버(판정 · 점수)와 화면(표시)이 같이 쓰는 **순수 함수**만 둔다. 판정 권한은 서버에만 있다.
//   · 등장 위치(minigameSlots) · 판 순위와 판 점수(rankRound) · 최종 순위(rankFinal) · 보상(minigameReward)
//   · 소수 표시 자리(decimalsForRanking) — 케이크 기다리기(초) · 균형의 수호자(%) 둘 다 이 함수 하나로
// ★ 값(보상 · 판 점수 · 등장 간격)은 **상수**다 — 실제로 해 보고 조정한다 (01 "미니게임" 장).
// =============================================================================

// ★★ R102 (찬종 #130 — 설명 줄 "30초" · 실제 60초) — 설명 줄의 초는 **판 시간 상수에서** 만든다(숫자를 박지 않는다 · minigame.test 가 대조)
import { ANGLE_PLAY_MS } from './minigame/angle.js';
import { OX_PLAY_MS } from './minigame/ox.js';
import { ODDONE_PENALTY_MS } from './minigame/r053.js';
import { TAP_PLAY_MS } from './minigame/r054.js';
import { SONG_PLAY_MS, SONGYEAR_PLAY_MS } from './minigame/song.js';
import { CHOICE_PLAY_MS, MANY_PLAY_SEC, UNIQUE_PLAY_MS } from './minigame/topics.js';

/** ms → "10초" 의 숫자(소수는 한 자리) */
const sec = (ms: number) => String(Math.round(ms / 100) / 10);
/** 균형의 수호자 — 판마다 10초 (★ R102 카탈로그가 쓰므로 위로 옮김) */
export const BALANCE_PLAY_MS = 10_000;

/** 미니게임 키. ★ 새 미니게임은 여기에 키를 더하고 server/src/minigame/ 에 모듈 하나 · client 에 화면 하나 */
export type MinigameKey =
  | 'cake'
  | 'balance'
  | 'reaction'
  | 'typing'
  | 'circle'
  | 'angle'
  | 'price'
  | 'worldprice'
  | 'photo'
  | 'estimate'
  | 'which'
  // ★ R053
  | 'minority'
  // ★ R060 — 'twothirds'(평균의 2/3) 삭제(찬종 — 둘이면 0 이 필승 · 직관적이지 않음 · D-253). DB 의 옛 행은 전적이라 그대로
  | 'oddone'
  | 'gauge'
  // ★ R054 · ★★★ R138 M 'balloon'(풍선 불기) → 'blackjack'
  | 'blackjack'
  | 'tap'
  // ★ R068 — 사진 연도(docs/18 §8)
  | 'photoyear'
  // ★★★ R080 — 미니게임 1차(D-330 · D-337): 주제 세트 둘 + 퀴즈 문항 보기
  | 'many'
  | 'unique'
  | 'choice'
  // ★★★ R081 — 미니게임 2차(D-338)
  | 'order'
  | 'bingo'
  // ★★★ R084 — 노래 둘(D-341 · docs/18 §10)
  | 'song'
  | 'songyear'
  // ★★★ R085 — OX 10연속(D-342 · docs/18 §11)
  | 'ox';

export interface MinigameInfo {
  key: MinigameKey;
  /** 화면 이름 (가제) */
  name: string;
  /** 한 줄 설명 (규칙 안내 화면) */
  oneLine: string;
  /** 조작 — PC / 모바일 따로 */
  controlsPc: string;
  controlsMobile: string;
  /** 🤸 피지컬·감각류(반복 허용) / 🧠 퀴즈류(경험 시스템 대상 — R052~) */
  kind: 'physical' | 'quiz';
  /** 판 수 (찬종: 3~5판 · 게임별 예상 시간으로 조절) */
  rounds: number;
  /** 예상 시간(초) — 안내 · 결과 포함 */
  estSec: number;
  /** 값이 작을수록 좋은가(케이크 — 오차) · 클수록 좋은가(균형 — 작은 쪽 %) */
  better: 'low' | 'high';
  /** 표시 단위 */
  unit: '초' | '%' | 'ms' | '°' | '년' | '개' | '점' | '쌍' | '줄';
  /**
   * ★ R052 — 판 점수 방식: 'rank'(판 순위 점수 — 기본) · 'correct'(맞히면 1점 · 최종 동점은 맞힌 문항 시간 합이 작은 쪽 — 어느 쪽?)
   *   ★ R084 'value' — 판 값이 곧 판 점수(노래 맞히기 3 · 2 · 1 + 둘 다 1)
   */
  scoring?: 'rank' | 'correct' | 'value';
  /**
   * ★ 최종 동점 가르기: 'none'(공동 순위 — rank 기본) · 'timeSum'(맞힌 문항 시간 합 — correct 기본).
   *   ★★ R060 (D-253 · 찬종 "점수 같으면 공동 순위") — 한 미니게임 안에서는 마지막 판 순위로 가르지 않는다(R053 'lastRank' 없앰).
   */
  tiebreak?: 'none' | 'timeSum';
  /** ★ R053 — 퀴즈 판 자리에서 뽑히는 최소 참가자 수(골라 하기는 된다 · 안내만). 없으면 1 */
  minPlayers?: number;
  /**
   * ★ R051 — 표의 소수 자리. 없으면 소수 표시 규칙(decimalsForRanking — 1위와 2위가 갈리는 자리 · 최대 maxDecimals).
   *   번개손은 ms 정수(0) 고정.
   */
  fixedDecimals?: number;
  /** 소수 표시 규칙의 최대 자리 (없으면 3 · 각도 2) */
  maxDecimals?: number;
  /**
   * ★★ R087 (D-344 · 찬종 테스트 1 "빙고 폐기 혹은 비활성화 · 목록에서 빼" · "노래 몇 년도 삭제" · 객관식 "보기 퀄리티") — 목록에서 뺌(코드는 남김)
   *   카탈로그 · 고르기 · 기본 선택에 안 보이고 저장된 방 설정에 있어도 거른다. 검사 서버(QUIZ_TEST_SERVER) · ui-check 는 보인다(옛 회귀 검사 유지).
   *   되살리기 = 이 칸을 지운다(객관식은 GEN 보기 데이터 뒤 · 빙고는 찬종).
   */
  hidden?: boolean;
  /**
   * ★★★ R138 M — 보상을 순위(minigameReward)가 아니라 판 점수 합에서(블랙잭 — 딜러와의 승패 2 · 1 · 0 · 최대 MINIGAME_REWARD_MAX)
   */
  rewardFrom?: 'rank' | 'total';
}

/** ★ 순서가 표시 순서다 */
export const MINIGAMES: readonly MinigameInfo[] = [
  // ★★★ R085 (D-330 ⑴ · D-342) — OX 10연속(새것 먼저 · choice 꼴)
  {
    key: 'ox',
    name: 'OX 10연속',
    oneLine: `문장 10개 — 맞으면 O, 틀리면 X! ${sec(OX_PLAY_MS)}초 안에 많이 맞히면 이겨요(같으면 빠른 사람)`,
    controlsPc: 'O, X 키(또는 ← →)나 클릭 — 바꿔도 돼요(마지막)',
    controlsMobile: 'O, X 버튼 톡 — 바꿔도 돼요(마지막)',
    kind: 'quiz',
    rounds: 10,
    estSec: 90,
    better: 'low',
    unit: 'ms',
    fixedDecimals: 0,
    scoring: 'correct',
  },
  // ★★★ R084 (D-330 ⑻ · D-341) — 노래 둘(새것 먼저) · 소리는 각 화면이 Apple 미리듣기를 스트리밍
  {
    key: 'song',
    // ★★ R096 (D-353 · 찬종 "캐치마인드·라이어처럼 따로 빼자") — 방식 'song' 으로 옮겨 미니게임 목록에서 뺀다(데이터 · 경험 키 'song|<id>' 그대로)
    hidden: true,
    name: '노래 맞히기',
    oneLine: `${sec(SONG_PLAY_MS)}초 듣고 제목을 치세요! 3곡, 제일 먼저 맞힌 사람만 +1`,
    controlsPc: '제목 입력 → Enter (계속 쳐도 돼요, 맞히면 바로 다음 곡). 소리를 켜 주세요',
    controlsMobile: '입력 → 확인 (계속 쳐도 돼요). 소리를 켜 주세요',
    kind: 'quiz',
    rounds: 3,
    estSec: 130,
    better: 'high',
    unit: '점',
    fixedDecimals: 0,
    scoring: 'value',
    tiebreak: 'none',
  },
  {
    key: 'songyear',
    hidden: true,
    name: '이 노래 몇 년도?',
    oneLine: `${sec(SONGYEAR_PLAY_MS)}초 듣고 노래가 나온 해를 맞혀 보세요! 3곡, 가장 가까운 사람이 1등`,
    controlsPc: '연도 4자리 입력 → Enter (바꿔도 돼요 — 마지막). 소리를 켜 주세요',
    controlsMobile: '연도 4자리 → 확인 (바꿔도 돼요). 소리를 켜 주세요',
    kind: 'quiz',
    rounds: 3,
    estSec: 100,
    better: 'low',
    unit: '년',
    fixedDecimals: 0,
  },
  // ★★★ R081 (D-330 ⑹ ⑽ · D-338) — 빙고 · 순서대로(새것 먼저)
  {
    key: 'bingo',
    hidden: true,
    name: '빙고',
    oneLine: '주제의 정답으로 4×4 판을 직접 채우고, 돌아가며 동시에 하나씩 불러요 — 2줄 먼저 빙고!',
    controlsPc: '채우기는 입력 → Enter, 부르기는 내 판의 칸 클릭',
    controlsMobile: '채우기는 입력 → 확인, 부르기는 내 판의 칸 톡',
    kind: 'quiz',
    rounds: 1,
    estSec: 150,
    better: 'high',
    unit: '줄',
    fixedDecimals: 0,
    minPlayers: 2,
  },
  {
    key: 'order',
    name: '순서대로',
    oneLine: '카드 다섯 장 — 오래된 것부터 차례로 누르세요! 두 장씩 앞뒤 순서가 맞은 쌍마다 1점(10쌍, 3판)',
    controlsPc: '카드 클릭 또는 1 ~ 5 키(누른 순서대로 번호, 다시 누르면 취소)',
    controlsMobile: '카드를 차례로 톡(다시 톡하면 취소)',
    kind: 'quiz',
    rounds: 3,
    estSec: 90,
    better: 'high',
    unit: '쌍',
    fixedDecimals: 0,
  },
  // ★★★ R080 (D-330 · D-337 · 찬종 "여태 나온 아이디어는 전부 샘플로") — 새것 먼저(표시 순서 = 카탈로그 · 기본 선택 포함)
  {
    key: 'many',
    name: '많이 말하기',
    oneLine: `주제 하나 — ${MANY_PLAY_SEC}초 동안 떠오르는 정답을 최대한 많이 치세요! 남의 답은 끝나야 보여요`,
    controlsPc: '입력 → Enter (계속 치기, 맞으면 ✓)',
    controlsMobile: '입력 → 확인 (계속 치기, 맞으면 ✓)',
    kind: 'quiz',
    rounds: 1,
    estSec: 60,
    better: 'high',
    unit: '개',
    fixedDecimals: 0,
  },
  {
    key: 'unique',
    name: '겹치면 무효',
    // ★★★ R099 (찬종 #126) — 여러 답 · 남과 겹친 답은 0 · 안 겹친 정답 수가 점수(판 값 = 판 점수 · 3판 합산)
    oneLine: `${sec(UNIQUE_PLAY_MS)}초 동안 주제에 맞는 답을 여러 개! 남과 겹친 답은 0 — 안 겹친 정답 수로 순위, 3판`,
    controlsPc: '입력 → Enter (여러 번 — 하나씩)',
    controlsMobile: '입력 → 확인 (여러 번 — 하나씩)',
    kind: 'quiz',
    rounds: 3,
    estSec: 75,
    better: 'high',
    unit: '개',
    fixedDecimals: 0,
    scoring: 'value',
    tiebreak: 'none',
    minPlayers: 2,
  },
  {
    key: 'choice',
    hidden: true,
    // ★ R090 (D-347) — 10 → 5 · 저장된 오답 보기(question_choices)만 · 데이터가 들어온 뒤 hidden 을 끈다
    name: '객관식 5연속',
    oneLine: `퀴즈 문제 5개를 보기 넷 중에서 — ${sec(CHOICE_PLAY_MS)}초 안에! 많이 맞히고, 같으면 빠른 사람`,
    controlsPc: '1 ~ 4 키 또는 클릭',
    controlsMobile: '보기를 톡',
    kind: 'quiz',
    rounds: 5,
    estSec: 55,
    better: 'low',
    unit: 'ms',
    fixedDecimals: 0,
    scoring: 'correct',
  },
  {
    key: 'cake',
    // ★ R063 (D-261 · 찬종 #13 "고기 같은게 생고기로 시작해서 점점 익어가고" — 키 cake 그대로 · 이름 · 그림만)
    name: '고기 굽기',
    oneLine: '0초에 누르면 딱 좋게 익어요! 중간부터 숫자와 소리가 사라져요 — 리듬을 기억하세요',
    controlsPc: 'Space 또는 Enter — 한 번만',
    controlsMobile: '화면을 톡 — 한 번만',
    kind: 'physical',
    rounds: 4,
    estSec: 100,
    better: 'low',
    unit: '초',
  },
  {
    key: 'balance',
    name: '균형의 수호자',
    oneLine: `위아래 점을 옮겨 음식을 정확히 반으로 나누세요! ${sec(BALANCE_PLAY_MS)}초`,
    controlsPc: '← → 로 점을 옮기고 ↑ ↓ 로 위아래 점을 바꿔요(꾹 누르면 빨라져요). 마우스로 끌어도 돼요',
    controlsMobile: '두 점을 손가락으로 끌어 옮기세요',
    kind: 'physical',
    rounds: 3,
    estSec: 75,
    better: 'high',
    unit: '%',
  },
  // ★★★ R051 — 미니게임 2차 (피지컬류 넷 · 예상 시간은 안내 3 + 규칙 5 + 판마다(준비 1.5 + 진행 + 결과 4) + 최종 6 + 돌아감 2)
  {
    key: 'reaction',
    name: '반응속도 테스트',
    oneLine: '화면이 초록으로 바뀌는 순간 누르세요! 3판째부터는 가짜 신호도 — 먼저 누르면 실격',
    controlsPc: 'Space 또는 Enter — 한 번만',
    controlsMobile: '화면을 톡 — 한 번만',
    kind: 'physical',
    rounds: 5,
    estSec: 70,
    better: 'low',
    unit: 'ms',
    fixedDecimals: 0,
  },
  {
    key: 'typing',
    name: '타자',
    oneLine: '보이는 문장을 똑같이 빨리 치세요! 띄어쓰기와 마침표까지 — 틀린 글자는 지워야 해요',
    controlsPc: '키보드로 입력 — 다 맞게 치면 바로 끝',
    controlsMobile: '입력칸을 눌러 키보드로 — 다 맞게 치면 바로 끝',
    kind: 'physical',
    rounds: 3,
    estSec: 100,
    better: 'low',
    unit: '초',
  },
  {
    key: 'circle',
    name: '완벽한 원',
    oneLine: '한 번에 원을 그리세요! 손을 떼면 끝 — 얼마나 동그란지 % 로',
    controlsPc: '마우스를 누른 채 그리고 떼기',
    controlsMobile: '손가락으로 그리고 떼기',
    kind: 'physical',
    rounds: 3,
    estSec: 60,
    better: 'high',
    unit: '%',
  },
  {
    key: 'angle',
    name: '각도 맞추기',
    oneLine: `눈금 없이 제시된 각도를 만드세요! ${sec(ANGLE_PLAY_MS)}초`,
    controlsPc: '← → 로 0.5°씩(꾹 누르면 빨라져요), 마우스로 끌어도 돼요. Space / Enter 로 확정',
    controlsMobile: '선 끝을 손가락으로 끌고 확정 버튼',
    kind: 'physical',
    rounds: 3,
    estSec: 60,
    better: 'low',
    unit: '°',
    maxDecimals: 2,
  },
  // ★★★ R052 — 퀴즈류 다섯 (🧠 경험 시스템 대상 · 문항 = 판 · 데이터는 DB minigame_items — 연습은 더미)
  {
    key: 'price',
    name: '얼마게요',
    oneLine: '상품 가격(원)을 맞혀 보세요! 가장 가까운 사람이 1등',
    controlsPc: '숫자 입력 → Enter',
    controlsMobile: '숫자 입력 → 확인',
    kind: 'quiz',
    rounds: 5,
    estSec: 110,
    better: 'low',
    unit: '%',
    fixedDecimals: 1,
  },
  {
    key: 'worldprice',
    // ★ R110 — 뺐다(찬종 2026-11-20 "빅맥지수 그냥 전체 다 빼자. 별로 재미없음.") · 두 자리 모두 목록 · 뽑기 · 연습에 안 나온다
    //   항목 · 그림 · 지난 판 기록은 둔다(전적의 옛 판은 이 이름으로 보인다) · 검사 서버는 숨김도 보이므로 옛 회귀 검사는 그대로 돈다
    hidden: true,
    name: '빅맥지수',
    oneLine: '한국과 다른 나라 값을 보고, 그 나라에서는 원화로 얼마일지 맞혀 보세요!',
    controlsPc: '숫자 입력 → Enter',
    controlsMobile: '숫자 입력 → 확인',
    kind: 'quiz',
    rounds: 5,
    estSec: 120,
    better: 'low',
    unit: '%',
    fixedDecimals: 1,
  },
  {
    key: 'photo',
    name: '사진 이름 맞히기',
    oneLine: '조금씩 드러나는 사진 — 이름을 먼저 맞히는 사람이 이겨요! 여러 번 쳐도 돼요',
    controlsPc: '이름 입력 → Enter (틀려도 다시)',
    controlsMobile: '이름 입력 → 확인 (틀려도 다시)',
    kind: 'quiz',
    rounds: 5,
    estSec: 120,
    better: 'low',
    unit: '초',
    fixedDecimals: 1,
  },
  {
    key: 'estimate',
    name: '얼마나 될까',
    oneLine: '무게, 길이, 인구 같은 숫자를 어림해 보세요! 가장 가까운 사람이 1등',
    controlsPc: '숫자 입력 → Enter',
    controlsMobile: '숫자 입력 → 확인',
    kind: 'quiz',
    rounds: 5,
    estSec: 110,
    better: 'low',
    unit: '%',
    fixedDecimals: 1,
  },
  // ★★ R068 (docs/18 §8 · C82 ③) — 이 사진 몇 년도? 사진 한 장 → 연도 4자리 · 오차(년) 작은 순 · 대략(circa)은 범위 안이면 0
  {
    key: 'photoyear',
    name: '이 사진 몇 년도?',
    oneLine: '사진 한 장 — 찍은 해를 맞혀 보세요! 가장 가까운 사람이 1등',
    controlsPc: '연도 4자리 입력 → Enter',
    controlsMobile: '연도 4자리 입력 → 확인',
    kind: 'quiz',
    rounds: 5,
    estSec: 110,
    better: 'low',
    unit: '년',
    fixedDecimals: 0,
  },
  {
    key: 'which',
    name: '어느 쪽?',
    oneLine: '둘 중 더 큰 것이나 더 먼저인 것 — 10문항 연속! 많이 맞히고, 같으면 빠른 사람',
    controlsPc: '← A, → B (또는 클릭)',
    controlsMobile: '왼쪽이나 오른쪽 톡',
    kind: 'quiz',
    rounds: 10,
    estSec: 100,
    better: 'low',
    unit: 'ms',
    fixedDecimals: 0,
    scoring: 'correct',
  },
  // ★★★ R053 — 미니게임 3차 (데이터 없는 🟢 넷 — 심리전 2 · 관찰 1 · 타이밍 1)
  {
    key: 'minority',
    name: '소수파 게임',
    // ★ R077 (D-327) — 선택지 = 인원 − 1(2~5) · 판 화면은 minorityLine(n) 으로 "1~n" 을 넣는다
    oneLine: '인원보다 하나 적은 숫자 중 하나를 고르세요! 가장 적게 고른 숫자를 고른 사람이 이겨요',
    controlsPc: '숫자 키 또는 클릭 (바꿔도 돼요 — 마지막 선택)',
    controlsMobile: '숫자 카드를 톡 (바꿔도 돼요 — 마지막 선택)',
    kind: 'physical',
    rounds: 5,
    estSec: 80,
    better: 'high',
    unit: '%',
    fixedDecimals: 0,
    scoring: 'correct',
    tiebreak: 'none',
    minPlayers: 3,
  },
  {
    key: 'oddone',
    name: '다른 하나 찾기',
    oneLine: `하나만 다른 그림을 빨리 찾아 누르세요! 틀리면 +${sec(ODDONE_PENALTY_MS)}초`,
    controlsPc: '마우스로 클릭',
    controlsMobile: '손가락으로 톡',
    kind: 'physical',
    rounds: 5,
    estSec: 90,
    better: 'low',
    unit: '초',
  },
  {
    key: 'gauge',
    name: '게이지 정중앙',
    oneLine: '왔다 갔다 하는 표시를 정가운데에서 멈추세요! 4판부터는 가운데가 가려져요',
    controlsPc: 'Space 또는 Enter — 한 번만',
    controlsMobile: '화면을 톡 — 한 번만',
    kind: 'physical',
    rounds: 5,
    estSec: 70,
    better: 'low',
    unit: '%',
    maxDecimals: 2,
  },
  // ★★★ R054 — 미니게임 4차 (데이터 없는 🟢 둘 — 심리전 · 반응)
  // ★★★ R138 M — 블랙잭(풍선 불기 자리 · 찬종 12-03) — 딜러와의 승패: 블랙잭 · 이김 2 · 비김 1 · 짐 0 = 판 점수 = 보상(rewardFrom 'total')
  {
    key: 'blackjack',
    name: '블랙잭',
    oneLine: '21에 가깝게! 넘으면 짐 · 딜러는 17 이상이면 멈춰요 · A = 1 또는 11',
    controlsPc: 'Space 한 장 더, Enter 멈춤',
    controlsMobile: '[한 장 더]와 [멈춤]',
    kind: 'physical',
    rounds: 1,
    estSec: 35,
    better: 'high',
    unit: '점',
    scoring: 'value',
    rewardFrom: 'total',
    fixedDecimals: 0,
  },
  {
    key: 'tap',
    name: '연타 10초',
    oneLine: `${sec(TAP_PLAY_MS)}초 동안 최대한 많이 누르세요! 꾹 누르기는 안 세요`,
    controlsPc: 'Space 연타',
    controlsMobile: '큰 버튼 연타',
    kind: 'physical',
    rounds: 3,
    estSec: 45,
    better: 'high',
    unit: '%',
    fixedDecimals: 0,
  },
];

export const MINIGAME_KEYS: readonly MinigameKey[] = MINIGAMES.map((m) => m.key);

export function minigameInfo(key: MinigameKey): MinigameInfo {
  return MINIGAMES.find((m) => m.key === key)!;
}

/** ★★★ R138 M — 없앤 미니게임(지난 판 기록 · 저장된 방 설정에 남은 옛 키) — 기록 화면은 이름만 "(끝남)"으로 · 저장 설정은 새 키로 */
export const RETIRED_MINIGAMES: Readonly<Record<string, { name: string; replacedBy: MinigameKey | null }>> = {
  balloon: { name: '풍선 불기(끝남)', replacedBy: 'blackjack' },
  twothirds: { name: '평균의 2/3(끝남)', replacedBy: null },
};
/** 기록 · 제보 화면의 미니게임 이름 — 옛 키도 깨지지 않게 */
export function minigameName(key: string): string {
  return MINIGAMES.find((m) => m.key === key)?.name ?? RETIRED_MINIGAMES[key]?.name ?? key;
}

export function isMinigameKey(v: unknown): v is MinigameKey {
  return typeof v === 'string' && (MINIGAME_KEYS as readonly string[]).includes(v);
}

// ★★ R087 (D-344) — 숨긴 미니게임(hidden). 검사 서버는 보이게(옛 회귀 검사) — 서버는 env, 화면은 setShowHiddenMinigames(ui-check 가 부른다)
const ENV = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
let SHOW_HIDDEN = ENV?.QUIZ_TEST_SERVER === '1' || ENV?.MINIGAME_SHOW_HIDDEN === '1';
export function setShowHiddenMinigames(on: boolean): void {
  SHOW_HIDDEN = on;
}
// ★★★ R109 (D-369) — 이 자리(공개 주소)에서 숨기는 미니게임 — **화면만** 부른다(한 페이지 = 한 자리). 서버는 두 자리를 같이 받으므로
//   이 스위치를 쓰지 않고 validateRoomSettings(…, { hidden }) 로 방마다 거른다
let SITE_HIDDEN: readonly MinigameKey[] = [];
export function setSiteHiddenMinigames(keys: readonly MinigameKey[]): void {
  SITE_HIDDEN = [...keys];
}
/** 고를 수 있는 미니게임인가(숨김이 아니거나 검사 · 이 자리에서 숨긴 것은 아님) */
export function minigameSelectable(key: MinigameKey): boolean {
  return (SHOW_HIDDEN || !minigameInfo(key)?.hidden) && !SITE_HIDDEN.includes(key);
}
/** 고를 수 있는 미니게임 — 표시 순서 */
export function selectableMinigameKeys(): MinigameKey[] {
  return MINIGAME_KEYS.filter(minigameSelectable);
}

// ─────────────────────────────────────────────────────────────────────────────
// 등장 (찬종 확정 + 설계 판단 — D-234)
//   ★ Q-110 (가) 확정(찬종 2026-10-17 · R051): 10문제 판은 가운데(5번째 뒤) 1회 · 혼자(참가 1명)는 보상 0 — 아래 두 판단이 그대로 상수가 됐다.
//   켜면 **10문제마다**(10 · 20 · 30 … 번째 문제의 정답 공개 뒤) 1회 · **마지막 문제 뒤에는 없음** · 한 판 상한 10회.
//   문제 수 5~9 는 가운데(ceil(N/2) 번째 뒤) 1회 · 4 이하 없음.
//   ★ 판단(브리핑의 빈틈): 10문제 판은 "10번째 = 마지막" 이라 위 규칙으로는 0회가 된다(9문제 판은 1회인데).
//     → **10 규칙으로 한 번도 없고 문제 수가 5 이상이면 가운데 1회**로 메운다 (10문제 → 5번째 뒤).
// ─────────────────────────────────────────────────────────────────────────────
/**
 * ★★★ R138 E (찬종 12-03 "노래 맞히기에서는 미니게임 아예 못하게 해. 미니게임은 퀴즈에서만") — 퀴즈 판 중간 미니게임이 켜져 있나.
 *   방식이 퀴즈가 아니면(노래 · 캐치마인드 · 라이어 · 미니게임만) 저장된 minigames 값과 상관없이 꺼짐으로 읽는다.
 *   저장 값은 지우지 않는다 — 퀴즈로 돌아오면 방장이 켜 둔 그대로 되살아난다(R138 판단).
 *   (공방 · 혼자 하기에는 판 중간 미니게임 길이 없다 — 같은 판 엔진을 쓰는 방만 이 값을 본다)
 */
export function quizMinigamesOn(settings: { mode?: string; minigames?: boolean }): boolean {
  return (settings.mode ?? 'quiz') === 'quiz' && settings.minigames === true;
}

export const MINIGAME_EVERY = 10;
export const MINIGAME_MAX_PER_GAME = 10;
export const MINIGAME_MIN_QUESTIONS = 5;

/** 이 문제 수의 판에서 미니게임이 들어가는 자리 — "몇 번째 문제의 정답 공개 뒤" (1-based) */
export function minigameSlots(questionCount: number): number[] {
  const out: number[] = [];
  for (let i = MINIGAME_EVERY; i < questionCount && out.length < MINIGAME_MAX_PER_GAME; i += MINIGAME_EVERY) out.push(i);
  if (out.length === 0 && questionCount >= MINIGAME_MIN_QUESTIONS) out.push(Math.ceil(questionCount / 2));
  return out;
}

// ─────────────────────────────────────────────────────────────────────────────
// 판 순위 · 판 점수 · 최종 순위 · 보상 (설계 판단 — 상수 · 나중에 조정)
// ─────────────────────────────────────────────────────────────────────────────

export interface RoundEntry {
  accountId: string;
  /** 판정 값 (케이크 = |오차| 초 · 균형 = 작은 쪽 %). 제출하지 않았으면 null — 그 판 꼴찌 */
  value: number | null;
}

export interface RoundRanked extends RoundEntry {
  /** 공동 순위(15,15,12 → 1,1,3). 미제출은 모두 같은 맨 끝 순위 */
  rank: number;
  /** 판 점수 = 참가자 수 − 순위 + 1 (미제출 0) */
  points: number;
}

/**
 * ★ 판 순위. 같은 값은 공동 순위 · 미제출은 맨 끝(공동) · 판 점수 = 참가자 수 − 순위 + 1 (미제출 0).
 *   ★ 값 비교는 **1e-9 이내면 같다**로 본다(부동소수 잡음이 순위를 가르지 않게).
 */
export function rankRound(entries: readonly RoundEntry[], better: 'low' | 'high'): RoundRanked[] {
  const n = entries.length;
  const done = entries.filter((e) => e.value !== null) as (RoundEntry & { value: number })[];
  const none = entries.filter((e) => e.value === null);
  done.sort((a, b) => (better === 'low' ? a.value - b.value : b.value - a.value));
  const out: RoundRanked[] = [];
  let prev: number | null = null;
  let prevRank = 0;
  done.forEach((e, i) => {
    const rank = prev !== null && Math.abs(e.value - prev) < 1e-9 ? prevRank : i + 1;
    prev = e.value;
    prevRank = rank;
    out.push({ ...e, rank, points: n - rank + 1 });
  });
  const lastRank = done.length + 1;
  for (const e of none) out.push({ ...e, rank: lastRank, points: 0 });
  return out;
}

export interface FinalRanked {
  accountId: string;
  total: number;
  rank: number;
  /** 마지막 판의 순위 (동점 가르기) */
  lastRoundRank: number;
}

/**
 * ★ 최종 순위 — 판 점수 합 · 같으면 **마지막 판 순위**가 높은 쪽 · 그래도 같으면 공동.
 */
export function rankFinal(totals: readonly { accountId: string; total: number; lastRoundRank: number }[]): FinalRanked[] {
  const sorted = [...totals].sort((a, b) => b.total - a.total || a.lastRoundRank - b.lastRoundRank);
  const out: FinalRanked[] = [];
  sorted.forEach((t, i) => {
    const p = out[i - 1];
    const tie = p && p.total === t.total && p.lastRoundRank === t.lastRoundRank;
    out.push({ ...t, rank: tie ? p.rank : i + 1 });
  });
  return out;
}

/**
 * ★★ R060 (D-253) — **한 미니게임의** 최종 순위: 합이 같으면 **공동**(1 · 1 · 3 — 보상 · 순위 점수 같이).
 *   'timeSum'(어느 쪽?)만 맞힌 문항 시간 합(작은 쪽)으로 가른다. 미니게임만 판 전체의 최종 순위는 rankFinal(마지막 미니게임 순위 — R057 그대로).
 */
export function rankMinigameFinal(
  totals: readonly { accountId: string; total: number; timeSum?: number }[],
  tiebreak: 'none' | 'timeSum',
): FinalRanked[] {
  return rankFinal(totals.map((t) => ({ accountId: t.accountId, total: t.total, lastRoundRank: tiebreak === 'timeSum' ? (t.timeSum ?? 0) : 0 })));
}

/**
 * ★★ 최종 순위 보상 (퀴즈 1문제 = 1점 기준 · 판 점수와 상점 포인트에 **모두** 들어간다).
 *   ★★★ R138 H (찬종 12-03 "미니게임 보상 점수가 너무 큰거 같아. 최대 2점만") — 참가 2명: 1위 +2 · 3명 이상: 1위 +2 · 2위 +1. 공동 순위는 같은 점수.
 *     (옛 R051: 3~4명 1위 +3 · 2위 +1 · 5명 이상 +3 · +2 · +1)
 *   ★ 판단: 참가 1명(혼자)은 보상 없음 — 겨룰 사람이 없다 (혼자 미니게임으로 포인트를 쌓지 않게).
 */
export const MINIGAME_REWARD_MAX = 2;
export function minigameReward(rank: number, participants: number): number {
  if (participants <= 1) return 0;
  if (participants === 2) return rank === 1 ? 2 : 0;
  return rank === 1 ? 2 : rank === 2 ? 1 : 0;
}

// ─────────────────────────────────────────────────────────────────────────────
// ★★ 소수 표시 규칙 (찬종: "소수점 첫째자리까지 반올림하지 말고 … 접전으로 차이가 났다면 그 차이를 소수점까지 표기 …
//   큰 차이라면 소수점 첫째짜리까지만.")
//   → 순위표의 값은 **1위와 2위(공동이 아니면)가 갈리는 자리까지** 보인다. 차이가 크면 첫째 자리 · 접전이면 둘째 · 셋째(최대 셋째).
//     표 전체를 같은 자리 수로. 1위와 2위가 정확히 같으면(공동) 첫째 자리.
// ─────────────────────────────────────────────────────────────────────────────
export const DECIMALS_MIN = 1;
export const DECIMALS_MAX = 3;

/** 반올림해 d 자리 글로 — 0.045 같은 2진 표현 잡음(0.04499…)에 흔들리지 않게 아주 작은 값을 더한다 */
export function fixedRound(v: number, d: number): string {
  const k = 10 ** d;
  return (Math.round((Math.abs(v) + 1e-9) * k) / k).toFixed(d);
}

/** values = 순위 순(1위 먼저)의 값. 미제출(null)은 빼고 준다. max = 최대 자리(R051 — 각도 2) */
export function decimalsForRanking(values: readonly number[], max: number = DECIMALS_MAX): number {
  if (values.length < 2) return DECIMALS_MIN;
  const a = values[0]!;
  const b = values[1]!;
  if (Math.abs(a - b) < 1e-9) return DECIMALS_MIN;
  for (let d = DECIMALS_MIN; d <= max; d += 1) {
    if (fixedRound(a, d) !== fixedRound(b, d) || Math.sign(a) !== Math.sign(b)) return d;
  }
  return max;
}

/** ★ R051 — 이 미니게임의 표 소수 자리 (고정 자리가 있으면 그것 · 아니면 소수 표시 규칙) */
export function decimalsFor(info: Pick<MinigameInfo, 'fixedDecimals' | 'maxDecimals'>, values: readonly number[]): number {
  if (info.fixedDecimals !== undefined) return info.fixedDecimals;
  return decimalsForRanking(values, info.maxDecimals ?? DECIMALS_MAX);
}

/** 값을 d 자리로 (부호 있는 값은 sign=true 면 +/− 를 붙인다) */
export function formatMinigameValue(v: number, d: number, sign = false): string {
  const s = fixedRound(v, d);
  if (!sign) return s;
  if (Number(s) === 0) return `±${s}`;
  return `${v < 0 ? '−' : '+'}${s}`;
}

// ─────────────────────────────────────────────────────────────────────────────
// 진행 시각 (서버 tick 이 쓴다 · 화면은 받은 시각으로 그린다)
// ─────────────────────────────────────────────────────────────────────────────
export const MINIGAME_TIMING = {
  /** 깜짝 이벤트 연출 (화면 전환 · 징글) */
  INTRO_MS: 3_000,
  /** 규칙 안내 (그림 + 한 줄 + 조작법) */
  RULES_MS: 5_000,
  /** 판 시작 전 "준비" */
  READY_MS: 1_500,
  /** 판 결과 */
  ROUND_RESULT_MS: 4_000,
  /** 최종 결과 */
  FINAL_MS: 6_000,
  /** 퀴즈로 돌아오는 연출 */
  OUTRO_MS: 2_000,
  /** ★ 제출 도착 여유 — 각자 기기에서 잰 시간이라 네트워크 지연만큼 늦게 도착해도 받는다 */
  LATENCY_GRACE_MS: 1_500,
} as const;

export type MinigamePhase = 'intro' | 'rules' | 'ready' | 'play' | 'roundResult' | 'final' | 'outro';

// ─────────────────────────────────────────────────────────────────────────────
// 케이크 기다리기 판 구성 (설계 판단 · 상수 — 찬종: "1판째는 정속, 10초, 5초쯤부터 페이드아웃 … 5초는 2초 후부터 … 20초는 5초 흐른 뒤부터")
// ─────────────────────────────────────────────────────────────────────────────
export interface CakeRound {
  /** 화면 카운트다운 시작 값(초) */
  durationSec: number;
  /** 배속 — 2 면 화면 10초가 실제 5초 */
  speed: number;
  /** 화면 기준 이 초가 **지나면** 숫자 · 소리를 가린다(0.5초 페이드아웃) */
  hideAfterSec: number;
}
export const CAKE_ROUNDS: readonly CakeRound[] = [
  { durationSec: 10, speed: 1, hideAfterSec: 5 },
  { durationSec: 5, speed: 1, hideAfterSec: 2 },
  { durationSec: 20, speed: 1, hideAfterSec: 5 },
  { durationSec: 10, speed: 2, hideAfterSec: 3 },
];
/** 0초가 지나도 이만큼(실제 시간)은 누를 수 있다 */
export const CAKE_LATE_MS = 3_000;
/** ★ R067 — 초가 사라지는 시간(스르륵 · 자리는 그대로) */
export const CAKE_FADE_MS = 600;
/**
 * ★ R063 (D-261 · 찬종 #13 "10초라면 … 사실상 11초 정도의 시간을 주고 … 10, 9, 8, 7 ..") — 처음 1초(화면 기준)는 "10.00" 에 멈춰 있다가
 *   10.00 → 0.00 으로 흐른다. 목표 = 0.00 이 되는 순간 = (설정 초 + 1) 화면 초.
 */
export const CAKE_HOLD_SEC = 1;
/** 실제 목표 시각(ms — 판 시작 신호를 받은 때부터) */
export function cakeTargetMs(r: CakeRound): number {
  return ((r.durationSec + CAKE_HOLD_SEC) / r.speed) * 1000;
}
/** 화면 숫자 — 처음 1초는 설정 초에 멈춤 · 그 뒤 0 까지 */
export function cakeDisplaySec(durationSec: number, shownElapsedSec: number): number {
  return Math.max(0, Math.min(durationSec, durationSec + CAKE_HOLD_SEC - shownElapsedSec));
}
/**
 * ★ R063 — 고기 익은 정도(누른 시각 − 목표, 초). ±0.3초 = 딱 좋게 · 일찍일수록 덜 익음 · 늦을수록 탐.
 *   d: 0 생고기 … 1 딱 좋게 … 1.6 새까맣게.
 */
export const MEAT_PERFECT_SEC = 0.3;
export function meatDoneness(errSec: number | null): { d: number; label: string; level: 'raw' | 'rare' | 'perfect' | 'over' | 'burnt' } {
  if (errSec === null) return { d: 1.6, label: '새까맣게 탐', level: 'burnt' };
  if (Math.abs(errSec) <= MEAT_PERFECT_SEC) return { d: 1, label: '딱 좋게!', level: 'perfect' };
  if (errSec < 0) {
    const d = Math.max(0, 1 + errSec / 3);
    return d < 0.4 ? { d, label: '생고기', level: 'raw' } : { d, label: '덜 익음', level: 'rare' };
  }
  const d = Math.min(1.6, 1 + errSec / 2.5);
  return d < 1.3 ? { d, label: '조금 탐', level: 'over' } : { d, label: '새까맣게 탐', level: 'burnt' };
}
/** 판 길이(실제 ms) — 목표 + 늦게 누를 수 있는 시간 */
export function cakePlayMs(r: CakeRound): number {
  return cakeTargetMs(r) + CAKE_LATE_MS;
}

