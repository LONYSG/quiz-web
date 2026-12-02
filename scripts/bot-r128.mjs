// =============================================================================
// ★★★ R128 봇 시나리오 — bot.mjs 가 부른다(SCENARIOS.r128). 서버 = SOLO=1 BELT=1 · 혼자 하기 문제 3초 · 해설은 진짜 시간 · 정답 공개 0.3초
//
//   검사 DB 에 봇 검사 영상(9128 · 공개 어제 · 주소 있음)을 넣고 활성 문제 가운데 id 가 짝수인 것을 모두 그 영상에 건다(= 기출)
//   ① 같이 하기 — 문제마다 딱지(video.badge)가 짝수 문제에만 · 문제 중 소켓 값에 제목 · 주소가 없음 · 정답 공개 때 영상 줄(주소 · t 가 DB 와 같음)
//      · 맞힌 사람 판 점수 = Σ(기출 2 · 보통 1) · 잔액 +2a +b · 팀전도(팀 점수 = 팀원 점수 합)
//   ② 혼자 하기 — 기출 a · 보통 b 를 맞혀 끝 화면 earned.solo = 2a + b · earned.video = a · 맞힌 개수 = a + b(띠도 그 수로) · 잔액 +2a +b + 띠
//      · 영상을 지운 뒤에도 지난 포인트 그대로(맞힌 그때 기록)
//   ③ 일시정지 — 문제 중 solo.pause 는 안 멈춤 · 해설 중 단추 · 탭 가림(solo.away) · 유튜브 링크 · 끊김 넷 모두 멈춤 · 멈춘 동안 다음 문제 안 옴 ·
//      다시 붙음 · 다른 기기 · ★ 서버를 다시 켠 뒤에도 이어 하기 · 이어 하면 3초 뒤 온전한 시간의 새 문제 · 멈춘 판 그만두기 = 아이템 돌려받음
//   ④ 아직 안 올린 영상 · 공개 시각이 내일인 영상의 문제는 기출 아님(r128-check 가 서버 함수로 · 여기서는 딱지가 안 붙는지 한 번)
// =============================================================================

import { SOLO_ITEMS, VIDEO_POINTS } from '../shared/dist/index.js';

const VNO = 9128;
const YT = 'AbCdEf12345';

