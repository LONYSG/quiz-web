import pg from 'pg';
for (const db of ['quizweb','quizweb_dev']) {
 try { const c=new pg.Client({connectionString:`postgresql://quiz:quizlocal@localhost:5434/${db}`}); await c.connect();
 const r=await c.query("select count(*) n, count(*) filter (where is_active) a from questions"); console.log(db,r.rows[0]);
 const cols=await c.query("select column_name from information_schema.columns where table_name='questions' and (column_name ilike '%grade%' or column_name ilike '%diff%' or column_name ilike '%tag%')"); console.log(cols.rows.map(x=>x.column_name).join(','));
 await c.end(); } catch(e){ console.log(db,'FAIL',e.message) } }
