import type {Character,ClassTrack} from '@/types';
import {tracks} from './classes';
import {resources} from './resources';
import {applyGrants,ward} from './grants';
import {getModifier} from './utils';
import {wildShapeUsesPerRest} from '@/data/wildShape';
import {buildClassFeaturesThroughLevel} from './buildClassFeatures';

export function attacks(rows:ClassTrack[]){
  return Math.max(1,...rows.map(({name,level,subclass})=>{
    if(name==='Fighter')return level>=20?4:level>=11?3:level>=5?2:1;
    if(level>=5&&(['Barbarian','Monk','Paladin','Ranger'].includes(name)||['Armorer','Battle Smith'].includes(subclass)))return 2;
    return level>=6&&subclass==='College of Valor'?2:1;
  }));
}
export function syncBenefits(c:Character){
  const rows=tracks(c);
  let spells=c.spellcasting.spells;
  for(const t of rows)spells=applyGrants(spells,t,c.class,c.land,c.subclassSelections);
  return {...c,spellcasting:{...c.spellcasting,spells},abilityUses:resources(c.abilityUses,rows,c.abilities,c.attunedItems)};
}
export function specialistTraining(c:Character,sub:string):Character{
  const tools:Record<string,string[]>={Armorer:["Smith's Tools"],'Battle Smith':["Smith's Tools"],Artillerist:["Woodcarver's Tools"],Cartographer:["Calligrapher's Supplies","Cartographer's Tools"],Alchemist:["Alchemist's Supplies","Herbalism Kit"]};
  const merge=(prior:string[]=[],extra:string[])=>[...new Set([...prior,...extra])];
  return {...c,toolProficiencies:merge(c.toolProficiencies,tools[sub]??[]),
    armorProficiencies:merge(c.armorProficiencies,sub==='Armorer'?['Heavy armor']:[]),
    weaponProficiencies:merge(c.weaponProficiencies,sub==='Battle Smith'?['Martial weapons']:sub==='Artillerist'?['Martial ranged weapons']:[])};
}
export function upgradeArtificer(c:Character):Character{
  const t=tracks(c).find(t=>t.name==='Artificer');
  if(!t)return c;
  const generated=buildClassFeaturesThroughLevel(t.name,t.level,t.subclass);
  const retained=(c.classFeatures??[]).filter(f=>f.source!==t.name&&(!t.subclass||f.source!==t.subclass));
  return syncBenefits(specialistTraining({...c,classFeatures:[...retained,...generated]},t.subclass));
}
export function tempBenefit(c:Character,effect:'Guardian'|'Fiend Patron'){
  const t=tracks(c).find(t=>t.level>=3&&t.subclass===(effect==='Guardian'?'Armorer':effect));
  if(!t)return c;
  if(effect==='Guardian'&&(c.armorModel!=='Guardian'||!c.equippedArmor||c.hp.current<=0||c.hp.current*2>c.hp.max))return c;
  const temp=Math.max(1,t.level+(effect==='Guardian'?0:getModifier(c.abilities.cha)));
  return temp<=c.hp.temp?c:{...c,hp:{...c.hp,temp}};
}
export function useLandMagic(c:Character,sanctuary=false){
  const t=tracks(c).find(t=>t.subclass==='Circle of the Land');
  const used=c.wildShape?.usesExpended??0;
  if(!t||t.level<(sanctuary?14:3)||used>=wildShapeUsesPerRest(t.level))return c;
  return {...c,wildShape:{bookmarkedBeastIds:[],...c.wildShape,usesExpended:used+1}};
}
export function recoverLandSlots(c:Character,levels:number[]){
  const t=tracks(c).find(t=>t.subclass==='Circle of the Land');
  const id='class:Natural Recovery · slots';
  if(!t||t.level<6||!levels.length||levels.reduce((a,b)=>a+b,0)>Math.ceil(t.level/2)||
    !c.abilityUses?.some(a=>a.id===id&&a.remaining>0))return c;
  const slots={...c.spellcasting.slots};
  for(const tier of levels){
    const s=slots[tier];
    if(!Number.isInteger(tier)||tier<1||tier>5||!s?.expended)return c;
    slots[tier]={...s,expended:s.expended&(s.expended-1)};
  }
  return {...c,spellcasting:{...c.spellcasting,slots},abilityUses:c.abilityUses.map(a=>a.id===id?{...a,remaining:a.remaining-1}:a)};
}

export function activeResistances(c:Character){
  const result=new Set<string>();
  const choices=c.subclassSelections??{};
  for(const {subclass:s,level:n} of tracks(c)){
    if(s==='Circle of the Land'&&n>=10&&c.land)result.add(ward[c.land]);
    if(s==='War Domain'&&n>=17)for(const k of ['Bludgeoning','Piercing','Slashing'])result.add(k);
    if((s==='Psi Warrior'&&n>=10)||(s==='Aberrant Sorcery'&&n>=6)||(s==='Great Old One Patron'&&n>=10))result.add('Psychic');
    if(s==='Celestial Patron'&&n>=6)result.add('Radiant');
    if(s==='Draconic Sorcery'&&n>=6&&choices.element)result.add(choices.element);
    if(s==='Fiend Patron'&&n>=10&&choices.fiend&&choices.fiend!=='Force')result.add(choices.fiend);
  }
  return [...result];
}
export function wardDamage(c:Character,amount:number){
  if(!Number.isInteger(amount)||amount<1||c.arcaneWard==null||!tracks(c).some(t=>t.subclass==='Abjurer'&&t.level>=3))return c;
  const spill=Math.max(0,amount-c.arcaneWard);
  return {...c,arcaneWard:Math.max(0,c.arcaneWard-amount),hp:{...c.hp,temp:Math.max(0,c.hp.temp-spill),
    current:Math.max(0,c.hp.current-Math.max(0,spill-c.hp.temp))}};
}
