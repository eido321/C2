// Compare structured spell metadata with the project's existing PHB extract.
// Do not copy prose. Emit only short mechanical duration values.
import {currentSchool} from './spell-prose.mjs';
import fs from 'node:fs';
const data=JSON.parse(fs.readFileSync('src/data/spellListPhb2024.json','utf8'));
const lines=fs.readFileSync('docs/rules_copypaste.md','utf8').split(/\r?\n/).map(s=>s.trim().replace(/^Component:/,'Components:').replace('up to1 minute','up to 1 minute').replace('Concentration up to','Concentration, up to').replaceAll("'",'’'));
const duration={}, unresolved=[], differences=[];
const normalize=s=>s.toLowerCase().replace(/feet|foot/g,'ft').replace(/^1 | or ritual|\.$/g,'').split(',')[0].split(' (')[0];
for(const row of data){
  const i=lines.findIndex((l,i)=>l===row.name && /^(Level [1-9] |\w+ Cantrip)/.test(lines[i+1]));
  if(i<0){unresolved.push(row.name);continue}
  const section=lines.slice(i+1,i+11);
  const field=key=>section.find(l=>l.startsWith(key+': '))?.slice(key.length+2);
  const d=field('Duration'), c=field('Casting Time'), r=field('Range'), comp=field('Components');
  if(!d||!c||!r||!comp){unresolved.push(row.name);continue}
  if(d.length<85)duration[row.name]=d;
  const checks={level:[row.level,Number(section[0].match(/Level (\d)/)?.[1]??0)],
    school:[row.school,currentSchool(row.name,section[0].replace(/^Level \d /,'').split(' ')[0])],
    casting:[normalize(row.castingTime),normalize(c)], range:[normalize(row.range),normalize(r)],
    concentration:[row.isConcentration,d.includes('Concentration')],ritual:[row.isRitual,c.includes('Ritual')],
    components:[Object.keys(row.components).filter(k=>row.components[k]&&k.length===1).join('').toUpperCase(),comp.split(' (')[0].replaceAll(', ','')]};
  for(const [key,[a,b]] of Object.entries(checks))if(a!==b)differences.push([row.name,key,a,b]);
}
console.log('records',data.length,'matched headings',Object.keys(duration).length,'unresolved',unresolved,'differences',differences);
if(process.argv.includes('--durations'))fs.writeFileSync('src/data/spellDuration.json',JSON.stringify(duration,null,2)+'\n');
