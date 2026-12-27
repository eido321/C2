import type { Character, SpellSlots } from '@/types';
import { getSpellSlots } from '@/data/levelData';
import { hitDiceAt, proficiencyAt } from './progression';
import { getPhb2024PreparedSpellBudget } from '@/data/spellLevelUp';

const SLOT_LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

/** Slots are independent checkboxes. A mask of 4 means only box three is checked. */
export function spentCount(mask: number) {
  return (mask >>> 0).toString(2).replaceAll('0', '').length;
}

/** Resync slot totals to the class table at this character level; clear stale higher-tier rows when leveling down. */
export function resyncSpellSlotRows(
  className: string,
  characterLevel: number,
  prev: SpellSlots,
): SpellSlots {
  return reconcileSlots(getSpellSlots(className, characterLevel), prev, className === 'Warlock');
}

export function reconcileSlots(table: Partial<Record<number, number>>, prev: SpellSlots, pact = false): SpellSlots {
  const next: SpellSlots = { ...prev };
  const pactSpent = pact
    ? Object.values(prev).reduce((sum, row) => sum + spentCount(row?.expended ?? 0), 0) : null;
  for (const lvl of SLOT_LEVELS) {
    const total = table[lvl] ?? 0;
    const prevRow = prev[lvl] ?? { total: 0, expended: 0 };
    const mask = (1 << total) - 1;
    const spent = pactSpent ?? spentCount(prevRow.expended);
    const sameTier = prevRow.total && spentCount(prevRow.expended & mask) === spent;
    next[lvl] = {
      total,
      expended: sameTier ? prevRow.expended & mask : (1 << Math.min(spent, total)) - 1,
    };
  }
  return next;
}

/** Prepared leveled-spell cap by class (2024 PHB; 2025 Artificer). */
export function getPreparedSpellCap(
  className: string,
  spellcastingAbilityMod: number,
  characterLevel: number,
): number | null {
  return getPhb2024PreparedSpellBudget(className, characterLevel);
}

/** Apply a new character level: proficiency bonus and spell slot table match the level (fixes manual level edits vs Level Up modal). */
export function applyCharacterLevelChange(character: Character, rawLevel: number): Character {
  if (character.classes?.length) return character;
  const newLevel = Math.min(20, Math.max(1, Number.isFinite(rawLevel) ? Math.trunc(rawLevel) : 1));
  return {
    ...character,
    level: newLevel,
    proficiencyBonus: proficiencyAt(character, newLevel),
    hitDice: hitDiceAt(character, newLevel),
    spellcasting: {
      ...character.spellcasting,
      slots: resyncSpellSlotRows(character.class, newLevel, character.spellcasting.slots),
    },
  };
}
