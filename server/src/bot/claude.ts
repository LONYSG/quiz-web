// =============================================================================
// ★★★ R180 — Claude API 를 부르는 길 하나(공식 SDK · 흘려 받기) + 뒤에만 붙는 대화
//   ★ 열쇠 = 환경변수 QUIZ_ANTHROPIC_API_KEY 하나. 어디에도 찍지 않는다(기록에는 오류의 종류와 번호만 — 오류 글을 옮기지 않는다).
//     SDK 가 다른 자격(ANTHROPIC_API_KEY · 로그인 파일)이나 다른 주소(ANTHROPIC_BASE_URL)를 스스로 찾지 못하게 둘 다 분명히 넘긴다.
//   ★ 부를 때마다 장부 한 줄(money.spend) — 끊긴 요청도(어림). 못 부른 것(429 · 5xx)은 값이 없다.
//   ★ 다시 부르기는 아무것도 못 받았을 때 짧게 한 번(SDK 의 자동 다시 부르기는 끈다 — 오래 기다리면 이미 지난 말이 된다).
//   ★ R187 — 생각 세기(effort)는 늘 low 로 부르고, 한 차례만 올릴 때는 대화에 세기만 적은 system 줄을 끼운다(맨 위 값을 바꾸면 캐시가 깨진다 · 베타). 그 줄도 대화의 앞이라 빼거나 옮기지 않는다.
//   ★ 대화(Convo)는 앞을 고치지 않는다(최신 모델은 앞이 바뀌면 400 · 캐시도 깨진다). 끝까지 받은 답만 붙이고, 못 받은 차례는 없던 일로 한다.
// =============================================================================

import Anthropic from '@anthropic-ai/sdk';
import { logLine } from '../log.js';
import { BotFault, BotStop } from './brain.js';
import { healed, holdMoney, note, spend, usdOf, type ShutWhy, type Tokens } from './money.js';

type Msg = Anthropic.Beta.BetaMessageParam;
export type Effort = 'low' | 'medium';
const BASE: Effort = 'low';
const EFFORT_BETA = 'mid-conversation-output-config-2026-07-01';

export interface Api {
  client: Anthropic;
}
export const makeApi = (apiKey: string, baseURL = 'https://api.anthropic.com'): Api => ({ client: new Anthropic({ apiKey, baseURL, maxRetries: 0, logLevel: 'off' }) });

export interface Ask {
  kind: string;
  gameId: string | null;
  model: string;
  system: string;
  messages: Msg[];
  maxTokens: number;
  /** 글이 오는 대로(줄 단위) */
  onLine: (line: string) => void;
  signal: AbortSignal;
  /** ★ R185 — 값이 나갈 때마다(끊긴 것은 어림으로) — 로비의 값 뚜껑 */
  onSpend?: (usd: number) => void;
  /** 이어지는 대화 — 끝까지 캐시한다(아니면 규칙 글까지만) */
  grow?: boolean;
}
export interface Answer {
  /** done = 끝까지 받음 · cut = 길이에 잘림 · refusal = 거절 · abort = 우리가 끊음 */
  end: 'done' | 'cut' | 'refusal' | 'abort';
  content: Anthropic.Beta.BetaContentBlock[];
  /** 넣은 것 전부(캐시 포함) */
  size: number;
  /** ★ R181 — 이번 부름의 토큰과 달러(장부에 적은 것과 같다 · 끊겼으면 0) */
  tokens: Tokens;
  usd: number;
}
const CUT_OFF: Answer = { end: 'abort', content: [], size: 0, tokens: { input: 0, output: 0, write: 0, read: 0 }, usd: 0 };

/** 끊긴 답의 냄 어림 — 한 글자 한 토큰 · 숨은 생각은 1초에 80토큰 가운데 큰 쪽 */
const OUT_PER_SEC = 80;
const RETRY_MS = 500;
/** ★ R182 — 부르기 전에 잡아 두는 냄(토큰) — 재 본 답은 거의 이 안이다. 한도를 넘을 수 있는 것은 이보다 긴 답의 나머지뿐(몇 센트) */
const HOLD_OUT = 1_500;
/** 넣는 것의 어림 — 한 글자 한 토큰 · 그림 한 장 500 · 이어지는 대화의 앞은 캐시에서 읽는다 */
function sizeOf(q: Ask): Tokens {
  const n = (m: Msg) => (typeof m.content === 'string' ? m.content.length : (m.content ?? []).reduce((k, b) => k + (b.type === 'text' ? b.text.length : 500), 0));
  const all = q.system.length + q.messages.reduce((k, m) => k + n(m), 0), last = q.messages.length > 1 ? n(q.messages.at(-1)!) : all;
  return { input: 0, output: Math.min(q.maxTokens, HOLD_OUT), write: last, read: all - last };
}

