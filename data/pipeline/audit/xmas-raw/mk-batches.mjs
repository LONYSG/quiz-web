import fs from 'node:fs';
const d='data/pipeline/audit/xmas-raw/';
const groups=JSON.parse(process.argv[2]);
const tpl=fs.readFileSync(d+'write-brief.md','utf8');
for(const [name,nums] of Object.entries(groups)){
  const items=nums.flatMap(n=>JSON.parse(fs.readFileSync(`${d}mat/새재료-${n}.json`,'utf8')).items);
  fs.writeFileSync(`${d}in-${name}.json`,JSON.stringify({items},null,1));
  fs.writeFileSync(`${d}write-${name}.md`,tpl.replace('{INPUT}',`\`${d}in-${name}.json\``).replace('{OUTPUT}',`\`${d}cards-${name}.json\``));
  console.log(name,items.length);
}
