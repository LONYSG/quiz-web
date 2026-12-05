// =============================================================================
// ★★★ R139 3-B — 업적 목록 한 부품(내 전적 창 업적 탭 · 다른 사람 전체 업적 창이 같이 쓴다 — 옛 목록 부품 꼴 그대로: ach-list · ach · ach-medal · ach-text · ach-desc)
//   한 줄 = 한 묶음(docs/27 §11 순서) · 단계가 둘이면 한 줄에 "10 → 20"(딴 단계는 굵게) · 다 땄으면 ✓ · 못 딴 줄은 흐리게 +
//   (내 창이면) 지금 내 값 "312 / 500"(다음 단계 기준) · 지운 업적은 보이지 않는다(서버가 거르고 · 여기서도 지금 목록만)
// =============================================================================
import { Check } from 'lucide-react';
import { achievementSeries, type AchievementDef } from '@quiz/shared';
import Icon from './Icon.js';

export type AchievementProgress = Partial<Record<string, unknown>> & { topic?: Record<string, number> };

/** 지금 내 값(없으면 null) */
function valueOf(d: AchievementDef, p: AchievementProgress | null | undefined): number | null {
  if (!p) return null;
  const raw = d.metric.startsWith('topic:') ? p.topic?.[d.metric.slice(6)] : p[d.metric];
  const v = raw === null || raw === undefined ? null : Number(raw);
  return v === null || !Number.isFinite(v) ? (d.lower ? null : 0) : v;
}
const fmt = (d: AchievementDef, v: number) => (d.unit === '초' ? v.toFixed(3).replace(/0+$/, '').replace(/\.$/, '') : d.unit === '%' ? String(Math.round(v * 10) / 10) : String(Math.round(v)));
const targetOf = (d: AchievementDef, p: AchievementProgress | null | undefined) => (d.metric === 'theme' && p && Number(p.themeTotal) > 0 ? Number(p.themeTotal) : d.target);

export default function AchievementList({ earned, progress, extraClass }: { earned: Map<string, string>; progress?: AchievementProgress | null; extraClass?: string }) {
  const day = (iso: string) => iso.slice(0, 10);
  return (
    <ul className={['ach-list', extraClass].filter(Boolean).join(' ')} data-loaded="1">
      {achievementSeries().map((s) => {
        const got = s.steps.filter((a) => earned.has(a.key));
        const all = got.length === s.steps.length;
        const next = s.steps.find((a) => !earned.has(a.key)) ?? null;
        const last = got[got.length - 1] ?? null;
        const v = next ? valueOf(next, progress) : null;
        const t = next ? targetOf(next, progress) : 0;
        return (
          <li key={s.series} className={got.length ? 'ach on' : 'ach'} data-ach={s.series} data-ach-got={got.map((a) => a.key).join(',')}>
            <span className="ach-medal" aria-hidden="true">
              {all ? <Icon icon={Check} /> : '🏅'}
            </span>
            <span className="ach-text">
              <strong>
                {s.steps.length > 1 ? s.seriesName : (last ?? s.steps[0]!).name}
                {s.steps.length > 1 && (
                  <span className="ach-steps" data-ach-steps>
                    {' '}
                    {s.steps.map((a, i) => (
                      <span key={a.key}>
                        {i > 0 && ' → '}
                        {earned.has(a.key) ? <b>{fmt(a, a.target)}</b> : <span className="dim">{fmt(a, a.target)}</span>}
                      </span>
                    ))}
                  </span>
                )}
              </strong>
              <span className="dim ach-desc" title={(next ?? last ?? s.steps[0]!).desc} data-wrap-ok>
                {next ? next.desc : `${last!.desc} (${day(earned.get(last!.key)!)} 달성)`}
                {next && v !== null && (
                  <span className="mono ach-progress" data-ach-progress={v}>
                    {' '}
                    {fmt(next, v)} / {fmt(next, t)}
                    {next.unit ?? ''}
                  </span>
                )}
              </span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
