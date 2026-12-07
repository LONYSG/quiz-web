import pg from 'pg';const c=new pg.Client({connectionString:'postgresql://quiz:quizlocal@localhost:5434/quizweb_dev'});await c.connect();
console.log((await c.query("select column_name,data_type from information_schema.columns where table_name='questions' order by ordinal_position")).rows.map(x=>x.column_name+':'+x.data_type).join(' | '));
console.log((await c.query("select difficulty, count(*) from questions where is_active group by 1 order by 1")).rows);
await c.end();
