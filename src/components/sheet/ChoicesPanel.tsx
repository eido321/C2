import React,{useState} from 'react';
import type {Character} from '@/types';
import {benefits,blockedChoice,capacity,changePicks,targets,warlockLevel,cantripEffects} from '@/lib/choices';
import invocations from '@/data/invocations.json';
import {spellLookup,featLookup,normalizeName} from '@/lib/reference';
import {combatInfo} from '@/lib/encounter';

const field='bg-surface text-ink border border-border p-2 rounded-lg max-w-full disabled:opacity-50';
export function ChoicesPanel({c,save}:{c:Character;save:(c:Character)=>void}){
  const [name,setName]=useState('Pact of the Blade');
  const [choice,setChoice]=useState('');
  const b=benefits(c);
  const list=c.invocations??[];
  const rule=invocations.find(i=>i.name===name)!;
  const block=blockedChoice(c,{name,choice});
  const spent=c.luckSpent??0;
  const {blocked,rage}=combatInfo(c);
  const passives=[b.alert&&'Initiative proficiency',b.ac&&'+1 AC in armor',b.speed&&'+'+b.speed+' ft. speed',
    b.concentration&&'Advantage on concentration saves',b.pact>1&&b.pact+' pact weapon attacks',
    b.has('Devil’s Sight')&&'Normal sight in darkness and dim light to 120 ft.',b.has('Witch Sight')&&'Truesight 30 ft.',
    b.has('Gift of the Depths')&&'Water breathing and swim speed equal to walking speed'].filter(Boolean);
  if(!list.length&&!capacity(c)&&!b.luck&&!passives.length)return null;
  return <section className="rounded-xl border border-border bg-surface text-ink p-4 text-sm space-y-3">
    <h3 className="font-bold">Feat and invocation effects</h3>
    {!!passives.length&&<p>{passives.join(' · ')}</p>}
    {!!b.luck&&<div>Luck points · {Math.max(0,b.luck-spent)} / {b.luck} <button className={field} disabled={spent>=b.luck}
      data-tip="Spend a point for advantage on your D20 test or disadvantage on an attack against you. A long rest restores all points."
      onClick={()=>save({...c,luckSpent:spent+1})}>Spend luck</button> <button className={field} disabled={!spent} onClick={()=>save({...c,luckSpent:spent-1})}>Refund luck</button></div>}
    {b.has('Fiendish Vigor')&&<button className={field} disabled={blocked||rage||c.hp.temp>=12}
      data-tip="Cast False Life on yourself without a slot. Keep any higher temporary HP."
      onClick={()=>save({...c,hp:{...c.hp,temp:12}})}>Fiendish Vigor · 12 temporary HP</button>}
    {(!!list.length||!!capacity(c))&&<>
      <h4 className="font-bold">Eldritch Invocations · {list.length} / {capacity(c)} · Warlock {warlockLevel(c)}</h4>
      {list.map((p,i)=>{
        const requires=list.find(v=>invocations.find(x=>x.name===v.name)?.required===p.name);
        return <div key={i} className="flex items-start justify-between gap-2">
          <details className="min-w-0"><summary className="cursor-pointer">{p.name} {p.choice} {!b.picks.includes(p)&&' · Inactive'}</summary>
            <p className="my-2 whitespace-pre-line">{invocations.find(v=>v.name===p.name)?.description}</p>
            {p.choice&&<p>{featLookup.get(normalizeName(p.choice))?.description??cantripEffects(c,p.choice).join(' · ')}</p>}
          </details>
          {requires?<small>Remove {requires.name} first</small>:<button className={field} aria-label={'Remove '+p.name+' '+p.choice}
            onClick={()=>save(changePicks(c,list.filter((_,j)=>j!==i)))}>Remove</button>}
        </div>
      })}
      <div className="flex flex-wrap gap-2 items-center">
        <select className={field} aria-label="Choose invocation" value={name} onChange={e=>{setName(e.target.value);setChoice('')}}>
          {invocations.map(x=><option key={x.name} value={x.name}>{x.name} · {x.level}+</option>)}
        </select>
        {rule.repeatable&&<select className={field} aria-label="Invocation target" value={choice} onChange={e=>setChoice(e.target.value)}>
          <option value="">Choose target</option>{targets(c,name).map(t=><option key={t}>{t}</option>)}</select>}
        <button className={field} disabled={!!block} onClick={()=>{save(changePicks(c,[...list,{name,choice}]));setChoice('')}}>Learn invocation</button>
        {block&&<span role="status">{block}</span>}
      </div>
      <p className="whitespace-pre-line leading-relaxed">{rule.description}</p>
      <small>Use this editor when gaining or replacing an invocation. Confirm untagged cantrips belong to your Warlock. Resolve additional choices and spellcasting at the table.</small>
    </>}
  </section>
}
const grants:Record<string,string>={
  'Armor of Shadows':'Mage Armor','Ascendant Step':'Levitate','Fiendish Vigor':'False Life','Gift of the Depths':'Water Breathing',
  'Mask of Many Faces':'Disguise Self','Master of Myriad Forms':'Alter Self','Misty Visions':'Silent Image','One with Shadows':'Invisibility',
  'Otherworldly Leap':'Jump','Pact of the Chain':'Find Familiar','Visions of Distant Realms':'Arcane Eye','Whispers of the Grave':'Speak with Dead'
};
export function InvocationSpells({c,save}:{c:Character;save:(c:Character)=>void}){
  const available=benefits(c).picks.filter(p=>grants[p.name]);
  if(!available.length)return null;
  const {blocked,rage}=combatInfo(c);
  return <section className="stat-card text-sm space-y-2">
    <h3 className="font-bold">Invocation spells · no slot required</h3>
    {(blocked||rage)&&<p>Spellcasting unavailable while incapacitated or raging.</p>}
    {available.map(p=>{
      const spell=spellLookup.get(normalizeName(grants[p.name]));
      return <details key={p.name}>
        <summary className="cursor-pointer">{grants[p.name]} · {p.name}</summary>
        <p className="mt-2 text-accent">{invocations.find(x=>x.name===p.name)?.description}</p>
        {p.name==='Gift of the Depths'&&<button className={field} disabled={!c.depthsSpent&&(blocked||rage)}
          onClick={()=>save({...c,depthsSpent:!c.depthsSpent})}>{c.depthsSpent?'Undo free cast':'Spend free cast'}</button>}
        <p className="my-2 font-bold">{p.name==='Pact of the Chain'?'Magic action':spell?.castingTime} · {spell?.range} {spell?.isConcentration?'· Concentration':''}</p>
        <p className="whitespace-pre-line">{spell?.description}</p>
      </details>
    })}
  </section>
}
