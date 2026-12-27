import type {BlockContentMap, SheetBlockType} from '@/types';

/** Reads a nested value such as `rows.2.name`. */
export function getPath(value: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((at, key) => (at as Record<string, unknown> | undefined)?.[key], value);
}

/** Copies `value` with one nested entry replaced. */
export function setPath<T>(value: T, path: string, next: unknown): T {
  const [key, ...rest] = path.split('.');
  const inner = rest.length ? setPath((value as Record<string, unknown>)[key], rest.join('.'), next) : next;
  if (Array.isArray(value)) return value.map((item, i) => (String(i) === key ? inner : item)) as T;
  return {...value, [key]: inner};
}

/** Every text and tick inside a block's content, as dotted paths. */
export function leafPaths(value: unknown, prefix = ''): string[] {
  if (value === null || typeof value !== 'object') return [prefix];
  return Object.entries(value).flatMap(([key, inner]) => leafPaths(inner, prefix ? `${prefix}.${key}` : key));
}

/** path, label, kind */
export type SheetField = [path: string, label: string, kind?: 'text' | 'area' | 'check'];

interface RowsConfig {
  key: string;
  name: string;
  columns: SheetField[];
  /** A fresh row; without it the rows are fixed. */
  blank?: Record<string, unknown>;
}

const attackColumns: SheetField[] = [
  ['name', 'Name'],
  ['bonus', 'Atk bonus / DC'],
  ['damage', 'Damage & type'],
  ['notes', 'Notes'],
];
const skillColumns: SheetField[] = [
  ['name', 'Name'],
  ['bonus', 'Bonus'],
  ['proficient', 'Proficient', 'check'],
  ['expertise', 'Expertise', 'check'],
];
const blankAttack = {name: '', bonus: '', damage: '', notes: ''};
const hitPointFields: SheetField[] = [
  ['current', 'Current HP'],
  ['temp', 'Temp HP'],
  ['max', 'Max HP'],
  ['diceSpent', 'Hit dice spent'],
  ['diceMax', 'Hit dice max'],
];

/** What the properties panel shows for each sheet element. */
export const SHEET_FIELDS: Record<SheetBlockType, {fields: SheetField[]; rows?: RowsConfig[]}> = {
  characterHeader: {
    fields: [
      ['name', 'Character name'],
      ['background', 'Background'],
      ['className', 'Class'],
      ['species', 'Species'],
      ['subclass', 'Subclass'],
      ['level', 'Level'],
      ['xp', 'XP'],
      ['showLooks', 'Show appearance details', 'check'],
      ['age', 'Age'],
      ['height', 'Height'],
      ['weight', 'Weight'],
      ['eyes', 'Eyes'],
      ['hair', 'Hair'],
      ['skin', 'Skin'],
      ['features', 'Distinguishing features'],
    ],
  },
  abilityCard: {
    fields: [
      ['label', 'Ability'],
      ['score', 'Score'],
      ['modifier', 'Modifier'],
      ['showSave', 'Show saving throw', 'check'],
      ['save.bonus', 'Saving throw bonus'],
      ['save.proficient', 'Saving throw proficiency', 'check'],
    ],
    rows: [{key: 'skills', name: 'Skill', columns: skillColumns, blank: {name: '', bonus: '', proficient: false, expertise: false}}],
  },
  skillList: {
    fields: [
      ['title', 'Title'],
      ['showExpertise', 'Show expertise marks', 'check'],
    ],
    rows: [
      {
        key: 'rows',
        name: 'Skill',
        columns: [skillColumns[0], ['ability', 'Ability'], ...skillColumns.slice(1)],
        blank: {name: '', ability: '', bonus: '', proficient: false, expertise: false},
      },
    ],
  },
  tickStat: {
    fields: [
      ['label', 'Label'],
      ['showValue', 'Show a value', 'check'],
      ['value', 'Value'],
      ['tickLabel', 'Tick label'],
      ['ticked', 'Ticked', 'check'],
    ],
  },
  hitPoints: {fields: hitPointFields},
  deathSaves: {
    fields: ['successes', 'failures'].flatMap((key) =>
      [0, 1, 2].map((i): SheetField => [`${key}.${i}`, `${key === 'successes' ? 'Success' : 'Failure'} ${i + 1}`, 'check']),
    ),
  },
  conditions: {
    fields: [['exhaustion', 'Exhaustion level']],
    rows: [{key: 'conditions', name: 'Condition', columns: [['name', 'Name'], ['active', 'Active', 'check']], blank: {name: '', active: false}}],
  },
  attacks: {fields: [['title', 'Title']], rows: [{key: 'rows', name: 'Attack', columns: attackColumns, blank: blankAttack}]},
  resource: {
    fields: [['title', 'Title']],
    rows: [{key: 'rows', name: 'Row', columns: [['label', 'Label'], ['value', 'Value']], blank: {label: '', value: ''}}],
  },
  coins: {
    fields: [
      ['cp', 'Copper'],
      ['sp', 'Silver'],
      ['ep', 'Electrum'],
      ['gp', 'Gold'],
      ['pp', 'Platinum'],
      ['showOther', 'Show other wealth', 'check'],
      ['other', 'Other wealth', 'area'],
    ],
  },
  subclassSpells: {
    fields: [
      ['title', 'Title'],
      ['levelLabel', 'Level column'],
    ],
    rows: [{key: 'rows', name: 'Level', columns: [['level', 'Level'], ['spells', 'Spells']], blank: {level: '', spells: ''}}],
  },
  training: {
    fields: [
      ['light', 'Light armor', 'check'],
      ['medium', 'Medium armor', 'check'],
      ['heavy', 'Heavy armor', 'check'],
      ['shields', 'Shields', 'check'],
      ['showWeaponTicks', 'Show weapon ticks', 'check'],
      ['simple', 'Simple weapons', 'check'],
      ['martial', 'Martial weapons', 'check'],
      ['improvised', 'Improvised weapons', 'check'],
      ['weapons', 'Weapons', 'area'],
      ['tools', 'Tools', 'area'],
    ],
  },
  companion: {
    fields: [
      ['name', 'Companion name'],
      ['size', 'Size'],
      ['type', 'Type'],
      ...hitPointFields,
      ['ac', 'AC'],
      ['initiative', 'Initiative'],
      ['speed', 'Speed'],
      ['senses', 'Senses', 'area'],
      ['traits', 'Traits', 'area'],
    ],
    rows: [
      {key: 'abilities', name: 'Ability', columns: [['score', 'Score'], ['modifier', 'Modifier'], ['save', 'Save']]},
      {key: 'attacks', name: 'Attack', columns: attackColumns, blank: blankAttack},
    ],
  },
};

