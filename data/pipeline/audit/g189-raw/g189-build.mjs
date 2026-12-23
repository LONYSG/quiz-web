import fs from 'node:fs'; import { J, W, canon, DIR, shuffle, rng } from './lib.mjs';
const by=new Map(J('base.json').cards.map(c=>[c.id,c])), ex=J('examples.json');
const add=[[693,'해상 마일','add','V173 가름이 뒤집음','일간지가 해리를 홀로 이 이름으로 되풀이해 씀'],[10125,'혀끝 현상','add','V173 가름이 뒤집음','조선일보 건강 기사가 홀로 이름으로 씀'],[9763,'검정알나무','keep','V173 가름이 뒤집음','이미 받는 답 — 같은 나무의 이름(문화어라도 근거 없이 빼지 않음)'],[983,'혈액 순환론','reject','V173 가름이 뒤집음','현상이 아니라 그것을 다룬 이론의 이름'],[946,'몸빵','reject','V173 가름이 뒤집음','행동을 두루 이르는 말 — 역할의 이름이 아님'],[4408,'던지기 공격','reject','V173 가름이 뒤집음','따로 들으면 손으로 던지는 공격 일반'],[9032,'나무 심는 날','remove','G188 문장 · 풀이','이름이 아니라 풀이 — 두 눈이 다 빼기'],[10355,'그 사람을 이긴 사람','remove','G188 문장 · 풀이','이름이 아니라 풀이 — 두 눈이 다 빼기'],[10090,'환에서 원으로','remove','G188 문장 · 풀이','이름이 아니라 풀이 — 두 눈이 다 빼기'],[12574,'낮에 찍는 밤 장면','remove','G188 문장 · 풀이','이름이 아니라 풀이 — 두 눈이 다 빼기']];
ex.alsoTests=[...ex.alsoTests.slice(0,26),...add.map(([id,t,want,kind,why])=>({id,a:by.get(id).a,t,want,kind,why}))];
ex.alsoNote=ex.alsoNote.split(' · G189')[0]+' · G189: V173 가름이 뒤집은 여섯 + G188 이 뺀 문장 · 풀이 꼴 넷을 더함';
const form=[[1805,['phrase'],null],[2367,['phrase'],'모시다'],[2273,['phrase'],'골유합'],[13082,['phrase'],null],[10496,['coined'],'블라인드 패스'],[10530,['coined'],null],[11514,['coined'],null],[10941,['coined'],null],[8779,['ok','na'],null],[12916,['ok','na'],null],[12664,['ok','na'],null],[12534,['ok','na'],null]];
ex.formNote='G189: 정답 꼴(name 칸) 시험 — G187 이 가른 장(문장 · 구절 4 · 굳지 않은 말 4 · 걸면 안 되는 굳은 이름 4). 글은 G187 · G188 이 바꾸기 전의 것. 하위 에이전트에게 주지 않는다';
ex.formTests=form.map(([id,want,to])=>{const c=by.get(id);return {id,a:c.a,want,...(to?{to}:{}),card:{question:c.q,answer:c.a,also:c.also,hint:c.hint,explain:c.exp,path:c.path,grade:c.grade}}});
W('examples.json',ex);
const ids=shuffle(form.map(x=>x[0]),rng(189)), code=i=>'t'+String(i+10), key=Object.fromEntries(ids.map((id,i)=>[code(i),id]));
W('r4/batch-900.json',{done:true,rev:'r4',judge:{'j-900-01':ids},blind:{'b-01':ids},cards:ids.map(id=>({id,machine:[],real:[],dup:[]}))},0); W('r4/batch-900-key.json',{key,gold:[],seeded:[],random:ids},0);
for(const s of [1,2]) W(`batch-900/b-01-${s}.json`,{batch:'b-01',step:s,cards:Object.entries(key).map(([t,id])=>({t,question:by.get(id).q,...(s===2?{hint:by.get(id).hint}:{})}))});
// 누출 검사
const T=['r4/role-judge.md','r4/RULES-r4.md','r4/role-arbiter.md','r4/role-also.md','r4/role-fact.md','r4/role-counter.md','r4/role-review.md','r4/role-material.md','r4/role-blind.md'].map(f=>[f,fs.readFileSync(DIR+'/'+f,'utf8')]);
T.push(['다시 쓰기 지시',fs.readFileSync('C:/work/quiz-web/web-desk/tone/지시-재검-쓰기-next.md','utf8')]);
const G=new Set([...Object.values(J('r4/gold-plan.json').gold).flat(),...[2,3,4,5,6].flatMap(n=>J(`r4/seeded-00${n}.json`).cards.map(c=>c.id)),...form.map(x=>x[0])]);
for(const id of G){const a=by.get(id)?.a; if(!a){console.log('없음',id);continue;} for(const[f,t]of T) if(canon(t).includes(canon(a))) console.log('글에 있음',f,id,a,G.size);}
for(const [id,t] of add) for(const[f,x] of T) if(canon(x).includes(canon(t))||x.includes(by.get(id).a)) console.log('시험 말이 글에',f,id,t);
