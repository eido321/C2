import type { Character, ClassTrack, SpellSlots, Ability } from '@/types';
import { getSpellSlots, FULL_CASTER_SLOTS, CLASS_CASTING_TYPE } from '@/data/levelData';
import { getLevelUpSpellPicks, getPhb2024PreparedSpellBudget } from '@/data/spellLevelUp';
import { reconcileSlots } from './reconcileCharacterLevel';
import { classDie } from './progression';
import { getDefaultSpellcastingAbility } from './classSpellcasting';

export function carryingCapacity(c:Character) {
  const ranks=['Tiny','Small','Medium','Large','Huge','Gargantuan'];
  const index=ranks.indexOf(c.size);
  const boost=c.racialTraits?.some(t=>t.name==='Powerful Build') ? 1 : 0;
  return c.abilities.str * [7.5,15,15,30,60,120][Math.min(5,(index<0?2:index)+boost)];
}

export function tracks(c: Character): ClassTrack[] {
  return c.classes ?? [{ name: c.class, level: c.level, subclass: c.subclass }];
}

const requirements: Record<string, Ability[]> = {
  Barbarian:['str'], Bard:['cha'], Cleric:['wis'], Druid:['wis'], Monk:['dex','wis'],
  Paladin:['str','cha'], Ranger:['dex','wis'], Rogue:['dex'], Sorcerer:['cha'],
  Warlock:['cha'], Wizard:['int'], Artificer:['int'],
};
export function unmet(c: Character, target: string) {
  const current = tracks(c);
  if (current.some(t => t.name === target)) return [];
  return [...current.map(t => t.name), target].flatMap(name => {
    if (name === 'Fighter') return Math.max(c.abilities.str,c.abilities.dex) >= 13 ? [] : ['Fighter: STR or DEX 13'];
    return (requirements[name] ?? []).filter(k=>c.abilities[k]<13).map(k=>name+': '+k.toUpperCase()+' 13');
  });
}

export function advance(c: Character, name: string, subclass: string) {
  if (c.level >= 20 || unmet(c,name).length) throw Error('Ineligible level');
  const next = tracks(c).filter(t=>t.name!==name);
  const old = tracks(c).find(t=>t.name===name);
  const entry = { name, level: (old?.level ?? 0)+1, subclass };
  return old ? tracks(c).map(t=>t.name===name ? entry : t) : [...next,entry];
}

export function third(t: ClassTrack) {
  return t.level >= 3 && ((t.name==='Fighter' && t.subclass==='Eldritch Knight') ||
    (t.name==='Rogue' && t.subclass==='Arcane Trickster'));
}
export function castingAbility(t: ClassTrack) {
  return third(t) ? 'int' : getDefaultSpellcastingAbility(t.name);
}
const thirdPrepared = [0,0,0,3,4,4,4,5,6,6,7,8,8,9,10,10,11,11,11,12,13];
export function capacity(t: ClassTrack) {
  return third(t) ? thirdPrepared[t.level] : getPhb2024PreparedSpellBudget(t.name,t.level);
}
export function classPicks(t: ClassTrack) {
  const n = t.level;
  const base = getLevelUpSpellPicks(t.name,n-1,n);
  if (!third(t)) return base;
  return { ...base, mode:'known' as const, cantrips:n===3?2:n===10?1:0,
    spells:thirdPrepared[n]-thirdPrepared[n-1], maxSpellLevel:Math.ceil(n/6),
    allowSpellSwap:n>3, allowCantripSwap:n>3,
    blurb:'Choose Wizard spells using Intelligence. Arcane Tricksters also learn Mage Hand at Rogue 3.' };
}

export function slotPlan(rows: ClassTrack[]) {
  const casters = rows.filter(t=>third(t) || ['full','half'].includes(CLASS_CASTING_TYPE[t.name]));
  const pact = rows.find(t=>t.name==='Warlock');
  const pactTable = pact ? getSpellSlots('Warlock',pact.level) : {};
  const shared = casters.reduce((sum,t)=>sum + (third(t) ? Math.floor(t.level/3) :
    CLASS_CASTING_TYPE[t.name]==='half' ? Math.ceil(t.level/2) : t.level),0);
  const only = casters[0];
  const slots = !only ? {} : casters.length>1 ? FULL_CASTER_SLOTS[shared] :
    third(only) ? FULL_CASTER_SLOTS[Math.ceil(only.level/3)] : getSpellSlots(only.name,only.level);
  // A single-class Warlock retains the original sheet format.
  return { slots: rows.length===1 && pact ? pactTable : slots,
    pact: rows.length>1 && pact ? pactTable : undefined };
}

export function pools(c: Character, rows: ClassTrack[]) {
  const plan = slotPlan(rows);
  const wasPact = !c.classes && c.class==='Warlock';
  const split = wasPact && !!plan.pact;
  return {
    slots: reconcileSlots(plan.slots, split ? {} : c.spellcasting.slots, wasPact && !split),
    pactSlots: plan.pact ? reconcileSlots(plan.pact,split ? c.spellcasting.slots : c.pactSlots ?? {},true) : undefined,
  };
}

