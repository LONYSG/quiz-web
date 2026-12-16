import pg from 'pg'; import fs from 'node:fs';
const live=JSON.parse(fs.readFileSync('data/pipeline/audit/v147-raw/live-answers.json','utf8').replace(/^﻿/,''));
const want=process.argv.slice(2).map(String);
const c=new pg.Client({connectionString:'postgresql://quiz:quizlocal@localhost:5434/quizweb_dev'});await c.connect();
for(const id of want){const lr=live.rows.filter(r=>String(r[0])===id).map(r=>r[1]+(r[2]?'*':'')).join(' / ');
 const r=(await c.query('select id,question_text,display_answer from questions where id=$1',[+id])).rows[0];
 console.log('#'+id,'LIVE답:',lr,'| DEV:',r?`${r.display_answer} :: ${r.question_text.slice(0,110)}`:'(없음)');}
await c.end();
