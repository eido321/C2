import type { Character } from '@/types';
import { getProficiencyBonus } from './utils';

export function classDie(cls: string) {
  if (cls === 'Barbarian') return 'd12';
  if (['Fighter','Paladin','Ranger'].includes(cls)) return 'd10';
  if (['Sorcerer','Wizard'].includes(cls)) return 'd6';
  return 'd8';
}

export function proficiencyAt(c: Character, level: number) {
  return c.proficiencyBonus != null && c.proficiencyBonus !== getProficiencyBonus(c.level)
    ? c.proficiencyBonus : getProficiencyBonus(level);
}

export function hitDiceAt(c: Character, level: number) {
  const die = c.hitDice.total.match(/d\d+/)?.[0] ?? classDie(c.class);
  return {
    total: level + die,
    remaining: Math.max(0, Math.min(level, c.hitDice.remaining + level - c.level)),
  };
}

// PHB 2024, Creation • Level Advancement. Add the new die with the old
// modifier first, then apply the Constitution change to every attained level.
export function hpIncrease(roll: number, con: number, nextCon: number, level: number, tough: number) {
  return Math.max(1, roll + con) + (nextCon - con) * level + tough;
}
