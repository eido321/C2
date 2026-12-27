import {useState} from 'react';
import type {Character} from '@/types';
import {tracks} from '@/lib/classes';
import {wardDamage,attacks,recoverLandSlots,syncBenefits,tempBenefit,upgradeArtificer,useLandMagic} from '@/lib/conditional';
import {ward,loreOptions} from '@/lib/grants';
import {itemLimits} from '@/data/artificer';
import {getModifier} from '@/lib/utils';

const control='rounded-lg border border-border bg-surface text-ink px-3 py-2 disabled:opacity-50';
export function ConditionalFeatures({c,save}:{c:Character;save:(next:Character)=>void}){
  const [tiers,setTiers]=useState('');
  const rows=tracks(c);
  const count=attacks(rows);
  const recovery=recoverLandSlots(c,tiers.trim().split(/[ ,]+/).map(Number));
  const plans=c.itemPlans??[];
  const [plan,setPlan]=useState('');
  const [rage,setRage]=useState(false);
  const [reckless,setReckless]=useState(false);
  const [slot,setSlot]=useState(1);
  const [die,setDie]=useState(1);
  const [distance,setDistance]=useState(5);
  const [damage,setDamage]=useState(1);
  const [injured,setInjured]=useState(false);
  const choices=c.subclassSelections??{};
  const pick=(key:string,label:string,options:string[])=><label className="block">{label} <select className={control} value={choices[key]??''} onChange={e=>save(syncBenefits({...c,subclassSelections:{...choices,[key]:e.target.value}}))}>
    <option value="">Choose</option>{options.map(o=><option key={o}>{o}</option>)}</select></label>;
  const elements=['Acid','Cold','Fire','Lightning','Poison'];
  const triggers=rows.map(({name,level:n,subclass:s})=>{
    const temp=tempBenefit(c,s==='Armorer'?'Guardian':'Fiend Patron');
    const limits=itemLimits(n,s);
    const int=getModifier(c.abilities.int);
    if(name==='Artificer')return <div key={name} className="space-y-2">
      <strong>Artificer · 2025</strong>
      {!(c.classFeatures??[]).some(f=>f.name==='Tinker’s Magic')&&<button className={control} onClick={()=>{if(confirm('Replace Artificer and specialist features, including custom edits under these sources, with 2025 entries? Export a backup first.'))save(upgradeArtificer(c))}}>Update legacy Artificer features</button>}
      <div><label>Attuned items <input type="number" min={0} max={limits.attunement} className={control} value={c.attunedItems??0} onChange={e=>save(syncBenefits({...c,attunedItems:Math.max(0,Math.min(limits.attunement,Math.trunc(+e.target.value)))}))}/> / {limits.attunement}</label></div>
      {n>=2&&<>
        <p>Plans {plans.length}/{limits.plans} · Replicas {plans.filter(p=>p.active).length}/{limits.items}. {limits.armor?'Reserve the extra plan and replica for armor.':''}</p>
        <div className="flex flex-wrap gap-2"><input className={control+' min-w-0'} placeholder="Magic item plan" value={plan} onChange={e=>setPlan(e.target.value)}/>
        <button className={control} disabled={!plan.trim()||plans.length>=limits.plans||plans.some(p=>p.name.toLowerCase()===plan.trim().toLowerCase())} onClick={()=>{save({...c,itemPlans:[...plans,{name:plan.trim(),active:false}]});setPlan('')}}>Learn plan</button></div>
        {plans.map((p,i)=><div key={i} className="flex gap-3 items-center"><label><input type="checkbox" disabled={!p.active&&plans.filter(p=>p.active).length>=limits.items} checked={p.active} onChange={()=>save({...c,itemPlans:plans.map((v,j)=>j===i?{...p,active:!p.active}:v)})}/> {p.name}</label><button className={control} disabled={p.active} onClick={()=>save({...c,itemPlans:plans.filter((_,j)=>j!==i)})}>Forget</button></div>)}
      </>}
      {n>=3&&s==='Armorer'&&<>
        <label>Armor model after rest <select className={control} value={c.armorModel??''} onChange={e=>save({...c,armorModel:e.target.value as Character['armorModel']})}><option value="">Choose model</option><option>Guardian</option><option>Infiltrator</option><option>Dreadnaught</option></select></label>
        {c.armorModel==='Guardian'&&<button className={control} disabled={temp===c} onClick={()=>save(temp)}>Defensive Field · {n} temporary HP while Bloodied in armor</button>}
        {c.armorModel==='Infiltrator'&&<p>Powered Steps adds 5 ft while armored.</p>}
        {c.armorModel==='Dreadnaught'&&<p>Giant Stature · +5 ft reach while active.</p>}
      </>}
      {s==='Battle Smith'&&n>=3&&<p>Steel Defender · {5+n*5} HP {n>=9?'· Arcane Jolt '+(n>=15?4:2)+'d6':''}</p>}
      {s==='Cartographer'&&n>=5&&<p>Guided Precision · {int} bonus to one qualifying damage roll per turn</p>}
    </div>;
    if(n<3)return null;
    const wardMax=Math.max(0,2*n+int);
    const resistance=pick('fiend','Fiendish Resilience after rest',[...elements,'Bludgeoning','Necrotic','Piercing','Psychic','Radiant','Slashing','Thunder']);
    switch(s){
      case 'Circle of the Stars':return <div key={s}>{pick('map','Star Map',['Held','Stowed'])}{choices.map==='Held'&&<p>Guidance and Guiding Bolt are prepared.</p>}</div>;
      case 'College of Lore':{
        if(n<6)return null;
        const options=loreOptions(n).map(spell=>spell.name);
        return <div key={s}>{pick('lore1','Magical Discoveries · first',options.filter(v=>v!==choices.lore2))}
        {pick('lore2','Magical Discoveries · second',options.filter(v=>v!==choices.lore1))}
        <p>Replace one discovery when gaining a Bard level.</p></div>;
      }
      case 'Abjurer':return <div key={s} className="space-y-2">
        <p>Arcane Ward · {c.arcaneWard??'Inactive'} / {wardMax} HP</p>
        <label>Abjuration slot already spent <input className={control+' w-20'} type="number" min="1" max="9" value={slot} onChange={e=>setSlot(Math.max(1,Math.min(9,Math.trunc(+e.target.value))))}/></label>
        <button className={control} disabled={c.arcaneWard===wardMax} onClick={()=>save({...c,arcaneWard:c.arcaneWard==null?wardMax:Math.min(wardMax,c.arcaneWard+2*slot)})}>{c.arcaneWard==null?'Create ward':'Recharge ward'}</button>
        <div><label>Damage after defenses <input className={control+' w-24'} type="number" min="1" value={damage} onChange={e=>setDamage(+e.target.value)}/></label>
        <button className={control} disabled={wardDamage(c,damage)===c} onClick={()=>save(wardDamage(c,damage))}>Apply to ward and HP</button></div>
      </div>;
      case 'Draconic Sorcery':return n<6?null:<div key={s}>{pick('element','Elemental Affinity',elements)}{choices.element&&<p>{choices.element} resistance · add {getModifier(c.abilities.cha)} to one matching spell damage roll</p>}</div>;
      case 'Hunter':return <div key={s}>{pick('prey','Hunter’s Prey after rest',['Colossus Slayer','Horde Breaker'])}
        {choices.prey==='Colossus Slayer'&&<label><input type="checkbox" checked={injured} onChange={e=>setInjured(e.target.checked)}/> Target below maximum HP {injured&&'· +1d8 on a weapon hit once per turn'}</label>}
        {choices.prey==='Horde Breaker'&&<p>One extra weapon attack per turn against a different unhit target within 5 ft of the first and in range.</p>}
        {n>=7&&pick('tactics','Defensive Tactics after rest',['Escape the Horde','Multiattack Defense'])}
        {n>=7&&choices.tactics&&<p>{choices.tactics==='Escape the Horde'?'Opportunity attacks against you have disadvantage.':'After a hit, that attacker has disadvantage against you for the rest of this turn.'}</p>}</div>;
      case 'Path of the Wild Heart':return n>=6?<div key={s}>{pick('aspect','Aspect after long rest',['Owl','Panther','Salmon'])}{choices.aspect&&<p>{choices.aspect==='Owl'?'Add 60 ft darkvision':choices.aspect==='Panther'?'Climb speed equals speed':'Swim speed equals speed'}</p>}</div>:null;
      case 'Assassin':return <div key={s}><label><input type="checkbox" checked={injured} onChange={e=>setInjured(e.target.checked)}/> First round of combat</label>{injured&&<p>Sneak Attack deals +{n} damage. Advantage against targets yet to act.</p>}</div>;
      case 'Path of the World Tree':return <button key={s} className={control} disabled={c.hp.temp>=n} onClick={()=>save({...c,hp:{...c.hp,temp:n}})}>Rage activated · gain {n} temporary HP</button>;
      case 'Circle of the Land':return <div key={s} className="space-y-2">
        <label>Land after long rest <select className={control} value={c.land??''} onChange={e=>save(syncBenefits({...c,land:e.target.value as Character['land']}))}><option value="" disabled>Choose land</option>{Object.keys(ward).map(k=><option key={k}>{k}</option>)}</select></label>
        {n>=10&&c.land&&<p>Nature’s Ward · immune to Poisoned · {ward[c.land]} resistance</p>}
        <div className="flex gap-2 flex-wrap"><button className={control} disabled={useLandMagic(c)===c} onClick={()=>save(useLandMagic(c))}>Land’s Aid · {n>=14?4:n>=10?3:2}d6 · spend 1 Wild Shape</button>
        {n>=14&&<button className={control} disabled={useLandMagic(c,true)===c} onClick={()=>save(useLandMagic(c,true))}>Nature’s Sanctuary · spend 1 Wild Shape</button>}</div>
        {n>=6&&<div className="flex gap-2 flex-wrap"><label>After short rest · recover up to {Math.ceil(n/2)} slot levels <input className={control+' w-28'} placeholder="1, 2" value={tiers} onChange={e=>setTiers(e.target.value)}/></label>
        <button className={control} disabled={recovery===c} onClick={()=>{save(recovery);setTiers('')}}>Natural Recovery</button></div>}
      </div>;
      case 'Diviner':return <div key={s}>Portent · roll on Long Rest {c.portent?.map((v,i)=><button key={i} className={control} onClick={()=>save({...c,portent:c.portent?.filter((_,j)=>j!==i)})}>Use {v}</button>)}</div>;
      case 'Fiend Patron':return <div key={s}>{n>=10&&resistance}<label>Enemy defeated by ally · distance in feet <input className={control+' w-20'} type="number" min="0" value={distance} onChange={e=>setDistance(+e.target.value)}/></label><button className={control} disabled={temp===c||distance>10||distance<0} onClick={()=>save(temp)}>Dark One’s Blessing · ally kill</button><button className={control} disabled={temp===c} onClick={()=>save(temp)}>Dark One’s Blessing · my kill</button></div>;
      case 'Life Domain':return <label key={s}>Healing spell slot <input className={control+' w-20'} type="number" min="1" max="9" value={slot} onChange={e=>setSlot(Math.min(9,Math.max(1,Math.trunc(+e.target.value))))}/> Disciple of Life · +{slot+2} HP to one target on cast {n>=6?'· restore '+(slot+2)+' HP to yourself if healing another':''}</label>;
      case 'Champion':return <label key={s}>Weapon or unarmed attack d20 <input className={control+' w-20'} type="number" min="1" max="20" value={die} onChange={e=>setDie(Math.min(20,Math.max(1,Math.trunc(+e.target.value))))}/> {die>=(n>=15?18:19)?'Critical hit':'No critical hit'}</label>;
      case 'Battle Master':return <p key={s}>Superiority die · d{n>=18?12:n>=10?10:8}</p>;
      case 'Soulknife':case 'Psi Warrior':return <p key={s}>{s} energy die · d{n>=17?12:n>=11?10:n>=5?8:6}</p>;
      case 'Path of the Berserker':case 'Path of the Zealot':return <div key={s}><label><input type="checkbox" checked={rage} onChange={e=>setRage(e.target.checked)}/> Raging </label>
        {s.endsWith('Berserker')?<><label><input type="checkbox" checked={reckless} onChange={e=>setReckless(e.target.checked)}/> Reckless Attack </label>{rage&&reckless&&<p>Frenzy · +{n>=16?4:n>=9?3:2}d6 on first Strength hit this turn</p>}</>:rage&&<p>Divine Fury · +1d6 + {Math.floor(n/2)} on first weapon or unarmed hit this turn</p>}</div>;
      default:return null;
    }
  });
  if(count===1&&!triggers.some(Boolean))return null;
  return <section className="p-4 rounded-xl border border-border text-sm space-y-3" aria-label="Class benefits">
    {count>1&&<p>Attacks per Attack action · {count}</p>}{triggers}
  </section>;
}
