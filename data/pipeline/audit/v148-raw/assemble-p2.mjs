import fs from 'node:fs';
const R=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const T='../../../../web-desk/tone/';
const inp=R(T+'보낼것/새카드-고침-27.json').items;const out=new Map(R(T+'받은것/새카드-고침-27.json').cards.map(c=>[c.key,c]));
const pc=new Map(R('p2-content.out.json').map(x=>[x.key,x]));
const prev=new Map();for(const c of R('../v144-newcards.json').cards)prev.set(c.key,c);for(const c of R('../v145-newcards.json').cards)prev.set(c.key,c);
const p2g=R('p2g.out.json'),p2gm=R('p2g.meta.json');const g2=new Map();p2gm.forEach((m,i)=>g2.set(m.key,p2g[i]));
const bA=R('p2A.out.json'),bB=R('p2B.out.json');const bk=['n14983','n15010','n14904'];const bl=new Map(bk.map((k,i)=>[k,{A:bA[i],B:bB[i]}]));
const NOTE={n14966:'고침은 인정 답 두 말("바닥 상태 에너지" · "기저 상태 에너지") 추가뿐이다(질문 · 힌트 · 해설 그대로 · 앞 판 권고 그대로). 두 말은 core quote("그 계의 바닥 상태의 에너지")가 받친다. 블라인드 확인은 질문이 안 바뀌어 다시 하지 않았다(V145 에서 영점 에너지를 맞힘). 다만 인정 답이 질문 속 말과 같아져 질문만 읽고 그 말을 되풀이해도 맞게 된다 — 쉬워질 수 있음(흠으로 보지는 않음).',
 n14968:'"이 가정을 바탕으로 실제 복사 결과에 맞는 식을 얻었다"는 재료 story3 의 text(요약)에 있고 quote 에는 없다(널리 아는 사실 · 앞 판이 권한 끝맺음이라 ok). 플랑크가 사람 이름으로 처음 나오는데 "에너지 양자 가정을 내놓은"으로 풀이가 붙었다.',
 n14990:'"이 제동 신호"의 "제동"이 앞에 소개되지 않아 살짝 어색하나 뜻은 읽힌다(ok + note).'};
const cards=[];
for(const it of inp){const g=out.get(it.key),c=it.card,ch=g.changed||[],j=pc.get(it.key),pv=prev.get(it.key);
 const qc=ch.includes('question');
 let grade=pv.grade,gradeWhy=pv.gradeWhy,worth=pv.worth,worthKind=pv.worthKind,worthWhy=pv.worthWhy,blind={};
 if(qc){const r=g2.get(it.key);grade=r.grade;gradeWhy=r.gradeWhy;worth=r.worth;worthKind=r.kind;worthWhy=r.worthWhy;const b=bl.get(it.key);
  blind={blindAnswer:b.A.answer,blindOthers:b.A.others,blindAnswerWithHint:b.B.answer,blindOthersWithHint:b.B.others,blindClass:'match',blindClassWithHint:'match',blindReadable:'ok'}}
 else blind={blindAnswer:pv.blindAnswer,blindOthers:pv.blindOthers,blindAnswerWithHint:pv.blindAnswerWithHint,blindOthersWithHint:pv.blindOthersWithHint,blindClass:pv.blindClass,blindClassWithHint:pv.blindClassWithHint,blindReadable:pv.blindReadable};
 cards.push({key:it.key,status:g.status,changed:ch,gptNote:g.note||'',verdict:j.verdict,advice:'',fixed:j.pointed.every(p=>p.fixed),
  pointed:j.pointed,newFlaws:j.newFlaws||[],unsureLines:[],claims:j.claims,note:[NOTE[it.key],j.note].filter(Boolean).join(' · '),
  unchangedCheck:'changed 밖 칸 그대로(기계 · 이상 0 · p2-unchanged.mjs)',again:false,questionChanged:qc,hintGate:j.hintGate||[],
  grade,gradeWhy,worth,worthKind,worthWhy,carried:!qc,...blind,add:null,
  answer:{main:g.answer,also:g.also||[],spelling:pv.answer?.spelling,note:''},smallName:pv.smallName||false});}
const res={done:true,note:'고침-27 13장(ready 13) — 앞 판이 짚은 흠이 고쳐졌는지 전·후 글 대조 · 내용 판정 sonnet 1(장 13) · 질문을 고친 3장은 블라인드 haiku(질문만 · 질문+힌트) · 등급 · 알가치 재판정 sonnet · changed 밖 칸 글자 대조(기계)',counts:{ready:13,ok:cards.filter(c=>c.verdict==='ok').length,fix:cards.filter(c=>c.verdict==='fix').length,need:0},cards};
fs.writeFileSync('../v148-fix27.json',JSON.stringify(res,null,1));console.log(res.counts,cards.filter(c=>c.questionChanged).map(c=>c.key+':'+c.grade+'·'+c.worth+'(전 '+prev.get(c.key).grade+'·'+prev.get(c.key).worth+')').join(' '));
