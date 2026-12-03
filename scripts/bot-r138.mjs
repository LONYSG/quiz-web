// =============================================================================
// ★★★ R138 봇 시나리오 — 찬종 12-03 피드백(bot.mjs 가 부른다 · SCENARIOS.r138e · …)
//   r138e  E 미니게임은 퀴즈에서만 — 퀴즈에서 미니게임(반응속도)을 켜 둔 채 노래로 바꾸고 시작 → 곡 5개 동안 미니게임이 한 번도 안 나온다
//          (서버 = SONG_MODE_PLAY_MS 짧게 · RESOLVED_WAIT_MS 짧게)
// =============================================================================

export function makeR138({ makeBots, withDb, sleep, expect, expectTrue, log }) {
  async function r138e() {
    log('시나리오 r138e — ★★★ E 미니게임은 퀴즈에서만(노래 판에 minigames:true 를 남겨 두고 시작)');
    const nSong = await withDb(async (c) => (await c.query(`SELECT count(*)::int n FROM minigame_items WHERE game = 'song' AND active`)).rows[0].n);
    if (nSong < 5) {
      expectTrue('★ 노래 항목이 검사 DB 에 있어야 한다', false, `song 활성 ${nSong}`);
      return false;
    }
    const bots = await makeBots(2);
    const [host, b2] = bots;
    for (const b of bots) await b.connect();
    host.createRoom('R138 E 노래');
    await host.waitFor(() => host.snapshot !== null, 6000, '방');
    const roomId = host.snapshot.room.id;
    b2.join(roomId);
    await b2.waitFor(() => b2.snapshot?.room.id === roomId, 6000, '입장');
    let m = host.mark();
    host.socket.emit('lobby.updateSettings', { questionCount: 5, minigames: true, minigameKeys: ['reaction'] });
    await host.waitFor(() => host.since(m, 'lobby.settingsUpdated').some((e) => e.settings?.minigames === true), 4000, '미니게임 켬');
    m = host.mark();
    host.socket.emit('lobby.updateSettings', { questionCount: 5, mode: 'song', songCount: 5, songCategories: ['kr', 'pop', 'jpop'], songDecades: ['2000', '2010', '2020'], songLegend: true });
    await host.waitFor(() => host.since(m, 'lobby.settingsUpdated').some((e) => e.settings?.mode === 'song'), 4000, '노래로');
    const st = host.since(m, 'lobby.settingsUpdated').pop()?.settings ?? {};
    expectTrue('★ 노래로 바꿔도 저장된 minigames 값은 그대로(지우지 않음 — 퀴즈로 오면 되살아남)', st.minigames === true && st.mode === 'song', JSON.stringify({ mode: st.mode, minigames: st.minigames }));
    const g = host.mark();
    host.socket.emit('game.start', {});
    await host.waitFor(() => host.since(g, 'game.started').length > 0, 12000, '시작');
    await host.waitFor(() => host.since(g, 'game.result').length > 0, 120000, '끝(곡 5)');
    const mg = host.since(g, 'minigame.state').length;
    const songs = host.since(g, 'question.resolved').length;
    expectTrue('★★★ R138 E 노래 판 곡 5개 동안 미니게임이 한 번도 안 나온다(minigame.state 0)', mg === 0 && songs >= 5, JSON.stringify({ mg, songs }));
    // 퀴즈로 돌아오면 되살아난 값으로 퀴즈 판에는 나온다(같은 서버 — 고치기 전 길이 살아 있는지)
    m = host.mark();
    host.socket.emit('game.toLobby', {});
    await sleep(800);
    host.socket.emit('lobby.updateSettings', { mode: 'quiz', questionCount: 5 });
    await host.waitFor(() => host.since(m, 'lobby.settingsUpdated').some((e) => e.settings?.mode === 'quiz'), 4000, '퀴즈로');
    const st2 = host.since(m, 'lobby.settingsUpdated').pop()?.settings ?? {};
    expectTrue('★ 퀴즈로 돌아오면 미니게임 켬이 되살아난다', st2.minigames === true, JSON.stringify({ minigames: st2.minigames, keys: st2.minigameKeys }));
    for (const b of bots) b.close?.();
    return true;
  }
  return { r138e };
}
