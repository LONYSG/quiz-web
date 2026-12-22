import fs from 'node:fs';
import {R,D,load} from './lib.mjs';
const {all}=load();const F=new Map(R('C:/work/quiz-web/data/pipeline/audit/v151-fix32.json').cards.map(c=>[c.key,c]));const st=new Map(R(D+'quotecheck.json').res.map(r=>[r.key+'|'+r.part,r.status]));
const L=(s)=>String(s??'').split('\n').join(' ¶ ');
const per=Math.ceil(all.length/3);
for(let g=0;g<3;g++){const list=all.slice(g*per,(g+1)*per);const name='k'+(g+1);let txt=`## V159 내용 판정 ${name}\n\n`;const keys=[];
for(const {n,x,it,target,g170} of list){keys.push(x.key);if(g170){const p=F.get(x.key)||{};const q=R('C:/work/quiz-web/data/pipeline/audit/v154-newcards.json').cards.find(z=>z.key===x.key);if(!F.get(x.key)){p.pointed=(q?.fixes||[]).map(z=>({field:z.field,kind:z.kind,note:z.why+' → '+(z.right||'')}));p.advice='';}txt+=`(앞 판정 V151 이 걸었던 것 — 지금 카드는 그 뒤 고친 글이다. 고쳐졌는지도 본다: ${(p.pointed||[]).map(z=>z.field+'·'+z.kind+': '+z.note).join(' / ')} · 권함: ${p.advice})\n`}
 txt+=`### ${x.key}  (묶음 ${n} · 목표 등급 ${target})\n정답: ${x.answer}  (인정 답: ${(x.also||[]).join(' / ')})\n질문: ${x.question}\n힌트: ${x.hint}\n해설: ${x.explanation}\ngpt 가 쓴 재료칸(used): ${(x.used||[]).join(', ')}${x.note?' · gpt 메모: '+L(x.note):''}\n-- 재료 (quote 가 판정 근거 · [기계] = 주소를 열어 quote 가 있는지 대조한 결과) --\n`;
 const ps=[['core',it.core],...(it.story||[]).map((s,i)=>['story'+(i+1),s]),['hintIdea',it.hintIdea]];
 for(const [k,s] of ps){if(!s)continue;const fl=['legend','snippet','unverified','coreMismatch','mismatch'].filter(f=>s[f]).join(',');txt+=`${k} [기계: ${st.get(x.key+'|'+k)||'?'}]${fl?' {'+fl+'}':''} ${s.url}\n   text: ${L(s.text)}\n   quote: ${L(s.quote)}\n`}
 const itf=['legend','coreUnverified','coreMismatch','unverified','mismatch','snippet'].filter(f=>it[f]);if(itf.length)txt+=`재료 항목 표시: ${itf.join(', ')}\n`;
 if(it.care)txt+=`care: ${L(it.care)}\n`;if(it.hintRisk)txt+=`hintRisk: true\n`;txt+=`dictAlso: ${JSON.stringify(it.dictAlso||null)} · spelling: ${it.spelling}${it.spellNote?' · '+L(it.spellNote):''}\n\n`}
fs.writeFileSync(D+name+'.txt',txt);fs.writeFileSync(D+name+'.meta.json',JSON.stringify(keys));console.log(name,keys.length,txt.length)}