export function makeR128({ makeBots, withDb, sleep, expect, expectTrue, checkSummary, answersForText, postJson, log, startGame, restartServer, realIdOf }) {
  const idOf = async (bot) => withDb(async (c) => (await c.query(`SELECT id::text AS id FROM accounts WHERE login_id = $1`, [bot.loginId])).rows[0]?.id ?? null);
  /** POINTS_SQL 과 같은 식(서버 식이 바뀌면 함께) — R128 = + 같이 하기 기출 덤 */
  const balance = async (accountId) =>
    withDb(async (c) =>
      Number(
        (
          await c.query(
            `SELECT (SELECT count(*) FROM answer_events WHERE account_id = $1 AND accepted)::int +
                    (SELECT count(*) FROM answer_events WHERE account_id = $1 AND accepted AND video_id IS NOT NULL)::int +
                    (SELECT coalesce(sum(amount), 0) FROM minigame_rewards WHERE account_id = $1)::int +
                    (SELECT coalesce(sum(amount), 0) FROM point_grants WHERE account_id = $1)::int -
                    (SELECT coalesce(sum(amount), 0) FROM point_spends WHERE account_id = $1)::int AS bal`,
            [accountId],
          )
        ).rows[0].bal,
      ),
    );
  const setupVideo = async () =>
    withDb(async (c) => {
      await c.query(`DELETE FROM videos WHERE id = $1`, [VNO]);
      await c.query(
        `INSERT INTO videos (id, series, series_no, title, youtube_url, youtube_id, publish_at, state)
         VALUES ($1, 'bottest', 1, '봇 검사 영상 이야기 | 오늘의 상식 26.11.30', 'https://youtu.be/${YT}', '${YT}', now() - interval '1 day', 'uploaded')`,
        [VNO],
      );
      await c.query(
        `INSERT INTO video_questions (video_id, position, question_id, answer_text, t_question)
         SELECT $1, row_number() OVER (ORDER BY q.id), q.id, q.display_answer, (q.id % 400) + 0.5
           FROM questions q WHERE q.status = 'approved' AND q.is_active AND q.question_type = 'short_answer' AND q.id % 2 = 0`,
        [VNO],
      );
      return Number((await c.query(`SELECT count(*)::int AS n FROM video_questions WHERE video_id = $1`, [VNO])).rows[0].n);
    });
  const dropVideo = async () => withDb(async (c) => c.query(`DELETE FROM videos WHERE id = $1`, [VNO]));
  const qidOfText = async (text) => withDb(async (c) => (await c.query(`SELECT id::text AS id FROM questions WHERE question_text = $1 AND is_active ORDER BY id LIMIT 1`, [text])).rows[0]?.id ?? null);
  /** 그 문제의 대표 기출 영상(서버 규칙과 같게 — 공개된 것 가운데 daily 먼저 · 가장 먼저 공개 · 번호 작은 것) · 검사 DB 의 진짜 영상 줄도 같이 본다 */
  const expectOf = async (qid) =>
    qid === null
      ? null
      : withDb(async (c) => {
          const r = (
            await c.query(
              `SELECT v.id AS no, v.youtube_id, v.youtube_url, vq.t_question::float AS t FROM video_questions vq JOIN videos v ON v.id = vq.video_id
                WHERE vq.question_id = $1 AND v.youtube_url IS NOT NULL AND v.youtube_url <> '' AND coalesce(v.publish_at, v.uploaded_at, '-infinity'::timestamptz) <= now()
                ORDER BY (v.series = 'daily') DESC, coalesce(v.publish_at, v.uploaded_at) ASC NULLS FIRST, v.id ASC LIMIT 1`,
              [qid],
            )
          ).rows[0];
          return r ? { no: r.no, t: Math.floor(r.t), url: r.youtube_id ? `https://youtu.be/${r.youtube_id}?t=${Math.floor(r.t)}` : r.youtube_url } : null;
        });
  const leak = (obj) => /youtu|봇 검사 영상|오늘의 상식/.test(JSON.stringify(obj ?? {}));

  // ───────────────────────────────────────────────────────────────────────────
  // ① 같이 하기
  // ───────────────────────────────────────────────────────────────────────────
  async function coop(team) {
    const bots = await makeBots(team ? 4 : 2);
    const ids = [];
    for (const b of bots) {
      await b.connect();
      ids.push(await idOf(b));
    }
    const before = await Promise.all(ids.map(balance));
    const [host, ...guests] = bots;
    host.createRoom(team ? 'R128 팀전' : 'R128 기출');
    await host.waitFor(() => host.snapshot !== null, 6000, '방');
    for (const g of guests) {
      g.join(host.snapshot.room.id);
      await g.waitFor(() => g.snapshot !== null, 6000, '입장');
    }
    await host.waitFor(() => host.snapshot.players.length === bots.length, 4000, '인원');
    if (team) {
      const m = host.mark();
      host.socket.emit('lobby.updateSettings', { questionCount: 8, teamMode: true });
      await host.waitFor(() => host.since(m, 'lobby.settingsUpdated').some((e) => e.settings?.teamMode === true), 4000, '팀전');
      await sleep(200);
    }
    const from = host.mark();
    const gameId = await startGame(host, guests, 8);
    const want = new Map(ids.map((id) => [id, { score: 0, pts: 0 }]));
    let a = 0;
    let b = 0;
    let badgeOk = true;
    let leakQ = false;
    let lineOk = true;
    let gainOk = true;
    const bad = [];
    for (let idx = 1; idx <= 8; idx += 1) {
      const q = await host.waitQuestion(idx, 20000);
      const st = host.since(from, 'question.started').find((e) => e.index === idx)?.payload;
      // ★★ R136 B-6 — 판정 전 번호는 겉 번호 → 진짜 번호로(검사 서버 /debug/alias)
      const qid = await realIdOf('question', st?.questionId ?? q.questionId);
      const ev = await expectOf(qid);
      const vid = ev !== null;
      if (Boolean(st?.video?.badge) !== vid) {
        badgeOk = false;
        bad.push(`#${qid} 딱지 ${JSON.stringify(st?.video)}`);
      }
      if (leak(st)) leakQ = true;
      // 문제마다 맞힐 사람을 돌린다(팀전이면 두 팀 모두 점수)
      const who = bots[(idx - 1) % bots.length];
      const answers = await answersForText(q.text);
      if (!answers.length) continue;
      who.chat(answers[0], q.epoch);
      await host.waitFor(() => host.since(from, 'question.resolved').some((e) => e.epoch === q.epoch), 8000, `공개 ${idx}`);
      const rs = host.since(from, 'question.resolved').find((e) => e.epoch === q.epoch).payload;
      if (rs.reason === 'correct' && rs.winnerAccountId) {
        const w = want.get(rs.winnerAccountId);
        w.score += vid ? 2 : 1;
        w.pts += vid ? VIDEO_POINTS : 1;
        if (vid) a += 1;
        else b += 1;
        if (rs.gain !== (vid ? 2 : 1)) {
          gainOk = false;
          bad.push(`#${qid} gain ${rs.gain}`);
        }
      }
      if (vid ? !(rs.video && rs.video.no === ev.no && rs.video.url === ev.url && rs.video.t === ev.t) : rs.video) {
        lineOk = false;
        bad.push(`#${qid} 영상 줄 ${JSON.stringify(rs.video)}`);
      }
    }
    await host.waitFor(() => host.since(from, 'game.result').length > 0, 20000, '결과');
    const res = host.since(from, 'game.result')[0].payload;
    const tag = team ? '팀전' : '개인전';
    expectTrue(`★★★ R128 같이 하기(${tag}) 딱지 — 기출(짝수 id)에만 video.badge · 문제 중 소켓 값에 제목 · 주소 없음`, badgeOk && !leakQ, bad.join(' / '));
    expectTrue(`★★★ R128 같이 하기(${tag}) 정답 공개 — 기출이면 영상 줄(번호 · 주소 youtu.be/<id>?t=<초> · t 가 DB 와 같음) · 아니면 없음`, lineOk, bad.join(' / '));
    expectTrue(`★★★ R128 같이 하기(${tag}) 정답자 점수 gain — 기출 2 · 보통 1 (기출 ${a} · 보통 ${b})`, gainOk && a > 0 && b > 0, `a=${a} b=${b} ${bad.join(' / ')}`);
    const scoreOf = (id) => res.ranking.find((r) => r.accountId === id)?.score ?? null;
    expect(`★★★ R128 같이 하기(${tag}) 판 점수 = Σ(기출 2 · 보통 1)`, ids.map(scoreOf), ids.map((id) => want.get(id).score));
    if (team && res.teams) {
      const teamOf = (id) => (res.teams.blue.members.includes(id) ? 'blue' : 'red');
      const sum = { blue: 0, red: 0 };
      for (const id of ids) sum[teamOf(id)] += want.get(id).score;
      expect('★★★ R128 팀전 팀 점수 = 팀원 점수 합(기출 2 포함)', [res.teams.blue.score, res.teams.red.score], [sum.blue, sum.red]);
    }
    await sleep(800);
    const after = await Promise.all(ids.map(balance));
    // 팀전 승리 보너스(point_grants team_win)는 balance 에 들어 있다 → 그만큼 뺀다
    const bonus = await withDb(async (c) => (await c.query(`SELECT account_id::text AS id, sum(amount)::int AS s FROM point_grants WHERE reason = 'team_win' AND ref_id = $1 GROUP BY account_id`, [gameId])).rows);
    const bonusOf = (id) => bonus.find((x) => x.id === id)?.s ?? 0;
    expect(`★★★ R128 같이 하기(${tag}) 잔액 = 앞 + 2a + b(사람마다 · 팀전 보너스 뺌)`, ids.map((id, i) => after[i] - before[i] - bonusOf(id)), ids.map((id) => want.get(id).pts));
    const db = await withDb(async (c) => (await c.query(`SELECT count(*) FILTER (WHERE video_id IS NOT NULL)::int AS v, count(*)::int AS n FROM answer_events WHERE game_id = $1 AND accepted`, [gameId])).rows[0]);
    expect(`★★ R128 같이 하기(${tag}) answer_events.video_id — 기출 맞힘 ${a}줄에만`, db.v, a);
    for (const bt of bots) bt.leave();
    await sleep(300);
    return { ids, gameId, a, b };
  }

  // ───────────────────────────────────────────────────────────────────────────
  // ② 혼자 하기 — 기출 a · 보통 b
  // ───────────────────────────────────────────────────────────────────────────
  async function soloPoints(bot, botId) {
    await withDb(async (c) => {
      await c.query(`DELETE FROM solo_runs WHERE account_id = $1`, [botId]);
      await c.query(`DELETE FROM point_grants WHERE account_id = $1 AND reason IN ('belt', 'solo')`, [botId]);
      await c.query(`UPDATE accounts SET solo_best = 0, belt_step = NULL, belt_at = NULL WHERE id = $1`, [botId]);
    });
    const before = await balance(botId);
    const from = bot.mark();
    bot.socket.emit('solo.start', {});
    let handled = 0;
    let a = 0;
    let b = 0;
    let badgeOk = true;
    let leakQ = false;
    let lineOk = true;
    const bad = [];
    for (;;) {
      await bot.waitFor(() => bot.since(from, 'solo.question').length > handled || bot.since(from, 'solo.end').length > 0, 30000, 'r128 혼자 다음');
      if (bot.since(from, 'solo.end').length > 0) break;
      const q = bot.since(from, 'solo.question')[handled];
      handled += 1;
      const qid = await qidOfText(q.text);
      const ev = await expectOf(qid);
      const vid = ev !== null;
      if (Boolean(q.video?.badge) !== vid) {
        badgeOk = false;
        bad.push(`#${qid} 딱지 ${JSON.stringify(q.video)}`);
      }
      if (leak(q)) leakQ = true;
      if (q.n <= 8) {
        const ans = (await answersForText(q.text))[0];
        bot.socket.emit('solo.answer', { n: q.n, text: ans ?? '???' });
      }
      await bot.waitFor(() => bot.since(from, 'solo.result').some((r) => r.n === q.n) || bot.since(from, 'solo.end').length > 0, 8000, `r128 혼자 ${q.n} 결과`);
      const r = bot.since(from, 'solo.result').find((x) => x.n === q.n);
      if (r?.ok) {
        if (vid) a += 1;
        else b += 1;
        if (r.points !== (vid ? VIDEO_POINTS : 1)) bad.push(`#${qid} points ${r.points}`);
      }
      if (r && (vid ? !(r.video && r.video.no === ev.no && r.video.url === ev.url) : r.video)) {
        lineOk = false;
        bad.push(`#${qid} 영상 줄 ${JSON.stringify(r.video)}`);
      }
      if (r?.nextAt) bot.socket.emit('solo.next', { n: q.n, skip: true });
    }
    const end = bot.since(from, 'solo.end')[0];
    expectTrue('★★★ R128 혼자 하기 딱지 — 기출에만 · 문제 중 값에 제목 · 주소 없음', badgeOk && !leakQ, bad.join(' / '));
    expectTrue('★★★ R128 혼자 하기 해설 — 기출이면 영상 줄(주소 · t) · 아니면 없음 · 맞힘 포인트 기출 2 · 보통 1', lineOk && !bad.some((x) => x.includes('points')), bad.join(' / '));
    expectTrue(`★★★ R128 혼자 하기 맞힌 개수 = a + b 그대로(기출 ${a} · 보통 ${b})`, end?.correct === a + b && a > 0 && b > 0, JSON.stringify({ correct: end?.correct, a, b }));
    expectTrue(`★★★ R128 혼자 하기 끝 화면 — 맞힌 문제 ${2 * a + b}P(유튜브 기출 +${a})`, end?.earned?.solo === 2 * a + b && end?.earned?.video === a, JSON.stringify(end?.earned));
    await sleep(400);
    const beltPts = end?.belt?.change?.points ?? 0;
    const after = await balance(botId);
    expect(`★★★ R128 혼자 하기 잔액 = 앞 + 2a + b + 띠 ${beltPts}`, after - before, 2 * a + b + beltPts);
    const me = (await postJson('/api/me/points', undefined, bot.cookie, 'GET')).json;
    const shop = (await postJson('/api/shop', undefined, bot.cookie, 'GET')).json;
    expectTrue('★★ R128 잔액 같은 식 — /api/me/points = /api/shop = DB · soloVideo = a', me?.balance === after && shop?.balance === after && me?.soloVideo === a, JSON.stringify({ bal: me?.balance, shop: shop?.balance, after, soloVideo: me?.soloVideo }));
    return { a, b, after };
  }

  // ───────────────────────────────────────────────────────────────────────────
  // ③ 일시정지
  // ───────────────────────────────────────────────────────────────────────────
  /** 판을 열고 첫 문제를 맞혀 해설에 들어간다 */
  async function toExplain(bot, from, items) {
    bot.socket.emit('solo.start', items ? { items } : {});
    await bot.waitFor(() => bot.since(from, 'solo.question').length > 0 || bot.since(from, 'error').length > 0, 15000, '첫 문제');
    if (bot.since(from, 'error').length > 0) throw new Error('solo.start 거절: ' + JSON.stringify(bot.since(from, 'error')[0]));
    const q = bot.since(from, 'solo.question')[0];
    // 문제 중 멈춤 — 안 멈춘다
    bot.socket.emit('solo.pause', { n: q.n, why: 'button' });
    await sleep(300);
    const pausedInQ = bot.since(from, 'solo.paused').length;
    const ans = (await answersForText(q.text))[0];
    bot.socket.emit('solo.answer', { n: q.n, text: ans ?? '???' });
    await bot.waitFor(() => bot.since(from, 'solo.result').some((r) => r.n === q.n), 5000, '첫 결과');
    return { q, pausedInQ };
  }

  async function pauseCase(bot, why, label) {
    const from = bot.mark();
    const { q, pausedInQ } = await toExplain(bot, from);
    if (why === 'away') bot.socket.emit('solo.away', { n: q.n });
    else bot.socket.emit('solo.pause', { n: q.n, why });
    await bot.waitFor(() => bot.since(from, 'solo.paused').length > 0, 3000, `${label} 멈춤`).catch(() => false);
    const paused = bot.since(from, 'solo.paused')[0];
    expectTrue(`★★★ R128 D 일시정지(${label}) — 문제 중에는 안 멈춤 · 해설 중 멈춤`, pausedInQ === 0 && paused?.n === q.n, JSON.stringify({ pausedInQ, paused }));
    return { from, q };
  }

  async function pauseAll(bot, botId) {
    // 넷: 단추 · 탭 가림(solo.away) · 유튜브 링크 · 끊김
    for (const [why, label] of [
      ['button', '단추 · Alt+P'],
      ['away', '탭 가림 · 초점 잃음'],
      ['link', '유튜브 링크'],
    ]) {
      const { from } = await pauseCase(bot, why, label);
      bot.socket.emit('solo.quit', {});
      await bot.waitFor(() => bot.since(from, 'solo.end').length > 0, 6000, '그만');
    }
    // 끊김 — 해설 중 소켓이 끊기면 멈춘다(30초 시계 없음)
    {
      const from = bot.mark();
      const { q } = await toExplain(bot, from);
      bot.disconnect();
      await sleep(600);
      const row = await withDb(async (c) => (await c.query(`SELECT paused_at IS NOT NULL AS p, pause_state ->> 'why' AS why FROM solo_runs WHERE account_id = $1 AND ended_at IS NULL ORDER BY id DESC LIMIT 1`, [botId])).rows[0]);
      expectTrue('★★★ R128 D 일시정지(끊김 — 창 닫음 · 다른 앱) — 해설 중 끊기면 멈춘 판으로 DB 에', row?.p === true && row?.why === 'disconnect', JSON.stringify(row));
      // 다른 기기(새 소켓)로 다시 붙음 → solo.state pausedAt · 문제 카드(끝난 문제) · 정답 줄
      await bot.connect();
      const m2 = bot.mark();
      bot.socket.emit('solo.sync', {});
      await bot.waitFor(() => bot.since(m2, 'solo.state').length > 0, 4000, '다시 붙음');
      const st = bot.since(m2, 'solo.state').at(-1);
      expectTrue('★★★ R128 D 다시 붙음 · 다른 기기 — 멈춘 판(pausedAt) · 해설 중이던 문제와 정답이 그대로', st?.pausedAt > 0 && st?.last?.n === q.n && st?.question?.n === q.n, JSON.stringify({ pausedAt: st?.pausedAt, last: st?.last?.n, q: st?.question?.n }));
      bot.socket.emit('solo.quit', {});
      await bot.waitFor(() => bot.since(m2, 'solo.end').length > 0, 6000, '그만');
    }

    // ── 멈춘 채 기다림 · 서버 다시 켬 · 이어 하기 3초 · 그만두면 아이템 돌려받음
    const from = bot.mark();
    const items = { hint: 0, initial: 0, skip: 2 };
    // 아이템 값을 낼 수 있게(봇 계정은 앞 검사로 음수일 수 있다)
    const cur = await balance(botId);
    if (cur < 100) await withDb(async (c) => c.query(`INSERT INTO point_grants (account_id, amount, reason, note, seen_at) VALUES ($1, $2, 'admin', 'bot r128', now())`, [botId, 100 - cur]));
    const balBefore = await balance(botId);
    const { q } = await toExplain(bot, from, items);
    bot.socket.emit('solo.pause', { n: q.n, why: 'button' });
    await bot.waitFor(() => bot.since(from, 'solo.paused').length > 0, 3000, '멈춤');
    await sleep(4000); // 해설 · 카운트(4~12초)를 넘겨도 다음 문제가 오지 않는다
    expect('★★★ R128 D 멈춘 동안 다음 문제가 오지 않는다(해설 시계 서버에서 멈춤)', bot.since(from, 'solo.question').length, 1);
    const runRow = async () => withDb(async (c) => (await c.query(`SELECT id::text, ended_at IS NULL AS open, paused_at IS NOT NULL AS paused FROM solo_runs WHERE account_id = $1 ORDER BY id DESC LIMIT 1`, [botId])).rows[0]);
    const r0 = await runRow();
    bot.disconnect();
    log('  서버를 다시 켠다(멈춘 판이 남는지)');
    await restartServer();
    const r1 = await runRow();
    expectTrue('★★★ R128 D 서버를 다시 켜도 멈춘 판은 닫히지 않는다(부팅 정리가 paused 판을 건너뜀)', r1?.id === r0?.id && r1.open && r1.paused, JSON.stringify({ r0, r1 }));
    await bot.connect();
    const me = (await postJson('/api/solo/me', undefined, bot.cookie, 'GET')).json;
    expectTrue('★★ R128 D /api/solo/me — paused: true(혼자 하기에 들어오면 이어 할지 묻는다)', me?.paused === true, JSON.stringify(me));
    const m3 = bot.mark();
    bot.socket.emit('solo.sync', {});
    await bot.waitFor(() => bot.since(m3, 'solo.state').length > 0, 6000, '되살림');
    const st = bot.since(m3, 'solo.state').at(-1);
    expectTrue('★★★ R128 D 서버 다시 켠 뒤 — DB 에서 멈춘 판을 되살림(같은 문제 차례 · 정답 · 목숨 그대로)', st?.pausedAt > 0 && st?.last?.n === q.n && st?.lives === 3, JSON.stringify({ pausedAt: st?.pausedAt, n: st?.last?.n, lives: st?.lives }));
    // 이어 하기 — 3초 뒤 새 문제 · 시간은 나간 때부터
    const t0 = Date.now();
    bot.socket.emit('solo.next', { n: q.n, skip: true });
    await bot.waitFor(() => bot.since(m3, 'solo.resumed').length > 0, 3000, '이어 하기');
    const rs = bot.since(m3, 'solo.resumed')[0];
    await bot.waitFor(() => bot.since(m3, 'solo.question').length > 0, 8000, '이어 한 문제');
    const nq = bot.since(m3, 'solo.question')[0];
    const waited = Date.now() - t0;
    expectTrue(
      `★★★ R128 D 이어 하기 — 3초 카운트(firstAt) 뒤 새 문제 · 온전한 시간(endsAt − 나간 때 = limitMs) · 걸림 ${waited}ms`,
      rs && rs.firstAt - t0 >= 2500 && waited >= 2700 && nq.n === q.n + 1 && Math.abs(nq.endsAt - nq.limitMs - (rs.firstAt)) < 1500,
      JSON.stringify({ firstAt: rs?.firstAt - t0, waited, n: nq?.n, limit: nq?.limitMs }),
    );
    // 다시 멈추고(새 문제를 맞혀 해설로) → 그만두기 → 아이템 돌려받음(넘기기 2개 안 씀)
    const ans = (await answersForText(nq.text))[0];
    bot.socket.emit('solo.answer', { n: nq.n, text: ans ?? '???' });
    await bot.waitFor(() => bot.since(m3, 'solo.result').some((r) => r.n === nq.n), 5000, '둘째 결과');
    bot.socket.emit('solo.pause', { n: nq.n, why: 'button' });
    await bot.waitFor(() => bot.since(m3, 'solo.paused').length > 0, 3000, '둘째 멈춤');
    bot.socket.emit('solo.quit', {});
    await bot.waitFor(() => bot.since(m3, 'solo.end').length > 0, 6000, '그만두고 새로');
    const end = bot.since(m3, 'solo.end')[0];
    const price = SOLO_ITEMS.find((i) => i.kind === 'skip').price * 2;
    await sleep(300);
    const balAfter = await balance(botId);
    const rEnd = await withDb(async (c) => (await c.query(`SELECT end_reason, paused_at, pause_state, (flags ->> 'pauses')::int AS pauses, (flags ->> 'pausedMs')::int AS ms, (flags ->> 'restored')::int AS restored FROM solo_runs WHERE id = $1`, [r0.id])).rows[0]);
    expectTrue(
      `★★★ R128 D 멈춘 판 그만두기 — 그때까지 기록으로 끝(quit) · 안 쓴 아이템 ${price}P 돌려받음 · 멈춘 칸 비움 · 판 기록에 멈춘 횟수 · 시간`,
      end?.items?.refunded === price && rEnd?.end_reason === 'quit' && rEnd.paused_at === null && rEnd.pause_state === null && rEnd.pauses >= 2 && rEnd.ms >= 3500 && rEnd.restored === 1,
      JSON.stringify({ refunded: end?.items?.refunded, rEnd }),
    );
    expect('★★ R128 D 잔액 = 앞 + 맞힌 2문제 포인트(아이템 값은 다 돌려받음)', balAfter - balBefore, end.earned.solo + (end.earned.belt ?? 0));
  }

  async function r128() {
    log('시나리오 r128 — ★★★ 유튜브 기출(같이 하기 · 혼자 하기) · 판 점수 2 · 포인트 2P · 혼자 하기 해설 때 일시정지');
    const n = await setupVideo();
    log(`  봇 검사 영상 ${VNO} — 기출로 건 문제 ${n}개(짝수 id)`);
    try {
      await coop(false);
      await coop(true);
      const [s] = await makeBots(1);
      const sId = await idOf(s);
      await s.connect();
      s.leave();
      await sleep(300);
      const sp = await soloPoints(s, sId);
      // 영상을 지운 뒤에도 지난 포인트 그대로
      await dropVideo();
      expect('★★★ R128 영상을 장부(DB)에서 뺀 뒤에도 지난 포인트 그대로(맞힌 그때 기록)', await balance(sId), sp.after);
      await setupVideo();
      await pauseAll(s, sId);
    } finally {
      await dropVideo();
    }
    return checkSummary();
  }
  return { r128 };
}
