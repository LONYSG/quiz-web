// =============================================================================
// ★★★ R139 봇 시나리오(bot.mjs 가 부른다 · SCENARIOS.r139a · …)
//   r139a  1-A 혼자 하기 포기 — 포기 → 해설까지 ms(시간 초과 길과 견줌) · 목숨 3 → 2 → 1 → 판 끝 · 넘기기 아이템(목숨 그대로)과 같이 ·
//          DB solo_answers end = timeout · solo_runs.flags.giveups
//          (서버 = SOLO_TEST_TIME_MS 6초 · SOLO_TEST_NEXT_MS 150)
// =============================================================================

export function makeR139({ makeBots, withDb, sleep, expect, expectTrue, log }) {
  const idOf = async (bot) => withDb(async (c) => (await c.query(`SELECT id::text AS id FROM accounts WHERE login_id = $1`, [bot.loginId])).rows[0]?.id ?? null);

  async function r139a() {
    log('시나리오 r139a — ★★★ R139 1-A 혼자 하기 포기(시간 초과 길 · 목숨 −1 · 아이템 넘기기와 따로)');
    const [a] = await makeBots(1);
    const aId = await idOf(a);
    await withDb(async (c) => {
      await c.query(`DELETE FROM solo_runs WHERE account_id = $1`, [aId]);
      await c.query(`INSERT INTO point_grants (account_id, amount, reason, note) VALUES ($1, 100, 'admin', 'bot r139a')`, [aId]);
    });
    await a.connect();
    a.leave?.();
    await sleep(300);

    const from = a.mark();
    a.socket.emit('solo.start', { items: { hint: 0, initial: 0, skip: 1 } });
    const nextQ = async (k) => {
      await a.waitFor(() => a.since(from, 'solo.question').length >= k || a.since(from, 'solo.end').length > 0, 15000, `${k}번째 문제`);
      return a.since(from, 'solo.question')[k - 1];
    };
    const resultOf = async (n) => {
      await a.waitFor(() => a.since(from, 'solo.result').some((r) => r.n === n), 8000, `${n}번 결과`);
      return a.since(from, 'solo.result').find((r) => r.n === n);
    };
    // ① 넘기기 아이템(목숨 그대로) — 포기와 다른 길
    const q1 = await nextQ(1);
    a.socket.emit('solo.item', { n: q1.n, kind: 'skip' });
    const r1 = await resultOf(q1.n);
    expectTrue('★ 넘기기 아이템 = end skip · 목숨 3 그대로(포기와 따로)', r1.end === 'skip' && r1.lives === 3 && !r1.giveup, JSON.stringify({ end: r1.end, lives: r1.lives }));
    // ② 포기 세 번 — 목숨 3 → 2 → 1 → 0(판 끝) · 포기 → 결과 ms
    const ms = [];
    for (let k = 2; k <= 4; k += 1) {
      const q = await nextQ(k);
      await sleep(400);
      const t0 = performance.now();
      a.socket.emit('solo.giveup', { n: q.n });
      const r = await resultOf(q.n);
      ms.push(Math.round(performance.now() - t0));
      expectTrue(`★★★ 포기 ${k - 1}번째 — 틀림 · end timeout · giveup 표시 · 목숨 ${4 - k + 0}`, r.ok === false && r.end === 'timeout' && r.giveup === true && r.lives === 4 - k + 0, JSON.stringify({ end: r.end, giveup: r.giveup, lives: r.lives }));
      expectTrue(`★ 포기 ${k - 1}번째 — 정답 · 해설을 보여 준다(해설 흐름 그대로)`, typeof r.answer === 'string' && r.answer.length > 0 && 'explanation' in r, r.answer);
      if (k < 4) {
        // 같은 문제에 두 번 — 버린다(목숨이 두 번 깎이지 않음)
        a.socket.emit('solo.giveup', { n: q.n });
        await sleep(200);
        expect(`★ 같은 문제 포기 두 번 → 결과 하나`, a.since(from, 'solo.result').filter((x) => x.n === q.n).length, 1);
      }
    }
    log(`  포기 → 결과(ms): ${ms.join(' · ')}`);
    expectTrue('★★ 포기 → 해설 뜨기까지 300ms 안(같은 PC · 서버가 시간 초과 길로 곧바로)', Math.max(...ms) <= 300, ms.join(','));
    await a.waitFor(() => a.since(from, 'solo.end').length > 0, 8000, '판 끝');
    const end = a.since(from, 'solo.end')[0];
    expectTrue('★★★ 마지막 목숨에서 포기 → 판 끝(lives) · 틀린 문제 셋(포기 셋)', end.reason === 'lives' && end.wrongs.length === 3 && end.wrongs.every((w) => w.end === 'timeout'), JSON.stringify({ reason: end.reason, w: end.wrongs.length }));
    expectTrue('★ 아이템 — 넘기기 1 씀 · 돌려받음 0', end.items?.used?.skip === 1 && end.items?.refunded === 0, JSON.stringify(end.items));
    const db = await withDb(async (c) => {
      const run = (await c.query(`SELECT id, end_reason, flags FROM solo_runs WHERE account_id = $1 ORDER BY id DESC LIMIT 1`, [aId])).rows[0];
      const ans = (await c.query(`SELECT n, "end" FROM solo_answers WHERE run_id = $1 ORDER BY n`, [run.id])).rows;
      return { run, ans };
    });
    expectTrue('★★ DB solo_answers — skip 1 · timeout 3(포기는 timeout 으로 적는다 · 1부 마이그레이션 없음)', db.ans.map((x) => x.end).join(',') === 'skip,timeout,timeout,timeout', db.ans.map((x) => x.end).join(','));
    expectTrue('★★ DB solo_runs.flags.giveups = 3(포기를 가르는 칸)', db.run.flags?.giveups === 3 && db.run.end_reason === 'lives', JSON.stringify(db.run.flags));

    // ③ 시간 초과 길과 견줌 — 마감 + 0.3초 뒤 서버가 보낸 결과의 늦음(같은 resolve)
    const f2 = a.mark();
    a.socket.emit('solo.start', {});
    await a.waitFor(() => a.since(f2, 'solo.question').length > 0, 15000, '견줌 판 첫 문제');
    const tq = a.since(f2, 'solo.question')[0];
    await a.waitFor(() => a.since(f2, 'solo.result').length > 0, 12000, '시간 초과');
    const tr = a.since(f2, 'solo.result')[0];
    expectTrue('★ 시간 초과 = end timeout · giveup 없음 · 목숨 2(같은 길)', tr.end === 'timeout' && !tr.giveup && tr.lives === 2, JSON.stringify({ end: tr.end, g: tr.giveup }));
    log(`  시간 초과 결과: 문제 한도 ${tq.limitMs}ms(+여유 300) 뒤 서버가 곧바로 보냄`);
    a.socket.emit('solo.quit', {});
    await a.waitFor(() => a.since(f2, 'solo.end').length > 0, 6000, '견줌 판 끝');
    a.close?.();
    return true;
  }

  // 1-B — 로비 연습 길(minigame.practice)을 지웠다: 보내도 미니게임이 열리지 않고 방은 로비 그대로
  async function r139b() {
    log('시나리오 r139b — ★★★ R139 1-B 로비 미니게임 연습 길 없음');
    const [host, b2] = await makeBots(2);
    for (const b of [host, b2]) await b.connect();
    host.createRoom('R139 B 연습 거부');
    await host.waitFor(() => host.snapshot !== null, 6000, '방');
    b2.join(host.snapshot.room.id);
    await b2.waitFor(() => b2.snapshot?.room.id === host.snapshot.room.id, 6000, '입장');
    const m = host.mark();
    for (const key of ['reaction', 'ox', 'cake']) host.socket.emit('minigame.practice', { key });
    await sleep(2500);
    expect('★★★ minigame.practice 를 보내도 미니게임이 열리지 않는다(minigame.state 0)', host.since(m, 'minigame.state').length + b2.since(m, 'minigame.state').length, 0);
    expect('★★ 방은 로비 그대로', host.snapshot?.room.state, 'LOBBY');
    expectTrue('★ 설정이 잠기지 않는다(옛 연습은 settingsLocked)', host.snapshot?.room.settingsLocked !== true, String(host.snapshot?.room.settingsLocked));
    for (const b of [host, b2]) b.close?.();
    return true;
  }

  // 1-C — 방 종류 왕복(화면과 같은 값: shared settingsForMode) → 퀴즈 · 노래 설정 그대로 · 팀 배정 되살아남
  async function r139c() {
    log('시나리오 r139c — ★★★ R139 1-C 퀴즈 ↔ 노래 ↔ 캐치 ↔ 라이어 왕복');
    const sh = await import('../shared/dist/index.js');
    const bots = await makeBots(4);
    const [host] = bots;
    for (const b of bots) await b.connect();
    host.createRoom('R139 C 왕복');
    await host.waitFor(() => host.snapshot !== null, 6000, '방');
    for (const b of bots.slice(1)) {
      b.join(host.snapshot.room.id);
      await b.waitFor(() => b.snapshot?.room.id === host.snapshot.room.id, 6000, '입장');
    }
    const send = async (next, label) => {
      const m = host.mark();
      const v = sh.validateRoomSettings(next, { trim: host.snapshot.site?.trim ?? sh.TRIM });
      host.socket.emit('lobby.updateSettings', v.ok ? v.settings : next);
      await host.waitFor(() => host.since(m, 'lobby.settingsUpdated').length > 0 || host.since(m, 'error').length > 0, 4000, label);
      const err = host.since(m, 'error')[0];
      expectTrue(`★ ${label} — 서버가 받는다`, !err, JSON.stringify(err ?? ''));
      await sleep(150);
      return host.snapshot.room.settings;
    };
    const QK = ['questionCount', 'level', 'topics', 'minigames', 'minigameKeys', 'teamMode'];
    const pick = (st, ks) => JSON.stringify(Object.fromEntries(ks.map((k) => [k, st[k]])));
    let st = await send({ ...host.snapshot.room.settings, questionCount: 25, level: 'advanced', topics: ['korea', 'science', 'media'], minigames: true, minigameKeys: ['reaction', 'cake', 'blackjack'], teamMode: true }, '퀴즈 설정 바꿈');
    const q0 = pick(st, QK);
    const teams0 = host.snapshot.players.map((p) => p.team).join(',');
    expectTrue('★ 팀전 켜면 팀 배정', /blue/.test(teams0) && /red/.test(teams0), teams0);
    st = await send(sh.settingsForMode(st, 'song'), '노래로');
    st = await send({ ...st, songCount: 15, songCategories: ['kr', 'pop'] }, '노래 설정 바꿈');
    const s0 = pick(st, ['songCount', 'songCategories']);
    st = await send(sh.settingsForMode(st, 'draw', { drawRounds: () => 10 }), '캐치로');
    expectTrue('★ 캐치 — 팀 딱지 안 보냄(팀전 꺼진 것으로 읽음)', host.snapshot.players.every((p) => p.team === null), host.snapshot.players.map((p) => p.team).join(','));
    st = await send(sh.settingsForMode(st, 'liar', { liarRounds: () => 3 }), '라이어로');
    st = await send(sh.settingsForMode(st, 'quiz'), '퀴즈로');
    expect('★★★ 퀴즈로 돌아오면 처음 퀴즈 설정 그대로(문제 수 · 난이도 · 분야 · 미니게임 · 종류 · 팀)', pick(st, QK), q0);
    expect('★★ 팀 배정도 그대로 되살아남', host.snapshot.players.map((p) => p.team).join(','), teams0);
    st = await send(sh.settingsForMode(st, 'song'), '다시 노래로');
    expect('★★★ 노래로 가면 노래 설정 그대로', pick(st, ['songCount', 'songCategories']), s0);
    for (const b of bots) b.close?.();
    return true;
  }

  return { r139a, r139b, r139c };
}
