import fs from 'node:fs';
const rows=JSON.parse(fs.readFileSync('open-todo.json','utf8'));
const BR={'user-agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36','accept-language':'ko,en;q=0.9'};
const seen={};
for(const r of rows){if(!(r.url in seen)){let t=null;for(const u of [r.url,'https://web.archive.org/web/2/'+r.url]){try{const x=await fetch(u,{headers:BR,redirect:'follow',signal:AbortSignal.timeout(40000)});if(x.ok){t=(await x.text()).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g,' ').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/\s+/g,' ');break}}catch{}}seen[r.url]=t}
 const t=seen[r.url];console.log('\n###',r.key,r.part,r.url,'\nQUOTE:',r.quote.slice(0,260),'\nRELIES:',r.relies);
 if(!t){console.log('못 엶');continue}
 const w=r.quote.replace(/\s+/g,'').slice(0,6);let i=t.replace(/\s+/g,' ').indexOf(r.quote.slice(0,8));if(i<0)i=t.indexOf(r.quote.slice(0,5));
 console.log('len',t.length,'idx',i,'\nPAGE:',i>=0?t.slice(Math.max(0,i-50),i+450):t.slice(0,300));}
