// c2(+c3) 확인을 모두 통과한 것만 → xmas-ox.json · XOX-후보.md
import fs from 'node:fs'; import { items, J, R } from './build.mjs';
const last={};for(const p of ['c2','c3'])for(const f of fs.readdirSync(R).filter(f=>new RegExp(`^${p}-\\d+\\.json$`).test(f)))for(const i of J(f).items)last[i.key]={...i,f};
const seen={};for(const f of fs.readdirSync(R).filter(f=>/^in[23]-\d+\.json$/.test(f)).sort())for(const x of J(f))seen[x.key]=x; // 확인에 넣은 글
const drop=[];const good=items.filter(x=>{const c=last[x.key];const same=seen[x.key]&&seen[x.key].statement===x.statement&&seen[x.key].explanation===x.explanation;
 const ok=c&&c.answerOk&&c.verdict==='ok'&&same&&c.claims.every(k=>k.v==='ok')&&c.sources?.length;if(!ok)drop.push(`${x.key}(${!c?'확인 없음':!same?'확인 뒤 글이 바뀜':c.verdict+' '+c.claims.filter(k=>k.v!=='ok').map(k=>k.text)})`);return ok});
console.log('남음',good.length,'빠짐',drop);
const out=good.map((x,i)=>({n:i+1,star:x.star,key:x.key,level:x.level,topic:x.topic,statement:x.statement,answer:x.answer,explanation:x.explanation,taste:x.taste,category:x.category,trap:x.trap,sources:last[x.key].sources.map(({title,url})=>({title,url}))}));
fs.writeFileSync('data/pipeline/audit/xmas-ox.json',JSON.stringify(out,null,1)+'\n');
const s=out.filter(x=>x.star),o=a=>a.filter(x=>x.answer).length;
let md=`# 크리스마스 OX 퀴즈 후보 ${out.length}개\n\n- 쉬운 것 → 어려운 것 순서입니다. 마음에 드는 **번호**만 알려 주세요.\n- ★ ${s.length}개는 제 추천입니다(O ${o(s)} · X ${s.length-o(s)}). 번호 순서대로 틀면 같은 답이 세 번 넘게 이어지지 않습니다.\n- 전체는 O ${o(out)} · X ${out.length-o(out)}입니다. 모든 문장과 해설은 두 사람 몫의 AI가 따로 문서를 열어 확인했습니다.\n`;
for(const x of out)md+=`\n## ${x.n}. ${x.star?'★ ':''}[${x.level} · ${x.topic}]\n\n**${x.statement}**\n\n**답: ${x.answer?'O':'X'}**\n\n${x.explanation}\n\n- 이 문장의 맛: ${x.taste}\n- 출처: ${x.sources.map(y=>`[${y.title.replace(/[\[\]]/g,'')}](${y.url})`).join(' / ')}\n`;
fs.writeFileSync('ai-out/XOX-후보.md',md);console.log('★',s.length,'O',o(s),'전체 O',o(out));
