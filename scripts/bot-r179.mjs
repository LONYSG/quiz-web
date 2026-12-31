// =============================================================================
// ★★★ R179 봇 시나리오 — 도담(가짜 머리)이 끼는 캐치마인드 한 게임 (bot.mjs 가 부른다 · SCENARIOS.r179)
//   가: 2명+도담 · 3명+도담 · 혼자+도담 을 **동시에** 10문제 끝까지(서로 섞이지 않음) — 기록 · 순위 · 그림 저장 · 누출
//   나: 도담 차례에 고장(침묵 · 오류 · 늦은 답) · 게임 중 끄기 · 방장 나감 · 재접속 · 도중 입장 · 중단
// =============================================================================
import { BOT_ID, DEFAULT_BOT_SETTINGS } from '../shared/dist/index.js';
import { R178_SECRET } from './bot-r178.mjs';

export function makeR179({ makeBots, withDb, sleep, expectTrue, checkSummary, log, BASE }) {
  const rowsOf = (sql, p = []) => withDb(async (c) => (await c.query(sql, p)).rows);
  const setBot = async (open) => {
    await withDb((c) => c.query(`INSERT INTO game_settings (key, value) VALUES ('bot', $1::jsonb) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`, [JSON.stringify({ ...DEFAULT_BOT_SETTINGS, price: 0, open })]));
    await fetch(`${BASE}/internal/admin/bot-settings`, { method: 'POST', headers: { 'x-admin-internal': R178_SECRET, 'content-type': 'application/json' }, body: '{}' });
    await sleep(150);
  };
  const st = new WeakMap();
  /** 받은 것을 전부 적는다(누출 시험) */
  async function connect(b) {
    await b.connect();
    const s = { view: null, errors: [], result: null, raw: [], chat: [], bot: null, strokes: 0, seen: null };
    st.set(b, s);
    b.socket.onAny((ev, p) => {
      s.raw.push([Date.now(), ev, JSON.stringify(p ?? null)]);
      if (ev === 'draw.state' && p.draw) s.view = p.draw;
      if (ev === 'room.state') { if (p.draw) s.view = p.draw; s.bot = p.bot ?? null; if (p.result) s.result = p.result; }
      if (ev === 'room.bot') s.bot = p;
      if (ev === 'error') s.errors.push(p.message);
      if (ev === 'game.result') s.result = p;
      if (ev === 'game.botPick' && s.result?.solo) s.result.solo.pick = p.pick;
      if (ev === 'chat.message') s.chat.push(p);
      if (ev === 'draw.stroke') s.strokes += 1;
      if (ev === 'draw.testBotSeen') s.seen = p.seen;
    });
  }
  const of = (b) => st.get(b);
  const idOf = async (b) => (await rowsOf(`SELECT id::text FROM accounts WHERE login_id = $1`, [b.loginId]))[0].id;
  const until = async (f, ms, what) => { const t = Date.now() + ms; while (Date.now() < t) { if (f()) return true; await sleep(40); } throw new Error(`기다리다 끝남: ${what}`); };
  const say = (b, x) => b.socket.emit('chat.send', { text: x, epoch: null });
  const test = (b, m) => b.socket.emit('draw.testBot', m);
  async function open(host, others, title, rounds) {
    host.snapshot = null;
    host.socket.emit('room.create', { title, kind: 'draw', maxPlayers: 6 });
    await host.waitFor(() => host.snapshot !== null, 6000, '방');
    const id = host.snapshot.room.id;
    host.socket.emit('lobby.updateSettings', { questionCount: 5, mode: 'draw', minigameRounds: rounds });
    for (const b of others) { b.join(id); await b.waitFor(() => b.snapshot?.room.id === id, 6000, '입장'); }
    await sleep(200);
    host.socket.emit('room.botAdd', {});
    await until(() => of(host).bot?.seat, 3000, '도담 앉기');
    return id;
  }
  async function start(host) {
    const s = of(host);
    s.view = s.result = null;
    host.socket.emit('game.start', {});
    await until(() => s.view || s.errors.length, 12000, '시작').catch(() => {});
    if (!s.view) throw new Error(`시작 못 함 ${s.errors.at(-1)}`);
    return (await rowsOf(`SELECT id::text FROM games WHERE room_id = $1 ORDER BY id DESC LIMIT 1`, [host.snapshot.room.id]))[0].id;
  }

  /** 한 게임을 끝까지 — 사람이 그리면 도담이 먼저 알아채고 그 뒤 사람이 맞힘(혼자면 도담 정답으로 끝) · 도담이 그리면 사람이 맞힘 */
  async function play(name, bots, ids, rounds) {
    const [host] = bots, H = of(host), leaks = [], turns = [];
    const roomId = await open(host, bots.slice(1), `R179 ${name}`, rounds);
    test(host, { quiet: true });
    const gameId = await start(host);
    for (let no = 1; no <= rounds; no += 1) {
      await until(() => H.view?.round === no && H.view.phase === 'draw', 15000, `${name} ${no}번째 그림`);
      const drawer = H.view.drawer;
      turns.push(drawer);
      if (drawer === BOT_ID) {
        const n = H.strokes;
        await until(() => H.strokes > n + 5, 9000, `${name} 도담 획`);
        const word = (await seenOf(host)).filter((s) => s.kind === 'draw.start').at(-1).words[0].word;
        const from = Math.max(...bots.map((b) => of(b).raw.length)) && bots.map((b) => of(b).raw.length);
        bots.forEach((b, i) => of(b).raw.slice(Math.max(0, from[i] - 30)).some((r) => r[2].includes(`"${word}"`)) && leaks.push(`그리는 도담 ${no}`));
        say(bots[no % bots.length], word);
      } else {
        const D = bots[ids.indexOf(drawer)], G = bots.filter((b) => b !== D);
        await until(() => of(D).view?.round === no && of(D).view.keyword, 3000, '제시어');
        const word = of(D).view.keyword;
        D.socket.emit('draw.stroke', { id: `s${no}`, color: '#111111', width: 6, pts: [100, 100, 400, 300, 700, 200] });
        const mark = G.map((b) => of(b).raw.length);
        test(host, { say: [{ t: 'guess', x: '엉뚱답' }, { t: 'guess', x: word }] });
        say(D, '맞혀 봐');
        if (G.length) {
          await until(() => of(G[0]).chat.filter((c) => /알아챘다/.test(c.text)).length > (of(G[0]).noticed ?? 0), 6000, `${name} 알아챔`);
          of(G[0]).noticed = of(G[0]).chat.filter((c) => /알아챘다/.test(c.text)).length;
          test(host, { say: [{ t: 'say', x: `${word} 맞지` }, { t: 'say', x: '나는 알지' }] });
          say(D, '오');
          G[0].socket.emit('state.resync', {}); // 다시 붙을 때의 보기
          await sleep(700);
          G.forEach((b, i) => { const hit = of(b).raw.slice(mark[i]).find((r) => r[2].includes(word)); if (hit) leaks.push([name, no, word, hit[1], hit[2].slice(0, 200)]); });
          for (const s of (await seenOf(host)).filter((x) => x.kind === 'draw.guess' && x.no === no)) if (JSON.stringify(s).includes(word)) leaks.push([name, no, '머리가 받은 것', word]);
          say(G[no % G.length], word);
        }
      }
      await until(() => H.view?.round > no || H.view?.phase !== 'draw' || H.result, 9000, `${name} ${no}번째 끝`);
      if (H.view.phase === 'reveal') turns[no - 1] += H.view.botSolved ? ':bot' : H.view.solved.length ? ':사람' : ':없음';
    }
    if (bots.length > 1) {
      await until(() => H.view?.phase === 'king', 9000, `${name} 그림왕`);
      const k = H.view.king, botPic = k.drawings.find((d) => d.drawer === BOT_ID);
      const rej = [];
      host.socket.on('draw.rejected', (p) => rej.push(p.reason));
      host.socket.emit('draw.kingVote', { no: botPic.no });
      await sleep(200);
      expectTrue(`${name} — 도담 그림은 전시되지만 못 고른다`, rej.includes('bad') && H.view.phase === 'king');
      bots.forEach((b) => b.socket.emit('draw.kingVote', { no: null }));
    }
    await until(() => H.result && (!H.result.solo || H.result.solo.pick !== 'wait'), 20000, `${name} 결과`);
    await sleep(2600);
    const R = H.result;
    expectTrue(`★★★ ${name} — ${rounds}문제 완주 · 답이 새지 않음`, R.endReason === 'completed' && turns.length === rounds && leaks.length === 0, { end: R.endReason, note: R.abortedNote, turns, leaks });
    const seat = [...ids.slice(0, bots.length), BOT_ID];
    expectTrue(`${name} — 모두 같은 간격으로 돌아가며 그림`, turns.every((t, i) => t.split(':')[0] === turns[i % seat.length].split(':')[0]) && new Set(turns.slice(0, seat.length).map((t) => t.split(':')[0])).size === seat.length, turns);
    const dr = await rowsOf(`SELECT round, drawer_account_id::text d, participants, solved, scores, king_votes kv, king FROM draw_rounds WHERE game_id = $1 ORDER BY round`, [gameId]);
    const br = await rowsOf(`SELECT turn, round, drew, played, noticed_ms n, solved_ms s, answers a, ops IS NOT NULL AS pic FROM bot_draw_rounds WHERE game_id = $1 ORDER BY turn`, [gameId]);
    const gp = await rowsOf(`SELECT account_id::text a, final_score s, final_rank r FROM game_players WHERE game_id = $1 ORDER BY account_id`, [gameId]);
    expectTrue(`${name} — 기록: 그림 ${rounds}줄 · 도담 출제는 빈칸 · 참가자 · 정답 · 점수에 도담 없음`, dr.length === rounds && dr.filter((x) => x.d === null).length === turns.filter((t) => t.startsWith(BOT_ID)).length && !JSON.stringify(dr).includes(`"${BOT_ID}"`), dr.slice(0, 3));
    expectTrue(`${name} — 도담 판 기록: ${rounds}줄 모두 진행됨 · 그림 저장 · 알아챔 시각`, br.length === rounds && br.every((x) => x.played && x.pic) && br.filter((x) => !x.drew).every((x) => x.n > 0), br.slice(0, 4));
    if (bots.length > 1) {
      expectTrue(`${name} — 순위 · 점수는 사람만 · 도담의 한 표가 그림왕을 정함`, R.ranking.length === bots.length && R.ranking.reduce((n, x) => n + x.score, 0) === rounds && !R.solo && R.drawKing?.votes === 1 && gp.every((x) => x.r >= 1), { ranking: R.ranking.map((x) => [x.rank, x.score]), king: R.drawKing?.votes });
    } else {
      expectTrue(`${name} — 순위 대신 맞힌 수 · 투표 없음 · 한마디(내 그림) · final_rank 빈칸`, R.solo?.mine === 5 && R.solo.bot === 5 && !R.drawKing && R.solo.pick?.text && dr[R.solo.pick.no - 1].d === ids[0] && gp.length === 1 && gp[0].r === null && br.filter((x) => !x.drew).every((x) => x.s > 0), { solo: { ...R.solo, pick: R.solo?.pick && { no: R.solo.pick.no, text: R.solo.pick.text } }, gp });
      expectTrue(`${name} — 1위 · 업적에 안 듦`, (await rowsOf(`SELECT 1 FROM achievements WHERE game_id = $1`, [gameId])).length === 0);
    }
    const talk = await rowsOf(`SELECT kind, count(*)::int n FROM chat_logs WHERE game_id = $1 AND speaker = 'bot' GROUP BY kind`, [gameId]);
    expectTrue(`${name} — 도담의 글이 채팅 기록에`, talk.some((x) => x.kind === 'chat') && talk.some((x) => x.kind === 'answer'), talk);
    return { roomId, gameId };
  }
  async function seenOf(host) {
    const s = of(host);
    s.seen = null;
    host.socket.emit('draw.testBotSeen', {});
    await until(() => s.seen, 3000, '머리가 받은 것');
    return s.seen.map((x) => JSON.parse(x));
  }

  async function troubles(bots, ids) {
    const [a, b, c] = bots, A = of(a);
    await open(a, [b], 'R179 고장', 10);
    test(a, { quiet: true, silent: true, only: 'draw.start' });
    const gameId = await start(a);
    // 차례: a → b → 도담(고장) → a …  (입장순)
    const skip = async () => { const v = A.view; (v.drawer === ids[0] ? a : b).socket.emit('draw.giveUp', {}); await until(() => A.view.phase === 'draw' && A.view.round > v.round, 5000, '다음 그림'); };
    await until(() => A.view?.phase === 'draw', 3000, '첫 그림');
    await skip();
    const v2 = A.view.round;
    (A.view.drawer === ids[0] ? a : b).socket.emit('draw.giveUp', {});
    await until(() => A.view.folds === 1, 9000, '접힘');
    expectTrue('침묵 — 도담 차례를 접고 다음 사람 · 문제 번호는 그대로', A.view.drawer !== BOT_ID && A.view.round === v2 + 1 && A.view.phase === 'draw', { d: A.view.drawer, r: A.view.round });
    // 늦은 답: 다음 도담 차례에 7초 뒤(신호 무시) — 6초에 접히고 획은 안 온다
    test(a, { silent: false, delayMs: 7000, deaf: true, only: 'draw.start' });
    // 재접속 · 도중 입장
    b.disconnect();
    await sleep(300);
    await connect(b);
    await until(() => of(b).view, 4000, '재접속 보기');
    expectTrue('재접속 — 같은 그림 · 도담 칸 · 접은 수를 그대로 본다', of(b).view.round === A.view.round && of(b).bot?.seat && of(b).view.folds === 1);
    c.join(a.snapshot.room.id);
    await until(() => of(c).view, 4000, '도중 입장');
    expectTrue('도중 입장 — 바로 맞히는 사람', of(c).view.participants.includes(ids[2]));
    await setBot('off');
    expectTrue('게임 중 끄기 — 그 게임은 이어진다', of(a).bot?.seat !== null);
    // 방장이 나가도 도담과 이어 간다
    a.leave();
    await sleep(400);
    const B = of(b);
    expectTrue('방장이 나가도 도담은 남는다', B.bot?.seat && B.view.phase !== undefined && !B.result);
    // 도담 차례까지
    const go = async (stop) => { for (let i = 0; i < 12 && !stop(); i += 1) { const v = B.view; if (v.phase === 'draw' && v.drawer !== BOT_ID) (v.drawer === ids[1] ? b : c).socket.emit('draw.giveUp', {}); await until(() => stop() || B.view.round !== v.round || B.view.phase !== v.phase || B.view.drawer !== v.drawer || B.result, 9000, '진행').catch(() => {}); } };
    const n = B.strokes;
    await go(() => B.view.folds === 2);
    expectTrue('늦은 답 — 6초에 접힘', B.view.folds === 2 && B.view.drawer !== BOT_ID, { f: B.view.folds });
    await sleep(2500);
    expectTrue('늦게 온 획은 버린다 · 두 번 연달아 못 그리면 사람끼리', B.strokes === n && B.chat.some((x) => /사람끼리/.test(x.text)), { n, now: B.strokes });
    b.socket.emit('host.forceEnd', {});
    await until(() => B.result, 4000, '중단');
    await sleep(500);
    const br = await rowsOf(`SELECT played, drew, why FROM bot_draw_rounds WHERE game_id = $1 ORDER BY turn`, [gameId]);
    expectTrue('접은 차례 · 중단된 그림은 played=false', br.filter((x) => x.drew && !x.played).length === 2 && br.at(-1).played === false, br);
    b.socket.emit('game.toLobby', {});
    await until(() => B.bot === null || B.bot?.seat === null, 3000, '로비').catch(() => {});
    expectTrue('꺼진 뒤 로비로 오면 나간다', !B.bot?.seat);
    b.leave();
    c.leave();
  }

  async function run() {
    log('시나리오 r179 — ★★★ 도담(가짜 머리)으로 한 게임');
    const bots = await makeBots(9);
    const ids = await Promise.all(bots.map(idOf));
    await withDb((x) => x.query(`UPDATE accounts SET is_friend = true WHERE id::text = ANY($1)`, [ids]));
    try {
      await setBot('friends');
      await Promise.all(bots.map(connect));
      const part = (a, n) => [bots.slice(a, a + n), ids.slice(a, a + n)];
      const jobs = await Promise.allSettled([play('2명+도담', ...part(0, 2), 10), play('3명+도담', ...part(2, 3), 10), play('혼자+도담', ...part(5, 1), 10)]);
      for (const j of jobs) if (j.status === 'rejected') expectTrue('게임 완주', false, String(j.reason?.stack ?? j.reason).slice(0, 400));
      await troubles(...part(6, 3)).catch((e) => expectTrue('고장 묶음', false, String(e.stack).slice(0, 400)));
    } finally {
      await withDb((x) => x.query(`DELETE FROM game_settings WHERE key = 'bot'`));
    }
    for (const b of bots) b.disconnect?.();
    return checkSummary();
  }
  return { run };
}
