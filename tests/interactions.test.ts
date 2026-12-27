import {test} from 'node:test';
import assert from 'node:assert/strict';
import {INITIAL_CHARACTER as base,type ClassTrack} from '@/types';
import {SUBCLASSES} from '@/config/constants';
import {getSpellSlots,FULL_CASTER_SLOTS} from '@/data/levelData';
import {slotPlan,rest,training,capacity,entrySkills} from '@/lib/classes';
import {applyGrants} from '@/lib/grants';
import {attacks,syncBenefits,tempBenefit,useLandMagic,recoverLandSlots,upgradeArtificer} from '@/lib/conditional';
import {resources} from '@/lib/resources';
import {itemLimits} from '@/data/artificer';
import {getPhb2024CantripBudget} from '@/data/spellLevelUp';
import {SPELL_LIST} from '@/data/spells';
import lists from '@/data/artificerSpells.json';
const abilities={str:16,dex:14,con:16,int:16,wis:18,cha:14};
function row(name:string,level:number,subclass=''):ClassTrack{return {name,level,subclass}}
const full=['Bard','Cleric','Druid','Sorcerer','Wizard'];
const half=['Artificer','Paladin','Ranger'];
function weight(t:ClassTrack){
  if(full.includes(t.name))return t.level;
  if(half.includes(t.name))return Math.ceil(t.level/2);
  if(['Eldritch Knight','Arcane Trickster'].includes(t.subclass))return Math.floor(t.level/3);
  return 0;
}
test('every two-class split through level 20, slot pools and reversed order',()=>{
  const names=Object.keys(SUBCLASSES);
  let count=0;
  for(const [i,a] of names.entries())for(const b of names.slice(i+1)){
    for(let n=1;n<=19;n++)for(let m=1;n+m<=20;m++){
      const left=row(a,n),right=row(b,m);
      const plan=slotPlan([left,right]);
      assert.deepEqual(plan,slotPlan([right,left]));
      const total=weight(left)+weight(right);
      assert.deepEqual(plan.slots,total?FULL_CASTER_SLOTS[total]:{});
      const pact=[left,right].find(t=>t.name==='Warlock');
      assert.deepEqual(plan.pact,pact?getSpellSlots('Warlock',pact.level):undefined);
      count++;
    }
  }
  assert.equal(count,14820);
});
test('all cross-class specialist pairs at 3+3, 5+5, 11+9 and 9+11',()=>{
  const variants=Object.entries(SUBCLASSES).flatMap(([name,subs])=>subs.map(sub=>row(name,3,sub)));
  let pairs=0;
  for(const [i,a] of variants.entries())for(const b of variants.slice(i+1)){
    if(a.name===b.name)continue;
    pairs++;
    for(const [n,m] of [[3,3],[5,5],[11,9],[9,11]]){
      const rows=[{...a,level:n},{...b,level:m}];
      const [x,y]=rows.map(weight);
      const plan=slotPlan(rows);
      assert.deepEqual(plan,slotPlan([...rows].reverse()));
      if(x&&y)assert.deepEqual(plan.slots,FULL_CASTER_SLOTS[x+y]);
      assert.equal(attacks(rows),Math.max(...rows.map(r=>attacks([r]))));
      const uses=resources([],rows,abilities);
      assert.equal(new Set(uses.map(u=>u.id)).size,uses.length);
      assert.ok(uses.every(u=>u.max>0&&u.remaining===u.max));
    }
    const spells=applyGrants(applyGrants([],a,a.name),b,a.name);
    assert.deepEqual(applyGrants(spells,a,a.name),spells);
    assert.equal(new Set(spells.map(s=>s.castingClass+'/'+s.name)).size,spells.length);
  }
  assert.equal(pairs,1345);
});
test('2025 Artificer advancement, training, legacy conversion and specialist grants',()=>{
  const prepared=[2,3,4,5,6,6,7,7,9,9,10,10,11,11,12,12,14,14,15,15];
  for(let n=1;n<=20;n++){
    assert.equal(capacity(row('Artificer',n)),prepared[n-1]);
    assert.equal(getPhb2024CantripBudget('Artificer',n),n>=14?4:n>=10?3:2);
  }
  for(const [sub,levels] of Object.entries(lists)){
    const spells=applyGrants([],row('Artificer',17,sub),'Wizard');
    assert.deepEqual(spells.map(s=>s.name),['Mending',...Object.values(levels).flat()]);
    assert.ok(spells.every(s=>s.prepared&&s.spellBudgetExempt&&s.castingClass==='Artificer'));
  }
  assert.deepEqual(itemLimits(9,'Armorer'),{items:4,plans:6,armor:1,attunement:3});
  assert.deepEqual(training(base,'Artificer','','').toolProficiencies,["Tinker's Tools"]);
  assert.ok(entrySkills(base,'Artificer').includes('Arcana'));
  const a=upgradeArtificer({...base,class:'Artificer',level:20,subclass:'Armorer',abilities});
  assert.ok(a.classFeatures?.some(f=>f.name==='Advanced Artifice'));
  assert.ok(a.armorProficiencies?.includes('Heavy armor'));
  const depleted={...a,abilityUses:a.abilityUses?.map(u=>({...u,remaining:0}))};
  for(const attunedItems of [0,1])assert.equal(rest({...depleted,attunedItems},false).abilityUses?.find(u=>u.name==='Flash of Genius')?.remaining,attunedItems?3:1);
});
test('all terrains restore prior spell states and keep another caster’s copies',()=>{
  const blur={...SPELL_LIST.find(s=>s.name==='Blur')!,id:'mine',prepared:false,castingClass:'Druid'};
  const d=row('Druid',10,'Circle of the Land');
  for(const land of ['Arid','Polar','Temperate','Tropical'] as const){
    const list=applyGrants([blur,{...blur,id:'other',castingClass:'Wizard'}],d,'Wizard',land);
    assert.equal(list.filter(s=>s.grantSource==='Druid').length,7);
    assert.equal(list.find(s=>s.id==='other')?.prepared,false);
    const cleared=applyGrants(list,row('Druid',10),'Wizard');
    assert.equal(cleared.find(s=>s.id==='mine')?.prepared,false);
    assert.equal(cleared.length,3);
  }
});
test('Wild Shape cost, Natural Recovery limits, spent bits and rest refresh',()=>{
  const c=syncBenefits({...base,class:'Druid',level:6,subclass:'Circle of the Land',spellcasting:{...base.spellcasting,slots:{1:{total:4,expended:10},2:{total:3,expended:4}}}});
  assert.equal(useLandMagic(c).wildShape?.usesExpended,1);
  assert.equal(useLandMagic(c,true),c);
  assert.equal(recoverLandSlots(c,[1,1,2]),c);
  assert.equal(recoverLandSlots(c,[1,1,1]),c);
  const next=recoverLandSlots(c,[1,2]);
  assert.equal(next.spellcasting.slots[1].expended,8);
  assert.equal(next.spellcasting.slots[2].expended,0);
  assert.equal(recoverLandSlots(next,[1]),next);
  assert.equal(recoverLandSlots(rest(next,true),[1]).spellcasting.slots[1].expended,0);
});
test('conditional temporary HP, distinct psionic pools and nonstacking attacks',()=>{
  const c={...base,abilities,class:'Artificer',level:12,subclass:'Armorer',classes:[row('Artificer',5,'Armorer'),row('Warlock',7,'Fiend Patron')],armorModel:'Guardian' as const,equippedArmor:'Plate',hp:{current:10,max:20,temp:0}};
  assert.equal(tempBenefit(c,'Guardian').hp.temp,5);
  assert.equal(tempBenefit({...c,hp:{...c.hp,current:11}},'Guardian').hp.temp,0);
  assert.equal(tempBenefit(c,'Fiend Patron').hp.temp,9);
  assert.equal(tempBenefit(tempBenefit(c,'Fiend Patron'),'Guardian').hp.temp,9);
  const psion=resources([],[row('Fighter',5,'Psi Warrior'),row('Rogue',9,'Soulknife')]);
  assert.deepEqual(psion.filter(r=>r.name.endsWith('Energy Dice')).map(r=>r.max),[6,8]);
  assert.equal(attacks([row('Fighter',11),row('Artificer',9,'Armorer')]),3);
});

