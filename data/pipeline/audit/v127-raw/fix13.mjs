import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const W='../../../../web-desk/tone/';
const A=new Map(R('../v126-newcards.json').cards.map(c=>[c.key,c])),B=new Map(R('../v126-fix12.json').cards.map(c=>[c.key,c]));
const inp=new Map(R(W+'보낼것/새카드-고침-13.json').items.map(i=>[i.key,i])),out=new Map(R(W+'받은것/새카드-고침-13.json').cards.map(c=>[c.key,c]));
const g=R('f13.out.json'),bl=R('f13.blind.out.json');
const F={
n8206:{v:'ok',fixed:[{field:'question',span:'세 피아노곡 가운데 … 곡 모음',resolved:true,how:'세 곡을 묶은 곡집의 이름을 묻는 꼴이 되어 정답(곡집)과 앞뒤가 맞는다'}],note:''},
n8249:{v:'ok',fixed:[{field:'explanation',span:'S자형 트랩 문장',resolved:true,how:'크래퍼 통념 둘(수세식 변기 발명 · crap 어원)을 한 줄기로 이어 끝맺음 — story2 · story3 · story4'}],note:'두 이야기를 크래퍼의 이름으로 잇는 말: story3 quote 가 "crap," 에서 잘려 "그의 이름에서 나왔다"는 대목이 quote 에 없으나, 주소(Thomas Crapper 문서)가 그 통념을 다루고 story4(중세 영어 기원)가 받쳐 설로 밝힌 문장이라 ok. 해설의 주인공은 정답(수세식 변기)이 아니라 크래퍼 — 질문 · 힌트가 크래퍼를 말하지 않으므로 "이 이야기는 누구 이야기냐"가 약간 낯설다(꼴 흠으로는 보지 않음)',newFlaws:[]},
n8269:{v:'ok',fixed:[{field:'hint',span:'그 이름의 바탕이 된 말은 ‘방글라’입니다',resolved:true,how:'정답과 소리가 닮은 어원 힌트를 빼고 시대 단서로 바꿈'}],note:'새 힌트 "영국이 인도를 통치하던 시기에 현지에서 쓰인 건물 양식"은 질문(벵골 양식)과 겹치지 않는다. 다만 quote(story2)는 영국 우편 기관이 쓰던 건물이라고만 하고 "양식"을 말하지 않아 약간 풀어 쓴 것 · 해설 첫 구절("영국이 벵골을 통치하던 시기")이 힌트의 시대 단서와 겹친다',newFlaws:[]},
n8309:{v:'ok',fixed:[{field:'explanation',span:'이 물질에는 녹는점이 두 개 · 레만은',resolved:true,how:'콜레스테릴 벤조에이트 한 물질로 좁히고 이름 없는 레만 대신 "보고가 나왔다"로 — story2 · story3 과 맞음'}],note:'',newFlaws:[]},
n8322:{v:'ok',fixed:[{field:'explanation',span:'첫 문장 되풀이 · "도"',resolved:true,how:'첫 문장을 story1(반유대주의 · 반공산주의)로 바꿔 질문과 다른 사실이 되었고 둘째 문장은 story3 으로 받쳐짐'}],note:'첫 구절 "패전의 책임을 국내에 돌리며"는 질문의 되풀이에 가깝지만 새 사실(반유대주의 · 반공산주의)이 바로 이어져 ok',newFlaws:[]},
n8387:{v:'fix',fixed:[{field:'explanation',span:'지구 표면의 바람 문장 (힌트와 같은 사실)',resolved:true,how:'힌트와 겹치던 바람 문장은 빠졌다'}],note:'',newFlaws:[{field:'explanation',span:'털공 정리를 설명할 때는 빗으로 코코넛 표면의 털을 가지런히 눕혀 보려는 모습을 예로 들기도 합니다.',why:'질문이 이미 "공을 덮은 털을 표면에 눕혀 빗으면 어딘가에는 꼭 삐죽하게 서는 자리가 남는다"고 말해, 해설은 같은 빗질 비유의 공만 코코넛으로 바꿔 되풀이할 뿐 새 사실이 없다(질문 되풀이)',right:'질문 · 힌트가 말하지 않은 재료(story2 의 바람 소용돌이 쪽을 해설에 두고 힌트를 다른 줄로 바꾸는 등)로 이야기를 세운다',kind:'repeat'}]},
n8423:{v:'fix',fixed:[{field:'explanation',span:'질문 되풀이(배당금)',resolved:true,how:'질문과 겹치던 배당금 문장은 빠지고 core(채권)와 story2(샤리아)로 바뀜'}],note:'',newFlaws:[{field:'explanation',span:'수쿠크는 이자 지급을 금하는 이슬람 율법인 샤리아의 규정에 맞춰 고안된 채권입니다.',why:'힌트가 이미 "‘리바’라고 부르는 이자를 지급할 수 없어서 마련한 방식"이라 말해, 해설의 핵심(이자 금지 때문에 고안)이 힌트의 되풀이 — 새로 더한 것은 "샤리아"라는 이름과 "채권"뿐',right:'힌트가 말하지 않은 재료(story2 의 투자 · 배당금 구조 등) 또는 힌트를 다른 줄로 바꿔 이자 금지 이야기를 해설에 둔다',kind:'repeat'}]},
n8444:{v:'fix',fixed:[{field:'explanation',span:'구별하려고 만든 방법은 아니었다 (목적 없음)',resolved:true,how:'목적 없이 끝나던 문장을 빼고 개발자 · 연도 · 장소 한 문장으로 바꿈 — story1 과 맞음'}],note:'',newFlaws:[{field:'explanation',span:'그람 염색은 덴마크 세균학자 한스 크리스티안 그람이 1884년 베를린 시립 병원의 영안실에서 일하면서 개발한 방법입니다.',why:'힌트가 이미 "19세기 말 베를린의 한 시립 병원에서 개발됐습니다"라 말해 장소가 되풀이되고, 새 정보는 개발자 이름 · 1884 · 영안실뿐인 사실 나열이다 — 정답(그람 염색)이 주인공인 이야기가 서지 않음. 재료의 story2(구별하려는 목적이 아니었다)가 이야기를 만들 거리',right:'story2 의 "처음부터 세균을 구별하려던 방법은 아니었다"를 해설의 중심으로 살리고 장소는 힌트에 맡긴다(목적은 재료에 없으니 쓰지 않는다)',kind:'repeat'}]},
n8003:{v:'ok',fixed:[{field:'explanation',span:'질문과 같은 사실 되풀이',resolved:true,how:'첫 문장을 빼고 "탱크 = 수영장"으로 풀어 끝맺음 — story1 이 받침'}],note:'"한때"는 quote 의 시대 한정(1920년대)을 덜어 낸 어림이나 뜻은 같다',newFlaws:[]},
n8024:{v:'ok',fixed:[{field:'question',span:'‘삶에서 중요한 것은 …’ 문구(올림픽 정신과 겹침)',resolved:true,how:'질문에 쿠베르탱 · 1908 런던 환영 행사에서 처음 소개를 넣어 올림픽 정신 일반과 갈린다 — story1 이 받침'},{field:'hint',span:'1908년 런던 대회 … 조금 다른 문구',resolved:true,how:'문구의 뜻(이기는 것보다 잘 싸우는 것)을 힌트로 옮김 — core 가 받침'}],note:'블라인드(질문만)가 이번에는 "올림픽 정신"이 아니라 "시티우스, 알티우스, 포르티우스"(올림픽 표어)를 냈다 — 질문의 "처음 소개한(1908 런던)"이 표어와는 맞지 않으므로 답이 둘이라고 보진 않으나, 질문만으로는 "이 신조의 뜻"이 안 보여 힌트가 뜻을 맡는 꼴 · 해설은 설로 밝혀 ok',newFlaws:[]},
};
const keys=[...inp.keys()];const cards=[];
for(const k of keys){const n=out.get(k);const old=A.get(k)||B.get(k);const base={key:k,status:n.status,changed:n.changed||[],gptNote:n.note||''};
 if(n.status!=='ready'){cards.push({...base,verdict:'need',reason:n.note,fixed:[],newFlaws:[]});continue}
 const f=F[k];const qch=(n.changed||[]).includes('question');
 const c={...base,verdict:f.v,fixed:f.fixed,newFlaws:f.newFlaws||[],note:f.note,questionChanged:qch};
 if(!qch){Object.assign(c,{grade:old.grade,gradeWhy:old.gradeWhy,worth:old.worth,worthKind:old.worthKind,worthWhy:old.worthWhy,blindClass:old.blindClass,blindAnswer:old.blindAnswer,add:old.add??null,answer:old.answer,carried:'V126 값 그대로'})}
 else{const i=k==='n8206'?0:1;Object.assign(c,{grade:g[i].grade,gradeWhy:g[i].gradeWhy,worth:g[i].worth,worthKind:g[i].kind,worthWhy:g[i].worthWhy,blindAnswer:bl[i].answer,blindClass:i===0?'match':'wide',add:old.add??null,answer:old.answer,carried:'다시 매김(질문 바뀜)',oldGrade:old.grade,oldWorth:old.worth})}
 cards.push(c)}
const t={ok:0,fix:0,need:0};for(const c of cards)t[c.verdict]++;
// 기계 대조: changed 밖 칸이 그대로
const F2=['answer','also','sub','grade','plan','question','hint','explanation','used'];const mech={};
for(const k of keys){const n=out.get(k);if(n.status!=='ready')continue;const it=inp.get(k);mech[k]=F2.filter(f=>JSON.stringify(it.card[f])!==JSON.stringify(n[f])).filter(f=>!(n.changed||[]).includes(f))}
fs.writeFileSync('../v127-fix13.json',JSON.stringify({done:true,note:'고침-13 12장: 짚은 곳 · 새 흠 판정 · 안 바뀐 칸 기계 대조(changed 밖 바뀜 0) · 질문이 바뀐 ready 2장(n8206 · n8024)만 등급 · 알가치 · 블라인드 다시 · 나머지는 V126 값 그대로(add · answer 포함)',counts:t,mechanicalOutsideChanged:mech,cards},null,1));
console.log(t,JSON.stringify(mech));
