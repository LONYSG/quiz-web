import fs from 'node:fs';
const o=JSON.parse(fs.readFileSync('k3.out.json','utf8'));
if(!o.some(x=>x.key==='n17029')){
o.push({key:'n17029',verdict:'fix',claims:[{where:'question',text:'만두피에 고기·두부 소를 넣어 빚어 장국에 끓인 국',by:'core',note:''},{where:'hint',text:'개성에서는 떡국떡도 함께 넣어 먹었다',by:'story3',note:''},{where:'explanation',text:'설날 음식이 된 데는 곡물 사정',by:'story1',note:''},{where:'explanation',text:'쌀이 적게 나는 지역은 떡국 대신 만둣국',by:'story1',note:''}],
fixes:[{field:'hint',span:'개성에서는 여기에 떡국떡도 함께 넣어 먹었습니다.',why:'지역 일화라 답을 더 떠올리게 하지 못함(곁다리 · 다)',right:'누구나 아는 장면(설날 상 · 속을 빚어 끓이는 모습)',kind:'weakhint'}],unsureLines:[],legend:false,legendNote:'',note:'이 창이 직접 판정(k3 판정자가 빠뜨림)',wikiOnlyBone:false,minor:false,personNames:[],hintClass:'다',nameAnswer:false,nameKnown:false,hintGate:[],why:'힌트가 곁다리'});
fs.writeFileSync('k3.out.json',JSON.stringify(o,null,1));}
console.log(o.length);
