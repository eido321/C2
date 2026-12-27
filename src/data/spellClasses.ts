import spells from './spellListPhb2024.json';
import spellClassMapPhb2024 from './spellClassMapPhb2024.json';

/**
 * Spell name → classes that have it on their list (from PHB extract parentheses + Artificer merge).
 * Regenerate with `node scripts/generate-spells-from-phb.mjs`
 */
// Keep straight apostrophes for older saves, and canonical names for the picker.
export const SPELL_CLASS_MAP: Record<string, string[]> = { ...spellClassMapPhb2024 };
for (const spell of spells) {
  const key = spell.name.replaceAll('’', "'");
  SPELL_CLASS_MAP[spell.name] = SPELL_CLASS_MAP[key] ?? spell.classes;
  SPELL_CLASS_MAP[key] = SPELL_CLASS_MAP[spell.name];
}

/** Ordered list of spellcasting classes for the filter UI */
export const SPELL_FILTER_CLASSES = [
  'Artificer',
  'Bard',
  'Cleric',
  'Druid',
  'Paladin',
  'Ranger',
  'Sorcerer',
  'Warlock',
  'Wizard',
] as const;
