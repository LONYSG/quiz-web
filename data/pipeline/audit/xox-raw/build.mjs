// 초안 + 고침 → 순서대로 40장(items40.json) · c2 입력
import fs from 'node:fs'; import { D } from './draft.mjs';
const R='data/pipeline/audit/xox-raw/';
const J=f=>JSON.parse(fs.readFileSync(R+f));
export const ORDER='kfc* coke* sonamu* bible1225* summer japanday usatree truce* dontcry* carey* xmas* boxing* antler* poinsettia* rudolph* eve* whitexmas* magi3 silent postal* angels* norad chimney* ban nicholas shoe card russia koreafir nutcracker yulecat* pickle* tio* cracker spider edison befana ginger berlin mistletoe'.split(' ');
const by=Object.fromEntries(D.map(([key,level,topic,statement,answer,explanation,taste,l1,l2,trap])=>[key,{key,level,topic,statement,answer,explanation,taste,category:{l1,l2},trap}]));
by.ginger={key:'ginger',level:'어려움',topic:'간식',statement:'과자 ‘진저브레드’의 ‘브레드’는 처음부터 빵이라는 뜻이었다.',answer:false,explanation:'진저브레드는 원래 설탕에 절인 생강을 뜻하는 옛 프랑스어에서 온 말입니다. 영국 사람들이 낯선 끝소리를 빵을 뜻하는 브레드처럼 바꿔 불렀습니다. 그러다 정말 생강을 넣어 구운 과자의 이름이 됐습니다.',taste:'빵이 아니라 생강 절임에서 온 이름',category:{l1:'생활·상식',l2:'세계 언어·어원'},trap:'cause'};
const c1={};for(let n=1;n<9;n++)for(const i of J(`c1-${n}.json`).items)c1[i.key]=i;
// 1차 확인이 낸 고침을 그대로 받는 것
for(const k of ['kfc','sonamu','koreafir','spider','befana','yulecat','cracker'])for(const [a,b] of [['newStatement','statement'],['newExplanation','explanation']])if(c1[k][a])by[k][b]=c1[k][a];
const E={ // 내가 다시 다듬은 것
 boxing:{explanation:'박싱은 권투가 아니라 상자를 뜻하는 박스에서 온 말로 봅니다. 크리스마스에도 일한 하인들이 다음 날 쉬면서 선물 상자를 받았다는 이야기가 전해집니다. 지금 영국에서는 이날 축구 경기와 할인 행사가 열립니다.'},
 eve:{explanation:'이브는 저녁을 뜻하는 영어 이브닝과 뿌리가 같은 말입니다. 교회에는 해가 지면 새날이 시작된다고 보는 전통이 있어, 크리스마스 축하도 전날 저녁부터 시작했습니다. 이브는 나중에 전날이라는 뜻도 얻었습니다.'},
 antler:{explanation:'사슴 가운데 암컷도 뿔이 나는 동물은 순록뿐입니다. 게다가 다 자란 수컷은 대개 초겨울까지 뿔이 떨어지지만, 새끼를 밴 암컷은 봄까지 뿔을 지닙니다. 그러니 크리스마스에 뿔을 달고 있는 산타의 순록은 암컷일 수도 있습니다.',taste:'수컷은 겨울에 뿔이 떨어진다'},
 norad:{explanation:'미국과 캐나다의 하늘을 지키는 북미항공우주방위사령부입니다. 1955년에 산타와 통화하려던 아이의 전화가 이곳의 전신인 방공사령부로 잘못 걸려 온 일이 시작이었다고 전해집니다. 지금은 인터넷 지도로 산타의 위치를 보여 줍니다.'},
 nicholas:{explanation:'성 니콜라스는 4세기에 지금의 튀르키예 땅에서 활동한 주교입니다. 가난한 세 자매의 집에 밤마다 몰래 금화 주머니를 던져 주었다고 전해집니다. 산타의 고향이라는 마을은 핀란드에 있지만, 산타의 모델은 지중해 바닷가 사람입니다.'},
 japanday:{explanation:'일본에서 12월 25일은 공휴일이 아니어서 많은 사람이 평소처럼 일합니다. 그래도 거리는 장식으로 꾸며지고, 전날인 24일 저녁은 연인들이 데이트하는 날로 통합니다. 가족끼리는 딸기를 올린 케이크를 나눠 먹기도 합니다.',taste:'거리는 온통 크리스마스인데 쉬는 날은 아니다'},
 rudolph:{explanation:'1939년 미국의 백화점 회사 몽고메리 워드가 크리스마스에 손님에게 공짜로 줄 책을 만들었습니다. 이 책의 주인공이 루돌프입니다. 회사는 빨간 코가 술꾼처럼 보일까 봐 처음에는 이 이야기를 반기지 않았습니다.'},
 chimney:{statement:'핀란드 이야기 속 산타는 굴뚝으로 몰래 들어온다.'},
 carey:{statement:'머라이어 캐리의 대표 캐럴은 나오자마자 미국 빌보드 1위를 했다.',explanation:'1994년에 나온 ‘올 아이 원트 포 크리스마스 이즈 유’가 미국 빌보드 싱글 차트 1위에 오른 것은 2019년입니다. 무려 25년이 걸렸습니다. 겨울마다 다시 인기를 얻더니 마침내 정상에 섰습니다.'},
};
for(const k in E)Object.assign(by[k],E[k]);
if(fs.existsSync(R+'edits2.json')){const e=J('edits2.json');for(const k in e)Object.assign(by[k],e[k]);}
export const items=ORDER.map((o,i)=>{const k=o.replace('*','');return {n:i+1,star:o.endsWith('*'),...by[k]}});
export {c1,J,R};
let run=0,prev=null;for(const set of [items,items.filter(x=>x.star)]){run=0;let mx=0;for(const x of set){run=x.answer===prev?run+1:1;prev=x.answer;mx=Math.max(mx,run)}console.log(set.length,'O',set.filter(x=>x.answer).length,'연속',mx)}
for(const x of items){const a=[...x.statement].length,b=[...x.explanation].length;if(a>48||b>165)console.log('길이',x.key,a,b)}
if(process.argv[2]==='in2'){for(let p=0;p<8;p++)fs.writeFileSync(`${R}in2-${p+1}.json`,JSON.stringify(items.filter((_,i)=>i%8===p).map(({key,level,topic,statement,answer,explanation,taste})=>({key,level,topic,statement,answer,explanation,taste})),null,1));}
