import type { Character, Ability } from '@/types';
import type { FeatTemplate } from '@/data/feats';
import { ABILITIES } from '@/config/constants';
import { tracks, third } from './classes';
import { CLASS_CASTING_TYPE } from '@/data/levelData';

export function featBlock(c:Character,f:FeatTemplate,level:number) {
  const names = [...c.racialTraits??[],...c.classFeatures??[],...c.subclassFeatures??[]]
    .map(t=>t.name.replace(/^Feat:\s*/i,'').trim().toLowerCase());
  const req = f.description.match(/^Prerequisite: ([^\n]*)/)?.[1]??'';
  if (f.name==='Ability Score Improvement') return 'Use the Ability scores option to assign these points.';
  if (!f.description.includes('Repeatable.') && names.includes(f.name.toLowerCase())) return 'Already taken. This feat is not repeatable.';
  const min=Number(req.match(/Level (\d+)/)?.[1]??0);
  if(level<min)return 'Requires level '+min+'.';
  const abilities=ABILITIES.filter(a=>req.includes(a.label));
  if(req.includes('13+') && !abilities.some(a=>c.abilities[a.id as Ability]>=13))return req;
  const armor=req.match(/(Light|Medium|Heavy) Armor Training/);
  if(armor && !c.armorProficiencies?.includes(armor[1]+' armor'))return req;
  if(req.includes('Shield Training') && !c.armorProficiencies?.includes('Shields'))return req;
  if(req.includes('Fighting Style') && !tracks(c).some(t=>t.name==='Fighter'||(['Paladin','Ranger'].includes(t.name)&&t.level>=2)) && !names.includes('fighting style'))return req;
  if(req.includes('Spellcasting') && !tracks(c).some(t=>third(t)||['full','half'].includes(CLASS_CASTING_TYPE[t.name])||
    (t.name==='Warlock'&&req.includes('Pact Magic'))))return req;
  return '';
}
export function featOptions(c:Character,feat:FeatTemplate|null) {
  const line=feat?.description.match(/Ability Score Increase\. ([^.]+)/)?.[1];
  if(!line)return [];
  const cap=line.includes('maximum of 30')?30:20;
  return ABILITIES.filter(a=>(line.includes(a.label)||line.includes('one ability')) &&
    (feat?.name!=='Resilient'||!c.proficiencies.includes(a.id)) &&
    c.abilities[a.id as Ability]<cap);
}
