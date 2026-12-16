import {CH} from "./cfg.mjs";
import pg from 'pg'; import fs from 'node:fs';
const c=new pg.Client({connectionString:'postgresql://quiz:quizlocal@localhost:5434/quizweb_dev'}); await c.connect();
const prompt=fs.readFileSync('data/pipeline/audit/v028-raw/INSTRUCTIONS.md','utf8')+fs.readFileSync('data/pipeline/audit/v117-raw/judge-prompt.md','utf8');
const r=await c.query(`select q.id,q.question_text,q.display_answer,q.general_hint,q.explanation,q.difficulty_score,q.difficulty_why,q.score_version from questions q where q.is_active and q.id <= 10119 and q.explanation is not null and q.general_hint is not null and q.difficulty_why is not null and length(q.question_text) between 30 and 120 order by random() limit 4000`).catch(async e=>{console.log('ERR',e.message);return {rows:[]}});
console.log(r.rows.length);
const by={};for(const x of r.rows){if(prompt.includes(x.question_text.slice(0,15)))continue;(by[x.difficulty_score]??=[]).push(x)}
console.log(Object.fromEntries(Object.entries(by).map(([k,v])=>[k,v.length])));
fs.writeFileSync('data/pipeline/audit/v139-raw/gold-pool.json',JSON.stringify(by));
await c.end();
