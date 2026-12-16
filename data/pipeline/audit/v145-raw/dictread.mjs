const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
for(const w of process.argv.slice(2)){
 try{const r=await fetch('https://stdict.korean.go.kr/search/searchResult.do?searchKeyword='+encodeURIComponent(w),{headers:{'user-agent':'Mozilla/5.0'},signal:AbortSignal.timeout(25000)});
 const t=await r.text();const s=t.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g,'').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/\s+/g,' ');
 const n=(s.match(/찾기 결과 \(총 (\d+) 개\)/)||[])[1];const i=s.indexOf('단어장에 추가할 단어를 선택하세요');const j=s.indexOf('처음 쪽',i);
 console.log('=== '+w+' (총 '+n+')\n'+s.slice(i+30,j>0?j:i+1500).slice(0,1600));}catch(e){console.log('=== '+w,'ERR',e.message)}
 await sleep(1500)}
