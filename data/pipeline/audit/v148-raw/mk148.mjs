import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const cards=new Map(),chunk=new Map(),mat=new Map();
for(const n of [523,524,525,526,527,528]){const mm=new Map(R(`../../../../web-desk/tone/보낼것/새재료-${n}.json`).items.map(i=>[i.key,i]));for(const x of R(`../../../../web-desk/tone/받은것/새카드-${n}.json`).cards){cards.set(x.key,x);chunk.set(x.key,String(n));mat.set(x.key,mm.get(x.key))}}
const judged=new Map();for(const g of 'ABCD')for(const r of R(`k${g}.out.json`))judged.set(r.key,r);
const gm=R('grade-map148.json');const bA=new Map(R('blindA-raw.json').map(r=>[r.key,r])),bB=new Map(R('blindB-raw.json').map(r=>[r.key,r]));
// 이 창이 정한 블라인드 분류 (문자열 대조가 near? 로 낸 것을 사람 눈으로)
const clsA={n15261:'wide',n15281:'wide',n15322:'same',n15303:'same',n15323:'same',n15328:'same',n15268:'same',n15301:'same',n15362:'same',n15287:'match'};
const clsB={n15261:'same',n15269:'same',n15328:'same',n15365:'same',n15264:'same',n15301:'same',n15362:'same'};
const ADDS={n15261:['미세 키메라'],n15322:['써니 16 규칙','서니 16 규칙'],n15303:['전기변색 유리'],n15323:['상반칙 실패'],n15328:['생성 설계','생성형 설계'],n15268:['수평 유전자 전이'],n15301:['연꽃 효과'],n15362:['자기 공명 방식'],n15269:['기본재생산수'],n15264:['대안적 스플라이싱'],n15365:['원거리 유발 지진']};
const DROP={n15327:['자연 모방'],n15349:['배우 대기실'],n15321:['focal range']};
const NOTE={
 n15267:'힌트가 반대쪽(용균성 · T4 가 30분 만에 터뜨림)을 보여 주는 대조 단서 — 도움은 약하나 오도하지는 않음(블라인드 B 맞힘).',
 n15285:'힌트(말리노프스키 1922 · 위키 quote 가 만든 사람으로 적음)와 해설(머턴)이 서로 다른 사람을 가리켜 헷갈릴 수 있으나 둘 다 quote 로 받쳐짐. 해설 머턴 풀이는 fix.',
 n15321:'dictAlso: 사전 표제어 "과초점 거리"(같은 대상) → 맞바꿈 권함. 인정 답 "focal range"(영어 위키 quote 에는 있으나 zoom 범위로도 쓰임)는 빼기 권함(낮음). 힌트 · 질문에 "초점"이 같이 있으나 checkHint 통과.',
 n15327:'dictAlso "자연 모방" = 사전 뜻은 예술에서 자연의 사물을 본떠 창작하는 일(다른 뜻) → 인정 답에서 빼기 권함.',
 n15345:'dictAlso 후시 녹음(사전: 촬영 후 화면에 맞춰 대사 · 음악 · 효과음 녹음 — 같은 업계 용어이나 더 넓음)은 인정 답 유지 · 맞바꿈은 선택. "루핑"은 사전 뜻이 지붕 이는 일(다른 낱말) — 영화 현장 용어로는 같은 대상이라 유지해도 됨. 힌트(필름 양끝을 이어 되풀이 투사)가 "루핑" 뜻과 가깝지만 이름 글자를 옮긴 것은 아님.',
 n15349:'dictAlso: 대기실(사전: 대기하는 사람이 기다리도록 마련된 방)은 더 넓은 일반어 — gpt 가 bare "대기실"은 넣지 않았다(지시를 지킴). 다만 "배우 대기실"이 인정 답에 남아 있다 → 빼기 권함(낮음).',
 n15267:'dictAlso 프로파지(사전: 감염 능력 없는 바이러스 — 그 상태의 파지, 생활사가 아님) → 빼기. 카드의 also 에는 이미 없다(지시를 지킴). 사전에 "용원성" 표제어 없음.',
 n15362:'판정자는 힌트 "처음 발견했습니다"의 대상이 빠졌다고 fix 로 냈으나, 질문이 "방식"을 묻고 있어 이 창이 읽기에는 그 방식(공진 결합)을 처음 발견했다는 뜻으로 자연스럽게 읽히고 quote 와 뜻이 같다 → ok + note 로 내림. (B 블라인드는 자기유도 방식을 이웃으로 한 번 댔다 — 질문의 "같은 주파수에 맞춰"가 가름.)',
};
const T={n15309:{field:'hint',span:'플라스틱이 닳으면서 밖으로 빠져나올 수 있습니다',why:'힌트 게이트(checkHint block): 정답의 변형 "플라스티사이저"의 앞 두 글자 조각 "플라스"가 힌트의 "플라스틱"에 그대로 있다. 판정자는 ok 로 냈고 hintGate 에 "플라스틱"만 적었으나 GEN 의 게이트가 막는 꼴이다.',right:'"플라스틱" 대신 "합성수지 제품" 같은 말로 바꾸거나(해설의 PVC 풀이와 겹치지 않게) 변형 "플라스티사이저"를 인정 답에서 뺀다 — 같은 대상의 영어 음차라 힌트 쪽을 바꾸는 편을 권함',kind:'hintblock'}};
const sub=(k)=>{const m=mat.get(k);return m.sub};
const out=[];
for(const [k,x] of cards){
 const j={...judged.get(k)};const m=mat.get(k);
 let fixes=(j.fixes||[]).map(f=>({...f}));let verdict=j.verdict;let note=j.note||'';let why=j.why||'';
 if(k==='n15362'){fixes=[];verdict='ok';why='';}
 if(k==='n15325'){fixes=fixes.filter(f=>f.kind!=='unique');note=(note?note+' ':'')+'판정자의 unique(시프트만 하는 렌즈도 맞음)는 블라인드(질문만 · 질문+힌트)가 모두 틸트 시프트 렌즈로 답해 note 로 내림 — fix 는 힌트의 "이 두 가지" 만.';why='[hint] form: 질문에 두 가지 조절이 없는데 힌트가 "이 두 가지 조절"로 시작해 가리키는 말이 없다';}
 if(T[k]){fixes.push(T[k]);verdict='fix';why='[hint] hintblock: '+T[k].why;}
 if(NOTE[k])note=(note?note+' ':'')+NOTE[k];
 if(verdict==='fix'&&!why)why=fixes.map(f=>`[${f.field}] ${f.kind}: ${f.why}`).join(' / ');
 const a=bA.get(k),b=bB.get(k);
 const ca=clsA[k]||'match',cb=clsB[k]||'match';
 const g=gm[k];
 const hg=[...(j.hintGate||[])];
 out.push({key:k,chunk:chunk.get(k),researcher:'max-sonnet',verdict,
  blind:a.got,blindClass:ca,blindAnswer:a.got,blindOthers:a.others,blindAnswerWithHint:b.got,blindOthersWithHint:b.others,blindClassWithHint:cb,blindReadable:a.read,
  add:(ADDS[k]||[])[0]||null,adds:ADDS[k]||[],drop:DROP[k]||[],
  claims:j.claims||[],fixes,legend:!!j.legend,legendNote:j.legendNote||'',wikiOnlyBone:!!j.wikiOnlyBone,hintGate:hg,garble:[],
  unopenedLines:[],unopenedUsed:[],unsureLines:j.unsureLines||[],quoteNote:'기계 대조 전부 원문에 있음(각주 표시만 달라 거의 · 없음으로 낸 줄은 이 창이 직접 대조)',why,
  targetGrade:5,grade:g.grade,gradeWhy:g.gradeWhy,worth:g.worth,worthKind:g.kind,worthWhy:g.worthWhy,
  answer:{main:x.answer,also:x.also||[],spelling:m.spelling,note:m.spellNote||''},note,smallName:!!j.minor||g.worth===1,smallNameWhy:g.worth===1?g.worthWhy:(j.minor?'판정자 minor':''),person:null,sub:sub(k)});
}
const note='quote 285줄 기계 대조(있음 253 · 거의 30 · 없음 2 — 32줄 전부 이 창이 각주 표시를 걷고 원문과 대조해 있음 · 못 엶 0 · 429 0) · 내용 짝짓기 sonnet 4 · 블라인드 haiku 8(A 질문만 · B 질문+힌트) · 등급 · 알가치 sonnet 4(금 10 표본 섞음) · 이 창이 55장 전부 재독(ok 44장 포함)';
fs.writeFileSync('../v148-newcards.json',JSON.stringify({done:true,chunks:['523','524','525','526','527','528'],skipped:[],note,cards:out},null,1));
const fx=out.filter(c=>c.verdict==='fix');console.log('cards',out.length,'ok',out.length-fx.length,'fix',fx.length,(fx.length/out.length*100).toFixed(1)+'%');
const kinds={};for(const c of fx)for(const f of c.fixes)kinds[f.kind]=(kinds[f.kind]||0)+1;console.log(kinds);console.log(fx.map(c=>c.key+' '+c.answer.main).join(' · '));
