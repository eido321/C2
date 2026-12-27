import {useEffect,useState} from 'react';
import {createPortal} from 'react-dom';
import {CircleHelp} from 'lucide-react';

const tips:Record<string,string>={
  Blinded:'Sight-based checks fail. Your attacks have disadvantage and attacks against you have advantage.',
  Charmed:'You cannot attack the charmer or target them with damaging abilities. They have advantage on social checks against you.',
  Deafened:'You cannot hear. Checks that require hearing fail.',
  Frightened:'While you see the source, attacks and ability checks have disadvantage. You cannot willingly move closer.',
  Incapacitated:'No actions, bonus actions or reactions. Concentration ends.',
  Invisible:'You can hide. Unless the other creature can see you, you gain advantage when attacking and it has disadvantage attacking you.',
  Paralyzed:'Incapacitated with speed zero. Strength and Dexterity saves fail. Hits from within 5 feet are critical.',
  Petrified:'Incapacitated and resistant to all damage. Immune to Poison damage and the Poisoned condition.',
  Poisoned:'Attack rolls and ability checks have disadvantage.',
  Restrained:'Speed is zero. Attacks and Dexterity saves have disadvantage. Attacks against you have advantage.',
  Stunned:'Incapacitated. Strength and Dexterity saves fail and attacks against you have advantage.',
  Unconscious:'Incapacitated, prone and unaware. Attack hits from within 5 feet are critical.',
  'Armor Class':'An attack hits if its total equals or exceeds AC. Enter an override here for effects outside the equipment calculation.',
  'Toggle rules assistant':'Search the local rules or open the official free rules when the handbook is unavailable.',
  'Casting class':'Sets which class provides this spell’s attack bonus, saving throw DC and prepared spell allowance.',
  'Spell name':'Use the spell library for rules and automatic details. Renaming a custom spell changes this sheet only.',
  'New skill':'Pick a skill granted by the new class. Existing training carries over.',
  'Hit die roll':'Enter the die result before Constitution and other HP bonuses. Use the die for the class being advanced.',
  'Cancel level up':'Discard the choices in this level-up dialog and keep your existing level.',
  'Character name':'Names and edits save in this browser. Export JSON before clearing browser data.',
  'Upload or change character portrait':'Choose or drop an image. Large images can fill browser storage.',
  'Resource name':'A named ability counter. Its recovery setting determines what happens when you rest.',
  'Attack type':'A finesse melee weapon can use Strength and still qualify for Sneak Attack. Ranged weapons cannot trigger Divine Smite.',
  'Type':'Choose the incoming damage type. The tracker applies matching defenses before HP loss.',
  'Core Stats':'Edit abilities, saves, skills, languages and training.',
  Combat:'Resolve a hit, apply damage, track conditions, spend Hit Dice or take a rest.',
  Spellbook:'Track prepared spells and spent slots. Pact Magic has its own pool on a multiclass sheet.',
  Features:'Review class and subclass benefits. Make choices such as terrain, armor model and magical discoveries here.',
  Inventory:'Track coins, gear and the bonuses of equipped special items.',
  Lore:'Record your languages, identity, history and connections.',
  Settings:'Choose visible panels, colors, display density and sheet preferences.',
  Companions:'Keep separate HP, attacks, traits and notes for each companion.',
  Faith:'Choose a Divine Order and track a deity, prayers and devotion notes.',
  'Wild Shape':'Use your Druid level to check form limits, spend uses and bookmark beasts.',
  Multiclass:'Choose an eligible new class. The next level adds its starting benefits without replacing your original saves.',
  'Heroic inspiration':'Spend this to reroll a die immediately after rolling. Use the new result.',
  'Proficiency bonus':'Calculated from total character level. Applies to trained checks, saves and attacks.',
  'Character level':'Total across all classes. Use Level Up to gain features. A manual edit skips guided choices.',
  'Short rest':'Recover short-rest resources and Pact Magic. Spend available Hit Dice separately for healing.',
  'Long rest':'Restore HP, Hit Dice, slots and tracked rest resources. Clear temporary HP, then apply any new rest benefits.',
  'Hit Dice':'Each class contributes one die per level. The die size comes from that class.',
  'Remaining Hit Dice':'Unspent dice available for short-rest healing.',
  'Current HP':'Damage reduces temporary HP before current HP. The damage tool also applies defenses and Arcane Ward.',
  'Maximum HP':'Your normal healing limit. Temporary HP stays separate.',
  'Temporary HP':'An extra buffer. Keep the larger amount when a new effect grants temporary HP.',
  'Resource recovery':'Choose when the counter refills. One use restores one on a short rest and all on a long rest.',
  'Exhaustion level':'Each level reduces speed by 5 feet and subtracts 2 from D20 Tests. Level 6 is fatal.',
  'Toggle compact spellbook':'Show slimmer rows with fewer details. This does not change your prepared spells.',
  'Pick from list':'Choose a rules entry to apply its details. Review changes before replacing existing choices.',
  'Drag to reorder':'Drag this handle to change the order of entries on this sheet.',
  'Add proficiency':'Add your proficiency bonus to this check.',
  'Remove proficiency':'Remove the proficiency bonus and any expertise on this skill.',
  'Add expertise':'Double the proficiency bonus for this skill.',
  'Add proficiency + expertise':'Gain training and double the proficiency bonus for this skill.',
  'Remove expertise':'Keep normal proficiency and remove the additional bonus.',
  'Land after long rest':'Switch automatically prepared Druid spells and, from level 10, your terrain resistance.',
  'Star Map':'Holding the chart prepares Guidance and Guiding Bolt. Stowing it restores your previous choices.',
  'Armor model after rest':'With the required tools, change your model after a short or long rest.',
  'Natural Recovery':'After a short rest, enter expended slot tiers separated by commas. Each tier must be 1–5 and the sum cannot exceed half your Druid level rounded up.',
  'Create ward':'After casting Abjuration with a spell slot, create a ward using Wizard level and Intelligence. Pay the slot separately.',
  'Learn plan':'Record a plan allowed by your Artificer level. Check the plan to count an active replica.',
  'New character':'Create a blank sheet, use the guided wizard or import a saved character.',
  'Export character':'Save JSON for a complete backup or PDF for a printable play reference.',
};
const target='[data-tip],button,input,select,textarea,a[href],[title],[role="button"]';
function control(e:Event){return e.target instanceof Element?e.target.closest<HTMLElement>(target):null}
function explain(el:HTMLElement){
  const title=el.title?.trim();
  const label=el.getAttribute('aria-label')||el.closest('label')?.firstChild?.textContent?.trim()||'';
  const text=el.tagName==='BUTTON'?el.innerText.trim():'';
  const name=label||title||text;
  if(el.dataset.tip)return el.dataset.tip;
  if(tips[name]||tips[text])return tips[name]||tips[text];
  if(/ score$/i.test(name))return 'Every two points change the modifier by one. A score of 10 or 11 gives +0. Use the score before temporary item bonuses.';
  if(/^Level up to|^Level Up$/.test(name))return 'Advance one class level. Review features, spell choices and HP before confirming.';
  if(/saving throw proficiency/.test(name))return 'Toggle training in this saving throw. Training adds your proficiency bonus.';
  if(/slot total/.test(name))return 'Maximum slots at this tier. Mark individual boxes when you spend slots.';
  if(/^Spent |slot \d/i.test(name))return 'Toggle this slot between available and spent.';
  if(/^Show /.test(name)&&tips[name.slice(5)])return tips[name.slice(5)];
  if(/^Magical Discoveries/.test(name))return 'This spell stays prepared without counting against the Bard limit. Replace one on a Bard level-up.';
  if(/^Death save/.test(name))return 'Three successes stabilize you. Three failures mean death. Choose a mark again to undo it.';
  if(/^Advance /.test(name))return el.getAttribute('aria-disabled')==='true'||el.matches(':disabled')?el.innerText:'Choose this class for your next level.';
  if(el.matches('input,textarea')&&el.getAttribute('placeholder')?.includes('Weapon Name'))return 'Use a matching weapon name to display base equipment and mastery information.';
  if(el.matches('input,textarea')&&el.getAttribute('placeholder')?.startsWith('Search '))return 'Type to filter the list, then choose a result to add it.';
  if(!name&&el.matches('button')){
    if(el.querySelector('.lucide-x'))return 'Close this panel.';
    if(el.querySelector('.lucide-trash-2'))return 'Remove this entry from your sheet.';
    if(el.querySelector('.lucide-search'))return 'Search the available entries.';
    if(el.querySelector('.lucide-grip-vertical'))return tips['Drag to reorder'];
    if(el.querySelector('.lucide-chevron-down'))return 'Show choices or additional details.';
    if(el.querySelector('.lucide-plus'))return 'Add an entry to this list.';
  }
  return title||label||el.getAttribute('placeholder')||'';
}
export function ControlHelp(){
  const [inspect,setInspect]=useState(false);
  const [tip,setTip]=useState<{text:string;x:number;y:number;above:boolean}|null>(null);
  useEffect(()=>{
    let current:HTMLElement|null=null;
    let timer=0;
    function hide(){
      clearTimeout(timer);
      if(current){
        const ids=(current.getAttribute('aria-describedby')||'').split(' ').filter(i=>i&&i!=='c2-help');
        if(ids.length)current.setAttribute('aria-describedby',ids.join(' '));else current.removeAttribute('aria-describedby');
      }
      current=null;setTip(null);
    }
    function show(el:HTMLElement,forced=false){
      hide();
      if(!el.isConnected)return;
      const text=explain(el)||(forced?el.innerText.trim().slice(0,100)||'This field edits the current sheet.':'');
      if(!text)return;
      const r=el.getBoundingClientRect(), half=Math.min(148,(innerWidth-24)/2);
      current=el;
      el.setAttribute('aria-describedby',((el.getAttribute('aria-describedby')||'')+' c2-help').trim());
      const above=r.top>innerHeight/2;
      setTip({text,x:Math.max(half+12,Math.min(innerWidth-half-12,r.left+r.width/2)),y:above?r.top-8:r.bottom+8,above});
    }
    function over(e:PointerEvent){
      if(e.pointerType==='touch'||inspect)return;
      const el=control(e);
      if(!el||el===current||el.contains(e.relatedTarget as Node|null))return;
      clearTimeout(timer);timer=window.setTimeout(()=>show(el),480);
    }
    function out(e:PointerEvent){
      if(inspect)return;
      const el=control(e);
      if(el&&!el.contains(e.relatedTarget as Node|null)&&el!==document.activeElement)hide();
    }
    function scroll(){
      if(inspect&&current){
        const r=current.getBoundingClientRect();
        if(r.bottom>0&&r.top<innerHeight){show(current,true);return}
      }
      hide();
    }
    function focus(e:FocusEvent){const el=control(e);if(el?.matches(':focus-visible')&&!inspect)show(el)}
    function click(e:MouseEvent){
      const el=control(e);
      if(!inspect||!el||el.hasAttribute('data-inspect')){hide();return}
      e.preventDefault();e.stopPropagation();show(el,true);
    }
    function key(e:KeyboardEvent){
      if(e.key==='Escape'){hide();setInspect(false)}
      if(e.key==='F1'&&control(e)){e.preventDefault();show(control(e)!,true)}
    }
    function down(e:PointerEvent){
      if(inspect&&control(e)&&!control(e)?.hasAttribute('data-inspect')){e.preventDefault();e.stopPropagation();show(control(e)!,true)}
      else hide();
    }
    document.addEventListener('pointerover',over);document.addEventListener('pointerout',out);
    document.addEventListener('pointerdown',down,true);document.addEventListener('click',click,true);
    document.addEventListener('focusin',focus);document.addEventListener('focusout',hide);
    document.addEventListener('keydown',key,true);window.addEventListener('scroll',scroll,true);window.addEventListener('resize',hide);
    return ()=>{
      hide();document.removeEventListener('pointerover',over);document.removeEventListener('pointerout',out);
      document.removeEventListener('pointerdown',down,true);document.removeEventListener('click',click,true);
      document.removeEventListener('focusin',focus);document.removeEventListener('focusout',hide);
      document.removeEventListener('keydown',key,true);window.removeEventListener('scroll',scroll,true);window.removeEventListener('resize',hide);
    };
  },[inspect]);
  return <>
    <button type="button" data-inspect="" aria-label="Control help" data-tip="Turn on help, then tap a control to read about it without activating it. Press Escape or Done to exit." aria-pressed={inspect} className="tab-btn text-ink" onClick={()=>setInspect(!inspect)}><CircleHelp size={17}/><span>{inspect?'Done':'Help'}</span></button>
    {createPortal(<>
      {inspect&&<button type="button" data-inspect="" onClick={()=>setInspect(false)} className="fixed bottom-3 right-3 z-[2000] rounded-full px-4 py-2 text-sm shadow-lg bg-blue-700 text-white no-print">Tap a control for help · Done</button>}
      {tip&&<div role="tooltip" id="c2-help" className="fixed z-[2100] pointer-events-none rounded-xl border border-slate-500 bg-zinc-950 text-white shadow-lg px-3 py-2 text-sm leading-5 no-print" style={{left:tip.x,top:tip.y,width:'min(296px, calc(100vw - 24px))',transform:tip.above?'translate(-50%,-100%)':'translateX(-50%)',overflowWrap:'anywhere'}}>{tip.text}</div>}
    </>,document.body)}
  </>;
}
