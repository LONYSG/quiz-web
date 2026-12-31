// R180 — 진짜 AI 게임 기록을 사람이 읽는 글로: node scripts/r180-talklog.mjs <이름…> → ai-out/R180-대화.md (읽는 것: tmp/r180/<이름>.jsonl · .json)
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const TITLE = { solo: '혼자 + 도담 · 4문제', 'three-a': '사람 셋 + 도담 · 10문제 · 기본 도담', 'three-b': '사람 셋 + 도담 · 10문제 · 특별 주문' };
const WHY = { mail: '도담에게 한 말', room: '방에 던진 말', heart: '끼고 싶어서', look: '그림이 바뀜', idle: '조용해서', cheer: '방금 맞힘' };
const med = (a, q = 0.5) => {
  const s = [...a].sort((x, y) => x - y);
  return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * q))] : null;
};
const pics = readdirSync('docs/design/r180/games');
let out =
  '# R180 — 진짜 도담과 한 게임(기록)\n\n' +
  '사람 자리의 채팅은 시험 봇이 미리 쓴 글을 친 것입니다(그림을 보고 하는 말이 아님). 사람의 그림은 Quick, Draw! 자료 한 장씩입니다. 도담의 말 · 추측 · 그림은 모두 그 자리에서 AI 가 낸 것입니다.\n' +
  '〔 〕 = 도담이 왜 불렸나. "막힘" 줄은 아무에게도 안 보였습니다.\n';
const all = [];
for (const name of process.argv.slice(2)) {
  const L = readFileSync(`tmp/r180/${name}.jsonl`, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  const J = JSON.parse(readFileSync(`tmp/r180/${name}.json`, 'utf8'));
  const played = J.rounds.filter((r) => r.played).length;
  out += `\n---\n\n## ${TITLE[name] ?? name}\n\n${J.order ? `주문: "${J.order}"\n\n` : ''}쓴 돈 $${J.usd.toFixed(3)} · 문제당 $${(J.usd / played).toFixed(3)}\n`;
  let t0 = 0, why = '', word = '', leaks = 0, mailAt = null;
  const waits = [];
  for (const o of L) {
    const s = Math.round((o.at - t0) / 1000);
    if (o.what === 'round') {
      t0 = o.at;
      why = '';
      const end = L.find((x) => x.what === 'end' && x.no === o.no);
      word = end?.word ?? o.word;
      const row = J.rounds.find((r) => r.round === o.no), pic = pics.find((p) => p.startsWith(`${name}-${String(o.no).padStart(2, '0')}-`));
      const facts = [
        row?.first_ms && `첫 획 ${(row.first_ms / 1000).toFixed(1)}초`,
        row?.noticed_ms && `도담이 ${Math.round(row.noticed_ms / 1000)}초에 알아챔`,
        end?.botSolved ? '도담 정답으로 끝' : end?.solved ? '사람이 맞힘' : '못 맞힘',
      ].filter(Boolean);
      out += `\n### ${o.no}. ${o.drawer} 그림 — 답 "${word}"\n\n${facts.join(' · ')}\n`;
      if (pic) out += `\n![](../docs/design/r180/games/${encodeURIComponent(pic)})\n`;
      out += '\n';
    } else if (o.what === 'heard') {
      if (o.me.length) mailAt ??= o.at - o.ms;
    } else if (o.what === 'call') why = WHY[o.why] + (o.heart ? ` — ${o.heart}` : '');
    else if (o.what === 'word') {
      if (o.clue?.length) out += `- _${s}초 · 도담이 정한 "말하면 안 되는 낱말": ${o.clue.join(', ')}_\n`;
    } else if (o.what === 'say') {
      if (mailAt) {
        waits.push(o.at - mailAt);
        mailAt = null;
      }
      out += `- ${s}초 **도담**: ${o.x} 〔${why || '맞히는 중'}〕\n`;
      if (word && o.x.replace(/\s/g, '').includes(word.replace(/\s/g, ''))) leaks += 1;
    } else if (o.what === 'blocked') out += `- ${s}초 **막힘** — 도담: ${o.x}\n`;
    else if (o.what === 'open') out += `- _${s}초 · 속사정을 열어 줌: ${o.x}_\n`;
    else if (o.what === 'noticed') out += `- ${s}초 _(도담이 속으로 "${o.x}" — 화면에는 "정답을 알아챘다"뿐)_\n`;
    else if (o.what === 'chat' && !o.bot && t0 && !/입장했습니다|알아챘다/.test(o.x)) out += o.who ? `- ${s}초 ${o.who}: ${o.x}\n` : `- ${s}초 _${o.x}_\n`;
    else if (o.what === 'result') {
      const king = o.king ? `도담의 한 표로 그림왕: ${o.king.who}의 "${o.king.word}"` : '';
      const pick = o.pick ? `도담이 뽑은 그림 "${o.pick.word}" — ${o.pick.text}` : '';
      out += `\n**끝** — ${king}${pick}\n`;
    }
  }
  all.push({
    name,
    문제: played,
    달러: Number(J.usd.toFixed(3)),
    답한말: waits.length,
    답까지_가운데: med(waits),
    답까지_느린열에하나: med(waits, 0.9),
    막힌말: L.filter((o) => o.what === 'blocked').length,
    누출: leaks,
    첫획: J.rounds.filter((r) => r.drew).map((r) => r.first_ms),
  });
}
writeFileSync('ai-out/R180-대화.md', out);
console.log(JSON.stringify(all, null, 1));
