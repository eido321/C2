import {mountSheet} from './sheet-fixture.mjs';
import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {PDFDocument} from 'pdf-lib';
import fs from 'node:fs/promises';

const btn=(p,name)=>p.getByRole('button',{name,exact:typeof name==='string'});
const click=(p,n)=>btn(p,n).click();
const roster=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('mythic_characters')));
const name=p=>p.getByLabel('Character name',{exact:true});
const errors=new WeakMap();
test.beforeEach(async({page:p})=>{
  const list=[]; errors.set(p,list);
  p.on('pageerror',e=>list.push(e.message));
  p.on('console',m=>{if(m.type()==='error' && !m.text().includes('Failed to load resource')) list.push(m.text().slice(0,180))});
  p.on('response',r=>{if(r.status()>=400&&r.url().startsWith('http://127.0.0.1'))list.push(r.url())});
  await mountSheet(p);await p.goto('/');
  await expect(name(p)).toBeVisible();
});
test.afterEach(async({page:p})=>expect(errors.get(p)).toEqual([]));

test('new sheet → fixed HP → subclass → CON → JSON and PDF',async({page:p})=>{
  await click(p,'New character'); await click(p,/Blank Sheet/);
  await name(p).fill('Rook');
  const next=()=>click(p,'Next');
  const finish=async()=>{
    await click(p,/Take Average/); await next();
    await click(p,'Level Up!');
  };
  await click(p,'Level up to 2'); await next();
  await p.getByLabel('Hit die roll').fill('1.5');
  await expect(btn(p,'Next')).toBeDisabled();
  await p.keyboard.press('Escape');
  expect((await roster(p))[1].level).toBe(1);
  await click(p,'Level up to 2');await next();await finish();
  await click(p,'Level up to 3');await click(p,'Champion');await next();await next();await finish();
  await click(p,'Level up to 4');await next();await click(p,/Constitution/);await next();await finish();
  await p.reload();await expect(name(p)).toHaveValue('Rook');
  const row=(await roster(p))[1];
  expect([row.hp.max,row.abilities.con,row.level,row.subclass]).toEqual([32,12,4,'Champion']);
  async function download(kind){
    await click(p,'Export character');
    const pending=p.waitForEvent('download',{timeout:8000});
    await p.getByRole('menuitem',{name:'Download as '+kind}).click();
    return fs.readFile(await (await pending).path());
  }
  const pdf=await PDFDocument.load(await download('PDF'));
  expect(pdf.getPageCount()).toBeGreaterThan(0);expect(pdf.getTitle()).toBe('Rook • C2');
  const buffer=await download('JSON');
  await click(p,'New character');
  await p.getByLabel('Import character JSON').setInputFiles({name:'rook.json',mimeType:'application/json',buffer});
  await expect(p.getByRole('dialog')).toHaveCount(0);
  const copy=(await roster(p))[2];
  expect(copy.id).not.toBe(row.id);expect({...copy,id:row.id}).toEqual(row);
});
test('recover corrupt data and blocked saves',async({page:p})=>{
  await p.evaluate(()=>localStorage.setItem('mythic_characters','bad'));
  await p.reload();await expect(p.getByRole('alert')).toContainText('untouched');
  expect(await p.evaluate(()=>localStorage.getItem('mythic_characters'))).toBe('bad');
  await p.evaluate(()=>localStorage.removeItem('mythic_characters'));await p.reload();
  await expect(name(p)).toBeVisible();
  await p.evaluate(()=>{Storage.prototype.setItem=()=>{throw new Error('quota')}});
  await name(p).fill('Unsaved');await expect(p.getByRole('alert')).toContainText('Save failed');
});
test('two tabs cannot silently overwrite a newer roster',async({page:p,context})=>{
  await name(p).fill('First');
  const q=await context.newPage();await q.goto('/');await expect(name(q)).toHaveValue('First');
  await name(p).fill('New version');await name(q).fill('Stale');
  await expect(q.getByRole('alert')).toContainText('another tab');
  expect((await roster(p))[0].name).toBe('New version');
});
test('rules, wizard, keyboard, both themes and all default sections',async({page:p})=>{
  await click(p,'Rules'); await click(p,'Close rules');
  await click(p,'New character'); await click(p,/Character Builder/);
  await p.keyboard.press('Escape');await expect(p.getByRole('dialog')).toHaveCount(0);
  await click(p,'Settings');await click(p,'Toggle dark mode');
  await expect(p.locator('html')).toHaveClass(/dark/);
  await p.reload();await expect(p.locator('html')).toHaveClass(/dark/);
  const issues=[];
  for(const width of [320,390,430,768,1024,1366,1920]){
    await p.setViewportSize({width,height:width===768?550:840});
    for(const label of ['Combat','Spellbook','Features','Inventory','Settings','Core Stats']){
      await click(p,label);await p.waitForTimeout(330);
      const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
      if(overflow>1)issues.push([width,label,overflow]);
    }
  }
  await p.waitForTimeout(700);
  const axe=await new AxeBuilder({page:p}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
  console.log('Axe',axe.violations.map(v=>[v.id,v.nodes.length,v.nodes[0].target]));
  expect(axe.violations.map(v=>v.id)).toEqual([]);
  expect(issues).toEqual([]);
});
test('rolled HP, refresh mid-flow, cap and undo deletion',async({page:p})=>{
  await name(p).fill('Nova');await click(p,'Level up to 2');await click(p,'Next');await p.reload();
  await click(p,'Level up to 2');await click(p,'Next');
  await p.getByLabel('Hit die roll').fill('7');await click(p,'Next');await click(p,'Level Up!');
  expect((await roster(p))[0].hp.max).toBe(17);
  await p.getByLabel('Character level',{exact:true}).fill('20');await p.keyboard.press('Tab');
  await expect(btn(p,'Level up to 21')).toHaveCount(0);
  await click(p,'Show characters');p.once('dialog',d=>d.accept());
  await click(p,'Delete Nova');await click(p,'Undo deletion');
  await expect(name(p)).toHaveValue('Nova');
});
test('guided dwarf fighter with Tough and point buy',async({page:p})=>{
  await click(p,'New character');const d=p.getByRole('dialog');
  const pick=n=>d.getByRole('button',{name:n}).first().click();
  await pick('Character Builder');await d.locator('input').first().fill('Moss');
  for (const n of ['Next','Farmer',/\+1.*\+1.*\+1/,'Next','Fighter','Acrobatics','Athletics','Next','Dwarf','Next','Point Buy']) await pick(n);
  for(const ab of ['str','dex','con']) for(let i=0;i<7;i++) await pick('Increase '+ab);
  await pick('Next'); await pick('Next');await pick('Create Character');
  await expect(name(p)).toHaveValue('Moss');
  expect((await roster(p))[1].hp.max).toBe(16);
  await click(p,'Level up to 2');await click(p,'Next');await click(p,/Take Average/);await click(p,'Next');await click(p,'Level Up!');
  expect((await roster(p))[1].hp.max).toBe(28);
});
for (const [cls,die,count] of [['Wizard',6,2],['Warlock',8,1],['Paladin',10,1],['Ranger',10,1],['Sorcerer',6,2]]) {
  test(cls+' spell selection offline',async({page:p,context})=>{
    await name(p).fill('Caster');
    const [row]=await roster(p);
    row.class=cls;row.hitDice.total='1d'+die;row.hp.current=row.hp.max=die;
    row.spellcasting.slots[1].total=cls==='Warlock'?1:2;
    await p.evaluate(row=>localStorage.setItem('mythic_characters',JSON.stringify([row])),row);
    await p.reload();await click(p,'Level up to 2');await click(p,'Next');
    await context.setOffline(true);
    for(let i=0;i<count;i++){
      await click(p,/From library/i);
      await p.locator('ul.divide-y li button').first().click();
      await click(p,/^Add spell$/i);
    }
    await click(p,'Next');await click(p,/Take Average/);await click(p,'Next');await click(p,'Level Up!');
    const [result]=await roster(p);
    expect(result.level).toBe(2);
    const granted=cls==='Paladin'?'Divine Smite':cls==='Ranger'?'Hunter’s Mark':null;
    if(granted)expect(result.spellcasting.spells.filter(s=>s.name===granted)).toEqual([expect.objectContaining({castingClass:cls,prepared:true,spellBudgetExempt:true})]);
    expect(result.spellcasting.spells.filter(s=>!s.spellBudgetExempt)).toHaveLength(count);
    expect(new Set(result.spellcasting.spells.map(s=>s.name)).size).toBe(count+Number(!!granted));
    expect(result.spellcasting.slots[1].total).toBe(['Wizard','Sorcerer'].includes(cls)?3:2);
  });
}
for(const cls of ['Fighter','Barbarian','Monk','Rogue','Paladin','Ranger','Wizard','Bard','Cleric','Druid','Sorcerer','Warlock','Artificer']){
  test('guided progression '+cls,async({page:p})=>{
    test.setTimeout(120000);
    await name(p).fill('Scout');
    const [row]=await roster(p);
    const die=['Wizard','Sorcerer'].includes(cls)?6:cls==='Barbarian'?12:['Ranger','Paladin','Fighter'].includes(cls)?10:8;
    row.class=cls;row.hitDice.total='1d'+die;row.hp.current=row.hp.max=die;
    row.inventory='Custom kit';row.hp.temp=7;
    await p.evaluate(row=>localStorage.setItem('mythic_characters',JSON.stringify([row])),row);
    await p.reload();
    const press=l=>l.first().evaluate(b=>{if(b.disabled)throw Error('Disabled '+b.innerText);b.click()});
    const d=p.getByRole('dialog',{name:'Level up'});
    const next=()=>press(btn(d,'Next'));
    for(let level=2;level<=20;level++){
      await press(btn(p,'Level up to '+level));
      if(level===3){await press(d.locator('button.text-left'));await next()}
      await next();
      if(await btn(d,'Ability scores').count()){
        await press(btn(d,/Strength|Dexterity|Wisdom/).and(d.locator('button:enabled')));
        await next();
      }
      if(!await btn(d,/Take Average/).count()){
        for(let i=0;i<6;i++){
          const pick=btn(d,/From library/i).and(d.locator('button:enabled'));
          if(!await pick.count())break;
          await press(pick);
          await press(p.locator('ul.divide-y li button'));
          await press(btn(p,/^Add spell$/i));
        }
        await next();
      }
      await press(btn(d,/Take Average/));await next();await press(btn(d,'Level Up!'));
      const [c]=await roster(p);
      expect([c.level,c.hp.max,c.proficiencyBonus,c.hitDice.total,c.hp.temp,c.inventory]).toEqual([level,die+(level-1)*(die/2+1),2+Math.floor((level-1)/4),level+'d'+die,7,'Custom kit']);
    }
    await p.reload();await expect(p.getByLabel('Character level',{exact:true})).toHaveValue('20');
    await expect(btn(p,'Level up to 21')).toHaveCount(0);
  });
}
test('large roster, inventory and entire spell catalogue',async({page:p})=>{
  await name(p).fill('Archivist');
  const [row]=await roster(p);
  row.class='Wizard'; row.level=20;row.proficiencyBonus=6;row.hitDice={total:'20d6',remaining:11};
  const spells=JSON.parse(await fs.readFile('src/data/spellListPhb2024.json','utf8'));
  row.spellcasting.spells=spells.map((s,i)=>({...s,id:'sp'+i,prepared:i<24}));
  row.inventory='Custom gear and supplies\n'.repeat(3000);
  await p.evaluate(row=>localStorage.setItem('mythic_characters',JSON.stringify([row,...Array.from({length:19},(_,i)=>({...row,id:'archive'+i,inventory:'',spellcasting:{...row.spellcasting,spells:[]}}))])),row);
  await p.reload();await click(p,'Inventory');await p.waitForTimeout(450);await click(p,'Spellbook');
  await p.waitForTimeout(1000);await name(p).fill('Archivist II');await p.reload();
  await expect(name(p)).toHaveValue('Archivist II');
  const all=await roster(p);
  expect(all.length).toBe(20);expect(all[0].inventory).toBe(row.inventory);
  expect(all[0].spellcasting.spells).toEqual(row.spellcasting.spells);
});
async function seed(p,changes){
  await name(p).fill('Juniper');
  const [row]=await roster(p);
  await p.evaluate(c=>localStorage.setItem('mythic_characters',JSON.stringify([c])),{...row,...changes});
  await p.reload();await expect(name(p)).toHaveValue('Juniper');
}
const stats={str:15,dex:14,con:12,int:16,wis:16,cha:14};
async function finishLevel(p){
  const d=p.getByRole('dialog',{name:'Level up'});
  await click(d,'Next');
  if(!await btn(d,/Take Average/).count()){
    for(let i=0;i<12;i++){
      const pick=btn(d,/From library/i).and(d.locator('button:enabled'));
      if(!await pick.count())break;
      await pick.first().click();
      await p.locator('ul.divide-y li button').first().click();
      await click(p,/^Add spell$/i);
    }
    await click(d,'Next');
  }
  await click(d,/Take Average/);await click(d,'Next');await click(d,'Level Up!');
}
test('multiclass prerequisites, mixed dice, caster and pact pools, rest and reload',async({page:p})=>{
  await click(p,'Multiclass');await expect(btn(p,'Advance Wizard')).toBeDisabled();await click(p,'Cancel');
  await seed(p,{abilities:stats,hp:{current:5,max:11,temp:4},hitDice:{total:'1d10',remaining:0}});
  await click(p,'Multiclass');await click(p,'Advance Wizard');await finishLevel(p);
  await p.reload();await click(p,'Level up to 3');await click(p,'Advance Warlock');await finishLevel(p);
  await p.reload();await click(p,'Level up to 4');await click(p,'Advance Wizard');await finishLevel(p);
  const [c]=await roster(p);
  expect(c.classes.map(t=>t.level)).toEqual([1,2,1]);
  expect(c.hitDice).toEqual({total:'1d10 + 2d6 + 1d8',remaining:3});
  expect(c.spellcasting.slots[1].total).toBe(3);
  expect(c.pactSlots[1].total).toBe(1);
  await click(p,'Spellbook');await p.getByLabel('Spent 1',{exact:true}).check();
  await click(p,'Combat');await click(p,'Short rest');
  expect((await roster(p))[0].pactSlots[1].expended).toBe(0);
  await click(p,/Spend d6/);await click(p,'Undo recovery');
  p.once('dialog',d=>d.accept());await click(p,'Long rest');
  expect((await roster(p))[0].hitDice.remaining).toBe(4);
  await p.reload();await expect(p.getByLabel('Character level',{exact:true})).toHaveValue('4');
});
for(const [cls,sub] of [['Rogue','Arcane Trickster'],['Fighter','Eldritch Knight']]){
  test('casting subclass '+sub,async({page:p})=>{
    await seed(p,{class:cls,level:2,abilities:stats,hitDice:{total:cls==='Fighter'?'2d10':'2d8',remaining:2}});
    await click(p,'Level up to 3');await click(p,sub);await click(p,'Next');await finishLevel(p);
    const [c]=await roster(p);
    expect(c.spellcasting.slots[1].total).toBe(2);
    expect(c.spellcasting.spells.length).toBe(cls==='Fighter'?5:6);
    expect(c.spellcasting.spells.some(s=>s.name==='Mage Hand')||cls==='Fighter').toBe(true);
    expect(c.classFeatures.some(f=>f.name==='Spellcasting' && f.source===sub)).toBe(true);
  });
}
test('optional panels edit, cancel, spend, bookmark, save and reopen',async({page:p})=>{
  await seed(p,{class:'Cleric',subclass:'Life Domain',level:10,abilities:stats,
    classes:[{name:'Cleric',level:7,subclass:'Life Domain'},{name:'Druid',level:3,subclass:'Circle of the Moon'}],
    hitDice:{total:'10d8',remaining:10}});
  await click(p,'Settings');
  for(const t of ['Lore','Faith','Wild Shape','Companions'])await p.getByLabel('Show '+t,{exact:true}).check();
  await click(p,'Lore');await p.getByPlaceholder(/Where they came/).fill('Old forest');
  await click(p,'Faith');await click(p,'Add prayer');await click(p,'Cancel');
  expect((await roster(p))[0].clericDevotion?.customPrayers??[]).toHaveLength(0);
  await click(p,'Add prayer');await p.getByPlaceholder(/Prayer text/).fill('Keep watch');await click(p,'Save');
  await p.getByPlaceholder(/Oath tenets/).fill('Moonlight');
  await click(p,'Companions');await click(p,'Blank companion');
  await p.getByLabel('Companion name').fill('Pebble');await p.getByText('Traits (0)',{exact:true}).click();await click(p,/Add trait/i);
  await click(p,'Wild Shape');await click(p,'Use Wild Shape');
  await expect(p.getByText(/Your limits at level 3/)).toBeVisible();
  await expect(p.getByText(/Losing temporary HP does not end the form/)).toContainText('cast your Circle of the Moon spells');
  await p.getByTitle('Bookmark',{exact:true}).first().click();
  await p.reload();await expect(name(p)).toHaveValue('Juniper');
  const [row]=await roster(p);
  expect(row.lore).toBe('Old forest');expect(row.companions[0].name).toBe('Pebble');
  expect(row.clericDevotion.customPrayers[0].text).toBe('Keep watch');
  expect(row.wildShape.usesExpended).toBe(1);expect(row.wildShape.bookmarkedBeastIds).toHaveLength(1);
  await click(p,'Settings');await click(p,'Toggle dark mode');
  for(const width of [390,1366]){
    await p.setViewportSize({width,height:840});
    for(const t of ['Faith','Companions','Lore','Wild Shape']){
      await click(p,t);await p.waitForTimeout(450);
      await p.screenshot({path:'audit/'+t+width+'.png'});
      expect(await p.evaluate(()=>document.body.scrollWidth-innerWidth),t).toBeLessThanOrEqual(1);
    }
  }
});
test('pickers, equipment, shop, special item and portrait',async({page:p})=>{
  await seed(p,{currency:{gp:100,sp:0,ep:0,cp:0,pp:0},abilities:stats});
  for(const index of [0,1]){
    await p.getByTitle('Pick from list',{exact:true}).nth(index).click();
    await expect(p.getByRole('dialog')).toBeVisible();await p.keyboard.press('Escape');
    await expect(p.getByRole('dialog')).toHaveCount(0);
  }
  const png='public/favicon_io/apple-touch-icon.png';
  await p.locator('input[type=file]').first().setInputFiles(png);
  await expect.poll(async()=>!!(await roster(p))[0].image).toBe(true);
  await click(p,'Inventory');await click(p,'Shop');
  await p.getByPlaceholder(/Search items/).fill('Battleaxe');
  await click(p,/Buy /);await p.keyboard.press('Escape');
  await click(p,'Change');
  await click(p,/Chain Mail/);await click(p,/Equip — Set AC to 16/);
  await click(p,'Add card');
  await p.getByPlaceholder('Item name').fill('Moon clasp');
  await p.locator('input[type=file]').last().setInputFiles(png);
  await expect.poll(async()=>!!(await roster(p))[0].specialInventoryItems[0].imageUrl).toBe(true);
  await p.reload();await expect(name(p)).toHaveValue('Juniper');
  const [c]=await roster(p);
  expect(c.inventory).toContain('Battleaxe');expect(c.ac).toBe(16);
  expect(c.specialInventoryItems[0].name).toBe('Moon clasp');
  expect(c.currency.pp*10+c.currency.gp).toBe(90);
});
test('feat gates, nested Escape, CON feat and level undo',async({page:p})=>{
  await seed(p,{class:'Fighter',level:3,subclass:'Champion',abilities:{...stats,con:13},hp:{current:25,max:25,temp:0},hitDice:{total:'3d10',remaining:2}});
  await click(p,'Level up to 4');await click(p,'Next');await click(p,'Feat instead');
  await click(p,'Browse feat library');
  const library=p.getByRole('dialog',{name:'Feat library'});
  await library.getByPlaceholder(/Search by name/).fill('Boon of Speed');
  await library.locator('li button').first().click();
  await expect(btn(library,'Add to Sheet')).toBeDisabled();
  await p.keyboard.press('Escape');await click(p,'Browse feat library');
  await library.getByPlaceholder(/Search by name/).fill('Durable');
  await library.locator('li button').first().click();await click(library,'Add to Sheet');
  await p.getByLabel(/Ability increase/).selectOption('con');
  await click(p,'Next');await click(p,/Take Average/);await click(p,'Next');await click(p,'Level Up!');
  const [c]=await roster(p);expect(c.hp.max).toBe(36);
  await click(p,'Undo level');expect((await roster(p))[0].level).toBe(3);
});
test('dragging custom features persists order',async({page:p})=>{
  await seed(p,{classFeatures:['First','Second'].map((name,i)=>({name,id:'row'+i,description:'Manual'}))});
  await click(p,'Features');
  const handles=btn(p,'Drag to reorder');await handles.first().scrollIntoViewIfNeeded();
  await p.waitForTimeout(450);
  const a=await handles.first().boundingBox(),b=await handles.nth(1).boundingBox();
  await p.mouse.move(a.x+5,a.y+5);await p.mouse.down();
  await p.mouse.move(b.x+5,b.y+25,{steps:12});await p.mouse.up();
  await expect.poll(async()=>(await roster(p))[0].classFeatures[0].name).toBe('Second');
});
test('Land magic preserves Wizard spells, swaps terrain and spends shape uses',async({page:p})=>{
  await seed(p,{class:'Wizard',level:13,subclass:'Diviner',abilities:stats,classes:[{name:'Wizard',level:3,subclass:'Diviner'},{name:'Druid',level:10,subclass:'Circle of the Land'}]});
  await click(p,'Features');
  const land=p.getByLabel('Land after long rest');
  await land.selectOption('Arid');
  await expect(p.getByText(/Fire resistance/)).toBeVisible();
  expect((await roster(p))[0].spellcasting.spells.some(s=>s.name==='Fireball')).toBe(true);
  await land.selectOption('Polar');
  await expect(p.getByText(/Cold resistance/)).toBeVisible();
  await click(p,/Land’s Aid ·/);
  await p.reload();await expect(name(p)).toHaveValue('Juniper');
  const [c]=await roster(p);
  expect(c.land).toBe('Polar');
  expect(c.wildShape.usesExpended).toBe(1);
  expect(c.spellcasting.spells.some(s=>s.name==='Fireball')).toBe(false);
  expect(c.spellcasting.spells.find(s=>s.name==='Cone of Cold').castingClass).toBe('Druid');
});
test('legacy Armorer converts by choice, plans persist and Guardian checks HP',async({page:p})=>{
  await seed(p,{class:'Artificer',level:9,subclass:'Armorer',abilities:stats,equippedArmor:'Plate',hp:{current:12,max:30,temp:0}});
  await click(p,'Features');
  p.once('dialog',d=>d.accept());
  await click(p,'Update legacy Artificer features');
  await p.getByLabel('Armor model after rest').selectOption('Guardian');
  await click(p,/Defensive Field ·/);
  await p.getByPlaceholder('Magic item plan').fill('Bag of Holding');
  await click(p,'Learn plan');await p.getByLabel('Bag of Holding').check();
  await p.reload();await expect(name(p)).toHaveValue('Juniper');
  const [c]=await roster(p);
  expect(c.hp.temp).toBe(9);expect(c.itemPlans[0].active).toBe(true);
  expect(c.spellcasting.spells.filter(s=>s.grantSource==='Artificer')).toHaveLength(7);
  expect(c.classFeatures.some(f=>f.name==='Magic Item Tinker')).toBe(true);
});
test('Cartographer specialization on guided advancement',async({page:p})=>{
  await seed(p,{class:'Artificer',level:2,abilities:stats,hitDice:{total:'2d8',remaining:2}});
  await click(p,'Level up to 3');await click(p,'Cartographer');await click(p,'Next');await finishLevel(p);
  const [c]=await roster(p);
  expect(c.subclass).toBe('Cartographer');
  expect(c.abilityUses.find(a=>a.name==='Illuminated Cartography').max).toBe(3);
  expect(c.spellcasting.spells.filter(s=>s.grantSource==='Artificer')).toHaveLength(4);
});
test('star map and magical discoveries survive reload without spending prepared capacity',async({page:p})=>{
  await seed(p,{class:'Bard',subclass:'College of Lore',level:9,abilities:stats,classes:[{name:'Bard',level:6,subclass:'College of Lore'},{name:'Druid',level:3,subclass:'Circle of the Stars'}]});
  await click(p,'Features');
  await p.getByRole('combobox',{name:'Star Map',exact:true}).selectOption('Held');
  await p.getByLabel('Magical Discoveries · first').selectOption('Fireball');
  await p.getByLabel('Magical Discoveries · second').selectOption('Guidance');
  await p.getByRole('combobox',{name:'Star Map',exact:true}).selectOption('Stowed');
  await p.reload();await expect(name(p)).toHaveValue('Juniper');
  const [c]=await roster(p);
  expect(c.spellcasting.spells.filter(s=>s.name==='Guidance').map(s=>s.castingClass)).toEqual(['Bard']);
  expect(c.spellcasting.spells.find(s=>s.name==='Fireball').spellBudgetExempt).toBe(true);
  expect(c.spellcasting.spells.some(s=>s.name==='Guiding Bolt')).toBe(false);
});
test('Abjurer ward absorbs damage before temp and current HP',async({page:p})=>{
  await seed(p,{class:'Wizard',subclass:'Abjurer',level:4,abilities:stats,hp:{max:24,current:24,temp:2}});
  await click(p,'Features');await click(p,'Create ward');
  await p.getByLabel('Damage after defenses').fill('15');await click(p,'Apply to ward and HP');
  const [c]=await roster(p);
  expect(c.arcaneWard).toBe(0);expect(c.hp.current).toBe(22);expect(c.hp.temp).toBe(0);
});
test('hover, keyboard, Escape and tap-to-inspect help never spend resources',async({page:p})=>{
  await click(p,'Combat');
  const start=btn(p,'Start encounter');
  await start.hover();await expect(p.getByRole('tooltip')).toContainText('Track your own turns');
  await p.keyboard.press('Escape');await expect(p.getByRole('tooltip')).toHaveCount(0);
  await start.focus();await p.keyboard.press('F1');await expect(start).toHaveAttribute('aria-describedby',/c2-help/);
  await p.keyboard.press('Escape');await expect(start).not.toHaveAttribute('aria-describedby',/c2-help/);
  await p.setViewportSize({width:390,height:844});
  await click(p,'Control help');await start.click();
  await expect(p.getByRole('tooltip')).toContainText('Track your own turns');
  expect((await roster(p))[0].encounter).toBeUndefined();
  const rect=await p.getByRole('tooltip').boundingBox();
  expect(rect.x).toBeGreaterThanOrEqual(0);expect(rect.x+rect.width).toBeLessThanOrEqual(390);
  await click(p,/Tap a control for help/);await start.click();
  await expect(btn(p,'Next turn')).toBeVisible();
});
test('Champion Assassin Berserker turn survives reload, surge, undo and a rest',async({page:p})=>{
  await seed(p,{class:'Fighter',level:13,subclass:'Champion',abilities:stats,classes:[{name:'Fighter',level:5,subclass:'Champion'},{name:'Rogue',level:5,subclass:'Assassin'},{name:'Barbarian',level:3,subclass:'Path of the Berserker'}]});
  await click(p,'Combat');await click(p,'Start encounter');await click(p,'Start Rage');
  await p.getByLabel('Attack type').selectOption('finesse');
  await p.getByLabel('Uses Strength').check();await p.getByLabel('Reckless Attack').check();
  await p.getByLabel('Natural d20').fill('19');await click(p,'Record attack');
  await expect(p.getByText(/Critical hit · double weapon/)).toContainText('Frenzy +4d6');
  await p.reload();await expect(name(p)).toHaveValue('Juniper');
  await click(p,'Combat');await click(p,'Action Surge');
  await expect(p.getByText(/3 attacks left/)).toBeVisible();
  await click(p,'Undo last event');await expect(p.getByText(/1 attack left/)).toBeVisible();
  await click(p,'Short rest');await expect(btn(p,'Start encounter')).toBeVisible();
});
test('mobile Paladin Wizard ward and concentration workflow',async({page:p})=>{
  await p.setViewportSize({width:390,height:844});
  await seed(p,{class:'Wizard',level:12,subclass:'Abjurer',abilities:stats,arcaneWard:10,hp:{current:80,max:80,temp:4},classes:[{name:'Wizard',level:5,subclass:'Abjurer'},{name:'Paladin',level:7,subclass:'Oath of the Ancients'}]});
  await click(p,'Combat');await click(p,'Start encounter');
  const panel=p.getByRole('region',{name:'Encounter tracker'});
  await panel.getByLabel('Concentrating').check();
  await panel.getByLabel('Damage',{exact:true}).fill('72');await panel.getByRole('combobox',{name:'Type',exact:true}).selectOption('Psychic');
  await click(p,'Take damage');
  expect((await roster(p))[0].hp.current).toBe(58);
  await expect(btn(p,'Next turn')).toBeDisabled();
  await panel.getByLabel(/Constitution d20/).fill('19');await click(p,'Resolve concentration');
  await expect(panel).toContainText('concentration maintained');
  await panel.scrollIntoViewIfNeeded();await p.screenshot({path:'audit/encounter390.png'});
  expect(await p.evaluate(()=>document.body.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
});
test.describe('touch help',()=>{
  test.use({hasTouch:true,viewport:{width:390,height:844}});
  test('tap to inspect across tabs and dark mode',async({page:p})=>{
    await click(p,'Settings');await click(p,'Toggle dark mode');
    await btn(p,'Control help').tap();
    await btn(p,'Spellbook').tap();
    await expect(p.getByRole('tooltip')).toContainText('Pact Magic');
    await expect(btn(p,'Settings')).toHaveAttribute('aria-pressed','true');
    await p.screenshot({path:'audit/touch-help390.png'});
    await btn(p,/Tap a control for help/).tap();
    await btn(p,'Spellbook').tap();await expect(btn(p,'Spellbook')).toHaveAttribute('aria-pressed','true');
  });
});
test('Combat condition help and incapacitation apply without changing class data',async({page:p})=>{
  await click(p,'Combat');await click(p,'Start encounter');
  await p.getByLabel('Concentrating',{exact:true}).check();
  const stunned=p.getByRole('checkbox',{name:'Stunned',exact:true});
  await stunned.focus();await p.keyboard.press('F1');
  await expect(p.getByRole('tooltip')).toContainText('Incapacitated');
  await p.keyboard.press('Escape');await stunned.check();
  await expect(btn(p,'Record attack')).toBeDisabled();
  await stunned.uncheck();await expect(btn(p,'Record attack')).toBeEnabled();
  await expect(p.getByLabel('Concentrating',{exact:true})).not.toBeChecked();
  const [c]=await roster(p);expect(c.class).toBe('Fighter');expect(c.level).toBe(1);
});
test('mobile rules library searches five indexes without changing saves',async({page:p})=>{
  await p.setViewportSize({width:390,height:844});
  const before=await roster(p);
  await click(p,'Rules');
  const d=p.getByRole('dialog',{name:'Rules',exact:true});
  const q=d.getByLabel('Search library');
  for(const [tab,entry,phrase,slug] of [
    ['Spells','Counterspell','Material components','spell/counterspell'],
    ['Feats','Grappler','once per turn','feat/grappler'],
    ['Invocations','Agonizing Blast','Warlock Cantrip','invocation/agonizing-blast'],
    ['Magic items','Amulet of Health','Requires attunement','magic-item/amulet-of-health'],
    ['Monsters','Aboleth','HP 150','monster/aboleth']]){
    await click(d,tab);await q.fill(entry);
    await click(d,entry);const card=d.getByRole('article');
    await expect(card).toContainText(phrase);
    await expect(card.getByRole('link',{name:/AideDD/})).toHaveAttribute('href','https://www.aidedd.org/'+slug);
    expect(await d.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  }
  await d.getByLabel('Filter library').selectOption('CR 1');
  await expect(d.getByText(/No matches/)).toBeVisible();
  await p.keyboard.press('Escape');await expect(d).toHaveCount(0);
  expect(await roster(p)).toEqual(before);
});
test('Warlock learns invocations, applies temporary HP and tracks pact attacks through reload',async({page:p})=>{
  await seed(p,{class:'Warlock',level:5,abilities:stats,hp:{current:34,max:34,temp:0}});
  await click(p,'Features');
  const menu=p.getByLabel('Choose invocation');
  await menu.selectOption('Thirsting Blade');
  await expect(btn(p,'Learn invocation')).toBeDisabled();
  for(const n of ['Pact of the Blade','Thirsting Blade','Fiendish Vigor']){
    await menu.selectOption(n);await click(p,'Learn invocation');
  }
  await click(p,/Fiendish Vigor · 12/);
  await p.reload();
  expect((await roster(p))[0].hp.temp).toBe(12);
  await click(p,'Spellbook');await expect(p.getByText('False Life · Fiendish Vigor')).toBeVisible();
  await click(p,'Combat');await click(p,'Start encounter');
  await p.getByLabel('Pact weapon turn').check();
  await expect(p.getByText(/2 attacks left/)).toBeVisible();
  await click(p,'Record attack');
  await expect(p.getByLabel('Pact weapon turn')).toBeDisabled();
  await expect(p.getByText(/1 attack left/)).toBeVisible();
});
test('open item effects copy to inventory and creature blocks distinguish index entries',async({page:p})=>{
  await name(p).fill('Kit');
  await click(p,'Rules');
  const d=p.getByRole('dialog',{name:'Rules',exact:true});
  await click(d,'Magic items');
  const q=d.getByLabel('Search library');
  await q.fill('Bag of Holding');
  await click(d,/Add to inventory/);
  await expect(d.getByRole('status')).toContainText('Kit');
  expect((await roster(p))[0].specialInventoryItems.at(-1).description).toContain('SRD 5.2.1');
  await click(d,'Monsters');await q.fill('Beholder');
  await expect(d.getByRole('article')).toContainText('Condensed stats');
  await expect(d.getByRole('article')).toContainText('Eye Rays');
  await d.getByLabel('Full text only').check();
  await expect(d.getByText(/No matches/)).toBeVisible();
  await q.fill('Aboleth');
  await expect(d.getByRole('article')).toContainText('Legendary Actions');
  await expect(d.getByRole('article')).toContainText('Str 21');
  await click(d,'Close rules');
});
