import creatureNotes from '@/data/creatureNotes.json';
import itemNotes from '@/data/itemNotes.json';
const notes: Record<string,Record<string,{title:string;body:string}>> = {'magic-item':itemNotes,monster:creatureNotes};
import type {Character} from '@/types';
import itemRules from '@/data/itemRules.json';
import creatureRules from '@/data/creatureRules.json';

type Source = {page:number;title:string;body:string};
const sources: Record<string,Record<string,Source>> = {'magic-item':itemRules,monster:creatureRules};
const pdf='https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf';
function Credit(){
  return <footer className="mt-6 text-xs text-slate-300 leading-5 border-t border-white/15 pt-4">
    This work includes material from the System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards of the Coast LLC,
    available at <a className="underline" href="https://www.dndbeyond.com/srd" target="_blank" rel="noreferrer">https://www.dndbeyond.com/srd</a>.
    The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License,
    available at <a className="underline break-all" href="https://creativecommons.org/licenses/by/4.0/legalcode" target="_blank" rel="noreferrer">https://creativecommons.org/licenses/by/4.0/legalcode</a>.
    Formatting adapted for this sheet. Some titles use the corresponding handbook name.
  </footer>
}
import React, { useState } from 'react';
import spells from '@/data/spellListPhb2024.json';
import durations from '@/data/spellDuration.json';
import { SPELL_CLASS_MAP } from '@/data/spellClasses';
import feats from '@/data/phb2024FeatsFromRules.json';
import invocations from '@/data/invocations.json';
import items from '@/data/itemIndex.json';
import monsters from '@/data/creatureIndex.json';
import { categories, Kind, normalizeName, referenceUrl, spellInfo } from '@/lib/reference';

type Entry = { name:string; group:string; summary:string; body:string };
const catalog:Record<Kind,Entry[]> = {
  spell: spells.map(s => {
    const info = spellInfo[s.name];
    const group = s.level ? 'Level ' + s.level : 'Cantrip';
    const duration = (durations as Record<string,string>)[s.name];
    return {name:s.name, group, summary:[group,info.school,...SPELL_CLASS_MAP[s.name]].join(' · '),
      body:[s.castingTime,info.range,info.components,duration].join(' · ') + '\n\n' + s.description};
  }),
  feat: feats.map(f=>({name:f.name,group:f.source,summary:f.source + ' feat',body:f.description})),
  invocation: invocations.map(i=>({name:i.name, group:'Warlock ' + i.level + '+',
    summary:'Warlock ' + i.level + '+' + (i.repeatable ? ' · Repeatable' : ''),body:i.description})),
  'magic-item': items.map(([name,type,rarity,attune])=>({name:String(name),group:String(rarity),
    summary:[type,rarity,attune?'Requires attunement':'No attunement'].join(' · '),body:''})),
  monster: monsters.map(([name,cr,type,size,ac,hp])=>({name:String(name),group:'CR '+cr,
    summary:['CR '+cr,size,type,'AC '+ac,'HP '+hp].join(' · '),body:''})),
};
for (const list of Object.values(catalog)) list.sort((a,b)=>a.name.localeCompare(b.name));

