import {R,D,load} from './lib.mjs';
const {all}=load();const by=new Map(all.map(o=>[o.x.key,o]));
for(const k of process.argv.slice(2)){const {x,it}=by.get(k);console.log(`## ${k} ${x.answer} [${(x.also||[]).join('/')}]\nQ ${x.question}\nH ${x.hint}\nE ${x.explanation}`);for(const [n,s] of [['core',it.core],...(it.story||[]).map((s,i)=>['s'+(i+1),s]),['hi',it.hintIdea]]){if(s)console.log(` ${n}${s.legend?' {legend}':''}: ${s.text}\n    Q: ${s.quote} <${s.url.slice(0,90)}>`)}if(it.care)console.log(' care:',it.care)}
