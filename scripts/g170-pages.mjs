// G170 ②③ — 틀린 문항 확인에 볼 위키 문서 받기(위키 글 그대로) → tmp/g170/flawpages.json · g170-wiki 가 끝난 뒤에 돌린다(한 번에 한 요청)
import { readFileSync, writeFileSync, existsSync, renameSync } from 'node:fs';
const L = { 'ko.wikipedia.org': `데이비등|일주기 리듬|프론토질|플라이휠|안전유리|알마즈 계획|히포다모스|근린주구|와호장룡|어드벤처 타임|미스터 초밥왕|프리마돈나|디바|소프라노|카운터테너|소프라니스트|몽블랑 (기업)|몽블랑 (회사)|몽블랑|포카요케|풀 프루프|스웨터|세계 육상 연맹|월드 애슬레틱스|부루마불|하나비 (카드 게임)|하나비|해태 타이거즈|KIA 타이거즈|컬링|펌프 잇 업|완다와 거상|이상혁|페이커|2013년 리그 오브 레전드 월드 챔피언십|수표|환어음|상대적 박탈감|파에톤|마우이 (신화)|마우이|전투 코끼리|라이프치히 전투|포스트모더니즘|결로|응결|변압기|최속강하곡선|쌍둥이 소수 추측|유발지진|촉발지진|황도광|대일조|염소 (원소)|비누|아무노래|소주 한 잔|소주 한잔|Bye (임창정의 음반)|우산 (에픽하이의 노래)|우산 (노래)|Pieces, Part One|벌써 12시|Mr. Chu|Pink Blossom|울고 넘는 박달재|벌레 이야기|서편제|이청준|서울의 봄 (영화)|말죽거리 잔혹사|전주국제영화제|더 킹 투하츠|궁 (드라마)|쿠크다스|등대섬|아사즈케|인셀베르크|잔구|춘부장|골키퍼|안전유리|강화유리|접합유리|격자형 도시 계획|도시 격자망|미란다 원칙|해안선 역설|중위연령|프리츠커|만니톨|마니톨`,
  'en.wikipedia.org': `Davy lamp|Prontosil|Arsphenamine|Hippodamus of Miletus|Grid plan|Adventure Time|Sopranist|Montblanc (company)|Poka-yoke|Sweater|World Athletics|Hanabi (card game)|Transformer|Triggered earthquake|Induced seismicity|Zodiacal light|2013 League of Legends World Championship|Inselberg|Monadnock|Chung Ha|Gotta Go (Chungha song)|Pump It Up (video game series)|Brachistochrone curve|War elephant|Laminated glass|Safety glass`,
  'ja.wikipedia.org': `将太の寿司|概日リズム` };
const P = 'tmp/g170/flawpages.json', C = existsSync(P) ? JSON.parse(readFileSync(P, 'utf8')) : {};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (const [h, l] of Object.entries(L)) {
  const ts = [...new Set(l.split('|'))].filter((t) => !(h + '|' + t in C));
  for (let i = 0; i < ts.length; i += 40) {
    const g = ts.slice(i, i + 40), m = new Map(), map = []; let cont = {};
    do {
      let j; for (;;) { const r = await fetch(`https://${h}/w/api.php`, { method: 'POST', headers: { 'user-agent': 'answer-alias-check/1.1 (serial batch)' }, body: new URLSearchParams({ format: 'json', formatversion: '2', action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', redirects: '1', titles: g.join('|'), ...cont }) }).catch(() => null); if (r?.ok) { j = await r.json(); break; } const w = Math.max(20, Number(r?.headers.get('retry-after')) || 0); console.log(r?.status, w); await sleep(w * 1000); }
      map.push(...(j.query.normalized ?? []), ...(j.query.redirects ?? []));
      for (const p of j.query.pages ?? []) { const s = p.revisions?.[0]?.slots?.main?.content; if (s) m.set(p.title, s); }
      cont = j.continue; await sleep(2500);
    } while (cont);
    for (const t of g) { let y = t; for (let k = 0; k < 4; k++) y = map.find((z) => z.from === y)?.to ?? y; C[h + '|' + t] = { to: y, text: m.get(y) ?? null }; }
    writeFileSync(P + '.t', JSON.stringify(C)); renameSync(P + '.t', P); console.log(h, i, g.length);
  }
}
console.log('없음', Object.entries(C).filter(([, v]) => !v.text).map(([k]) => k.split('|')[1]).join(', '));
