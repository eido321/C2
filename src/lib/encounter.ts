import {benefits} from './choices';
import {wildShapeUsesPerRest} from '@/data/wildShape';
import type {Character,SpellSlots} from '@/types';
import {tracks} from './classes';
import {activeResistances,attacks} from './conditional';
import {ARMOR_LIST} from '@/data/armor';
import {resources} from './resources';
import {getModifier} from './utils';
export type Encounter={savage?:boolean;magic?:boolean;slotCast?:boolean;focus?:string;beast?:string;sacredEnd?:number;innateEnd?:number;pactMode?:boolean;eldritch?:boolean;drain?:boolean;round:number;reaction?:boolean;bear?:boolean;dread?:boolean;form?:string;formEnd?:number;slayer?:boolean;firstStrength?:boolean;used:number;bonus:boolean;sneak:boolean;first:boolean;rageEnd:number;rageStart:number;surge:boolean;reckless:boolean;concentrating:boolean;dc:number;notice:string};
export type Hit={marked?:boolean;savage?:boolean;eldritch?:boolean;drain?:boolean;heavyWeapon?:boolean;dueling?:boolean;dread?:boolean;roll:number;weapon:'melee'|'finesse'|'ranged'|'unarmed';strength:boolean;advantage:boolean;ally:boolean;disadvantage:boolean;injured:boolean;smite:string;fiend:boolean;reckless:boolean;miss:boolean};
export const basicHit:Hit={roll:12,weapon:'melee',strength:true,advantage:false,ally:false,disadvantage:false,injured:false,smite:'',fiend:false,reckless:false,miss:false};
export function start():Encounter{
  return {round:1,used:0,bonus:false,sneak:false,first:false,rageEnd:0,rageStart:0,surge:false,reckless:false,concentrating:false,dc:0,notice:'Ready for the first turn.'};
}
export function combatInfo(c:Character){
  const rows=tracks(c),e=c.encounter??start();
  const level=(name:string)=>rows.find(t=>t.name===name)?.level??0;
  const has=(name:string)=>rows.some(t=>t.level>=3&&t.subclass===name);
  const barb=level('Barbarian');
  const unconscious=c.hp.current<=0||c.conditions.includes('Unconscious');
  const blocked=unconscious||['Incapacitated','Paralyzed','Stunned','Petrified'].some(k=>c.conditions.includes(k));
  const heavy=ARMOR_LIST.some(a=>a.name===c.equippedArmor&&a.category==='Heavy');
  const rage=!!barb&&e.rageEnd>=e.round&&!heavy&&!(barb>=15?unconscious:blocked);
  return {e,level,has,barb,blocked,heavy,rage,limit:Math.max(attacks(rows),e.pactMode?benefits(c).pact:1)*(e.surge?2:1)};
}
export function applyConditions(c:Character,conditions:string[]):Character{
  const next={...c,conditions};
  const {blocked,rage,e}=combatInfo(next);
  if(!next.encounter||!blocked)return next;
  return {...next,encounter:{...e,dc:0,focus:undefined,concentrating:false,beast:undefined,form:undefined,rageEnd:rage?e.rageEnd:0,notice:'Incapacitated · concentration and active Druid form ended.'}};
}
export function spend(c:Character,name:string){
  const uses=resources(c.abilityUses,tracks(c),c.abilities,c.attunedItems);
  const i=uses.findIndex(a=>a.name===name&&a.remaining>0);
  if(i<0)return;
  uses[i]={...uses[i],remaining:uses[i].remaining-1};
  return {...c,abilityUses:uses};
}
export function activate(c:Character,action:'rage'|'surge'|'extend'|'bear'){
  const {e,level,has,barb,blocked,heavy,rage}=combatInfo(c);
  if(blocked||!c.encounter)return c;
  if(action==='surge'){
    if(level('Fighter')<2||e.surge)return c;
    const next=spend(c,'Action Surge');
    return next?{...next,encounter:{...e,surge:true,notice:'Action Surge spent. One more Attack action available.'}}:c;
  }
  if(!barb||heavy||e.bonus||(action==='bear'&&!has('Path of the Wild Heart')))return c;
  if(action==='extend')return rage&&barb<15?{...c,encounter:{...e,bonus:true,rageEnd:Math.min(e.rageStart+99,e.round+1),notice:'Rage extended by bonus action.'}}:c;
  if(rage)return c;
  const next=spend(c,'Rage');
  if(!next)return c;
  return {...next,hp:{...c.hp,temp:has('Path of the World Tree')?Math.max(barb,c.hp.temp):c.hp.temp},
    encounter:{...e,bonus:true,bear:action==='bear',rageStart:e.round,rageEnd:e.round+(barb>=15?99:1),concentrating:false,focus:undefined,dc:0,notice:'Rage started. Concentration ends.'}};
}
export function form(c:Character,mode:string){
  const {e,blocked,level,has}=combatInfo(c);
  if(!c.encounter||blocked||e.bonus||!(mode==='Sea'?has('Circle of the Sea'):has('Circle of the Stars')&&['Dragon','Archer','Chalice'].includes(mode)))return c;
  const used=c.wildShape?.usesExpended??0;
  if(used>=wildShapeUsesPerRest(level('Druid')))return c;
  return {...c,wildShape:{bookmarkedBeastIds:[],...c.wildShape,usesExpended:used+1},
    encounter:{...e,form:mode,formEnd:e.round+99,bonus:true,notice:mode+' activated · one Wild Shape spent.'}};
}
export function nextTurn(c:Character){
  const {e,rage}=combatInfo(c);
  if(!c.encounter||e.dc)return c;
  return {...c,encounter:{...start(),round:e.round+1,beast:e.beast,focus:e.concentrating?e.focus:undefined,sacredEnd:(e.sacredEnd??0)>e.round?e.sacredEnd:undefined,innateEnd:(e.innateEnd??0)>e.round?e.innateEnd:undefined,bear:e.bear,form:!combatInfo(c).blocked&&(e.formEnd??0)>e.round?e.form:undefined,formEnd:e.formEnd,concentrating:e.concentrating&&!combatInfo(c).blocked,rageStart:e.rageStart,rageEnd:rage?e.rageEnd:0,notice:'New turn. Attack and bonus action counters reset.'}};
}
export function smiteChoices(c:Character){
  const {level,rage,e,blocked}=combatInfo(c);
  if(level('Paladin')<2||rage||e.bonus||blocked)return [];
  const pools=(name:string,slots:SpellSlots={})=>Object.entries(slots).filter(([,s])=>s.total&&((1<<s.total)-1&~s.expended)).map(([n])=>name+' '+n);
  return [...(c.freeSmiteSpent?[]:['Free']),...(e.slotCast?[]:[...pools('Slot',c.spellcasting.slots),...pools('Pact',c.pactSlots)])];
}
export function strike(c:Character,h:Hit):Character{
  const {e,level,has,barb,blocked,rage,limit}=combatInfo(c);
  if(!c.encounter||blocked||e.dc||e.used>=limit||!Number.isInteger(h.roll)||h.roll<1||h.roll>20)return c;
  const b=benefits(c);
  if(e.pactMode&&(!b.has('Pact of the Blade')||h.weapon==='unarmed'))return c;
  const reckless=e.reckless||(barb>=2&&e.used===0&&h.reckless);
  const state={...e,used:e.used+1,reckless,rageEnd:rage&&barb<15?Math.min(e.rageStart+99,e.round+1):e.rageEnd};
  const critical=h.roll>=(has('Champion')?(level('Fighter')>=15?18:19):20);
  if(h.roll===1||(h.miss&&!critical))return {...c,encounter:{...state,notice:'Miss. No damage or smite cost.'+(b.feat('Skulker')?' Skulker · a missed attack while hidden does not reveal your location.':'')}};
  if(h.smite&&(h.weapon==='ranged'||!smiteChoices(c).includes(h.smite)))return c;
  const effects:string[]=[critical?'Critical hit · double weapon dice':'Hit'];
  const dice=(n:number,size:number)=>(critical?2*n:n)+'d'+size;
  if(h.marked&&e.concentrating&&e.focus){
    if(/^Hunter['’]s Mark$/.test(e.focus))effects.push('Hunter’s Mark +'+dice(1,level('Ranger')>=20?10:6)+' Force');
    if(e.focus==='Hex')effects.push('Hex +'+dice(1,6)+' Necrotic');
  }
  if(h.savage&&!e.savage&&h.weapon!=='unarmed'&&b.feat('Savage Attacker')){
    state.savage=true;effects.push('Savage Attacker · roll weapon damage twice and choose either result');
  }
  if(h.weapon==='ranged'&&b.feat('Sharpshooter'))effects.push('Sharpshooter · ignore half and three-quarters cover');
  if(h.weapon==='unarmed'&&b.feat('Grappler'))effects.push('Grappler · once per turn you can also attempt a grapple');
  if(h.weapon==='unarmed'&&b.feat('Tavern Brawler'))effects.push('Tavern Brawler · reroll damage dice showing 1 once');
  if(h.heavyWeapon&&h.weapon!=='unarmed'&&b.feat('Great Weapon Master'))effects.push('Heavy Weapon Mastery +'+(Math.ceil(c.level/4)+1));
  if(h.dueling&&!h.heavyWeapon&&['melee','finesse'].includes(h.weapon)&&b.feat('Dueling'))effects.push('Dueling +2');
  if(e.pactMode&&h.drain&&b.has('Lifedrinker')&&!e.drain){
    state.drain=true;
    effects.push('Lifedrinker +'+dice(1,6)+' · Necrotic, Psychic or Radiant. Optional Hit Die healing.');
  }
  const advantage=h.advantage||(reckless&&h.strength);
  const rogue=level('Rogue');
  if(rogue&&!e.sneak&&['finesse','ranged'].includes(h.weapon)&&
    ((advantage&&!h.disadvantage)||(h.ally&&(!h.disadvantage||advantage)))){
    state.sneak=true;
    effects.push('Sneak Attack +'+dice(Math.ceil(rogue/2),6));
    if(has('Assassin')&&e.round===1)effects.push('Assassinate +'+rogue);
  }
  if(rage){
    const mod=barb>=16?4:barb>=9?3:2;
    if(h.strength)effects.push('Rage +'+mod);
    if(!e.firstStrength&&h.strength&&reckless&&has('Path of the Berserker'))effects.push('Frenzy +'+dice(mod,6));
    if(!e.first&&has('Path of the Zealot'))effects.push('Divine Fury +'+dice(1,6)+' + '+Math.floor(barb/2));
  }
  if(has('Hunter')&&c.subclassSelections?.prey==='Colossus Slayer'&&h.injured&&h.weapon!=='unarmed'&&!c.encounter.slayer){
    state.slayer=true;effects.push('Colossus Slayer +'+dice(1,8));
  }
  let next={...c,encounter:state};
  if(h.dread&&has('Gloom Stalker')&&h.weapon!=='unarmed'&&!e.dread){
    const paid=spend(c,'Dreadful Strike');
    if(!paid)return c;
    next={...next,abilityUses:paid.abilityUses};
    state.dread=true;effects.push('Dreadful Strike +'+dice(2,level('Ranger')>=11?8:6)+' Psychic');
  }
  if(h.smite){
    const [pool,n]=h.smite.split(' ');
    if(pool==='Free')next.freeSmiteSpent=true;
    else{
      state.slotCast=true;
      const slots={...(pool==='Pact'?c.pactSlots:c.spellcasting.slots)};
      const slot=slots[+n];
      slots[+n]={...slot,expended:slot.expended|(slot.expended+1)};
      if(pool==='Pact')next.pactSlots=slots;
      else next.spellcasting={...c.spellcasting,slots};
    }
    state.bonus=true;effects.push('Divine Smite +'+dice((Number(n)||1)+1+Number(h.fiend),8));
  }
  if(e.pactMode&&h.eldritch&&b.has('Eldritch Smite')&&!e.eldritch){
    // A single-class Warlock keeps Pact Magic in the main spell grid.
    const single=!c.classes&&c.class==='Warlock';
    const slots={...(single?next.spellcasting.slots:next.pactSlots)};
    const n=Object.keys(slots).map(Number).find(i=>slots[i].total&&((1<<slots[i].total)-1&~slots[i].expended));
    if(!n)return c;
    const s=slots[n];
    slots[n]={...s,expended:s.expended|(s.expended+1)};
    if(single)next.spellcasting={...next.spellcasting,slots};
    else next.pactSlots=slots;
    state.eldritch=true;
    effects.push('Eldritch Smite +'+dice(n+1,8)+' Force · optional Prone on Huge or smaller');
  }
  if(h.strength)state.firstStrength=true;
  state.first=true;state.notice=effects.join(' · ');
  return next;
}
function constitutionBonus(c:Character){
  const {level,blocked}=combatInfo(c);
  const aura=level('Paladin')>=6&&!blocked?Math.max(1,getModifier(c.abilities.cha)):0;
  return getModifier(c.abilities.con)+(c.proficiencies.some(s=>['con','constitution'].includes(s.toLowerCase()))?Math.ceil(c.level/4)+1:0)+aura-2*(c.exhaustion??0);
}
export type Mitigation='none'|'dodge'|'deflect'|'dex-pass'|'dex-fail';
export function mitigationOptions(c:Character,type:string):Mitigation[]{
  const {level,e,blocked}=combatInfo(c);
  const options:Mitigation[]=['none'];
  if(blocked)return options;
  if(!e.reaction&&level('Rogue')>=5)options.push('dodge');
  if(!e.reaction&&level('Monk')>=3&&(level('Monk')>=13||['Bludgeoning','Slashing','Piercing'].includes(type)))options.push('deflect');
  if(level('Monk')>=7||level('Rogue')>=7)options.push('dex-pass','dex-fail');
  return options;
}
export function takeDamage(c:Character,amount:number,type:string,critical=false,rescue:'none'|'sentinel'|'relentless'='none',roll=0,mitigation:Mitigation='none',deflect=0,armorHit=false):Character{
  if(!Number.isSafeInteger(amount)||amount<1||!c.encounter)return c;
  const {e,rage,level,has,blocked}=combatInfo(c);
  if(!mitigationOptions(c,type).includes(mitigation))return c;
  const reduction=armorHit&&combatInfo(c).heavy&&benefits(c).feat('Heavy Armor Master')&&['Slashing','Bludgeoning','Piercing'].includes(type)?Math.min(amount,Math.ceil(c.level/4)+1):0;
  amount-=reduction;
  const reaction=mitigation==='dodge'||mitigation==='deflect';
  if(mitigation==='dodge'||mitigation==='dex-fail')amount=Math.floor(amount/2);
  if(mitigation==='dex-pass')amount=0;
  if(mitigation==='deflect'){
    if(!Number.isInteger(deflect)||deflect<1||deflect>10)return c;
    amount=Math.max(0,amount-deflect-getModifier(c.abilities.dex)-level('Monk'));
  }
  const res=[...activeResistances(c),...c.damageResistances??[]];
  if(rage&&e.bear&&has('Path of the Wild Heart')&&!['Force','Necrotic','Psychic','Radiant'].includes(type))res.push(type);
  if(e.form&&!blocked&&(e.formEnd??0)>=e.round){
    if(has('Circle of the Stars')&&level('Druid')>=14)res.push('Bludgeoning','Piercing','Slashing');
    if(has('Circle of the Sea')&&level('Druid')>=10)res.push('Cold','Lightning','Thunder');
  }
  if(rage)res.push('Bludgeoning','Piercing','Slashing');
  if(has('Oath of the Ancients')&&level('Paladin')>=7&&!blocked)res.push('Necrotic','Psychic','Radiant');
  const stone=c.conditions.includes('Petrified');
  if(stone)res.push(type);
  const damage=((stone&&type==='Poison')||(c.damageImmunities??[]).includes(type))?0:Math.floor(amount/(res.includes(type)?2:1))*((c.damageVulnerabilities??[]).includes(type)?2:1);
  const ward=has('Abjurer')?Math.min(c.arcaneWard??0,damage):0;
  const loss=damage-ward;
  const hp={...c.hp,current:Math.max(0,c.hp.current-Math.max(0,loss-c.hp.temp)),temp:Math.max(0,c.hp.temp-loss)};
  const death=loss>0&&loss-c.hp.temp-c.hp.current>=c.hp.max;
  let next=c;
  let rescued='';
  if(!death&&c.hp.current>0&&hp.current===0){
    if(rescue==='sentinel'&&has('Oath of the Ancients')&&level('Paladin')>=15){
      const spent=spend(c,'Undying Sentinel');
      if(spent){next=spent;hp.current=Math.min(c.hp.max,1+3*level('Paladin'));rescued=' · Undying Sentinel';}
    }
    if(rescue==='relentless'&&rage&&level('Barbarian')>=11){
      if(!Number.isInteger(roll)||roll<1||roll>20)return c;
      const attempts=c.relentlessAttempts??0;
      next={...c,relentlessAttempts:attempts+1};
      const total=roll+constitutionBonus(c),threshold=10+5*attempts;
      if(total>=threshold)hp.current=Math.min(c.hp.max,2*level('Barbarian'));
      rescued=' · Relentless Rage '+total+' vs DC '+threshold+(hp.current?' succeeded':' failed');
    }
  }
  const dc=e.concentrating&&hp.current>0&&!blocked&&loss>0?Math.min(30,Math.max(10,Math.floor(loss/2))):0;
  const failures=death?3:Math.min(3,c.deathSaves.failures+(loss>0&&c.hp.current===0?(critical?2:1):0));
  const notice=(reduction?'Heavy Armor Master −'+reduction+' · ':'')+damage+' '+type+' after defenses · ward absorbed '+ward+' · '+(c.hp.temp-hp.temp)+' temporary HP · '+hp.current+' HP remaining'+rescued+(death?' · massive damage':hp.current===0?' · at zero HP':'');
  if(e.dc&&hp.current>0&&loss)return c;
  return {...next,hp,deathSaves:{...c.deathSaves,failures},arcaneWard:c.arcaneWard==null?undefined:c.arcaneWard-ward,
    encounter:{...e,reaction:e.reaction||reaction,beast:hp.current&&!blocked?e.beast:undefined,form:hp.current&&!blocked?e.form:undefined,notice,concentrating:e.concentrating&&hp.current>0&&!blocked,dc:hp.current>0&&!blocked?dc||e.dc:0,rageEnd:hp.current>0&&rage?e.rageEnd:0}};
}
export function saveConcentration(c:Character,roll:number,second?:number){
  const {e,blocked}=combatInfo(c);
  if(!e.dc||!Number.isInteger(roll)||roll<1||roll>20)return c;
  if(benefits(c).concentration&&second!==undefined){
    if(!Number.isInteger(second)||second<1||second>20)return c;
    roll=Math.max(roll,second);
  }
  const total=(e.form==='Dragon'&&combatInfo(c).has('Circle of the Stars')?Math.max(10,roll):roll)+constitutionBonus(c);
  const kept=total>=e.dc&&!blocked;
  return {...c,encounter:{...e,dc:0,focus:kept?e.focus:undefined,concentrating:kept,notice:'Constitution save '+total+' vs DC '+e.dc+' · concentration '+(kept?'maintained':'lost')}};
}