import {activeResistances,wardDamage} from '@/lib/conditional';
import {defense} from '@/lib/defense';
test('switching star map and Bard discoveries respects ownership, spell levels and class limits',()=>{
  const c=syncBenefits({...base,class:'Bard',subclass:'College of Lore',level:9,classes:[row('Bard',6,'College of Lore'),row('Druid',3,'Circle of the Stars')],subclassSelections:{map:'Held',lore1:'Fireball',lore2:'Wish'}});
  assert.deepEqual(c.spellcasting.spells.map(s=>s.name),['Fireball','Speak with Animals','Guidance','Guiding Bolt']);
  const stowed=syncBenefits({...c,subclassSelections:{map:'Stowed',lore1:'Fireball',lore2:'Guidance'}});
  assert.deepEqual(stowed.spellcasting.spells.map(s=>s.name),['Fireball','Speak with Animals','Guidance']);
  assert.equal(stowed.spellcasting.spells[2].castingClass,'Bard');
});
test('ward before temporary HP, rest events and nonstacking defenses',()=>{
  const c={...base,abilities,class:'Wizard',subclass:'Abjurer',level:13,classes:[row('Wizard',3,'Abjurer'),row('Warlock',10,'Celestial Patron')],arcaneWard:6,hp:{max:24,current:22,temp:4}};
  const after=wardDamage(c,11);
  assert.equal(after.arcaneWard,0);
  assert.deepEqual(after.hp,{max:24,current:21,temp:0});
  assert.equal(rest(after,false).hp.temp,12);
  assert.equal(rest(after,true).arcaneWard,undefined);
  assert.deepEqual(activeResistances(c),['Radiant']);
  assert.equal(defense([row('Bard',3,'College of Dance'),row('Monk',3)],abilities),16);
  const wizard={...base,class:'Wizard',subclass:'Diviner',level:14};
  const rolled=rest(wizard,true);
  assert.equal(rolled.portent?.length,3);
  assert.ok(rolled.portent?.every(n=>n>=1&&n<=20));
  assert.deepEqual(rest(rolled,false).portent,rolled.portent);
});
