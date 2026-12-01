import fs from 'node:fs';
const [,, url, ...kw]=process.argv;
const BR={'user-agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36','accept-language':'en-US,en;q=0.9'};
let t=null;const m=url.match(/^https?:\/\/(\w+)\.wikipedia\.org\/wiki\/([^#?]+)/);
if(m){const x=await fetch(`https://${m[1]}.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&redirects=1&format=json&titles=${m[2]}`,{headers:{'user-agent':'quiz-verify-check/1.0'}});const j=await x.json();t=Object.values(j.query.pages).map(p=>p.extract||'').join('\n')}
else for(const u of [url,'https://web.archive.org/web/2/'+url]){try{const x=await fetch(u,{headers:BR,redirect:'follow',signal:AbortSignal.timeout(40000)});if(x.ok){t=(await x.text()).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g,' ').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/\s+/g,' ');break}else console.log('HTTP',x.status,u)}catch(e){console.log(e.message)}}
if(!t){console.log('못 엶');process.exit()}
t=t.replace(/\s+/g,' ');console.log('len',t.length);
for(const k of kw){let i=-1,c=0;const l=t.toLowerCase();while((i=l.indexOf(k.toLowerCase(),i+1))>=0&&c<2){console.log('--',k,'@',i,':',t.slice(Math.max(0,i-150),i+350));c++}if(c===0)console.log('--',k,'없음')}
