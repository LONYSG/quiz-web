// ★★★ R178 — 도담 설정(여는 범위 · 값 · 월 한도 · 모델) — 저장하면 게임 서버가 다시 켜지 않고 바로 안다
import { useEffect, useState } from 'react';
import { BOT_OPEN, BOT_OPEN_LABEL, BOT_PRICE_UNITS, BOT_PRICE_UNIT_LABEL, type BotSettings as Settings } from '@quiz/shared';
import { type ApiError, get, post } from '../api.js';
import { Result, Sec, Seg, usePoll } from '../ui.js';

interface Got {
  settings: Settings;
  broken: boolean;
  ownerLogin: string;
}
/** 숫자 칸은 글자로 들고 있다가 저장할 때 숫자로(빈칸 = 거절 — 0 으로 바꾸지 않는다) */
interface Draft extends Omit<Settings, 'price' | 'orderPrice' | 'monthlyUsd'> {
  price: string;
  orderPrice: string;
  monthlyUsd: string;
  ownerLogin: string;
}
const draftOf = (g: Got): Draft => ({ ...g.settings, price: String(g.settings.price), orderPrice: String(g.settings.orderPrice), monthlyUsd: String(g.settings.monthlyUsd), ownerLogin: g.ownerLogin });
const num = (s: string): number | null => (s.trim() === '' ? null : Number(s));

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
      const r = await post<{ message?: string }>('/api/bot', { ...v, price: num(v.price), orderPrice: num(v.orderPrice), monthlyUsd: num(v.monthlyUsd) });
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
  const model = (k: keyof Settings['models'], label: string) => field(label, v.models[k], (s) => set({ models: { ...v.models, [k]: s } }), k);
  return (
    <div className="qa-detail qa-bot" data-qa-bot-page>
      {d.data?.broken && <Result msg={{ ok: false, text: '저장된 설정이 깨져 꺼짐으로 돌고 있어요. 다시 저장해 주세요' }} />}
      <Sec title="여는 범위" box={false}>
        <div className="qa-box pad">
          <Seg label="여는 범위">
            {BOT_OPEN.map((k) => (
              <button key={k} type="button" className={v.open === k ? 'seg-btn active' : 'seg-btn'} aria-pressed={v.open === k} onClick={() => set({ open: k })} data-qa-bot-open={k}>
                {BOT_OPEN_LABEL[k]}
              </button>
            ))}
          </Seg>
          {field('"나만"일 때 부를 수 있는 계정 아이디', v.ownerLogin, (s) => set({ ownerLogin: s }), 'owner')}
        </div>
      </Sec>
      <Sec title="값" box={false}>
        <div className="qa-box pad">
          <Seg label="값의 단위">
            {BOT_PRICE_UNITS.map((k) => (
              <button key={k} type="button" className={v.priceUnit === k ? 'seg-btn active' : 'seg-btn'} aria-pressed={v.priceUnit === k} onClick={() => set({ priceUnit: k })} data-qa-bot-unit={k}>
                {BOT_PRICE_UNIT_LABEL[k]}
              </button>
            ))}
          </Seg>
          {field('부르기(P)', v.price, (s) => set({ price: s }), 'price', true)}
          {field('특별 주문 추가(P)', v.orderPrice, (s) => set({ orderPrice: s }), 'order', true)}
          {field('월 한도(달러)', v.monthlyUsd, (s) => set({ monthlyUsd: s }), 'monthly', true)}
        </div>
      </Sec>
      <Sec title="모델 이름" box={false}>
        <div className="qa-box pad">
          {model('talk', '말')}
          {model('sketch', '밑그림')}
          {model('listen', '듣기')}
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
