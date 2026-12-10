// =============================================================================
// ★ R148 1부 D — 알림: 관리 페이지 자체 알림 목록(안 읽은 것 굵게 · 모두 읽음) + 웹 푸시 설정
//   [이 기기 알림 켜기] → 권한 → 구독 저장(기기 이름) · 기기별 끄기 · 종류별 켜고 끄기 알약 · 조용한 시간 하나 · [시험 알림]
//   아이폰은 "홈 화면에 추가"한 뒤에만 알림이 된다(사파리 규칙) — 그 안내 한 줄
// =============================================================================
import { useEffect, useState } from 'react';
import { ApiError, get, post, when } from '../api.js';
import { A, Empty, Page, Result, Sec, State, usePoll } from '../ui.js';

interface AlertRow {
  id: string;
  at: string;
  kind: string;
  text: string;
  url: string;
  pushed: number;
  read_at: string | null;
}
interface Settings {
  kinds: Record<string, boolean>;
  quiet: { on: boolean; from: string; to: string };
}
interface PushInfo {
  publicKey: string | null;
  subs: {
    id: string;
    device: string;
    created_at: string;
    last_ok_at: string | null;
    fail_count: number;
    host: string;
    endpointTail: string;
  }[];
  settings: Settings;
  kinds: { k: string; label: string }[];
}
const KIND_WORD: Record<string, [string, string]> = {
  end: ['ended', '판 끝'],
  gone: ['off', '창 꺼짐'],
  limit: ['limit', '한도'],
  unlimit: ['running', '한도 풀림'],
  silent: ['off', '소식 없음'],
  server: ['off', '서버'],
  serverup: ['running', '서버'],
  test: ['waiting', '시험'],
};

const b64ToU8 = (s: string): Uint8Array => {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
};
const guessDevice = (): string => {
  const ua = navigator.userAgent;
  const os = /iPhone/.test(ua)
    ? '아이폰'
    : /iPad/.test(ua)
      ? '아이패드'
      : /Android/.test(ua)
        ? /Mobile/.test(ua)
          ? '안드로이드 폰'
          : '안드로이드 태블릿'
        : /Windows/.test(ua)
          ? 'PC'
          : /Mac/.test(ua)
            ? '맥'
            : '기기';
  const br = /SamsungBrowser/.test(ua)
    ? '삼성 인터넷'
    : /Edg\//.test(ua)
      ? '엣지'
      : /Chrome\//.test(ua)
        ? '크롬'
        : /Firefox\//.test(ua)
          ? '파이어폭스'
          : /Safari\//.test(ua)
            ? '사파리'
            : '';
  return `${os} ${br}`.trim().slice(0, 40);
};

export function Alerts({ onChange }: { onChange?: () => void }) {
  const a = usePoll(() => get<{ rows: AlertRow[] }>('/api/alerts'), 30_000);
  const unread = (a.data?.rows ?? []).filter((r) => !r.read_at).length;
  const readAll = async () => {
    await post('/api/alerts/read', {}).catch(() => {});
    a.reload();
    onChange?.();
  };
  return (
    <Page title="알림" sub="판 끝 · 창 꺼짐 · 사용량 한도 · 데스크탑 소식 없음 · 게임 서버 — 같은 일은 한 번만">
      <div className="qa-cols">
        <div className="qa-col">
          <Sec
            title={unread ? `안 읽음 ${unread}` : '모두 읽음'} /* R149 E-6 — 큰 제목 "알림" 바로 아래에 같은 낱말을 또 쓰지 않는다 */
            id="list"
            tools={
              <button type="button" className="ghost tiny" disabled={!unread} onClick={() => void readAll()} data-qa-read-all>
                모두 읽음
              </button>
            }
          >
            {(a.data?.rows ?? []).map((r) => {
              const [k, w] = KIND_WORD[r.kind] ?? ['never', r.kind];
              return (
                <A
                  key={r.id}
                  to={r.url}
                  className={r.read_at ? 'qa-feed-row qa-alert' : 'qa-feed-row qa-alert unread'}
                  data-qa-alert={r.kind}
                  data-qa-unread={r.read_at ? '0' : '1'}
                >
                  <span className="t">{when(r.at).slice(5)}</span>
                  <span className="who">
                    <State k={k}>{w}</State>
                  </span>
                  <span className="msg">
                    {r.text}
                    {r.pushed ? <span className="dim"> · 기기 {r.pushed}</span> : null}
                  </span>
                </A>
              );
            })}
            {a.data && !a.data.rows.length && <Empty>알림 없음</Empty>}
          </Sec>
        </div>
        <div className="qa-col">
          <PushPanel />
        </div>
      </div>
    </Page>
  );
}

