import type { Character, ClassTrack, Spell } from '@/types';
import grants from '@/data/subclassGrants.json';
import specialists from '@/data/artificerSpells.json';
import { SPELL_CLASS_MAP } from '@/data/spellClasses';
import { SPELL_LIST } from '@/data/spells';

const terrain: Record<NonNullable<Character['land']>,string[]>={
  Arid:['Blur','Burning Hands','Fire Bolt','Fireball','Blight','Wall of Stone'],
  Polar:['Fog Cloud','Hold Person','Ray of Frost','Sleet Storm','Ice Storm','Cone of Cold'],
  Temperate:['Misty Step','Shocking Grasp','Sleep','Lightning Bolt','Freedom of Movement','Tree Stride'],
  Tropical:['Acid Splash','Ray of Sickness','Web','Stinking Cloud','Polymorph','Insect Plague'],
};
export const ward={Arid:'Fire',Polar:'Cold',Temperate:'Lightning',Tropical:'Poison'};
const byName = new Map(SPELL_LIST.map(s=>[s.name,s]));
const table:Record<string,Record<number,string[]>>={...grants,...specialists,
  'College of Glamour':{3:['Charm Person','Mirror Image'],6:['Command']},
  'Psi Warrior':{18:['Telekinesis']},
  'Warrior of Shadow':{3:['Minor Illusion']},
  'Warrior of the Elements':{3:['Elementalism']},
  'Great Old One Patron':{...grants['Great Old One Patron'],10:['Hex']},
  Abjurer:{10:['Counterspell','Dispel Magic']},
  Illusionist:{3:['Minor Illusion'],6:['Summon Beast','Summon Fey']},
};
export function grantedNames(t:ClassTrack,land?:Character['land']) {
  const result=[...(table[t.subclass]?.[t.level]??[])];
  if(t.subclass==='Circle of the Land' && land && terrain[land]){
    result.push(...terrain[land].filter((_,i)=>[3,3,3,5,7,9][i]===t.level));
  }
  if(t.name==='Artificer' && t.level===1)result.push('Mending');
  if(t.name==='Paladin' && t.level===2)result.push('Divine Smite');
  if(t.name==='Paladin' && t.level===5)result.push('Find Steed');
  if(t.name==='Ranger' && t.level===1)result.push('Hunter’s Mark');
  if(t.name==='Druid' && t.level===1)result.push('Speak with Animals');
  return result;
}
// Only undo bonuses we actually added. Keep pre-existing user spells and their prior state.
export function loreOptions(level:number){
  return SPELL_LIST.filter(s=>s.level<=Math.min(9,Math.ceil(level/2))&&SPELL_CLASS_MAP[s.name]?.some(k=>['Druid','Cleric','Wizard'].includes(k)));
}
export function applyGrants(list:Spell[],t:ClassTrack,primary:string,land?:Character['land'],choices:Record<string,string>={}) {
  const wanted=new Set(Array.from({length:t.level},(_,i)=>grantedNames({...t,level:i+1},land)).flat());
  if(t.subclass==='Circle of the Stars'&&t.level>=3&&choices.map==='Held'){
    wanted.add('Guidance');wanted.add('Guiding Bolt');
  }
  if(t.subclass==='College of Lore'&&t.level>=6){
    for(const s of loreOptions(t.level))if(s.name===choices.lore1||s.name===choices.lore2)wanted.add(s.name);
  }
  const out:Spell[]=[];
  const canon=(s:Spell)=>s.name.replaceAll("'",'’');
  for(const s of list){
    if(s.grantSource!==t.name||wanted.has(canon(s)))out.push(s);
    else if(s.grantPrior)out.push({...s,prepared:s.grantPrior.prepared,spellBudgetExempt:s.grantPrior.exempt,grantSource:undefined,grantPrior:undefined});
  }
  for(const name of wanted){
    const template=byName.get(name);
    if(!template)continue;
    const idx=out.findIndex(s=>(s.castingClass??primary)===t.name && canon(s)===name && !s.isFree);
    const existing=out[idx];
    const prior=existing&&!existing.grantSource?{prepared:existing.prepared,exempt:existing.spellBudgetExempt}:existing?.grantPrior;
    out[idx<0?out.length:idx]={...(existing??{...template,id:crypto.randomUUID()}),grantSource:t.name,grantPrior:prior,castingClass:t.name,prepared:true,spellBudgetExempt:true};
  }
  return out;
}
