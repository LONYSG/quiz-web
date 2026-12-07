import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const A='data/pipeline/audit/';
const inp=new Map(R('web-desk/tone/보낼것/새카드-고침-15.json').items.map(i=>[i.key,i]));
const out=new Map(R('web-desk/tone/받은것/새카드-고침-15.json').cards.map(c=>[c.key,c]));
const j=new Map(R(A+'v128-raw/f15.out.json').map(x=>[x.key,x]));
const mech=new Map(R(A+'v128-raw/f15.mech.json').map(x=>[x.key,x]));
const prev=new Map([...R(A+'v127-newcards.json').cards,...R(A+'v127-newcards15.json').cards].map(c=>[c.key,c]));
const f13=new Map([...R(A+'v127-fix13.json').cards,...R(A+'v127-fix14.json').cards].map(c=>[c.key,c]));
const gq=R(A+'v128-raw/f15g.out.json'),gb=R(A+'v128-raw/f15g.blind.out.json');
const gmap={n9664:0,n9709:1,n9841:2,n9930:3,n9504:4};const BCL={n9664:'same',n9709:'same',n9841:'same',n9930:'match',n9504:'match'};
const EX=R(A+'v128-raw/f15.extra.json');for(const [k,v] of Object.entries(EX)){const x=j.get(k);x.verdict='fix';x.newFlaws=[...(x.newFlaws||[]),...v];x.note=(x.note||'')+' · [이 창이 세 칸 나란히 다시 읽고 fix 로 올림]'}
const cards=[];
for(const [k,it] of inp){const o=out.get(k),x=j.get(k),m=mech.get(k);const base=prev.get(k)||f13.get(k)||null;
 const c={key:k,status:o.status,changed:o.changed||[],gptNote:o.note||'',verdict:o.status==='need'?'need':x.verdict,
  fixed:x.fixed||[],newFlaws:x.newFlaws||[],unsureLines:x.unsureLines||[],note:x.note||'',unchangedCheck:o.status==='need'?'—':(m.extra.length||m.missing.length?'어긋남':'changed 밖 칸 그대로(기계)'),again:!!it.again};
 if(o.status==='need'){c.reason='gpt 가 need 로 돌려보냄(근거 재료 부족)';cards.push(c);continue}
 if(k in gmap){const g=gq[gmap[k]],b=gb[gmap[k]];c.questionChanged=true;c.grade=g.grade;c.gradeWhy=g.gradeWhy;c.worth=g.worth;c.worthKind=g.kind;c.worthWhy=g.worthWhy;c.blindAnswer=b.answer;
  c.blindClass=BCL[k];c.carried='다시 매김(질문 바뀜)';c.oldGrade=base?.grade??null;c.oldWorth=base?.worth??null}
 else{c.questionChanged=false;c.grade=base?.grade??null;c.gradeWhy=base?.gradeWhy??'';c.worth=base?.worth??null;c.worthKind=base?.worthKind??'';c.worthWhy=base?.worthWhy??'';c.blindAnswer=base?.blindAnswer??base?.blind??null;c.blindClass=base?.blindClass??null;c.carried=base?'이전 판정 값을 그대로 옮김':'이전 값 없음'}
 c.add=base?.add??null;c.answer=base?.answer??{main:o.answer,also:o.also};cards.push(c)}
const counts={};for(const c of cards)counts[c.verdict]=(counts[c.verdict]||0)+1;
fs.writeFileSync(A+'v128-fix15.json',JSON.stringify({done:true,note:'고침-15 31장: 판정 sonnet 1 · changed 밖 칸은 기계 대조 · 질문이 바뀐 다섯(n9664 · n9709 · n9841 · n9930 · n9504)은 등급 · 알가치(sonnet) · 블라인드(haiku) 다시 · again n9041 은 세 칸 나란히 · 기준 값은 15차 판정(v127-newcards15) · n9041 은 v127-fix14 값을 옮김',counts,cards},null,1));
console.log(counts);console.log(cards.filter(c=>!c.answer||!c.answer.main).map(c=>c.key));
console.log(cards.map(c=>c.key+':'+c.verdict+':'+(c.add?'add':'-')+':'+(c.grade??'-')).join(' '));
