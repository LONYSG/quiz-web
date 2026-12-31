// ★★★ R147 2부 2-4 · 2-5 — 운영: 공지 · 방 · 서버 · 백업 · 로그(탭 다섯 — 고를 것 5 = 탭 줄)
import { Fragment, useState } from 'react';
import { ApiError, ago, bytes, get, n, post, when } from '../api.js';
import { Ask, Page, Result, Row, Sec, Seg, Sheet, State, Table, go, useIsMobile, usePoll } from '../ui.js';
import { KIND } from './Dashboard.js';
import { BotSettings } from './BotSettings.js';
import { DrawSoloSettings } from './DrawSoloSettings.js';

const TABS: [string, string][] = [
  ['notice', '공지'],
  ['rooms', '방'],
  ['bot', '도담'],
  ['drawsolo', '그림왕'],
  ['server', '서버'],
  ['backups', '백업'],
  ['logs', '로그'],
];

// ★ R148 — 메뉴에 다섯이 따로 있으므로(서버는 휴대폰 아래 탭) 쪽 안의 탭 줄을 뺐다 — 제목만
export function Ops({ tab }: { tab: string }) {
  const t = TABS.some(([k]) => k === tab) ? tab : 'server';
  const title = TABS.find(([k]) => k === t)?.[1] ?? '운영';
  return (
    <Page title={title}>
      {t === 'notice' && <Notice />}
      {t === 'rooms' && <Rooms />}
      {t === 'bot' && <BotSettings />}
      {t === 'drawsolo' && <DrawSoloSettings />}
      {t === 'server' && <Server />}
      {t === 'backups' && <Backups />}
      {t === 'logs' && <Logs />}
    </Page>
  );
}

type Msg = { ok: boolean; text: string } | null;
const useAct = (after?: () => void) => {
  const [msg, setMsg] = useState<Msg>(null);
  const run = async (url: string, body: unknown = {}) => {
    try {
      const r = await post<{ message?: string }>(url, body);
      setMsg({ ok: true, text: r.message ?? '했어요' });
      after?.();
      return true;
    } catch (e) {
      setMsg({ ok: false, text: (e as ApiError).message });
      return false;
    }
  };
  return { msg, run, setMsg };
};

function Notice() {
  const d = usePoll(
    () =>
      get<{
        rows: {
          id: string;
          text: string;
          starts_at: string;
          ends_at: string;
          active: boolean;
        }[];
        current: { text: string; ends_at: string } | null;
      }>('/api/notice'),
    30_000,
  );
  const [text, setText] = useState('');
  const [min, setMin] = useState('30');
  const [custom, setCustom] = useState('');
  const [ask, setAsk] = useState<null | 'on' | 'off'>(null);
  const a = useAct(d.reload);
  const minutes = min === 'custom' ? Number(custom) : Number(min);
  return (
    <div className="qa-detail">
      <section className="qa-sec">
        <div className="qa-sec-head">
          <h2>점검 공지</h2>
        </div>
        <div className="qa-box pad">
          <p className="qa-sub dim">게임 화면 아래 토스트(지금 알림과 같은 부품)로 · 들어올 때 한 번 + 켜는 순간 모두에게 · [닫기] 하면 그 공지는 다시 안 떠요</p>
          {d.data?.current ? (
            <p className="qa-line">
              지금 켜짐: <b>{d.data.current.text}</b> <span className="dim">~{when(d.data.current.ends_at)}</span>{' '}
              <button type="button" className="ghost tiny" onClick={() => setAsk('off')}>
                끄기
              </button>
            </p>
          ) : (
            <p className="qa-line dim">켜진 공지 없음</p>
          )}
          <label className="qa-field">
            <span>공지 글(80자까지)</span>
            <input value={text} maxLength={80} onChange={(e) => setText(e.target.value)} placeholder="예: 10분 뒤 서버 점검으로 잠깐 끊겨요" data-qa-notice-text />
          </label>
          <div className="qa-row">
            <span className="qa-label">보일 시간</span>
            <div className="seg">
              {[
                ['10', '10분'],
                ['30', '30분'],
                ['60', '60분'],
                ['custom', '직접'],
              ].map(([v, l]) => (
                <button key={v} type="button" className={min === v ? 'seg-btn active' : 'seg-btn'} onClick={() => setMin(v!)}>
                  {l}
                </button>
              ))}
            </div>
            {min === 'custom' && (
              <input className="qa-num" inputMode="numeric" value={custom} onChange={(e) => setCustom(e.target.value.replace(/\D/g, ''))} aria-label="분" />
            )}
          </div>
          <button type="button" className="primary" disabled={!text.trim() || !minutes} onClick={() => setAsk('on')} data-qa-notice-on>
            공지 켜기
          </button>
          <Result msg={a.msg} />
          <h3>지난 공지</h3>
          <ul className="qa-list">
            {(d.data?.rows ?? []).map((r) => (
              <li key={r.id} className="qa-ell">
                {when(r.starts_at)} ~ {when(r.ends_at).slice(11)} {r.active ? <b>켜짐</b> : <span className="dim">꺼짐</span>} {r.text}
              </li>
            ))}
          </ul>
        </div>
      </section>
      {ask === 'on' && (
        <Ask
          title={`공지를 ${minutes}분 켤까요?`}
          note={
            <span className="qa-preview" aria-label="게임 화면에서 보이는 모습">
              <span className="toast">
                <span className="toast-body">
                  <span className="toast-message">{text}</span>
                </span>
                <span className="ghost tiny qa-fake-btn">닫기</span>
              </span>
            </span>
          }
          label="켜기"
          onOk={() => {
            setAsk(null);
            void a.run('/api/notice', { text, minutes }).then((ok) => ok && setText(''));
          }}
          onCancel={() => setAsk(null)}
        />
      )}
      {ask === 'off' && (
        <Ask
          title="공지를 끌까요?"
          label="끄기"
          onOk={() => {
            setAsk(null);
            void a.run('/api/notice/off');
          }}
          onCancel={() => setAsk(null)}
        />
      )}
    </div>
  );
}

