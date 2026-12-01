// =============================================================================
// ★★★ R128 — `node scripts/ui-check.mjs --r128[=solo|coop]` · SHOT_DIR=r128
//   서버 스위치: GONGBANG=1 SOLO=1 BELT=1 SOLO_TEST_TIME_MS=20000 RESOLVED_WAIT_MS=6000
//   검사 DB 에 검사 영상(9128 · 어제 공개)을 넣고 고른 문제 Qv 를 기출로(나머지는 아님)
//   solo — PC 1440 · 모바일 390: 문제 카드 머리(기출 · 기출 아님) · 정답 전 DOM 에 제목 · 주소 없음 · 기출 맞힘 연출 연속 사진(보통 맞힘과 나란히) ·
//          해설 영상 줄(주소 · t · 새 탭 · noopener) · [일시정지] · Alt+P · 링크 누름 → 멈춤 · [이어 하기] 3 · 2 · 1 · 안내 한 줄 · 끝 화면 포인트 줄
//   coop — PC · 모바일: 같이 하기 문제 머리(기출 · 기출 아님) · 정답 공개 영상 줄 · 정답자 +2 · 빨간 연출
// =============================================================================

import path from 'node:path';

const PC = { w: 1440, h: 900, n: 'pc' };
const M = { w: 390, h: 844, n: 'm390' };
const VNO = 9128;
const YT = 'UiChk12345x';

