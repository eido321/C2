import fs from 'node:fs';
const read=n=>JSON.parse(fs.readFileSync('src/data/'+n+'.json','utf8'));
const norm=s=>s.replaceAll('’',"'").replace('Mask of the Many Faces','Mask of Many Faces').trim();
const names=read('invocationIndex');
const rules=fs.readFileSync('docs/rules_copypaste.md','utf8').split(/\r?\n/).map(s=>s.trim());
const first=rules.indexOf('Eldritch Invocation Options');
const last=rules.indexOf('Warlock Spell List',first);
const rows=rules.slice(first+2,last).filter(x=>x&&!/^(ARTIST:|9\/11\/24,|https:\/\/)/.test(x));
const offsets=names.map(name=>rows.findIndex(line=>norm(line)===norm(name)));
const data=names.map((name,i)=>{
  const j=offsets[i],k=offsets[i+1]??rows.length;
  if(j<0||k<=j)throw Error(name+' needs review');
  const desc=rows.slice(j+1,k).join('\n');
  const req=desc.split('\n')[0].startsWith('Prerequisite:')?desc.split('\n')[0]:'';
  return {name:rows[j],description:desc,level:Number(req.match(/Level (\d+)/)?.[1]??1),required:req.match(/Warlock, (.+) Invocation/)?.[1]??'',repeatable:desc.includes('Repeatable.')};
});
const file='src/data/invocations.json';
if(process.argv.includes('--write'))fs.writeFileSync(file,JSON.stringify(data,null,2)+'\n');
if(JSON.stringify(read('invocations'))!==JSON.stringify(data))throw Error('Invocation data out of date');
const feats=read('phb2024FeatsFromRules');
const indexes={featIndex:75,invocationIndex:28,itemIndex:350,creatureIndex:498};
for(const [name,count] of Object.entries(indexes)){
 const entries=read(name);
 if(entries.length!==count||new Set(entries.map(e=>typeof e==='string'?e:e[0])).size!==count)throw Error(name);
}
for(const [name,group,repeat] of read('featIndex')){
 const found=feats.filter(x=>x.name===name||x.name.startsWith(name+' ('));
 if(!found.length||found.some(x=>x.description.includes('Repeatable.')!==repeat||!x.description||/until until/.test(x.description)))throw Error(name);
}
console.log('Index checks passed',indexes);

// Preserve multiline triggers and material requirements in the user's own PHB extract.
const spells=read('spellListPhb2024');
const details={};
const clean=rules.filter(x=>x&&!/^(ARTIST:|9\/11\/24,|https:\/\/)/.test(x)).map(x=>x.replace(/^Component:/,'Components:').replaceAll("'",'’'));
for(const s of spells){
 const i=clean.findIndex((line,j)=>line===s.name&&/^(Level [1-9] |\w+ Cantrip)/.test(clean[j+1]));
 if(i<0)throw Error(s.name);
 const meta=clean.slice(i+1,i+13).join(' ');
 const parts=meta.match(/Casting Time: (.*?) Range: (.*?) Components: (.*?) Duration: /);
 if(!parts)throw Error('Check '+s.name);
 const [,time,range,components]=parts;
 const normalized=t=>t.toLowerCase().replace(/^1 (action|bonus action|reaction)/,'$1');
 if(normalized(time)!==normalized(s.castingTime)){
   if(!normalized(time).startsWith(normalized(s.castingTime)))throw Error(s.name+' casting time: '+time+' / '+s.castingTime);
   s.castingTime=time;
 }
 details[s.name]={school:s.school,components,range};
}
if(process.argv.includes('--write')){
 fs.writeFileSync('src/data/spellDetails.json',JSON.stringify(details,null,2)+'\n');
 fs.writeFileSync('src/data/spellListPhb2024.json',JSON.stringify(spells,null,2)+'\n');
}
if(JSON.stringify(read('spellDetails'))!==JSON.stringify(details)||JSON.stringify(read('spellListPhb2024'))!==JSON.stringify(spells))throw Error('Spell metadata needs regeneration');
console.log('Spell details verified',Object.keys(details).length);

// Compare the full body, including prerequisites, up to the next heading.
const strip=s=>s.toLowerCase().replace(/[^a-z0-9+]/g,'');
const section=rules.slice(rules.indexOf('Origin Feats ↑'),rules.indexOf('Chapter 6: Equipment ↑')).filter(x=>! /^(ARTIST:|9\/11\/24,|https:\/\/)/.test(x));
const headers=new Set(feats.map(f=>f.name.split(' (')[0]));
for(const f of feats){
 const i=section.indexOf(f.name.split(' (')[0]);
 const next=section.findIndex((x,j)=>j>i&&(headers.has(x)||x.endsWith('Feats ↑')));
 const expected=section.slice(i+1,next<0?undefined:next).join(' ').replace('until until','until');
 const body=strip(expected.replace(/^(Origin|Fighting Style|General|Epic Boon) Feat /,''));
 if(i<0||strip(f.description)!==body)throw Error(f.name+' body differs from the handbook');
}
console.log('Handbook feat descriptions verified',feats.length);
