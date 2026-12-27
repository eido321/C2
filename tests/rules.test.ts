import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import { INITIAL_CHARACTER, type ClassTrack } from '@/types';
import {advance, unmet, slotPlan, classPicks, capacity, rest, pools, carryingCapacity, training} from '@/lib/classes';
import {defense, recalculateAC} from '@/lib/defense';
import {resources} from '@/lib/resources';
import {applyGrants} from '@/lib/grants';
import {featOptions,featBlock} from '@/lib/featRules';
import {FEAT_LIST} from '@/data/feats';
import {SUBCLASSES} from '@/config/constants';
import {getSubclassFeaturesForLevel} from '@/data/subclassFeatures';
import {getWildShapeRules} from '@/data/wildShape';
import {parseCharacterFromJsonText} from '@/lib/importCharacterJSON';
import {ARMOR_LIST,computeAC,effectiveWalkingSpeedFt} from '@/data/armor';
import {SHOP_ITEMS} from '@/data/phb2024ShopCatalog';
import {BACKGROUND_LIST} from '@/data/backgrounds';
import {RACE_LIST} from '@/data/races';
import {CLASS_GOLD_INSTEAD_GP,CLASS_PACK_EXTRA_GP} from '@/data/startingWealth';
import {currencyFromCp,getTotalCp,trySpendCp} from '@/lib/characterCurrency';
import {weaponReference} from '@/data/weaponReference';
import {SPELL_LIST} from '@/data/spells';
import grants from '@/data/subclassGrants.json';
import eq from './equipment.json';

