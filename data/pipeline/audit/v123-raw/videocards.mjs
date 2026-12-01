import fs from 'node:fs';
const v={done:true,note:'영상카드-02 여섯 장 · 웹 안 씀 · 9-3 만 등급 · 알가치 · 블라인드를 다시(나머지 다섯은 V122 등급 그대로)',cards:{
'1-4':{verdict:'ok',problemsFixed:[{field:'exp',span:'되찾아→훔쳐',result:'맞는 값(영상 해설 "훔쳐 왔고")대로 고쳐짐'}],newFlaws:[],untouched:'질문 · 힌트 영상 글 그대로',note:'해설 한 문장 "식객이 궁궐에 몰래 들어가 그 옷을 훔쳐 온 덕분에" · 전해진다 틀 유지'},
'5-5':{verdict:'ok',problemsFixed:[{field:'exp',span:'첫 문장(1920년대 중반 … 천 시간)',result:'힌트와 같은 사실이던 첫 문장이 빠지고 점등 시험 · 벌금 이야기로 시작'}],newFlaws:[],untouched:'질문 · 힌트 그대로',note:'경미: 해설 안의 "기준보다"가 해설만으로는 무엇인지(천 시간) 안 서고 힌트가 받친다 — 게임에서는 힌트가 먼저 보여 통한다. 고치지 않아도 됨'},
'7-1':{verdict:'ok',problemsFixed:[{field:'exp',span:'포크로 찍기도 힘들 만큼 얇게 썬',result:'"종잇장처럼 얇게 썬"으로 — 지금 영상 해설 파일 문장과 같음'}],newFlaws:[],untouched:'질문 · 힌트 그대로(지금 파일과 같음)',note:''},
'7-4':{verdict:'ok',problemsFixed:[{field:'exp',span:'왕은 … 몸소 느껴 보게 한 것이었죠(단정) · 음식에도 손을 대지 못한 채',result:'"전해지는 이야기에 따르면 … 하려 했습니다"로 전해지는 틀을 앞에 세우고 "음식 맛도 모른 채"로 영상 해설에 맞춤'}],newFlaws:[],untouched:'질문 · 힌트 그대로',note:'"왕좌" 질문은 이번 판의 일이 아님(V122 에서 판정됨)'},
'9-3':{verdict:'ok',problemsFixed:[{field:'q',span:'단서 부족',result:'다리 네 쌍 · 끝에 발톱을 질문에 넣음 — 위키(Tardigrade) "four pairs of legs, each ending in claws (usually four to eight) or sticky pads" 와 맞음(일부는 발톱 대신 흡착 패드라 "끝에 발톱" 은 대표형)'}],newFlaws:[],untouched:'해설 그대로. 질문 · 힌트는 의도대로 바뀜(힌트는 "툰" 휴면으로 — 위키 "tun state" 있음 · "몇 년씩"은 영상 해설 첫머리 사실)',note:'등급 · 알가치 · 블라인드는 이 장만 다시 매김(아래 grade 칸 · 보고서 참조)'},
'12-2':{verdict:'ok',problemsFixed:[{field:'exp',span:'모서리를 만듭니다(단정)',result:'"~모서리를 만드는 것으로 보았습니다"로 연구진 설명으로 낮춤 — 재료의 가설 표현과 맞음'}],newFlaws:[],untouched:'질문 · 힌트 그대로',note:'경미: "연구진은"이 두 문장 연이어 — 말투만, fix 아님'}}};
fs.writeFileSync('../v123-videocards.json',JSON.stringify(v,null,1));
