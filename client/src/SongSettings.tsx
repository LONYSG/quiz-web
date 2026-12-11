// =============================================================================
// ★★★ R096 — 노래 맞히기 방식 설정(D-353 · 브리프 B · 찬종 #117 "한국(발라드 · 댄스 · 아이돌 등) · 팝송 · J-pop · 연도 10년 단위")
//
// ★ 줄 넷(퀴즈 설정과 같은 set-row · preset 꼴 — 새 CSS 값 없이): 곡 수(5~20 · 기본 10) · 분류(다중) · 연대(다중 + "20세기 명곡") ·
//   한국 장르(다중 · 분류에 한국이 없으면 숨김 · 곡 0 인 칩은 흐리게 + 수) · 아래 한 줄 = 고른 범위 곡 수(모자라면 빨간 줄 — 서버도 시작을 막는다)
// ★ 칩 옆 수 = 그 칩만 바꿔 켰을 때 그 칩에 드는 곡(shared songRangeCounts) · 활성 곡의 고르기 칸은 /api/minigame/song-meta(제목 · 가수 없음)
// =============================================================================

import { useEffect, useState } from 'react';
import {
  SONG_CATEGORIES,
  SONG_DECADES,
  SONG_KR_GENRES,
  SONG_MODE,
  songRangeCounts,
  type SongCategory,
  type SongDecade,
  type SongKrGenre,
  type SongMeta,
  type SongSettings as SongSettingsValue,
} from '@quiz/shared';
import Notice from './Notice.js';
import { siteInfo } from './site.js';

let cache: Promise<SongMeta[]> | null = null;
/** ★★★ R125 B1 — 받아 둔 값(있으면 연 순간 곡 수까지 다 그린다) */
let got: SongMeta[] | null = null;
export function loadMetas(): Promise<SongMeta[]> {
  cache ??= fetch('/api/minigame/song-meta', { credentials: 'same-origin' })
    .then((r) => (r.ok ? r.json() : { items: [] }))
    .then((j: { items?: SongMeta[] }) => (got = j.items ?? []))
    .catch(() => {
      cache = null;
      return [];
    });
  return cache;
}

const PRESETS = [5, 10, 15, 20];

