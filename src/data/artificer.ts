// 2025 Eberron progression. The descriptions are compact play aids.
const core:Record<number,string[][]>={
  1:[['Spellcasting','Use Intelligence, a tool focus and the prepared spell table. Change a cantrip on a Long Rest.'],['Tinker’s Magic','Know Mending. Create temporary gear with Tinker’s Tools until your next Long Rest.']],
  2:[['Replicate Magic Item','Choose plans and create items after a Long Rest. Track the limits under Features.']],
  6:[['Magic Item Tinker','Charge, drain or transmute a replicated item. Transmutation refreshes on a Long Rest.']],
  7:[['Flash of Genius','React to a failed save or ability check within 30 feet. Add your Intelligence modifier (minimum +1).']],
  10:[['Magic Item Adept','Attune to four items.']],
  11:[['Spell-Storing Item','Store a level 1–3 Artificer action spell without consumed materials.']],
  14:[['Advanced Artifice','Attune to five items. A Short Rest restores one Flash of Genius.']],
  18:[['Magic Item Master','Attune to six items.']],
  19:[['Epic Boon','Choose an eligible feat.']],
  20:[['Soul of Artifice','At zero HP, trade eligible replicas for 20 HP each. While attuned, refresh Flash of Genius on a Short Rest.']],
};
for(const n of [4,8,12,16])core[n]=[['Ability Score Improvement','Choose an ability increase or an eligible feat.']];
export const artificerLevels=Object.fromEntries(Object.entries(core).map(([n,rows])=>[n,rows.map(([name,desc])=>({name,desc}))]));
const specialists:Record<string,string[][]>={
  Alchemist:[['Experimental Elixir','Prepare elixirs with Alchemist’s Supplies.'],['Alchemical Savant','Boost qualifying healing or damage with Intelligence.'],['Restorative Reagents','Use free Lesser Restoration casts with supplies.'],['Chemical Mastery','Enhanced alchemy and chemical defenses.']],
  Armorer:[['Arcane Armor and Armor Model','Use Smith’s Tools to select Guardian, Infiltrator or Dreadnaught after a rest.'],['Extra Attack','Two attacks per Attack action.'],['Improved Armorer','Gain an additional armor plan and armor replica.'],['Perfected Armor','Unlock the advanced feature for the active model.']],
  Artillerist:[['Eldritch Cannon','Create a mobile cannon and choose its effect on activation.'],['Arcane Firearm','Add 1d8 to one damage roll of an Artificer spell cast through the firearm.'],['Explosive Cannon','Increase cannon damage and unlock detonation.'],['Fortified Position','Manage two cannons and provide cover.']],
  'Battle Smith':[['Battle Ready and Steel Defender','Use Intelligence with magic weapons and command a Steel Defender.'],['Extra Attack','Two attacks per Attack action.'],['Arcane Jolt','On a qualifying hit, add damage or heal once per turn.'],['Improved Defender','Increase Arcane Jolt and improve the defender.']],
  Cartographer:[['Adventurer’s Atlas and Mapping Magic','Create linked maps on a Long Rest and track free Faerie Fire casts.'],['Guided Precision','Once per turn, add Intelligence to qualifying damage.'],['Ingenious Movement','Use mapping magic to improve mobility.'],['Superior Atlas','Extend the benefits of your linked maps.']],
};
export function specialistFeatures(sub:string,level:number){
  const entry=specialists[sub]?.[[3,5,9,15].indexOf(level)];
  return entry?[{name:entry[0],desc:entry[1]}]:[];
}
export function itemLimits(level:number,sub:string){
  const tier=[2,6,10,14,18].filter(n=>level>=n).length;
  const armor=Number(level>=9&&sub==='Armorer');
  return {plans:tier?tier+3+armor:0,items:tier?tier+1+armor:0,armor,attunement:3+[10,14,18].filter(n=>level>=n).length};
}
