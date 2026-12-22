import fs from 'node:fs';
const R=(f)=>JSON.parse(fs.readFileSync(f,'utf8'));
const L=(f)=>fs.readFileSync(f,'utf8').trim().split('\n').map((l)=>JSON.parse(l));
const items=R('data/pipeline/audit/v157-rest.json').items;const by=new Map(items.map(i=>[i.id,i]));
const cards=new Map(L('tmp/v158/cards.jsonl').map(c=>[c.id,c]));
const batches=R('tmp/v157/batches.json');
const table=[];const low=new Set();
for(const b of batches){const s=b.ids.map(i=>by.get(i)).filter(x=>x&&x.grade>=4&&x.from!=='V156');const cut=s.filter(x=>x.rest==='cut').length;const keep=s.filter(x=>x.rest==='keep'&&['name','jargon','pop'].includes(x.restKind)&&cards.has(x.id));const r=s.length?cut/s.length:0;const isLow=r<0.10;table.push({no:b.no,n:s.length,cut,rate:+(r*100).toFixed(1),low:isLow,keepAdded:isLow?keep.length:0});if(isLow)keep.forEach(x=>low.add(x.id))}
const cutIds=items.filter(i=>i.rest==='cut'&&cards.has(i.id)).map(i=>i.id);
const gone=items.filter(i=>i.rest==='cut'&&!cards.has(i.id)).map(i=>i.id);
const set=[...new Set([...cutIds,...low])];
let s=158;const rnd=()=>(s=(s*1103515245+12345)%2147483648)/2147483648;
const shuf=(a)=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const common=[...shuf(cutIds).slice(0,10),...shuf([...low]).slice(0,10)];
const rest=shuf(set.filter(i=>!common.includes(i)));
const N=8;const card=(c)=>`### ${c.id}\n분야: ${c.cat}\n등급: ${c.grade} · 알가치: ${c.worth}\n질문: ${c.q}\n정답: ${c.answer}\n힌트: ${c.hint??''}\n해설: ${c.exp??''}\n\n`;
const meta=[];
for(let g=0;g<N;g++){const ids=rest.filter((_,i)=>i%N===g);const all=shuf([...ids,...common]);const no=String(g+1).padStart(2,'0');
 fs.writeFileSync(`tmp/v158/in/r-${no}.txt`,`## V158 쉼 다시 읽기 r-${no} (${all.length}장)\n\n`+all.map(i=>card(cards.get(i))).join(''));meta.push({no,ids:all});}
fs.writeFileSync('tmp/v158/recut-meta.json',JSON.stringify({table,cut:cutIds,low:[...low],common,gone,batches:meta}));
const gold=L('tmp/v158/gold.jsonl');const V=R('data/pipeline/audit/v156-names.json').items;const vm=new Map(V.map(v=>[v.id,v]));
const gtxt=gold.map(c=>{const v=vm.get(c.id);return `- [${v.verdict}] 정답 ${c.answer} (${v.sub}, 등급 ${c.grade})\n  질문: ${c.q}\n  해설: ${c.exp}\n  까닭: ${v.why}`}).join('\n');
fs.writeFileSync('tmp/v158/judge-prompt.md',`# V158 쉼(cut) 다시 읽기 — 판정자 지시

너는 퀴즈 카드 판정자다. 도구는 Read · Write 뿐(웹 · 검색 · 다른 파일 열기 · 스크립트 금지). 모든 응답은 한국어. 입력 파일(지정된 r-NN.txt)을 **끝까지** 읽는다(길면 offset/limit 로 나눠 전부). 카드 한 장 한 장을 직접 읽고 판정한다 — 키워드 · 스크립트 일괄 처리 금지. 분야 · 등급에 따라 cut 비율을 미리 정하지 않는다.

## 자(이 글 그대로)
> 친구들끼리 하는 "상식 퀴즈"다. 정답을 **못 맞힌 사람이 해설을 읽고 "오, 그런 게 있구나 · 그래서 그렇구나" 하고 얻는 것이 있으면 keep**, 얻는 것이 "그런 이름의 것이 있다"뿐이면 cut 이다. 어려운 것은 까닭이 아니다 — 어렵지만 알 만한 개념은 남긴다.
> - cut: 그 분야 사람만 쓰는 이름표(전공 용어 · 규정 용어 · 품종 · 기종 · 한 팬층의 작품 · 회차 · 조연 · 작은 작품 · 지역 행사)이고 해설에도 남에게 옮길 이야기가 없는 것.
> - keep: 이름은 낯설어도 **무엇을 하는 것인지 · 왜 그런지가 이름보다 흥미로운 것**(편의치적 · 틱타알릭 꼴) · 역사에서 정말 중요한 이름(무엇을 처음 했는지 · 무엇을 바꿨는지가 해설에 있음) · 일상에서 마주치는 것의 이름.
> - explain: 중요한 이름인데 카드가 **왜 중요한지를 말해 주지 않는 것**(질문 · 힌트 · 해설 어디에도 의의가 없음).
> - 망설이면 keep(쉬는 것은 확실한 것만).

## 보기(주인이 본 판정 25장 — 눈금)
${gtxt}

## 결과 (Write 한 번 · JSON 배열 · 입력 순서 · 입력 장수 그대로 · 빠짐 없음)
\`\`\`json
[{"id":123,"recut":"cut|keep|explain","why":"까닭 한 줄(짧게)"}]
\`\`\`
저장 경로는 프롬프트가 준다. 다 쓴 뒤 개수가 입력 장수와 같은지 확인한다. 마지막 답변은 **한 줄**: \`개수 N · cut a · keep b · explain c\`.
`);
console.log(table.map(t=>`${t.no}:${t.n}/${t.cut}/${t.rate}${t.low?'*':''}`).join(' '));
console.log('cut',cutIds.length,'low keep',low.size,'set',set.length,'gone',gone.length,'per',meta.map(m=>m.ids.length).join(','));
