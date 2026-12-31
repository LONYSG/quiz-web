// =============================================================================
// 결과 화면 (guide 38·39절)
//
// ★★ R035 — **순위 카드 하나**만 둔다. 건우: "마지막 문제 정답은 이미 정답 공개를 거친다 / 정답 속도는 뭐에 쓰는지
//   모르겠다 / 문제별 기록도 굳이 필요 없다. 순위만 잘 보이게."
//   ★ 문제별 기록·사람별 요약은 서버가 여전히 만들어 보낸다(game.result) — 화면에서만 뺐다. 되살리기 쉽다.
// ★ 동점자는 공동 순위 (guide 39절) · 접속 종료자 표시 · 다시 하기(5초 뒤 바로 시작) / 로비로.
// =============================================================================

import { GuestBadge, GuestResultLine } from './GuestBits.js';
import { useEffect, useLayoutEffect, useRef } from 'react';
import type { Socket } from 'socket.io-client';
import Avatar from './Avatar.js';
import { BotBadge } from './BotSeat.js';
import FitText from './FitText.js';
import type { GameResultView, PlayerView } from './useRoom.js';
import Icon from './Icon.js';
import { ResultFeedback } from './QuestionFeedback.js';
import { Crown, RotateCcw } from 'lucide-react';
import { Thumb } from './Thumb.js';
import SoloDrawResult from './SoloDrawResult.js';
import { sfx } from './sound.js';
import { fitHalfRows, markFade } from './chatFade.js';
import { TeamResultLine, TeamTag } from './Team.js';
import type { Team } from '@quiz/shared';

interface Props {
  socket: Socket;
  /** ★ R039 — 프로필 사진을 찾으려고 */
  players: PlayerView[];
  result: GameResultView;
  isHost: boolean;
  myAccountId: string;
}

/** 종료 사유 안내. ★ 사용자가 읽을 문장으로 만든다. 코드값을 그대로 보여주지 않는다 */
function endReasonText(reason: string): string {
  switch (reason) {
    case 'completed':
      return '설정한 문제를 모두 진행했습니다.';
    case 'force_ended':
      return '방장이 게임을 강제 종료했습니다.';
    case 'no_questions':
      return '출제할 수 있는 문제가 소진되어 조기 종료되었습니다.';
    case 'abandoned':
      return '일시정지가 길어져 게임이 종료되었습니다.';
    case 'server_restart':
      return '서버가 재시작되어 게임이 종료되었습니다.';
    default:
      return '게임이 종료되었습니다.';
  }
}

