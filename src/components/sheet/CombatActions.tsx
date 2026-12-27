import {useState} from 'react';
import type {Character} from '@/types';
import {cast,combatSpells,spellsAvailable,shapes,transform,maneuvers} from '@/lib/combatActions';
import {getModifier} from '@/lib/utils';
import {combatInfo} from '@/lib/encounter';

const ctrl='max-w-full rounded-lg border border-border bg-surface px-3 py-2 font-semibold disabled:opacity-50';
export function CombatActions({c,commit}:{c:Character;commit:(next:Character)=>void}){
 const [id,select]=useState('');
 const spells=combatSpells(c);
 const spell=spells.find(s=>s.id===id)??spells[0];
 const pools=spell?spellsAvailable(c,spell):[];
 const {e,has,level,blocked}=combatInfo(c);
 const beasts=level('Druid')?shapes(c):[];
 const beast=beasts.find(b=>b.id===e.beast);
 const actions=maneuvers(c);
 return <div className="space-y-2">
   {spell&&<div className="flex flex-wrap gap-2 items-center">
     <select aria-label="Combat spell" className={ctrl} value={spell.id} onChange={ev=>select(ev.target.value)}>
       {spells.map(s=><option key={s.id} value={s.id}>{s.name} · {s.level||'Cantrip'}</option>)}
     </select>
     {pools.map(o=><button key={o.label} className={ctrl} data-tip={spell.castingTime+' · Track the action, resource and concentration. Resolve targets, rolls and damage at the table.'} onClick={()=>commit(cast(c,spell,o.pool,o.tier))}>Cast · {o.label}</button>)}
     {!pools.length&&<span>Check available actions, form and slots. Only one spell slot can be used to cast a spell per turn.</span>}
   </div>}
   {e.concentrating&&e.focus&&<p>Concentrating on {e.focus}</p>}
   {e.sacredEnd&&<p>Sacred Weapon · +{Math.max(1,getModifier(c.abilities.cha))} to hit with the chosen weapon</p>}
   {e.innateEnd&&<p>Innate Sorcery · +1 save DC and spell attack advantage</p>}
   <div className="flex flex-wrap gap-2">
     {actions.map(a=><button key={a.label} className={ctrl} data-tip={a.tip} onClick={()=>commit(a.next)}>{a.label}</button>)}
     {beasts.map(b=><button className={ctrl} key={b.id} disabled={transform(c,b.id)===c} data-tip="Use a bonus action and one Wild Shape. Keep the higher temporary HP total." onClick={()=>commit(transform(c,b.id))}>Shape · {b.name}</button>)}
     {e.beast&&<button disabled={blocked||e.bonus} className={ctrl} data-tip="Spend a bonus action to end Wild Shape." onClick={()=>commit({...c,encounter:{...e,beast:undefined,bonus:true,notice:'Wild Shape ended.'}})}>End Wild Shape</button>}
   </div>
   {beast&&<p>{beast.name} · AC {Math.max(beast.ac,has('Circle of the Moon')?13+getModifier(c.abilities.wis):0)} · {beast.actions}</p>}
 </div>
}