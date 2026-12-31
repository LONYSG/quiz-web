// =============================================================================
// ★★★ R180 봇 시나리오 — 진짜 머리 길(SDK · 흘려 받기)을 가짜 API 서버로 · 포인트 · 한도 · 주문 (bot.mjs 가 부른다 · SCENARIOS.r180 · 돈 0)
//   나란히 도는 다섯: 값(완주 · 중단 · 방 닫힘 · 무료) · 주문 · 고장(크레딧 떨어짐) · 한도 두 방 / 끝에: 꺼짐 정산 · 두 번 부르기
// =============================================================================
import { spawnSync } from 'node:child_process';
import { BOT_ID, DEFAULT_BOT_SETTINGS } from '../shared/dist/index.js';
import { R178_SECRET } from './bot-r178.mjs';
import { fakeClaude } from './fake-claude.mjs';

export const R180_API_PORT = 4597;
const DEV = '현재 개발중인 모드입니다';

export function makeR180({ makeBots, withDb, sleep, expectTrue: expect0, checkSummary, log, BASE }) {
  const expectTrue = (n, c, d) => expect0(n, c, d === undefined ? '' : JSON.stringify(d));
  const rowsOf = (sql, p = []) => withDb(async (c) => (await c.query(sql, p)).rows);
  const setBot = async (o = {}) => {
    await withDb((c) => c.query(`INSERT INTO game_settings (key, value) VALUES ('bot', $1::jsonb) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`, [JSON.stringify({ ...DEFAULT_BOT_SETTINGS, open: 'friends', ...o })]));
    await fetch(`${BASE}/internal/admin/bot-settings`, { method: 'POST', headers: { 'x-admin-internal': R178_SECRET, 'content-type': 'application/json' }, body: '{}' });
    await sleep(250);
  };
  const st = new WeakMap(), of = (b) => st.get(b);
  async function connect(b) {
    await b.connect();
    const s = { view: null, errors: [], result: null, bot: null, points: null, chat: [], raw: '' };
    st.set(b, s);
    b.socket.onAny((ev, p) => {
      s.raw += JSON.stringify(p ?? null);
      if (ev === 'draw.state' && p.draw) s.view = p.draw;
      if (ev === 'room.state') { if (p.draw) s.view = p.draw; s.bot = p.bot ?? null; s.state = p.room.state; if (p.result) s.result = p.result; }
      if (ev === 'room.bot') s.bot = p;
      if (ev === 'error') s.errors.push(p.message);
      if (ev === 'game.result') s.result = p;
      if (ev === 'game.botPoints') s.points = p.points;
      if (ev === 'chat.message') s.chat.push(p.text);
    });
  }
  const until = async (f, ms, what) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f()) return true; await sleep(40); } throw new Error(`기다리다 끝남: ${what}`); };
  const say = (b, x) => b.socket.emit('chat.send', { text: x, epoch: null });
  const idOf = async (b) => (await rowsOf(`SELECT id::text FROM accounts WHERE login_id = $1`, [b.loginId]))[0].id;
  const balance = async (id) => Number((await rowsOf(`SELECT (SELECT coalesce(sum(amount),0) FROM point_grants WHERE account_id = $1) - (SELECT coalesce(sum(amount),0) FROM point_spends WHERE account_id = $1) AS n`, [id]))[0].n);
  async function open(host, others, rounds) {
    host.snapshot = null;
    host.socket.emit('room.create', { title: `R180 ${host.loginId}`, kind: 'draw', maxPlayers: 6 });
    await host.waitFor(() => host.snapshot !== null, 6000, '방');
    const id = host.snapshot.room.id;
    host.socket.emit('lobby.updateSettings', { questionCount: 5, mode: 'draw', minigameRounds: rounds });
    for (const b of others) { b.join(id); await b.waitFor(() => b.snapshot?.room.id === id, 6000, '입장'); }
    await sleep(250);
    return id;
  }
  const call = async (b) => { const n = of(b).errors.length; b.socket.emit('room.botAdd', {}); await until(() => of(b).bot?.seat || of(b).errors.length > n, 4000, '부르기'); return of(b).errors[n] ?? null; };
  const start = async (b) => { const s = of(b), n = s.errors.length; s.view = s.result = s.points = null; b.socket.emit('game.start', {}); await until(() => s.view || s.errors.length > n, 13000, '시작'); return s.errors[n] ?? null; };
  const talked = async (host, b) => { const n = of(host).chat.filter((x) => /^받았다/.test(x)).length; say(b, '도담아 안녕'); await until(() => of(host).chat.filter((x) => /^받았다/.test(x)).length > n, 6000, '도담의 답'); };
  /** 사람 그림은 포기로 · 도담 그림은 시간 끝으로 넘긴다 */
  const skipTo = async (host, bots, ids, stop) => {
    const H = of(host);
    for (let i = 0; i < 200 && !stop(); i += 1) {
      const v = H.view;
      if (v?.phase === 'draw') {
        if (v.drawer === BOT_ID) { if (!v.botHold) host.socket.emit('draw.testStep', {}); }
        else bots[ids.indexOf(v.drawer)]?.socket.emit('draw.giveUp', {});
      } else if (v?.phase === 'king') bots.forEach((b) => b.socket.emit('draw.kingVote', { no: null }));
      await sleep(150);
    }
    if (!stop()) throw new Error('넘기기가 안 끝남');
  };

  const text = (b) => b.messages.at(-1).content.map((c) => c.text ?? '').join('\n');
  let mode = {};
  const answer = (b) => {
    const t = text(b);
    if (mode.fail && b.model.includes('opus')) return mode.fail;
    if (b.system[0].text.startsWith('방장이 그림 맞히기 봇에게')) return { lines: [{ order: '탐정이다', secret: ['떡볶이를 좋아한다'] }] };
    if (t.includes('{"gab"')) return { lines: [{ gab: 5 }] };
    if (b.model.includes('haiku')) {
      const said = [...t.matchAll(/^(\d+)\) (.*)$/gm)];
      return { lines: [{ me: said.filter((m) => /도담/.test(m[2])).map((m) => Number(m[1])), all: [] }, { heart: '-', itch: 0 }] };
    }
    if (t.includes('네가 그릴 차례다')) return { lines: [{ t: 'word', use: 1, clue: ['단서말'], shake: 1, speed: 1.6 }, { t: 'draw', n: '몸', k: 'oval', o: [500, 500, 300, 200] }, { t: 'draw', n: '눈', k: 'curve', p: [[300, 300], [400, 400]] }], usage: { output_tokens: 300 } };
    if (t.includes('이 가운데 하나를 고른다')) return { lines: [{ t: 'vote', no: 1 }, { t: 'pick', no: 1, x: '멋져' }] };
    if (/단서 말해/.test(t)) return { lines: [{ t: 'say', x: '이건 단서말 이야' }] };
    return { lines: [t.includes('도담') ? { t: 'say', to: '아무', x: `받았다 ${b.messages.length}` } : { t: 'none' }] };
  };

  async function paid([a, b], ids) {
    const A = of(a), B = of(b), b0 = await balance(ids[0]);
    await open(a, [b], 4);
    expectTrue('값 — 방장에게만 온다(다른 사람에게는 자리만)', A.bot?.price?.price === 5 && A.bot.canAdd && !B.bot, { a: A.bot, b: B.bot });
    expectTrue('부르기', (await call(a)) === null);
    expectTrue('다른 사람에게는 값 · 주문 칸이 없다', B.bot?.seat && !('price' in B.bot) && !('order' in B.bot), B.bot);
    expectTrue('시작', (await start(a)) === null, A.errors);
    const gid = (await rowsOf(`SELECT game_id::text g FROM bot_games WHERE account_id = $1 ORDER BY at DESC LIMIT 1`, [ids[0]]))[0].g;
    expectTrue('시작할 때 한꺼번에 — 4문제 20P', (await balance(ids[0])) === b0 - 20 && (await balance(ids[1])) === 1000);
    say(b, '도담아 안녕');
    await until(() => A.chat.some((x) => /^받았다/.test(x)), 6000, '도담의 답');
    // 방장이 넘어가도 낸 사람에게
    await skipTo(a, [a, b], ids, () => A.result);
    await until(() => A.points, 4000, '정산');
    const g = (await rowsOf(`SELECT * FROM bot_games WHERE game_id = $1`, [gid]))[0];
    expectTrue('완주 — 20P 그대로 · 낸 사람에게만 알림', A.points.charged === 20 && A.points.refunded === 0 && !B.points && (await balance(ids[0])) === b0 - 20 && g.played === 4 && g.settled_at, { p: A.points, played: g.played });
    const u = await rowsOf(`SELECT kind, model, count(*)::int n, sum(usd)::float usd FROM bot_usage WHERE game_id = $1 GROUP BY 1, 2`, [gid]);
    expectTrue('장부 — 갈래마다 모델이 다르다', ['말:opus', '듣기:haiku', '밑그림:sonnet', '투표:opus'].every((k) => u.some((x) => x.kind === k.split(':')[0] && x.model.includes(k.split(':')[1]))) && u.every((x) => x.usd > 0), u);
    // 중단 → 안 한 문제는 돌려준다 · 게임 중에 방장이 바뀐다
    a.socket.emit('game.toLobby', {});
    await sleep(400);
    const b1 = await balance(ids[0]);
    expectTrue('다시 시작', (await start(a)) === null, A.errors);
    await talked(a, b); // 도담이 한 번은 움직여야 값을 받는다
    await skipTo(a, [a, b], ids, () => A.view.round === 2 && A.view.phase === 'draw');
    a.socket.emit('host.transfer', { accountId: ids[1] });
    await sleep(300);
    a.socket.emit('host.forceEnd', {});
    b.socket.emit('host.forceEnd', {});
    await until(() => A.points, 5000, '중단 정산');
    expectTrue('중단 — 한 문제만 받고 15P 돌려받음(시작한 방장에게)', A.points.charged === 5 && A.points.refunded === 15 && !B.points && (await balance(ids[0])) === b1 - 5, { p: A.points });
    a.socket.emit('state.resync', {});
    b.socket.emit('state.resync', {});
    await sleep(400);
    expectTrue('다시 붙어도 낸 사람에게만 보인다', A.result?.botPoints?.charged === 5 && !B.result?.botPoints, { a: A.result?.botPoints, b: B.result?.botPoints });
    a.leave(); b.leave();
  }
  async function closed([a], ids) {
    const b0 = await balance(ids[0]);
    await open(a, [], 6);
    await call(a);
    await start(a);
    const b1 = await balance(ids[0]);
    a.leave(); // 마지막 사람이 나가 방이 닫힌다
    await until(async () => (await balance(ids[0])) === b0, 9000, '방 닫힘 환불');
    expectTrue('방이 닫히면 — 한 문제도 안 했으니 전액', b1 === b0 - 30 && (await rowsOf(`SELECT 1 FROM point_spends WHERE account_id = $1`, [ids[0]])).length === 0);
  }
  async function poor([a], ids) {
    await open(a, [], 10);
    await call(a);
    const e = await start(a);
    expectTrue('모자람 — 시작을 막고 얼마가 모자란지', e === '포인트가 38P 모자라요 (필요 50P, 지금 12P)' && (await balance(ids[0])) === 12, e);
    a.socket.emit('lobby.updateSettings', { questionCount: 5, mode: 'draw', minigameRounds: 2 });
    await sleep(300);
    // 카운트다운 사이에 다른 데 써 버렸다
    const s = of(a);
    s.errors.length = 0;
    a.socket.emit('game.start', {});
    await sleep(1500);
    await withDb((c) => c.query(`INSERT INTO point_spends (account_id, amount, reason) VALUES ($1, 10, 'test')`, [ids[0]]));
    await until(() => s.errors.length, 9000, '막힘');
    expectTrue('카운트다운 사이에 써 버리면 — 로비로 · 한 푼도 안 나감', /8P 모자라요/.test(s.errors[0]) && (await balance(ids[0])) === 2 && !s.view, s.errors);
    a.leave();
  }
  async function order([a, b], ids, api) {
    const A = of(a), B = of(b);
    await open(a, [b], 3);
    await call(a);
    b.socket.emit('room.botOrder', { text: '몰래', on: true });
    await sleep(200);
    expectTrue('주문 — 방장만', B.errors.length === 1 && A.bot.order.text === '');
    a.socket.emit('room.botOrder', { text: '비밀탐정 말투. 떡볶이를 좋아한다', on: true });
    await until(() => A.bot.order.on, 2000, '주문');
    expectTrue('다른 사람은 주문 내용을 모른다', !B.raw.includes('비밀탐정'));
    const n0 = api.calls.length;
    await start(a);
    const gid = (await rowsOf(`SELECT game_id::text g, order_text, ordered FROM bot_games WHERE account_id = $1 ORDER BY at DESC LIMIT 1`, [ids[0]]))[0];
    a.socket.emit('room.botOrder', { text: '게임 중에 바꿈', on: true });
    say(b, '도담아 뭐 해');
    await until(() => A.chat.some((x) => /^받았다/.test(x)), 6000, '답');
    const opus = api.calls.slice(n0).map((c) => c.body).filter((x) => x.model.includes('opus') && x.system[0].text.includes('탐정이다'));
    expectTrue('주문이 머리에 간다(속사정은 떼고) · 게임과 함께 남긴다 · 게임 중에는 못 바꾼다', opus.length > 0 && !opus[0].system[0].text.includes('떡볶이') && gid.order_text.includes('비밀탐정') && gid.ordered && A.errors.length === 1, { n: opus.length, e: A.errors });
    a.socket.emit('host.forceEnd', {});
    await until(() => A.points, 5000, '정산');
    expectTrue('게임 안의 어떤 것에도 주문이 안 실렸다', !B.raw.includes('비밀탐정') && !B.raw.includes('탐정이다'));
    a.socket.emit('game.toLobby', {});
    await sleep(500);
    expectTrue('다음 게임에도 남아 있다', A.bot.order.text.startsWith('비밀탐정') && A.bot.order.on, A.bot.order);
    a.socket.emit('room.botOrder', { text: A.bot.order.text, on: false });
    await until(() => !A.bot.order.on, 2000, '끔');
    await start(a);
    const g2 = (await rowsOf(`SELECT ordered, order_text FROM bot_games WHERE account_id = $1 ORDER BY at DESC LIMIT 1`, [ids[0]]))[0];
    expectTrue('끄면 글은 남고 기본 도담', g2.ordered === false && g2.order_text === null && A.bot.order.text.startsWith('비밀탐정'));
    a.leave(); b.leave();
  }
  async function broke([a, b], ids) {
    // 혼자 돈다(다른 방에 번지는 고장)
    const A = of(a), b0 = await balance(ids[0]);
    await open(a, [b], 4);
    await call(a);
    await start(a);
    await talked(a, b);
    await skipTo(a, [a, b], ids, () => A.view.round === 2 && A.view.phase === 'draw');
    mode = { fail: { status: 400, type: 'invalid_request_error', message: 'Your credit balance is too low to access the Anthropic API.' } };
    say(b, '도담아 살아 있니');
    await until(() => A.chat.some((x) => /사람끼리/.test(x)), 8000, '멈춤');
    await skipTo(a, [a, b], ids, () => A.result);
    await until(() => A.points, 4000, '정산');
    expectTrue('크레딧 떨어짐 — 게임은 끝까지 · 멈춘 문제부터는 돌려준다', A.result.endReason === 'completed' && A.points.charged === 5 && A.points.refunded === 15 && (await balance(ids[0])) === b0 - 5, { p: A.points, e: A.result.endReason });
    a.socket.emit('game.toLobby', {});
    await sleep(400);
    a.socket.emit('room.botRemove', {});
    await sleep(300);
    expectTrue('막힌 동안 — 단추는 있고 누르면 정한 글', A.bot?.canAdd && (await call(a)) === DEV, A.errors);
    const s = (await rowsOf(`SELECT value FROM game_settings WHERE key = 'bot_state'`))[0]?.value;
    expectTrue('관리 쪽에는 진짜 까닭', s?.why === 'credit', s);
    mode = {};
    await setBot();
    expectTrue('고친 뒤 설정을 저장하면 바로 된다', (await call(a)) === null, A.errors);
    a.leave(); b.leave();
    await sleep(300);
  }
  async function cap([a, b], ids) {
    const A = of(a), B = of(b);
    // 어림값은 최근 게임에서 — 세 문제짜리 두 방 가운데 하나만 들어갈 한도를 정한다
    const spent = Number((await rowsOf(`SELECT coalesce(sum(usd),0) n FROM bot_usage WHERE at >= date_trunc('month', now() AT TIME ZONE 'Asia/Seoul') AT TIME ZONE 'Asia/Seoul'`))[0].n);
    const r = (await rowsOf(`SELECT sum(u.usd)::float usd, sum(g.played)::int n FROM (SELECT game_id, played FROM bot_games WHERE played > 0 ORDER BY at DESC LIMIT 20) g JOIN (SELECT game_id, sum(usd) usd FROM bot_usage GROUP BY 1) u USING (game_id)`))[0];
    const per = Math.max(0.03, (r.usd + 1.2) / (r.n + 10));
    await Promise.all([open(a, [], 3), open(b, [], 3)]);
    await call(a);
    await call(b);
    await setBot({ monthlyUsd: Math.round((spent + per * 4.5) * 1000) / 1000 });
    const res = await Promise.all([start(a), start(b)]);
    expectTrue('한도 — 두 방이 같이 누르면 한 방만(먼저 잡은 몫)', res.filter((x) => x === null).length === 1 && res.includes(DEV), { res, per, spent });
    const [win, lose] = res[0] === null ? [A, b] : [B, a];
    expectTrue('못 연 방에서는 도담이 나간다', !of(lose).bot?.seat && of(lose).chat.some((x) => /나갔/.test(x)));
    expectTrue('그 방에서 다시 불러도 정한 글', (await call(lose)) === DEV);
    // 도는 게임도 한도에 닿으면 멈춘다
    await setBot({ monthlyUsd: 0.0001 });
    say(win === A ? a : b, '도담아');
    await until(() => win.result, 9000, '혼자 하기는 멈추면 끝');
    await until(() => win.points, 4000, '정산');
    expectTrue('한도에 닿으면 — 더 부르지 않고 남은 문제는 돌려준다', win.points.charged === 0 && win.points.refunded === 15, win.points);
    const s = (await rowsOf(`SELECT value FROM game_settings WHERE key = 'bot_state'`))[0]?.value;
    expectTrue('관리 쪽 까닭 = 한도', s?.why === 'cap', s);
    await setBot();
    a.leave(); b.leave();
  }
  async function crash(id) {
    // 서버가 게임 도중 꺼졌다 — 받은 줄만 있고 정산이 없다(4문제 가운데 둘 진행)
    const g = '900000001';
    const b0 = await balance(id);
    await withDb(async (c) => {
      const sp = (await c.query(`INSERT INTO point_spends (account_id, amount, reason, ref) VALUES ($1, 20, 'draw-bot', 'game:${g}') RETURNING id`, [id])).rows[0].id;
      await c.query(`INSERT INTO bot_games (game_id, account_id, spend_id, questions, price, price_unit, order_price, ordered, paid) VALUES ($1, $2, $3, 4, 5, 'question', 0, false, 20)`, [g, id, sp]);
      for (const [t, p] of [[1, true], [2, false], [3, true]]) await c.query(`INSERT INTO bot_draw_rounds (game_id, turn, round, drew, played, keyword) VALUES ($1, $2, $2, true, $3, 'x')`, [g, t, p]);
    });
    const run = (code) => spawnSync(process.execPath, ['--input-type=module', '-e', code], { cwd: process.cwd(), env: { ...process.env }, encoding: 'utf8' });
    const o = run(`const p = await import('./server/dist/bot/pay.js'); const a = await Promise.all([p.settle('${g}', null), p.settle('${g}', null), p.settle('${g}', null)]); console.log(JSON.stringify([a.filter(Boolean).length, await p.settleLeft()])); process.exit(0)`);
    expectTrue('꺼졌다 켜져도 — 진행된 둘만 받고 · 세 번 불러도 한 번만 정산', /\[1,0\]/.test(o.stdout) && (await balance(id)) === b0 - 10, { o: o.stdout.slice(-200), e: o.stderr.slice(-300), now: await balance(id), b0 });
  }

  async function run() {
    log('시나리오 r180 — ★★★ 진짜 머리 길(가짜 API) · 포인트 · 한도 · 주문');
    const api = await fakeClaude(answer, R180_API_PORT);
    const bots = await makeBots(10), ids = await Promise.all(bots.map(idOf));
    await withDb(async (c) => {
      await c.query(`UPDATE accounts SET is_friend = true WHERE id::text = ANY($1)`, [ids]);
      for (const t of ['point_spends', 'point_grants', 'answer_events', 'minigame_rewards']) await c.query(`DELETE FROM ${t} WHERE account_id::text = ANY($1)`, [ids]).catch(() => undefined);
      for (const [i, id] of ids.entries()) await c.query(`INSERT INTO point_grants (account_id, amount, reason, note) VALUES ($1, $2, 'admin', 'r180')`, [id, i === 3 ? 12 : 1000]);
    });
    const part = (a, n) => [bots.slice(a, a + n), ids.slice(a, a + n)];
    const safe = (name, f) => f.catch((e) => expectTrue(name, false, String(e.stack).slice(0, 400)));
    try {
      await setBot();
      await Promise.all(bots.map(connect));
      await Promise.all([safe('값 묶음', paid(...part(0, 2))), safe('방 닫힘 묶음', closed(...part(2, 1))), safe('모자람 묶음', poor(...part(3, 1))), safe('주문 묶음', order(...part(4, 2), api))]);
      await safe('크레딧 묶음', broke(...part(6, 2)));
      await safe('한도 묶음', cap(...part(8, 2)));
      await safe('꺼짐 묶음', crash(ids[2]));
      const open = (await rowsOf(`SELECT count(*)::int n FROM bot_games WHERE settled_at IS NULL`))[0].n;
      expectTrue('정산 안 된 게임 0 · 모든 요청이 열쇠를 머리말로만', open === 0 && api.calls.every((c) => c.auth === 'Bearer fake-key' && !JSON.stringify(c.body).includes('fake-key')), { open });
      // 앞을 고치지 않았나 — 같은 대화의 요청은 늘 앞 요청으로 시작한다
      const chains = new Map();
      let broken = 0;
      for (const { body: b } of api.calls.filter((c) => c.body.cache_control)) {
        const k = b.model + JSON.stringify(b.system) + JSON.stringify(b.messages[0]), now = b.messages.slice(0, -1).map((m) => JSON.stringify(m)), was = chains.get(k) ?? [];
        if (!was.every((x, i) => i >= now.length || now[i] === x)) broken += 1;
        chains.set(k, now);
      }
      expectTrue('대화는 뒤에만 붙었다', broken === 0, { chains: chains.size, broken });
    } finally {
      await withDb((x) => x.query(`DELETE FROM game_settings WHERE key IN ('bot', 'bot_state')`));
      await api.close();
    }
    for (const b of bots) b.disconnect?.();
    return checkSummary();
  }
  return { run };
}
