import fs from 'node:fs';
const R=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const inp=R('../../../../web-desk/tone/보낼것/새카드-고침-16.json').items;const got=new Map(R('../../../../web-desk/tone/받은것/새카드-고침-16.json').cards.map(c=>[c.key,c]));
const J=new Map(R('fix16.out.json').map(x=>[x.key,x]));const G=new Map(R('fix16.grade.out.json').map(x=>[x.key,x]));const B=new Map(R('fix16.blind.out.json').map(x=>[x.key,x.answer]));
const meta=R('fix16.meta.json');
const src=new Map();for(const f of ['../v128-newcards.json','../v127-newcards15.json','../v127-newcards.json','../v128-fix15.json','../v127-fix14.json','../v127-fix13.json']){try{for(const c of R(f).cards)if(c.grade&&!src.has(c.key))src.set(c.key,c)}catch(e){}}
const BL={n10021:['wide','쌍화점도 악장가사 속 남녀상열지사 — 연 수 단서만이 가름(두 번째로 같은 이웃 답)'],n10030:['wide','나그네 설움도 백년설 1940년 곡 — 질문 단서로는 못 가름(두 번째로 같은 이웃 답)'],n10242:['near','방백이 이웃이나 질문의 "홀로 있는 인물" 이 독백으로 가름'],n10287:['near','슬라롬이 이웃이나 "활강보다 방향 자주 · 대회전보다 빠른" 이 슈퍼대회전으로 가름'],n10207:['same','사이클링 = 수조 싸이클링(인정 답)']};
const out=[];const cnt={ok:0,fix:0,need:0};
for(const it of inp){const n=got.get(it.key);
 if(n.status!=='ready'){out.push({key:it.key,status:n.status,verdict:'need',reason:'gpt 가 need 로 돌려보냄 — '+(n.note||'')});cnt.need++;continue}
 const j=J.get(it.key);let verdict=j.verdict;let newFlaws=[...(j.newFlaws||[])];
 const qc=(n.changed||[]).includes('question');
 let blindClass=null,blindAnswer=null;if(qc){blindAnswer=B.get(it.key);const a=[n.answer,...(n.also||[])].map(s=>s.replace(/\s/g,''));blindClass=a.includes((blindAnswer||'').replace(/\s/g,''))?'match':(BL[it.key]?.[0]||'miss');
  if(BL[it.key]?.[0]==='wide'){verdict='fix';newFlaws.push({field:'question',span:n.question,why:BL[it.key][1],kind:'unique'})}}
 let g=src.get(it.key);let grade=g?.grade,gradeWhy=g?.gradeWhy,worth=g?.worth,worthKind=g?.worthKind||g?.kind,worthWhy=g?.worthWhy,add=g?.add??null,answer=g?.answer??{main:n.answer,also:n.also};
 if(qc){const r=G.get(it.key);grade=r.grade;gradeWhy=r.gradeWhy;worth=r.worth;worthKind=r.kind;worthWhy=r.worthWhy}
 cnt[verdict==='fix'?'fix':'ok']++;
 out.push({key:it.key,status:'ready',changed:n.changed,gptNote:n.note,verdict,fixed:j.fixed,newFlaws,note:[j.note,qc&&BL[it.key]?BL[it.key][1]:''].filter(Boolean).join(' · '),unchangedCheck:meta.mech.find(m=>m.key===it.key).unchangedButDiffer.length?'어긋남':'changed 밖 칸 그대로(기계)',again:!!it.again,questionChanged:qc,grade,gradeWhy,worth,worthKind,worthWhy,blindAnswer,blindClass:qc?blindClass:'carried',carried:qc?'질문이 바뀌어 등급 · 알가치 · 블라인드 다시':(g?'이전 판정 값을 그대로 옮김':'이전 값 없음(n9361 등)'),add,answer});}
fs.writeFileSync('../v130-fix16.json',JSON.stringify({done:true,note:'고침-16 48장: 판정 sonnet 1 · changed 밖 칸은 기계 대조(어긋남 0) · 질문이 바뀐 11장은 등급 · 알가치(sonnet) · 블라인드(haiku) 다시 · 나머지는 이전 판정 값을 옮김',counts:cnt,cards:out},null,1));
console.log(cnt,'no source value:',out.filter(o=>o.status==='ready'&&o.grade==null).map(o=>o.key));
console.log(out.filter(o=>o.verdict==='fix').map(o=>o.key));