function PushPanel() {
  const p = usePoll(() => get<PushInfo>('/api/push'), 0);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [mine, setMine] = useState<string | null>(null);
  const [st, setSt] = useState<Settings | null>(null);
  const [device, setDevice] = useState(guessDevice());
  useEffect(() => {
    if (p.data && !st) setSt(p.data.settings);
  }, [p.data, st]);
  useEffect(() => {
    // 권한을 받은 적이 없으면 구독도 있을 수 없다 → 묻지 않는다(R148 이어 하기: WebKit 시험 엔진은 권한 없이 getSubscription 을 기다리면 화면이 죽었다 ·
    // 아이폰 사파리 탭(홈 화면에 추가 전)은 pushManager 가 아예 없다 — 그때도 오류 없이 지나가게)
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    void navigator.serviceWorker
      ?.getRegistration('/')
      .then((r) => r?.pushManager?.getSubscription())
      .then((s) => setMine(s?.endpoint ?? null))
      .catch(() => {});
  }, [p.data]);
  const supported = 'serviceWorker' in navigator && 'PushManager' in window && window.isSecureContext;
  const ios = /iPhone|iPad/.test(navigator.userAgent);
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
  const fail = (e: unknown) =>
    setMsg({
      ok: false,
      text: e instanceof ApiError ? e.message : String((e as Error)?.message ?? e),
    });
  const turnOn = async () => {
    try {
      if (!p.data?.publicKey) throw new Error('알림 열쇠가 서버에 없어요');
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') throw new Error('알림 권한을 허락하지 않았어요 — 브라우저 설정에서 이 사이트 알림을 켜 주세요');
      const reg = (await navigator.serviceWorker.getRegistration('/')) ?? (await navigator.serviceWorker.register('/sw.js', { scope: '/' }));
      await navigator.serviceWorker.ready;
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: b64ToU8(p.data.publicKey).buffer as ArrayBuffer,
        }));
      const r = await post<{ message?: string }>('/api/push/subscribe', {
        subscription: sub.toJSON(),
        device,
      });
      setMsg({ ok: true, text: r.message ?? '켰어요' });
      p.reload();
    } catch (e) {
      fail(e);
    }
  };
  const offMine = async () => {
    try {
      const reg = await navigator.serviceWorker?.getRegistration('/');
      const sub = await reg?.pushManager?.getSubscription();
      if (sub) {
        await post('/api/push/unsubscribe', { endpoint: sub.endpoint });
        await sub.unsubscribe();
      }
      setMsg({ ok: true, text: '이 기기 알림을 껐어요' });
      p.reload();
    } catch (e) {
      fail(e);
    }
  };
  const offId = async (id: string) => {
    try {
      await post('/api/push/unsubscribe', { id });
      setMsg({ ok: true, text: '그 기기 알림을 껐어요' });
      p.reload();
    } catch (e) {
      fail(e);
    }
  };
  const save = async (next: Settings) => {
    setSt(next);
    try {
      await post('/api/push/settings', { settings: next });
      setMsg({ ok: true, text: '알림 설정을 저장했어요' });
    } catch (e) {
      fail(e);
    }
  };
  const test = async () => {
    try {
      const r = await post<{ message?: string }>('/api/push/test', {});
      setMsg({ ok: true, text: r.message ?? '보냈어요' });
    } catch (e) {
      fail(e);
    }
  };
  const mineRow = p.data?.subs.find((s) => mine && mine.endsWith(s.endpointTail));
  return (
    <>
      <Sec title="이 기기" id="push">
        <div className="qa-r">
          <span className="k">상태</span>
          <span className="v">{mineRow ? <State k="running">받는 중 · {mineRow.device}</State> : <State k="never">안 받음</State>}</span>
        </div>
        {!supported && (
          <div className="qa-note">
            이 브라우저는 알림을 못 받아요
            {ios && !standalone ? ' — 아이폰은 사파리 공유 단추 → "홈 화면에 추가" 한 뒤 그 아이콘으로 열어 주세요' : ''}
          </div>
        )}
        {supported && !mineRow && (
          <div className="qa-r">
            <input
              aria-label="기기 이름"
              value={device}
              maxLength={40}
              onChange={(e) => setDevice(e.target.value)}
              style={{
                flex: '1 1 auto',
                minWidth: 0,
                margin: 0,
                minHeight: 44,
              }}
              data-qa-device
            />
            <button type="button" className="primary" style={{ margin: 0 }} onClick={() => void turnOn()} disabled={!p.data?.publicKey || !device.trim()} data-qa-push-on>
              알림 켜기
            </button>
          </div>
        )}
        {mineRow && (
          <div className="qa-r">
            <div className="qa-actions" style={{ width: '100%', justifyContent: 'flex-end' }}>
              <button type="button" className="ghost" onClick={() => void test()} data-qa-push-test>
                시험 알림
              </button>
              <button type="button" className="ghost qa-danger" onClick={() => void offMine()} data-qa-push-off>
                이 기기 끄기
              </button>
            </div>
          </div>
        )}
        {p.data && !p.data.publicKey && <div className="qa-note">서버에 알림 열쇠(VAPID)가 아직 없어요 — 설치 스크립트가 만들면 켤 수 있어요</div>}
      </Sec>
      <Sec title="받을 알림" id="kinds">
        <div className="qa-r">
          <div className="qa-pills" role="group" aria-label="알림 종류">
            {(p.data?.kinds ?? []).map(({ k, label }) => (
              <button
                key={k}
                type="button"
                aria-pressed={!!st?.kinds[k]}
                disabled={!st}
                onClick={() =>
                  st &&
                  void save({
                    ...st,
                    kinds: { ...st.kinds, [k]: !st.kinds[k] },
                  })
                }
                data-qa-kind={k}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="qa-r qa-quiet">
          <label className="qa-check">
            <input
              type="checkbox"
              checked={!!st?.quiet.on}
              disabled={!st}
              onChange={(e) =>
                st &&
                void save({
                  ...st,
                  quiet: { ...st.quiet, on: e.target.checked },
                })
              }
              data-qa-quiet
            />
            조용한 시간
          </label>
          <span className="qa-row">
            <input
              type="time"
              aria-label="조용한 시간 시작"
              value={st?.quiet.from ?? '00:00'}
              disabled={!st?.quiet.on}
              onChange={(e) => st && setSt({ ...st, quiet: { ...st.quiet, from: e.target.value } })}
              onBlur={() => st && void save(st)}
              style={{ margin: 0, width: '7em', minHeight: 44 }}
            />
            <span className="dim">~</span>
            <input
              type="time"
              aria-label="조용한 시간 끝"
              value={st?.quiet.to ?? '07:00'}
              disabled={!st?.quiet.on}
              onChange={(e) => st && setSt({ ...st, quiet: { ...st.quiet, to: e.target.value } })}
              onBlur={() => st && void save(st)}
              style={{ margin: 0, width: '7em', minHeight: 44 }}
            />
          </span>
        </div>
        <div className="qa-note">조용한 시간에는 기기로 보내지 않고 이 목록에만 남겨요(서울 시각)</div>
      </Sec>
      <Sec title={`알림 받는 기기 · ${p.data?.subs.length ?? 0}`} id="devices">
        {(p.data?.subs ?? []).map((s) => (
          <div key={s.id} className="qa-r" data-qa-sub={s.id}>
            <span className="k" style={{ color: 'var(--text)' }}>
              {s.device}
            </span>
            <span className="v dim">
              {s.host} · {s.last_ok_at ? `마지막 받음 ${when(s.last_ok_at).slice(5)}` : '아직 안 받음'}
              {s.fail_count ? ` · 실패 ${s.fail_count}` : ''}
            </span>
            <button type="button" className="ghost tiny qa-danger" style={{ margin: 0 }} onClick={() => void offId(s.id)} data-qa-sub-off={s.id}>
              끄기
            </button>
          </div>
        ))}
        {p.data && !p.data.subs.length && <Empty>알림 받는 기기 없음</Empty>}
      </Sec>
      <Result msg={msg} />
    </>
  );
}
