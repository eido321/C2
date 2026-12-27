import {mountSheet} from './sheet-fixture.mjs';
import {test,expect} from '@playwright/test';
const builds={
 Fighter:['Champion','str',10], Rogue:['Arcane Trickster','dex',8], Druid:['Circle of the Moon','wis',8],
 Wizard:['Evoker','int',6],Barbarian:['Path of the Berserker','str',12], Bard:['College of Valor','cha',8],
 Cleric:['Life Domain','wis',8],Monk:['Warrior of the Open Hand','wis',8],Paladin:['Oath of Devotion','cha',10],
 Ranger:['Hunter','wis',10],Sorcerer:['Draconic Sorcery','cha',6],Warlock:['Fiend Patron','cha',8],Artificer:['Alchemist','int',8]
};
const button=(p,name)=>p.getByRole('button',{name,exact:typeof name==='string'});
const click=(p,name)=>button(p,name).first().click();
const cast=['Wizard','Bard','Cleric','Druid','Paladin','Ranger','Sorcerer','Warlock','Artificer'];
for(const [cls,[sub,main,die]] of Object.entries(builds))test('Builder through 5 '+cls,async({page:p},info)=>{
 test.setTimeout(110000);
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,140))});
 await mountSheet(p);await p.goto('/');
 const who='Pip '+cls;
 const read=()=>p.evaluate(n=>JSON.parse(localStorage.getItem('mythic_characters')).find(c=>c.name===n),who);
 const d=p.getByRole('dialog').first();
 const pick=n=>click(d,n);
 const next=()=>pick('Next');
 const steps=[];
 const learn=async names=>{
   await click(p,'Features');
   for(const n of names){
     await p.getByLabel('Choose invocation').selectOption(n);await click(p,'Learn invocation');
   }
   await click(p,'Core Stats');
 };
 const forms=async names=>{
   const search=p.getByPlaceholder('Search by name or CR…');
   for(const n of names){
    await search.fill(n);
    const row=button(p,new RegExp('^'+n+' CR','i')).first();
    await row.click();await row.locator('..').getByTitle('Bookmark',{exact:true}).click();
   }
   await search.fill('');
 };
 try{
 await click(p,'New character');await pick(/Character Builder/);
 await d.locator('input').first().fill(who);
 await next();await pick(/Farmer/);await pick(/\+1.*\+1.*\+1/);await next();
 await pick(new RegExp('^'+cls+'\\b','i'));
 if(cls==='Cleric')await pick(/Protector/);
 if(cls==='Druid')await pick(/Warden/);
 const header=d.getByText(/^Choose \d+ skills? \(/i);
 const total=Number((await header.innerText()).match(/\d+/)[0]);
 for(let i=0;i<total;i++)await header.locator('..').locator('button:enabled').nth(i).click();
 await next();await pick(/Dwarf/);await next();await pick('Point Buy');
 for(const ab of [main,'con',main==='dex'?'int':main==='cha'&&cls==='Paladin'?'str':'dex'])
   for(let i=0;i<7;i++)await pick('Increase '+ab);
 await next();
 const picks=[];
 if(cast.includes(cls)){
   for(const re of [/^Cantrips .*choose/i,/^(Known Spells|Prepared Spells|Spellbook)\s*\(/i]){
     const title=d.getByText(re).first();
     if(!await title.count())continue;
     const count=Number((await title.innerText()).match(/\/(\d+)/)[1]);
     const group=title.locator('..').locator('button:enabled');
     for(let i=0;i<count;i++){
       const b=group.nth(i);picks.push((await b.innerText()).trim());await b.click();
     }
   }
   await next();
 }
 await next();await pick('Create Character');
 await expect(p.getByLabel('Character name',{exact:true})).toHaveValue(who);
 const one=await read();
 expect(one.class).toBe(cls);
 expect(one.hp.max).toBe(die+6);
 expect(one.level).toBe(1);
 if(cast.includes(cls))expect(picks.length).toBeGreaterThan(0);
 const record=c=>({level:c.level,hp:c.hp.max,spells:c.spellcasting.spells.map(s=>s.name),slots:Object.values(c.spellcasting.slots).map(s=>s.total).filter(Boolean)});
 steps.push(record(one));
 if(cls==='Warlock')await learn(['Pact of the Blade']);
 for(const level of [2,3,4,5]){
   await click(p,'Level up to '+level);
   if(level===3){await pick(new RegExp(sub,'i'));await next()}
   await next();
   if(level===4){
     await pick('Feat instead');await pick('Browse feat library');
     const lib=p.getByRole('dialog',{name:'Feat library'});
     await lib.getByPlaceholder(/Search by name/).fill('Durable');
     await lib.locator('li button').first().click();await click(lib,'Add to Sheet');
     await p.getByLabel(/Ability increase/).selectOption('con');await next();
   }
   if(!await button(d,/Take Average/).count()){
     for(let i=0;i<10;i++){
       const add=button(d,/From library/i).and(d.locator('button:enabled')).first();
       if(!await add.count())break;
       await add.click();
       const available=p.locator('ul.divide-y li button:enabled');
       await available.first().click();
       await click(p,/^Add spell$/i);
     }
     await next();
   }
   await pick(/Take Average/);await next();await pick('Level Up!');
   await expect(button(p,'Level up to '+(level+1))).toBeVisible();
   const c=await read();steps.push(record(c));
   expect(c.level).toBe(level);
   if(level>=3)expect(c.subclass).toBe(sub);
   if(level>=4)expect(c.abilities.con).toBe(17);
   if(cls==='Warlock'&&level===2)await learn(['Eldritch Mind','Fiendish Vigor']);
   if(cls==='Warlock'&&level===5)await learn(['Thirsting Blade','Eldritch Smite']);
   if(cls==='Druid'&&level===2){
    if(!await button(p,'Wild Shape').count()){await click(p,'Settings');await p.getByLabel('Show Wild Shape',{exact:true}).check()}
    await click(p,'Wild Shape');
    await expect(button(p,/^Brown Bear CR/i)).toHaveCount(0);
    await expect(button(p,/^Owl CR/i)).toHaveCount(0);
    await forms(['Cat','Rat','Spider','Wolf']);
    await click(p,'Use Wild Shape');
    expect((await read()).wildShape.usesExpended).toBe(1);
    await click(p,'Use Wild Shape');await expect(button(p,'Use Wild Shape')).toBeDisabled();
    await click(p,'Short rest (+1 use)');await expect(button(p,'Use Wild Shape')).toBeEnabled();
    await click(p,'Core Stats');
   }
   if(cls==='Druid'&&level===4){
    await click(p,'Wild Shape');await forms(['Brown Bear','Giant Spider']);
    await expect(button(p,/^Owl CR/i)).toHaveCount(0);
    await click(p,'Core Stats');
   }
 }
 await p.reload();await expect(p.getByLabel('Character level',{exact:true})).toHaveValue('5');
 const beforePrep=await read();
 expect(beforePrep.spellcasting.spells.map(s=>s.name)).toEqual(steps.at(-1).spells);
 const extras={Cleric:['Healing Word','Sanctuary'],Druid:['Entangle'],Sorcerer:['Shield']}[cls]??[];
 if(extras.length||cls==='Wizard'){
   await click(p,'Spellbook');
   if(cls==='Wizard'){
     const available=beforePrep.spellcasting.spells.filter(s=>s.level>0&&!s.prepared);
     for(const spell of available.slice(-5))await click(p,'Prepared '+spell.name);
   }
   for(const spell of extras){
     await click(p,'1');await click(p,'Add Spell');
     await p.getByPlaceholder('Search spells by name or description...').fill(spell);
     await p.locator('ul.divide-y li button').filter({hasText:spell}).first().click();
     await click(p,'Add to Spellbook');
     await click(p,'Prepared '+spell);
   }
   await p.reload();await expect(p.getByLabel('Character level',{exact:true})).toHaveValue('5');
 }
 const final=await read();
 expect(final.proficiencyBonus).toBe(3);
 expect(final.hitDice.total).toBe('5d'+die);
 const features=[...final.classFeatures,...final.racialTraits,...final.subclassFeatures].map(f=>f.name);
 expect(features.some(n=>n.includes('Durable'))).toBe(true);
 expect(features.some(n=>n.includes('Tough'))).toBe(true);
 expect(final.hp.max).toBe(die+4*(die/2+1)+30+(cls==='Sorcerer'?5:0));
 if(cls==='Druid')expect(final.wildShape.bookmarkedBeastIds).toHaveLength(6);
 const slots=Object.fromEntries(Object.entries(final.spellcasting.slots).filter(([,s])=>s.total).map(([l,s])=>[l,s.total]));
 expect(slots).toEqual(cls==='Warlock'?{3:2}:cls==='Rogue'?{1:3}:['Artificer','Paladin','Ranger'].includes(cls)?{1:4,2:2}:cast.includes(cls)?{1:4,2:3,3:2}:{});
 if(cls==='Warlock'){
   expect(final.invocations).toHaveLength(5);
   await click(p,'Combat');await click(p,'Start encounter');
   await p.getByLabel('Pact weapon turn').check();
   await p.getByLabel('Eldritch Smite',{exact:true}).check();
   await click(p,'Record attack');
   expect((await read()).spellcasting.slots[3].expended).toBe(1);
 }
 const spells=[...steps.at(-1).spells,...extras];
 expect(spells).toEqual(expect.arrayContaining(steps[0].spells));
 expect(final.spellcasting.spells.map(s=>s.name)).toEqual(spells);
 const prepared=final.spellcasting.spells.filter(s=>s.level>0&&s.prepared&&!s.spellBudgetExempt).length;
 const budget=cls==='Rogue'?4:['Ranger','Paladin','Artificer','Warlock'].includes(cls)?6:cast.includes(cls)?9:0;
 expect(prepared).toBe(budget);
 const cantrips=final.spellcasting.spells.filter(s=>s.level===0).length;
 expect(new Set(spells).size).toBe(spells.length);
 if(cast.includes(cls)||cls==='Rogue'){expect(spells.length).toBeGreaterThan(steps[0].spells.length);await click(p,'Spellbook')}
 expect(errors).toEqual([]);
 console.log('RESULT',JSON.stringify({cls,sub,prepared,cantrips,extras,steps}));
 }catch(e){
 console.log('STOP',cls,JSON.stringify(steps).slice(-360),(await d.innerText({timeout:500}).catch(()=>'' )).slice(-390),errors.slice(0,2));
 await p.screenshot({path:info.outputPath('failure.png')});throw e;
 }
});
