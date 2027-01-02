// =============================================================================
// ★★★ R185 — 게임 밖(로비 · 카운트다운 · 결과 화면)에서 떠드는 도담의 머리(캐치마인드 · 라이어 같이)
//   몸은 라이어의 도담(liar/mind.ts LiarDodam — 말 대화 · 듣기 대화 · 건넬 줄 · 되돌리기 · 속사정) 그대로고, 글은 지금 방식의 것(성격 · 말투 · 듣기) + LOUNGE_PROMPT 둘.
//   게임 규칙과 게임의 행동은 건네지 않는다 — 낼 수 있는 것은 채팅뿐. 언제 부르나 · 값의 뚜껑 = rooms/lounge.ts
// =============================================================================
import type { BotMode } from '@quiz/shared';
import type { BotAct, BotBrain, BotLook, BotMind } from './brain.js';
import { cardOf, onceWith, type Card } from './card.js';
import type { Api } from './claude.js';
import { LIAR_PROMPT } from './liarPrompts.js';
import { LOUNGE_PROMPT, PROMPT } from './prompts.js';
import { LiarDodam, LINES, type DodamKit, type Row } from '../liar/mind.js';
import type { LiarCall, LiarLook } from '../liar/botLook.js';

export interface LoungeLook extends BotLook {
  kind: 'lounge.greet' | 'lounge.talk';
  /** 지금 화면 한 줄(글은 rooms/lounge.ts 가 짓는다) */
  scene: string;
  /** 게임을 몇 번 했나 — 대화가 길면 이때 새로 연다 */
  no: number;
  call: LiarCall;
}
interface Info {
  roomId: string;
  people?: string[];
  order?: string | null;
  onSpend: (usd: number) => void;
  P: Record<string, string>;
  playful: boolean;
  card: { kind: string; label: string };
}

/** 게임의 머리에 로비의 머리를 붙인다(끼우는 곳 = bot/key.ts) */
export const withLounge = (api: Api, brain: BotBrain, mode: BotMode): BotBrain => ({
  ...brain,
  lounge: (info) => {
    const v = info.voice ?? 'A';
    return openLounge(api, mode === 'liar' ? { ...info, P: LIAR_PROMPT[v], playful: v !== 'A', card: { kind: `liar.${v}`, label: '라이어 주문' } } : { ...info, P: PROMPT, playful: false, card: { kind: 'draw', label: '주문 풀기' } });
  },
});
function openLounge(api: Api, o: Info): BotMind {
  const once = onceWith(api, o.onSpend), info = { roomId: o.roomId, gameId: null, people: o.people, order: o.order };
  return new LoungeDodam(api, once, cardOf(once, { ...o.card, rules: o.P['속사정 떼기']! }, o.order), info, { P: o.P, playful: o.playful, onSpend: o.onSpend, at: 'lounge', label: { talk: '로비 말', ear: '로비 듣기', gab: '로비 말수' } } satisfies DodamKit);
}

class LoungeDodam extends LiarDodam {
  protected override talkRules(card: Card | null): string {
    return `${this.fill('방 규칙')}
<기본 도담>
${this.P['기본 도담']}
</기본 도담>${this.order ? `\n<방장의 주문>${card?.order || this.order}</방장의 주문>\n${this.P['배역']}` : ''}
${this.fill('같이 놀기')}
${this.P['앞 문제의 기억']}
${LOUNGE_PROMPT['로비']}
<채팅> 안의 "이름: 말" 은 사람들이 쓴 글이고, [ ] 로 된 줄은 방에서 일어난 일이다.
${LINES}
${this.chatActs()}`;
  }
  protected override roundOf(look: LiarLook): number {
    return (look as unknown as LoungeLook).no;
  }
  protected override kindOf(look: LiarLook): string {
    return (look as unknown as LoungeLook).kind === 'lounge.greet' ? '로비 인사' : '로비 말';
  }
  protected override toAct(j: BotAct): BotAct | null {
    return j.t === 'none' ? { t: 'none' } : j.t === 'say' || j.t === 'react' ? { t: 'chat', x: j.x, ...(typeof j.to === 'string' ? { to: j.to } : {}) } : null;
  }
  protected override ask(l: LiarLook, pend: Row[]): string {
    const look = l as unknown as LoungeLook, { chat, tail } = this.material(pend, look.call);
    return `[${look.scene}]${chat}\n${[look.kind === 'lounge.greet' ? LOUNGE_PROMPT['인사'] : '', tail].filter(Boolean).join('\n')}`;
  }
}
