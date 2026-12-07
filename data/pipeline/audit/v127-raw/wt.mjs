const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const [,, lang, title, ...pats]=process.argv;
let j=null;for(let t=0;t<6&&!j;t++){await sleep(2500+t*2500);try{const r=await fetch(`https://${lang}.wikipedia.org/w/api.php?action=parse&prop=wikitext&redirects=1&format=json&page=${encodeURIComponent(title)}`,{headers:{'user-agent':'quiz-verify-check/1.0'}});j=JSON.parse(await r.text())}catch{}}
const w=j?.parse?.wikitext?.['*']||'';console.log('##',title,'len',w.length);
for(const p of pats){const m=w.match(new RegExp('.{0,200}'+p+'.{0,260}','s'));console.log(' ',p,'=>',m?m[0].replace(/\s+/g,' '):'(없음)')}
