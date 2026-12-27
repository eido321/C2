import React, {useState} from 'react';
import { createPortal } from 'react-dom';
import type { Character } from '@/types';
import { DND_CLASSES } from '@/config/constants';
import { castingAbility, capacity, dicePools, tracks, unmet, rest } from '@/lib/classes';
import { useDialog } from '@/lib/useDialog';
import { formatBonus, getModifier, getProficiencyBonus } from '@/lib/utils';

type Props = { character:Character; onUpdate:(next:Character)=>void };
const action = 'rounded-lg border border-border bg-surface px-3 py-2 text-sm font-semibold hover:border-accent disabled:opacity-50';

export function ChooseClass({character:c, choose, close}:{character:Character;choose:(name:string)=>void;close:()=>void}) {
  const dialog = useDialog(close);
  const list = tracks(c);
  return createPortal(<div {...dialog} aria-label="Choose class" className="fixed inset-0 z-[300] grid place-items-center p-4 bg-black/70">
    <section className="bg-surface text-ink w-full max-w-xl max-h-[94dvh] rounded-xl overflow-y-auto p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold">Level {c.level} → {c.level+1}</h2>
        <button className={action} onClick={close}>Cancel</button>
      </div>
      <p className="text-muted text-sm my-3">Advance an existing class or add a new one. A new class requires 13 in the primary abilities of every class involved.</p>
      <div className="grid sm:grid-cols-2 gap-2">
        {[...list.map(t=>t.name), ...DND_CLASSES.filter(name=>!list.some(t=>t.name===name))].map(name=>{
          const row = list.find(t=>t.name===name);
          const missing = unmet(c,name);
          return <button key={name} className={action+' text-left'} disabled={!!missing.length}
            aria-label={'Advance '+name} aria-describedby={'require-'+name} onClick={()=>choose(name)}>
            {name} {row ? row.level+' → '+(row.level+1) : '· New'}{name==='Artificer'?' (2025)':''}
            <span className="block text-xs font-normal text-muted" id={'require-'+name}>
              {missing.length ? missing.join(' · ') : row?.subclass || 'Eligible'}
            </span>
          </button>;
        })}
      </div>
    </section>
  </div>,document.body);
}

export function ClassMagic({character:c,onUpdate}:Props) {
  const rows=tracks(c);
  const pb=c.proficiencyBonus ?? getProficiencyBonus(c.level);
  return <section className="stat-card space-y-3">
    <h3 className="font-bold">Casting by class</h3>
    {rows.map(t=>{
      const cap=capacity(t);
      if(cap==null)return null;
      const ability=castingAbility(t);
      const bonus=getModifier(c.abilities[ability])+pb;
      const prepared=c.spellcasting.spells.filter(s=>(s.castingClass??c.class)===t.name && s.level>0 && s.prepared && !s.spellBudgetExempt && !s.isFree).length;
      return <div key={t.name} className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <strong>{t.name} {t.level}</strong><span>{ability.toUpperCase()} · DC {8+bonus} · Attack {formatBonus(bonus)}</span>
        <span className={cap!=null && prepared>cap?'text-red-600':''}>Prepared {prepared} / {cap}</span>
      </div>;
    })}
    {c.pactSlots && Object.entries(c.pactSlots).map(([tier,pool])=>pool.total>0 && <div key={tier} className="flex flex-wrap items-center gap-3">
      <strong>Pact Magic · Tier {tier}</strong>
      {Array.from({length:pool.total},(_,i)=><label key={i} className="text-sm">
        <input type="checkbox" checked={!!(pool.expended & (1<<i))} onChange={()=>onUpdate({...c,
          pactSlots:{...c.pactSlots,[tier]:{...pool,expended:pool.expended^(1<<i)}}})}/> Spent {i+1}
      </label>)}
    </div>)}
    <p className="text-xs text-muted">Prepare spells by class level. Higher shared slots can upcast lower-level spells. The sheet’s casting ability sets the default for manual rolls.</p>
  </section>;
}

export function RestTools({character:c,onUpdate}:Props) {
  const [message,setMessage]=useState('');
  const [previous,setPrevious]=useState<{before:Character;after:Character}|null>(null);
  function commit(next:Character,label:string) {
    setPrevious({before:c,after:next}); onUpdate(next); setMessage(label);
  }
  const dice = c.classes ? dicePools(c.classes) : {[c.hitDice.total.match(/d(6|8|10|12)$/)?.[0]??'d8']:c.level};
  return <section className="stat-card space-y-3">
    <div className="flex items-center gap-3 flex-wrap">
      <h3 className="font-bold">Rest & recovery</h3>
      <button className={action} disabled={c.hp.current<1} onClick={()=>commit(rest(c,false),'Short rest complete')}>Short rest</button>
      <button className={action} disabled={c.hp.current<1} onClick={()=>{
        if(confirm('Restore HP, Hit Dice and spell slots, clear temporary HP, reduce exhaustion by one and reset marked resources?')) commit(rest(c,true),'Long rest complete');
      }}>Long rest</button>
      {previous?.after===c && <button className={action} onClick={()=>{onUpdate(previous.before);setPrevious(null);setMessage('Recovery undone')}}>Undo recovery</button>}
    </div>
    <p className="text-sm text-muted">Short rests restore Pact Magic, one Wild Shape use and marked resources. Spend Hit Dice individually below. Both rests require at least 1 HP. Check rest timing and special recovery rules at the table.</p>
    <div className="flex flex-wrap gap-2">
      {Object.entries(dice).map(([die,n])=>{
        const left=c.classes ? n-(c.diceSpent?.[die]??0) : c.hitDice.remaining;
        return <button key={die} className={action} disabled={c.hp.current<1||left<1||c.hp.current>=c.hp.max}
          onClick={()=>{
            const roll=1+Math.floor(Math.random()*Number(die.slice(1)));
            const heal=Math.min(c.hp.max-c.hp.current,Math.max(1,roll+getModifier(c.abilities.con)));
            commit({...c,hp:{...c.hp,current:c.hp.current+heal},hitDice:{...c.hitDice,remaining:c.hitDice.remaining-1},
              diceSpent:c.classes?{...c.diceSpent,[die]:n-left+1}:undefined},'Rolled '+roll+' · Recovered '+heal+' HP');
          }}>Spend {die} · {left}/{n}</button>;
      })}
    </div>
    <div role="status" className="text-sm">{message}</div>
  </section>;
}
