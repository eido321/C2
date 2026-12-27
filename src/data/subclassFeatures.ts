// Subclass features granted on level up. Detailed entries override the fallback.
// Wording should match your table copy in public/rules.pdf where possible.

import { specialistFeatures } from './artificer';
import type { LevelFeature } from './levelData';
import { getFeaturesForLevel } from './levelData';
import phb from './phb2024SubclassFeaturesFromRules.json';
import nature from './phb2024NatureDomainSubclassFeatures.json';

const library = [...phb,...nature];

/**
 * Class-feature rows that are only “choose your subclass” placeholders.
 * When we add real subclass features, these are removed so you don’t get duplicates.
 */
export const SUBCLASS_PLACEHOLDER_NAMES = new Set([
  'Artificer Specialist',
  'Specialist Feature',
  'Barbarian Subclass',
  'Primal Path',
  'Primal Path Feature',
  'Bard College',
  'Bard College Feature',
  'Bard Subclass',
  'Cleric Subclass',
  'Divine Domain',
  'Divine Domain Feature',
  'Druid Subclass',
  'Druid Circle',
  'Druid Circle Feature',
  'Fighter Subclass',
  'Martial Archetype',
  'Martial Archetype Feature',
  'Monastic Tradition',
  'Monastic Tradition Feature',
  'Monk Subclass',
  'Monk Subclass Feature',
  'Paladin Subclass',
  'Sacred Oath',
  'Sacred Oath Feature',
  'Sacred Oath Capstone',
  'Ranger Subclass',
  'Ranger Archetype',
  'Ranger Archetype Feature',
  'Rogue Subclass',
  'Roguish Archetype',
  'Roguish Archetype Feature',
  'Sorcerer Subclass',
  'Sorcerous Origin',
  'Sorcerous Origin Feature',
  'Warlock Subclass',
  'Otherworldly Patron Feature',
  'Wizard Subclass',
  'Arcane Tradition',
  'Arcane Tradition Feature',
]);

export type MergedLevelFeature = LevelFeature & {
  featureSource: 'class' | 'subclass';
};

/**
 * Optional per-subclass, per-level rules text. Keys must match SUBCLASSES in config/constants.ts exactly.
 */
export function getSubclassFeaturesForLevel(
  className: string,
  subclass: string,
  level: number,
): LevelFeature[] {
  const specific = library.filter(f=>f.className===className && f.subclass===subclass && f.acquiredAtLevel===level);
  if (className !== 'Artificer') return specific.map(f=>({name:f.name,desc:f.description}));
  return specialistFeatures(subclass,level);
}

export function mergeClassAndSubclassLevelFeatures(
  className: string,
  level: number,
  subclass: string | undefined,
): MergedLevelFeature[] {
  const base = getFeaturesForLevel(className, level);
  const sub = subclass?.trim()
    ? getSubclassFeaturesForLevel(className, subclass.trim(), level)
    : [];

  const filteredBase =
    sub.length === 0
      ? base
      : base.filter((f) => !SUBCLASS_PLACEHOLDER_NAMES.has(f.name));

  const classPart: MergedLevelFeature[] = filteredBase.map((f) => ({
    ...f,
    featureSource: 'class',
  }));
  const subPart: MergedLevelFeature[] = sub.map((f) => ({
    ...f,
    featureSource: 'subclass',
  }));
  return [...classPart, ...subPart];
}
