import type { AbilityUseTrack, ClassTrack, Character } from '@/types';

// Primary uses only. Purchasing extra uses with other resources remains a player choice.
type Limit = [number,string,('wis'|'cha'|'int')?,('short'|'long')?];
const specialistUses:Record<string,Limit[]>={
  'Path of the Berserker':[[14,'Intimidating Presence']],
  'Path of the Zealot':[[10,'Zealous Presence'],[14,'Rage of the Gods']],
  'College of Glamour':[[3,'Beguiling Magic'],[6,'Mantle of Majesty'],[14,'Unbreakable Majesty',undefined,'short']],
  'Light Domain':[[17,'Corona of Light','wis']],
  'Circle of the Moon':[[10,'Moonlight Step','wis']],
  'Circle of the Stars':[[3,'Star Map · Guiding Bolt','wis'],[6,'Cosmic Omen','wis']],
  'Battle Master':[[7,'Know Your Enemy']],
  'Psi Warrior':[[3,'Telekinetic Movement',undefined,'short'],[7,'Psi-Powered Leap',undefined,'short'],[15,'Bulwark of Force'],[18,'Telekinetic Master']],
  'Warrior of Mercy':[[11,'Flurry of Healing and Harm','wis'],[17,'Hand of Ultimate Mercy']],
  'Warrior of the Open Hand':[[6,'Wholeness of Body','wis']],
  'Oath of Devotion':[[20,'Holy Nimbus']],
  'Oath of Glory':[[15,'Glorious Defense','cha'],[20,'Living Legend']],
  'Oath of the Ancients':[[15,'Undying Sentinel'],[20,'Elder Champion']],
  'Oath of Vengeance':[[20,'Avenging Angel']],
  'Fey Wanderer':[[15,'Misty Wanderer','wis']],
  'Arcane Trickster':[[17,'Spell Thief']],
  Soulknife:[[13,'Psychic Veil'],[17,'Rend Mind']],
  'Aberrant Sorcery':[[18,'Warping Implosion']],
  'Clockwork Sorcery':[[3,'Restore Balance','cha'],[14,'Trance of Order'],[18,'Clockwork Cavalcade']],
  'Draconic Sorcery':[[14,'Dragon Wings']],
  'Wild Magic Sorcery':[[18,'Tamed Surge']],
  'Archfey Patron':[[3,'Steps of the Fey','cha'],[10,'Beguiling Defenses']],
  'Celestial Patron':[[14,'Searing Vengeance']],
  'Fiend Patron':[[6,'Dark One’s Own Luck','cha'],[14,'Hurl Through Hell']],
  'Great Old One Patron':[[6,'Clairvoyant Combatant',undefined,'short']],
  Diviner:[[10,'The Third Eye',undefined,'short']],
  Illusionist:[[6,'Phantasmal Creatures · Summon Beast'],[6,'Phantasmal Creatures · Summon Fey'],[10,'Illusory Self',undefined,'short']],
};
// 2024 Basic Rules class tables. Wild Shape has its own panel.
const limits:Record<string,number[]> = {"Barbarian":[2,2,3,3,3,4,4,4,4,4,4,5,5,5,5,5,6,6,6,6],"Fighter":[2,2,2,3,3,3,3,3,3,4,4,4,4,4,4,4,4,4,4,4],"Cleric":[0,2,2,2,2,3,3,3,3,3,3,3,3,3,3,3,3,4,4,4],"Paladin":[0,0,2,2,2,2,2,2,2,2,3,3,3,3,3,3,3,3,3,3],"Ranger":[2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,6,6,6,6],"Monk":[0,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20],"Sorcerer":[0,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20]};
const labels:Record<string,string>={
  Barbarian:'Rage', Fighter:'Second Wind', Cleric:'Channel Divinity (Cleric)',
  Paladin:'Channel Divinity (Paladin)', Ranger:'Favored Enemy', Monk:'Focus Points', Sorcerer:'Sorcery Points',
};
export function resources(prior: AbilityUseTrack[]=[], rows:ClassTrack[], abilities?:Character['abilities'],attuned=0) {
  const mod=(a:keyof Character['abilities'])=>Math.max(1,Math.floor(((abilities?.[a]??10)-10)/2));
  const current=new Set<string>();
  const next=prior.slice();
  function add(name:string,max:number,recovery:AbilityUseTrack['recovery']){
    if(!max)return;
    const id='class:'+name;
    current.add(id);
    const index=next.findIndex(r=>r.id===id);
    if(index<0) {
      if(!next.some(r=>r.name.toLowerCase()===name.toLowerCase())) next.push({name,id,max,remaining:max,recovery,autoMax:max});
      return;
    }
    const old=next[index];
    if(old.max!==old.autoMax)return;
    next[index]={...old,max,recovery,autoMax:max,remaining:Math.max(0,max-(old.max-old.remaining))};
  }
  for(const {name,level,subclass:sub} of rows){
    if(name==='Artificer'){
      add('Tinker’s Magic',mod('int'),'long');
      if(level>=6)add('Transmute Magic Item',1,'long');
      if(level>=7)add('Flash of Genius',mod('int'),level===20&&attuned>0?'short':level>=14?'one':'long');
      if(level>=11)add('Spell-Storing Item',2*mod('int'),'long');
    }
    if(Object.hasOwn(specialistUses,sub))for(const [min,label,ability,reset] of specialistUses[sub]){
      if(level>=min)add(label,ability?mod(ability):1,reset??'long');
    }
    if(level>=3){
      if(sub==='Alchemist'){
        add('Experimental Elixir',2,'long');
        if(level>=9)add('Restorative Reagents',mod('int'),'long');
      }
      if(sub==='Cartographer')add('Illuminated Cartography',mod('int'),'long');
      if(sub==='Battle Smith'&&level>=9)add('Arcane Jolt',mod('int'),'long');
      if(sub==='War Domain')add('War Priest',mod('wis'),'short');
      if(sub==='Light Domain')add('Warding Flare',mod('wis'),level>=6?'short':'long');
      if(sub==='Gloom Stalker')add('Dreadful Strike',mod('wis'),'long');
      if(sub==='Celestial Patron')add('Healing Light (d6)',level+1,'long');
      if(sub==='Path of the Zealot')add('Warrior of the Gods (d12)',4+[6,12,17].filter(n=>level>=n).length,'long');
      if(sub==='Circle of the Land'&&level>=6){
        add('Natural Recovery · free spell',1,'long');
        add('Natural Recovery · slots',1,'long');
      }
      if(sub==='Battle Master')add('Superiority Dice',level>=15?6:level>=7?5:4,'short');
      if(sub==='Psi Warrior'||sub==='Soulknife')add(sub+' Energy Dice',4+2*Math.floor((level-1)/4),'one');
    }
    if(name==='Bard')add('Bardic Inspiration',mod('cha'),level>=5?'short':'long');
    const max=limits[name]?.[level-1];
    if(max)add(labels[name],max,name==='Monk'?'short':['Ranger','Sorcerer'].includes(name)?'long':'one');
    if(name==='Fighter'&&level>=2)add('Action Surge',level>=17?2:1,'short');
    if(name==='Fighter'&&level>=9)add('Indomitable',level>=17?3:level>=13?2:1,'long');
    if(name==='Paladin')add('Lay on Hands',level*5,'long');
    if(name==='Sorcerer')add('Innate Sorcery',2,'long');
  }
  return next.filter(a=>!a.id?.startsWith('class:') || current.has(a.id) || a.autoMax!==a.max);
}