const base=INITIAL_CHARACTER;
const abilities={str:14,dex:16,con:18,wis:14,int:14,cha:16};
const track=(name:string,level:number,subclass=''):ClassTrack=>({name,level,subclass});
test('multiclass prerequisites, starting proficiencies and import invariants',()=>{
  const c={...base,abilities};
  assert.deepEqual(unmet(c,'Paladin'),[]);
  assert.equal(unmet(base,'Monk').length,3);
  assert.throws(()=>advance({...c,level:20},'Druid',''));
  const next=advance(c,'Rogue','');
  assert.throws(()=>parseCharacterFromJsonText(JSON.stringify({...c,classes:next})));
  assert.deepEqual(parseCharacterFromJsonText(JSON.stringify({...c,classes:next,level:2})).classes,next);
  const add=training(c,'Rogue','Acrobatics','');
  assert.equal(add.skills.find(s=>s.name==='Acrobatics')?.proficient,true);
  assert.ok(add.toolProficiencies.includes("Thieves' Tools"));
  assert.ok(!training(c,'Fighter','','').armorProficiencies.includes('Heavy armor'));
});
test('shared caster levels round by class, single caster retains its own table, pact spending migrates',()=>{
  const ek=track('Fighter',5,'Eldritch Knight');
  assert.deepEqual(slotPlan([ek,track('Monk',3)]).slots,{1:3});
  assert.deepEqual(slotPlan([ek,track('Wizard',2),track('Ranger',3)]).slots,{1:4,2:3,3:2});
  const c={...base,class:'Warlock',level:3,spellcasting:{...base.spellcasting,slots:{2:{total:2,expended:2}}}};
  const plan=pools(c,[track('Warlock',3),track('Bard',1)]);
  assert.equal(plan.pactSlots?.[2].expended,2);assert.equal(plan.slots[1].expended,0);
});
test('all PHB subclass unlocks, level 3–20',()=>{
  const levels:Record<string,number[]>={
    Artificer:[3,5,9,15],Barbarian:[3,6,10,14],Bard:[3,6,14],Cleric:[3,6,17],Druid:[3,6,10,14],Fighter:[3,7,10,15,18],
    Monk:[3,6,11,17],Paladin:[3,7,15,20],Ranger:[3,7,11,15],Rogue:[3,9,13,17],
    Sorcerer:[3,6,14,18],Warlock:[3,6,10,14],Wizard:[3,6,10,14]};
  for(const [cls,milestones] of Object.entries(levels)) for(const sub of SUBCLASSES[cls]){
    if(sub==='Nature Domain')continue;
    for(let n=1;n<=20;n++){
      const f=getSubclassFeaturesForLevel(cls,sub,n);
      assert.equal(f.length>0,milestones.includes(n),sub+' at '+n);
      assert.ok(f.every(r=>r.desc && !r.desc.includes('not scripted')));
    }
  }
  assert.match(getSubclassFeaturesForLevel('Barbarian','Path of the Berserker',3)[0].desc,/Reckless Attack/);
});
test('all subclass grants map to spells and merge without duplication',()=>{
  for(const [sub,rows] of Object.entries(grants))for(const [n,names] of Object.entries(rows)){
    const cls=Object.keys(SUBCLASSES).find(k=>SUBCLASSES[k].includes(sub))!;
    const t=track(cls,+n,sub);
    assert.ok(cls && names.every(name=>SPELL_LIST.some(s=>s.name===name)));
    const once=applyGrants([],t,cls);
    assert.ok(once.every(s=>s.prepared&&s.spellBudgetExempt));
    assert.deepEqual(applyGrants(once,t,cls),once);
  }
});
test('third caster picks are based on subclass level',()=>{
  for(const [cls,sub] of [['Rogue','Arcane Trickster'],['Fighter','Eldritch Knight']]){
    let picks=0;
    for(let n=3;n<=20;n++){
      const t=track(cls,n,sub);
      picks+=classPicks(t).spells;
      assert.equal(capacity(t),picks);
      assert.equal(classPicks(t).maxSpellLevel,n>=19?4:n>=13?3:n>=7?2:1);
    }
    assert.equal(picks,13);
  }
});
test('Wild Shape and Moon caps',()=>{
  for(let n=2;n<=20;n++){
    const normal=getWildShapeRules(n,'Circle of the Sea');
    assert.equal(normal.maxCr,n>=8?1:n>=4?.5:.25);
    assert.equal(normal.allowFly,n>=8);
    assert.equal(normal.allowSwim,true);
    assert.equal(normal.usesPerRest,n>=17?4:n>=6?3:2);
    if(n>=3)assert.equal(getWildShapeRules(n,'Circle of the Moon').maxCr,Math.floor(n/3));
  }
});
test('rest, exhaustion and class recovery keep manual tracks intact',()=>{
  const before=resources([],[track('Fighter',3)]);
  const after=resources(before.map(a=>({...a,remaining:0})),[track('Fighter',4)]);
  assert.equal(after.find(a=>a.name==='Second Wind')?.remaining,1);
  const c={...base,abilityUses:after,exhaustion:2,hp:{max:10,current:2,temp:3}};
  assert.equal(rest(c,false).abilityUses?.[0].remaining,2);
  assert.equal(rest(c,true).exhaustion,1);assert.equal(rest(c,true).hp.temp,0);
  assert.equal(rest({...c,hp:{...c.hp,current:0}},true).hp.current,0);
  assert.equal(resources([{...before[0],max:9}],[track('Fighter',10)])[0].max,9);
});
test('armor, shield, competing unarmored formulas, overrides and carrying',()=>{
  const rows=[track('Monk',4),track('Barbarian',2)];
  assert.equal(defense(rows,abilities),17);
  assert.equal(defense(rows,abilities,'',true),19);
  assert.equal(defense(rows,abilities,'Plate',true),20);
  assert.equal(computeAC('Shield',true,2),14);
  assert.equal(effectiveWalkingSpeedFt('30ft','Plate',14),20);
  assert.equal(recalculateAC({...base,ac:24},abilities),24);
  assert.equal(carryingCapacity({...base,abilities}),210);
});
test('38 weapon prices, weights, mastery and 13 armor entries',()=>{
  for(const [name,[cp,w,d,m,st]] of Object.entries(eq)){
    if(typeof d==='string'){
      const item=SHOP_ITEMS.find(i=>i.name===name)!;
      assert.deepEqual([item.costCp,item.weightLb],[cp,w],name);
      assert.equal(weaponReference(name),d+' · Mastery: '+m);
    }else{
      const a=ARMOR_LIST.find(x=>x.name===name)!;
      assert.deepEqual([parseInt(a.cost.replace(',',''))*100,parseFloat(a.weight),a.acBase,a.strRequirement??0,a.stealthDisadvantage],[cp,w,d,m,st],name);
    }
  }
});
test('starting wealth and currency',()=>{
  const names=['Barbarian','Bard','Cleric','Druid','Fighter','Monk','Paladin','Ranger','Rogue','Sorcerer','Warlock','Wizard'];
  assert.deepEqual(names.map(n=>CLASS_GOLD_INSTEAD_GP[n]),[75,90,110,50,155,50,150,150,100,50,100,55]);
  assert.deepEqual(names.map(n=>CLASS_PACK_EXTRA_GP[n]),[15,19,7,9,4,11,9,7,8,28,15,5]);
  for(let i=0;i<10000;i+=29)assert.equal(getTotalCp({...base,currency:currencyFromCp(i)}),i);
  assert.equal(trySpendCp({...base,currency:currencyFromCp(100)},101),null);
});
test('16 PHB backgrounds and species speed',()=>{
  const text=readFileSync('docs/rules_copypaste.md','utf8').replaceAll('’',"'");
  const sections=text.split(/\nAbility Scores: /).slice(1,17);
  assert.equal(BACKGROUND_LIST.length,16);
  BACKGROUND_LIST.forEach((b,i)=>{
    const part=sections[i].split('Equipment:')[0].toLowerCase();
    const scores=part.split('\n')[0].split(', ').map(s=>s.slice(0,3));
    assert.deepEqual([...b.abilityScores].sort(),scores.sort(),b.name);
    for(const label of [b.feat,...b.skills])assert.ok(part.includes(label.toLowerCase()),b.name+': '+label);
  });
  assert.equal(RACE_LIST.length,10);
  for(const r of RACE_LIST)assert.equal(r.speed,r.name==='Goliath'?35:30);
});
test('feat gating and ability choices',()=>{
  const find=(n:string)=>FEAT_LIST.find(f=>f.name===n)!;
  assert.ok(featBlock(base,find('Grappler'),4));
  assert.equal(featBlock({...base,abilities},find('Grappler'),4),'');
  assert.ok(featBlock(base,find('Boon of Speed'),18));
  assert.deepEqual(featOptions(base,find('Grappler')).map(a=>a.id),['str','dex']);
});

test('multiclass orders preserve notes, bookmarks and class languages',()=>{
  const c={...INITIAL_CHARACTER, languages:'Common', clericDevotion:{deityId:null,notes:'saved'},wildShape:{bookmarkedBeastIds:['cat'],usesExpended:1}};
  const d=training(c,'Druid','','','warden');
  assert.deepEqual(d.wildShape?.bookmarkedBeastIds,['cat']);
  assert.equal(d.languages,'Common, Druidic');
  assert.ok(d.armorProficiencies.includes('Medium armor'));
  assert.ok(d.weaponProficiencies.includes('Martial weapons'));
  const p=training(c,'Cleric','','','protector');
  assert.equal(p.clericDevotion?.notes,'saved');
  assert.ok(p.armorProficiencies.includes('Heavy armor'));
  assert.equal(training(c,'Rogue','','','','Giant').languages,"Common, Thieves' Cant, Giant");
});