export async function r128Flow(ctx, part = 'all') {
  const { browser, BASE, sleep, snap, record, realClick, signUp, newPage, touchDevice, withPg, ACCOUNT_PREFIX, createRoom, setQuestionCount } = ctx;
  const site = await (await fetch(`${BASE}/api/site`)).json();
  // solo = GONGBANG=1 SOLO=1 BELT=1 · coop = GONGBANG 없이(옛 첫 화면의 [방 만들기] 길 — createRoom 도우미) — 둘을 따로 돌린다
  if (part === 'solo' && (!site.gongbang || !site.solo)) {
    record('★ R128 solo — 서버 스위치 GONGBANG=1 SOLO=1 BELT=1 로 돌려야 한다', false, JSON.stringify(site));
    return;
  }
  if (part === 'coop' && site.gongbang) {
    record('★ R128 coop — GONGBANG 없이 돌려야 한다(방 만들기 도우미가 옛 첫 화면 길)', false, JSON.stringify(site));
    return;
  }
  if (part === 'all') {
    record('★ R128 — --r128=solo 와 --r128=coop 를 따로(서버 스위치가 다르다)', false, '');
    return;
  }
  const J = async (page, js) => JSON.parse(await page.evaluate(`JSON.stringify(${js})`));
  const has = async (page, sel) => page.evaluate(`document.querySelector(${JSON.stringify(sel)}) !== null`);
  const ansOf = async (text) =>
    withPg(async (c) => (await c.query(`SELECT qa.answer_text FROM question_answers qa JOIN questions q ON q.id = qa.question_id WHERE q.question_text = $1 ORDER BY qa.is_primary DESC, qa.id LIMIT 1`, [text])).rows[0]?.answer_text ?? '');
  const qidOf = async (text) => withPg(async (c) => (await c.query(`SELECT id::text AS id FROM questions WHERE question_text = $1 AND is_active ORDER BY id LIMIT 1`, [text])).rows[0]?.id ?? null);
  // 검사 영상: 활성 문제 가운데 id 가 짝수인 것 = 기출(혼자 하기는 등급을 따라 문제가 나오므로 고를 수 없다 — 반쯤 걸어 둔다)
  await withPg(async (c) => {
    await c.query(`DELETE FROM videos WHERE id = $1`, [VNO]);
    await c.query(
      `INSERT INTO videos (id, series, series_no, title, youtube_url, youtube_id, publish_at, state)
       VALUES ($1, 'daily', 9128, '옆에서 봐야 보이는 해골 | 오늘의 상식 26.11.30', 'https://youtu.be/${YT}', '${YT}', now() - interval '1 day', 'uploaded')`,
      [VNO],
    );
    await c.query(
      `INSERT INTO video_questions (video_id, position, question_id, answer_text, t_question)
       SELECT $1, row_number() OVER (ORDER BY q.id), q.id, q.display_answer, (q.id % 400) + 0.5
         FROM questions q WHERE q.status = 'approved' AND q.is_active AND q.question_type = 'short_answer' AND q.id % 2 = 0
           AND q.id NOT IN (SELECT question_id FROM video_questions WHERE question_id IS NOT NULL)`,
      [VNO],
    );
  });
  const expectOf = async (qid) =>
    withPg(async (c) => {
      const r = (
        await c.query(
          `SELECT v.id AS no, v.youtube_id, vq.t_question::float AS t FROM video_questions vq JOIN videos v ON v.id = vq.video_id
            WHERE vq.question_id = $1 AND v.youtube_url IS NOT NULL AND coalesce(v.publish_at, v.uploaded_at, '-infinity'::timestamptz) <= now()
            ORDER BY (v.series = 'daily') DESC, coalesce(v.publish_at, v.uploaded_at) ASC NULLS FIRST, v.id ASC LIMIT 1`,
          [qid],
        )
      ).rows[0];
      return r ? { no: r.no, url: `https://youtu.be/${r.youtube_id}?t=${Math.floor(r.t)}` } : null;
    });
  const LEAK = `(() => { const h = document.body.innerHTML; return /youtu\\.be|youtube\\.com\\/watch|data-yt-video|오늘의 상식 26\\./.test(h.replace(/https:\\/\\/www\\.youtube\\.com\\/@[^"]*/g, '')); })()`;

  try {
    // ═════════════════════════════════════════════════════════════════════════
    // solo
    // ═════════════════════════════════════════════════════════════════════════
    if (part === 'solo' || part === 'all') {
      const S = await newPage(browser, 'r128-solo', true);
      for (const sz of [PC, M]) {
        if (sz === M) await touchDevice(S, M.w, M.h, true);
        else {
          await touchDevice(S, PC.w, PC.h, false);
          await S.setViewport(PC.w, PC.h);
        }
        if (sz === PC) await signUp(S, 'r128s', '기출봄');
        else await S.goto(`${BASE}/`);
        await S.waitFor("document.querySelector('[data-gb-solo]') !== null", 8000);
        await sleep(400);
        await realClick(S, '[data-gb-solo]');
        await S.waitFor("document.querySelector('[data-solo-start]') !== null", 8000);
        await sleep(400);
        await realClick(S, '[data-solo-start]');
        const shot = { yt: false, plain: false, burstYt: false, burstPlain: false, line: false, pause: false, link: false, altp: false };
        let n = 0;
        let ytCorrect = 0;
        let plainCorrect = 0;
        for (let guard = 0; guard < 14; guard += 1) {
          await S.waitFor(`Number(document.querySelector('[data-solo-q]')?.dataset.soloQ ?? 0) > ${n} && document.querySelector('[data-solo-q]')?.dataset.soloPhase === 'question'`, 15000);
          n = Number(await S.evaluate("document.querySelector('[data-solo-q]').dataset.soloQ"));
          await sleep(250);
          const text = await S.evaluate("document.querySelector('[data-solo] .q-text')?.dataset.text ?? ''");
          const qid = await qidOf(text);
          const ev = await expectOf(qid);
          const badge = await has(S, '[data-solo] .q-head [data-yt-badge]');
          record(`★★★ R128 혼자 하기(${sz.n}) ${n}번 딱지 — 기출 ${ev ? '맞음' : '아님'} → 딱지 ${badge ? '있음' : '없음'}`, badge === (ev !== null), `#${qid}`);
          const leak = await S.evaluate(LEAK);
          record(`★★★ R128 혼자 하기(${sz.n}) ${n}번 — 정답 전에는 영상 제목 · 주소가 DOM 어디에도 없다`, leak === false, '');
          const head = await J(S, "(() => { const h = document.querySelector('[data-solo] .q-head'); const r = h.getBoundingClientRect(); const kids = [...h.children].filter((k) => k.offsetParent).map((k) => { const b = k.getBoundingClientRect(); return Math.round(b.top + b.height / 2); }); return { h: Math.round(r.height), oneLine: Math.max(...kids) - Math.min(...kids) <= 4, over: h.scrollWidth - h.clientWidth }; })()");
          record(`★★ R128 혼자 하기(${sz.n}) ${n}번 머리 줄 한 줄 · 넘침 없음(딱지 ${badge ? '있음' : '없음'})`, head.oneLine && head.over <= 1, JSON.stringify(head));
          if (ev && !shot.yt) {
            await snap(S, `r128-solo-${sz.n}-head-yt`);
            shot.yt = true;
          }
          if (!ev && !shot.plain) {
            await snap(S, `r128-solo-${sz.n}-head-plain`);
            shot.plain = true;
          }
          const ans = await ansOf(text);
          const wantBurst = (ev && !shot.burstYt) || (!ev && !shot.burstPlain);
          await S.setInput('[data-solo-input]', ans);
          await S.key('Enter');
          if (wantBurst) {
            // 맞힘 연출 연속 사진(0.1 · 0.4 · 0.8초)
            for (const [i, ms] of [[1, 100], [2, 300], [3, 400]]) {
              await sleep(ms);
              await snap(S, `r128-solo-${sz.n}-hit-${ev ? 'yt' : 'plain'}-${i}`);
            }
            if (ev) shot.burstYt = true;
            else shot.burstPlain = true;
          }
          await S.waitFor("document.querySelector('[data-solo-reveal]') !== null", 5000);
          const ok = (await S.evaluate("document.querySelector('[data-solo-reveal]')?.dataset.soloReveal")) === 'ok';
          if (ok && ev) ytCorrect += 1;
          if (ok && !ev) plainCorrect += 1;
          if (ev && ok) {
            await S.waitFor("document.querySelector('[data-solo] .yt-line') !== null", 4000).catch(() => false);
            const line = await J(S, "(() => { const a = document.querySelector('[data-solo] .yt-line'); return a ? { href: a.getAttribute('href'), target: a.target, rel: a.rel, text: a.innerText.replace(/\\s+/g, ' ').trim(), urlInText: /youtu/.test(a.innerText) } : null; })()");
            record(`★★★ R128 혼자 하기(${sz.n}) 해설 영상 줄 — 주소 = 장부(검사 영상) 그 문제 시각 · 새 탭 · noopener · 주소 글자 없음`, line?.href === ev.url && line.target === '_blank' && /noopener/.test(line.rel) && !line.urlInText && /오늘의 상식/.test(line.text), JSON.stringify({ line, want: ev.url }));
            if (!shot.line) {
              await snap(S, `r128-solo-${sz.n}-explain-video`);
              shot.line = true;
            }
          }
          const note = await S.evaluate("document.querySelector('[data-solo-pause-note]')?.innerText ?? ''");
          const pauseBtnText = await S.evaluate("document.querySelector('[data-solo-pause]')?.innerText ?? ''");
          // ★ R135 B-1(찬종 12-01 "그냥 안내문구 없애자. 어차피 버튼으로 유추 가능해") — 안내 한 줄은 없다 · [일시정지] 단추(PC 는 Alt+P)
          if (n === 1) record(`★★ R128 → R135 혼자 하기(${sz.n}) 해설 — 안내 한 줄 없음 · [일시정지] 단추${sz === PC ? ' · Alt+P' : ''}`, note === '' && /일시정지/.test(pauseBtnText) && (sz === M || /Alt\+P/.test(pauseBtnText)), `${note} / 단추 ${pauseBtnText}`);
          // 일시정지 — PC: 1번 단추 · 2번 Alt+P · 기출 해설에서 링크 / 모바일: 1번 단추 · 기출 해설에서 링크
          let pausedBy = null;
          if (!shot.pause) pausedBy = 'button';
          else if (sz === PC && !shot.altp) pausedBy = 'altp';
          else if (ev && ok && !shot.link) pausedBy = 'link';
          if (pausedBy) {
            if (pausedBy === 'button') await realClick(S, '[data-solo-pause]');
            else if (pausedBy === 'altp') await S.key('p', { alt: true, code: 'KeyP' });
            else {
              // 링크 누름 = 새 탭(창이 초점을 잃음) → 저절로 멈춤 · 시험 브라우저는 새 탭을 띄우지 않게 click 만 흉내(onClick → 멈춤)
              await S.evaluate("(() => { const a = document.querySelector('[data-solo] .yt-line'); a.addEventListener('click', (e) => e.preventDefault(), { once: true }); a.click(); })()");
            }
            const got = await S.waitFor("document.querySelector('[data-solo-paused]') !== null", 4000).then(() => true).catch(() => false);
            record(`★★★ R128 혼자 하기(${sz.n}) 일시정지(${pausedBy === 'button' ? '단추' : pausedBy === 'altp' ? 'Alt+P' : '유튜브 링크'}) → "일시정지됨 · 이어 하기"`, got, '');
            if (pausedBy === 'button') {
              shot.pause = true;
              await snap(S, `r128-solo-${sz.n}-paused`);
              const before = Number(await S.evaluate("document.querySelector('[data-solo-q]').dataset.soloQ"));
              await sleep(6000);
              const still = Number(await S.evaluate("document.querySelector('[data-solo-q]')?.dataset.soloQ ?? 0"));
              record(`★★★ R128 혼자 하기(${sz.n}) 멈춘 동안(6초) 다음 문제가 안 나온다 · 정답 · 해설 그대로`, still === before && (await has(S, '[data-solo-paused]')) && (await has(S, '[data-solo-reveal]')), `${before} → ${still}`);
            }
            if (pausedBy === 'altp') shot.altp = true;
            if (pausedBy === 'link') shot.link = true;
            await realClick(S, '[data-solo-resume]');
            await S.waitFor("document.querySelector('[data-solo-countdown]') !== null", 3000).catch(() => false);
            const cd = await has(S, '[data-solo-countdown]');
            if (pausedBy === 'button') await snap(S, `r128-solo-${sz.n}-resume-countdown`);
            record(`★★ R128 혼자 하기(${sz.n}) [이어 하기] → 3 · 2 · 1 카운트다운 뒤 새 문제`, cd, '');
          } else if (await has(S, '[data-solo-next-btn]')) await realClick(S, '[data-solo-next-btn]').catch(() => undefined);
          if (shot.yt && shot.plain && shot.burstYt && shot.burstPlain && shot.line && shot.pause && shot.link && (sz === M || shot.altp) && ytCorrect + plainCorrect >= 4) break;
        }
        record(`★★ R128 혼자 하기(${sz.n}) 사진 다 찍음(머리 둘 · 연출 둘 · 영상 줄 · 멈춤 · 링크${sz === PC ? ' · Alt+P' : ''})`, shot.yt && shot.plain && shot.burstYt && shot.burstPlain && shot.line && shot.pause && shot.link && (sz === M || shot.altp), JSON.stringify(shot));
        // 끝 — 나머지는 시간 끝까지 기다리지 않고 그만하기
        await S.waitFor("document.querySelector('[data-solo-q]')?.dataset.soloPhase === 'question'", 15000).catch(() => false);
        await realClick(S, '.solo-quit');
        await sleep(300);
        await realClick(S, '.confirm-modal .confirm-actions button.tone-warn').catch(() => undefined);
        await S.waitFor("document.querySelector('[data-solo=\"end\"]') !== null", 15000);
        await S.waitFor("document.querySelector('[data-solo-promo]') === null", 8000).catch(() => false);
        await sleep(500);
        // ★★★ R135 C-2 — 내역은 "+nP" 칸을 누르면 뜨는 창(맞힌 문제 · 유튜브 기출 줄)
        await S.evaluate("document.querySelector('[data-solo-pts-open]')?.click()");
        await S.waitFor("document.querySelector('[data-solo-pts-pop]') !== null", 3000).catch(() => false);
        const e = await J(S, "({ solo: Number(document.querySelector('[data-solo-earned]')?.dataset.soloEarnedSolo ?? -1), yt: Number(document.querySelector('[data-solo-pts-pop] [data-solo-earned-yt]')?.dataset.soloEarnedYt ?? 0), text: document.querySelector('[data-solo-pts-pop]')?.innerText ?? '', score: Number(document.querySelector('[data-solo-score]')?.dataset.soloScore ?? -1) })");
        record(`★★★ R128 → R135 혼자 하기 끝(${sz.n}) — 내역 창 "맞힌 문제 · 유튜브 기출 +a" · 합 = 맞힌 수 + 기출 수(기출 ${ytCorrect} · 보통 ${plainCorrect})`, e.score === ytCorrect + plainCorrect && e.solo === 2 * ytCorrect + plainCorrect && e.yt === ytCorrect && /유튜브 기출/.test(e.text) === ytCorrect > 0, JSON.stringify(e));
        await snap(S, `r128-solo-${sz.n}-end-points`);
        await S.evaluate("document.querySelector('[data-solo-pts-pop] .popup-close')?.click()");
        await sleep(300);
        await realClick(S, '[data-solo-lobby]').catch(() => undefined);
        await S.waitFor("document.querySelector('[data-gb-solo]') !== null", 8000).catch(() => false);
      }
      S.close();
    }

    // ═════════════════════════════════════════════════════════════════════════
    // coop — 여섯 문제 판(짝수 id = 기출이라 대개 둘 다 나온다) · 한 계정 · 한 창으로 PC → 휴대폰
    // ═════════════════════════════════════════════════════════════════════════
    if (part === 'coop' || part === 'all') {
      const H = await newPage(browser, 'r128-coop', true);
      await H.setViewport(PC.w, PC.h);
      await signUp(H, `r128c${Date.now().toString(36).slice(-4)}`, '기출방장');
      const HEAD = "(() => { const p = [...document.querySelectorAll('.q-progress')].find((e) => e.offsetParent); return p ? p.closest('.q-head') : null; })()";
      for (const sz of [PC, M]) {
        if (sz === M) {
          await H.click('로비로').catch(() => undefined);
          await sleep(600);
          await touchDevice(H, M.w, M.h, true);
          await H.goto(`${BASE}/`);
          await sleep(1200);
        } else await createRoom(H, '기출 보기');
        await setQuestionCount(H, 6);
        await sleep(500);
        await H.click('게임 시작');
        const seen = { yt: false, plain: false };
        for (let k = 1; k <= 6; k += 1) {
          await H.waitFor(`document.querySelector('.q-timebar') !== null && document.querySelector('.reveal') === null && ([...document.querySelectorAll('.q-progress')].find((e) => e.offsetParent)?.innerText ?? '').trim().startsWith('${k}')`, 25000);
          await sleep(500);
          const text = await H.evaluate("[...document.querySelectorAll('.q-text')].find((e) => e.offsetParent)?.dataset.text ?? ''");
          const qid = await qidOf(text);
          const ev = await expectOf(qid);
          const badge = await H.evaluate(`(() => { const h = ${HEAD}; return !!h?.querySelector('[data-yt-badge]'); })()`);
          record(`★★★ R128 같이 하기(${sz.n}) ${k}번 딱지 — 기출 ${ev ? '맞음' : '아님'} → ${badge ? '있음' : '없음'}`, qid !== null && badge === (ev !== null), `#${qid}`);
          record(`★★★ R128 같이 하기(${sz.n}) ${k}번 — 정답 전 DOM 에 영상 제목 · 주소 없음`, (await H.evaluate(LEAK)) === false, '');
          const head = await J(H, `(() => { const h = ${HEAD}; if (!h) return null; const kids = [...h.children].filter((k) => k.offsetParent).map((k) => { const b = k.getBoundingClientRect(); return Math.round(b.top + b.height / 2); }); return { h: Math.round(h.getBoundingClientRect().height), oneLine: Math.max(...kids) - Math.min(...kids) <= 4, over: h.scrollWidth - h.clientWidth }; })()`);
          record(`★★ R128 같이 하기(${sz.n}) ${k}번 머리 줄 한 줄 · 넘침 없음(딱지 ${badge ? '있음' : '없음'})`, head?.oneLine && head.over <= 1, JSON.stringify(head));
          const kind = ev ? 'yt' : 'plain';
          const first = !seen[kind];
          seen[kind] = true;
          if (first) await snap(H, `r128-coop-${sz.n}-head-${kind}`);
          await H.setInput('.chat-card input', await ansOf(text));
          await H.click('전송');
          if (first) {
            for (const [i, ms] of [[1, 120], [2, 300], [3, 400]]) {
              await sleep(ms);
              await snap(H, `r128-coop-${sz.n}-hit-${kind}-${i}`);
            }
          }
          await H.waitFor("document.querySelector('.reveal') !== null", 5000);
          await sleep(first ? 1200 : 300);
          const rv = await J(H, "(() => { const a = document.querySelector('.reveal .yt-line'); return { plus: document.querySelector('.winner-plus')?.innerText ?? '', ytWin: !!document.querySelector('.reveal.yt-win'), line: a ? { href: a.getAttribute('href'), target: a.target, rel: a.rel } : null }; })()");
          if (ev) record(`★★★ R128 같이 하기(${sz.n}) ${k}번 정답 공개 — 정답자 +2 · 빨간 연출 · 영상 줄(주소 · 새 탭 · noopener)`, rv.plus === '+2' && rv.ytWin && rv.line?.href === ev.url && rv.line.target === '_blank' && /noopener/.test(rv.line.rel), JSON.stringify({ rv, want: ev.url }));
          else record(`★★ R128 같이 하기(${sz.n}) ${k}번 정답 공개(보통) — 정답자 +1 · 영상 줄 없음`, rv.plus === '+1' && !rv.ytWin && rv.line === null, JSON.stringify(rv));
          if (first) await snap(H, `r128-coop-${sz.n}-reveal-${kind}`);
        }
        record(`★★ R128 같이 하기(${sz.n}) 기출 · 보통 둘 다 나와 사진을 찍음`, seen.yt && seen.plain, JSON.stringify(seen));
        await H.waitFor("document.querySelector('.reveal') === null", 15000).catch(() => false);
        await sleep(1500);
      }
      H.close();
    }
  } finally {
    await withPg(async (c) => c.query(`DELETE FROM videos WHERE id = $1`, [VNO])).catch(() => undefined);
  }
}
