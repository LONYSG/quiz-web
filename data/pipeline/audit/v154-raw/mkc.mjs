import fs from 'node:fs';
import {R,D,load} from './lib.mjs';
const {all}=load();const st=new Map(R(D+'quotecheck.json').res.map(r=>[r.key+'|'+r.part,r.status]));
const L=(s)=>String(s??'').split('\n').join(' ¶ ');
const per=Math.ceil(all.length/8);
for(let g=0;g<8;g++){const list=all.slice(g*per,(g+1)*per);const name='k'+(g+1);let txt=`## V154 내용 판정 ${name}\n\n`;const keys=[];
for(const {n,x,it,target} of list){keys.push(x.key);
 txt+=`### ${x.key}  (묶음 ${n} · 목표 등급 ${target})\n정답: ${x.answer}  (인정 답: ${(x.also||[]).join(' / ')})\n질문: ${x.question}\n힌트: ${x.hint}\n해설: ${x.explanation}\ngpt 가 쓴 재료칸(used): ${(x.used||[]).join(', ')}${x.note?' · gpt 메모: '+L(x.note):''}\n-- 재료 (quote 가 판정 근거 · [기계] = 주소를 열어 quote 가 있는지 대조한 결과) --\n`;
 const ps=[['core',it.core],...(it.story||[]).map((s,i)=>['story'+(i+1),s]),['hintIdea',it.hintIdea]];
 for(const [k,s] of ps){if(!s)continue;const fl=['legend','snippet','unverified','coreMismatch','mismatch'].filter(f=>s[f]).join(',');txt+=`${k} [기계: ${st.get(x.key+'|'+k)||'?'}]${fl?' {'+fl+'}':''} ${s.url}\n   text: ${L(s.text)}\n   quote: ${L(s.quote)}\n`}
 const itf=['legend','coreUnverified','coreMismatch','unverified','mismatch','snippet'].filter(f=>it[f]);if(itf.length)txt+=`재료 항목 표시: ${itf.join(', ')}\n`;
 if(it.care)txt+=`care: ${L(it.care)}\n`;if(it.hintRisk)txt+=`hintRisk: true\n`;txt+=`dictAlso: ${JSON.stringify(it.dictAlso||null)} · spelling: ${it.spelling}${it.spellNote?' · '+L(it.spellNote):''}\n\n`}
fs.writeFileSync(D+name+'.txt',txt);fs.writeFileSync(D+name+'.meta.json',JSON.stringify(keys));console.log(name,keys.length,txt.length)}
