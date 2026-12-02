// =============================================================================
// ★★ R137 봇 시나리오 — 통계 제외 딱지(예외 · 봇) — bot.mjs 가 부른다(SCENARIOS.r137)
//   서버 = SOLO=1 · BELT=1 · 혼자 하기 문제 3초(검사 서버 — NODE_ENV ≠ production)
//
//   ① 새 계정 셋(보통 N1 · N2 · 예외 E — 이름은 판마다 새로: 처음 보는 문제라 "이미 본 사람"으로 빠지지 않게)
//      검사 서버는 bot_ 아이디에 'bot' 딱지를 저절로 붙인다 → N1 · N2 는 딱지를 떼고, E 는 stat-exclude.mjs 로 'exception'
//   ② 같이 하기 2문제: 1번 = E 가 가까운 오답 → 정답(먼저 맞힘) · N2 도 가까운 오답 / 2번 = N1 정답
//      → play_events.is_bot(E 참 · N 거짓) · near_misses(E 없음 · N2 있음)
//   ③ 혼자 하기: E · N1 한 판씩 → solo_runs.is_bot(E 참 · N1 거짓)
//   ④ 예외 붙은 채로 보고 → 떼고 다시: play-stats · hint-solve · question-stats · answer-near · feedback-report · activity 가
//      E 를 빼다가 떼면 다시 넣는지(딱지가 지금 값으로 걸러지는지 — 지난 줄은 고치지 않는다)
//   ⑤ 예외도 포인트 주기 · 평가 채택 됨 · 봇 딱지는 거절(지금 규칙) · 제보 보고 "(예외)" · --no-bots 에 남음
//   ⑥ 실 서버 모드(NODE_ENV=production)로 가입 함수 → botany… · bot_… 아이디에 딱지 없음 · 가입 선물 받음 / 검사 모드 → bot 딱지 · 선물 없음
// =============================================================================

import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, readFileSync, renameSync } from 'node:fs';
import path from 'node:path';