/** 까닭 가르기 — 막힘(사람이 고쳐야 함) · 다시 해 볼 것 · 그 밖 */
export function classify(err: unknown): { shut?: ShutWhy; again: boolean; tag: string } {
  if (err instanceof Anthropic.APIConnectionError) return { again: true, tag: 'connection' };
  if (!(err instanceof Anthropic.APIError)) return { again: false, tag: (err as Error)?.name ?? 'error' };
  const status = err.status as number | undefined;
  const type = String(err.type ?? '');
  const tag = `${status ?? '-'} ${type}`.trim();
  if (status === 401 || status === 403 || type === 'authentication_error' || type === 'permission_error') return { shut: 'key', again: false, tag };
  // 크레딧이 떨어지면 402 가 아니라 400 으로도 온다(글로만 가릴 수 있다) · 콘솔에 정한 한도 · 등급의 월 한도
  if (status === 402 || type === 'billing_error' || err instanceof Anthropic.EnforcedSpendLimitReachedError || (status === 400 && /credit balance|usage limits?|spend(ing)? limit/i.test(err.message))) return { shut: 'credit', again: false, tag };
  if (status === 404) return { shut: 'model', again: false, tag };
  return { again: status === 408 || status === 409 || status === 429 || (status ?? 0) >= 500 || type === 'overloaded_error' || type === 'api_error' || type === 'rate_limit_error', tag };
}

export async function ask(api: Api, q: Ask): Promise<Answer> {
  for (let turn = 1; ; turn += 1) {
    // ★ R182 — 부를 때마다(다시 부를 때도) 그 값만큼 남았는지 보고 잡는다
    const hold = holdMoney(usdOf(q.model, sizeOf(q)));
    if ('why' in hold) throw new BotStop(hold.why);
    const t0 = Date.now();
    let began = 0, firstMs: number | null = null, text = '', buf = '', done = false;
    const use: Tokens = { input: 0, output: 0, write: 0, read: 0 };
    const book = (why: string | null, est: boolean) => {
      const usd = spend({ ...use, gameId: q.gameId, kind: q.kind, model: q.model, ms: Date.now() - t0, firstMs, est, why });
      q.onSpend?.(usd);
      return usd;
    };
    const guess = () => {
      use.output = Math.max(use.output, text.length, began ? Math.ceil(((Date.now() - began) / 1000) * OUT_PER_SEC) : 0);
    };
    try {
      const body = {
        model: q.model,
        max_tokens: q.maxTokens,
        output_config: { effort: BASE },
        system: [{ type: 'text' as const, text: q.system, cache_control: { type: 'ephemeral' as const } }],
      };
      const tail = q.grow ? { cache_control: { type: 'ephemeral' as const } } : {};
      const opt = { signal: q.signal, maxRetries: 0 };
      // 세기를 바꾼 적이 없는 대화는 지금까지와 똑같이 부른다
      const stream = q.messages.some((m) => m.role === 'system') ? api.client.beta.messages.stream({ ...body, messages: q.messages, ...tail, betas: [EFFORT_BETA] }, opt) : api.client.messages.stream({ ...body, messages: q.messages as Anthropic.MessageParam[], ...tail }, opt);
      for await (const e of stream) {
        if (e.type === 'message_start') {
          began = Date.now();
          const u = e.message.usage;
          use.input = u.input_tokens;
          use.write = u.cache_creation_input_tokens ?? 0;
          use.read = u.cache_read_input_tokens ?? 0;
        } else if (e.type === 'content_block_delta' && e.delta.type === 'text_delta') {
          firstMs ??= Date.now() - t0;
          text += e.delta.text;
          buf += e.delta.text;
          for (let i = buf.indexOf('\n'); i >= 0; i = buf.indexOf('\n')) {
            const line = buf.slice(0, i).trim();
            buf = buf.slice(i + 1);
            if (line) q.onLine(line);
          }
        } else if (e.type === 'message_delta') {
          use.output = e.usage.output_tokens;
          done = true;
        }
      }
      if (q.signal.aborted) throw new Anthropic.APIUserAbortError();
      const m = await stream.finalMessage();
      const end = m.stop_reason === 'refusal' ? 'refusal' : m.stop_reason === 'max_tokens' ? 'cut' : 'done';
      // 잘린 마지막 줄은 JSON 이 덜 닫혀 저절로 버려진다
      if (buf.trim() && end !== 'refusal') q.onLine(buf.trim());
      const usd = book(end === 'done' ? null : end, false);
      healed();
      return { end, content: m.content as Anthropic.Beta.BetaContentBlock[], size: use.input + use.write + use.read, tokens: use, usd };
    } catch (err) {
      if (began) {
        if (!done) guess();
        book(q.signal.aborted ? 'abort' : `끊김 ${classify(err).tag}`, !done);
      } else if (q.signal.aborted && Date.now() - t0 > 300) {
        // 첫 답이 오기 전에 우리가 끊었다 — 넣은 값은 나갔다고 본다(글자 수로 · 그림 한 장 500)
        use.input = q.system.length + q.messages.reduce((n, m) => n + (typeof m.content === 'string' ? m.content.length : (m.content ?? []).reduce((k, b) => k + (b.type === 'text' ? b.text.length : 500), 0)), 0);
        if (q.messages.length > 1) {
          use.read = use.input;
          use.input = 0;
        }
        guess();
        book('abort', true);
      }
      if (q.signal.aborted) return CUT_OFF;
      const c = classify(err);
      logLine('bot', 'AI 를 부르지 못함', { kind: q.kind, why: c.tag, turn });
      if (c.shut) {
        note(c.shut);
        throw new BotStop(c.shut);
      }
      if (turn === 1 && c.again && !text) {
        await new Promise((r) => setTimeout(r, RETRY_MS));
        if (!q.signal.aborted) continue;
        return CUT_OFF;
      }
      throw new BotFault(`AI ${c.tag}`);
    } finally {
      hold.release();
    }
  }
}

