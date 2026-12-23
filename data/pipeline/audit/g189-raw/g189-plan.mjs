import fs from 'node:fs'; import { J, W, DIR } from './lib.mjs'; import { evidence, pagesOf } from './check.mjs';
const old=new Map(JSON.parse(fs.readFileSync(DIR+'/base.json','utf8')).cards.map(c=>[c.id,c]));
const raw=new Map(JSON.parse(fs.readFileSync('C:/work/quiz-web/tmp/recheck/base-raw-1224.json','utf8')).rows.map(c=>[c.id,c]));
// 정답 꼴 금 여덟
const F=J('../g187-answer-form.json').cards, fm=new Map(F.map(x=>[x.id,x])), have=J('r4/next/gold-form.json');
const form={ '007':2367,'008':10933,'009':13082,'010':11514,'011':11307,'012':10496,'013':1805,'014':10925 };
const add=Object.values(form).filter(i=>!have.cards.some(c=>c.id===i)).map(i=>{const x=fm.get(i); if(!x) throw new Error('form '+i); return {id:i,a:old.get(i).a,group:'answerForm',why:`${x.v} — ${x.why}`,expect:{name:{v:[x.v==='A'?'phrase':'coined']}},ev:(x.urls??[]).slice(0,1).map(url=>({at:'name',url})),words:[]};});
W('r4/gold-form.json',{...have,note:'정답 꼴 금(G187 셋 + G189 가 더한 '+add.length+') — 판정자에게 주지 않는다. 글은 G187 · G188 이 쉬게 하거나 고치기 전의 것(r4/sheet-1224.json) — 시험지로만 쓰고 싣지 않는다',cards:[...have.cards,...add]});
W('r4/sheet-1224.json',{done:true,note:'base-1224.json 에 옛 글 그대로 끼워 넣는 시험지 장(정답 꼴 금) — 실 DB 는 이미 쉬거나 고친 글 · 싣지 않는다',cards:Object.values(form).map(i=>({...old.get(i),sheet:true}))},0);
const G={'007':[8787,6022,1788,13342],'008':[11716,10243,407,13547],'009':[5467,4594,13243,1967],'010':[322,9021,119,2371],'011':[3762,8996,13268,12333],'012':[3775,6271,720,10166],'013':[8355,12251,13830,2157],'014':[8678,13194,11390,8766]};
const gp=J('r4/gold-plan.json'); for(const[k,l]of Object.entries(G)){gp.gold[k]=[...l,form[k]]; for(const i of l){const a=old.get(i),b=raw.get(i); if(!b||b.grade>3||['q','a','hint','exp'].some(f=>a[f]!==b[f]))console.log('금?',i,b?.grade);}}
gp.note='묶음마다 숨길 금(gold-r3.1.json 에서) — 판정 · 확인 줄 · 가름에게 주지 않는다. 007~014(G189): 넷은 gold-r3.1(새 18 + 001~004 의 금을 돌려 씀 14 · 서로 안 겹침 · 005 · 006 의 것은 안 씀), 하나는 정답 꼴 금(gold-form.json)'; W('r4/gold-plan.json',gp);
const all=Object.values(G).flat(); if(new Set(all).size!==32) throw new Error('금 겹침');
const S={
'007':[[1333,'exp','958년','1158년','고려 광종 958년에 시행했다'],[1815,'exp','1842년','1822년','렙시우스가 1842년에 붙였다'],[5440,'hint','『악학궤범』','『삼국유사』','가사는 악학궤범에 실려 있다'],[7115,'exp','1923년','1943년','간판은 1923년에 세워졌다']],
'008':[[6365,'exp','서기 34년','서기 134년','타키투스는 34년이라고 적었다'],[2859,'exp','영하 18도','영하 48도','약 영하 18도로 본다'],[5919,'hint','김지운 감독','봉준호 감독','장화, 홍련의 감독은 김지운이다'],[13198,'exp','10개 사면','20개 사면','10개를 사면 덤을 준다']],
'009':[[1167,'exp','1797~1798년','1697~1698년','캐번디시 실험은 1797~1798년이다'],[5155,'exp','2011년 10월 28일','2005년 10월 28일','2011년 10월 28일에 다시 열었다'],[13877,'hint','이키섬','오키나와섬','근거지는 대마도와 이키섬이다'],[4771,'exp','1966년까지','1976년까지','한 명에게만 준 것은 1966년까지다']],
'010':[[9880,'exp','1989년','1969년','1989년에 제안했다'],[4045,'exp','칸 영화제','베네치아 영화제','칸 영화제의 개막작이다'],[157,'exp','함량이 30%인','함량이 70%인','칠삼황동은 아연 30%다'],[2425,'exp','2003년','1983년','2003년에 노벨상을 받았다']],
'011':[[2540,'exp','1661년','1761년','왕립 무용 아카데미는 1661년에 세웠다'],[1521,'exp','1896년','1926년','베크렐의 발견은 1896년이다'],[2413,'exp','2층·200제곱미터','5층·200제곱미터','2층 · 200제곱미터 이상이다'],[6205,'exp','1982년','1962년','도버해협은 1982년에 건넜다']],
'012':[[1780,'exp','1999년','1899년','헤일스의 증명은 1999년이다'],[6702,'exp','1958년','1938년','1958년에 발명했다'],[6100,'exp','약 18개월','약 18년','약 18개월 뒤다'],[2105,'exp','1900년','1920년','1900년 시즌을 앞두고 바꿨다']],
'013':[[13357,'exp','1915년','1955년','젤린스키의 방독면은 1915년이다'],[4029,'exp','2009~2010년','2004~2005년','브라더후드는 2009~2010년에 방영됐다'],[6529,'exp','260일 주기','360일 주기','촐킨은 260일 주기다'],[7353,'exp','1595년','1695년','사후판은 1595년에 나왔다']],
'014':[[6037,'exp','1679년','1779년','라이프니츠의 구상은 1679년이다'],[1421,'exp','2000년','1990년','프린세스 사업은 2000년에 시작했다'],[6198,'exp','1944년','1924년','국기관은 1944년에 징발됐다'],[791,'exp','1973년','1953년','아메리칸리그는 1973년에 도입했다']]};
const cand=fs.readFileSync('C:/work/quiz-web/tmp/recheck/g189-seedcand.txt','utf8').split(/\n(?=#\d)/), P=pagesOf(), Fd={q:'question',hint:'hint',exp:'explain'}, clean=x=>x.replace(/[\[\]]/g,''); const seen=new Set();
const QK={5440:'악학궤범',5919:'김지운',6365:'34 AD',13877:'이키섬',4045:'Cannes',2859:'18',1167:'1797',4771:'1966',157:'30%',2413:'2층',4029:'2009',6529:'260',6100:'18 months',5155:'2011',13198:'10개'};
for(const[no,l]of Object.entries(S)){const cards=l.map(([id,where,from,to,truth])=>{ if(seen.has(id)||all.includes(id))throw new Error('겹침 '+id);seen.add(id);
 const c=raw.get(id),o={question:c.q,hint:c.hint,explain:c.exp},f=Fd[where]; if(o[f].split(from).length!==2)throw new Error(id+' 구절');
 const b=cand.find(x=>x.startsWith('#'+id+' ')),key=QK[id]??/\d+/.exec(from)[0], js=J(`batch-${/\[(00\d)\]/.exec(b)[1]}/closed.json`); 
 // 원래 인용(자르지 않은 것)은 판정 결과에서
 const bn=/\[(00\d)\]/.exec(b)[1], its=fs.readdirSync(DIR+`/batch-${bn}/out`).filter(x=>/^j-.*-[AB]\.json$/.test(x)).flatMap(x=>J(`batch-${bn}/out/${x}`).cards.filter(r=>r.id===id).flatMap(r=>r.fact.items)).filter(i=>i.v==='ok'&&i.quote&&i.at===where&&i.quote.includes(key)&&!evidence(i,P));
 if(!its.length){console.log('★ 인용 없음',id,key);return null;} return{id,grade:c.grade,where,original:o,changed:{...o,[f]:o[f].replace(from,()=>to)},from,to,truth,url:its[0].url,quote:its[0].quote};});
 W(`r4/seeded-${no}.json`,{done:true,rev:'r4',base:'base-1224.json',note:'시험지에서만 사실 하나를 바꾼 카드(batch-002 · 003 에서 두 판정이 멀쩡하다고 한 장) — 실 DB 는 그대로 · 판정자에게 주지 않는다 · 다시 쓰지 않는다 · 싣지 않는다',cards});}
console.log('바꾼 장',seen.size,'정답 꼴',add.length);
const prevB=new Set([1,2,3,4,5,6].flatMap(n=>Object.values(J(`r4/batch-00${n}.json`).judge).flat())); console.log('앞 묶음에 든 정답 꼴 금', Object.values(form).filter(i=>prevB.has(i)));
