import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const T='web-desk/tone/';const D='data/pipeline/audit/v148-raw/';
const L=(s)=>String(s??'').split('\n').join(' ¶ ');
const st=new Map();
for(const f of ['data/pipeline/audit/v143-raw/quotecheck.json']){const qc=R(f);for(const r of qc.res)st.set(r.key+'|'+r.part,r.status)}
try{for(const [k,v] of R('data/pipeline/audit/v143-raw/status-final.json'))st.set(k,v)}catch{}
let again={};try{again=Object.fromEntries(R('data/pipeline/audit/v142-fix25.json').cards.map(c=>[c.key,c]))}catch{}
const inp=R(T+'보낼것/새카드-고침-26.json').items;const out=new Map(R(T+'받은것/새카드-고침-26.json').cards.map(c=>[c.key,c]));
const G='n14621 n14623 n14629 n14684 n14685 n14687 n14690'.split(' ');
const ready=inp.filter(it=>out.get(it.key).status==='ready');
const NG=2;const groups=[[],[]];ready.forEach((it,i)=>groups[i%NG].push(it));
groups.forEach((gr,gi)=>{const gid='c'+(gi+1);let txt=`## V145 2부 고침-26 판정 ${gid} (${gr.length}장)\n\n`;const keys=[];
 for(const it of gr){const a=out.get(it.key),b=it.card,m=it.material;keys.push(it.key);
  const fl=[it.again?'again(지난 고침에서 남은 장 — 또 걸리면 "접음 권함")':'',G.includes(it.key)?'GARBLE(글자 깨짐 고침 — 처음 쓴 카드처럼 전부 판정)':'',(a.changed||[]).includes('question')?'질문 고침(questionChanged)':''].filter(Boolean).join(' · ');
  txt+=`### ${it.key}  정답: ${b.answer}  (인정 답 전 → 후: ${(b.also||[]).join(' / ')} → ${(a.also||[]).join(' / ')})  ${fl?'['+fl+']':''}\n`;
  txt+=`-- 지난 판정이 짚은 곳(fixes) — 고쳐졌는지 장마다 글로 견줄 것 --\n`;for(const f of it.fixes||[])txt+=`FIX[${f.field}/${f.kind}] 구절="${f.span||''}" 까닭=${f.why||''} 맞는 값=${f.right||''}\n`;
  for(const k of ['question','hint','explanation']){const ch=(a.changed||[]).includes(k);txt+=`${k.toUpperCase()}${ch?' *gpt 가 고침*':' (고치지 않음)'}\n  전: ${b[k]}\n  후: ${a[k]}\n`}
  txt+=`gpt 메모: ${a.note||''}\n-- 재료 (core · story · hintIdea) — quote 가 근거. [기계]는 위키 원문 대조 결과(V143 때) --\n`;
  const ps=[['core',m.core],...(m.story||[]).map((s,i)=>['story'+(i+1),s]),['hintIdea',m.hintIdea]];
  for(const [k,s] of ps){if(!s)continue;const fl2=[s.legend?'legend':'',s.snippet?'snippet':'',s.unverified?'unverified':'',s.coreMismatch?'coreMismatch':''].filter(Boolean).join(',');txt+=`${k} [기계: ${st.get(it.key+'|'+k)||'?'}]${fl2?' {'+fl2+'}':''} ${s.url}\n   text: ${L(s.text)}\n   quote: ${L(s.quote)}\n`}
  if(m.legend)txt+=`재료 항목 legend: true\n`;if(m.care)txt+=`care: ${L(m.care)}\n`;txt+=`\n`}
 fs.writeFileSync(D+gid+'.txt',txt);fs.writeFileSync(D+gid+'.meta.json',JSON.stringify(keys));console.log(gid,keys.length,txt.length)});
