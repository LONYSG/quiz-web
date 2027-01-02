// ★★★ R178 — 도담 설정(여는 범위 · 값 · 월 한도 · 모델) — 저장하면 게임 서버가 다시 켜지 않고 바로 안다
import { useEffect, useState } from 'react';
import { BOT_OPEN, BOT_OPEN_LABEL, BOT_PRICE_UNITS, BOT_PRICE_UNIT_LABEL, BOT_VOICES, type BotSettings as Settings } from '@quiz/shared';
import { type ApiError, get, post } from '../api.js';
import { Result, Sec, Seg, usePoll } from '../ui.js';

interface Got {
  settings: Settings;
  broken: boolean;
  ownerLogin: string;
}
/** 숫자 칸은 글자로 들고 있다가 저장할 때 숫자로(빈칸 = 거절 — 0 으로 바꾸지 않는다) */
interface Draft extends Omit<Settings, 'price' | 'orderPrice' | 'monthlyUsd' | 'cycleDay' | 'liar'> {
  /** ★ R183 — 라이어 게임의 여는 범위 · 값 */
  liar: Omit<Settings['liar'], 'price' | 'orderPrice'> & { price: string; orderPrice: string };
  price: string;
  orderPrice: string;
  monthlyUsd: string;
  cycleDay: string;
  ownerLogin: string;
}
const draftOf = (g: Got): Draft => ({ ...g.settings, liar: { ...g.settings.liar, price: String(g.settings.liar.price), orderPrice: String(g.settings.liar.orderPrice) }, price: String(g.settings.price), orderPrice: String(g.settings.orderPrice), monthlyUsd: String(g.settings.monthlyUsd), cycleDay: String(g.settings.cycleDay), ownerLogin: g.ownerLogin });
const num = (s: string): number | null => (s.trim() === '' ? null : Number(s));

