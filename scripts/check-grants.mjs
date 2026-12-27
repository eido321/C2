import fs from 'node:fs';
const read=n=>JSON.parse(fs.readFileSync('src/data/'+n+'.json','utf8'));
const spells=read('spellListPhb2024');
const grants={};
for(const f of [...read('phb2024SubclassFeaturesFromRules'),...read('phb2024NatureDomainSubclassFeatures')]){
  if(f.acquiredAtLevel!==3||!f.name.endsWith('Spells')||f.subclass==='Circle of the Land')continue;
  const rows=f.description.replaceAll("'",'’').split('\n');
  for(let i=0;i<rows.length;i++){
    const match=rows[i].match(/^(3|5|7|9|13|17) (.+)/);
    if(!match)continue;
    const [,level,start]=match;
    const out=grants[f.subclass]??={};
    if(out[level])break;
    let str=start;
    const valid=()=>str.split(', ').every(n=>spells.some(s=>s.name===n));
    for(let k=1;k<=4&&!valid()&&rows[i+k]&&!/^\d+ /.test(rows[i+k]);k++)str+=' '+rows[i+k];
    if(!valid()){ console.log('unresolved',f.subclass,level,str.slice(0,95));continue }
    out[level]=str.split(', ');
  }
}
console.log(Object.keys(grants).length,Object.values(grants).flatMap(x=>Object.values(x).flat()).length);
if(process.argv.includes('--write'))fs.writeFileSync('src/data/subclassGrants.json',JSON.stringify(grants,null,2)+'\n');
