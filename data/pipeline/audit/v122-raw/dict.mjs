import fs from 'node:fs';
const words=['몬더그린','몬데그린','셜록 홈스','셜록 홈즈','셜록홈스','고별 교향곡','고별교향곡','감자칩','포테이토칩','다모클레스의 검','다모클레스','페트리코','페트리코르','완보동물','곰벌레','물곰','택시 수','택시수','하디-라마누잔 수','전기수','웜뱃','웜벳','현수선','커티너리','카테나리','현수곡선','도루묵','카메라 옵스큐라'];
const out={};
for(const w of words){
 const r=await fetch('https://stdict.korean.go.kr/search/searchResult.do?searchKeyword='+encodeURIComponent(w),{headers:{'user-agent':'Mozilla/5.0'}});
 const t=await r.text(); const s=t.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g,'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
 const m=s.match(/찾기 결과 \(총 (\d+) 개\)/); const n=m?+m[1]:null; let body='';
 if(n){const i=s.indexOf('선택한 단어 단어장에 추가 취소'); body=s.slice(i+20,i+20+420);} 
 out[w]={n,body}; console.log(w,'|',n,'|',body.slice(0,230));
}
fs.writeFileSync('web/dict-results.json',JSON.stringify(out,null,1));
