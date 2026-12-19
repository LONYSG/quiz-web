// ★★★ R147 2부 2-2 · ★ R148 1부 A — 대시보드(서비스 한눈에 · 30초마다 새로(보일 때만) · 줄을 누르면 그 화면으로)
//   운영판 꼴: 칸 여섯(지금 · 판·사람 · 서버 · 백업 · 제보 · 데스크탑)을 카드 대신 줄로 — 넓은 화면에서도 상자는 내용 높이만(빈 카드 없음)
//   휴대폰 = 칸 제목을 줄 이름으로 접어 한 화면(아이폰 SE 360×600)에 다(docs/32 — 스크롤 없이)
import { get, n, ago, when, bytes } from '../api.js';
import { Page, Row, Sec, State, useIsMobile, usePoll } from '../ui.js';

interface Period {
  visits: number;
  signups: number;
  together: number;
  solo: number;
  kinds: Record<string, number> | null;
  /** ★★★ R162 — 새 손님 · 그중 가입으로 바뀐 수 · 지운 손님(30일 안 옴) */
  guests?: number;
  converted?: number;
  swept?: number;
}
interface Dash {
  live: {
    online: number;
    rooms: number;
    roomKinds: Record<string, number>;
    soloActive: number;
  } | null;
  today: Period;
  yesterday: Period;
  week: Period;
  reports: number;
}
interface Server {
  status: {
    uptimeSec?: number;
    release?: string;
    releaseAt?: string;
    memUsed?: number;
    memTotal?: number;
    diskUsed?: number;
    diskTotal?: number;
    rebootRequired?: boolean;
    autoRestarts?: number;
    offsite?: { ok: boolean; at?: string; text?: string };
  } | null;
  healthy: boolean;
  lastBackup: { at: string; bytes: number } | null;
}
interface DeskState {
  on: boolean;
  ageSec: number | null;
  status: { windows?: { name: string; alive: boolean }[] } | null;
}

export const KIND: Record<string, string> = {
  quiz: '퀴즈',
  minigame: '미니게임',
  liar: '라이어',
  draw: '캐치',
  song: '노래',
};
const kinds = (k: Record<string, number> | null | undefined) =>
  Object.entries(k ?? {})
    .map(([a, b]) => `${KIND[a] ?? a} ${b}`)
    .join(' ') || '-';
export const up = (s?: number) =>
  s === undefined ? '-' : s > 86400 ? `${Math.floor(s / 86400)}일 ${Math.floor((s % 86400) / 3600)}시간` : `${Math.floor(s / 3600)}시간 ${Math.floor((s % 3600) / 60)}분`;
const pct = (a?: number, b?: number) => (b ? `${Math.round(((a ?? 0) / b) * 100)}%` : '-');
const WL: Record<string, string> = {
  Main: 'MAIN',
  Gen: 'GEN',
  Verify: 'VERIFY',
  Design: '설계',
  Video: '영상',
};

