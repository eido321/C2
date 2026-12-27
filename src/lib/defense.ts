import type { Character, ClassTrack } from '@/types';
import { computeAC } from '@/data/armor';
import { getModifier } from './utils';
import { tracks } from './classes';

export function defense(rows: ClassTrack[], abilities: Character['abilities'], armor='', shield=false) {
  const dex=getModifier(abilities.dex);
  const base=computeAC(armor,shield,dex);
  if (armor) return base;
  const options=rows.map(t=>{
    if(t.subclass==='College of Dance'&&t.level>=3&&!shield)return base+getModifier(abilities.cha);
    if(t.name==='Monk' && !shield)return base+getModifier(abilities.wis);
    if(t.name==='Barbarian')return base+getModifier(abilities.con);
    if(t.name==='Sorcerer' && t.subclass==='Draconic Sorcery' && t.level>=3)return base+getModifier(abilities.cha);
    return base;
  });
  return Math.max(base,...options);
}

export function recalculateAC(c:Character, abilities:Character['abilities'], rows=tracks(c)) {
  const old=defense(tracks(c),c.abilities,c.equippedArmor,c.equippedShield);
  return c.ac===old ? defense(rows,abilities,c.equippedArmor,c.equippedShield) : c.ac;
}