export default function RulesLibrary({character,save}:{character?:Character;save:(c:Character)=>void}){
  const [kind,setKind]=useState<Kind>('spell');
  const [query,setQuery]=useState('');
  const [group,setGroup]=useState('');
  const [selected,setSelected]=useState('');
  const [local,setLocal]=useState(false);
  const list=catalog[kind].filter(x=>!local||!sources[kind]||sources[kind][x.name]);
  const groups=[...new Set<string>(list.map(x=>x.group))].sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));
  const matches=list.filter(x=>(!group||group===x.group)&&normalizeName(x.name+' '+x.summary).includes(normalizeName(query)));
  const current=matches.find(x=>x.name===selected)??matches[0];
  const source=sources[kind]?.[current?.name];
  const summary=notes[kind]?.[current?.name];
  return <div className="bg-slate-950 text-slate-100 flex flex-col flex-1 min-h-0 min-w-0 overflow-hidden">
    <div className="px-4 py-3 border-b border-white/15 space-y-3">
      <div className="flex gap-1 flex-wrap">
        {(Object.keys(categories) as Kind[]).map(k=><button key={k} aria-pressed={k===kind}
          onClick={()=>{setKind(k);setLocal(false);setQuery('');setGroup('');setSelected('')}}
          className={'rounded-lg px-3 py-2 text-sm font-bold '+(k===kind?'bg-teal-300 text-slate-950':'hover:bg-white/10')}>{categories[k]}</button>)}
      </div>
      <div className="flex gap-2">
        <input type="search" aria-label="Search library" placeholder="Search by name or tags" value={query}
          onChange={e=>{setQuery(e.target.value);setSelected('')}} className="min-w-0 flex-1 bg-slate-800 rounded-lg px-3 py-2 text-white"/>
        <select aria-label="Filter library" value={group} onChange={e=>{setGroup(e.target.value);setSelected('')}}
          className="min-w-0 w-[42%] md:w-56 bg-slate-800 rounded-lg px-2 text-white">
          <option value="">All groups</option>{groups.map(g=><option key={g}>{g}</option>)}
        </select>
      </div>
      <div className="text-xs flex justify-between text-slate-300"><span>{matches.length} results</span>
        {sources[kind]&&<label><input type="checkbox" checked={local} onChange={e=>{setLocal(e.target.checked);setGroup('')}}/> Full text only</label>}
        <a className="underline" href={referenceUrl(kind)} target="_blank" rel="noreferrer">AideDD index ↗</a></div>
    </div>
    {current ? <div className="flex flex-col md:flex-row flex-1 min-h-0">
      <div key={kind+query+group} className="h-[30%] md:h-full md:w-80 overflow-y-auto border-white/15 border-b md:border-r">
        {matches.map(x=><button key={x.name} aria-pressed={current===x} onClick={()=>setSelected(x.name)}
          className={'block w-full text-left py-2.5 px-4 text-sm '+(current===x?'bg-teal-900 text-teal-100 font-bold':'hover:bg-slate-800')}>{x.name}</button>)}
      </div>
      <article key={'article-'+kind+current.name} tabIndex={0} className="overflow-y-auto flex-1 min-w-0 break-words bg-slate-900 p-5 md:p-9">
        <div className="max-w-3xl mx-auto">
          <h2 className="font-bold text-2xl">{current.name}</h2>
          <p className="my-3 text-teal-200">{current.summary}</p>
          <a className="underline text-sm" target="_blank" rel="noreferrer" href={referenceUrl(kind,current.name)}>
            {current.body||source?'Compare on AideDD':'View on AideDD'} ↗</a>
          {kind==='magic-item'&&(source||summary)&&character&&<div className="my-4">
            {character.specialInventoryItems?.some(i=>i.name===current.name)?<span role="status">In inventory · {character.name}</span>:
            <button className="rounded-lg px-3 py-2 text-slate-950 bg-teal-300 font-bold" data-tip="Copy this description into special items. Configure modifiers after equipping or attuning."
              onClick={()=>save({...character,specialInventoryItems:[...character.specialInventoryItems??[],{
                id:crypto.randomUUID(),name:current.name,imageUrl:'',
                description:!source?'Effect summary · '+summary.body+'\n'+referenceUrl(kind,current.name):source.body+'\n\nSRD p. '+source.page+' · '+source.title+' (formatting adapted)\nThis work includes material from the System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.'
              }]})}>Add to inventory · {character.name}</button>}
          </div>}
          {summary ? <>
            <p className="mt-4 text-amber-200 text-sm">{kind==='monster'?'Condensed stats · Some effects and triggers are unavailable. A dash means an unverified save.':'Effect summary · Check the source for restrictions and tables.'}</p>
            <div className="mt-4 leading-relaxed">{summary.body.split('\n').map((line,i)=>
              /^(Traits|Actions|Reactions|Bonus Actions|Legendary Actions)$/i.test(line)
                ? <h3 key={i} className="mt-4 text-teal-200 font-bold">{line}</h3>
                : <div key={i} className={/^(Str|Dex|Con|Int|Wis|Cha) \d/.test(line)?'font-mono text-sm bg-slate-800 px-2':''}>{line}</div>)}
            </div>
          </> : source ? <>
            <a className="ml-4 underline text-sm" href={pdf+'#page='+source.page} target="_blank" rel="noreferrer">SRD p. {source.page} ↗</a>
            {source.title!==current.name&&<p className="mt-3">SRD title · {source.title}</p>}
            <div className="mt-4 text-sm sm:text-base leading-relaxed">
              {source.body.split('\n').map((line,i)=>/^(Traits|Actions|Reactions|Bonus Actions|Legendary Actions)$/.test(line)
                ? <h3 className="font-bold text-teal-200 mt-4" key={i}>{line}</h3>
                : <div key={i} className={/^(Str |Int |MOD )/.test(line)?'font-mono text-xs sm:text-base bg-slate-800 py-1':''}>{line}</div>)}
            </div>
            <Credit/>
          </> : sources[kind]&&<p className="mt-4 text-slate-300">Index only. No verified 2024 description available from the linked source.</p>}
          {current.body && <><p className="mt-5 text-xs text-slate-400">2024 Player’s Handbook · Local reference</p>
            <p className="mt-3 whitespace-pre-line leading-7">{current.body}</p></>}
        </div>
      </article>
    </div> : <p className="p-5">No matches. Try another name or clear the filter.</p>}
  </div>
}
