import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const D='data/pipeline/audit/v131-raw/f18/';
const inp=R('web-desk/tone/보낼것/새카드-고침-18.json'),out=R('web-desk/tone/받은것/새카드-고침-18.json');
const om=new Map(out.cards.map(c=>[c.key,c]));
const qc=R(D+'quotecheck.json');const st=new Map(qc.res.map(r=>[r.key+'|'+r.part,r.status]));
let pages={};try{pages=R('data/pipeline/audit/v131-raw/pages.json')}catch{}
const strip=s=>String(s).normalize('NFKC').replace(/<[^>]+>/g,' ').replace(/[^\p{L}\p{N}]+/gu,'').toLowerCase();
function best(text,q){const t=String(text).replace(/\s+/g,' ');const sq=strip(q);const grams=new Set();for(let i=0;i+4<=sq.length;i++)grams.add(sq.slice(i,i+4));let bi=0,bs=-1;for(let i=0;i+200<=t.length;i+=40){const w=strip(t.slice(i,i+200));let s=0;for(const g of grams)if(w.includes(g))s++;if(s>bs){bs=s;bi=i}}return t.slice(Math.max(0,bi-30),bi+300)}
const L=(s)=>String(s??'').split('\n').join(' ¶ ');
const blocks=[];
for(const it of inp.items){const a=it.card,b=om.get(it.key);const m=it.material;
 let t=`### ${it.key}  (묶음 ${it.chunk} · 정답 ${a.answer} · 인정 답: ${(a.also||[]).join(' / ')})  ${it.again?'[again: 앞서 고쳤는데 다시 걸린 장]':''}${it.held?'[held: 싣지 않고 둔 장]':''}\n`;
 t+=`-- 고치라고 한 곳(fixes) --\n`;for(const f of it.fixes||[])t+=`  · [${f.field}/${f.kind}] "${L(f.span)}" — ${L(f.why)} / 바른 방향: ${L(f.right)}\n`;
 if(it.blind)t+=`  (앞서 블라인드가 낸 답: ${it.blind})\n`;
 t+=`-- 고치기 전 --\n질문: ${a.question}\n힌트: ${a.hint}\n해설: ${a.explanation}\n`;
 t+=`-- 고친 뒤(gpt) status=${b.status} · changed=${JSON.stringify(b.changed||[])} --\n질문: ${b.question}\n힌트: ${b.hint}\n해설: ${b.explanation}\nused: ${(b.used||[]).join(', ')}\ngpt note: ${L(b.note)}\n`;
 t+=`-- 재료(quote 가 근거 · [기계] = 주소를 열어 대조한 결과) --\n`;
 for(const [k,s] of [['core',m.core],...(m.story||[]).map((s,i)=>['story'+(i+1),s]),['hintIdea',m.hintIdea]]){if(!s)continue;const x=st.get(it.key+'|'+k)||'?';
  t+=`${k} [기계: ${x}]${s.legend?' {legend}':''}${s.unverified?' {unverified}':''} ${s.url}\n   quote: ${L(s.quote)}\n`;
  if(!/^(있음|거의)/.test(x)&&pages[s.url]?.text)t+=`   [기계 최선 일치 본문] ${best(pages[s.url].text,s.quote)}\n`;}
 if(m.legend)t+=`재료 legend: true\n`;if(m.care)t+=`care: ${L(m.care)}\n`;
 blocks.push({key:it.key,t:t+'\n'})}
const per=Math.ceil(blocks.length/3);
for(let g=0;g<3;g++){const bs=blocks.slice(g*per,(g+1)*per);fs.writeFileSync(D+`f${g+1}.txt`,`## V131-2 고침-18 판정 f${g+1} (${bs.length}장)\n\n`+bs.map(b=>b.t).join(''));fs.writeFileSync(D+`f${g+1}.keys.json`,JSON.stringify(bs.map(b=>b.key)));console.log('f'+(g+1),bs.length)}
