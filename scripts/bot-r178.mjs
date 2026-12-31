// =============================================================================
// ★★★ R178 봇 시나리오 — 도담의 자리 + 채팅 기록 (bot.mjs 가 부른다 · SCENARIOS.r178)
//   ① 꺼짐: 흔적 없음 · 못 넣음  ② 넣기 · 빼기 · 거절 · 정원 · 다시 붙기 · 늦게 온 사람 · 방장 넘기기  ③ 관리 쪽에서 켜고 끄기(서버를 다시 켜지 않고)
//   ④ 캐치마인드 두 방 동시(도담 있음 / 없음) — 결과 · 기록 · 포인트가 같다  ⑤ 게임 중 방장이 지인 아닌 사람으로 → 로비에서 나감 · 마지막 사람 퇴장
//   ⑥ 채팅 기록: 갈래마다 한 줄 · DB 가 막혀도 채팅은 나감 · 서버를 끌 때 비움 · 하루 통계 · 90일 지우기 · 통계 스크립트
// =============================================================================
import { spawnSync } from 'node:child_process';
import pg from 'pg';
import { DEFAULT_BOT_SETTINGS } from '../shared/dist/index.js';

export const R178_SECRET = 'r178-check-internal-secret-0123456789abcdef';

export function makeR178({ makeBots, withDb, sleep, expectTrue, checkSummary, answersForText, log, restartServer, BASE, DATABASE_URL }) {
  const rowsOf = (sql, p = []) => withDb(async (c) => (await c.query(sql, p)).rows);
  const internal = (path) => fetch(`${BASE}/internal/admin${path}`, { method: 'POST', headers: { 'x-admin-internal': R178_SECRET, 'content-type': 'application/json' }, body: '{}' });
  /** 관리 페이지가 하는 일과 같다 — 표에 쓰고 · 게임 서버에 다시 읽으라고 */
  const setBot = async (patch, tell = true) => {
    await withDb((c) => c.query(`INSERT INTO game_settings (key, value) VALUES ('bot', $1::jsonb) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`, [JSON.stringify({ ...DEFAULT_BOT_SETTINGS, price: 0, ...patch })]));
    if (tell) await internal('/bot-settings');
    await sleep(150);
  };
  const seen = new WeakMap();
  /** 봇 칸 · 오류를 계속 받아 적는다(연결할 때마다) */
  async function connect(b) {
    await b.connect();
    const s = { bot: undefined, errors: [], system: [], list: null };
    seen.set(b, s);
    b.socket.on('room.state', (x) => (s.bot = x.bot ?? null));
    b.socket.on('room.bot', (x) => (s.bot = x));
    b.socket.on('error', (e) => s.errors.push(e.message));
    b.socket.on('chat.message', (m) => m.system && s.system.push(m.text));
    b.socket.on('directory.list', (l) => (s.list = l));
    return s;
  }
  const of = (b) => seen.get(b);
  const ask = async (b, ev) => {
    const n = of(b).errors.length;
    b.socket.emit(ev, {});
    await sleep(200);
    return of(b).errors[n] ?? null;
  };
  async function enter(b, roomId) {
    b.join(roomId);
    await b.waitFor(() => b.snapshot?.room.id === roomId, 6000, '입장');
    await sleep(100);
  }
  async function room(host, title, mode, extra = {}) {
    host.snapshot = null;
    host.socket.emit('room.create', { title, kind: mode === 'liar' ? 'liar' : mode === 'draw' ? 'draw' : 'quiz', maxPlayers: extra.max ?? 8 });
    await host.waitFor(() => host.snapshot !== null, 6000, '방');
    host.socket.emit('lobby.updateSettings', { questionCount: 5, mode, minigameRounds: 3, ...(extra.settings ?? {}) });
    await sleep(250);
    return host.snapshot.room.id;
  }
  const idOf = async (b) => (await rowsOf(`SELECT id::text FROM accounts WHERE login_id = $1`, [b.loginId]))[0].id;
  const start = async (host) => {
    const g = host.mark();
    host.socket.emit('game.start', {});
    await host.waitFor(() => host.since(g, 'game.started').length > 0, 12000, '시작');
    return host.since(g, 'game.started')[0].gameId;
  };

  /** 캐치마인드 한 판을 정해진 대로 끝까지(그리는 순서 = 입장순) — 그림마다 다음 사람이 맞힘 · 그림왕은 모두 1번에 */
  async function drawGame(bots) {
    const [host] = bots;
    const ids = await Promise.all(bots.map(idOf));
    const views = new Map(bots.map((b) => [b, null]));
    let result = null;
    for (const b of bots) b.socket.on('draw.state', (p) => p.draw && views.set(b, p.draw));
    host.socket.on('game.result', (r) => (result = r.result ?? r));
    const gameId = await start(host);
    for (let r = 1; r <= 3; r += 1) {
      await host.waitFor(() => views.get(host)?.round === r && views.get(host).phase === 'draw', 15000, `그림 ${r}`);
      const di = ids.indexOf(views.get(host).drawer);
      const D = bots[di];
      await D.waitFor(() => views.get(D)?.round === r && views.get(D).keyword, 3000, '제시어');
      D.socket.emit('draw.stroke', { id: `s${r}`, color: '#111111', width: 6, pts: [100, 100, 400, 300] });
      if (r === 1) D.socket.emit('chat.send', { text: views.get(D).keyword, epoch: null }); // 출제자가 제시어를 침 → 거절
      await sleep(400);
      bots[(di + 1) % 3].socket.emit('chat.send', { text: views.get(D).keyword, epoch: null });
    }
    await host.waitFor(() => views.get(host)?.phase === 'king', 15000, '그림왕');
    const no = 1;
    const maker = views.get(host).drawings?.[0]?.drawer ?? ids[0];
    bots.forEach((b, i) => b.socket.emit('draw.kingVote', { no: ids[i] === maker ? null : no }));
    await host.waitFor(() => result !== null, 25000, '결과');
    await sleep(600);
    const at = (id) => ids.indexOf(id);
    const players = await rowsOf(`SELECT account_id::text id, final_score FROM game_players WHERE game_id = $1`, [gameId]);
    const rounds = await rowsOf(`SELECT * FROM draw_rounds WHERE game_id = $1 ORDER BY id`, [gameId]);
    const game = (await rowsOf(`SELECT end_reason, mode, ended_question_count FROM games WHERE id = $1`, [gameId]))[0];
    const grants = await rowsOf(`SELECT account_id::text id, amount, reason FROM point_grants WHERE ref_type = 'game' AND ref_id = $1`, [gameId]);
    return {
      gameId,
      shape: {
        ranking: result.ranking.map((x) => [x.rank, at(x.accountId), x.score]),
        stats: result.playerStats.map((x) => [at(x.accountId), x.correct]),
        king: result.drawKing && [at(result.drawKing.accountId), result.drawKing.votes, result.drawKing.round],
        end: result.endReason,
        players: players.map((p) => [at(p.id), p.final_score]).sort(),
        drawers: rounds.map((x) => at(String(x.drawer_account_id))),
        outcomes: rounds.map((x) => x.outcome),
        joined: rounds.map((x) => (Array.isArray(x.participants) ? x.participants.map((a) => at(String(a))) : x.participants)),
        game,
        grants: grants.map((g) => [at(g.id), g.amount, g.reason]).sort(),
      },
    };
  }

  /** 봇 n명 · a · b · d = 지인 · 설정 · 채팅 기록 비움 · 이어서 연결 */
  async function setup(n) {
    const bots = await makeBots(n);
    const ids = await Promise.all(bots.map(idOf));
    touched = ids;
    await withDb(async (x) => {
      await x.query(`UPDATE accounts SET is_friend = (id::text = ANY($1)) WHERE id::text = ANY($2)`, [[ids[0], ids[1], ids[3]].filter(Boolean), ids]);
      await x.query(`DELETE FROM chat_logs WHERE account_id::text = ANY($1)`, [ids]);
      await x.query(`DELETE FROM game_settings WHERE key = 'bot'`);
    });
    await internal('/bot-settings');
    await Promise.all(bots.map(connect));
    return { bots, ids };
  }
  /** 검사 DB 에 바꾼 것을 되돌린다 — 도중에 멈춰도(다른 봇이 같은 계정 · 설정을 쓴다) */
  let touched = [];
  async function restore() {
    const ids = touched;
    await withDb(async (x) => {
      await x.query(`DELETE FROM game_settings WHERE key = 'bot'`);
      await x.query(`DELETE FROM chat_logs WHERE room_id LIKE 'r178-%'`);
      await x.query(`UPDATE accounts SET stat_exclude = 'bot' WHERE id::text = ANY($1)`, [ids]);
    });
  }
  const guarded = (fn) => async () => {
    try {
      return await fn();
    } finally {
      await restore();
    }
  };
  function finish(bots) {
    for (const x of bots) x.disconnect?.();
    return checkSummary();
  }

  /** ①~⑤ 자리 + 한 판 */
  async function seatPart() {
    log('시나리오 r178 — ★★★ 도담의 자리 · 캐치마인드 두 방 동시');
    const { bots, ids } = await setup(6);
    const [a, b, c, d, e, f] = bots;
    const seat = (x) => of(x).bot?.seat ?? null;

    // ── ① 꺼짐
    let R = await room(a, 'R178 자리', 'draw', { max: 3 });
    await enter(b, R);
    expectTrue('꺼짐 — 방 상태에 봇 칸이 없다(방장도)', of(a).bot === null && of(b).bot === null, of(a).bot);
    expectTrue('꺼짐 — 서버가 넣기를 거절', /부를 수 없어요/.test(await ask(a, 'room.botAdd')) && !seat(a));

    // ── ③ 켜기(관리 쪽) — 서버를 다시 켜지 않고 단추가 뜬다
    await setBot({ open: 'friends' });
    expectTrue('지인으로 켜면 — 지인 방장에게만 단추(canAdd)', of(a).bot?.canAdd === true && !of(b).bot?.canAdd, [of(a).bot, of(b).bot]);
    // ── ② 넣기
    expectTrue('손님(방장 아님)은 못 넣음', /방장만/.test(await ask(b, 'room.botAdd')) && !seat(a));
    expectTrue('넣기 — 두 사람 다 같은 자리를 본다 · 색이 사람과 다름', (await ask(a, 'room.botAdd')) === null && seat(a)?.name === '도담' && JSON.stringify(seat(a)) === JSON.stringify(seat(b)) && !a.snapshot.players.some((p) => p.colorIndex === seat(a).colorIndex), seat(a));
    expectTrue('사람 명단 · 접속 수에는 없다', a.snapshot.players.length === 2 && a.snapshot.room.activeCount === 2);
    expectTrue('시스템 줄 하나', of(b).system.filter((t) => t === 'AI 도담 님이 입장했습니다.').length === 1, of(b).system);
    expectTrue('두 번째는 거절', /이미 있어요/.test(await ask(a, 'room.botAdd')));
    d.socket.emit('directory.watch', { kind: 'draw' });
    await sleep(300);
    const item = of(d).list?.rooms.find((r) => r.title === 'R178 자리');
    expectTrue('방 목록 — 3/3 · AI 표시', item?.players === 3 && item?.ai === 1 && item?.max === 3, item);
    const n0 = of(d).errors.length;
    d.join(R);
    await sleep(300);
    expectTrue('도담 때문에 꽉 차면 사람도 "가득 찼어요"', /가득 찼/.test(of(d).errors[n0] ?? ''), of(d).errors);
    a.socket.emit('room.updateAccess', { maxPlayers: 2 });
    await sleep(200);
    expectTrue('정원을 찬 자리(3)보다 작게 못 줄인다', a.snapshot.room.maxPlayers === 3 && /3명부터/.test(of(a).errors.at(-1) ?? ''), of(a).errors.at(-1));
    a.socket.emit('host.transfer', { accountId: 'bot' });
    a.socket.emit('host.kick', { accountId: 'bot' });
    await sleep(200);
    expectTrue('도담은 방장 넘기기 · 강퇴 대상이 아니다', a.snapshot.room.hostAccountId === ids[0] && seat(a) !== null);
    // 다시 붙기 · 새로고침
    const before = JSON.stringify(seat(b));
    b.disconnect();
    await sleep(200);
    await connect(b);
    await b.waitFor(() => of(b).bot !== undefined, 4000, '다시 붙음');
    expectTrue('재접속해도 같은 자리', JSON.stringify(seat(b)) === before, seat(b));
    // 늦게 온 사람
    a.socket.emit('room.updateAccess', { maxPlayers: 5 });
    await sleep(150);
    await enter(c, R);
    expectTrue('늦게 온 사람도 같은 자리를 본다', JSON.stringify(seat(c)) === before, seat(c));
    // 방장 넘기기: 지인(b) → 남음 · 지인 아님(c) → 나감
    a.socket.emit('host.transfer', { accountId: ids[1] });
    await sleep(250);
    expectTrue('지인에게 넘기면 남고 단추가 옮겨 간다', seat(b) && of(b).bot.canAdd === true && of(a).bot.canAdd === false, [of(a).bot, of(b).bot]);
    b.socket.emit('host.transfer', { accountId: ids[2] });
    await sleep(250);
    expectTrue('지인 아닌 사람에게 넘기면 조용히 한 줄로 나간다', !seat(a) && of(a).system.filter((t) => t === 'AI 도담 님이 나갔습니다.').length === 1, of(a).system.slice(-3));
    expectTrue('지인 아닌 방장은 못 넣음', /부를 수 없어요/.test(await ask(c, 'room.botAdd')));
    c.socket.emit('host.transfer', { accountId: ids[0] });
    await sleep(200);
    // 방식 · 빼기
    await ask(a, 'room.botAdd');
    a.socket.emit('lobby.updateSettings', { questionCount: 5, mode: 'liar' });
    await sleep(250);
    expectTrue('방식을 바꾸면 나간다 · 그 방식에서는 못 넣음', !seat(a) && /캐치마인드 방에만/.test(await ask(a, 'room.botAdd')), [seat(a), of(a).errors.slice(-3)]);
    a.socket.emit('lobby.updateSettings', { questionCount: 5, mode: 'draw' });
    await sleep(200);
    await ask(a, 'room.botAdd');
    expectTrue('방장 아닌 사람은 못 뺀다', /방장만/.test(await ask(b, 'room.botRemove')) && seat(a) !== null);
    expectTrue('방장이 뺀다', (await ask(a, 'room.botRemove')) === null && !seat(a) && !seat(b));
    // 나만
    await setBot({ open: 'owner', ownerId: ids[1] });
    expectTrue('나만 — 다른 계정의 지인 방장은 못 넣음 · 단추 없음', /부를 수 없어요/.test(await ask(a, 'room.botAdd')) && of(a).bot === null, of(a).bot);
    await setBot({ open: 'owner', ownerId: ids[0] });
    expectTrue('나만 — 정한 계정은 넣는다', (await ask(a, 'room.botAdd')) === null && seat(a) !== null);
    // 깨진 설정 = 꺼짐(알림 없이도 넣을 때 새로 읽는다)
    await ask(a, 'room.botRemove');
    await withDb((x) => x.query(`UPDATE game_settings SET value = '{"open":"friends","price":-1}' WHERE key = 'bot'`));
    expectTrue('깨진 설정 = 꺼짐 · 알림이 없어도 넣을 때 새로 읽는다', /부를 수 없어요/.test(await ask(a, 'room.botAdd')) && !seat(a));
    await setBot({ open: 'friends' });

    // ── ④ 두 방 동시 한 판(가: a b c + 도담 · 나: d e f)
    const R2 = await room(d, 'R178 도담 없음', 'draw');
    await enter(e, R2);
    await enter(f, R2);
    await ask(a, 'room.botAdd');
    await withDb((x) => x.query(`UPDATE accounts SET stat_exclude = 'exception' WHERE id::text = ANY($1)`, [ids])); // 봇 딱지면 포인트가 안 간다 → 견줄 수 있게
    const [g1, g2] = await Promise.all([drawGame([a, b, c]), drawGame([d, e, f])]);
    expectTrue('★★★ 두 방 동시 한 판 — 순위 · 사람별 · 그림왕 · 참가 기록 · 그림 기록 · 포인트가 도담 없는 판과 같다', JSON.stringify(g1.shape) === JSON.stringify(g2.shape), { with: g1.shape, without: g2.shape });
    log(`  [r178] 판 모양 ${JSON.stringify(g1.shape)}`);
    expectTrue('게임이 끝나도 도담은 앉아 있다 · 다른 방에는 없다', seat(a) !== null && of(d).bot?.seat === null);

    // ── ⑤ 게임 중: 끄기 · 방장이 나가 지인 아닌 사람이 방장
    a.socket.emit('game.toLobby', {});
    d.socket.emit('game.toLobby', {});
    await sleep(300);
    a.socket.emit('host.transfer', { accountId: ids[1] }); // 순서 정리: 방장 b · 다음 후보 a → c 가 되게 a 를 내보낸다
    await sleep(150);
    a.leave();
    await sleep(200);
    expectTrue('로비로 돌아와도 지인 방장이면 남는다', seat(b) !== null);
    const out = of(c).system.length;
    await start(b);
    expectTrue('게임 중에는 못 넣고 못 뺀다', /기다리는 동안/.test(await ask(b, 'room.botRemove')) && seat(b) !== null);
    await setBot({ open: 'off' });
    expectTrue('게임 중에 끄면 — 그 게임 동안 남는다', seat(c) !== null);
    c.socket.emit('chat.send', { text: '끄고도 떠들기', epoch: null });
    b.socket.emit('host.transfer', { accountId: ids[2] });
    await sleep(200);
    expectTrue('게임 중 방장이 지인 아닌 사람으로 바뀌어도 남는다', seat(c) !== null);
    c.socket.emit('host.forceEnd', {});
    await sleep(300);
    c.socket.emit('game.toLobby', {});
    await sleep(400);
    expectTrue('로비로 돌아오면 한 줄로 나간다', !seat(c) && of(c).system.slice(out).filter((t) => t === 'AI 도담 님이 나갔습니다.').length === 1, of(c).system.slice(out));
    b.leave();
    c.leave();
    await sleep(300);
    // 마지막 사람이 나가면 도담이 있어도 방이 닫힌다
    await setBot({ open: 'friends' });
    e.leave();
    f.leave();
    await sleep(200);
    await ask(d, 'room.botAdd');
    const cd = d.mark();
    expectTrue('혼자 + 도담 — 사람 한 명으로 시작한다(★ R179)', (await ask(d, 'game.start')) === null && d.since(cd, 'game.countdownStarted').length === 1, of(d).errors.at(-1));
    d.leave();
    await sleep(400);
    expectTrue('마지막 사람이 나가면 방이 닫힌다', (await fetch(`${BASE}/debug/room/${R2}`)).status === 404 && (await rowsOf(`SELECT closed_at FROM rooms WHERE id = $1`, [R2]))[0].closed_at !== null);

    await sleep(3200);
    const drawLogs = await rowsOf(`SELECT kind, reason, phase, item_no, speaker, mode, text FROM chat_logs WHERE game_id = $1 ORDER BY id`, [g1.gameId]);
    expectTrue('캐치 — 정답 세 줄(채팅에 안 보인 글) · 거절 한 줄(제시어) · 몇 번째 그림', drawLogs.filter((x) => x.kind === 'answer' && x.speaker === 'person').map((x) => x.item_no).join() === '1,2,3' && drawLogs.filter((x) => x.kind === 'reject' && x.reason === 'keyword' && x.item_no === 1).length === 1 && drawLogs.every((x) => x.mode === 'draw' && x.phase === 'DRAW:draw'), drawLogs);

    return finish(bots);
  }

  /** ⑥ 채팅 기록 */
  async function chatPart() {
    log('시나리오 r178chat — ★★★ 채팅 기록');
    const { bots, ids } = await setup(3);
    const [a, b, c] = bots;
    // 퀴즈: 보통 · 정답 · 가려진 글 · 이모티콘 · 도배
    const Q = await room(a, 'R178 퀴즈', 'quiz');
    await enter(b, Q);
    a.socket.emit('chat.send', { text: '로비 인사', epoch: null });
    a.socket.emit('emoji.send', { emojiId: 1 });
    a.socket.emit('chat.send', { text: '😂😂', epoch: null });
    await sleep(200);
    const qg = await start(a);
    await a.waitQuestion(1);
    const q1 = a.snapshot.question;
    const ans = (await answersForText(q1.text))[0];
    a.socket.emit('chat.send', { text: '틀린말', epoch: q1.epoch });
    a.socket.emit('chat.send', { text: ans, epoch: q1.epoch });
    await sleep(3600);
    const ql = await rowsOf(`SELECT kind, phase, item_no, text, emoji_ids, game_id::text g FROM chat_logs WHERE room_id = $1 ORDER BY id`, [Q]);
    const has = (k, t, p) => ql.filter((x) => x.kind === k && (t === null || x.text === t) && x.phase === p).length;
    expectTrue('퀴즈 — 로비 인사 · 이모티콘 둘 · 틀린 말 · 정답이 갈래마다 한 줄', has('chat', '로비 인사', 'LOBBY') === 1 && has('emoji', null, 'LOBBY') === 2 && has('chat', '틀린말', 'QUESTION_ACTIVE') === 1 && has('answer', ans, 'QUESTION_ACTIVE') === 1 && ql.find((x) => x.kind === 'answer').item_no === 1 && ql.find((x) => x.kind === 'answer').g === qg, ql);
    for (let i = 0; i < 9; i += 1) b.socket.emit('chat.send', { text: `도배${i}`, epoch: null });
    await sleep(300);
    const shown = b.events.filter((x) => x.type === 'chat' && /^도배/.test(x.text)).length;

    // DB 가 막혀 있어도 채팅은 바로 나간다
    const lock = new pg.Client({ connectionString: DATABASE_URL });
    await lock.connect();
    await lock.query('BEGIN');
    await lock.query('LOCK TABLE chat_logs IN ACCESS EXCLUSIVE MODE');
    await sleep(5500); // 도배 잠금이 풀리게
    const t0 = Date.now();
    const m = a.mark();
    b.socket.emit('chat.send', { text: '막힌 동안', epoch: null });
    await a.waitFor(() => a.since(m, 'chat').some((x) => x.text === '막힌 동안'), 2000, '채팅').catch(() => {});
    const took = Date.now() - t0;
    expectTrue('기록 표가 막혀 있어도 채팅이 바로 나간다(0.2초 안)', took < 200, `${took}ms`);
    await sleep(4000);
    const t1 = Date.now();
    const m2 = a.mark();
    b.socket.emit('chat.send', { text: '쓰는 중에도', epoch: null });
    await a.waitFor(() => a.since(m2, 'chat').some((x) => x.text === '쓰는 중에도'), 2000, '채팅').catch(() => {});
    expectTrue('쓰기가 DB 에서 기다리는 중에도 채팅이 바로 나간다', Date.now() - t1 < 200, `${Date.now() - t1}ms`);
    await lock.query('ROLLBACK');
    await lock.end();
    await sleep(3600);
    const bl = await rowsOf(`SELECT text FROM chat_logs WHERE room_id = $1 AND account_id = $2 ORDER BY id`, [Q, ids[1]]);
    expectTrue('풀리면 밀린 글이 다 남는다 · 도배로 버린 것은 없다', bl.filter((x) => /^도배/.test(x.text)).length === shown && shown < 9 && ['막힌 동안', '쓰는 중에도'].every((t) => bl.filter((x) => x.text === t).length === 1), { shown, bl: bl.map((x) => x.text) });

    // 가려진 글: a 가 이미 본 문제에서 정답을 침(경험 기록을 전 문항에 넣는다)
    a.socket.emit('host.forceEnd', {});
    await sleep(300);
    a.socket.emit('game.toLobby', {});
    await sleep(300);
    await withDb((x) => x.query(`INSERT INTO question_experiences (account_id, question_id) SELECT $1, id FROM questions WHERE is_active ON CONFLICT DO NOTHING`, [ids[0]]));
    await start(a);
    await a.waitFor(() => a.snapshot.question?.index === 1 && a.snapshot.question.epoch, 6000, '문제');
    const q2 = a.snapshot.question;
    const ans2 = (await answersForText(q2.text))[0];
    const m3 = b.mark();
    a.socket.emit('chat.send', { text: `답은 ${ans2}`, epoch: q2.epoch });
    await sleep(300);
    // 바로 끈다 — 3초를 안 기다리고 서버를 끔 → 남은 줄을 쓰고 꺼진다
    const maskedShown = b.since(m3, 'chat').find((x) => x.accountId === ids[0]);
    await restartServer({ graceful: true });
    const ml = await rowsOf(`SELECT kind, text FROM chat_logs WHERE room_id = $1 AND text = $2`, [Q, `답은 ${ans2}`]);
    expectTrue('서버를 끌 때 남은 글을 쓴다 · 가려진 글은 원문으로(남에게는 가려짐)', ml.length === 1 && ml[0].kind === 'masked' && maskedShown?.masked === true && !maskedShown.text.includes(ans2), JSON.stringify({ ans2, ml, maskedShown }));
    await withDb((x) => x.query(`DELETE FROM question_experiences WHERE account_id = $1`, [ids[0]]));

    // 라이어: 설명 · 거절(제시어)
    for (const x of [a, b, c]) await connect(x);
    const L = await room(a, 'R178 라이어', 'liar');
    await enter(b, L);
    await enter(c, L);
    const lv = new Map();
    for (const x of [a, b, c]) x.socket.on('liar.state', (p) => p.liar && lv.set(x, p.liar));
    await start(a);
    await a.waitFor(() => lv.get(a)?.phase === 'describe', 15000, '설명');
    const S = [a, b, c].find((x, i) => ids[i] === lv.get(a).turn);
    const citizen = [a, b, c].find((x) => lv.get(x)?.keyword);
    citizen.socket.emit('chat.send', { text: lv.get(citizen).keyword, epoch: null });
    await sleep(200);
    S.socket.emit('chat.send', { text: '내 설명이에요', epoch: null });
    await sleep(3600);
    const ll = await rowsOf(`SELECT kind, reason, phase, item_no, text FROM chat_logs WHERE room_id = $1 ORDER BY id`, [L]);
    expectTrue('라이어 — 제시어를 친 글은 거절 · 설명은 설명으로', ll.some((x) => x.kind === 'reject' && x.reason === 'keyword' && x.phase === 'LIAR:describe') && ll.some((x) => x.kind === 'say' && x.text === '내 설명이에요' && x.item_no === 1), ll);
    a.socket.emit('host.forceEnd', {});

    // ── 하루 통계 · 90일 지우기 · 계정 지우기(서버 dist 의 함수를 이 DB 에 바로)
    process.env.DATABASE_URL = DATABASE_URL;
    const daily = await import('../server/dist/chatlog/daily.js');
    await withDb(async (x) => {
      await x.query(`DELETE FROM chat_daily`);
      await x.query(`DELETE FROM chat_logs WHERE room_id LIKE 'r178-%'`);
      const ins = `INSERT INTO chat_logs (at, room_id, mode, phase, speaker, account_id, kind, text) VALUES (now() - make_interval(days => $1), 'r178-old', 'draw', 'LOBBY', $2, $3, $4, '옛말')`;
      await x.query(ins, [95, 'person', ids[0], 'chat']);
      await x.query(ins, [95, 'person', ids[0], 'answer']);
      await x.query(ins, [95, 'person', ids[1], 'chat']);
      await x.query(ins, [95, 'bot', null, 'chat']);
      await x.query(ins, [89, 'person', ids[0], 'chat']);
      await x.query(`UPDATE accounts SET stat_exclude = NULL WHERE id = $1`, [ids[0]]);
    });
    await daily.runChatDaily();
    const left = await rowsOf(`SELECT (now()::date - at::date) d FROM chat_logs WHERE room_id = 'r178-old'`);
    const st = await rowsOf(`SELECT who, kind, messages, speakers FROM chat_daily WHERE day = ((now() - interval '95 days') AT TIME ZONE 'Asia/Seoul')::date ORDER BY who, kind`);
    const want = [['bot', '*', 1, 1], ['bot', 'chat', 1, 1], ['excluded', '*', 1, 1], ['excluded', 'chat', 1, 1], ['people', '*', 2, 1], ['people', 'answer', 1, 1], ['people', 'chat', 1, 1]];
    expectTrue('90일 지난 원문만 지움 · 하루 통계(사람 · 뺀 사람 · 봇 따로)', left.length === 1 && JSON.stringify(st.map((x) => [x.who, x.kind, x.messages, x.speakers]).sort()) === JSON.stringify(want.sort()), { left, st });
    const today = await rowsOf(`SELECT count(*)::int n FROM chat_daily WHERE day = (now() AT TIME ZONE 'Asia/Seoul')::date`);
    const again = await daily.runChatDaily();
    expectTrue('오늘은 아직 세지 않는다 · 두 번 돌려도 같다', today[0].n === 0 && again.rows === 0 && again.pruned === 0, { today, again });

    const s = spawnSync(process.execPath, ['scripts/chat-stats.mjs', '--with-excluded'], { env: { ...process.env, DATABASE_URL }, encoding: 'utf8' });
    log(s.stdout);
    expectTrue('통계 스크립트 — 돌고 · 닉네임 · 아이디가 안 찍힌다', s.status === 0 && /퀴즈/.test(s.stdout) && /라이어/.test(s.stdout) && !bots.some((x) => s.stdout.includes(x.nickname) || s.stdout.includes(x.loginId)), s.stderr);
    const gone = await withDb(async (x) => {
      const id = (await x.query(`INSERT INTO accounts (login_id, password_hash, nickname) VALUES ('r178_gone', 'x', 'r178지움') RETURNING id::text`)).rows[0].id;
      await x.query(`INSERT INTO chat_logs (at, room_id, mode, phase, account_id, kind, text) VALUES (now(), 'r178-old', 'quiz', 'LOBBY', $1, 'chat', '지울 글')`, [id]);
      await x.query(`DELETE FROM accounts WHERE id = $1`, [id]);
      return (await x.query(`SELECT count(*)::int n FROM chat_logs WHERE account_id = $1`, [id])).rows[0].n;
    });
    expectTrue('계정을 지우면 그 사람 글도 지워진다', gone === 0);

    return finish(bots);
  }
  return { seatPart: guarded(seatPart), chatPart: guarded(chatPart) };
}
