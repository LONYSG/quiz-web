// ★★★ R181 — 솔로 그림왕 설정(여는 범위 · 규칙 숫자 · 아이템 값 · 모델) — 저장하면 다음 판부터 먹는다. 월 한도와 이번 달 돈은 도담 화면에 함께 있다
import { useEffect, useState } from 'react';
import { DRAW_SOLO_NUMBERS, DRAW_SOLO_OPEN, DRAW_SOLO_OPEN_LABEL, type DrawSoloSettings as Settings } from '@quiz/shared';
import { type ApiError, get, post } from '../api.js';
import { A, Result, Sec, Seg, usePoll } from '../ui.js';

interface Got {
  settings: Settings;
  broken: boolean;
  ownerLogin: string;
  week: { runs: number; people: number; pics: number; passed: number; usd: number };
}
type NumKey = (typeof DRAW_SOLO_NUMBERS)[number]['key'];
/** 숫자 칸은 글자로 들고 있다가 저장할 때 숫자로(빈칸 = 거절) */
interface Draft {
  open: Settings['open'];
  ownerLogin: string;
  model: string;
  nums: Record<NumKey, string>;
  seconds: string[];
}
const draftOf = ({ settings: s, ownerLogin }: Got): Draft => ({ open: s.open, ownerLogin, model: s.model, nums: Object.fromEntries(DRAW_SOLO_NUMBERS.map(({ key }) => [key, String(s[key])])) as Draft['nums'], seconds: s.seconds.map(String) });
const num = (s: string): number | null => (s.trim() === '' ? null : Number(s));
const GROUPS: { title: string; keys: NumKey[] }[] = [
  { title: '판과 점수', keys: ['lives', 'need', 'pass', 'bonus', 'bonusPct'] },
  { title: '아이템', keys: ['changePrice', 'changeMax', 'timePrice', 'timeMax', 'timeSec'] },
];

export function DrawSoloSettings() {
  const d = usePoll(() => get<Got>('/api/drawsolo'), 60_000);
  const [v, setV] = useState<Draft | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  // 처음 한 번만 채운다(고치는 중에 새로 읽은 값이 덮지 않게)
  useEffect(() => {
    if (d.data && !v) setV(draftOf(d.data));
  }, [d.data, v]);
  if (!v || !d.data) return <p className="dim">불러오는 중…</p>;
  const set = (p: Partial<Draft>) => setV({ ...v, ...p });
  const save = async () => {
    setBusy(true);
    try {
      const nums = Object.fromEntries(Object.entries(v.nums).map(([k, x]) => [k, num(x)]));
      const r = await post<{ message?: string }>('/api/drawsolo', { ...nums, open: v.open, ownerLogin: v.ownerLogin, model: v.model, seconds: v.seconds.map(num) });
      setMsg({ ok: true, text: r.message ?? '저장했어요' });
      d.reload();
    } catch (e) {
      setMsg({ ok: false, text: (e as ApiError).message });
    }
    setBusy(false);
  };
  const field = (label: string, value: string, on: (s: string) => void, qa: string, numeric = true) => (
    <label key={qa} className="qa-field">
      <span>{label}</span>
      <input value={value} inputMode={numeric ? 'numeric' : undefined} autoCapitalize="none" autoComplete="off" spellCheck={false} onChange={(e) => on(e.target.value)} data-qa-drawsolo={qa} />
    </label>
  );
  const w = d.data.week;
  return (
    <div className="qa-detail qa-bot" data-qa-drawsolo-page>
      {d.data.broken && <Result msg={{ ok: false, text: '저장된 설정이 깨져 꺼짐으로 돌고 있어요. 다시 저장해 주세요' }} />}
      <Sec title="최근 7일" box={false}>
        <div className="qa-box pad">
          <table className="qa-bot-table">
            <tbody>
              <tr><th scope="row">판</th><td className="mono">{w.runs}번({w.people}명)</td></tr>
              <tr><th scope="row">그림</th><td className="mono">{w.pics}장</td></tr>
              <tr><th scope="row">통과</th><td className="mono">{w.pics ? `${w.passed}장(${Math.round((w.passed / w.pics) * 100)}%)` : '아직 없음'}</td></tr>
              <tr><th scope="row">한 장에 든 돈</th><td className="mono">{w.pics ? `$${(w.usd / w.pics).toFixed(4)}` : '아직 없음'}</td></tr>
            </tbody>
          </table>
          <p className="dim">월 한도와 이번 달 쓴 돈은 <A to="/ops/bot">도담</A>과 함께 셉니다</p>
        </div>
      </Sec>
      <Sec title="여는 범위" box={false}>
        <div className="qa-box pad">
          <Seg label="여는 범위">
            {DRAW_SOLO_OPEN.map((k) => (
              <button key={k} type="button" className={v.open === k ? 'seg-btn active' : 'seg-btn'} aria-pressed={v.open === k} onClick={() => set({ open: k })} data-qa-drawsolo-open={k}>
                {DRAW_SOLO_OPEN_LABEL[k]}
              </button>
            ))}
          </Seg>
          {field('"나만"일 때의 계정 아이디', v.ownerLogin, (s) => set({ ownerLogin: s }), 'owner', false)}
          {field('판정하는 모델 이름', v.model, (s) => set({ model: s }), 'model', false)}
        </div>
      </Sec>
      {GROUPS.map((g) => (
        <Sec key={g.title} title={g.title} box={false}>
          <div className="qa-box pad">
            {DRAW_SOLO_NUMBERS.filter((x) => g.keys.includes(x.key)).map(({ key, label }) => field(label, v.nums[key], (s) => set({ nums: { ...v.nums, [key]: s } }), key))}
          </div>
        </Sec>
      ))}
      <Sec title="한 장 시간(초)" box={false}>
        <div className="qa-box pad">
          {v.seconds.map((s, i) => field(`${i + 1}단계`, s, (x) => set({ seconds: v.seconds.map((o, k) => (k === i ? x : o)) }), `sec${i + 1}`))}
        </div>
      </Sec>
      <div className="qa-bot-end">
        <Result msg={msg} />
        <button type="button" className="primary" disabled={busy} onClick={() => void save()} data-qa-drawsolo-save>
          저장
        </button>
      </div>
    </div>
  );
}
