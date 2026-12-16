const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
for(const [u,q] of [['https://www.parliament.uk/about/living-heritage/building/palace/architecture/palacestructure/great-fire/','safe and proper place'],['https://www.amnh.org/explore/news-blogs/was-napoleon-poisoned','toxic fumes given off by wallpaper']]){
 for(let t=0;t<4;t++){await sleep(6000);
  try{const a=await (await fetch('https://archive.org/wayback/available?url='+encodeURIComponent(u),{headers:{'user-agent':'Mozilla/5.0'}})).json();const snap=a.archived_snapshots?.closest;console.log(u.slice(8,40),'snap',snap?.url);
   if(snap){const r=await fetch(snap.url.replace('/http','id_/http'),{headers:{'user-agent':'Mozilla/5.0'}});const tx=await r.text();console.log(r.status,tx.length,tx.includes(q)||tx.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').includes(q));}break}catch(e){console.log('err',e.message)}}
}
