import fs from 'node:fs';
import {D} from './lib.mjs';
import {inp,out,prev} from './lib2.mjs';
const TEN=new Set('n18183 n18190 n18205 n17150 n17286 n17329 n17330 n17341 n17423 n17428'.split(' '));
const one=s=>String(s??'').replace(/\s+/g,' ');
const changed=(it,f)=>it.card[f]!==out.get(it.key)[f];
const A=inp.filter(it=>changed(it,'question'));const B=inp.filter(it=>changed(it,'question')||changed(it,'hint'));
const put=(name,list,hint)=>{const meta=list.map((it,i)=>[`${name}-${String(i+1).padStart(2,'0')}`,it.key]);fs.writeFileSync(D+name+'.meta.json',JSON.stringify(meta));fs.writeFileSync(D+name+(hint?'.B':'.A')+'.txt',list.map((it,i)=>{const g=out.get(it.key);return `${meta[i][0]}\t${one(g.question)}`+(hint?`\t힌트: ${one(g.hint)}`:'')}).join('\n')+'\n')};
put('qa1',A,false);const h=Math.ceil(B.length/2);put('qb1',B.slice(0,h),true);put('qb2',B.slice(h),true);
const per=Math.ceil(inp.length/4);
for(let g=0;g<4;g++){const list=inp.slice(g*per,(g+1)*per);const name='f'+(g+1);let t=`## V161 고침-37 판정 ${name} (${list.length}장)\n\n`;
 for(const it of list){const o=it.card,n=out.get(it.key),m=it.material,p=prev.get(it.key);
  t+=`### ${it.key}\n정답: ${n.answer} (인정 답: ${(n.also||[]).join(' / ')})\n${TEN.has(it.key)?'(첫 고침 — 지난 입력에 고칠 곳이 빠졌었다) · ':it.again?'★ again(두 번째 고침) · ':''}앞 판정의 힌트 갈래: ${p?.hintClass||'?'} · 앞 등급 ${p?.grade} · 알가치 ${p?.worth}\n`;
  for(const f of ['question','hint','explanation'])t+=o[f]===n[f]?`${f}(안 바뀜): ${one(n[f])}\n`:`${f} 전: ${one(o[f])}\n${f} 후: ${one(n[f])}\n`;
  for(const x of it.fixes)t+=`FIX[${x.kind}·${x.field}] "${x.span}" — ${x.why} → 바람: ${x.right}\n`;
  if(n.note)t+=`gpt 메모: ${one(n.note)}\n`;
  t+='-- 재료 --\n';for(const [k,s] of [['core',m.core],...(m.story||[]).map((s,i)=>['story'+(i+1),s]),['hintIdea',m.hintIdea]]){if(!s)continue;const fl=['legend','snippet','unverified','coreMismatch','mismatch'].filter(x=>s[x]).join(',');t+=`${k}${fl?' {'+fl+'}':''}: ${one(s.text)}\n   quote: ${one(s.quote)}\n`}
  if(m.care)t+=`care: ${one(m.care)}\n`;t+='\n'}
 fs.writeFileSync(D+name+'.txt',t);console.log(name,list.length,t.length)}
console.log('A',A.length,'B',B.length);