export function isSheetBlockType(type: string): type is SheetBlockType {
  return Object.hasOwn(SHEET_FIELDS, type);
}

const ABILITIES = ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'];
const SKILLS: [string, string][] = [
  ['Acrobatics', 'Dex'],
  ['Animal Handling', 'Wis'],
  ['Arcana', 'Int'],
  ['Athletics', 'Str'],
  ['Deception', 'Cha'],
  ['History', 'Int'],
  ['Insight', 'Wis'],
  ['Intimidation', 'Cha'],
  ['Investigation', 'Int'],
  ['Medicine', 'Wis'],
  ['Nature', 'Int'],
  ['Perception', 'Wis'],
  ['Performance', 'Cha'],
  ['Persuasion', 'Cha'],
  ['Religion', 'Int'],
  ['Sleight of Hand', 'Dex'],
  ['Stealth', 'Dex'],
  ['Survival', 'Wis'],
];
export const SAVE_NAMES: [string, string][] = [
  ['Strength', 'Str'],
  ['Dexterity', 'Dex'],
  ['Constitution', 'Con'],
  ['Intelligence', 'Int'],
  ['Wisdom', 'Wis'],
  ['Charisma', 'Cha'],
];
export {SKILLS};

export const blankAttacks = (count: number) => Array.from({length: count}, () => ({...blankAttack}));

const CONDITIONS = [
  'Blinded', 'Charmed', 'Deafened', 'Frightened', 'Incapacitated', 'Invisible',
  'Paralyzed', 'Petrified', 'Poisoned', 'Restrained', 'Stunned', 'Unconscious',
];

/** Empty content for a new element; templates fill in what they know. */
export const SHEET_DEFAULTS: {[K in SheetBlockType]: () => BlockContentMap[K]} = {
  characterHeader: () => ({
    name: '', background: '', className: '', species: '', subclass: '', level: '1', xp: '', showLooks: true,
    age: '', height: '', weight: '', eyes: '', hair: '', skin: '', features: '',
  }),
  abilityCard: () => ({label: 'Strength', score: '10', modifier: '+0', showSave: false, save: {proficient: false, bonus: ''}, skills: []}),
  skillList: () => ({
    title: 'Skills',
    showExpertise: true,
    rows: SKILLS.map(([name, ability]) => ({name, ability, bonus: '', proficient: false, expertise: false})),
  }),
  tickStat: () => ({label: 'Armor Class', showValue: true, value: '10', tickLabel: 'Shield', ticked: false}),
  hitPoints: () => ({current: '', temp: '', max: '', diceSpent: '', diceMax: ''}),
  deathSaves: () => ({successes: [false, false, false], failures: [false, false, false]}),
  conditions: () => ({exhaustion: '', conditions: CONDITIONS.map((name) => ({name, active: false}))}),
  attacks: () => ({title: 'Weapon & Spell Attacks', rows: blankAttacks(4)}),
  resource: () => ({title: 'Class Resource', rows: [{label: 'Uses', value: ''}, {label: 'Spent', value: ''}]}),
  coins: () => ({cp: '', sp: '', ep: '', gp: '', pp: '', showOther: false, other: ''}),
  subclassSpells: () => ({
    title: 'Subclass Spells',
    levelLabel: 'Level',
    rows: ['3rd', '5th', '7th', '9th'].map((level) => ({level, spells: ''})),
  }),
  training: () => ({
    light: false, medium: false, heavy: false, shields: false,
    showWeaponTicks: false, simple: false, martial: false, improvised: false, weapons: '', tools: '',
  }),
  companion: () => ({
    name: '', size: '', type: '', current: '', temp: '', max: '', diceSpent: '', diceMax: '', ac: '', initiative: '', speed: '',
    abilities: ABILITIES.map((label) => ({label, score: '', modifier: '', save: ''})),
    senses: '', traits: '', attacks: blankAttacks(3),
  }),
};
