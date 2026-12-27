import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spellLookup,featLookup,referenceUrl,spellInfo} from '@/lib/reference';
import invocations from '@/data/invocations.json';

test('2024 corrections and multiline spell conditions',()=>{
  assert.equal(spellLookup.size,391);
  for(const name of ['conjure elemental','conjure minor elementals','conjure fey']){
    const die=name==='conjure fey'?'1d12':'1d8';
    assert.ok(spellLookup.get(name)?.description.includes('increases by '+die+' for each spell slot'));
  }
  for(const name of ['animal shapes','shapechange','polymorph','true polymorph'])
    assert.ok(spellLookup.get(name)?.description.includes('expire when the spell ends'));
  assert.equal(spellInfo['Flaming Sphere'].school,'Evocation');
  assert.match(spellLookup.get('counterspell')!.castingTime,/Material components/);
  assert.match(spellLookup.get('hellish rebuke')!.castingTime,/60 feet/);
  assert.match(spellInfo.Revivify.components,/300/);
});
test('reference variants and feat prerequisites',()=>{
  assert.equal(featLookup.size,77);
  assert.match(featLookup.get('grappler')!.description,/once per turn/);
  assert.doesNotMatch(featLookup.get('poisoner')!.description,/until until/);
  assert.equal(invocations.length,28);
  assert.equal(referenceUrl('feat','Magic Initiate (Wizard)'),'https://www.aidedd.org/feat/magic-initiate');
  assert.equal(referenceUrl('invocation','Devil’s Sight'),'https://www.aidedd.org/invocation/devil-s-sight');
});
import itemRules from '@/data/itemRules.json';
import creatureRules from '@/data/creatureRules.json';
import creatures from '@/data/creatureIndex.json';
test('SRD content is complete by heading and aligns with creature metadata',()=>{
  assert.equal(Object.keys(itemRules).length,258);
  assert.equal(Object.keys(creatureRules).length,330);
  for(const entry of Object.values(itemRules))assert.ok(entry.body.length>60&&!entry.body.includes('�'),entry.title);
  for(const [name,entry] of Object.entries(creatureRules)){
    const [,cr,,,ac,hp]=creatures.find(x=>x[0]===name)!;
    for(const s of ['AC '+ac+' ','HP '+hp+' ','CR '+cr+' ','Speed','Str ','Dex ','Con ','Int ','Wis ','Cha ','Senses','Languages',name==='Shrieker Fungus'?'Reactions':'Actions'])
      assert.ok(entry.body.includes(s),name+' missing '+s);
  }
});
import creatureNotes from '@/data/creatureNotes.json';
import itemNotes from '@/data/itemNotes.json';
import items from '@/data/itemIndex.json';
test('supplemental data covers every monster and marks unsupported items',()=>{
  assert.equal(Object.keys(creatureNotes).length,168);
  const notes:Record<string,{body:string}>=creatureNotes;
  for(const [name,cr,,,ac,hp] of creatures){
    if(Object.hasOwn(creatureRules,name))continue;
    for(const value of ['AC '+ac+' ','HP '+hp+' ','CR '+cr+' ','Speed','Str ','Dex ','Con ','Int ','Wis ','Cha ','Senses','Languages','Actions'])
      assert.ok(notes[name].body.includes(value),name+' missing '+value);
  }
  assert.equal(items.filter(([n])=>!Object.hasOwn(itemRules,String(n))&&!Object.hasOwn(itemNotes,String(n))).length,10);
  assert.match(itemNotes['Alchemy Jug'].body,/12 salt water/);
});
