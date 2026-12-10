// ★★★ R147 2부 2-2 — 대시보드(첫 화면 · 카드 여섯 · 한 화면에 다 · 30초마다 새로(보일 때만) · 카드를 누르면 그 화면으로)
import { get, n, ago, when, bytes } from '../api.js';
import { A, Page, usePoll } from '../ui.js';

interface Period {
  visits: number;
  signups: number;
  together: number;
  solo: number;
  kinds: Record<string, number> | null;
}
interface Dash {
  live: { online: number; rooms: number; roomKinds: Record<string, number>; soloActive: number } | null;
  today: Period;
  yesterday: Period;
  week: Period;
  reports: number;
}
interface Server {
  status: { uptimeSec?: number; release?: string; releaseAt?: string; memUsed?: number; memTotal?: number; diskUsed?: number; diskTotal?: number; rebootRequired?: boolean; autoRestarts?: number; offsite?: { ok: boolean; at?: string; text?: string } } | null;
  healthy: boolean;
  lastBackup: { at: string; bytes: number } | null;
}
interface DeskState {
  on: boolean;
  ageSec: number | null;
  status: { windows?: { name: string; alive: boolean }[] } | null;
}

export const KIND: Record<string, string> = { quiz: '퀴즈', minigame: '미니게임', liar: '라이어', draw: '캐치', song: '노래' };
const kinds = (k: Record<string, number> | null | undefined) =>
  Object.entries(k ?? {})
    .map(([a, b]) => `${KIND[a] ?? a} ${b}`)
    .join(' ') || '-';
const up = (s?: number) => (s === undefined ? '-' : s > 86400 ? `${Math.floor(s / 86400)}일 ${Math.floor((s % 86400) / 3600)}시간` : `${Math.floor(s / 3600)}시간 ${Math.floor((s % 3600) / 60)}분`);

export function Dashboard() {
  const d = usePoll(() => get<Dash>('/api/dashboard'), 30_000);
  const s = usePoll(() => get<Server>('/api/server'), 30_000);
  const k = usePoll(() => get<DeskState>('/api/desktop'), 30_000);
  const x = d.data;
  const st = s.data?.status;
  return (
    <Page title="대시보드" sub="30초마다 새로 · 숫자는 예외 · bot 딱지 계정을 뺀 값">
      <div className="qa-cards" data-qa-dash>
        <A to="/ops/rooms" className="card qa-card">
          <h2>지금</h2>
          <p className="qa-big">
            <b>{x?.live ? n(x.live.online) : '-'}</b>
            <small>접속</small>
          </p>
          <p className="qa-line">
            방 <b>{x?.live ? n(x.live.rooms) : '-'}</b> <span className="dim">{kinds(x?.live?.roomKinds)}</span>
          </p>
          <p className="qa-line">
            혼자 하기 중 <b>{x?.live ? n(x.live.soloActive) : '-'}</b>
          </p>
          {d.data && !x?.live && <p className="qa-line bad">게임 서버가 답하지 않아요</p>}
        </A>
        <A to="/stats" className="card qa-card">
          <h2>판 · 사람</h2>
          <table className="qa-mini">
            <thead>
              <tr>
                <th />
                <th>오늘</th>
                <th>어제</th>
                <th>7일</th>
              </tr>
            </thead>
            <tbody>
              {(
                [
                  ['방문', 'visits'],
                  ['가입', 'signups'],
                  ['같이', 'together'],
                  ['혼자', 'solo'],
                ] as const
              ).map(([l, key]) => (
                <tr key={key}>
                  <th>{l}</th>
                  <td>{x ? n(x.today[key]) : '-'}</td>
                  <td>{x ? n(x.yesterday[key]) : '-'}</td>
                  <td>{x ? n(x.week[key]) : '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="qa-line dim qa-ell">7일 {kinds(x?.week.kinds)}</p>
        </A>
        <A to="/ops/server" className="card qa-card">
          <h2>서버</h2>
          <p className="qa-line">
            {s.data ? (s.data.healthy ? <b className="ok-text">응답 함</b> : <b className="bad">응답 없음</b>) : '-'} <span className="dim">켜진 지 {up(st?.uptimeSec)}</span>
          </p>
          <p className="qa-line qa-ell">
            버전 <b className="mono">{st?.release ?? '-'}</b> <span className="dim">{st?.releaseAt ? when(st.releaseAt) : ''}</span>
          </p>
          <p className="qa-line">
            메모리 <b>{st?.memTotal ? `${Math.round(((st.memUsed ?? 0) / st.memTotal) * 100)}%` : '-'}</b> · 디스크 <b>{st?.diskTotal ? `${Math.round(((st.diskUsed ?? 0) / st.diskTotal) * 100)}%` : '-'}</b>
          </p>
          <p className="qa-line">
            자동 재시작 <b>{st?.autoRestarts ?? '-'}</b>
            {st?.rebootRequired ? <span className="bad"> · 재부팅 대기</span> : null}
          </p>
        </A>
        <A to="/ops/backups" className="card qa-card">
          <h2>백업</h2>
          <p className="qa-line">
            마지막 <b>{s.data?.lastBackup ? ago(s.data.lastBackup.at) : '-'}</b> <span className="dim">{s.data?.lastBackup ? bytes(s.data.lastBackup.bytes) : ''}</span>
          </p>
          <p className="qa-line qa-ell">
            바깥(R2) {st?.offsite ? st.offsite.ok ? <b className="ok-text">올림 됨</b> : <b className="bad">실패</b> : '-'} <span className="dim">{st?.offsite?.at ? ago(st.offsite.at) : ''}</span>
          </p>
        </A>
        <A to="/reports" className="card qa-card">
          <h2>처리 안 된 제보</h2>
          <p className="qa-big">
            <b className={x && x.reports > 0 ? 'bad' : undefined}>{x ? n(x.reports) : '-'}</b>
            <small>건</small>
          </p>
        </A>
        <A to="/desktop" className="card qa-card">
          <h2>데스크탑</h2>
          <p className="qa-line">{k.data ? k.data.on ? <b className="ok-text">켜짐</b> : <b className="dim">꺼짐</b> : '-'} <span className="dim">{k.data?.ageSec != null ? `알림 ${k.data.ageSec}초 전` : '알림 없음'}</span></p>
          <p className="qa-line qa-ell">
            도는 창 <b>{(k.data?.status?.windows ?? []).filter((w) => w.alive).map((w) => w.name).join(' · ') || '없음'}</b>
          </p>
        </A>
      </div>
      {(d.error || s.error) && <p className="qa-result bad">{d.error ?? s.error}</p>}
    </Page>
  );
}