/** 뒤에만 붙는 대화 하나 — 한 번에 하나씩 */
export class Convo {
  private messages: Msg[] = [];
  private chain: Promise<unknown> = Promise.resolve();
  size = 0;
  constructor(
    private api: Api,
    private base: Pick<Ask, 'kind' | 'gameId' | 'model' | 'maxTokens' | 'onSpend'>,
    readonly system: string,
  ) {}
  /** 처음부터(앞 대화를 버린다 — 고치는 것이 아니라 새 대화) */
  reset(): void {
    this.messages = [];
    this.size = 0;
  }
  /** ★ R184 — 지금 자리 · 거기로 되돌리기(맨 뒤에 붙인 차례만 떼는 데 쓴다 — 앞은 그대로라 캐시가 산다) */
  mark(): { messages: Msg[]; size: number } {
    return { messages: this.messages, size: this.size };
  }
  back(m: { messages: Msg[]; size: number }): void {
    this.messages = m.messages;
    this.size = m.size;
  }
  get turns(): number {
    return this.messages.filter((m) => m.role === 'assistant').length;
  }
  ask(text: string, img: Buffer | null, onLine: (line: string) => void, signal: AbortSignal, o: { /** 장부의 갈래(없으면 대화의 것) */ kind?: string; /** 답을 대화에 붙여도 되나 */ keep?: () => boolean; /** ★ R187 — 이 차례의 생각 세기(없으면 low) */ effort?: Effort } = {}): Promise<Answer> {
    const run = async (): Promise<Answer> => {
      if (signal.aborted) return CUT_OFF;
      const user: Msg = {
        role: 'user',
        content: [...(img ? [{ type: 'image' as const, source: { type: 'base64' as const, media_type: 'image/png' as const, data: img.toString('base64') } }] : []), { type: 'text' as const, text }],
      };
      const from = this.messages, effort = o.effort ?? BASE, was = from.findLast((m) => m.role === 'system')?.output_config?.effort ?? BASE;
      const next: Msg[] = [...from, ...(effort === was ? [] : [{ role: 'system' as const, content: [], output_config: { effort } }]), user];
      const a = await ask(this.api, { ...this.base, ...(o.kind ? { kind: o.kind } : {}), system: this.system, messages: next, onLine, signal, grow: true });
      if ((a.end === 'done' || a.end === 'cut') && from === this.messages && (o.keep?.() ?? true) && a.content.some((b) => b.type === 'text' && b.text.trim())) {
        this.messages = [...next, { role: 'assistant', content: a.content }];
        this.size = a.size;
      }
      return a;
    };
    const p = this.chain.then(run, run);
    this.chain = p.catch(() => undefined);
    return p;
  }
}
