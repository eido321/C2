// Compare whole bodies, including tables and upcasting, with the project's handbook text.
import {currentSpelling} from './spell-prose.mjs';
import fs from 'node:fs';
const file='src/data/spellListPhb2024.json';
const spells=JSON.parse(fs.readFileSync(file,'utf8'));
const normalize=s=>s.replaceAll("'",'’').replace(/\s+/g,' ').trim();
const decorative=s=>/^Spells \([A-Z]\) ↑$|^[A-Z ’.,!?()-]{4,}$/.test(s.trim());
const lines=fs.readFileSync('docs/rules_copypaste.md','utf8').split(/\r?\n/).map(normalize)
  .filter(s=>!/^9\/11\/24,|^https:\/\/www.dndbeyond.com|^ARTIST:/.test(s)&&!decorative(s));
const ordered=spells.map(spell=>({spell,start:lines.findIndex((s,i)=>s===normalize(spell.name)&&/^(Level [1-9] |\w+ Cantrip)/.test(lines[i+1]))})).sort((a,b)=>a.start-b.start);
const failures=[];
let cleaned=0;
for(const [i,{spell,start}] of ordered.entries()){
  const end=ordered[i+1]?.start??lines.findIndex((s,j)=>j>start&&s.startsWith('Appendix A:'));
  const duration=lines.findIndex((s,j)=>j>start&&s.startsWith('Duration:'));
  const body=normalize(currentSpelling(spell.name,lines.slice(duration+1,end).join(' ')));
  if(process.argv.includes('--clean')){
    const next=currentSpelling(spell.name,spell.description);
    if(next!==spell.description)cleaned++;
    spell.description=next;
  }
  if(start<0||duration<0||!body||body!==normalize(spell.description))failures.push(spell.name);
}
console.log({records:ordered.length,cleaned,failures});
if(failures.length||ordered.length!==391)process.exitCode=1;
else if(cleaned)fs.writeFileSync(file,JSON.stringify(spells,null,2)+'\n');
