import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const inp=R('web-desk/tone/보낼것/새카드-고침-15.json'),out=R('web-desk/tone/받은것/새카드-고침-15.json');
const o=new Map(out.cards.map(c=>[c.key,c]));
const st=new Map();for(const r of R('data/pipeline/audit/v127-raw/quotecheck.json').res)st.set(r.key+'|'+r.part,r.status);for(const r of (()=>{try{return R('data/pipeline/audit/v127-raw/retry.json')}catch{return[]}})())st.set(r.key+'|'+r.part,r.now);for(const [k,v] of R('data/pipeline/audit/v127-raw/r15/status-final.json'))st.set(k,v);
const L=s=>String(s??"").split(String.fromCharCode(10)).join(" ¶ ");
const F=['question','hint','explanation','answer','also'];let txt='## V128 고침-15 판정 (31장)\n\n';const mech=[];const keys=[];
for(const it of inp.items){const a=o.get(it.key);const b=it.card;keys.push(it.key);
 const real=F.filter(f=>JSON.stringify(a[f])!==JSON.stringify(b[f]));const claimed=a.changed||[];
 mech.push({key:it.key,status:a.status,claimed,real,extra:real.filter(f=>!claimed.includes(f)&&f!=='also'),missing:claimed.filter(f=>!real.includes(f))});
 txt+=`### ${it.key}  (묶음 ${it.chunk}${it.again?' · again: true':''}) status ${a.status}\n`;
 txt+=`-- 짚은 곳(fixes) --\n`+it.fixes.map((x,i)=>`${i+1}. [${x.field}/${x.kind}] 구절: ${L(x.span)}\n   까닭: ${L(x.why)}\n   맞는 값: ${L(x.right)}`).join('\n')+'\n';
 txt+=`-- 고치기 전 --\n질문: ${L(b.question)}\n힌트: ${L(b.hint)}\n해설: ${L(b.explanation)}\n정답: ${b.answer} (인정: ${(b.also||[]).join(' / ')})\n`;
 txt+=`-- 고친 뒤 (gpt · changed: ${claimed.join(',')||'없음'}) --\n질문: ${L(a.question)}\n힌트: ${L(a.hint)}\n해설: ${L(a.explanation)}\n정답: ${a.answer} (인정: ${(a.also||[]).join(' / ')})\ngpt 메모: ${L(a.note)}\n`;
 const m=it.material;txt+=`-- 재료 quote ([기계]=주소를 열어 quote 가 페이지에 있는지 기계 대조) --\n`;
 for(const [k,s] of [['core',m.core],...(m.story||[]).map((s,i)=>['story'+(i+1),s]),['hintIdea',m.hintIdea]]){if(!s)continue;txt+=`${k} [기계: ${st.get(it.key+'|'+k)||'?'}] ${s.url}\n   quote: ${L(s.quote)}\n`}
 if(m.care)txt+=`care: ${L(m.care)}\n`;txt+='\n';}
fs.writeFileSync('data/pipeline/audit/v128-raw/f15.txt',txt);fs.writeFileSync('data/pipeline/audit/v128-raw/f15.mech.json',JSON.stringify(mech,null,1));
console.log(mech.filter(m=>m.extra.length||m.missing.length||m.status!=='ready').map(m=>JSON.stringify(m)).join('\n')||'기계 대조: 이상 없음');
console.log(mech.map(m=>m.key+':'+m.status+':'+m.claimed.join('+')).join(' '));