interface Room {
  code: string;
  kind: string;
  state: string;
  questionIndex: number | null;
  players: number;
  bot?: boolean;
  maxPlayers: number;
  host: string | null;
  createdAt: number;
  locked: boolean;
  people: { accountId: string; nickname: string; connected: boolean }[];
}
const STATE: Record<string, string> = {
  LOBBY: '대기',
  COUNTDOWN: '시작 직전',
  QUESTION_ACTIVE: '판 중',
  QUESTION_RESOLVED: '판 중',
  GAME_RESULT: '결과',
  PAUSED: '멈춤',
  LIAR: '판 중',
  DRAW: '판 중',
  MINIGAME: '판 중',
};
function Rooms() {
  const d = usePoll(() => get<{ rooms: Room[]; online: number; soloActive: number }>('/api/rooms'), 30_000);
  const [open, setOpen] = useState<string | null>(null);
  const [ask, setAsk] = useState<Room | null>(null);
  const a = useAct(d.reload);
  const rooms = d.data?.rooms ?? [];
  const cur = rooms.find((r) => r.code === open);
  return (
    <div className="qa-split">
      <p className="qa-sub dim">
        열린 방 {rooms.length} · 접속 {n(d.data?.online)} · 혼자 하기 중 {n(d.data?.soloActive)} · 30초마다 새로
      </p>
      {d.error && <p className="qa-result bad">{d.error}</p>}
      <Result msg={a.msg} />
      <Table
        head={['코드', '종류', '상태', '사람', '방장', '만든 지', '잠금', '']}
        rows={rooms.map((r) => [
          <span className="mono">{r.code}</span>,
          KIND[r.kind] ?? r.kind,
          `${STATE[r.state] ?? r.state}${r.questionIndex ? ` ${r.questionIndex}번째` : ''}`,
          `${r.players} / ${r.maxPlayers}${r.bot ? ' +AI' : ''}`,
          <span className="qa-ell">{r.host ?? '-'}</span>,
          ago(new Date(r.createdAt).toISOString()),
          r.locked ? '잠김' : '-',
          <button
            type="button"
            className="ghost tiny qa-danger"
            onClick={(e) => {
              e.stopPropagation();
              setAsk(r);
            }}
            data-qa-close-room={r.code}
          >
            닫기
          </button>,
        ])}
        onRow={(i) => setOpen(rooms[i]!.code === open ? null : rooms[i]!.code)}
        empty={d.loading ? '불러오는 중…' : '열린 방이 없어요'}
      />
      {cur && (
        <section className="qa-box pad">
          <h3>
            방 <span className="mono">{cur.code}</span> 사람
          </h3>
          <ul className="qa-list">
            {cur.people.map((p) => (
              <li key={p.accountId}>
                <a
                  href={`/accounts/${p.accountId}`}
                  onClick={(e) => {
                    e.preventDefault();
                    go(`/accounts/${p.accountId}`);
                  }}
                >
                  {p.nickname}
                </a>{' '}
                {p.connected ? <span className="dim">접속 중</span> : <span className="bad">끊김</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
      {ask && (
        <Ask
          title={`방 ${ask.code} 을(를) 닫을까요?`}
          note={`안에 ${ask.players}명 — "운영자가 방을 닫았어요" 한 줄을 보고 로비로 가요${ask.state !== 'LOBBY' ? ' · 판 중이면 그 판은 끝난 것으로 기록' : ''}`}
          label="방 닫기"
          tone="danger"
          onOk={() => {
            const c = ask.code;
            setAsk(null);
            void a.run(`/api/rooms/${encodeURIComponent(c)}/close`);
          }}
          onCancel={() => setAsk(null)}
        />
      )}
    </div>
  );
}

interface Srv {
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
    services?: Record<string, string>;
  } | null;
  healthy: boolean;
  live: { online: number; rooms: number; soloActive: number } | null;
  restartPlan: { at: string; minutes: number } | null;
  deployPlan?: {
    plan: { due: string; sha: string; state: string; noticeMissing: boolean } | null;
    last: { due: string; sha: string; result: string; reason: string | null; cutSec: number | null; rolledBack: boolean } | null;
  };
}
const PLAN_KO: Record<string, string> = { set: '예약됨', announced: '공지 중', preparing: '조립하는 중', ready: '조립 끝', running: '올리는 중' };
const PLAN_END_KO: Record<string, string> = { done: '성공', cancelled: '취소', failed: '실패' };
function Server() {
  const d = usePoll(() => get<Srv>('/api/server'), 30_000);
  const [ask, setAsk] = useState(false);
  const [after, setAfter] = useState('0');
  const [wait, setWait] = useState(false);
  // ★ R151 A — 휴대폰: "다시 켜기" 칸(언제 묶음 단추 + 단추)을 게임 서버 칸 끝 한 줄 "게임 서버 다시 켜기 ›"로 → 누르면 아래 창(R150 B-4 거르기와 같은 Sheet)
  //   줄 오른쪽 값 = 지금 상태(예약 "공지 후 5분 · hh:mm" · 기다리는 중) · 없으면 비움 · 예약 취소도 창 안으로 · PC · 아이패드 가로는 그대로(기능 · API · 확인 물음 · 권한 같음)
  const mobile = useIsMobile();
  const [sheet, setSheet] = useState(false);
  const [svcSheet, setSvcSheet] = useState(false);
  const a = useAct(d.reload);
  const live = d.data?.live;
  const busy = live ? live.online + live.rooms + live.soloActive : 0;
  const st = d.data?.status;
  const plan = d.data?.restartPlan;
  const svc = st?.services && Object.keys(st.services).length > 0 ? st.services : null;
  const svcN = svc ? Object.keys(svc).length : 0;
  const svcDown = svc ? Object.entries(svc).filter(([, v]) => v !== 'active') : [];
  // ★★★ R153 C-2 (R152 gpt 사진 검수 4 — 요약은 "2개 안 켜짐"인데 창 안은 deactivating 같은 영어 낱말만) — 영어 낱말 앞에 한국어 한 낱말(PC · 휴대폰 같은 글 · 점 색 그대로)
  const svcWord = (v: string) => (SVC_KO[v] ? `${SVC_KO[v]} · ${v}` : v);
  const restart = async () => {
    setAsk(false);
    const ok = await a.run('/api/server/restart', {
      confirmText: '다시 켜기',
      afterMinutes: Number(after),
    });
    if (!ok || Number(after) > 0) return;
    setWait(true);
    for (let i = 0; i < 60; i += 1) {
      await new Promise((r) => setTimeout(r, 2000));
      const h = await get<{ healthy: boolean }>('/api/server/health').catch(() => ({ healthy: false }));
      if (h.healthy && i > 1) {
        a.setMsg({ ok: true, text: `다시 켜졌어요(${(i + 1) * 2}초)` });
        break;
      }
      if (i === 59)
        a.setMsg({
          ok: false,
          text: '2분이 지나도 답이 없어요 — 로그를 봐 주세요',
        });
    }
    setWait(false);
    d.reload();
  };
  // 휴대폰 창 안에서는 시각만(hh:mm — 예약은 2시간 안) · 날짜까지 쓰면 폴드 접은(344) 에서 [예약 취소]가 줄 끝에서 잘렸다(R151 사진)
  const planRow = plan && (
    <Row k="다시 켜기 예약">
      <b>{mobile ? when(plan.at).slice(11) : when(plan.at)}</b>{' '}
      <button type="button" className="ghost tiny" onClick={() => void a.run('/api/server/restart/cancel')}>
        예약 취소
      </button>
    </Row>
  );
  // ★★★ R175 — 새벽 자동 업데이트: 걸린 예약 · 지난 결과(둘 다 없으면 줄 없음 · 휴대폰은 [다시 켜기] 아래 상자로 — 첫 화면에서 밀지 않게)
  const dp = d.data?.deployPlan;
  const deployRows = dp && (
    <>
      {dp.plan && (
        <Row k="업데이트 예약" wrap>
          <b>{when(dp.plan.due)}</b> <span className="mono">{dp.plan.sha}</span> <span className="qa-nobr">{PLAN_KO[dp.plan.state] ?? dp.plan.state}</span>
          {dp.plan.noticeMissing && <b className="bad qa-nobr"> 공지가 안 떴어요</b>}
        </Row>
      )}
      {dp.last && (
        <Row k="지난 업데이트" wrap>
          <b className={dp.last.result === 'failed' ? 'bad' : undefined}>{PLAN_END_KO[dp.last.result] ?? dp.last.result}</b> <span className="qa-nobr">{when(dp.last.due)}</span>
          {dp.last.cutSec !== null && <span className="qa-nobr"> · 끊김 {dp.last.cutSec}초</span>}
          {dp.last.rolledBack && <span className="qa-nobr"> · 되돌림</span>}
          {dp.last.reason && <span className="dim"> {dp.last.reason}</span>}
        </Row>
      )}
    </>
  );
  const restartBox = (
    <>
      <div className="qa-row">
        <span className="qa-label">언제</span>
        {/* ★ R152 D-1 — 폴드 접은(344)에서 넷이 3 + 1 로 감겼다 → 한 줄에 안 들어가면 2 × 2(Seg) */}
        <Seg label="언제">
          {[
            ['0', '지금'],
            ['5', '공지 후 5분'],
            ['10', '공지 후 10분'],
            ['30', '공지 후 30분'],
          ].map(([v, l]) => (
            <button key={v} type="button" className={after === v ? 'seg-btn active' : 'seg-btn'} onClick={() => setAfter(v!)}>
              {l}
            </button>
          ))}
        </Seg>
      </div>
      <button type="button" className="primary tone-danger" disabled={wait} onClick={() => setAsk(true)} data-qa-restart>
        {wait ? '다시 켜지길 기다리는 중…' : '게임 서버 다시 켜기'}
      </button>
      <Result msg={a.msg} />
    </>
  );
  const rowVal = wait ? '다시 켜지길 기다리는 중…' : plan ? `공지 후 ${plan.minutes}분 · ${when(plan.at).slice(11)}` : '';
  // ★ R152 D-2 — 실제로 올 수 있는 가장 긴 값(tmp/r152/admin-before server-real): 버전(git 8자 + 날짜) · 지금(세 자리 수 셋)은 안 잘림 → 그대로(가짜 값에서만 잘림) ·
  //   서비스(둘 deactivating)는 모든 크기에서 잘림 → PC 두 줄까지 · 휴대폰 한 줄 + 창
  // ★ R149 B-1 (R148 gpt 사진 검수 2) — 한 문단처럼 이어진 글 → 항목 ↔ 값 줄(다른 칸과 같은 Row 꼴) · 다시 켜기는 옆 칸(기능 · API 그대로)
  return (
    <div className="qa-detail">
      <Sec title="게임 서버" id="game">
        <Row k="응답">{d.data ? d.data.healthy ? <State k="running">응답 함</State> : <State k="off">응답 없음</State> : '-'}</Row>
        <Row k="버전">
          <b className="mono">{st?.release ?? '-'}</b> <span className="dim">{st?.releaseAt ? when(st.releaseAt) : ''}</span>
        </Row>
        <Row k="지금">
          접속 <b>{n(live?.online)}</b> · 방 <b>{n(live?.rooms)}</b> · 혼자 하기 <b>{n(live?.soloActive)}</b>
        </Row>
        <Row k="메모리">{st?.memTotal ? `${bytes(st.memUsed ?? 0)} / ${bytes(st.memTotal)}` : '-'}</Row>
        <Row k="디스크">{st?.diskTotal ? `${bytes(st.diskUsed ?? 0)} / ${bytes(st.diskTotal)}` : '-'}</Row>
        <Row k="자동 재시작">{st?.autoRestarts ?? '-'}</Row>
        {/* 서비스는 한 줄(R149 gpt 사진 검수 — 한 줄씩이면 휴대폰 첫 화면에서 [다시 켜기]가 밀려났다): 모두 active 면 그 낱말 + 개수 · 아니면 안 켜진 것만 이름과 상태
            ★ R152 D-2 — PC · 아이패드 가로: 두 줄까지(wrap) · 휴대폰: 아래 "한 줄 + 창" 상자로(실제로 올 수 있는 가장 긴 줄은 휴대폰에서 세 줄 — 두 줄로도 잘리고 SE 첫 화면에서 [다시 켜기] 줄을 14px 밀어냈다) */}
        {svc && !mobile && (
          <Row k="서비스" wrap>
            {svcDown.length === 0 ? (
              <>
                <State k="running">{svcWord('active')}</State> <span className="dim">· {svcN}개</span>
              </>
            ) : (
              <>
                {/* 두 줄로 갈 때 서비스 하나(이름 + 상태)와 "· 나머지 active" 는 한 덩어리로(R152 gpt 사진 검수 — active 만 다음 줄에 남았다) */}
                {/* 덩어리 사이 빈칸은 덩어리 밖에(안에 두면 줄을 바꿀 자리가 없어 한 줄 … 이 된다) */}
                {svcDown.map(([k, v]) => (
                  <Fragment key={k}>
                    <b className="bad qa-nobr">
                      {k} {svcWord(v)}
                    </b>{' '}
                  </Fragment>
                ))}
                <span className="dim qa-nobr">· 나머지 {svcWord('active')}</span>
              </>
            )}
          </Row>
        )}
        {!mobile && deployRows}
        {!mobile && planRow}
      </Sec>
      {/* 따로 상자(거르기 줄과 같은 꼴) — 게임 서버 칸 안에 넣으면 › 때문에 값 세로선이 어긋난다(정렬 A2 14.7px · tmp/r151/a.md) */}
      {/* ★ R152 D-2 — 휴대폰 서비스 줄도 이 상자로(› 줄끼리 — 값 세로선 같음): 요약 한 줄(모두 active · 개수 / 안 켜진 수) → 누르면 서비스마다 한 줄씩 창 */}
      {mobile && (
        <div className="qa-box">
          {svc && (
            <Row k="서비스" onClick={() => setSvcSheet(true)} chev qa="services">
              {svcDown.length === 0 ? (
                <>
                  <State k="running">{svcWord('active')}</State> <span className="dim">· {svcN}개</span>
                </>
              ) : (
                <State k="off">{svcDown.length}개 안 켜짐</State>
              )}
            </Row>
          )}
          <Row k="게임 서버 다시 켜기" onClick={() => setSheet(true)} chev qa="restart">
            {rowVal}
          </Row>
        </div>
      )}
      {mobile && (dp?.plan || dp?.last) && <div className="qa-box">{deployRows}</div>}
      {!mobile && (
        <section className="qa-sec">
          <div className="qa-sec-head">
            <h2>다시 켜기</h2>
          </div>
          <div className="qa-box pad">{restartBox}</div>
        </section>
      )}
      {mobile && svcSheet && svc && (
        <Sheet title="서비스" onClose={() => setSvcSheet(false)} kind="services">
          <div className="qa-box">
            {Object.entries(svc).map(([k, v]) => (
              <Row key={k} k={k}>
                <State k={v === 'active' ? 'running' : 'off'}>{svcWord(v)}</State>
              </Row>
            ))}
          </div>
        </Sheet>
      )}
      {mobile && sheet && (
        <Sheet title="게임 서버 다시 켜기" onClose={() => setSheet(false)} kind="restart">
          {planRow && <div className="qa-box">{planRow}</div>}
          {restartBox}
        </Sheet>
      )}
      {ask && (
        <Ask
          title={Number(after) ? `공지를 켜고 ${after}분 뒤 다시 켤까요?` : '게임 서버를 지금 다시 켤까요?'}
          tone="danger"
          note={`지금 접속 ${n(live?.online)} · 열린 방 ${n(live?.rooms)} · 혼자 하기 ${n(live?.soloActive)} — 판 중인 사람은 끊겨요`}
          typeToConfirm={busy > 0 ? '다시 켜기' : null}
          label={Number(after) ? '예약' : '다시 켜기'}
          onOk={() => void restart()}
          onCancel={() => setAsk(false)}
        />
      )}
    </div>
  );
}

// ★★★ R153 C-2 — systemd 상태 낱말 → 한국어 한 낱말(그 밖의 낱말은 영어 그대로)
const SVC_KO: Record<string, string> = {
  active: '켜짐',
  inactive: '꺼짐',
  failed: '실패',
  activating: '켜는 중',
  deactivating: '끄는 중',
};

const BK: Record<string, string> = {
  daily: '매일',
  deploy: '배포 전',
  admin: '손으로',
  other: '그 밖',
};
function Backups() {
  const d = usePoll(
    () =>
      get<{
        rows: { file: string; at: string; bytes: number; kind: string }[];
        running: boolean;
        offsite: { ok: boolean; at?: string; text?: string } | null;
      }>('/api/backups'),
    15_000,
  );
  const [ask, setAsk] = useState(false);
  const a = useAct(d.reload);
  return (
    <div className="qa-split">
      <p className="qa-sub dim">
        내려받기는 없어요(DB 통째가 웹으로 나가지 않게) · 바깥(R2){' '}
        {d.data?.offsite ? (d.data.offsite.ok ? `올림 됨 ${d.data.offsite.at ? ago(d.data.offsite.at) : ''}` : `실패 ${d.data.offsite.text ?? ''}`) : '-'}
      </p>
      <div className="qa-actions">
        <button type="button" className="primary tiny" disabled={d.data?.running} onClick={() => setAsk(true)} data-qa-backup-now>
          {d.data?.running ? '백업 뜨는 중…' : '지금 백업 뜨기'}
        </button>
      </div>
      <Result msg={a.msg} />
      <Table
        head={['언제', '크기', '종류', '파일']}
        rows={(d.data?.rows ?? []).map((b) => [when(b.at), bytes(b.bytes), BK[b.kind] ?? b.kind, <span className="mono qa-ell">{b.file}</span>])}
        empty={d.loading ? '불러오는 중…' : '백업이 없어요'}
      />
      {ask && (
        <Ask
          title="지금 백업을 뜰까요?"
          note="몇 초 ~ 몇 분 걸려요 · 끝나면 목록에 줄이 늘어요"
          label="백업 뜨기"
          onOk={() => {
            setAsk(false);
            void a.run('/api/backups/now');
          }}
          onCancel={() => setAsk(false)}
        />
      )}
    </div>
  );
}

function Logs() {
  const [which, setWhich] = useState('game');
  const [errors, setErrors] = useState(false);
  const [q, setQ] = useState('');
  const [auto, setAuto] = useState(true);
  const d = usePoll(
    () => get<{ ok: boolean; lines: string[]; err: string | null }>(`/api/logs/${which}?errors=${errors ? '1' : ''}&q=${encodeURIComponent(q)}`),
    auto ? 30_000 : 0,
    [which, errors, q, auto],
  );
  return (
    <div className="qa-split">
      <div className="qa-filters">
        <div className="seg">
          {[
            ['game', '게임 서버'],
            ['tunnel', '터널'],
            ['admin', '관리'],
          ].map(([v, l]) => (
            <button key={v} type="button" className={which === v ? 'seg-btn active' : 'seg-btn'} onClick={() => setWhich(v!)}>
              {l}
            </button>
          ))}
        </div>
        <label className="qa-check">
          <input type="checkbox" checked={errors} onChange={(e) => setErrors(e.target.checked)} /> 오류만
        </label>
        <label className="qa-check">
          <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /> 30초마다
        </label>
        <input placeholder="글 찾기" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {d.data?.err && <p className="qa-result bad">{d.data.err}</p>}
      <pre className="qa-log" data-qa-log>
        {(d.data?.lines ?? []).join('\n') || (d.loading ? '불러오는 중…' : '줄이 없어요')}
      </pre>
    </div>
  );
}
