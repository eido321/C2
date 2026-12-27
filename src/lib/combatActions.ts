import type {Character,Spell} from '@/types';
import {combatInfo,spend} from './encounter';
import {benefits} from './choices';
import {getModifier} from './utils';
import {filterBeastsForWildShape,getWildShapeRules,WILD_SHAPE_BEASTS} from '@/data/wildShape';

export function shapes(c:Character){
 const {level,has}=combatInfo(c);
 const rules=getWildShapeRules(level('Druid'),has('Circle of the Moon')?'Circle of the Moon':'');
 return filterBeastsForWildShape(WILD_SHAPE_BEASTS,rules).filter(b=>c.wildShape?.bookmarkedBeastIds.includes(b.id));
}
export function transform(c:Character,id?:string):Character{
 const {level,has,blocked,e}=combatInfo(c);
 const n=level('Druid'),moon=has('Circle of the Moon');
 const ws=c.wildShape??{usesExpended:0,bookmarkedBeastIds:[]};
 if(blocked||e.bonus||e.dc||n<2||ws.usesExpended>=getWildShapeRules(n,'').usesPerRest)return c;
 const beast=shapes(c).find(b=>b.id===id);
 if(id&&!beast)return c;
 const temp=Math.max(c.hp.temp,n*(moon?3:1));
 return {...c,hp:{...c.hp,temp},wildShape:{...ws,usesExpended:ws.usesExpended+1},
   encounter:c.encounter?{...e,bonus:true,beast:beast?.id??'other',notice:(beast?.name??'Wild Shape')+' · '+temp+' temporary HP'}:undefined};
}
export function combatSpells(c:Character){
 return c.spellcasting.spells.filter(s=>(!s.level||s.prepared)&&/^(?:1 )?(?:bonus action|action|reaction)\b/i.test(s.castingTime)&&!/^Divine Smite$/i.test(s.name));
}
export function cast(c:Character,s:Spell,pool:'slot'|'pact'|'free'='slot',tier=s.level):Character{
 const {e,level,has,rage,blocked,limit}=combatInfo(c);
 if(!c.encounter||!combatSpells(c).includes(s)||blocked||rage||e.dc)return c;
 if(e.beast&&level('Druid')<18&&!(has('Circle of the Moon')&&s.grantSource==='Druid'&&['Cure Wounds','Moonbeam','Starry Wisp','Conjure Animals','Fount of Moonlight','Mass Cure Wounds'].includes(s.name)))return c;
 const reaction=/reaction/i.test(s.castingTime.split(',')[0]),bonus=/bonus action/i.test(s.castingTime);
 if(reaction?e.reaction:bonus?e.bonus:e.magic||e.used>=(e.surge?limit/2:1))return c;
 const action=!reaction&&!bonus;
 let next=c;
 const paid=s.level>0&&pool!=='free';
 if(paid){
   if(e.slotCast||tier<s.level||!Number.isInteger(tier))return c;
   const pact=pool==='pact';
   const slots={...(pact?c.pactSlots:c.spellcasting.slots)};
   const row=slots[tier];
   if(!row||!((1<<row.total)-1&~row.expended))return c;
   slots[tier]={...row,expended:row.expended|(row.expended+1)};
   next=pact?{...c,pactSlots:slots}:{...c,spellcasting:{...c.spellcasting,slots}};
 }else if(pool==='free'){
   if(/^Hunter['’]s Mark$/.test(s.name)&&level('Ranger')){
     const used=spend(c,'Favored Enemy');if(!used)return c;next=used;
   }else if(s.isFree&&!s.freeUsed)next={...c,spellcasting:{...c.spellcasting,spells:c.spellcasting.spells.map(r=>r===s?{...r,freeUsed:true}:r)}};
   else return c;
 }else if(pool!=='slot'||tier!==0)return c;
 const detail=[s.name,paid?'slot '+tier:pool==='free'?'free cast':'cantrip'];
 if(has('Draconic Sorcery')&&s.grantSource==='Sorcerer')detail.push('Draconic Spells');
 if(s.isConcentration)detail.push('concentrating');
 if(benefits(c).feat('Healer')&&paid&&['Cure Wounds','Healing Word','Mass Healing Word','Mass Cure Wounds'].includes(s.name))detail.push('Healer · reroll healing dice showing 1 once');
 if(has('Life Domain')&&paid&&['Healing Word','Cure Wounds','Mass Healing Word','Mass Cure Wounds'].includes(s.name))detail.push('Disciple of Life +'+(tier+2)+' healing on cast');
 if(has('Alchemist')&&level('Artificer')>=5&&['Healing Word','Cure Wounds','Fire Bolt','Ray of Sickness'].includes(s.name))detail.push('Alchemical Savant +'+Math.max(1,getModifier(c.abilities.int))+' to one roll with alchemist’s supplies');
 if(has('Evoker')&&level('Wizard')>=3&&!s.level&&(!s.castingClass||s.castingClass==='Wizard')&&/damage/i.test(s.description))detail.push('Potent Cantrip · half damage on a miss or successful save for damaging cantrips');
 if(has('Arcane Trickster')&&s.name==='Mage Hand')detail.push('Mage Hand Legerdemain · invisible hand');
 if(benefits(c).feat('Spell Sniper')&&/spell attack/i.test(s.description))detail.push('Spell Sniper · ignore half and three-quarters cover');
 return {...next,encounter:{...e,used:action?e.used+(e.surge?limit/2:limit):e.used,magic:e.magic||action,
  slotCast:e.slotCast||paid,reaction:e.reaction||reaction,bonus:e.bonus||bonus,concentrating:e.concentrating||s.isConcentration,
  focus:s.isConcentration?s.name:e.focus,notice:detail.join(' · ')}};
}
export function spellsAvailable(c:Character,s:Spell){
 const options:{label:string,pool:'slot'|'pact'|'free',tier:number}[]=[];
 if(!s.level)options.push({label:'Cantrip',tier:0,pool:'slot'});
 else{
  if(s.isFree||(/^Hunter['’]s Mark$/.test(s.name)&&combatInfo(c).level('Ranger')))options.push({label:'Free cast',tier:s.level,pool:'free'});
  for(const pool of ['slot','pact'] as const)for(const [n,r] of Object.entries(pool==='slot'?c.spellcasting.slots:c.pactSlots??{})){
   if(+n>=s.level&&r.total)options.push({pool,tier:+n,label:(pool==='pact'||(!c.classes&&c.class==='Warlock')?'Pact ':'Slot ')+n});
  }
 }
 return options.filter(o=>cast(c,s,o.pool,o.tier)!==c);
}
export function maneuvers(c:Character){
 const {e,level,has,blocked}=combatInfo(c);
 const actions:{label:string,tip:string,next:Character}[]=[];
 if(!c.encounter||blocked||e.dc)return actions;
 const b=benefits(c);
 function add(label:string,tip:string,cost:string,bonus=false,amount=1){
   if(bonus&&e.bonus)return;
   let next=c;
   for(let i=0;i<amount;i++){
     const paid=spend(next,cost);if(!paid)return;
     next=paid;
   }
   actions.push({label,tip,next:{...next,encounter:{...e,bonus:e.bonus||bonus,notice:label+' · '+tip}}});
 }
 if(e.round===1&&!e.used&&!e.bonus&&b.feat('Inspiring Leader')&&c.hp.temp<c.level+Math.max(getModifier(c.abilities.cha),getModifier(c.abilities.wis))){
   const temp=c.level+Math.max(getModifier(c.abilities.cha),getModifier(c.abilities.wis));
   actions.push({label:'Inspiring Leader · after rest',tip:'Only at the end of a short or long rest. Record your own temporary HP, up to five allies track theirs separately.',next:{...c,hp:{...c.hp,temp},encounter:{...e,notice:'Inspiring Leader · '+temp+' temporary HP after rest'}}});
 }
 if(level('Bard'))add('Bardic Inspiration','Give an ally within 60 feet a d'+(level('Bard')>=15?12:level('Bard')>=10?10:level('Bard')>=5?8:6)+(has('College of Valor')?' · Combat Inspiration can add to weapon or unarmed damage, or AC as a reaction.':'.'),'Bardic Inspiration',true);
 if(level('Monk')>=2)add('Flurry of Blows',(level('Monk')>=10?'Three':'Two')+' bonus unarmed strikes. Resolve separately.'+(has('Warrior of the Open Hand')?' On a hit choose Addle, Push, or Topple.':''),'Focus Points',true);
 if(has('Oath of Devotion')&&!e.used&&!e.magic&&!e.sacredEnd)add('Sacred Weapon','Spend Channel Divinity at the start of the Attack action. Apply to your chosen melee weapon.','Channel Divinity (Paladin)');
 if(has('Life Domain')&&e.used===0&&!e.magic)add('Preserve Life','Distribute up to '+(5*level('Cleric'))+' HP among Bloodied creatures within 30 feet. No target can exceed half HP.','Channel Divinity (Cleric)');
 if(level('Sorcerer')&&!e.innateEnd)add('Innate Sorcery','For 1 minute, +1 to Sorcerer save DC and advantage on Sorcerer spell attacks.','Innate Sorcery',true);
 if(has('Alchemist'))add('Drink Experimental Elixir','One prepared elixir used. Apply the selected effect at the table.','Experimental Elixir',true);
 if(b.luck>(c.luckSpent??0))actions.push({label:'Lucky',tip:'Spend a Luck Point for advantage on your test or disadvantage on an attack against you.',next:{...c,luckSpent:(c.luckSpent??0)+1,encounter:{...e,notice:'Luck Point spent · roll the extra d20.'}}});
 if(has('Fiend Patron')){
   const temp=Math.max(c.hp.temp,level('Warlock')+getModifier(c.abilities.cha),1);
   if(temp>c.hp.temp)actions.push({label:'Dark One’s Blessing',tip:'After you reduce an enemy to 0 HP or another creature does so within 10 feet of you.',next:{...c,hp:{...c.hp,temp},encounter:{...e,notice:'Dark One’s Blessing · '+temp+' temporary HP'}}});
 }
 for(const {label,next} of actions){
   if(label==='Preserve Life'){next.encounter!.used=combatInfo(c).limit;next.encounter!.magic=true}
   if(label==='Sacred Weapon')next.encounter!.sacredEnd=e.round+99;
   if(label==='Innate Sorcery')next.encounter!.innateEnd=e.round+9;
 }
 return actions;
}