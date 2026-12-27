import type {Character} from '@/types';
import {tracks} from './classes';
import invocations from '@/data/invocations.json';
import feats from '@/data/phb2024FeatsFromRules.json';
import {ARMOR_LIST} from '@/data/armor';
import {getModifier} from './utils';

export type PickedInvocation={name:string;choice:string};
export function warlockLevel(c:Character){return tracks(c).find(t=>t.name==='Warlock')?.level??0}
export function capacity(c:Character){
  const level=warlockLevel(c);
  return [0,1,3,3,3,5,5,6,6,7,7,7,8,8,8,9,9,9,10,10,10][level]??0;
}
const lesson='Lessons of the First Ones';
const legacy=(c:Character)=>[...c.classFeatures??[],...c.subclassFeatures??[],...c.racialTraits??[]]
  .map(f=>f.name==='Fighting Style'&&/^Chosen: (Dueling|Archery)\s*(?:\n|$)/.test(f.description)?f.description.split('\n')[0].slice(8).trim().toLowerCase():f.name.replace(/^(Feat|Fighting Style):\s*/i,'').trim().toLowerCase());
export function targets(c:Character,name:string){
  if(name===lesson)return feats.filter(f=>f.isOrigin&&!legacy(c).includes(f.name.toLowerCase())).map(f=>f.name);
  const spellNames=['Chill Touch','Eldritch Blast','Poison Spray','True Strike'];
  if(name!=='Repelling Blast')spellNames.push('Mind Sliver','Thunderclap','Toll the Dead');
  return [...new Set(c.spellcasting.spells.filter(s=>s.level===0&&spellNames.includes(s.name)
    && (!s.castingClass||s.castingClass==='Warlock')
    && (name!=='Eldritch Spear'||parseInt(s.range)>=10)).map(s=>s.name))];
}
export function blockedChoice(c:Character,p:PickedInvocation){
  const f=invocations.find(i=>i.name===p.name);
  const list=c.invocations??[];
  if(!f||warlockLevel(c)<f.level)return 'Requires Warlock level '+f?.level;
  if(f.required&&!list.some(i=>i.name===f.required))return 'Requires '+f.required;
  if(list.some(i=>i.name===p.name&&(!f.repeatable||p.choice===i.choice)))return 'Already selected';
  if(f.repeatable&&!targets(c,p.name).includes(p.choice))return p.name===lesson?'Choose an Origin feat':'Choose an eligible Warlock cantrip from your spellbook';
  if(list.length>=capacity(c))return 'All invocation slots are filled';
  return '';
}
export function activePicks(c:Character){
  const inv:PickedInvocation[]=[];
  for(const p of c.invocations??[]){
    if(!blockedChoice({...c,invocations:inv},p))inv.push(p);
  }
  return inv;
}
export function benefits(c:Character){
  const picks=activePicks(c);
  const names=legacy(c).concat(picks.filter(p=>p.name===lesson).map(p=>p.choice.toLowerCase()));
  const feat=(name:string)=>names.includes(name.toLowerCase());
  const has=(name:string)=>picks.some(p=>p.name===name);
  const armor=ARMOR_LIST.find(a=>a.name===c.equippedArmor&&a.category!=='Shield');
  return {feat,has,picks,alert:feat('Alert'),ac:Number(!!armor&&feat('Defense')),
    speed:10*Number(feat('Speedy'))+30*Number(feat('Boon of Speed')),
    concentration:feat('War Caster')||has('Eldritch Mind'),
    pact:has('Devouring Blade')?3:has('Thirsting Blade')?2:1,
    luck:feat('Lucky')?Math.ceil(c.level/4)+1:0};
}
export function cantripEffects(c:Character,name:string){
  return activePicks(c).filter(p=>p.choice===name&&p.name!==lesson).map(p=>
    p.name==='Eldritch Spear'?'Range +'+30*warlockLevel(c)+' ft.':
    p.name==='Agonizing Blast'?'Optional damage modifier '+getModifier(c.abilities.cha)+' per roll':
    'On hit, push a Large or smaller target up to 10 ft. away');
}
export function changePicks(c:Character,invocations:PickedInvocation[]):Character{
  const next={...c,invocations};
  const delta=2*c.level*(Number(benefits(next).feat('Tough'))-Number(benefits(c).feat('Tough')));
  if(!delta)return next;
  const max=Math.max(1,c.hp.max+delta);
  return {...next,hp:{...c.hp,max,current:Math.min(c.hp.current,max)}};
}