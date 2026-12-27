import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DND_CLASSES, SUBCLASSES, maxSpellSlotTrackerSlots } from '@/config/constants';
import { INITIAL_CHARACTER } from '@/types';
import { getSpellSlots, isASILevel } from '@/data/levelData';
import { getPhb2024PreparedSpellBudget, getPhb2024CantripBudget, getLevelUpSpellPicks } from '@/data/spellLevelUp';
import { applyCharacterLevelChange, resyncSpellSlotRows } from '@/lib/reconcileCharacterLevel';
import { buildClassFeaturesThroughLevel } from '@/lib/buildClassFeatures';
import { getModifier, getSkillEffectiveBonus } from '@/lib/utils';
import { classDie, hpIncrease } from '@/lib/progression';
import { parseCharacterFromJsonText } from '@/lib/importCharacterJSON';
import { SPELL_CLASS_MAP } from '@/data/spellClasses';
import { SPELL_LIST } from '@/data/spells';
import tables from './casters.json';

// Numeric checks from the 2024 Basic Rules class tables. Each tuple contains
// cantrips, prepared capacity and a string of non-trailing slot counts.
for (const cls of DND_CLASSES) test(cls + ' • levels 1–20', () => {
  let c = { ...INITIAL_CHARACTER, class: String(cls), hitDice: {total:'1'+classDie(cls), remaining:1} };
  const rows = tables[cls as keyof typeof tables];
  for (let level = 1; level <= 20; level++) {
    c = applyCharacterLevelChange(c, level);
    assert.equal(c.proficiencyBonus, 2 + Math.floor((level-1)/4));
    assert.equal(c.hitDice.total, level + classDie(cls));
    assert.equal(c.hitDice.remaining, level);
    assert.equal(isASILevel(cls,level), [4,8,12,16,19,...(cls==='Fighter'?[6,14]:cls==='Rogue'?[10]:[])].includes(level));
    const direct = applyCharacterLevelChange({...INITIAL_CHARACTER, class:cls, hitDice:{total:'1'+classDie(cls),remaining:1}},level);
    assert.deepEqual(c.spellcasting.slots, direct.spellcasting.slots);
    if (rows) {
      const [cantrips, prepared, slots] = rows[level-1];
      assert.equal(getPhb2024CantripBudget(cls,level) ?? 0,cantrips);
      assert.equal(getPhb2024PreparedSpellBudget(cls,level),prepared);
      for(let tier=1;tier<=9;tier++) {
        const total = getSpellSlots(cls,level)[tier] ?? 0;
        assert.equal(total,Number(String(slots)[tier-1] ?? 0), cls+' '+level+' tier '+tier);
        assert.ok(total <= maxSpellSlotTrackerSlots(tier,cls));
      }
      if(level>1){
        const picks = getLevelUpSpellPicks(cls,level-1,level);
        assert.equal(picks.cantrips,Number(cantrips)-Number(rows[level-2][0]));
        assert.equal(picks.spells,cls==='Wizard'?2:Number(prepared)-Number(rows[level-2][1]));
      }
    }
    for (const sub of SUBCLASSES[cls]) {
      const features = buildClassFeaturesThroughLevel(cls,level,sub);
      assert.ok(features.every(f=>f.name && f.acquiredAtLevel! <= level));
    }
  }
  assert.equal(applyCharacterLevelChange(c,21).level,20);
});
test('independent slot boxes survive resync and Pact tier changes',()=>{
  const slots = {...INITIAL_CHARACTER.spellcasting.slots, 1:{total:4,expended:12}};
  assert.equal(resyncSpellSlotRows('Wizard',6,slots)[1].expended,12);
  const next = resyncSpellSlotRows('Warlock',3,{...slots,1:{total:2,expended:3}});
  assert.equal(next[1].total,0);
  assert.deepEqual(next[2],{total:2,expended:3});
});
test('CON, minimum roll, Tough, ability modifiers, overrides',()=>{
  assert.equal(hpIncrease(6,0,1,4,0),10);
  assert.equal(hpIncrease(1,-3,-2,4,2),7);
  assert.equal(getModifier(9),-1);
  assert.equal(getSkillEffectiveBonus({...INITIAL_CHARACTER.skills[0],proficient:true,expert:true},16,4),11);
  assert.equal(applyCharacterLevelChange({...INITIAL_CHARACTER,proficiencyBonus:8},5).proficiencyBonus,8);
});
test('legacy imports, corrupt fields, round trip',()=>{
  assert.equal(parseCharacterFromJsonText('{"name":"Old"}').hp.max,10);
  const c = {...INITIAL_CHARACTER,inventory:'custom 🎲',hiddenTabs:[],abilities:{...INITIAL_CHARACTER.abilities,str:23}};
  assert.deepEqual(JSON.parse(JSON.stringify(parseCharacterFromJsonText(JSON.stringify(c)))),JSON.parse(JSON.stringify(c)));
  for (const row of [null,[],{name:'x',level:21},{name:'x',skills:[null]},{name:'x',weapons:{}},{name:'x',spellcasting:{spells:5}}])
    assert.throws(()=>parseCharacterFromJsonText(JSON.stringify(row)));
});
test('every spell resolves by canonical and legacy name',()=>{
  assert.equal(new Set(SPELL_LIST.map(s=>s.name)).size,SPELL_LIST.length);
  for(const s of SPELL_LIST){
    assert.ok(s.level>=0 && s.level<=9 && s.description && SPELL_CLASS_MAP[s.name]?.length,s.name);
    assert.deepEqual(SPELL_CLASS_MAP[s.name.replaceAll('’',"'")],SPELL_CLASS_MAP[s.name]);
  }
});
