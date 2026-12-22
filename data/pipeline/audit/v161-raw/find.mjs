import {R,D,load} from './lib.mjs';
const P=R(D+'pages.json');const {all}=load();const by=new Map(all.map(o=>[o.x.key,o]));
const dec=s=>s.replace(/<[^>]+>/g,' ').replace(/&nbsp;|&#160;/g,' ').replace(/&#39;|&#x27;|&lsquo;|&rsquo;/g,"'").replace(/&quot;|&ldquo;|&rdquo;/g,'"').replace(/&#91;\d+&#93;|\[\d+\]/g,'').replace(/\s+/g,' ');
const [key,part,...words]=process.argv.slice(2);const {it}=by.get(key);
const l=part==='core'?it.core:part==='hintIdea'?it.hintIdea:it.story[+part.slice(5)-1];
console.log(key,part,l.url,'\nQ:',l.quote);const t=dec(P[l.url]?.text||'');
for(const w of words){let i=-1,c=0;while((i=t.indexOf(w,i+1))>=0&&c<3){console.log('['+w+']',t.slice(Math.max(0,i-150),i+200));c++}if(!c)console.log('['+w+'] 없음')}
