import {CombatActions} from './CombatActions';
import {benefits} from '@/lib/choices';
import {useState} from 'react';
import type {Character} from '@/types';
import {DAMAGE_TYPES} from '@/config/constants';
import {form,mitigationOptions,type Mitigation,activate,basicHit,combatInfo,nextTurn,saveConcentration,smiteChoices,start,strike,takeDamage,type Hit} from '@/lib/encounter';

const field='rounded-lg border border-border px-2 py-2 bg-surface text-ink disabled:opacity-50';
const button=field+' font-semibold hover:border-accent';
const row='flex flex-wrap items-center gap-3';
export function EncounterPanel({c,save}:{c:Character;save:(v:Character)=>void}){
  const [hit,setHit]=useState(basicHit);
  const [amount,setAmount]=useState(0);
  const [kind,setKind]=useState('Slashing');
  const [rescue,setRescue]=useState(false);
  const [deflect,setDeflect]=useState(0);
  const [mitigation,setMitigation]=useState<Mitigation>('none');
  const mitigations=mitigationOptions(c,kind);
  const selected=mitigations.includes(mitigation)?mitigation:'none';
  const [crit,setCrit]=useState(false);
  const b=benefits(c);
  const [second,setSecond]=useState(0);
  const [roll,setRoll]=useState(10);
  const [undo,setUndo]=useState<{before:Character;after:Character}>();
  const {e,barb,level,has,blocked,rage,limit}=combatInfo(c);
  const patch=(v:Partial<Hit>)=>setHit({...hit,...v});
  function commit(next:Character){
    if(next===c)return;
    setUndo({before:c,after:next});save(next);
    setHit({...basicHit,weapon:hit.weapon,strength:hit.strength});
  }
  const sentinel=has('Oath of the Ancients')&&level('Paladin')>=15;
  const relentless=rage&&barb>=11;
  const [armorHit,setArmorHit]=useState(false);
  const master=b.feat('Heavy Armor Master')&&combatInfo(c).heavy&&['Slashing','Bludgeoning','Piercing'].includes(kind);
  const incoming=takeDamage(c,amount,kind,crit,rescue&&sentinel?'sentinel':rescue&&relentless?'relentless':'none',roll,selected,deflect,master&&armorHit);
  const options=smiteChoices(c);
  const chosen=options.includes(hit.smite)&&hit.weapon!=='ranged'?hit.smite:'';
  const attack={...hit,smite:chosen};
  const check=(k:'marked'|'savage'|'eldritch'|'drain'|'heavyWeapon'|'dueling'|'dread'|'injured'|'advantage'|'ally'|'disadvantage'|'strength'|'fiend'|'miss'|'reckless',label:string,tip:string)=>
    <label><input type="checkbox" data-tip={tip} checked={!!hit[k]} onChange={ev=>patch({[k]:ev.target.checked})}/> {label}</label>;
  return <section aria-label="Encounter tracker" className="stat-card text-sm space-y-4">
    <div className={row}><h3 className="font-bold">Encounter {c.encounter&&'· Turn '+e.round}</h3>
      {!c.encounter?<button className={button} data-tip="Track your own turns, damage and class effects. No resources are spent until you use them." onClick={()=>commit({...c,encounter:start()})}>Start encounter</button>:<>
        <button className={button} disabled={!!e.dc} data-tip="Begin your next turn. Refresh attacks and once-per-turn effects. Unextended Rage can expire." onClick={()=>commit(nextTurn(c))}>Next turn</button>
        <button className={button} data-tip="Clear turn tracking. HP and spent resources stay on the sheet." onClick={()=>commit({...c,encounter:undefined})}>End encounter</button>
      </>}
      {undo?.after===c&&<button className={button} onClick={()=>{save(undo.before);setUndo(undefined)}}>Undo last event</button>}
    </div>
    {c.encounter&&<>
      <div className={row}>
        <strong>{Math.max(0,limit-e.used)} {limit-e.used===1?'attack':'attacks'} left · bonus action {e.bonus?'spent':'available'}</strong>
        {level('Fighter')>=2&&<button className={button} data-tip="Spend one Action Surge for an additional Attack action this turn." disabled={activate(c,'surge')===c} onClick={()=>commit(activate(c,'surge'))}>Action Surge</button>}
        {!!barb&&(rage?<><button className={button} onClick={()=>commit({...c,encounter:{...e,rageEnd:0,notice:'Rage ended.'}})}>End Rage</button>
          {barb<15&&<button className={button} data-tip="Spend your bonus action to extend Rage. An attack against an enemy also extends it." disabled={activate(c,'extend')===c} onClick={()=>commit(activate(c,'extend'))}>Extend Rage</button>}</>:
          <button className={button} data-tip="Spend a Rage use and your bonus action. Heavy armor prevents Rage. Starting Rage ends concentration and prevents smiting." disabled={activate(c,'rage')===c} onClick={()=>commit(activate(c,'rage'))}>Start Rage</button>)}
        {has('Path of the Wild Heart')&&!rage&&<button className={button} data-tip="Resist all damage except Force, Necrotic, Psychic and Radiant until Rage ends." disabled={activate(c,'bear')===c} onClick={()=>commit(activate(c,'bear'))}>Bear Rage</button>}
        {e.form?<button className={button} onClick={()=>commit({...c,encounter:{...e,form:undefined,notice:'Form dismissed.'}})}>Dismiss {e.form}</button>:
          (has('Circle of the Stars')?['Dragon','Archer','Chalice']:has('Circle of the Sea')?['Sea']:[]).map(mode=><button key={mode} className={button} disabled={form(c,mode)===c} data-tip="Spend a bonus action and Wild Shape use. Applies unlocked resistances. Dragon treats low concentration rolls as 10." onClick={()=>commit(form(c,mode))}>{mode==='Sea'?'Wrath of the Sea':'Starry Form · '+mode}</button>)}
        <label><input type="checkbox" disabled={blocked||rage||!!e.dc} checked={e.concentrating} data-tip="After damage, check Constitution against half the damage taken, rounded down, with a minimum DC of 10 and maximum of 30." onChange={ev=>commit({...c,encounter:{...e,concentrating:ev.target.checked,focus:undefined}})}/> Concentrating</label>
      </div>
      <CombatActions c={c} commit={commit}/>
      <fieldset className="space-y-3 border-t border-border pt-2"><legend className="font-semibold pr-2">Your Attack action</legend>
        <div className={row}>
          {b.has('Pact of the Blade')&&<label><input type="checkbox" checked={!!e.pactMode} disabled={e.used>0} data-tip="Use your pact weapon for the turn. Extra Attack sources do not stack. Choose before attacking." onChange={ev=>commit({...c,encounter:{...e,pactMode:ev.target.checked}})}/> Pact weapon turn</label>}
          {e.pactMode&&b.has('Eldritch Smite')&&!e.eldritch&&check('eldritch','Eldritch Smite','Spend one Pact slot on a hit. Once per turn. A simultaneous Divine Smite needs a separate payment.')}
          {e.pactMode&&b.has('Lifedrinker')&&!e.drain&&check('drain','Lifedrinker','Add 1d6 damage on a hit once per turn. Resolve optional healing separately.')}
          {e.concentrating&&e.focus&&/^(Hex|Hunter['’]s Mark)$/.test(e.focus)&&check('marked','Marked target','Only apply the extra damage when attacking the target of your current spell.')}
          {!e.savage&&b.feat('Savage Attacker')&&hit.weapon!=='unarmed'&&check('savage','Savage Attacker','Once per turn on a weapon hit, roll the weapon damage twice and use either roll.')}
          {b.feat('Great Weapon Master')&&hit.weapon!=='unarmed'&&check('heavyWeapon','Heavy weapon','Add proficiency to damage on a hit during your Attack action.')}
          {b.feat('Dueling')&&['melee','finesse'].includes(hit.weapon)&&!hit.heavyWeapon&&check('dueling','Dueling','Wield a melee weapon in one hand and no other weapons for +2 damage.')}
          {b.feat('Archery')&&hit.weapon==='ranged'&&<strong>Archery · +2 to attack roll</strong>}
          {e.pactMode&&hit.weapon==='unarmed'&&<span>Choose a weapon for this pact attack.</span>}
          <label>Attack type <select className={field} value={hit.weapon} onChange={ev=>patch({weapon:ev.target.value as Hit['weapon'],strength:!['ranged','finesse'].includes(ev.target.value)})}>
            <option value="melee">Melee weapon</option><option value="finesse">Finesse melee</option><option value="ranged">Ranged weapon</option><option value="unarmed">Unarmed strike</option>
          </select></label>
          <label>Natural d20 <input data-tip="Enter the kept die before bonuses. Mark Miss if the attack did not beat the target’s AC. Critical hits double damage dice." className={field+' w-16'} type="number" min={1} max={20} value={hit.roll||''} onChange={ev=>patch({roll:+ev.target.value})}/></label>
          {check('miss','Miss','Use an attack without spending a smite or applying hit effects. A critical hit overrides this choice.')}
          {!!barb&&check('strength','Uses Strength','Rage damage and Reckless Attack require a Strength attack. A finesse weapon can use Strength.')}
          {barb>=2&&!e.used&&check('reckless','Reckless Attack','Choose on your first attack. Strength attacks gain advantage and attacks against you have advantage until your next turn.')}
          {level('Rogue')>0&&['finesse','ranged'].includes(hit.weapon)&&<>
            {check('advantage','Advantage','Qualifies a ranged or finesse hit for Sneak Attack unless canceled by disadvantage.')}
            {check('disadvantage','Disadvantage','Without a canceling source of advantage, you cannot Sneak Attack.')}
            {check('ally','Ally nearby','An ally within 5 feet of the target who is not incapacitated can enable Sneak Attack.')}
          </>}
          {has('Gloom Stalker')&&!e.dread&&hit.weapon!=='unarmed'&&check('dread','Dreadful Strike','Spend one use only if the weapon hits. Available once per turn.')}
          {has('Hunter')&&c.subclassSelections?.prey==='Colossus Slayer'&&check('injured','Target injured','Add Colossus Slayer once per turn if the target is below maximum HP.')}
        </div>
        <div className={row}>
          {level('Paladin')>=2&&<label>Divine Smite <select data-tip="Requires a melee or unarmed hit and a bonus action. Choose your free cast or spend one available shared or Pact slot." className={field} disabled={!options.length||hit.weapon==='ranged'} value={chosen} onChange={ev=>patch({smite:ev.target.value})}><option value="">None</option>{options.map(v=><option key={v}>{v}</option>)}</select></label>}
          {chosen&&check('fiend','Fiend or Undead','Adds one more d8 to Divine Smite before critical doubling.')}
          <button className={button} disabled={strike(c,attack)===c} data-tip="Record the outcome, spend selected resources and show extra damage. Roll the listed dice and apply the damage to the target." onClick={()=>commit(strike(c,attack))}>Record attack</button>
        </div>
      </fieldset>
      <fieldset className="space-y-2 border-t border-border pt-2"><legend className="font-semibold pr-2">Incoming damage</legend>
        <div className={row}>
          {master&&<label><input type="checkbox" checked={armorHit} data-tip="Check for attack damage only. Enter damage before the Heavy Armor Master reduction." onChange={ev=>setArmorHit(ev.target.checked)}/> Heavy Armor Master</label>}
          <label>Damage <input className={field+' w-20'} data-tip="Enter damage after flat reductions and before immunity, resistance or vulnerability. Include any critical dice." type="number" min={0} value={amount||''} onChange={ev=>setAmount(+ev.target.value)}/></label>
          <label>Type <select className={field} value={kind} onChange={ev=>setKind(ev.target.value)}>{DAMAGE_TYPES.map(k=><option key={k}>{k}</option>)}</select></label>
          <label><input type="checkbox" checked={crit} data-tip="At zero HP a critical hit can cause two death save failures. Enter the full damage above." onChange={ev=>setCrit(ev.target.checked)}/> Critical</label>
          {mitigations.length>1&&<label>Defense <select className={field+' max-w-full'} value={selected} data-tip="Choose one applicable reaction to an attack, or Evasion on a Dexterity save for half damage. Enter damage before this reduction." onChange={ev=>setMitigation(ev.target.value as Mitigation)}>
            {mitigations.map(k=><option key={k} value={k}>{{none:'None',dodge:'Uncanny Dodge · visible attacker',deflect:'Deflect Attacks','dex-pass':'Evasion · success','dex-fail':'Evasion · failure'}[k]}</option>)}
          </select></label>}
          {selected==='deflect'&&<label>Deflection d10 <input type="number" min={1} max={10} value={deflect||''} className={field+' w-16'} onChange={ev=>setDeflect(+ev.target.value)}/></label>}
          {(sentinel||relentless)&&<label><input type="checkbox" checked={rescue} data-tip="Only attempt this when damage would drop you to zero HP without killing you outright." onChange={ev=>setRescue(ev.target.checked)}/> {sentinel?'Use Undying Sentinel if available':'Try Relentless Rage'}</label>}
          {rescue&&relentless&&<label>Relentless Rage d20 · DC {10+5*(c.relentlessAttempts??0)} <input className={field+' w-16'} type="number" min={1} max={20} value={roll||''} onChange={ev=>setRoll(+ev.target.value)}/></label>}
          <button className={button} disabled={!!e.dc||incoming===c} onClick={()=>{commit(incoming);setAmount(0);setArmorHit(false);setCrit(false);setRescue(false);setMitigation('none');setDeflect(0)}} data-tip="Apply defenses, Arcane Ward, temporary HP and current HP once. Resolve any pending concentration save first.">Take damage</button>
        </div>
        {!!e.dc&&<div className={row}><label>Constitution d20 · DC {e.dc} <input className={field+' w-16'} min={1} max={20} type="number" data-tip="Enter the kept die. The sheet adds Constitution, save proficiency and your own Paladin aura, then subtracts exhaustion." value={roll||''} onChange={ev=>setRoll(+ev.target.value)}/></label>
          {b.concentration&&<label>Advantage d20 <input type="number" min={1} max={20} className={field+' w-16'} value={second||''} onChange={ev=>setSecond(+ev.target.value)} data-tip="War Caster or Eldritch Mind. Enter a second die to keep the higher roll. Leave blank if advantage is canceled or already resolved."/></label>}
          <button className={button} disabled={saveConcentration(c,roll,second||undefined)===c} onClick={()=>{commit(saveConcentration(c,roll,second||undefined));setSecond(0)}}>Resolve concentration</button></div>}
      </fieldset>
      <p className="font-semibold text-ink" role="status">{e.notice}</p>
    </>}
  </section>;
}