import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));
const ch=[105,106,107,108,109,110,111,112,113,114,115,116,117,118,121,122];
const target={105:1,106:1,107:1,108:3,109:3,110:3,111:3,121:4,122:4};for(const n of [112,113,114,115,116,117,118])target[n]=5;
const content={};for(const g of 'ABCDEF')for(const c of R('k'+g+'.out.json'))content[c.key]=c;
const grade=R('grade-map.json');const blind=new Map(R('blind-raw.json').map(b=>[b.key,b]));
const spell=new Map(R('spell.json').map(s=>[s.key,s]));
const BC={n6902:'miss',n6924:'same',n6941:'miss',n6942:'miss',n6961:'same',n6962:'miss',n7041:'same',n7042:'near',n7045:'near',n7063:'wide',n7090:'same',n7101:'same',n7104:'wide',n7105:'same',n7125:'near',n7128:'same',n7142:'same',n7144:'near',n7147:'near',n7150:'near',n7225:'miss',n7244:'same'};
const ADD={n6961:'해나-바버라',n7090:'부림절',n7101:'봄베이형',n7105:'보체 체계',n7128:'슬립폼 공법',n7142:'르 그라의 창밖 풍경',n7041:'파리 개조 사업',n7244:'태양열 굴뚝 발전',n7144:'이주 노동자 어머니',n7150:'살리 가드너 앳 어 갤럽'};
const cards=[];const meta={};
for(const n of ch){const c=R(`C:/work/quiz-web/web-desk/tone/받은것/새카드-${n}.json`);const m=R(`C:/work/quiz-web/web-desk/tone/보낼것/새재료-${n}.json`);const mm=new Map(m.items.map(i=>[i.key,i]));
 for(const x of c.cards){if(x.status!=='ready')continue;const j=content[x.key];const b=blind.get(x.key);const g=grade[x.key];const sp=spell.get(x.key);
  let fixes=[...(j.fixes||[])];let verdict=j.verdict;
  if(x.key==='n6946'){fixes=fixes.filter(f=>f.kind!=='quote-missing');} // CTV 페이지를 웨이백으로 열어 quote 확인
  if(x.key==='n7041'){fixes=fixes.filter(f=>f.kind!=='quote-missing');} // 위키 본문에 같은 뜻(air and open space · unify · more beautiful)
  if(x.key==='n7104'&&BC[x.key]==='wide')fixes.push({field:'question',span:'피가 굳는 것을 막는 약 가운데 처음으로 안전성과 효과를 갖춘 항응고제',why:'블라인드(haiku)가 와파린으로 답함 — "처음으로 안전·효과"만으로는 헤파린 하나로 좁혀지지 않음',right:'헤파린만 가리키는 단서 추가(주사로 쓰는 · 수술 중 혈액 응고 방지 등 재료 안의 사실)',kind:'unique'});
  if(x.key==='n7063'&&!fixes.some(f=>f.kind==='unique'))fixes.push({field:'question',span:'컴퓨터가 규칙대로 글자를 다루는 데서 더 나아가 그 뜻을 어떻게 자체적으로 얻을 수 있는지 묻는 문제',why:'블라인드(haiku)가 중국어 방으로 답함 — 질문만으로는 기호 접지 문제와 중국어 방이 갈리지 않음',right:'기호 접지 문제만 가리키는 단서(사전 비유 대신 재료 quote 안의 말)',kind:'unique'});
  verdict=fixes.length?(j.verdict==='reject'?'reject':'fix'):'ok';
  const hard=target[n]>=4&&n>=112;const worth=g.worth;
  const minor=!!j.minor||(hard&&worth<=1);
  let main=x.answer;const wt=(sp.wiki[x.answer]?.redirectedFrom&&sp.spelling!=='dict'&&x.key!=='n7144')?sp.wiki[x.answer].title:null;
  if(wt)main=wt;const also=[...(wt?[x.answer]:[]),...new Set([...(x.also||[]),...(wt?[wt]:[]),...(ADD[x.key]?[ADD[x.key]]:[])])].filter((a,i,arr)=>a!==main);
  cards.push({key:x.key,chunk:String(n),verdict,blind:b.given,blindClass:b.exact?'match':BC[x.key],blindAnswer:b.given,add:ADD[x.key]||null,claims:j.claims,fixes,wikiOnlyBone:!!j.wikiOnlyBone,why:verdict==='ok'?'':(fixes.map(f=>`[${f.field}] ${f.kind}: ${f.why}`).join(' / ')),
   targetGrade:target[n],grade:g.grade,gradeWhy:g.gradeWhy,worth:g.worth,worthKind:g.kind,worthWhy:g.worthWhy,answer:{main,also,spelling:sp.spelling,dict:'사전 조회 0건 · 자동 검색이라 못 믿음 → 위키 한국어판 제목 기준'},note:minor?'자잘한 이름':''});}}
const chunks={};for(const c of cards){chunks[c.chunk]??={ready:0,ok:0,fix:0,reject:0};chunks[c.chunk].ready++;chunks[c.chunk][c.verdict]++}
fs.writeFileSync('../v123-newcards.json',JSON.stringify({done:true,chunks:ch.map(String),skipped:['need 8 (107:1 · 114:4 · 115:1 · 116:1 · 121:1)'],note:'재료 quote 416줄(195주소)을 이 창이 기계로 받아 대조(위키는 API 본문 · 그 밖은 직접/웨이백) · 내용 짝짓기는 sonnet 하위 6 · 블라인드 haiku · 등급 · 알가치 sonnet 4(금 20 표본). 위키만 받치는 뼈대의 둘째 문서는 이번엔 찾지 않음(wikiOnlyBone 으로 표시만).',cards},null,1));
console.log(chunks);const t={ok:0,fix:0};for(const c of cards)t[c.verdict]++;console.log(t);
const gm={};for(const c of cards){const k=c.targetGrade+'>'+c.grade;gm[k]=(gm[k]||0)+1}console.log(gm);
const wd={1:0,2:0,3:0};for(const c of cards)wd[c.worth]++;console.log(wd);
const bc={};for(const c of cards)bc[c.blindClass]=(bc[c.blindClass]||0)+1;console.log(bc);
console.log('minor',cards.filter(c=>c.note).map(c=>c.key+':'+c.answer.main).join(', '));
console.log('wikiOnly',cards.filter(c=>c.wikiOnlyBone).length);
const fk={};for(const c of cards)for(const f of c.fixes)fk[f.kind]=(fk[f.kind]||0)+1;console.log(fk);