export function makeR137({ Bot, ROOT, DATABASE_URL, withDb, sleep, expect, expectTrue, checkSummary, answersForText, postJson, log }) {
  const runScript = (file, extra) =>
    new Promise((resolve) => {
      const p = spawn(process.execPath, [path.join(ROOT, 'scripts', file), ...extra], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, DATABASE_URL } });
      let out = '';
      p.stdout.on('data', (d) => (out += d));
      p.stderr.on('data', (d) => (out += d));
      p.on('close', (code) => resolve({ code, out: out.trim() }));
    });
  const tagOf = async (login) => withDb(async (c) => (await c.query(`SELECT stat_exclude FROM accounts WHERE login_id = $1`, [login])).rows[0]?.stat_exclude ?? null);
  const kstToday = () => new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);

  async function soloOnce(bot) {
    const from = bot.mark();
    bot.socket.emit('solo.start', {});
    await bot.waitFor(() => bot.since(from, 'solo.question').length > 0 || bot.since(from, 'error').length > 0, 15000, 'r137 혼자 첫 문제');
    const q = bot.since(from, 'solo.question')[0];
    if (!q) {
      log(`  혼자 하기 못 엶: ${JSON.stringify(bot.since(from, 'error')[0] ?? null)}`);
      return null;
    }
    const ans = (await answersForText(q.text))[0];
    bot.socket.emit('solo.answer', { n: q.n, text: ans ?? '???' });
    await bot.waitFor(() => bot.since(from, 'solo.result').some((r) => r.n === q.n) || bot.since(from, 'solo.end').length > 0, 8000, 'r137 혼자 결과');
    bot.socket.emit('solo.quit', {});
    await bot.waitFor(() => bot.since(from, 'solo.end').length > 0, 8000, 'r137 혼자 끝');
    return bot.since(from, 'solo.started')[0]?.runId ?? null;
  }

  async function r137() {
    log('시나리오 r137 — ★★ 통계 제외 딱지(예외 · 봇)');
    const tag = Date.now().toString(36).slice(-5);
    const n1 = new Bot(`r7n${tag}`);
    const n2 = new Bot(`r7m${tag}`);
    const e = new Bot(`r7e${tag}`);
    const bad = new Bot('r7bot'); // 봇 딱지 그대로(거절 확인용)
    for (const b of [n1, n2, e, bad]) await b.auth();

    log('\n[1] 딱지 — 검사 서버의 bot_ 가입은 저절로 bot · stat-exclude.mjs 로 바꾸기');
    expect('★★ 검사 서버 가입 = bot 딱지 저절로', await tagOf(e.loginId), 'bot');
    await withDb((c) => c.query(`UPDATE accounts SET stat_exclude = NULL, stat_exclude_note = NULL, stat_exclude_at = NULL WHERE login_id = ANY($1)`, [[n1.loginId, n2.loginId, e.loginId]]));
    const find = await runScript('stat-exclude.mjs', ['--find', e.nickname]);
    expectTrue('★ --find 닉네임으로 찾기(읽기)', find.code === 0 && find.out.includes(e.loginId) && find.out.includes('딱지 없음'), find.out.split('\n').slice(0, 2).join(' / '));
    const pre = await runScript('stat-exclude.mjs', ['--on', e.loginId, '--kind', 'exception', '--note', 'R137 봇 · OCR+AI 흉내 — 한글 메모']);
    expectTrue('★ --yes 없으면 보여 주기만(exit 2 · 쓰기 0)', pre.code === 2 && (await tagOf(e.loginId)) === null, `${pre.code}`);
    const on = await runScript('stat-exclude.mjs', ['--on', e.loginId, '--kind', 'exception', '--note', 'R137 봇 · OCR+AI 흉내 — 한글 메모', '--yes']);
    expectTrue('★★ --on exception --yes → 예외 딱지', on.code === 0 && (await tagOf(e.loginId)) === 'exception', on.out.split('\n').at(-1));
    const again = await runScript('stat-exclude.mjs', ['--on', e.loginId, '--kind', 'exception', '--note', 'x', '--yes']);
    expectTrue('★ 이미 있으면 그렇다고만', again.code === 0 && again.out.includes('이미'), again.out.split('\n').at(-1));
    const list = await runScript('stat-exclude.mjs', ['--list']);
    expectTrue('★ --list = 예외만(봇은 수만)', list.code === 0 && list.out.includes(e.loginId) && !list.out.includes(bad.loginId) && /봇 딱지 \d+개/.test(list.out), list.out.split('\n')[0]);

    log('\n[2] 같이 하기 2문제 — 1번 E 가 먼저 맞힘 · 2번 N1');
    for (const b of [n1, n2, e]) await b.connect();
    n1.createRoom('R137 예외');
    await n1.waitFor(() => n1.snapshot !== null, 6000, '방');
    for (const b of [n2, e]) {
      b.join(n1.snapshot.room.id);
      await b.waitFor(() => b.snapshot?.room.id === n1.snapshot.room.id, 6000, '입장');
    }
    n1.socket.emit('lobby.updateSettings', { questionCount: 2, minigames: false, minigameOnly: false });
    await sleep(400);
    n1.socket.emit('game.start', {});
    await n1.waitFor(() => n1.snapshot?.room.state === 'QUESTION_ACTIVE' && n1.snapshot.question?.index === 1, 20000, '문제 1');
    const answers1 = await answersForText(n1.snapshot.question.text);
    const { normalizeAnswer } = await import('../shared/dist/index.js');
    const base = answers1.find((a) => [...normalizeAnswer(a)].length >= 2) ?? answers1[0];
    await sleep(300);
    e.chat(`${base}맞나`);
    n2.chat(`${base}같은데`);
    await sleep(500);
    const g1 = n1.mark();
    e.chat(answers1[0]);
    await n1.waitFor(() => n1.since(g1, 'question.resolved').length > 0, 8000, '1번 정답');
    const r1 = n1.since(g1, 'question.resolved')[0];
    expectTrue('★ 1번 = E 가 맞힘(예외도 판 진행 · 점수 그대로)', r1.reason === 'correct' && r1.winnerAccountId === e.snapshot.me.accountId, r1.reason);
    await n1.waitFor(() => n1.snapshot?.room.state === 'QUESTION_ACTIVE' && n1.snapshot.question?.index === 2, 30000, '문제 2');
    const [a2] = await answersForText(n1.snapshot.question.text);
    n1.chat(a2);
    await n1.waitFor(() => n1.snapshot?.room.state === 'GAME_RESULT', 30000, '결과');
    const gameId = n1.snapshot.result?.gameId;
    // play_events 는 판 끝에 곁가지로 쓴다 — 줄이 들어올 때까지(최대 10초)
    let pe = [];
    for (let i = 0; i < 20 && pe.length < 6; i += 1) {
      await sleep(500);
      pe = (await withDb((c) => c.query(`SELECT a.login_id, pe.is_bot FROM play_events pe JOIN accounts a ON a.id = pe.account_id WHERE pe.game_id = $1`, [gameId]))).rows;
    }
    expectTrue('★★ play_events.is_bot — E 참 · N1 · N2 거짓(딱지로 찍음)', pe.length >= 6 && pe.every((r) => r.is_bot === (r.login_id === e.loginId)), JSON.stringify(pe.map((r) => `${r.login_id.slice(-6)}:${r.is_bot}`)));
    const nm = (await withDb((c) => c.query(`SELECT a.login_id FROM near_misses n JOIN accounts a ON a.id = n.account_id WHERE n.game_id = $1`, [gameId]))).rows.map((r) => r.login_id);
    expectTrue('★★ 근접 오답 — E 는 남기지 않음 · N2 는 남김', nm.includes(n2.loginId) && !nm.includes(e.loginId), JSON.stringify(nm));
    const qid1 = (await withDb((c) => c.query(`SELECT question_id::text FROM game_questions WHERE game_id = $1 AND question_index = 1`, [gameId]))).rows[0].question_id;
    // 딱지 붙기 전 기록을 흉내: E 의 근접 오답 한 줄을 직접(옛 기록도 지금 딱지로 걸러지는지)
    await withDb((c) => c.query(`INSERT INTO near_misses (question_id, account_id, game_id, normalized, nearest, distance, kind) VALUES ($1, $2, $3, $4, $5, 2, 'contains')`, [qid1, e.snapshot.me.accountId, gameId, `${normalizeAnswer(base)}r7옛줄`, normalizeAnswer(base)]));

    log('\n[3] 혼자 하기 — E · N1(방에서 나온 뒤)');
    for (const b of [n2, e, n1]) {
      b.leave();
      await sleep(300);
    }
    await soloOnce(e);
    await soloOnce(n1);
    const sr = (await withDb((c) => c.query(`SELECT a.login_id, s.is_bot FROM solo_runs s JOIN accounts a ON a.id = s.account_id WHERE a.login_id = ANY($1)`, [[e.loginId, n1.loginId]]))).rows;
    expectTrue('★★ solo_runs.is_bot — E 참 · N1 거짓', sr.length === 2 && sr.every((r) => r.is_bot === (r.login_id === e.loginId)), JSON.stringify(sr));

    log('\n[4] 평가 · 제보(예외 E · 보통 N2 · 봇)');
    await withDb(async (c) => {
      for (const [b, vote] of [[e, -1], [n2, 1], [bad, -1]]) {
        await c.query(
          `INSERT INTO question_feedback (question_id, account_id, game_id, vote, reasons, comment) SELECT $1, a.id, $2, $3, $4, $5 FROM accounts a WHERE a.login_id = $6
           ON CONFLICT DO NOTHING`,
          [qid1, gameId, vote, vote === -1 ? ['answer'] : [], `r137 ${b.loginId.slice(-6)} 의견`, b.loginId],
        );
      }
    });
    const fb = Object.fromEntries((await withDb((c) => c.query(`SELECT a.login_id, f.id::text FROM question_feedback f JOIN accounts a ON a.id = f.account_id WHERE f.question_id = $1 AND a.login_id = ANY($2)`, [qid1, [e.loginId, n2.loginId, bad.loginId]]))).rows.map((r) => [r.login_id, r.id]));
    const rep = await postJson('/api/reports', { kind: 'bug', text: 'r137 예외 제보', screen: 'lobby' }, e.cookie);
    expect('★ 예외도 제보 접수', rep.status, 200);

    // ── 보고 묶음(딱지 있음 · 없음 비교)
    const today = kstToday();
    const qsFile = path.join(ROOT, 'data', 'stats', 'question-stats.json');
    const qsBak = `${qsFile}.r137bak`;
    if (existsSync(qsFile)) copyFileSync(qsFile, qsBak);
    const reports = async (label) => {
      const ps = await runScript('play-stats-report.mjs', ['--games', String(gameId), '--min', '1', '--out', path.join(ROOT, 'tmp', `r137-ps-${label}.json`)]);
      const psJson = JSON.parse(readFileSync(path.join(ROOT, 'tmp', `r137-ps-${label}.json`), 'utf8'));
      const hs = await runScript('hint-solve-report.mjs', ['--games', String(gameId)]);
      const qs = await runScript('question-stats.mjs', ['--since', today, '--min', '1']);
      const qsJson = JSON.parse(readFileSync(qsFile, 'utf8'));
      const an = await runScript('answer-near-report.mjs', ['--since', '1']);
      const anMd = readFileSync(path.join(ROOT, 'tmp', 'answer-near-report.md'), 'utf8');
      const fr = await runScript('feedback-report.mjs', ['--no-bots', '--since', today]);
      const ac = await runScript('activity-report.mjs', ['--days', '1', '--limit', '200']);
      const rr = await runScript('reports-report.mjs', ['--no-bots', '--since', today]);
      return {
        codes: [ps.code, hs.code, qs.code, an.code, fr.code, ac.code, rr.code],
        q1: psJson.items.find((x) => x.id === qid1),
        hs: hs.out.split('\n').filter((l) => l.startsWith('| 등급') || l.startsWith('| 합')).join('\n'),
        qsPeople: qsJson.questions.find((x) => String(x.id) === qid1)?.people ?? 0,
        nearOld: anMd.includes('r7옛줄'),
        fr: fr.out,
        ac: ac.out,
        rr: rr.out,
      };
    };
    log('\n[5] 예외 딱지 있음 — 보고에서 E 가 빠지는지');
    const on1 = await reports('on');
    expectTrue('보고 스크립트 전부 exit 0', on1.codes.every((x) => x === 0), JSON.stringify(on1.codes));
    expectTrue('★★★ play-stats — 1번은 "봇만"(E 의 정답이 사람 셈에서 빠짐)', on1.q1?.bot === 1 && on1.q1?.pre === 0, JSON.stringify(on1.q1));
    expectTrue('★★ answer-near — E 의 옛 근접 오답 줄 빠짐', !on1.nearOld, '');
    const frDown = (o) => o.split('\n').find((l) => l.includes(`f#${fb[e.loginId]} `)) ?? '';
    expectTrue('★★ feedback-report — 셈에서 빠짐을 머리에 적고 · E 의 👎 설문은 "(예외)" 로 보임(채택용)', /딱지\(봇 · 예외\) 표 \d+행은 셈에서 뺌/.test(on1.fr) && frDown(on1.fr).includes('(예외)'), frDown(on1.fr));
    expectTrue('★★ feedback-report --no-bots — 봇 딱지 설문은 안 보임', !on1.fr.includes(`f#${fb[bad.loginId]} `), '');
    expectTrue('★★ activity — E 는 "(예외)" 로 보이고 사람별 합계에서 빠짐', on1.ac.includes(`${e.nickname} (예외)`) && /사람별 \d+명 \(\+ 딱지 \d+명 — 합계에서 뺌\)/.test(on1.ac), on1.ac.split('\n').find((l) => l.includes('사람별')) ?? '');
    expectTrue('★★ reports-report --no-bots — 예외 제보는 남고 "(예외)"', on1.rr.includes('(예외)') && on1.rr.includes('r137 예외 제보'), '');

    log('\n[6] 딱지 떼기 — 지난 기록이 다시 드는지');
    const off = await runScript('stat-exclude.mjs', ['--off', e.loginId, '--yes']);
    expectTrue('★ --off --yes → 딱지 없음', off.code === 0 && (await tagOf(e.loginId)) === null, off.out.split('\n').at(-1));
    const off1 = await reports('off');
    expectTrue('★★★ play-stats — 떼면 1번은 E 의 정답이 "힌트 전"으로 다시 셈', off1.q1?.bot === 0 && off1.q1?.pre === 1, JSON.stringify(off1.q1));
    expectTrue('★★ hint-solve — 떼기 전 · 뒤 표가 다르다', on1.hs !== off1.hs, `${on1.hs.split('\n').at(-1)} → ${off1.hs.split('\n').at(-1)}`);
    expectTrue('★★ question-stats — 떼면 1번 사람 수가 1 늘어남', off1.qsPeople === on1.qsPeople + 1, `${on1.qsPeople} → ${off1.qsPeople}`);
    expectTrue('★★ answer-near — 떼면 E 의 옛 줄 다시 보임', off1.nearOld, '');
    expectTrue('★ activity — 떼면 "(예외)" 표시 없음', !off1.ac.includes(`${e.nickname} (예외)`) && off1.ac.includes(e.nickname), '');
    if (existsSync(qsBak)) renameSync(qsBak, qsFile); // 저장소의 question-stats.json 을 그대로 돌려 둔다

    log('\n[7] 포인트 · 채택 — 예외는 됨 · 봇 딱지는 거절');
    await runScript('stat-exclude.mjs', ['--on', e.loginId, '--kind', 'exception', '--note', 'R137 다시', '--yes']);
    const gE = await runScript('points-grant.mjs', ['--login', e.loginId, '--points', '3', '--reason', 'admin', '--note', 'r137', '--yes']);
    expectTrue('★★ 예외 계정에 포인트 주기 됨', gE.code === 0 && gE.out.includes('✔'), gE.out.split('\n').at(-1));
    const gB = await runScript('points-grant.mjs', ['--login', bad.loginId, '--points', '3', '--reason', 'admin', '--note', 'r137', '--yes']);
    expectTrue('★★ 봇 딱지 계정은 거절(지금 규칙)', gB.code !== 0 && gB.out.includes('봇'), gB.out.split('\n').at(-1));
    const aE = await runScript('feedback-adopt.mjs', ['--id', fb[e.loginId], '--yes']);
    expectTrue('★★ 예외 계정 평가 채택 됨(+5P)', aE.code === 0, aE.out.split('\n').at(-1));
    const aB = await runScript('feedback-adopt.mjs', ['--id', fb[bad.loginId], '--yes']);
    expectTrue('★★ 봇 딱지 계정 평가 채택 거절', aB.code !== 0 && aB.out.includes('봇'), aB.out.split('\n').at(-1));
    const me = await e.req('GET', '/api/me/points');
    expectTrue('★ 예외 계정 포인트 API 그대로(지급 · 채택 들어감)', me.status === 200 && Number(me.json?.balance ?? me.json?.points?.balance ?? 0) > 0, JSON.stringify(me.json).slice(0, 120));

    log('\n[8] 가입 — 실 서버 모드는 아이디 모양을 보지 않는다');
    process.env.DATABASE_URL ??= DATABASE_URL;
    const { createAccount } = await import('../server/dist/db/accounts.js');
    const was = process.env.NODE_ENV;
    const r = Math.random().toString(36).slice(2, 7);
    const giftOf = async (login) => withDb(async (c) => (await c.query(`SELECT a.stat_exclude, (SELECT count(*)::int FROM point_grants g WHERE g.account_id = a.id AND g.reason = 'signup') AS gift FROM accounts a WHERE a.login_id = $1`, [login])).rows[0]);
    try {
      process.env.NODE_ENV = 'production';
      for (const login of [`botany${r}`, `bot_${r}`, `uic${r}`]) {
        await createAccount(login, 'x'.repeat(20), `R137${login}`.slice(0, 20));
        const g = await giftOf(login);
        expectTrue(`★★★ 실 서버 모드 가입 ${login} — 딱지 없음 · 가입 선물 받음`, g?.stat_exclude === null && g?.gift === 1, JSON.stringify(g));
      }
      process.env.NODE_ENV = 'test';
      const tl = `bot_t${r}`;
      await createAccount(tl, 'x'.repeat(20), `R137t${r}`);
      const g2 = await giftOf(tl);
      expectTrue('★★ 검사 서버 모드 가입 bot_… — bot 딱지 · 선물 없음(지금처럼)', g2?.stat_exclude === 'bot' && g2?.gift === 0, JSON.stringify(g2));
    } finally {
      if (was === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = was;
      const { closePool } = await import('../server/dist/db/pool.js');
      await closePool().catch(() => {});
    }
    for (const b of [n1, n2, e]) b.disconnect?.();
    return checkSummary();
  }

  return { r137 };
}