export default function GameResult({ socket, players, result, isHost, myAccountId }: Props) {
  // ★★★ R057 — 미니게임만 판: 점수 = 미니게임 순위 점수 합 · 문제 평가 없음
  const mgOnly = result.mode === 'minigame';
  const champs = result.solo ? [] : result.ranking.filter((r) => r.rank === 1 && r.score > 0);
  // ★ 사람이 많으면 순위를 두 줄로 나눠 세로를 아낀다 (스크롤 없음 — R035)
  const twoCols = result.ranking.length > 5;
  // ★ 종료 사유는 "설정한 문제를 다 했다" 가 아닐 때만 진행 알림으로 남긴다 (설명은 ⓘ)
  // ★★★ R079 — 팀전 판: 순위 위 팀 줄 · 행에 팀 태그
  const teams = result.teams ?? null;
  const teamOf = (id: string): Team | null => (teams ? (teams.blue.members.includes(id) ? 'blue' : teams.red.members.includes(id) ? 'red' : null) : null);
  // ★ R079 — 내 팀이 보너스를 받았으면 포인트샵 잔액을 다시 읽게(지급은 서버가 판 끝에 쓴다 — 조금 뒤)
  const myBonus = teams && teams.winner && teams.bonus > 0 && teamOf(myAccountId) === teams.winner;
  useEffect(() => {
    if (!myBonus) return undefined;
    const t = window.setTimeout(() => window.dispatchEvent(new Event('qw:grants')), 1500);
    return () => window.clearTimeout(t);
  }, [myBonus, result.gameId]);
  // ★★★ R139 2-D — 그림왕 발표 소리(결과 소리 뒤 조금 늦게 — 겹치지 않게)
  const kingId = result.drawKing?.accountId ?? null;
  useEffect(() => {
    if (!kingId) return undefined;
    const t = window.setTimeout(() => sfx('mg-final'), 900);
    return () => window.clearTimeout(t);
  }, [kingId, result.gameId]);
  // ★★★ R142 E6 · F4 — 끝까지 간 판이라도 서버가 한 줄을 붙였으면(사람이 모자라 끝남 등) 보인다
  const notice = result.abortedNote ?? (result.endReason === 'completed' ? null : endReasonText(result.endReason));
  // ★★★ R154 A — 메달이 붙는 줄이 하나라도 있으면 모든 줄에 같은 폭의 메달 자리(빈 줄은 빈 자리) → "n위" 글이 줄마다 같은 세로선
  //   (옛 꼴: 메달이 글 앞에 붙어 1~3위 글만 오른쪽으로 25.8px 밀림 · tmp/r154/before-a-*). 메달이 아예 없는 판은 자리를 비우지 않는다.
  //   메달을 숨기는 꼴(사무실 · 휴대폰 촘촘한 줄)은 빈 자리도 같이 숨는다(같은 .medal)
  const anyMedal = result.ranking.some((r) => r.score > 0 && r.rank <= 3);
  // ★★★ R154 B — 칸 안 스크롤의 "더 있다" 흐림(R149 문제 글과 같은 부품 chatFade.markFade): 휴대폰 = 결과 카드(맞춤 fit-card · 키보드 맞춤에서 카드 안 스크롤) ·
  //   PC = 결과 카드 안 순위표(R066 — 순위 목록이 줄어 안에서 스크롤). 칸 안 스크롤일 때만 표시 · 밀면 chatFade 의 scroll 잡기가 다시 잰다.
  //   칸 크기가 바뀌면(맞춤 단계 · 회전 · 테마 글꼴) 다시 잰다 — 카드 크기가 그대로여도 안 글이 바뀔 수 있어 자식도 본다
  const cardRef = useRef<HTMLElement>(null);
  const olRef = useRef<HTMLOListElement>(null);
  useLayoutEffect(() => {
    const card = cardRef.current;
    const ol = olRef.current;
    if (!card) return undefined;
    const run = (force?: unknown) => {
      fitHalfRows(force === true); // ★★★ R155 A — PC 순위표 · 목록 칸 높이를 반 줄 걸치게(chatFade.fitHalfRows — 흐림 표시보다 먼저)
      markFade(card, false);
      if (ol) markFade(ol, false);
    };
    run(true); // 처음 · 순위 내용이 바뀐 때는 꼭 다시 맞춘다(그 밖은 바깥 조건이 바뀐 때만 — chatFade.fitSig)
    const ro = new ResizeObserver(() => run());
    for (const el of [card, ...Array.from(card.children)]) ro.observe(el);
    window.addEventListener('qw:theme', run);
    window.addEventListener('resize', run); // ★ R155 A — 맞춘 높이는 칸 크기를 묶어 두므로 창이 커져도 칸 ResizeObserver 가 안 울린다
    return () => {
      ro.disconnect();
      window.removeEventListener('qw:theme', run);
      window.removeEventListener('resize', run);
    };
  }, [result.gameId, result.ranking.length, !!result.drawKing, !!notice, !!result.botPoints, !!result.bot]);

  // ★★ R035 — 결과 화면은 **순위 카드 하나**. 마지막 문제 정답 · 응답 속도 · 문제별 기록을 지웠다 (건우: "순위만 잘 보이게")
  return (
    <section className="card result-card" ref={cardRef} data-fade-scroll="">
      {result.solo && <SoloDrawResult solo={result.solo} players={players} myAccountId={myAccountId} />}
      {champs.length > 0 && (
        <div className="champion">
          <span className="champion-trophy" aria-hidden="true">
            🏆
          </span>
          <div className="champion-names">
            <p className="winner-label">{champs.length > 1 ? '공동 우승!' : '우승!'}</p>
            <p className="champion-name">
              {champs.map((c, i) => (
                <span key={c.accountId} style={{ color: `var(--p${c.colorIndex})` }}>
                  {i > 0 && ', '}
                  {c.nickname}
                </span>
              ))}
            </p>
          </div>
        </div>
      )}

      {teams && <TeamResultLine teams={teams} mine={teamOf(myAccountId)} />}

      {mgOnly && (
        <p className="dim mg-result-sub">
          {/* ★ R063 (D-259) — 계산식은 적지 않는다(찬종 #17) */}
          미니게임만 {result.minigameSeries?.done ?? 0}개
        </p>
      )}

      {/* ★★★ R139 1-F — 8명 이상이면 휴대폰에서 촘촘한 줄(many) · 10명 360×600 에서도 순위표 · 화면 스크롤 0 */}
      {!result.solo && <ol ref={olRef} data-fade-scroll="" data-fit-half="" className={['ranking', twoCols ? 'two' : '', result.ranking.length >= 8 || (result.drawKing && result.ranking.length >= 4) || (result.bot && result.ranking.length >= 5) ? 'many' : '', result.bot ? 'with-bot' : '', result.drawKing && result.ranking.length >= 6 ? 'king-two' : ''].filter(Boolean).join(' ')} data-rank-n={result.ranking.length}>
        {result.ranking.map((r) => (
          <li
            key={r.accountId}
            className={
              [r.connected ? '' : 'offline', r.rank === 1 && r.score > 0 ? 'first' : '', r.accountId === myAccountId ? 'mine' : '', teams && teamOf(r.accountId) ? `team-${teamOf(r.accountId)}` : '']
                .filter(Boolean)
                .join(' ') || undefined
            }
          >
            {/* ★ 동점자는 공동 순위다 (guide 39절). 서버가 계산해 보낸다 */}
            <span className="rank mono">
              {anyMedal && (
                <span className="medal" aria-hidden="true">
                  {r.score > 0 && r.rank <= 3 ? ['🥇', '🥈', '🥉'][r.rank - 1] : ''}
                </span>
              )}
              {r.rank}위
            </span>
            <Avatar nickname={r.nickname} colorIndex={r.colorIndex} accountId={r.accountId} avatarV={players.find((p) => p.accountId === r.accountId)?.avatarV} zoom />
            <FitText text={r.nickname} className="nick" style={{ color: `var(--p${r.colorIndex})` }} minPx={11} />
            {/* ★★★ R162 — 손님 딱지(지금 방에 있는 손님) */}
            {players.find((p) => p.accountId === r.accountId)?.guest && <GuestBadge />}
            {teams && teamOf(r.accountId) && <TeamTag team={teamOf(r.accountId)!} small />}
            {!r.connected && <span className="badge off">접속 종료</span>}
            <span className="score mono">{r.score}점</span>
          </li>
        ))}
        {/* ★★★ R184 — 라이어의 도담: 순위 없이 점수만 맨 아래(순위 칸은 빈 자리 — 세로선이 같다) · 우승 · 열 수 · 메달은 사람끼리 */}
        {result.bot && (
          <li data-result-bot>
            <span className="rank mono" aria-hidden="true" />
            <Avatar nickname={result.bot.name} colorIndex={result.bot.colorIndex} />
            <FitText text={result.bot.name} className="nick" style={{ color: `var(--p${result.bot.colorIndex})` }} minPx={11} />
            <BotBadge />
            <span className="score mono">{result.bot.score}점</span>
          </li>
        )}
      </ol>}

      {/* ★★★ R139 2-D — 캐치마인드 그림왕 한 줄(왕관 · 이름 · 뽑힌 그림 · 표 수 — 없으면 줄 없음 · 점수 없음) */}
      {result.drawKing && (
        // ★★★ R142 D9 (찬종 12-06 "그림왕 닉네임 혼자 가운데 · 3위와 딱 붙음 · 정렬 통일") — 순위 줄과 같은 칸: [딱지 = 순위 칸 폭] [프사] [닉네임] … [그림 · 표 = 점수 칸 오른쪽 끝]
        //   순위 표와는 덩어리 사이 간격(--gap-block)으로 띄운다 · 테두리 두께는 순위 줄과 같은 --bw(글 시작 세로선이 같다)
        <p className="draw-king-line" data-draw-king={result.drawKing.accountId}>
          <span className="rank draw-king-label" data-col="rank">
            <Icon icon={Crown} /> <span className="draw-king-word">그림왕</span>
          </span>
          <Avatar nickname={result.drawKing.nickname} colorIndex={players.find((p) => p.accountId === result.drawKing!.accountId)?.colorIndex ?? 0} accountId={result.drawKing.accountId} avatarV={players.find((p) => p.accountId === result.drawKing!.accountId)?.avatarV} zoom />
          <FitText text={result.drawKing.nickname} className="nick draw-king-nick" style={{ color: `var(--p${players.find((p) => p.accountId === result.drawKing!.accountId)?.colorIndex ?? 0})` }} minPx={11} />
          <span className="draw-king-pic">
            <Thumb ops={result.drawKing.ops} size={32} />
            <span className="draw-king-kw">{result.drawKing.keyword}</span> <b className="draw-king-votes">{result.drawKing.votes}표</b>
          </span>
        </p>
      )}
      {notice && <p className="info">{notice}</p>}
      {/* ★★★ R180 — 도담 값: 낸 방장에게만 한 줄(무료면 없음) */}
      {result.botPoints && result.botPoints.charged + result.botPoints.refunded > 0 && (
        <p className="dim bot-points" data-bot-points>
          {result.botPoints.charged > 0 && `${result.botPoints.charged}P 썼어요`}
          {result.botPoints.charged > 0 && result.botPoints.refunded > 0 && ' · '}
          {result.botPoints.refunded > 0 && `${result.botPoints.refunded}P 돌려받았어요`}
        </p>
      )}

      {/* ★★★ R056 — 이번 판 문제 평가(접이식 · 기본 펼침) — 정답 공개 때 못 누른 사람 · 기타 의견 */}
      {/* ★ R082 — 라이어 판은 문제가 없다 */}
      {result.gameId && !mgOnly && result.mode !== 'liar' && result.mode !== 'draw' && result.mode !== 'song' && <ResultFeedback gameId={result.gameId} />}

      <div className="next-row" data-arrow-nav>
        {isHost ? (
          <>
            {/* ★★ R035 — 다시 하기 = 같은 설정으로 **5초 뒤 바로 시작** / 로비로 = 설정을 바꾸러 간다 */}
            <button type="button" className="primary big-btn" autoFocus onClick={() => socket.emit('game.again', {})}>
              <Icon icon={RotateCcw} /> 다시 하기
            </button>
            <button type="button" className="ghost" onClick={() => socket.emit('game.toLobby', {})}>
              로비로
            </button>
          </>
        ) : (
          <p className="note">방장이 다음 게임을 준비 중입니다.</p>
        )}
        {/* ★★★ R162 3-4 — 손님 본인에게만: 가입하면 받을 것 한 줄 + [가입하기](판이 끝난 결과 화면 — 판 도중에는 없음)
            · 맨 아래 줄 오른쪽에 붙인다(PC 는 같은 줄 — 순위 칸을 줄이지 않는다 · 휴대폰은 다음 줄 가운데) */}
        {players.find((p) => p.accountId === myAccountId)?.guest && <GuestResultLine where="game" />}
      </div>
    </section>
  );
}
