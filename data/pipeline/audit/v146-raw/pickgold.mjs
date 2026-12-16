import {CH} from "./cfg.mjs";
import fs from 'node:fs';
const by=JSON.parse(fs.readFileSync('data/pipeline/audit/v146-raw/gold-pool.json','utf8'));
const out=[];
for(const g of [1,2,3,4,5]){const pool=by[g].filter(x=>x.score_version==='v117'&&x.explanation.length>25&&x.general_hint.length>5);
 // 결정적으로 고르기: id 순서 기준 간격
 const USED=new Set([9430,9059,6699,3665,5331,2481,2166,5428,1920,5090,9069,9496,6763,4035,2743,5440,2383,5528,1853,6256,1772,5606,2392,5672,2647,5394,4044,6270,9137,9544,1660,6305,2263,5308,2597,5396,3472,5906,9086,9545,1879,6203,2275,5498,2661,5454,4041,6612,9113,9455,1848,6254,2288,5596,2689,5423,4042,7219,9082,9438,1827,6219,2338,5682,2592,5379,3798,5892,9141,9465,1679,6233,2256,5594,2567,5390,3673,5967,9110,9472,1683,5760,2326,5621,2624,5417,3873,5907,9105,9488,1682,6152,2289,5491,2722,5438,3862,5982,9088,9486,1702,6139,2248,5525,2699,5455,3523,6480,9112,9485,1705,6024,2309,5486,2711,5437,3984,5985,9094,9479,1676,5921,2234,5467,2627,5435,3473,6127,9092,9459,1705,6024,2309,5486,2711,5437,3984,5985,9094,9479,1713,6024,2309,5476,2708,5437,3984,6042,9103,9483,1702,6139,2248,5525,2699,5455,3523,6480,9112,9485,1592,3731,2211,5402,2509,5106,3678,6063,9068,9425,1676,5921,2234,5467,2627,5435,3473,6127,9092,9459]);pool.sort((a,b)=>a.id-b.id);for(let i=pool.length-1;i>=0;i--)if(USED.has(+pool[i].id))pool.splice(i,1);const step=Math.floor(pool.length/3);
 for(const k of [1,2]){const x=pool[k*step+11];out.push({grade:g,id:x.id,q:x.question_text,a:x.display_answer,hint:x.general_hint,exp:x.explanation})}}
fs.writeFileSync('data/pipeline/audit/v146-raw/gold.json',JSON.stringify(out,null,1));
for(const x of out)console.log(x.grade,x.id,x.q.slice(0,50),'|',x.a);