interface Money {
  from: number;
  cap: number;
  usd: number;
  games: number;
  played: number;
  perQuestion: number | null;
  points: number;
  kinds: { kind: string; n: number; usd: number; cached: number }[];
  shut: string | null;
}
const usd = (n: number, d = 2): string => `$${n.toFixed(d)}`;
const day = (t: number): string => {
  const k = new Date(t + 9 * 3600_000);
  return `${k.getUTCMonth() + 1}월 ${k.getUTCDate()}일`;
};
/** ★★★ R180 — 이번 달 쓴 돈 / 한도 · 게임 · 문제당 · 갈래별 */
function BotMoney() {
  const d = usePoll(() => get<Money>('/api/bot/money'), 60_000);
  const m = d.data;
  if (!m) return null;
  const full = Math.min(100, m.cap > 0 ? (m.usd / m.cap) * 100 : 100);
  return (
    <Sec title={`이번 달(${day(m.from)}부터)`} box={false}>
      <div className="qa-box pad qa-bot-money" data-qa-bot-money>
        {m.shut && <Result msg={{ ok: false, text: `지금 도담을 부를 수 없어요. ${m.shut}` }} />}
        <p className="qa-bot-big">
          <b className="mono">{usd(m.usd)}</b> <span className="dim">/ {usd(m.cap, m.cap % 1 ? 2 : 0)}</span>
        </p>
        <div className="qa-bot-bar" role="img" aria-label={`한도의 ${Math.round(full)}%`}>
          <span style={{ width: `${full}%` }} />
        </div>
        <table className="qa-bot-table">
          <tbody>
            <tr><th scope="row">게임</th><td className="mono">{m.games}번</td></tr>
            <tr><th scope="row">문제</th><td className="mono">{m.played}개</td></tr>
            <tr><th scope="row">문제당 평균</th><td className="mono">{m.perQuestion === null ? '아직 없음' : usd(m.perQuestion, 3)}</td></tr>
            <tr><th scope="row">받은 포인트</th><td className="mono">{m.points.toLocaleString()}P</td></tr>
          </tbody>
        </table>
        {m.kinds.length > 0 && (
          <table className="qa-bot-table kinds">
            <thead>
              <tr><th scope="col">갈래</th><th scope="col">부른 횟수</th><th scope="col">캐시 읽음</th><th scope="col">돈</th></tr>
            </thead>
            <tbody>
              {m.kinds.map((k) => (
                <tr key={k.kind}>
                  <th scope="row">{k.kind}</th>
                  <td className="mono">{k.n.toLocaleString()}</td>
                  <td className="mono">{Math.round(k.cached * 100)}%</td>
                  <td className="mono">{usd(k.usd)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </Sec>
  );
}

export function BotSettings() {
  const d = usePoll(() => get<Got>('/api/bot'), 60_000);
  const [v, setV] = useState<Draft | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  // 처음 한 번만 채운다(고치는 중에 새로 읽은 값이 덮지 않게)
  useEffect(() => {
    if (d.data && !v) setV(draftOf(d.data));
  }, [d.data, v]);
  if (!v) return <p className="dim">불러오는 중…</p>;
  const set = (p: Partial<Draft>) => setV({ ...v, ...p });
  const save = async () => {
    setBusy(true);
    try {
      const r = await post<{ message?: string }>('/api/bot', { ...v, liar: { ...v.liar, price: num(v.liar.price), orderPrice: num(v.liar.orderPrice) }, price: num(v.price), orderPrice: num(v.orderPrice), monthlyUsd: num(v.monthlyUsd), cycleDay: num(v.cycleDay) });
      setMsg({ ok: true, text: r.message ?? '저장했어요' });
      d.reload();
    } catch (e) {
      setMsg({ ok: false, text: (e as ApiError).message });
    }
    setBusy(false);
  };
  const field = (label: string, value: string, on: (s: string) => void, qa: string, numeric = false) => (
    <label className="qa-field">
      <span>{label}</span>
      <input value={value} inputMode={numeric ? 'decimal' : undefined} autoCapitalize="none" autoComplete="off" spellCheck={false} onChange={(e) => on(e.target.value)} data-qa-bot={qa} />
    </label>
  );
  const openSeg = (label: string, now: Settings['open'], on: (k: Settings['open']) => void, qa: string) => (
    <div className="qa-field">
      <span>{label}</span>
      <Seg label={`${label} 여는 범위`}>
        {BOT_OPEN.map((k) => (
          <button key={k} type="button" className={now === k ? 'seg-btn active' : 'seg-btn'} aria-pressed={now === k} onClick={() => on(k)} {...{ [qa]: k }}>
            {BOT_OPEN_LABEL[k]}
          </button>
        ))}
      </Seg>
    </div>
  );
  const unitSeg = (now: Settings['priceUnit'], on: (k: Settings['priceUnit']) => void, qa: string) => (
    <Seg label="값의 단위">
      {BOT_PRICE_UNITS.map((k) => (
        <button key={k} type="button" className={now === k ? 'seg-btn active' : 'seg-btn'} aria-pressed={now === k} onClick={() => on(k)} {...{ [qa]: k }}>
          {BOT_PRICE_UNIT_LABEL[k]}
        </button>
      ))}
    </Seg>
  );
  const talkBy = (k: keyof Settings['talkBy'], label: string) => field(label, v.talkBy[k], (s) => set({ talkBy: { ...v.talkBy, [k]: s } }), `by-${k}`);
  const model = (k: keyof Settings['models'], label: string) => field(label, v.models[k], (s) => set({ models: { ...v.models, [k]: s } }), k);
  return (
    <div className="qa-detail qa-bot" data-qa-bot-page>
      {d.data?.broken && <Result msg={{ ok: false, text: '저장된 설정이 깨져 꺼짐으로 돌고 있어요. 다시 저장해 주세요' }} />}
      <BotMoney />
      <Sec title="여는 범위" box={false}>
        <div className="qa-box pad">
          {openSeg('캐치마인드', v.open, (k) => set({ open: k }), 'data-qa-bot-open')}
          {openSeg('라이어 게임', v.liar.open, (k) => set({ liar: { ...v.liar, open: k } }), 'data-qa-bot-liar-open')}
          {field('"나만"일 때 부를 수 있는 계정 아이디', v.ownerLogin, (s) => set({ ownerLogin: s }), 'owner')}
        </div>
      </Sec>
      <Sec title="캐치마인드 값" box={false}>
        <div className="qa-box pad">
          {unitSeg(v.priceUnit, (k) => set({ priceUnit: k }), 'data-qa-bot-unit')}
          {field('부르기(P)', v.price, (s) => set({ price: s }), 'price', true)}
          {field('특별 주문 추가(P)', v.orderPrice, (s) => set({ orderPrice: s }), 'order', true)}
        </div>
      </Sec>
      <Sec title="라이어 게임 값" box={false}>
        <div className="qa-box pad">
          {unitSeg(v.liar.priceUnit, (k) => set({ liar: { ...v.liar, priceUnit: k } }), 'data-qa-bot-liar-unit')}
          {field('부르기(P)', v.liar.price, (s) => set({ liar: { ...v.liar, price: s } }), 'liar-price', true)}
          {field('특별 주문 추가(P)', v.liar.orderPrice, (s) => set({ liar: { ...v.liar, orderPrice: s } }), 'liar-order', true)}
        </div>
      </Sec>
      <Sec title="라이어 게임 도담 글" box={false}>
        <div className="qa-box pad">
          <div className="qa-field">
            <span>다음 게임부터 쓸 글</span>
            <Seg label="도담 글">
              {BOT_VOICES.map((k) => (
                <button key={k} type="button" className={v.liar.voice === k ? 'seg-btn active' : 'seg-btn'} aria-pressed={v.liar.voice === k} onClick={() => set({ liar: { ...v.liar, voice: k } })} data-qa-bot-liar-voice={k}>
                  {k}
                </button>
              ))}
            </Seg>
          </div>
          <div className="qa-field">
            <span>설명 · 변론 · 마지막 추측을 더 생각하고 말하기</span>
            <Seg label="더 생각하기">
              {[true, false].map((k) => (
                <button key={String(k)} type="button" className={v.liar.deep === k ? 'seg-btn active' : 'seg-btn'} aria-pressed={v.liar.deep === k} onClick={() => set({ liar: { ...v.liar, deep: k } })} data-qa-bot-liar-deep={k}>
                  {k ? '켜기' : '끄기'}
                </button>
              ))}
            </Seg>
          </div>
        </div>
      </Sec>
      <Sec title="같이 쓰는 것" box={false}>
        <div className="qa-box pad">
          {field('월 한도(달러)', v.monthlyUsd, (s) => set({ monthlyUsd: s }), 'monthly', true)}
          {field('한 달이 시작하는 날(1~28) — 크레딧이 새로 들어오는 날', v.cycleDay, (s) => set({ cycleDay: s }), 'cycle', true)}
          <div className="qa-field">
            <span>특별 주문 칸</span>
            <Seg label="특별 주문 칸">
              {[true, false].map((k) => (
                <button key={String(k)} type="button" className={v.orders === k ? 'seg-btn active' : 'seg-btn'} aria-pressed={v.orders === k} onClick={() => set({ orders: k })} data-qa-bot-orders={k}>
                  {k ? '켜기' : '끄기'}
                </button>
              ))}
            </Seg>
          </div>
        </div>
      </Sec>
      <Sec title="모델 이름" box={false}>
        <div className="qa-box pad">
          {model('talk', '말')}
          {model('sketch', '밑그림')}
          {model('listen', '듣기')}
        </div>
      </Sec>
      <Sec title="게임마다 말 모델(비우면 위의 말 모델)" box={false}>
        <div className="qa-box pad">
          {talkBy('draw', '캐치마인드')}
          {talkBy('liar', '라이어 게임')}
          {talkBy('lounge', '로비')}
          {talkBy('eye', '그림 맞히는 눈 — 밑그림 모델과 번갈아 봐요')}
          <div className="qa-field">
            <span>아껴 부르기</span>
            <Seg label="아껴 부르기">
              {[true, false].map((k) => (
                <button key={String(k)} type="button" className={v.lean === k ? 'seg-btn active' : 'seg-btn'} aria-pressed={v.lean === k} onClick={() => set({ lean: k })} data-qa-bot-lean={k}>
                  {k ? '켜기' : '끄기'}
                </button>
              ))}
            </Seg>
          </div>
        </div>
      </Sec>
      <div className="qa-bot-end">
        <Result msg={msg} />
        <button type="button" className="primary" disabled={busy} onClick={() => void save()} data-qa-bot-save>
          저장
        </button>
      </div>
    </div>
  );
}
