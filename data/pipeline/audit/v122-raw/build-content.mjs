import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));
const sent=R('C:/work/quiz-web/web-desk/tone/보낼것/영상카드-01.json').items;
const got=new Map(R('C:/work/quiz-web/web-desk/tone/받은것/영상카드-01.json').items.map(x=>[x.key,x]));
const s0=R('step0.json'); const haeNow=new Map(s0.hae.map(h=>[h.key,h.now]));
const L=(s)=>String(s??'').split('\n').join(' ¶ ');
const SPECIAL={
 '2-3':'★gpt 가 힌트를 지금 카드 힌트로 되돌렸다(영상 힌트 "말짱" 뒤 …가 정답을 떠올리게 해서). 그 힌트가 gpt 의 새 질문 · 새 해설과 같은 사실을 되풀이하지 않는지.',
 '3-1':'★gpt 가 힌트를 지금 카드 힌트로 되돌렸다(영상 힌트 "라 조콩드"가 인정 답과 같은 이름이라). 그 힌트가 새 질문 · 새 해설과 겹치지 않는지.',
 '4-1':'★gpt 가 힌트를 새로 썼다: "초기에는 양쪽 귀에 꽂는 관 대신 한쪽 귀를 대고 듣는 도구였습니다." — 이 사실이 영상 긴 해설 · 지금 카드 · 출처 목록 어디에든 있는지(없으면 fix · 재료에 없는 말). 또 form-scan 이 질문의 "듣는"에 걸렸다 — 낱말 오탐인지 진짜 꼴 흠인지 한 줄(note).',
 '4-5':'form-scan 이 질문의 "믿었던"에 걸렸다 — 낱말 오탐인지 진짜 꼴 흠인지 한 줄(note).',
 '6-2':'form-scan 이 질문의 "발견된"에 걸렸다 — 낱말 오탐인지 진짜 꼴 흠인지 한 줄(note).',
 '9-3':'★gpt 가 질문을 바꿨다(영상 질문의 별명 "곰벌레"가 인정 답이라 뺌). 새 질문만으로 답이 완보동물 하나로 떨어지는지(다른 동물이 들어갈 틈) · 새 질문의 사실(이끼·젖은 흙 · 1.5mm)이 재료 c-1 에 있는지. 영상 힌트 "다리 네 쌍"은 재료에 받침 구절이 없다(웹 확인은 설계가 따로 한다 — 판정자는 건드리지 않는다).',
 '10-4':'★hint-check 막힘: 영상 힌트 "하디가 병문안을 가며 …"의 "하디"가 인정 답 "하디-라마누잔 수"의 조각이다. 인정 답이 꼭 필요한 표기인지, 빼는 쪽 / 힌트를 바꾸는 쪽 중 어느 것이 맞는지 note 에 한 줄로 의견(판정 verdict 는 질문 · 해설 기준으로).',
 '7-4':'★영상 질문은 "왕좌", 재료(키케로)는 "황금 침상"이다(설계가 연 위키는 둘 다 쓴다). 질문을 그대로 둬도 되는지 재료 구절을 보고 note 에 한 줄. 힌트 "뉴스에서 빗댐"에 받침 구절이 재료에 없다는 점도 같이 note.',
 '7-1':'★7-1 의 영상 해설은 G123 뒤에 설계가 고쳤다. 아래 "영상 긴 해설"이 **지금 파일**의 글이다(묶음에 있던 옛 문장 "포크로 찍을 수도 없을 만큼"은 출처에 없어 빠졌다). gpt 의 짧은 해설이 그 옛 구절에 기대지 않았는지 본다. 질문 "덩이줄기"는 설계가 따로 웹 확인한다.',
 '12-2':'(힌트 "유대류 · 주머니"는 재료에 받침 구절이 없다 — 웹 확인은 설계가 따로 한다.)',
 '12-5':'(힌트 "포물선과 닮았지만 다른 모양"은 재료에 받침 구절이 없다 — 웹 확인은 설계가 따로 한다.)',
};
const HEXP=new Set(['2-5','4-2','4-5','5-2','5-5','6-1','6-3','8-4']);
const LONG={'4-3':170,'2-5':157,'6-5':152,'3-5':144};
function block(x){
 const g=got.get(x.key); const isNew=x.cardId==null; const hn=haeNow.get(x.key);
 const vexp=hn?hn.exp:x.video.explanation;
 const o=[`### ${x.key}  (${isNew?'새 카드 — 지금 DB 에 없다':'카드 #'+x.cardId+' 갱신'})`];
 o.push(`정답: ${x.answer}${x.also?.length?'  (인정 답: '+x.also.join(' / ')+')':''}`);
 if(SPECIAL[x.key]) o.push('특별: '+SPECIAL[x.key]);
 if(HEXP.has(x.key)) o.push('특별: hint-check 경고(힌트와 해설이 같은 구절) — 힌트와 gpt 짧은 해설을 나란히 읽어 같은 사실이면 fix.');
 if(LONG[x.key]) o.push(`특별: 지금 카드 해설이 ${LONG[x.key]}자로 길다(99% 선 142자 넘음) — 새 짧은 해설이 한두 문장으로 이야기가 서 있는지 / 세 문장 이상이거나 고르게 줄인 뜻풀이인지.`);
 o.push('-- 영상 글 (질문 · 힌트는 그대로 쓰는 글 / 긴 해설은 짧은 해설의 재료 — '+(x.key.startsWith('7')||+x.key.split('-')[0]>=7?'7~14회: 지금 해설 파일의 글':'1~6회: 설계가 출처를 열어 대조한 글')+') --');
 o.push('질문: '+x.video.question); o.push('힌트: '+x.video.hint); o.push('긴 해설: '+L(vexp));
 o.push('-- 지금 카드 글 (실 DB) --');
 if(isNew) o.push('(없음 — 새 카드)'); else { o.push('질문: '+x.card.question); o.push('힌트: '+x.card.hint); o.push('해설: '+x.card.explanation); }
 o.push('-- gpt 가 낸 글 --');
 o.push('질문: '+g.question+(g.question===x.video.question?'   (영상 질문 그대로)':'   ★영상 질문과 다르다')); 
 o.push('힌트: '+g.hint+(g.hint===x.video.hint?'   (영상 힌트 그대로)':'   ★영상 힌트와 다르다'));
 o.push('짧은 해설: '+g.exp);
 o.push('gpt 칸: from(영상 해설에서 가져온 구절)="'+L(g.from)+'" · fix='+JSON.stringify(g.fix)+' · keep='+JSON.stringify(g.keep)+(g.need?' · need="'+g.need+'"':''));
 o.push('-- 출처 --'); o.push((x.sources||[]).map(s=>'· '+s).join('\n'));
 if(isNew && x.materialFacts){const m=x.materialFacts; const t=(f)=>f?`${L(f.text)}${f.legend?' [전해지는 이야기]':''}  ⟨${L(f.quote)}⟩`:'';
  o.push('-- 재료(GEN 이 이번에 다시 연 구절) --'); o.push('core: '+t(m.core)); (m.story||[]).forEach((f,i)=>o.push(`story${i+1}: ${t(f)}`)); if(m.hintIdea) o.push('hintIdea: '+t(m.hintIdea)); (m.extra||[]).forEach((f,i)=>o.push(`extra${i+1}: ${t(f)}`)); if(m.care) o.push('care: '+L(m.care)); if(m.why) o.push('why: '+L(m.why));
  for(const k of Object.keys(m)) if(!['core','story','hintIdea','extra','care','why'].includes(k)) o.push(k+': '+L(JSON.stringify(m[k])).slice(0,1500)); }
 o.push(''); return o.join('\n');
}
const per=[13,13,6,6]; let at=0; const metas=[];
per.forEach((n,i)=>{const ks=sent.slice(at,at+n); at+=n; const name='k'+(i+1);
 fs.writeFileSync(name+'.txt',`## V122 ${name} (${ks.length}건)\n\n`+ks.map(block).join('\n')); fs.writeFileSync(name+'.meta.json',JSON.stringify({chunk:name,order:ks.map(x=>x.key)})); metas.push([name,ks.map(x=>x.key).join(',')]);});
console.log(JSON.stringify(metas));
