// =============================================================================
// ★★★ R174 — 도중에 들어온 사람(게임마다 하나씩 · 진짜 접속) `npm run bot -- midjoin` (MIDJOIN=quiz,song,draw,liar,minigame 으로 고르기)
//   퀴즈 · 노래 · 캐치 = 지금 문제부터 맞혀 점수 · 라이어 = 지금 판만 구경 · 미니게임 = 지금 미니게임만 구경 · 노래 = 들은 기록까지 합쳐 고름 + 최종 순위 기록
// =============================================================================
export function makeR174({ Bot, withDb, sleep, expectTrue, answersForText, realIdOf, log }) {
  let no = 0;
  async function open(title, n, settings, ready) {
    const base = (no += 10);
    const bots = [];
    for (let i = 1; i <= n + 1; i += 1) { const b = new Bot(String(base + i)); await b.auth(); await b.connect(); bots.push(b); }
    const [host] = bots, late = bots[n];
    host.createRoom(title);
    await host.waitFor(() => host.snapshot !== null, 6000, '방');
    const roomId = host.snapshot.room.id;
    for (const b of bots.slice(1, n)) { b.join(roomId); await b.waitFor(() => b.snapshot?.room.id === roomId, 6000, '입장'); }
    const m = host.mark();
    host.socket.emit('lobby.updateSettings', settings);
    await host.waitFor(() => host.since(m, 'lobby.settingsUpdated').length > 0, 4000, '설정');
    const ids = await withDb(async (c) => new Map((await c.query('SELECT id::text, login_id FROM accounts WHERE login_id = ANY($1)', [bots.map((b) => b.loginId)])).rows.map((r) => [r.login_id, r.id])));
    const idOf = (b) => ids.get(b.loginId);
    await ready?.({ late, idOf, bots });
    host.socket.emit('game.start', {});
    const enter = async () => { late.join(roomId); await late.waitFor(() => late.snapshot?.room.id === roomId, 6000, '도중 입장'); };
    const scoreOf = (b) => host.snapshot?.players?.find((p) => p.accountId === idOf(b))?.score ?? 0;
    const close = async () => { for (const b of bots) { b.leave(); b.disconnect(); } await sleep(200); };
    return { bots, host, late, idOf, enter, scoreOf, close, g: host.mark() };
  }
  const got = (x, ms = 5000) => x.host.waitFor(() => x.scoreOf(x.late) > 0, ms, '점수').then(() => true, () => false);

  // ★★★ R176 — 도중 입장자는 제시어를 거의 다 봤다(캐치 난이도마다 · 라이어 전체에서 몇 개만 안 봄) → 들어온 뒤 고른 제시어가 모두 안 본 것인가
  const seenRig = (kind, keep) => {
    const rig = { fresh: [], gid: null };
    rig.ready = ({ late, idOf, bots }) => withDb(async (c) => {
      bots[0].socket.on('game.started', (p) => (rig.gid = p.gameId));
      await c.query('DELETE FROM minigame_item_experiences WHERE minigame_key = $1 AND account_id = ANY($2::bigint[])', [kind, bots.map(idOf)]);
      const rows = (await c.query(`SELECT t.id, COALESCE(t.diff, 2) d FROM topic_items t JOIN topic_sets s USING (topic) WHERE t.active AND s.active AND t.${kind} AND s.${kind} ORDER BY random()`)).rows;
      const n = {};
      rig.fresh = rows.filter((r) => { const k = kind === 'draw' ? r.d : 0; n[k] = (n[k] ?? 0) + 1; return n[k] <= keep; }).map((r) => r.id);
      await c.query('INSERT INTO minigame_item_experiences (account_id, minigame_key, item_key) SELECT $1::bigint, $2, x FROM unnest($3::text[]) x ON CONFLICT DO NOTHING', [idOf(late), kind, rows.map((r) => r.id).filter((id) => !rig.fresh.includes(id))]);
    });
    /** 판이 끝난 뒤 — 들어온 다음 판부터의 제시어 · 최종 순위 · 뒷정리 */
    rig.check = async (x, name, rounds) => {
      await sleep(1200);
      await withDb(async (c) => {
        const items = (await c.query(`SELECT round, item_id FROM ${kind}_rounds WHERE game_id = $1 ORDER BY round`, [rig.gid])).rows;
        const later = items.filter((r) => r.round > 1).map((r) => r.item_id);
        expectTrue(`★★★ ${name} — 들어온 뒤 고른 제시어가 모두 도중 입장자까지 안 본 것(R176)`, later.length === rounds - 1 && later.every((id) => rig.fresh.includes(id)), JSON.stringify({ items, fresh: rig.fresh.length }));
        const rows = (await c.query('SELECT account_id::text a, final_rank r, final_score s, is_midgame_join m FROM game_players WHERE game_id = $1', [rig.gid])).rows;
        const mine = rows.find((r) => r.a === x.idOf(x.late));
        const want = x.host.since(x.g, 'game.result')[0]?.payload.ranking.find((r) => r.accountId === x.idOf(x.late));
        expectTrue(`★★★ ${name} — 도중 입장자의 최종 순위 · 점수가 기록에 남음(R176)`, rows.length === x.bots.length && mine?.m === true && !!want && mine.r === want.rank && mine.s === want.score, JSON.stringify({ rows, want }));
        const saw = (await c.query('SELECT 1 FROM minigame_item_experiences WHERE minigame_key = $1 AND account_id = $2 AND item_key = $3', [kind, x.idOf(x.late), items[0]?.item_id])).rows.length;
        expectTrue(`★★ ${name} — 들어온 그 판의 제시어도 본 기록에 남음(R176)`, saw === 1, items[0]?.item_id);
        await c.query('DELETE FROM minigame_item_experiences WHERE minigame_key = $1 AND account_id = ANY($2::bigint[])', [kind, x.bots.map(x.idOf)]);
      });
    };
    return rig;
  };

  async function quiz() {
    const x = await open('R174 퀴즈', 2, { questionCount: 5, mode: 'quiz', minigames: false });
    await x.host.waitFor(() => x.host.since(x.g, 'question.started').length > 0, 15000, '문제');
    await x.enter();
    const q = x.late.snapshot.question;
    x.late.chat((await answersForText(q.text))[0]);
    expectTrue('★★★ 퀴즈 — 들어온 그 문제를 맞혀 점수', await got(x), `${q.index}번째 문제 · 점수 ${x.scoreOf(x.late)}`);
    await x.close();
  }

  async function draw() {
    const rig = seenRig('draw', 4);
    const x = await open('R174 캐치', 3, { questionCount: 5, mode: 'draw', minigameRounds: 3 }, rig.ready);
    const views = [];
    let now = null;
    x.host.socket.on('draw.state', (p) => (now = p.draw));
    for (const b of x.bots) b.socket.on('draw.state', (p) => p.draw?.keyword && views.push(p.draw));
    await x.host.waitFor(() => views.length > 0, 15000, '그림');
    const v = views[0];
    const D = x.bots.find((b) => x.idOf(b) === v.drawer);
    for (let i = 0; i < 3; i += 1) D.socket.emit('draw.stroke', { id: `s${i}`, color: '#2b2b2b', width: 8, pts: [10, 10, 200 + i, 300, 400, 500], round: v.round, t0: Date.now(), rr: 0 });
    await sleep(300);
    await x.enter();
    const s = x.late.snapshot.draw;
    log(`  [midjoin] 캐치 — 들어온 사람 스냅샷: 선 ${s?.strokes?.length} · 구경 ${s?.spectating} · 답 ${s?.keyword}`);
    const nStroke = s?.strokes?.length ?? 0;
    expectTrue('★★★ 캐치 — 그려진 선이 다 보임 · 참가자 · 답은 안 옴', nStroke === 3 && s.spectating === false && s.keyword === null, JSON.stringify({ n: nStroke, sp: s?.spectating }));
    const m = x.late.mark();
    x.late.chat(v.keyword);
    const ok = await got(x);
    expectTrue('★★★ 캐치 — 들어온 그 그림을 맞혀 점수 +1', ok && x.scoreOf(x.late) === 1, `점수 ${x.scoreOf(x.late)}`);
    expectTrue('캐치 — "정답이 들어간 말은 보낼 수 없어요" 거절이 없다', !x.late.since(m, 'chat.rejected').length, '');
    // 남은 두 그림은 포기로 넘기고 그림왕 투표는 모두 건너뛴다
    const over = () => x.host.since(x.g, 'game.result').length > 0;
    const end = Date.now() + 45000;
    while (!over() && Date.now() < end) {
      if (now?.phase === 'king') for (const b of x.bots) b.socket.emit('draw.kingVote', { no: null });
      else if (now?.phase === 'draw' && now.round > 1) x.bots.find((b) => x.idOf(b) === now.drawer)?.socket.emit('draw.giveUp', {});
      await sleep(300);
    }
    await rig.check(x, '캐치', 3);
    await x.close();
  }

  async function liar() {
    const rig = seenRig('liar', 4);
    const x = await open('R174 라이어', 3, { questionCount: 5, mode: 'liar', minigameRounds: 2, liarMode: 'basic', liarLaps: 1 }, rig.ready);
    let v = null; const rej = [];
    x.late.socket.on('liar.state', (p) => p.liar && (v = p.liar));
    x.late.socket.on('liar.rejected', (p) => rej.push(p.reason));
    let hv = null; x.host.socket.on('liar.state', (p) => p.liar && (hv = p.liar));
    await x.host.waitFor(() => hv?.phase === 'describe', 15000, '설명');
    await x.enter();
    const s = x.late.snapshot.liar;
    expectTrue('★★★ 라이어 — 지금 판은 구경(1/2판)', s.spectating === true && s.round === 1 && !s.participants.includes(x.idOf(x.late)), JSON.stringify({ sp: s.spectating, r: s.round }));
    x.host.socket.emit('liar.hostVote', {});
    await x.host.waitFor(() => hv.phase === 'vote', 6000, '투표');
    x.late.socket.emit('liar.vote', { target: x.idOf(x.host) });
    await x.late.waitFor(() => rej.length > 0, 3000, '거절').catch(() => {});
    expectTrue('★★ 라이어 — 구경 중 투표 = 본인에게 spectator · 표에 안 들어감', rej.join() === 'spectator' && hv.votedCount === 0, JSON.stringify({ rej, n: hv.votedCount }));
    const end = Date.now() + 45000;
    while (v?.round !== 2 && Date.now() < end) { x.host.socket.emit('liar.testStep', {}); await sleep(150); }
    expectTrue('★★★ 라이어 — 다음 판부터 참가', v?.round === 2 && v.spectating === false && v.participants.includes(x.idOf(x.late)), JSON.stringify({ r: v?.round, sp: v?.spectating }));
    const end2 = Date.now() + 45000;
    while (!x.host.since(x.g, 'game.result').length && Date.now() < end2) { x.host.socket.emit('liar.testStep', {}); await sleep(150); }
    await rig.check(x, '라이어', 2);
    await x.close();
  }

  async function minigame() {
    const x = await open('R174 미니게임', 2, { questionCount: 5, minigameOnly: true, minigameRounds: 2, minigameKeys: ['tap'] });
    const spec = [];
    x.late.socket.on('minigame.spectating', (p) => spec.push(p.token));
    let mg = null; x.host.socket.on('minigame.state', (p) => (mg = p.minigame));
    await x.host.waitFor(() => mg?.phase === 'play', 20000, '판');
    await x.enter();
    expectTrue('★★★ 미니게임 — 지금 미니게임은 구경', x.late.snapshot.minigame?.spectating === true, '');
    x.late.socket.emit('minigame.submit', { token: mg.token, roundIndex: mg.roundIndex, input: { count: 30, final: true } });
    await sleep(400);
    expectTrue('★★ 미니게임 — 구경 중 제출 = 본인에게 안내 신호 · 제출 수 0', spec.length === 1 && spec[0] === mg.token && mg.submittedCount === 0, JSON.stringify({ spec, n: mg.submittedCount }));
    const end = Date.now() + 45000;
    while (mg?.series?.index !== 2 && Date.now() < end) { x.host.socket.emit('minigame.testStep', {}); await sleep(80); }
    await sleep(300);
    const s = x.late.snapshot.minigame;
    expectTrue('★★★ 미니게임 — 다음 미니게임부터 참가', s?.series?.index === 2 && s.spectating === false && s.participants.some((p) => p.accountId === x.idOf(x.late)), JSON.stringify({ i: s?.series?.index, sp: s?.spectating }));
    await x.close();
  }

  async function song() {
    const FRESH = 6;
    let fresh = [];
    const x = await open('R174 노래', 2, { questionCount: 5, mode: 'song', songCount: 5 }, async ({ late, idOf, bots }) => withDb(async (c) => {
      const me = idOf(late), all = bots.map(idOf);
      await c.query("DELETE FROM minigame_item_experiences WHERE minigame_key IN ('song', 'songyear') AND account_id = ANY($1::bigint[])", [all]);
      // 도중 입장자는 6곡만 빼고 다 들었다
      fresh = (await c.query("SELECT item_id FROM minigame_items WHERE game = 'song' AND active ORDER BY random() LIMIT $1", [FRESH])).rows.map((r) => r.item_id);
      await c.query("INSERT INTO minigame_item_experiences (account_id, minigame_key, item_key) SELECT $1::bigint, 'song', item_id FROM minigame_items WHERE game = 'song' AND item_id <> ALL($2::text[]) ON CONFLICT DO NOTHING", [me, fresh]);
    }));
    const starts = () => x.host.since(x.g, 'question.started').map((e) => e.payload);
    await x.host.waitFor(() => starts().length > 0, 15000, '곡 1');
    const first = await realIdOf('question', starts()[0].questionId);
    await x.enter();
    const titles = async (id) => withDb(async (c) => (await c.query('SELECT payload FROM minigame_items WHERE item_id = $1', [id])).rows[0].payload.title);
    x.late.chat(await titles(first));
    expectTrue('★★★ 노래 — 들어온 그 곡을 맞혀 점수', await got(x), `점수 ${x.scoreOf(x.late)}`);
    const later = [];
    for (let i = 2; i <= 5; i += 1) {
      await x.host.waitFor(() => starts().length >= i, 15000, `곡 ${i}`);
      const id = await realIdOf('question', starts()[i - 1].questionId);
      later.push(id);
      x.late.chat(await titles(id));
    }
    log(`  [midjoin] 노래 — 안 들어 본 곡 ${fresh.join()} · 첫 곡 ${first} · 그 뒤 ${later.join()}`);
    expectTrue('★★★ 노래 — 들어온 뒤 고른 네 곡이 모두 도중 입장자까지 안 들어 본 곡', later.length === 4 && later.every((id) => fresh.includes(id)), JSON.stringify(later));
    await x.host.waitFor(() => x.host.since(x.g, 'game.result').length > 0, 15000, '결과');
    await sleep(800);
    const rows = await withDb(async (c) => (await c.query("SELECT p.account_id::text a, p.final_rank r, p.total_points t FROM minigame_players p WHERE p.run_id = (SELECT max(run_id) FROM minigame_players WHERE account_id = $1)", [x.idOf(x.host)])).rows);
    const mine = rows.find((r) => r.a === x.idOf(x.late));
    expectTrue('★★★ 노래 — 도중 입장자의 최종 순위 · 점수가 기록에 남음', rows.length === 3 && mine?.r === 1 && mine.t === x.scoreOf(x.late), JSON.stringify(rows));
    await withDb((c) => c.query("DELETE FROM minigame_item_experiences WHERE minigame_key = 'song' AND account_id = ANY($1::bigint[])", [x.bots.map(x.idOf)]));
    await x.close();
  }

  const all = { quiz, song, draw, liar, minigame };
  return async () => {
    log('시나리오 midjoin — ★★★ R174 도중에 들어온 사람');
    // 다섯 게임은 서로 다른 방 · 다른 계정이라 한 서버에서 같이 돈다
    await Promise.all((process.env.MIDJOIN ?? Object.keys(all).join()).split(',').map((k) => all[k]().catch((err) => expectTrue(`${k} 흐름`, false, String(err?.stack ?? err).slice(0, 300)))));
  };
}
