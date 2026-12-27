import {test,expect} from '@playwright/test';
import fs from 'node:fs';
const dir='audit/level5-party/';
const roster=!fs.existsSync(dir+'pre-combat.json')?[]:JSON.parse(fs.readFileSync(dir+'pre-combat.json','utf8')).filter(x=>x.level===5);
test.describe.configure({mode:'parallel'});
for(const player of roster)test('Combat '+player.class,async({page:p})=>{
 const cls=player.class;
 let stored=structuredClone(player),rev=1;
 const errors=[];
 p.on('pageerror',err=>errors.push(err.message));
 await p.route('**/api/account',async route=>{
   const data=route.request().postDataJSON();
   if(data.action==='session')return route.fulfill({json:{account:'local-qa',session:'test',configured:true,characters:[stored],revision:rev}});
   if(data.action==='save'&&data.revision===rev){stored=data.characters[0];return route.fulfill({json:{revision:++rev}})}
   if(data.action==='check')return route.fulfill({json:{valid:true}});
   return route.fulfill({status:409,json:{error:'stale'}})
 });
 await p.goto('/');
 const btn=(scope,name)=>scope.getByRole('button',{name,exact:true});
 const panel=p.getByRole('region',{name:'Encounter tracker'});
 const click=async n=>btn(panel,n).click();
 const check=async n=>panel.getByLabel(n,{exact:true}).check();
 const field=(n,v)=>panel.getByLabel(n,{exact:typeof n==='string'}).fill(String(v));
 const verify=async t=>expect(panel).toContainText(t);
 const cast=async(s,pool)=>{
   const opt=panel.locator('select[aria-label="Combat spell"] option').filter({hasText:new RegExp('^'+s+' ·')}).first();
   const label=await opt.innerText();
   await panel.getByLabel('Combat spell').selectOption({label});
   await click('Cast · '+pool);await verify(s);
 };
 const turn=()=>click('Next turn');
 const hit=()=>click('Record attack');
 const type=v=>panel.getByLabel('Attack type').selectOption(v);
 const dmg=async n=>{await field('Damage',n);await click('Take damage')};
 const maintain=async()=>{await dmg(6);await field(/Constitution d20/,2);await field('Advantage d20',17);await click('Resolve concentration');await verify('concentration maintained')};
 const done=async()=>{await expect(p.getByText('Saved',{exact:true})).toBeVisible();expect(errors).toEqual([])};
 await btn(p,'Combat').click();await click('Start encounter');
 switch(cls){
 case 'Fighter':
  await field('Natural d20',19);await hit();await verify('Critical hit');await click('Action Surge');await verify('3 attacks left');await hit();await dmg(8);break;
 case 'Barbarian':
  await click('Start Rage');await check('Reckless Attack');await check('Heavy weapon');await check('Savage Attacker');await hit();await verify('Frenzy +2d6');await verify('Heavy Weapon Mastery +3');await verify('Savage Attacker ·');await dmg(10);break;
 case 'Artificer':
  await click('Drink Experimental Elixir');await cast('Faerie Fire','Slot 1');await maintain();await turn();await cast('Fire Bolt','Cantrip');await verify('Alchemical Savant');break;
 case 'Bard':
  await click('Inspiring Leader · after rest');await click('Bardic Inspiration');await verify('Combat Inspiration');await cast('Dissonant Whispers','Slot 1');await dmg(3);break;
 case 'Cleric':
  await cast('Bless','Slot 1');await maintain();await turn();await click('Preserve Life');await verify('25 HP');await turn();await cast('Healing Word','Slot 1');await verify('Disciple of Life +3');await verify('Healer ·');break;
 case 'Druid':
  await cast('Moonbeam','Slot 2');await click('Shape · Brown Bear');await verify('15 temporary HP');await maintain();await turn();await cast('Cure Wounds','Slot 1');await verify('Brown Bear');break;
 case 'Monk':
  await type('unarmed');await hit();await verify('Grappler ·');await verify('Tavern Brawler');await click('Flurry of Blows');await verify('Topple');await dmg(5);break;
 case 'Paladin':
  await cast('Bless','Slot 1');await turn();await click('Sacred Weapon');await check('Dueling');await check('Savage Attacker');await panel.getByLabel('Divine Smite').selectOption('Slot 2');await hit();await verify('Dueling +2');await verify('Divine Smite +3d8');await check('Heavy Armor Master');await dmg(9);await verify('Heavy Armor Master −3');break;
 case 'Ranger':
  await click('Lucky');await cast('Hunter’s Mark','Free cast');await type('ranged');await verify('Archery');await check('Marked target');await check('Target injured');await hit();await verify('Colossus Slayer +1d8');await verify('Hunter’s Mark +1d6');await verify('Sharpshooter');break;
 case 'Rogue':
  await cast('Mage Hand','Cantrip');await verify('Mage Hand Legerdemain');await turn();await type('finesse');await check('Advantage');await hit();await verify('Sneak Attack +3d6');await cast('Shield','Slot 1');await turn();await check('Miss');await hit();await verify('Skulker');break;
 case 'Sorcerer':
  await click('Innate Sorcery');await click('Lucky');await cast('Fire Bolt','Cantrip');await verify('Spell Sniper');await turn();await cast('Fireball','Slot 3');await verify('Innate Sorcery');await turn();await cast('Chromatic Orb','Slot 1');await verify('Draconic Spells');break;
 case 'Warlock':
  await click('Lucky');await cast('Hex','Pact 3');await maintain();await turn();await check('Pact weapon turn');await check('Marked target');await check('Eldritch Smite');await hit();await verify('Hex +1d6');await verify('Eldritch Smite +4d8');await click('Dark One’s Blessing');break;
 case 'Wizard':
  await click('Lucky');await cast('Web','Slot 2');await maintain();await turn();await cast('Fire Bolt','Cantrip');await verify('Potent Cantrip');await turn();await cast('Fireball','Slot 3');break;
 default:throw Error(cls)
 }
 await done();expect(stored.encounter).toBeTruthy();
 const snapshot=structuredClone(stored);
 await p.reload();await verify(snapshot.encounter.notice);await done();expect(stored).toEqual(snapshot);
 expect(stored.hp.current).toBe(player.hp.current-({Paladin:6,Fighter:8,Barbarian:5,Artificer:6,Cleric:6,Wizard:6,Warlock:6,Monk:5}[cls]??0));
 fs.writeFileSync(dir+'combat-'+cls+'.json',JSON.stringify(stored));
});
