import fs from 'node:fs';
const BC={n13146:'miss',n13149:'miss',n13164:'miss',n13165:'miss',n13166:'near',n13169:'near',n13290:'near',n13306:'miss',n13307:'miss',n13308:'miss',n13309:'near',n13310:'miss',
n13325:'same',n13344:'same',n13364:'same',n13369:'same',n13384:'near',n13388:'same',n13407:'near',n13408:'wide',n13427:'near',n13428:'same',n13429:'near',n13443:'same',n13445:'same',
n13489:'same',n13501:'wide',n13502:'near',n13504:'miss',n13508:'same',n13543:'same',n13566:'same',n13567:'miss',n13583:'same',n13587:'same',n13606:'same',n13621:'same',n13625:'same'};
const ADD={n13325:['탈리 막대'],n13344:['미흐랍'],n13364:['데브쉬르메'],n13369:['킬 수병 봉기'],n13388:['캘리그램'],n13428:['클레르 리뉴'],n13443:['아크투루스'],n13445:['바이어 표기법'],
n13489:['그라운드'],n13508:['스키 산악 경주'],n13543:['SOFAR 층'],n13566:['룬데훈드'],n13583:['사바테'],n13587:['얄르 귀레슈','기름 레슬링'],n13606:['커머션 코디스'],n13621:['레크'],n13625:['토포르']};
fs.writeFileSync('blindclass.json',JSON.stringify({BC,ADD},null,1));