export function dicePools(rows: ClassTrack[]) {
  const dice: Record<string,number> = {};
  for (const row of rows) {
    const die = classDie(row.name);
    dice[die] = (dice[die] ?? 0) + row.level;
  }
  return dice;
}
export function diceLabel(rows: ClassTrack[]) {
  return Object.entries(dicePools(rows)).map(([die,n])=>n+die).join(' + ');
}

export function entrySkills(c: Character, cls: string) {
  const allowed: Record<string,string[]> = {
    Artificer:['Arcana','History','Investigation','Medicine','Nature','Perception','Sleight of Hand'],
    Rogue:['Acrobatics','Athletics','Deception','Insight','Intimidation','Investigation','Perception','Performance','Persuasion','Sleight of Hand','Stealth'],
    Ranger:['Animal Handling','Athletics','Insight','Investigation','Nature','Perception','Stealth','Survival'],
  };
  return c.skills.filter(s=>!s.proficient && (cls==='Bard'||allowed[cls]?.includes(s.name))).map(s=>s.name);
}

export function training(c: Character, cls:string, skill:string, instrument:string, order='', language='') {
  const armor:string[] = [];
  if (['Bard','Cleric','Druid','Fighter','Paladin','Ranger','Rogue','Warlock','Artificer'].includes(cls)) armor.push('Light armor');
  if (['Cleric','Fighter','Paladin','Ranger','Artificer'].includes(cls)) armor.push('Medium armor');
  if (['Barbarian','Cleric','Druid','Fighter','Paladin','Ranger','Artificer'].includes(cls)) armor.push('Shields');
  if(order==='protector') armor.push('Heavy armor');
  if(order==='warden') armor.push('Medium armor');
  const martial = order==='protector'||order==='warden'||['Barbarian','Fighter','Paladin','Ranger'].includes(cls);
  const tool = cls==='Rogue' ? ["Thieves' Tools"] : cls==='Artificer' ? ["Tinker's Tools"] : instrument ? [instrument] : [];
  return {
    ...(order==='protector'||order==='thaumaturge' ? {clericDevotion:{deityId:null,...c.clericDevotion, divineOrder:order as 'protector'|'thaumaturge'}}:{}),
    ...(order==='warden'||order==='magician' ? {wildShape:{usesExpended:0,bookmarkedBeastIds:[],...c.wildShape,primalOrder:order as 'warden'|'magician'}}:{}),
    ...(['Druid','Rogue'].includes(cls)?{languages:[...new Set([...(c.languages??'').split(',').map(l=>l.trim()),...(cls==='Druid'?['Druidic']:["Thieves' Cant",language.trim()])].filter(Boolean))].join(', ')}:{}),
    armorProficiencies:[...new Set([...(c.armorProficiencies??[]),...armor])],
    weaponProficiencies:[...new Set([...(c.weaponProficiencies??[]),...(martial?['Martial weapons']:[])])],
    toolProficiencies:[...new Set([...(c.toolProficiencies??[]),...tool])],
    skills:c.skills.map(s=>s.name===skill ? {...s,proficient:true}:s),
  };
}

function restored(slots: SpellSlots) {
  return Object.fromEntries(Object.entries(slots).map(([k,row])=>[k,{...row,expended:0}]));
}
export function rest(c:Character,long:boolean): Character {
  if (c.hp.current<1) return c;
  const wild = c.wildShape;
  const rows=tracks(c);
  const celestial=rows.find(t=>t.subclass==='Celestial Patron'&&t.level>=10);
  const temp=Math.max(long?0:c.hp.temp,celestial?celestial.level+Math.floor((c.abilities.cha-10)/2):0);
  const diviner=rows.find(t=>t.subclass==='Diviner'&&t.level>=3);
  return {
    ...c,
    encounter:undefined,relentlessAttempts:0,
    ...(long ? {
      depthsSpent:false,luckSpent:0,freeSmiteSpent:false,arcaneWard:undefined, hitDice:{...c.hitDice,remaining:c.level},
      diceSpent:c.classes ? {} : undefined, exhaustion:Math.max(0,(c.exhaustion??0)-1),
      deathSaves:{successes:0,failures:0},
    } : {}),
    hp:{...c.hp,current:long?c.hp.max:c.hp.current,temp},
    ...(diviner&&long?{portent:Array.from({length:diviner.level>=14?3:2},()=>1+Math.floor(Math.random()*20))}:{}),
    wildShape:wild ? {...wild,usesExpended:long?0:Math.max(0,wild.usesExpended-1)} : undefined,
    abilityUses:c.abilityUses?.map(a=>{
      const refresh=a.id==='class:Flash of Genius'&&rows.some(t=>t.name==='Artificer'&&t.level===20);
      const type=refresh?((c.attunedItems??0)>0?'short':'one'):a.recovery;
      return type==='short'||(long&&type)?{...a,remaining:a.max}:
        type==='one'?{...a,remaining:Math.min(a.max,a.remaining+1)}:a;
    }),
    spellcasting:{...c.spellcasting,spells:long?c.spellcasting.spells.map(s=>s.freeUsed?{...s,freeUsed:false}:s):c.spellcasting.spells,slots:long || (!c.classes && c.class==='Warlock') ?
      restored(c.spellcasting.slots) : c.spellcasting.slots},
    pactSlots:c.pactSlots ? restored(c.pactSlots) : undefined,
  };
}