/** ★★ R133 — part: 'count' = 곡 수 줄 + 모자람 경고(휴대폰 카드) · 'rest' = 분류 · 연대 · 장르(휴대폰 "자세히" 창) · 'all' = 전부(PC) */
export default function SongSettings({ value, editable, onChange, part = 'all', trailing = null }: { value: SongSettingsValue; editable: boolean; onChange: (next: SongSettingsValue) => void; part?: 'all' | 'count' | 'rest'; trailing?: React.ReactNode }) {
  const [metas, setMetas] = useState<SongMeta[] | null>(got);
  useEffect(() => {
    let alive = true;
    void loadMetas().then((m) => alive && setMetas(m));
    return () => {
      alive = false;
    };
  }, []);
  const counts = metas ? songRangeCounts(metas, value) : null;
  const toggle = <T extends string>(list: readonly T[], all: readonly T[], k: T, keepOne: boolean): T[] => {
    const has = list.includes(k);
    if (has && keepOne && list.length === 1) return [...list];
    return all.filter((x) => (x === k ? !has : list.includes(x)));
  };
  const n = (c: number | undefined) => (counts ? <span className="mono dim song-set-n">{c ?? 0}</span> : null);
  const chip = (on: boolean, label: string, count: number | undefined, onClick: () => void, data: Record<string, string>) => (
    <button type="button" aria-pressed={on} className={`${on ? 'preset active' : 'preset'}${counts && !count ? ' song-set-empty' : ''}`} onClick={onClick} {...data}>
      {label} {n(count)}
    </button>
  );
  // ★ R151 B-2 (R150 gpt 사진 검수 4) — 손님은 칩을 늘어놓지 않고 고른 것만 글로(" · " 로 이음 · 난이도 줄 · "곡 수 10곡" 줄과 같은 꼴) — 안 고른 칩이 누를 수 있는 것처럼 보였다
  const picked = (k: string, xs: (string | false)[]) => (
    <span className="set-value" data-song-ro={k}>
      {xs.filter(Boolean).join(' · ') || '-'}
    </span>
  );
  const kr = value.songCategories.includes('kr');
  const short = counts !== null && counts.total < value.songCount;
  const showCount = part !== 'rest';
  const showRest = part !== 'count';
  return (
    <>
      {showCount && <div className="set-row">
        <span className="set-label">곡 수</span>
        {editable ? (
          <div className="preset-row">
            <input
              type="number"
              className="count-input mg-rounds-input"
              inputMode="numeric"
              min={SONG_MODE.ROUNDS.MIN}
              max={SONG_MODE.ROUNDS.MAX}
              aria-label={`곡 수 (${SONG_MODE.ROUNDS.MIN}~${SONG_MODE.ROUNDS.MAX})`}
              data-song-count
              value={Number.isFinite(value.songCount) ? value.songCount : ''}
              onChange={(e) => onChange({ ...value, songCount: Number.parseInt(e.target.value, 10) })}
            />
            {PRESETS.map((k) => (
              <button key={k} type="button" data-song-count-preset={k} className={value.songCount === k ? 'preset active' : 'preset'} onClick={() => onChange({ ...value, songCount: k })}>
                {k}
              </button>
            ))}
          </div>
        ) : (
          <span className="set-value mono">{value.songCount}곡</span>
        )}
        {trailing /* ★★★ R142 D1 — 방 관리 아이콘(첫 줄 맨 오른쪽) */}
      </div>}
      {showRest && <div className="set-row">
        <span className="set-label">분류</span>
        {editable ? <div className="preset-row">
          {SONG_CATEGORIES.map((c) =>
            chip(value.songCategories.includes(c.key), c.label, counts?.category[c.key], () => onChange({ ...value, songCategories: toggle<SongCategory>(value.songCategories, SONG_CATEGORIES.map((x) => x.key), c.key, true) }), { 'data-song-cat': c.key }),
          )}
        </div> : picked('cat', SONG_CATEGORIES.map((c) => value.songCategories.includes(c.key) && c.label))}
      </div>}
      {/* ★ R123 (TRIM.songFilters) — 연대 · 20세기 명곡 · 한국 장르 칸을 끔(곡 풀 = 고른 분류의 전체) */}
      {showRest && !siteInfo().trim.songFilters && <div className="set-row">
        <span className="set-label">연대</span>
        {editable ? <div className="preset-row">
          {SONG_DECADES.map((d) =>
            chip(value.songDecades.includes(d.key), d.label, counts?.decade[d.key], () => {
              const next = toggle<SongDecade>(value.songDecades, SONG_DECADES.map((x) => x.key), d.key, !value.songLegend);
              onChange({ ...value, songDecades: next });
            }, { 'data-song-decade': d.key }),
          )}
          {chip(value.songLegend, '20세기 명곡', counts?.legend, () => (value.songLegend && value.songDecades.length === 0 ? undefined : onChange({ ...value, songLegend: !value.songLegend })), { 'data-song-legend': '' })}
        </div> : picked('decade', [...SONG_DECADES.map((d) => value.songDecades.includes(d.key) && d.label), value.songLegend && '20세기 명곡'])}
      </div>}
      {showRest && kr && !siteInfo().trim.songFilters && (
        <div className="set-row">
          <span className="set-label">한국 장르</span>
          {editable ? <div className="preset-row topic-row">
            {SONG_KR_GENRES.map((g) =>
              chip(value.songGenres.includes(g), g, counts?.genre[g], () => onChange({ ...value, songGenres: toggle<SongKrGenre>(value.songGenres, SONG_KR_GENRES, g, true) }), { 'data-song-genre': g }),
            )}
          </div> : picked('genre', SONG_KR_GENRES.map((g) => value.songGenres.includes(g) && g))}
        </div>
      )}
      {/* ★ R123 — 평소 문구("고른 범위의 노래 N곡 · 들은 적 없는 곡부터")는 뺐다 · 모자랄 때만 경고(서버도 시작을 막는다) */}
      {showCount && short && (
        <Notice tone="bad" name="song-avail" className="avail-line">
          고른 분류의 노래가 {counts?.total ?? 0}곡뿐이에요
          <br />
          곡 수를 줄이거나 분류를 더 골라 주세요
        </Notice>
      )}
    </>
  );
}