export function Dashboard() {
  const d = usePoll(() => get<Dash>('/api/dashboard'), 30_000);
  const s = usePoll(() => get<Server>('/api/server'), 30_000);
  const k = usePoll(() => get<DeskState>('/api/desktop'), 30_000);
  const x = d.data;
  const st = s.data?.status;
  // 휴대폰 = 한 화면(아이폰 SE 360×600 — 머리 줄 · 요약 띠 · 아래 탭을 뺀 454px)에 다: 같은 값을 줄을 합쳐 보인다
  const m = useIsMobile();
  return (
    <Page title="대시보드" sub="30초마다 새로 · 숫자는 예외 · bot 딱지 계정을 뺀 값">
      <div className="qa-grid-auto qa-dash" data-qa-dash>
        <Sec title="지금" id="now">
          <Row k="접속" to="/ops/rooms">
            <b>{x?.live ? n(x.live.online) : '-'}</b> <span className="dim">· 혼자 하기 중 {x?.live ? n(x.live.soloActive) : '-'}</span>
            {m && (
              <>
                {' '}
                · 방 <b>{x?.live ? n(x.live.rooms) : '-'}</b>
              </>
            )}
          </Row>
          {!m && (
            <Row k="방" to="/ops/rooms">
              <b>{x?.live ? n(x.live.rooms) : '-'}</b> <span className="dim">{kinds(x?.live?.roomKinds)}</span>
            </Row>
          )}
          {d.data && !x?.live && (
            <Row k="게임">
              <State k="off">답하지 않음</State>
            </Row>
          )}
        </Sec>
        <Sec title="판 · 사람" id="people">
          <table className="qa-mini" data-qa-mini>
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
          {/* ★★★ R162 — 손님 한 줄(가입 유도가 통하는지 — 찬종이 본다): 오늘 · 7일 새 손님 → 가입 · 바뀜 비율 · 지운 손님 */}
          <Row k="손님" to="/accounts">
            <span data-qa-guests>{x ? guestLine(x.today, x.week) : '-'}</span>
          </Row>
          {!m && (
            <Row k="7일 종류" to="/stats">
              <span className="dim">{kinds(x?.week.kinds)}</span>
            </Row>
          )}
        </Sec>
        <Sec title="서버" id="server">
          <Row k="응답" to="/ops/server">
            {s.data ? s.data.healthy ? <State k="running">응답 함</State> : <State k="off">응답 없음</State> : '-'}{' '}
            <span className="dim">· 켜진 지 {up(st?.uptimeSec)}</span>
          </Row>
          {!m && (
            <Row k="버전" to="/ops/server">
              <b className="mono">{st?.release ?? '-'}</b> <span className="dim">{st?.releaseAt ? when(st.releaseAt) : ''}</span>
            </Row>
          )}
          <Row k="자원" to="/ops/server">
            메모리 <b>{pct(st?.memUsed, st?.memTotal)}</b> · 디스크 <b>{pct(st?.diskUsed, st?.diskTotal)}</b> · 재시작 <b>{st?.autoRestarts ?? '-'}</b>
            {st?.rebootRequired ? <span className="bad"> · 재부팅 대기</span> : null}
          </Row>
        </Sec>
        <Sec title="백업" id="backup">
          <Row k={m ? '백업' : '마지막'} to="/ops/backups">
            <b>{s.data?.lastBackup ? ago(s.data.lastBackup.at) : '-'}</b> <span className="dim">{s.data?.lastBackup ? bytes(s.data.lastBackup.bytes) : ''}</span>
            {m && st?.offsite ? <span className="dim"> · R2 {st.offsite.ok ? '올림 됨' : '실패'}</span> : null}
          </Row>
          {!m && (
            <Row k="바깥(R2)" to="/ops/backups">
              {st?.offsite ? st.offsite.ok ? <State k="running">올림 됨</State> : <State k="off">실패</State> : '-'}{' '}
              <span className="dim">{st?.offsite?.at ? ago(st.offsite.at) : ''}</span>
            </Row>
          )}
        </Sec>
        <Sec title="제보 · 데스크탑" id="etc">
          <Row k="처리 안 된 제보" to="/reports">
            <b className={x && x.reports > 0 ? 'bad' : undefined}>{x ? `${n(x.reports)}건` : '-'}</b>
          </Row>
          <Row k="데스크탑" to="/">
            {k.data ? k.data.on ? <State k="running">켜짐</State> : <State k="off">꺼짐</State> : '-'}{' '}
            <span className="dim">
              ·{' '}
              {(k.data?.status?.windows ?? [])
                .filter((w) => w.alive)
                .map((w) => WL[w.name] ?? w.name)
                .join(' · ') || '도는 창 없음'}
            </span>
          </Row>
        </Sec>
      </div>
      {(d.error || s.error) && <p className="qa-result bad">{d.error ?? s.error}</p>}
    </Page>
  );
}

/** ★★★ R162 — "오늘 3 → 가입 1 · 7일 20 → 가입 5 (25%) · 지움 0" */
export function guestLine(t: Period, w: Period): string {
  const pct = (p: Period) => ((p.guests ?? 0) > 0 ? ` (${Math.round(((p.converted ?? 0) * 100) / (p.guests ?? 1))}%)` : '');
  return `오늘 ${n(t.guests ?? 0)} → 가입 ${n(t.converted ?? 0)} · 7일 ${n(w.guests ?? 0)} → 가입 ${n(w.converted ?? 0)}${pct(w)} · 지움 ${n(w.swept ?? 0)}`;
}
