// ★★★ R179 — 혼자 하기(사람 1 + 도담) 결과: 순위 · 우승 대신 둘이 맞힌 수 · 도담이 꼽은 내 그림과 한마디
//   줄은 순위표와 같은 꼴(.ranking) · 한마디 자리는 고르는 동안에도 같은 높이로 비워 둔다(나중에 와도 단추가 안 밀린다)
import { BOT_ID } from '@quiz/shared';
import Avatar from './Avatar.js';
import { BotBadge } from './BotSeat.js';
import { Thumb } from './DrawKing.js';
import FitText from './FitText.js';
import type { GameResultView, PlayerView } from './useRoom.js';

export default function SoloDrawResult({ solo, players, myAccountId }: { solo: NonNullable<GameResultView['solo']>; players: PlayerView[]; myAccountId: string }) {
  const rows = [players.find((p) => p.accountId === myAccountId) ?? players.find((p) => p.accountId !== BOT_ID), players.find((p) => p.accountId === BOT_ID)];
  const pick = solo.pick;
  return (
    <div className="solo-draw" data-solo-draw>
      <p className="solo-draw-title">함께 그린 그림 {solo.done}장</p>
      <ol className="ranking">
        {rows.map((p) => {
          if (!p) return null;
          const ai = p.accountId === BOT_ID;
          return (
            <li key={p.accountId} data-solo-row={ai ? 'bot' : 'me'}>
              <Avatar nickname={p.nickname} colorIndex={p.colorIndex} accountId={p.accountId} avatarV={p.avatarV} zoom={!ai} />
              <FitText text={p.nickname} className="nick" style={{ color: `var(--p${p.colorIndex})` }} minPx={11} />
              {ai && <BotBadge />}
              <span className="score mono">{ai ? solo.bot : solo.mine}개 맞힘</span>
            </li>
          );
        })}
      </ol>
      {pick && (
        <div className="solo-draw-pick" data-solo-pick={pick === 'wait' ? 'wait' : pick.no} aria-live="polite">
          {pick === 'wait' ? (
            <p className="dim solo-draw-wait">도담이 마음에 든 그림을 고르는 중이에요</p>
          ) : (
            <>
              <Thumb ops={pick.ops} size={96} />
              <div className="solo-draw-say">
                <p className="solo-draw-label">
                  도담이 뽑은 그림 <b>{pick.keyword}</b>
                </p>
                <p className="solo-draw-text">{pick.text}</p>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
