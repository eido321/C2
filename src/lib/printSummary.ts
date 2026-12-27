import { tracks } from './classes';
import { spentCount } from './reconcileCharacterLevel';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import type { Character } from '@/types';
import { formatBonus, getModifier, getProficiencyBonus, getSkillEffectiveBonus } from './utils';
import { effectiveWalkingSpeedFt } from '@/data/armor';
import { aggregateSpecialInventoryModifiers } from './specialInventoryModifiers';

/** A printable play reference when the optional fillable form isn't installed. */
export async function printSummary(c: Character) {
  const doc = await PDFDocument.create();
  doc.setTitle(c.name + ' • C2');
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const supported = new Set(regular.getCharacterSet());
  const ink = rgb(.10,.16,.24), blue = rgb(.13,.31,.62);
  let page = doc.addPage([595,842]), y = 785;
  function footer() {
    page.drawText('C2   /   PLAY REFERENCE                                        ' + doc.getPageCount(),
      { x: 44, y: 24, size: 9, font: bold, color: blue });
  }
  footer();
  function write(value: string, heading = false, size = heading ? 14 : 11) {
    const font = heading ? bold : regular;
    if (heading) y -= 10;
    for (const paragraph of value.split(/\r?\n/)) {
      let line = '';
      const draw = () => {
        if (y < (heading ? 84 : 52)) {
          page = doc.addPage([595,842]); y = 785; footer();
        }
        page.drawText(line, {x:44, y, font, size, color: heading ? blue : ink});
        y -= size + 5;
        line = '';
      };
      for (const word of paragraph.split(/\s+/)) {
        const clean = Array.from(word, ch => supported.has(ch.codePointAt(0)!) ? ch : '?').join('');
        if (line && font.widthOfTextAtSize(line + ' ' + clean, size) > 504) draw();
        if (line) line += ' ';
        let width = font.widthOfTextAtSize(line, size);
        for (const ch of clean) {
          const advance = font.widthOfTextAtSize(ch, size);
          if (width + advance > 504) { draw(); width = 0; }
          width += advance;
          line += ch;
        }
      }
      draw();
    }
  }
  const pb = c.proficiencyBonus ?? getProficiencyBonus(c.level);
  const mods = aggregateSpecialInventoryModifiers(c.specialInventoryItems);
  write(c.name || 'Unnamed hero', true, 24);
  write([c.race, tracks(c).map(t=>[t.name,t.level,t.subclass].join(' ')).join(' / '), c.background].filter(Boolean).join('   /   '));
  write('Combat', true);
  write(`AC ${c.ac}    HP ${c.hp.current} / ${c.hp.max}    Temporary ${c.hp.temp}    Hit Dice ${c.hitDice.total} (${c.hitDice.remaining} left)`);
  write(`Speed ${effectiveWalkingSpeedFt(c.speed, c.equippedArmor, c.abilities.str)} ft    Proficiency ${formatBonus(pb)}    Initiative ${formatBonus(getModifier(c.abilities.dex) + (c.initiative ?? 0) + (c.initiativeProficient ? pb : 0) + mods.initiative)}`);
  write('Abilities and skills', true);
  write(Object.entries(c.abilities).map(([key,n]) => key.toUpperCase() + ' ' + n + ' (' + formatBonus(getModifier(n)) + ')').join('   /   '));
  write(c.skills.map(s => s.name + ' ' + formatBonus(getSkillEffectiveBonus(s, c.abilities[s.ability], pb) + (mods.skills[s.name] ?? 0))).join('   /   '));
  for (const [title,rows] of [
    ['Weapons', c.weapons?.map(w => w.name)],
    ['Features', [...(c.classFeatures ?? []), ...(c.subclassFeatures ?? []), ...(c.racialTraits ?? [])].map(f => f.name + ' — ' + f.description)],
    ['Spell slots remaining', Object.entries(c.spellcasting.slots).filter(([,s]) => s.total).map(([tier,s]) => tier + ': ' + (s.total - spentCount(s.expended)) + '/' + s.total)],
    ['Pact slots remaining', Object.entries(c.pactSlots??{}).filter(([,s])=>s.total).map(([tier,s])=>tier+': '+(s.total-spentCount(s.expended))+'/'+s.total)],
    ['Spells', c.spellcasting.spells.map(s => (s.castingClass ?? c.class) + ' ' + s.level + ' • ' + s.name + (s.prepared ? ' (prepared)' : ''))],
    ['Equipment', [c.inventory, ...(c.specialInventoryItems ?? []).map(i => i.name)].filter(Boolean)],
  ] as const) {
    if (!rows?.length) continue;
    write(title, true);
    for (const row of rows) write(row);
  }
  return doc;
}
