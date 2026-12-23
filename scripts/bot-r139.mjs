// =============================================================================
// ★★★ R139 봇 시나리오(bot.mjs 가 부른다 · SCENARIOS.r139a · …)
//   r139a  1-A 혼자 하기 포기 — 포기 → 해설까지 ms(시간 초과 길과 견줌) · 목숨 3 → 2 → 1 → 판 끝 · 넘기기 아이템(목숨 그대로)과 같이 ·
//          DB solo_answers end = timeout · solo_runs.flags.giveups
//          (서버 = SOLO_TEST_TIME_MS 6초 · SOLO_TEST_NEXT_MS 150)
// =============================================================================

export function makeR139({ makeBots, withDb, sleep, expect, expectTrue, log, topicsLoad }) {
  const idOf = async (bot) => (bot.isGuest ? String(bot.accountId) : null) ?? withDb(async (c) => (await c.query(`SELECT id::text AS id FROM accounts WHERE login_id = $1`, [bot.loginId])).rows[0]?.id ?? null);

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

  // ─────────────────────────────────────────────────────────────────────────────
  // 2-A 라이어 규칙 — 한 판 전 흐름(n 명 · basic | fool) · 3라운드:
  //   R1 설명(첫 사람은 미제출) → 토론 끝 전원(한 명 취소 뒤 다시) → 전원 라이어 지목 → 변론(라이어 글 둘) → 죽인다 → 맞히기 = "정답은 ○○인가요?"(널널한 판정) → 시민 승 · 찍은 사람 +2 · 라이어 +1
  //   R2 동점 → 동점 창 → 전원 재투표로 시민 지목 → 죽인다 → 시민을 죽임 → 라이어 오타 답 → 이의제기 → 인정 → 라이어 3 + 1
  //   R3 동점 → 재투표도 동점 → 못 찾음 → 답 없음 → 라이어 3
  // ─────────────────────────────────────────────────────────────────────────────
  async function r139liar(n, mode) {
    log(`시나리오 r139liar — ★★★ R139 2-A 라이어 규칙 ${n}명 · ${mode}`);
    if (mode === 'fool' && topicsLoad) topicsLoad(['--apply', '--allow-candidate']); // 바보형 낱말(fool)이 검사 DB 에 있게(옛 liarfool 과 같게)
    const bots = await makeBots(n);
    const [host] = bots;
    for (const b of bots) await b.connect();
    host.createRoom(`R139 라이어 ${n}`);
    await host.waitFor(() => host.snapshot !== null, 6000, '방');
    const roomId = host.snapshot.room.id;
    for (const b of bots.slice(1)) {
      b.join(roomId);
      await b.waitFor(() => b.snapshot?.room.id === roomId, 6000, '입장');
    }
    const ids = await withDb(async (c) => new Map((await c.query(`SELECT id::text, login_id FROM accounts WHERE login_id = ANY($1)`, [bots.map((b) => b.loginId)])).rows.map((r) => [r.login_id, r.id])));
    const idOf = (b) => (b.isGuest ? String(b.accountId) : ids.get(b.loginId)); // ★ R162 — 손님 봇은 login_id 가 없다
    const byId = new Map(bots.map((b) => [idOf(b), b]));
    let m = host.mark();
    host.socket.emit('lobby.updateSettings', { questionCount: 5, mode: 'liar', minigameRounds: 3, liarMode: mode });
    await host.waitFor(() => host.since(m, 'lobby.settingsUpdated').some((e) => e.settings?.mode === 'liar'), 4000, '설정');
    const views = new Map();
    const log2 = { spot: [], missing: [], tie: [], reveal: [], foolSeen: [], chatSaid: [], cancel: false, kwRejected: false, maxSpotMs: 0, nextSayMs: [] };
    const did = new Set();
    const once = (k) => (did.has(k) ? false : (did.add(k), true));
    const chat = (b, text) => b.socket.emit('chat.send', { text, epoch: null });
    for (const b of bots) b.socket.on('chat.message', (msg) => { if (b === host) log2.chatSaid.push(msg.rawNfc ?? msg.text ?? ''); });
    const act = (b, v) => {
      const me = idOf(b);
      const r = v.round;
      const key = `${r}:${v.phase}:${v.bout}:${v.turn ?? ''}:${v.revote ? 1 : 0}`;
      if (b === host) {
        if (v.phase === 'spotlight' && once(`spot${r}${v.spot}`)) log2.spot.push({ r, who: v.spot, ms: v.phaseEndsAt - v.phaseStartedAt });
        if (v.phase === 'describe' && v.turn && once(`say${r}${v.turn}`)) log2.nextSayMs.push(v.phaseEndsAt - v.phaseStartedAt);
        if (v.phase === 'tie' && once(`tie${r}${v.bout}`)) log2.tie.push({ r, top: v.tie?.top ?? [], ms: v.phaseEndsAt - v.phaseStartedAt, need: v.voteEligible });
        if (v.phase === 'reveal' && once(`rev${r}`)) log2.reveal.push({ r, outcome: v.outcome, liar: v.liar, guess: v.guess, guessOk: v.guessOk, scores: v.scores, appeal: v.appeal, says: v.says, foolWord: v.foolWord, keyword: v.keyword });
      }
      if (mode === 'fool' && v.phase === 'describe' && once(`fool${r}${me}`)) log2.foolSeen.push({ r, me, amLiar: v.amLiar, keyword: v.keyword });
      if (!once(`${me}|${key}`)) return;
      const liar = v.liar; // 공개 뒤에만
      const roleLiar = views.get('liar' + r);
      if (v.phase === 'describe' && v.turn === me) {
        // 첫 차례(R1 의 첫 사람)는 안 냄 = 미제출 · 그 밖은 바로
        if (r === 1 && v.order[0] === me) return;
        setTimeout(() => chat(b, `설명 ${b.name} ${r}`), 120);
      } else if (v.phase === 'discuss') {
        b.socket.emit('liar.discussEnd', { on: true });
        if (r === 1 && b === bots[1] && !log2.cancel) {
          log2.cancel = true;
          setTimeout(() => b.socket.emit('liar.discussEnd', { on: false }), 150);
          setTimeout(() => b.socket.emit('liar.discussEnd', { on: true }), 400);
        }
      } else if (v.phase === 'vote' || v.phase === 'revote') {
        const L = roleLiar;
        const parts = v.participants;
        const citizens = parts.filter((a) => a !== L);
        // R1 = 전원 라이어 지목 · R2 첫 투표 = 돌려 찍기(모두 1표 = 동점) → 재투표 = 시민 C 지목 · R3 = 두 번 다 돌려 찍기(또 동점 → 못 찾음)
        const cyc = parts[(parts.indexOf(me) + 1) % parts.length];
        const C = citizens[0];
        let target;
        if (r === 1) target = me === L ? C : L;
        else if (r === 2) target = v.phase === 'vote' ? cyc : me === C ? citizens[1] ?? L : C;
        else target = cyc;
        if (target && target !== me) setTimeout(() => b.socket.emit('liar.vote', { target }), 80 + Math.floor(Math.random() * 80));
      } else if (v.phase === 'defense' && v.accused === me) {
        setTimeout(() => chat(b, '저 아니에요'), 100);
        setTimeout(() => chat(b, '진짜로요'), 700);
      } else if (v.phase === 'final' && v.accused !== me) {
        setTimeout(() => b.socket.emit('liar.final', { yes: true }), 100);
      } else if (v.phase === 'guess' && v.amLiar) {
        if (r === 1) setTimeout(() => chat(b, `정답은 ${views.get('kw' + r)}인가요?`), 150);
        else if (r === 2) setTimeout(() => chat(b, `${views.get('kw' + r)}ㅋㅋ`), 150); // 오타 꼴 — 자동 정답 아님
      } else if (v.phase === 'appeal' && v.amLiar) {
        setTimeout(() => b.socket.emit('liar.appeal', {}), 100);
      } else if (v.phase === 'appealVote' && !v.amLiar) {
        setTimeout(() => b.socket.emit('liar.appealVote', { yes: true }), 100);
      }
    };
    for (const b of bots) {
      b.socket.on('liar.state', (p) => {
        const v = p.liar;
        if (!v) return;
        // 라이어 · 키워드를 봇 밖 장부로(서버 확인용: 라이어인 봇의 amLiar · 시민 봇이 받은 키워드)
        if (v.amLiar && v.phase !== 'reveal') views.set('liar' + v.round, idOf(b));
        if (!v.amLiar && v.keyword && v.phase === 'describe') views.set('kw' + v.round, v.keyword);
        act(b, v);
      });
    }
    // 바보형: 라이어의 amLiar 는 공개 전 false — 라이어를 DB 가 아니라 서버 기록(liar_rounds)에서 알 수 없으니, 바보형은 맞히기 단계(amLiar true)에서 알게 된다.
    //   투표 계획이 라이어를 알아야 하므로 바보형은 라운드 시작 때 서버 메모리 대신 "키워드가 남과 다른 사람"을 라이어로 본다.
    if (mode === 'fool') {
      for (const b of bots) b.socket.on('liar.state', (p) => {
        const v = p.liar;
        if (!v || v.phase !== 'describe') return;
        const k = `fk${v.round}`;
        const seen = views.get(k) ?? new Map();
        seen.set(idOf(b), v.keyword);
        views.set(k, seen);
        if (seen.size === n) {
          const cnt = new Map();
          for (const w of seen.values()) cnt.set(w, (cnt.get(w) ?? 0) + 1);
          for (const [a, w] of seen) if (cnt.get(w) === 1) views.set('liar' + v.round, a);
          for (const [, w] of seen) if (cnt.get(w) > 1) views.set('kw' + v.round, w);
        }
      });
    }
    const g = host.mark();
    host.socket.emit('game.start', {});
    await host.waitFor(() => host.since(g, 'game.result').length > 0, 600000, '라이어 판 끝');
    await sleep(500);
    // ── 단정
    const rv = log2.reveal;
    expect(`★ ${n}명 ${mode} — 라운드 셋 공개`, rv.length, 3);
    const r1 = rv[0], r2 = rv[1], r3 = rv[2];
    expectTrue(`★★★ 미제출 — R1 첫 사람은 [미제출](missing · 글 없음)`, r1?.says?.some((s) => s.missing === true && s.text === '' && s.kind === 'say'), JSON.stringify(r1?.says?.slice(0, 2)));
    expectTrue(`★★★ 설명 강조 2초(spotlight) · 낸 사람마다 · 못 낸 사람은 강조 없음`, log2.spot.length >= (n - 1) && log2.spot.every((x) => x.ms === 2000), JSON.stringify(log2.spot.slice(0, 3)));
    expectTrue(`★★★ 강조 2초가 다음 사람 시간을 깎지 않음(차례마다 30초 그대로)`, log2.nextSayMs.length >= n && log2.nextSayMs.every((ms) => ms === 30000), JSON.stringify(log2.nextSayMs.slice(0, 5)));
    expectTrue(`★★ 설명은 채팅 줄에 안 남음(설명 글 0) · 변론 글은 채팅에 남음`, !log2.chatSaid.some((t) => /^설명 /.test(t)) && log2.chatSaid.includes('저 아니에요'), JSON.stringify(log2.chatSaid.slice(-6)));
    expectTrue(`★★★ R1 시민 승 — 라이어 맞힘("정답은 ○○인가요?") · 시민 전원 2(찍은 사람) · 라이어 1`, r1?.outcome === 'caught' && r1.guessOk === true && Object.entries(r1.scores ?? {}).every(([a, s]) => (a === r1.liar ? s === 1 : s === 2)), JSON.stringify({ o: r1?.outcome, g: r1?.guess, ok: r1?.guessOk, sc: r1?.scores }));
    expectTrue(`★★★ R1 변론 글 둘이 변론으로 쌓임`, (r1?.says ?? []).filter((s) => s.kind === 'defense').map((s) => s.text).join('|') === '저 아니에요|진짜로요', JSON.stringify(r1?.says?.filter((s) => s.kind === 'defense')));
    expectTrue(`★★★ R2 동점 → 동점 창 2초(전원 재투표)`, log2.tie.some((t) => t.r === 2 && t.ms === 2000 && t.top.length >= 2), JSON.stringify(log2.tie));
    expectTrue(`★★★ R2 시민을 죽임 → 라이어 승 · 오타 답 → 이의제기 인정 → 라이어 3 + 1 · 시민 0`, r2?.outcome === 'escaped' && r2.appeal?.passed === true && r2.guessOk === true && r2.scores?.[r2.liar] === 4 && Object.keys(r2.scores ?? {}).length === 1, JSON.stringify({ o: r2?.outcome, ap: r2?.appeal, sc: r2?.scores }));
    expectTrue(`★★★ R3 동점 → 재투표 또 동점 → 못 찾음 · 답 없음 → 라이어 3`, r3?.outcome === 'notfound' && r3.scores?.[r3.liar] === 3 && log2.tie.some((t) => t.r === 3), JSON.stringify({ o: r3?.outcome, sc: r3?.scores }));
    expectTrue(`★★ 토론 끝 — 한 사람 취소 뒤 다시(전원이 눌러야 끝)`, log2.cancel, '');
    if (mode === 'fool') {
      const lr = log2.foolSeen.filter((x) => x.r === 1);
      const liarId = r1?.liar;
      const liarSaw = lr.find((x) => x.me === liarId);
      expectTrue('★★★ 바보형 — 라이어도 amLiar false · 키워드 칸에 받은 낱말(시민과 같은 꼴) · 공개 전 진짜 키워드를 받지 않음', liarSaw && liarSaw.amLiar === false && typeof liarSaw.keyword === 'string' && liarSaw.keyword !== r1.keyword && liarSaw.keyword === r1.foolWord, JSON.stringify({ liarSaw, kw: r1?.keyword, fool: r1?.foolWord }));
    }
    const rows = await withDb(async (c) => (await c.query(`SELECT round, outcome, says, votes, scores FROM liar_rounds lr JOIN games g ON g.id = lr.game_id WHERE g.room_id = $1 ORDER BY lr.id DESC LIMIT 3`, [roomId])).rows);
    expectTrue('★★ liar_rounds 3행 · 미제출 · 재투표 기록이 들어감', rows.length === 3 && rows.some((x) => (x.says ?? []).some((s) => s.missing)) && rows.some((x) => (x.votes ?? []).some((v) => v.stage === 'revote')), JSON.stringify(rows.map((x) => ({ r: x.round, o: x.outcome }))));
    for (const b of bots) {
      b.leave?.();
      await sleep(40);
      b.disconnect?.();
    }
    await sleep(500);
    return true;
  }


  // ★★★ R139 2-C — 캐치마인드 새 규칙 한 판(n명 × 2바퀴 = 2n 그림) + 그림왕 투표
  //   본 것: 바퀴마다 모두 한 번 · ★ R173 두 바퀴의 순서가 같음 · 정답 알림의 다음 차례 = 실제 다음 차례 · 맞힌 사람만 +1 · 그림이 있어도 바꾸기(무료) → 그림 지움 · 시간 그대로 ·
  //   그림왕(자기 그림 거부 · 동률 = 빨리 맞혀진 그림) · 결과 drawKing · draw_rounds king_votes · king · 투표 화면 보내는 양
  async function r139draw(n) {
    log(`시나리오 drawking — ★★★ R139 2-C 캐치마인드 ${n}명 · 2바퀴 + 그림왕`);
    const bots = await makeBots(n);
    const [host] = bots;
    for (const b of bots) await b.connect();
    host.createRoom(`R139 캐치 ${n}`);
    await host.waitFor(() => host.snapshot !== null, 6000, '방');
    const roomId = host.snapshot.room.id;
    for (const b of bots.slice(1)) {
      b.join(roomId);
      await b.waitFor(() => b.snapshot?.room.id === roomId, 6000, '입장');
    }
    const ids = await withDb(async (c) => new Map((await c.query(`SELECT id::text, login_id FROM accounts WHERE login_id = ANY($1)`, [bots.map((b) => b.loginId)])).rows.map((r) => [r.login_id, r.id])));
    const idOf = (b) => (b.isGuest ? String(b.accountId) : ids.get(b.loginId)); // ★ R162 — 손님 봇은 login_id 가 없다
    const byId = new Map(bots.map((b) => [idOf(b), b]));
    const rounds = 2 * n;
    let m = host.mark();
    host.socket.emit('lobby.updateSettings', { questionCount: 5, mode: 'draw', minigameRounds: rounds });
    await host.waitFor(() => host.since(m, 'lobby.settingsUpdated').some((e) => e.settings?.mode === 'draw'), 4000, '설정');
    const views = new Map(bots.map((b) => [b, []]));
    const bytes = new Map(bots.map((b) => [b, []]));
    let clears = 0;
    for (const b of bots) {
      b.socket.on('draw.state', (p) => {
        if (!p.draw) return;
        views.get(b).push(p.draw);
        if (p.draw.phase === 'king') bytes.get(b).push(Buffer.byteLength(JSON.stringify(p)));
      });
    }
    bots[1].socket.on('draw.clear', () => (clears += 1));
    const last = (b) => views.get(b)[views.get(b).length - 1];
    const g = host.mark();
    host.socket.emit('game.start', {});
    await host.waitFor(() => host.since(g, 'game.started').length > 0, 12000, '시작');
    const started = host.since(g, 'game.started')[0];
    const drawers = [];
    const nexts = [];
    const solvedBy = [];
    let rerollOk = null;
    for (let r = 1; r <= rounds; r += 1) {
      await host.waitFor(() => last(host)?.round === r && last(host).phase === 'draw', 15000, `R${r}`);
      const D = byId.get(last(host).drawer);
      drawers.push(idOf(D));
      await D.waitFor(() => last(D)?.round === r && last(D).keyword, 3000, '출제자 보기');
      D.socket.emit('draw.stroke', { id: `s${r}`, color: '#111111', width: 6, pts: [100, 100, 400, 300, 700, 650] });
      await sleep(120);
      if (r === 2) {
        // 그림이 있어도 바꿈(무료) → 그림 지움 · 남은 시간 그대로
        const kw = last(D).keyword;
        const ends = last(D).phaseEndsAt;
        const c0 = clears;
        D.socket.emit('draw.reroll', {});
        await D.waitFor(() => last(D).keyword !== kw, 3000, '바꿈');
        await sleep(150);
        rerollOk = { kw: last(D).keyword !== kw, cleared: clears - c0, strokes: last(D).strokes.length, sameEnd: last(D).phaseEndsAt === ends, next: last(D).rerollCost };
        D.socket.emit('draw.stroke', { id: `s${r}b`, color: '#e5383b', width: 18, pts: [200, 800, 800, 200] });
        await sleep(120);
      }
      // 1번 그림은 늦게(1.2초) · 2번 그림은 바로 — 그림왕 동률 풀이(빨리 맞혀진 그림)를 보려고
      if (r === 1) await sleep(1200);
      // 맞히는 사람은 돌아가며(한 사람이 잇따라 치면 채팅 도배 막기에 걸린다)
      const others = bots.filter((b) => b !== D);
      const S = others[r % others.length];
      const sRej = [];
      const onRej = (p) => sRej.push(p);
      S.socket.on('draw.chatRejected', onRej);
      S.socket.on('error', onRej);
      S.socket.emit('chat.send', { text: last(D).keyword, epoch: null });
      setTimeout(() => { S.socket.off('draw.chatRejected', onRej); S.socket.off('error', onRej); if (sRej.length) log(`  [drawking] R${r} 맞히기 거부: ${JSON.stringify(sRej)} · 글 ${last(D).keyword}`); }, 1500);
      solvedBy.push(idOf(S));
      await host.waitFor(() => last(host)?.round === r && last(host).phase === 'reveal', 5000, `R${r} 공개`);
      nexts.push(last(host).nextDrawer);
    }
    const lap1 = drawers.slice(0, n);
    const lap2 = drawers.slice(n);
    const all = bots.map(idOf).sort().join();
    expectTrue(`★★★ R139 2-C ${n}명 — 바퀴마다 모두 한 번(1바퀴 · 2바퀴)`, [...lap1].sort().join() === all && [...lap2].sort().join() === all, JSON.stringify({ lap1, lap2 }));
    expectTrue(`★★★ R139 2-C ${n}명 — ★ R173 2바퀴 순서 = 1바퀴 순서`, lap1.join() === lap2.join(), JSON.stringify(drawers));
    expectTrue(`★★★ R139 2-C ${n}명 — 정답 알림의 다음 차례 = 실제 다음 차례 · 마지막은 없음`, nexts.slice(0, -1).every((x, i) => x === drawers[i + 1]) && nexts[nexts.length - 1] === null, JSON.stringify({ nexts, drawers }));
    expectTrue(`★★★ R139 2-C ${n}명 — 그림이 있어도 다른 제시어(무료) · 그림 지움 · 남은 시간 그대로 · 다음은 5P`, rerollOk && rerollOk.kw && rerollOk.cleared === 1 && rerollOk.strokes === 0 && rerollOk.sameEnd && rerollOk.next === 5, JSON.stringify(rerollOk));
    // ── 그림왕 투표
    await host.waitFor(() => last(host)?.phase === 'king', 10000, '그림왕');
    const kv = last(host).king;
    expectTrue(`★★★ R139 2-C ${n}명 — 그림왕 투표: 그림 ${rounds}장(그린 순서 · 작은 그림) · 투표자 ${n}명`, kv.drawings.map((d) => d.no).join() === Array.from({ length: rounds }, (_, i) => i + 1).join() && kv.voters.length === n && kv.drawings.every((d) => Array.isArray(d.ops) && d.ops.length >= 1), JSON.stringify({ d: kv.drawings.length, v: kv.voters.length }));
    const own = new Map();
    drawers.forEach((d, i) => { if (!own.has(d)) own.set(d, []); own.get(d).push(i + 1); });
    // 자기 그림 거부
    const rej = [];
    host.socket.on('draw.rejected', (p) => rej.push(p.reason));
    host.socket.emit('draw.kingVote', { no: own.get(idOf(host))[0] });
    await sleep(250);
    expectTrue(`★★ R139 2-C ${n}명 — 자기 그림은 못 고름(bad)`, rej.includes('bad') && last(host).king.myVote === undefined, JSON.stringify({ rej, mv: last(host).king.myVote }));
    // 표: 번갈아 1번 · 2번(자기 그림이면 다른 쪽 · 둘 다 자기 것이면 건너뛰기)
    const tally = { 1: 0, 2: 0 };
    bots.forEach((b, i) => {
      const mine = own.get(idOf(b));
      let t = i % 2 === 0 ? 1 : 2;
      if (mine.includes(t)) t = t === 1 ? 2 : 1;
      if (mine.includes(t)) t = null;
      if (t !== null) tally[t] += 1;
      b.socket.emit('draw.kingVote', { no: t });
    });
    await host.waitFor(() => host.since(g, 'game.result').length > 0, 15000, '결과');
    const res = host.since(g, 'game.result')[0].payload;
    const wantNo = tally[1] > tally[2] ? 1 : 2; // 동률이면 2번(빨리 맞혀짐)
    expectTrue(`★★★ R139 2-C ${n}명 — 그림왕 = 표 많은 그림 · 동률이면 빨리 맞혀진 그림(표 1번 ${tally[1]} · 2번 ${tally[2]})`, res.drawKing?.round === wantNo && res.drawKing.accountId === drawers[wantNo - 1] && res.drawKing.votes === tally[wantNo] && Array.isArray(res.drawKing.ops), JSON.stringify({ k: res.drawKing && { ...res.drawKing, ops: res.drawKing.ops?.length }, tally }));
    const got = Object.fromEntries(res.ranking.map((r) => [r.accountId, r.score]));
    const want = {};
    for (const a of solvedBy) want[a] = (want[a] ?? 0) + 1;
    expectTrue(`★★★ R139 2-C ${n}명 — 점수 = 맞힌 횟수만(그린 사람 0)`, bots.every((b) => (got[idOf(b)] ?? 0) === (want[idOf(b)] ?? 0)), JSON.stringify({ got, want }));
    const rows = await withDb(async (c) => (await c.query(`SELECT round, king_votes kv, king, drawer_account_id::text d, scores FROM draw_rounds WHERE game_id = $1 ORDER BY round`, [started.gameId])).rows);
    expectTrue(`★★★ R139 2-C ${n}명 — draw_rounds ${rounds}행 · king_votes(1번 ${tally[1]} · 2번 ${tally[2]}) · 그림왕 한 행 · 그린 사람 점수 없음`, rows.length === rounds && rows[0].kv === tally[1] && rows[1].kv === tally[2] && rows.filter((r) => r.king).map((r) => r.round).join() === String(wantNo) && rows.every((r) => !(r.d in r.scores)), JSON.stringify(rows.map((r) => [r.round, r.kv, r.king])));
    const kb = Math.max(...bytes.get(host));
    log(`  [drawking] ${n}명 · 그림 ${rounds}장 — 투표 화면 한 번 보낸 양(한 사람) ${kb}B`);
    for (const b of bots) {
      b.leave();
      await sleep(30);
      b.disconnect();
    }
    return kb;
  }

  // ★★★ R173 — 그리는 순서: 시작할 때 한 번 섞고 끝까지 그대로 · 중간 입장 = 이번 바퀴 맨 끝 · 그리고 나갔다 다시 옴 = 다음 바퀴부터 맨 끝 · 재접속 = 제자리
  //   plan(그림 번호, 봇 이름표) = 그 그림을 그리는 동안 할 일. 그림은 [포기]로 넘긴다.
  async function orderGame(title, n, extra, rounds, plan) {
    const bots = await makeBots(n + extra);
    const [host] = bots;
    for (const b of bots) await b.connect();
    const ids = await withDb(async (c) => new Map((await c.query(`SELECT id::text, login_id FROM accounts WHERE login_id = ANY($1)`, [bots.map((b) => b.loginId)])).rows.map((r) => [r.login_id, r.id])));
    const idOf = (b) => (b.isGuest ? String(b.accountId) : ids.get(b.loginId));
    const byId = new Map(bots.map((b) => [idOf(b), b]));
    host.createRoom(title);
    await host.waitFor(() => host.snapshot !== null, 6000, '방');
    const roomId = host.snapshot.room.id;
    const seen = [];
    const listen = (b) => b.socket.on('draw.state', (p) => p.draw && seen.push(p.draw));
    const enter = async (b) => {
      const m = b.mark();
      b.join(roomId);
      await b.waitFor(() => b.since(m, 'room.state').length > 0 && b.snapshot?.room.id === roomId, 6000, '입장');
      listen(b);
    };
    listen(host);
    for (const b of bots.slice(1, n)) await enter(b);
    const m = host.mark();
    host.socket.emit('lobby.updateSettings', { questionCount: 5, mode: 'draw', minigameRounds: rounds });
    await host.waitFor(() => host.since(m, 'lobby.settingsUpdated').some((e) => e.settings?.mode === 'draw'), 4000, '설정');
    host.socket.emit('game.start', {});
    const drawers = [];
    const nexts = [];
    const until = async (r, phase) => {
      const end = Date.now() + 15000;
      for (;;) {
        const v = seen.find((x) => x.round === r && x.phase === phase);
        if (v) return v;
        if (Date.now() > end) throw new Error(`대기 시간 초과: 그림 ${r} ${phase}`);
        await sleep(30);
      }
    };
    for (let r = 1; r <= rounds; r += 1) {
      const D = byId.get((await until(r, 'draw')).drawer);
      drawers.push(D);
      await plan?.(r, { drawers, bots, enter, roomId });
      D.socket.emit('draw.giveUp', {});
      nexts.push((await until(r, 'reveal')).nextDrawer);
    }
    const name = (b) => b.loginId ?? String(b.accountId);
    expectTrue(`${title} — 정답 알림의 다음 차례 = 실제 다음 차례`, nexts.every((x, i) => x === (drawers[i + 1] ? idOf(drawers[i + 1]) : null)), JSON.stringify(nexts));
    for (const b of bots) {
      b.leave();
      await sleep(30);
      b.disconnect();
    }
    await sleep(300);
    return { drawers: drawers.map(name), bots: bots.map(name) };
  }
  async function r173order() {
    log('시나리오 draworder — ★★★ R173 캐치마인드 그리는 순서');
    const rows = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n).join(' → '));
    const firsts = new Set();
    for (let k = 1; k <= 3; k += 1) {
      const { drawers } = await orderGame(`R173 순서 ${k}`, 4, 0, 12);
      const laps = rows(drawers, 4);
      laps.forEach((x, i) => log(`  [draworder] 판 ${k} · ${i + 1}바퀴: ${x}`));
      firsts.add(laps[0]);
      expectTrue(`★★★ R173 4명 3바퀴(판 ${k}) — 세 바퀴가 같은 순서 · 바퀴마다 모두 한 번`, new Set(laps).size === 1 && new Set(drawers.slice(0, 4)).size === 4, JSON.stringify(laps));
    }
    log(`  [draworder] 판 셋의 첫 순서 ${firsts.size}가지`);
    let o = null;
    const g = await orderGame('R173 들고 남', 3, 1, 13, async (r, { drawers, bots, enter }) => {
      const x = bots[3];
      if (r === 1) await enter(x); // 1번 그림 중 새 사람
      if (r === 2) { // 1번을 그린 사람이 나갔다 다시 들어옴
        const a = drawers[0];
        a.leave();
        await sleep(300);
        await enter(a);
      }
      if (r === 6) { // 다음다음 차례(늦게 온 x)가 끊겼다 차례 전에 돌아옴
        x.disconnect();
        await sleep(400);
        await x.connect();
        await enter(x);
      }
      if (r === 4) o = drawers.slice(0, 3).map((b) => b.loginId);
      await sleep(100);
    });
    const [a, b, c] = o;
    const x = g.bots[3];
    const want = [a, b, c, x, b, c, x, a, b, c, x, a, b];
    log(`  [draworder] 들고 남: ${g.drawers.join(' → ')}`);
    expectTrue('★★★ R173 들고 남 — 중간 입장 = 이번 바퀴 맨 끝 · 그리고 나갔다 온 사람 = 다음 바퀴부터 맨 끝 · 재접속 = 제자리', g.drawers.join() === want.join(), JSON.stringify({ got: g.drawers, want }));
  }

  return { r139a, r139b, r139c, r139liar, r139draw, r173order };
}
