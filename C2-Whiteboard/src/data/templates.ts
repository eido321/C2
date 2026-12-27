import type {
  Block,
  BlockBase,
  BlockContentMap,
  BlockStyle,
  BlockType,
  ListItem,
  SpellEntry,
  TrainingContent,
  WhiteboardTemplate,
} from '@/types';
import {blankAttacks, SAVE_NAMES, SHEET_DEFAULTS, SKILLS} from '@/lib/sheetFields';
import {SHEET_GAP} from '@/lib/sheets';
import {slotCapacity} from '@/lib/slotRows';
import {abilityModifier, uid} from '@/lib/utils';

function mk<T extends BlockType>(
  type: T,
  rect: {x: number; y: number; width: number; height: number},
  content: BlockContentMap[T],
  style?: BlockStyle,
): BlockBase<T> {
  return {id: uid(), type, rotation: 0, ...rect, style, content};
}

type AbilityKey = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha';
const ABILITY_ORDER: [AbilityKey, string][] = [
  ['str', 'STR'],
  ['dex', 'DEX'],
  ['con', 'CON'],
  ['int', 'INT'],
  ['wis', 'WIS'],
  ['cha', 'CHA'],
];
const STANDARD_ARRAY = [15, 14, 13, 12, 10, 8];
const PROFICIENCY = 2;

interface BuiltAbilities {
  abilities: {key: string; label: string; score: number}[];
  mod: Record<AbilityKey, number>;
}

/**
 * Assign the standard array by class priority, then apply the 2024 background
 * ability boosts (+2 to the top priority, +1 to the second). This keeps the
 * displayed scores and every derived value (AC, HP, DC…) internally consistent.
 */
function buildAbilities(priority: AbilityKey[]): BuiltAbilities {
  const score = {} as Record<AbilityKey, number>;
  ABILITY_ORDER.forEach(([key]) => (score[key] = 10));
  priority.forEach((key, i) => (score[key] = STANDARD_ARRAY[i] ?? 10));
  if (priority[0]) score[priority[0]] += 2;
  if (priority[1]) score[priority[1]] += 1;

  const mod = {} as Record<AbilityKey, number>;
  (Object.keys(score) as AbilityKey[]).forEach((key) => (mod[key] = abilityModifier(score[key])));

  return {
    abilities: ABILITY_ORDER.map(([key, label]) => ({key, label, score: score[key]})),
    mod,
  };
}

const sign = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
// ── Armour class model ──────────────────────────────────────────────────────
type Defense =
  | {kind: 'armor'; label: string; base: number; addDex: boolean; maxDex?: number; shield?: boolean}
  | {kind: 'unarmored'; label: string; second: AbilityKey; shield?: boolean};

function computeAc(def: Defense, mod: Record<AbilityKey, number>): number {
  if (def.kind === 'unarmored') return 10 + mod.dex + mod[def.second] + (def.shield ? 2 : 0);
  let dex = def.addDex ? mod.dex : 0;
  if (def.maxDex !== undefined) dex = Math.min(dex, def.maxDex);
  return def.base + dex + (def.shield ? 2 : 0);
}

const HIT_DIE_MAX = {d6: 6, d8: 8, d10: 10, d12: 12} as const;
type HitDie = keyof typeof HIT_DIE_MAX;

// ── Spell table ─────────────────────────────────────────────────────────────
const SPELL_DETAILS: Record<
  string,
  Partial<Pick<SpellEntry, 'school' | 'castingTime' | 'range' | 'material' | 'duration' | 'concentration' | 'ritual' | 'attackSave' | 'damageEffect' | 'description' | 'notes'>>
> = {
  'Vicious Mockery': {
    school: 'Enchantment',
    range: '60 ft',
    duration: 'Instant',
    attackSave: 'WIS save',
    damageEffect: 'Psychic damage + disadvantage',
    description: 'Insult one creature you can see. On a failed Wisdom save it takes psychic damage and has disadvantage on its next attack roll.',
  },
  Prestidigitation: {school: 'Transmutation', range: '10 ft', duration: 'Up to 1 hour', damageEffect: 'Minor magical effect', description: 'Create a harmless magical effect: clean or soil an object, chill or warm material, make a small sensory effect, or mark an item briefly.'},
  'Healing Word': {school: 'Abjuration', castingTime: 'Bonus action', range: '60 ft', duration: 'Instant', damageEffect: 'Heal 2d4 + mod', description: 'Speak a quick healing word to restore hit points to a creature you can see within range.'},
  'Faerie Fire': {school: 'Evocation', range: '60 ft', duration: 'Concentration, 1 minute', concentration: true, attackSave: 'DEX save', damageEffect: 'Advantage vs outlined creatures', description: 'Outline creatures and objects in light. Affected creatures cannot benefit from invisibility, and attacks against them have advantage.'},
  'Dissonant Whispers': {school: 'Enchantment', range: '60 ft', duration: 'Instant', attackSave: 'WIS save', damageEffect: 'Psychic damage + reaction move', description: 'Whisper a discordant melody that harms one creature. On a failed Wisdom save, it takes psychic damage and uses its reaction to move away.'},
  'Charm Person': {school: 'Enchantment', range: '30 ft', duration: '1 hour', attackSave: 'WIS save', damageEffect: 'Charmed humanoid', description: 'Attempt to charm a humanoid. If it fails the save, it treats you as a friendly acquaintance until the spell ends or you harm it.'},
  Heroism: {school: 'Enchantment', range: 'Touch', duration: 'Concentration, 1 minute', concentration: true, damageEffect: 'Temp HP each turn; immune frightened', description: 'Bolster a willing creature with courage. It cannot be frightened and gains temporary hit points at the start of each of its turns.'},
  'Tasha’s Hideous Laughter': {school: 'Enchantment', range: '30 ft', duration: 'Concentration, 1 minute', concentration: true, attackSave: 'WIS save', damageEffect: 'Prone/incapacitated laughing', description: 'Force a creature into magical laughter. On a failed Wisdom save, it falls prone, is incapacitated, and cannot stand while laughing.'},
  'Sacred Flame': {school: 'Evocation', range: '60 ft', duration: 'Instant', attackSave: 'DEX save', damageEffect: 'Radiant damage', description: 'Call down radiant flame on a creature you can see. The target must dodge with Dexterity or take radiant damage.'},
  Guidance: {school: 'Divination', range: 'Touch', duration: 'Concentration, 1 minute', concentration: true, damageEffect: '+1d4 ability check', description: 'Touch a willing creature and guide its effort. Before the spell ends, it can add 1d4 to one ability check.'},
  Thaumaturgy: {school: 'Transmutation', range: '30 ft', duration: '1 minute', damageEffect: 'Minor divine wonder', description: 'Create a small divine sign such as a booming voice, flickering flames, tremors, an open door, or a dramatic sensory effect.'},
  'Cure Wounds': {school: 'Abjuration', range: 'Touch', duration: 'Instant', damageEffect: 'Heal 2d8 + mod', description: 'Touch a creature and restore hit points with healing magic.'},
  Bless: {school: 'Enchantment', range: '30 ft', duration: 'Concentration, 1 minute', concentration: true, damageEffect: '+1d4 attacks/saves to 3 creatures', description: 'Bless up to three creatures. While the spell lasts, each can add 1d4 to attack rolls and saving throws.'},
  'Guiding Bolt': {school: 'Evocation', range: '120 ft', duration: '1 round', attackSave: 'Ranged spell attack', damageEffect: 'Radiant damage; next attack advantage', description: 'Launch a flash of radiant energy. On a hit, the target takes radiant damage and the next attack against it has advantage.'},
  'Shield of Faith': {school: 'Abjuration', castingTime: 'Bonus action', range: '60 ft', duration: 'Concentration, 10 minutes', concentration: true, damageEffect: '+2 AC', description: 'Wrap a creature in shimmering protection, giving it a +2 bonus to Armor Class while you concentrate.'},
  'Detect Magic': {school: 'Divination', range: 'Self', duration: 'Concentration, 10 minutes', concentration: true, ritual: true, damageEffect: 'Sense magic within 30 ft', description: 'Sense magic nearby and, with focus, see a faint aura around magical creatures or objects and learn the school of magic.'},
  Druidcraft: {school: 'Transmutation', range: '30 ft', duration: 'Instant', damageEffect: 'Minor nature effect', description: 'Create a small nature effect: predict weather, make a flower bloom, create a harmless sensory sign, or light/snuff a tiny flame.'},
  'Produce Flame': {school: 'Conjuration', range: 'Self', duration: '10 minutes', attackSave: 'Ranged spell attack', damageEffect: 'Fire damage / light', description: 'Create flame in your hand for light. You can also hurl it at a creature or object to deal fire damage.'},
  'Thorn Whip': {school: 'Transmutation', range: '30 ft', duration: 'Instant', attackSave: 'Melee spell attack', damageEffect: 'Piercing damage + pull 10 ft', description: 'Create a vine-like whip covered in thorns. On a hit, it deals piercing damage and can pull the target closer.'},
  Entangle: {school: 'Conjuration', range: '90 ft', duration: 'Concentration, 1 minute', concentration: true, attackSave: 'STR save', damageEffect: 'Restrained in 20-ft square', description: 'Grasping plants fill an area. Creatures that fail a Strength save are restrained until they break free or the spell ends.'},
  Thunderwave: {school: 'Evocation', range: 'Self', duration: 'Instant', attackSave: 'CON save', damageEffect: 'Thunder damage + push', description: 'Release a wave of thunderous force around you. Creatures in the area take thunder damage and may be pushed away.'},
  'Speak with Animals': {school: 'Divination', range: 'Self', duration: '10 minutes', ritual: true, damageEffect: 'Communicate with beasts', description: 'Gain the ability to understand and verbally communicate with beasts for the duration.'},
  Command: {school: 'Enchantment', range: '60 ft', duration: '1 round', attackSave: 'WIS save', damageEffect: 'One-word command', description: 'Speak a one-word command to a creature. If it fails the Wisdom save, it obeys on its next turn if the command is not directly harmful.'},
  'Searing Smite': {school: 'Evocation', castingTime: 'Bonus action', range: 'Self', duration: 'Concentration, 1 minute', concentration: true, damageEffect: 'Weapon hit adds fire; ongoing burn', description: 'Charge your next weapon hit with searing fire. The target takes extra fire damage and may keep burning until it saves.'},
  'Compelled Duel': {school: 'Enchantment', castingTime: 'Bonus action', range: '30 ft', duration: 'Concentration, 1 minute', concentration: true, attackSave: 'WIS save', damageEffect: 'Target drawn to duel you', description: 'Challenge one creature to focus on you. On a failed save, it has trouble attacking others and moving away from you.'},
  "Hunter's Mark": {school: 'Divination', castingTime: 'Bonus action', range: '90 ft', duration: 'Concentration, 1 hour', concentration: true, damageEffect: '+1d6 weapon damage; track target', description: 'Mark a creature as your quarry. Your weapon hits deal extra damage, and you have an easier time tracking the target.'},
  "Hunter's Mark (always)": {school: 'Divination', castingTime: 'Bonus action', range: '90 ft', duration: 'Concentration, 1 hour', concentration: true, damageEffect: '+1d6 weapon damage; always prepared', description: 'Mark a creature as your quarry. This ranger version is always prepared and can be cast with free uses from Favored Enemy.'},
  'Ensnaring Strike': {school: 'Conjuration', castingTime: 'Bonus action', range: 'Self', duration: 'Concentration, 1 minute', concentration: true, attackSave: 'STR save', damageEffect: 'Restrained by vines', description: 'Empower your next weapon hit with grasping vines. The target can be restrained and take ongoing damage until it escapes.'},
  'Hail of Thorns': {school: 'Conjuration', castingTime: 'Bonus action', range: 'Self', duration: 'Concentration, 1 minute', concentration: true, attackSave: 'DEX save', damageEffect: 'Thorn burst after ranged hit', description: 'Your next ranged weapon hit bursts with thorns, damaging the target and nearby creatures.'},
  'Fog Cloud': {school: 'Conjuration', range: '120 ft', duration: 'Concentration, 1 hour', concentration: true, damageEffect: 'Heavily obscured fog sphere', description: 'Create a sphere of dense fog that heavily obscures the area, blocking sight through it.'},
  'Fire Bolt': {school: 'Evocation', range: '120 ft', duration: 'Instant', attackSave: 'Ranged spell attack', damageEffect: 'Fire damage', description: 'Hurl a mote of fire at a creature or object. On a hit, it deals fire damage and can ignite unattended flammable objects.'},
  'Ray of Frost': {school: 'Evocation', range: '60 ft', duration: 'Instant', attackSave: 'Ranged spell attack', damageEffect: 'Cold damage + -10 ft speed', description: 'Fire a freezing ray at a creature. On a hit, it takes cold damage and its speed is reduced until your next turn.'},
  'Mage Hand': {school: 'Conjuration', range: '30 ft', duration: '1 minute', damageEffect: 'Spectral hand manipulates objects', description: 'Create a floating spectral hand that can manipulate objects, open containers, or carry light items at a distance.'},
  'Minor Illusion': {school: 'Illusion', range: '30 ft', duration: '1 minute', damageEffect: 'Sound or image illusion', description: 'Create a sound or static image that can distract, mislead, or provide cover for a trick.'},
  Shield: {school: 'Abjuration', castingTime: 'Reaction', range: 'Self', duration: '1 round', damageEffect: '+5 AC; blocks Magic Missile', description: 'Use your reaction when hit to raise your AC by 5 until your next turn and negate Magic Missile.'},
  'Magic Missile': {school: 'Evocation', range: '120 ft', duration: 'Instant', damageEffect: 'Force darts; automatic hits', description: 'Create three darts of force that automatically hit creatures you can see. Split the darts among targets or focus them on one.'},
  'Chromatic Orb': {school: 'Evocation', range: '90 ft', duration: 'Instant', attackSave: 'Ranged spell attack', damageEffect: 'Elemental damage', description: 'Hurl an orb of acid, cold, fire, lightning, poison, or thunder. On a hit, it deals the chosen damage type.'},
  'Burning Hands': {school: 'Evocation', range: 'Self', duration: 'Instant', attackSave: 'DEX save', damageEffect: 'Fire cone', description: 'A cone of flame shoots from your hands. Creatures in the area take fire damage, or half on a successful Dexterity save.'},
  'Eldritch Blast': {school: 'Evocation', range: '120 ft', duration: 'Instant', attackSave: 'Ranged spell attack', damageEffect: 'Force beam', description: 'Fire a beam of crackling force at a target. On a hit, it deals force damage and can be improved by invocations.'},
  Hex: {school: 'Enchantment', castingTime: 'Bonus action', range: '90 ft', duration: 'Concentration, 1 hour', concentration: true, damageEffect: '+1d6 necrotic; ability check penalty', description: 'Curse a creature. Your hits deal extra necrotic damage, and the target has disadvantage on checks with one ability you choose.'},
  'Armor of Agathys': {school: 'Abjuration', range: 'Self', duration: '1 hour', damageEffect: 'Temp HP; cold retaliation', description: 'Cover yourself in protective frost. You gain temporary hit points, and creatures that hit you in melee take cold damage.'},
  'Arms of Hadar': {school: 'Conjuration', range: 'Self', duration: 'Instant', attackSave: 'STR save', damageEffect: 'Necrotic burst; no reactions', description: 'Summon dark tendrils around you. Nearby creatures take necrotic damage and may be unable to take reactions.'},
  'Witch Bolt': {school: 'Evocation', range: '30 ft', duration: 'Concentration, 1 minute', concentration: true, attackSave: 'Ranged spell attack', damageEffect: 'Lightning link; repeat damage', description: 'Strike a creature with lightning and maintain an arc of energy. While you concentrate, you can deal more lightning damage on later turns.'},
  Sleep: {school: 'Enchantment', range: '60 ft', duration: '1 minute', damageEffect: 'Unconscious creatures by HP pool', description: 'Send creatures into magical sleep, starting with the lowest current hit points in the area until the spell has affected enough hit points.'},
  'Feather Fall': {school: 'Transmutation', castingTime: 'Reaction', range: '60 ft', duration: '1 minute', damageEffect: 'Slow falling creatures', description: 'Use your reaction to slow falling creatures, preventing fall damage while the spell lasts.'},
  'Mage Armor': {school: 'Abjuration', range: 'Touch', duration: '8 hours', damageEffect: 'Base AC 13 + DEX', description: 'Protect an unarmored creature with magical force. Its base Armor Class becomes 13 plus Dexterity modifier.'},
};


const spellEntry = (name: string): SpellEntry => {
  const details = SPELL_DETAILS[name];
  const effect = [details?.attackSave, details?.damageEffect].filter(Boolean).join(' · ');
  return {
    id: uid('sp'),
    prepared: Boolean(name),
    name,
    castingTime: name ? details?.castingTime ?? '1 action' : '',
    range: details?.range ?? '',
    components: {v: Boolean(name), s: Boolean(name), m: Boolean(details?.material)},
    duration: details?.duration,
    concentration: details?.concentration ?? false,
    ritual: details?.ritual ?? false,
    school: details?.school,
    material: details?.material,
    attackSave: details?.attackSave,
    damageEffect: details?.damageEffect,
    description: details?.description,
    notes: effect,
  };
};

/** Known spells first, then blank lines up to `lines[level]` for each spell level. */
function spellTable(rect: Rect, title: string, known: Record<number, string[]>, lines: number[], accent: string): Block {
  return mk('spellList', rect, {
    title,
    layout: 'table',
    showHeader: false,
    columns: ['castingTime', 'range', 'components', 'duration', 'attackSave', 'damageEffect', 'concentration', 'ritual'],
    groups: lines.flatMap((count, level) => {
      const names = known[level] ?? [];
      const total = Math.max(count, names.length);
      if (!total) return [];
      const spells = Array.from({length: total}, (_, i) => spellEntry(names[i] ?? ''));
      return [{id: uid('sg'), level, slotsTotal: 0, slotsExpended: 0, spells}];
    }),
  }, {fontSize: 15, showBorder: true, borderColor: accent});
}

// ── Page layout ─────────────────────────────────────────────────────────────
// Every sheet is one letter-shaped page, as on the printed 2024 sheets. The pages sit side by side and
// SHEET_GAP apart, which the PDF export turns into one page each.
interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}
const LEFT = 60;
const TOP = 40;
const PAGE_W = 1278;
const PAGE_H = 1660;
const GAP = 14;
const BORDER = {showBorder: true};
const SMALL = {fontSize: 14, showBorder: true};

/** Rectangles measured from the top-left corner of page `index`. */
const page = (index: number) => (x: number, y: number, width: number, height: number): Rect => ({
  x: LEFT + index * (PAGE_W + SHEET_GAP) + x,
  y: TOP + y,
  width,
  height,
});

type Place = (rect: Rect) => Block;
const stat = (label: string, value = '', hint = ''): Place => (rect) =>
  mk('statBlock', rect, {label, value, hint}, {fontSize: 14, showBorder: true, align: 'center'});
const note = (title: string, text = '', columns?: number): Place => (rect) => mk('text', rect, {title, text, columns}, SMALL);
const list = (title: string, items: ListItem[], checklist = false): Place => (rect) =>
  mk('list', rect, {title, items, ordered: false, checklist}, {...SMALL, align: 'center'});
const resource = (title: string, ...rows: [string, string][]): Place => (rect) =>
  mk('resource', rect, {title, rows: rows.map(([label, value]) => ({label, value}))}, BORDER);
const subclassSpells = (title: string, className: string, levels: string[]): Place => (rect) =>
  mk('subclassSpells', rect, {title, levelLabel: `${className} level`, rows: levels.map((level) => ({level, spells: ''}))}, SMALL);
const slots = (levels: 5 | 9, first = 2): Place => (rect) =>
  mk('spellSlots', rect, {
    levels,
    rows: slotCapacity.map((count, level) => ({total: level ? 0 : first, used: Array<boolean>(count).fill(false)})),
  }, levels === 9 ? {fontSize: 11, showBorder: true} : BORDER);
const casting = (ability: string, modifier: number): Place => (rect) =>
  mk('abilityScore', rect, {
    ability,
    modifier: sign(modifier),
    saveDc: `${8 + PROFICIENCY + modifier}`,
    attackBonus: sign(PROFICIENCY + modifier),
  }, {fontSize: 11, showBorder: true});
/** Two places above each other in one cell. */
const stacked = (top: Place, bottom: Place): Place[] => [top, bottom];

const attackRows = (attacks: Attack[], count: number) => [
  ...attacks.map(([name, bonus, damage, notes]) => ({name, bonus, damage, notes})),
  ...blankAttacks(Math.max(0, count - attacks.length)),
];

function companion(rect: Rect): Block {
  return mk('companion', rect, SHEET_DEFAULTS.companion(), BORDER);
}

/** Appearance, backstory, equipment, languages and coins: the top half of every second page. */
function biography(at: ReturnType<typeof page>, spec: ClassSpec): Block[] {
  const w = (PAGE_W - GAP * 2) / 3;
  const [x2, x3] = [w + GAP, (w + GAP) * 2];
  return [
    mk('image', at(0, 0, w, 460), {src: '', alt: 'Appearance', fit: 'cover'}, BORDER),
    note('Description')(at(0, 460 + GAP, w, 170)),
    list('Languages', spec.languages)(at(0, 644 + GAP, w, 160)),
    note('Backstory & Personality', spec.notes)(at(x2, 0, w, 710)),
    note('Alignment')(at(x2, 710 + GAP, w, 94)),
    list('Equipment', spec.equipment)(at(x3, 0, w, 460)),
    list('Magic Item Attunement', attunement(), true)(at(x3, 460 + GAP, w, 170)),
    mk('coins', at(x3, 644 + GAP, w, 160), {...SHEET_DEFAULTS.coins(), gp: spec.gold}, BORDER),
  ];
}
const attunement = () => ['', '', ''].map((text) => ({text, checked: false}));

const ABILITY_NAMES = Object.fromEntries(ABILITY_ORDER.map(([key], i) => [key, SAVE_NAMES[i][0]])) as Record<AbilityKey, string>;

function classSheet(spec: ClassSpec): Block[] {
  const {abilities, mod} = buildAbilities(spec.priority);
  const edge = {showBorder: true, borderColor: spec.accent};
  const at = page(0);
  const blocks: Block[] = [];

  // Columns: abilities · saves and skills · combat · class features.
  const [A, B, C, D] = [186, 216, 434, 400];
  const xB = A + GAP;
  const xC = xB + B + GAP;
  const xD = xC + C + GAP;
  const lowerY = 1306;

  blocks.push(
    mk('characterHeader', at(0, 0, PAGE_W, 160), {...SHEET_DEFAULTS.characterHeader(), className: spec.className}, edge),
    stat('Proficiency Bonus', sign(PROFICIENCY))(at(0, 174, A, 112)),
    mk('tickStat', at(xB, 174, B, 112), {label: 'Heroic Inspiration', showValue: false, value: '', tickLabel: '', ticked: false}, BORDER),
  );

  const cardH = (lowerY - 300 - GAP * 6) / 6;
  abilities.forEach(({key, score}, i) =>
    blocks.push(
      mk('abilityCard', at(0, 300 + i * (cardH + GAP), A, cardH), {
        ...SHEET_DEFAULTS.abilityCard(),
        label: ABILITY_NAMES[key as AbilityKey],
        score: `${score}`,
        modifier: sign(mod[key as AbilityKey]),
      }, BORDER),
    ),
  );

  blocks.push(
    mk('skillList', at(xB, 300, B, 214), {
      title: 'Saving Throws',
      showExpertise: false,
      rows: ABILITY_ORDER.map(([key]) => {
        const proficient = spec.saves.includes(key);
        return {name: ABILITY_NAMES[key], ability: '', proficient, expertise: false, bonus: sign(mod[key] + (proficient ? PROFICIENCY : 0))};
      }),
    }, BORDER),
    mk('skillList', at(xB, 528, B, 638), {
      title: 'Skills',
      showExpertise: true,
      rows: SKILLS.map(([name, ability]) => ({
        name,
        ability,
        proficient: false,
        expertise: false,
        bonus: sign(mod[ability.toLowerCase() as AbilityKey]),
      })),
    }, BORDER),
    stat('Passive Perception', `${10 + mod.wis}`)(at(xB, 1180, B, 112)),
    mk('training', at(0, lowerY, A + GAP + B, PAGE_H - lowerY), {...SHEET_DEFAULTS.training(), ...spec.training}, SMALL),
  );

  const statW = (C - GAP * 2) / 3;
  blocks.push(
    stat('Initiative', sign(mod.dex))(at(xC, 174, statW, 112)),
    mk('tickStat', at(xC + statW + GAP, 174, statW, 112), {
      label: 'Armor Class',
      showValue: true,
      value: `${computeAc(spec.defense, mod)}`,
      tickLabel: 'Shield',
      ticked: Boolean(spec.defense.shield),
    }, edge),
    stat('Speed', spec.speed ?? '30 ft')(at(xC + (statW + GAP) * 2, 174, statW, 112)),
    mk('deathSaves', at(xC, 300, C, 84), SHEET_DEFAULTS.deathSaves(), BORDER),
  );
  const hp = `${HIT_DIE_MAX[spec.hitDie] + mod.con}`;
  blocks.push(mk('hitPoints', at(xC, 398, C, 146), {current: hp, temp: '', max: hp, diceSpent: '0', diceMax: `1${spec.hitDie}`}, BORDER));

  // Attacks fill whatever the class's own boxes leave free.
  const own = spec.column(mod);
  const ownH = own.reduce((sum, [height]) => sum + height + GAP, 0);
  const attacksH = PAGE_H - 558 - ownH;
  blocks.push(
    mk('attacks', at(xC, 558, C, attacksH), {
      title: 'Weapon & Spell Attacks',
      rows: attackRows(spec.attacks, Math.floor((attacksH - 75) / 58)),
    }, BORDER),
  );
  let y = 558 + attacksH + GAP;
  for (const [height, ...cells] of own) {
    const width = (C - GAP * (cells.length - 1)) / cells.length;
    cells.forEach((cell, i) => {
      const x = xC + i * (width + GAP);
      const parts = Array.isArray(cell) ? cell : [cell];
      const partH = (height - GAP * (parts.length - 1)) / parts.length;
      parts.forEach((part, k) => blocks.push(part(at(x, y + k * (partH + GAP), width, partH))));
    });
    y += height + GAP;
  }

  const featuresY = spec.grantedSpells ? 174 + 210 + GAP : 174;
  if (spec.grantedSpells) blocks.push(spec.grantedSpells(at(xD, 174, D, 210)));
  const features: ListItem[] = [
    ...spec.features,
    spec.secondList.title,
    ...spec.secondList.items.map((text) => ({text, indent: 1})),
  ];
  blocks.push(mk('list', at(xD, featuresY, D, PAGE_H - featuresY), {title: 'Class Features', items: features, ordered: false}, {...edge, fontSize: 15, align: 'center'}));

  // Second page: who the character is, plus a companion and notes.
  const second = page(1);
  blocks.push(...biography(second, spec));
  const half = 832;
  if (spec.noCompanion) {
    blocks.push(note('Notes')(second(0, half, PAGE_W, PAGE_H - half)));
  } else {
    const w = (PAGE_W - GAP) / 2;
    blocks.push(companion(second(0, half, w, PAGE_H - half)), note('Notes')(second(w + GAP, half, w, PAGE_H - half)));
  }

  if (spec.spell) {
    const {title, cantrips, spells, lines} = spec.spell;
    blocks.push(spellTable(page(2)(0, 0, PAGE_W, PAGE_H), title, {0: cantrips, 1: spells}, lines, spec.accent));
  }
  return blocks;
}

// ── Class configuration ─────────────────────────────────────────────────────
type Attack = [name: string, bonus: string, damage: string, notes: string];
/** A full-width row of the combat column: its height, then its cells from left to right. */
type ColumnRow = [height: number, ...cells: (Place | Place[])[]];

interface SpellSpec {
  title: string;
  cantrips: string[];
  spells: string[];
  /** Ruled lines per spell level, starting with cantrips. */
  lines: number[];
}

interface ClassSpec {
  id: string;
  className: string;
  accent: string;
  description: string;
  hitDie: HitDie;
  saves: AbilityKey[];
  priority: AbilityKey[];
  defense: Defense;
  speed?: string;
  /** The class's own boxes under the attacks. */
  column: (mod: Record<AbilityKey, number>) => ColumnRow[];
  /** Subclass spells printed above the features. */
  grantedSpells?: Place;
  noCompanion?: boolean;
  features: string[];
  secondList: {title: string; items: string[]};
  spell?: SpellSpec;
  training: Partial<TrainingContent>;
  languages: string[];
  attacks: Attack[];
  equipment: string[];
  gold: string;
  notes: string;
}

const FULL_CASTER_LINES = [6, 8, 5, 5, 4, 4, 3, 2, 2, 2];
const HALF_CASTER_LINES = [2, 11, 9, 8, 6, 5];

const CLASS_SPECS: ClassSpec[] = [
  {
    id: 'barbarian',
    className: 'Barbarian',
    accent: '#b91c1c',
    description: 'A d12 bruiser built around Rage — Unarmored Defense, Reckless Attack and Weapon Mastery.',
    hitDie: 'd12',
    saves: ['str', 'con'],
    priority: ['str', 'con', 'dex', 'wis', 'cha', 'int'],
    defense: {kind: 'unarmored', label: '10 + DEX + CON', second: 'con'},
    column: () => [
      [230, stacked(stat('Brutal Strike Damage', '', 'level 9'), stat('Weapon Masteries', '2')), resource('Rage', ['Damage', '+2'], ['Uses', '2'], ['Spent', '0'])],
      [230, note('Additional Notes')],
    ],
    features: [
      'Rage (L1)',
      'Unarmored Defense (L1)',
      'Weapon Mastery (L1)',
      'Danger Sense (L2)',
      'Reckless Attack (L2)',
      'Primal Knowledge (L3)',
    ],
    secondList: {
      title: 'Rage Benefits',
      items: [
        'Resistance to bludgeoning / piercing / slashing',
        'Advantage on Strength checks & saves',
        '+2 damage on Strength attacks',
        'Lasts 10 rounds; extend by attacking',
        'Cannot cast or concentrate on spells',
      ],
    },
    training: {light: true, medium: true, shields: true, weapons: 'Simple and Martial weapons'},
    languages: ['Common', '', ''],
    attacks: [
      ['Greataxe', '+5', '1d12+3 slashing', 'Heavy, Two-Handed · Cleave'],
      ['Handaxe', '+5', '1d6+3 slashing', 'Light, Thrown 20/60 · Vex'],
    ],
    equipment: ['Greataxe', '4 Handaxes', "Explorer's Pack", 'Javelin ×4'],
    gold: '15',
    notes: 'A fury given form. Your rage is a wellspring of primal power — let it loose and let nothing stand in your path.',
  },
  {
    id: 'bard',
    className: 'Bard',
    accent: '#a21caf',
    description: 'A charismatic full caster: Bardic Inspiration, Expertise, Jack of All Trades and a flexible spell list.',
    hitDie: 'd8',
    saves: ['dex', 'cha'],
    priority: ['cha', 'dex', 'con', 'wis', 'int', 'str'],
    defense: {kind: 'armor', label: 'Leather + DEX', base: 11, addDex: true},
    column: (mod) => [
      [120, note('Additional Notes')],
      [212, casting('Charisma', mod.cha), resource('Bardic Inspiration', ['Die', 'd6'], ['Uses', `${mod.cha}`], ['Spent', '0'])],
      [170, slots(9)],
    ],
    features: [
      'Spellcasting (L1)',
      'Bardic Inspiration d6 (L1)',
      'Expertise (L2)',
      'Jack of All Trades (L2)',
      'Bard Subclass (L3)',
      'Font of Inspiration (L5)',
    ],
    secondList: {
      title: 'Bardic Inspiration',
      items: [
        'Bonus Action, target within 60 ft',
        'They add 1d6 to one roll',
        'Uses = Charisma modifier / long rest',
        'Kept until spent or next long rest',
        'Die grows: d8 (L5), d10 (L10), d12 (L15)',
      ],
    },
    spell: {
      title: 'Cantrips & Prepared Spells',
      cantrips: ['Vicious Mockery', 'Prestidigitation'],
      spells: ['Healing Word', 'Faerie Fire', 'Dissonant Whispers', 'Charm Person', 'Heroism', 'Tasha’s Hideous Laughter'],
      lines: FULL_CASTER_LINES,
    },
    training: {light: true, weapons: 'Simple weapons', tools: 'Three musical instruments'},
    languages: ['Common', '', ''],
    attacks: [
      ['Rapier', '+4', '1d8+2 piercing', 'Finesse'],
      ['Dagger', '+4', '1d4+2 piercing', 'Finesse, Light, Thrown 20/60'],
      ['Vicious Mockery', 'DC 13', '1d6 psychic', 'WIS save, 60 ft · Disadvantage on its next attack'],
    ],
    equipment: ['Rapier', 'Leather Armor', 'Lute (instrument)', 'Dagger', "Entertainer's Pack"],
    gold: '19',
    notes: 'Words are your weapon and wonder your trade. Every tavern is a stage, every foe an audience yet to be won over.',
  },
  {
    id: 'cleric',
    className: 'Cleric',
    accent: '#ca8a04',
    description: 'A full caster channeling divine power: Channel Divinity, Divine Order and healing prayers.',
    hitDie: 'd8',
    saves: ['wis', 'cha'],
    priority: ['wis', 'con', 'str', 'cha', 'dex', 'int'],
    defense: {kind: 'armor', label: 'Chain Mail + shield', base: 16, addDex: false, shield: true},
    column: (mod) => [
      [212, casting('Wisdom', mod.wis), resource('Channel Divinity', ['Uses', ''], ['Spent', ''])],
      [170, slots(9)],
      [200, subclassSpells('Domain Spells', 'Cleric', ['3rd', '5th', '7th', '9th'])],
    ],
    features: [
      'Spellcasting (L1)',
      'Divine Order: Protector / Thaumaturge (L1)',
      'Channel Divinity (L2)',
      'Sear Undead (L5)',
      'Blessed Strikes (L7)',
      'Divine Intervention (L10)',
    ],
    secondList: {
      title: 'Channel Divinity',
      items: [
        '2 uses · regain 1 on short rest',
        'Divine Spark: 1d8 + WIS, heal or harm',
        'Turn Undead: WIS save within 30 ft',
        'Failed foes are Frightened & Incapacitated',
        'More options unlock with your subclass (L3)',
      ],
    },
    spell: {
      title: 'Cantrips & Prepared Spells',
      cantrips: ['Sacred Flame', 'Guidance', 'Thaumaturgy'],
      spells: ['Cure Wounds', 'Bless', 'Guiding Bolt', 'Shield of Faith', 'Healing Word', 'Detect Magic'],
      lines: FULL_CASTER_LINES,
    },
    training: {light: true, medium: true, shields: true, weapons: 'Simple weapons'},
    languages: ['Common', '', ''],
    attacks: [
      ['Mace', '+3', '1d6+1 bludgeoning', ''],
      ['Sacred Flame', 'DC 13', '1d8 radiant', 'DEX save, 60 ft'],
      ['Guiding Bolt', '+5', '4d6 radiant', '120 ft · next attack has Advantage'],
    ],
    equipment: ['Mace', 'Chain Mail', 'Shield & Holy Symbol', "Priest's Pack", 'Warhammer'],
    gold: '7',
    notes: 'You carry a fragment of the divine into a broken world — to mend, to shield, and when needed, to smite.',
  },
  {
    id: 'druid',
    className: 'Druid',
    accent: '#15803d',
    description: 'A full caster bonded to nature: Wild Shape, Druidic, Primal Order and primal spells.',
    hitDie: 'd8',
    saves: ['int', 'wis'],
    priority: ['wis', 'con', 'dex', 'int', 'cha', 'str'],
    defense: {kind: 'armor', label: 'Leather + DEX + shield', base: 11, addDex: true, shield: true},
    column: (mod) => [
      [212, casting('Wisdom', mod.wis), resource('Wild Shape', ['Max CR', ''], ['Uses', ''], ['Spent', ''])],
      [130, note('Beast Shapes Known')],
      [170, slots(9)],
    ],
    grantedSpells: subclassSpells('Circle Spells', 'Druid', ['3rd', '5th', '7th', '9th']),
    features: [
      'Spellcasting (L1)',
      'Druidic (L1)',
      'Primal Order: Magician / Warden (L1)',
      'Wild Shape (L2)',
      'Wild Companion (L2)',
      'Druid Subclass (L3)',
    ],
    secondList: {
      title: 'Wild Shape',
      items: [
        '2 uses · regain on short or long rest',
        'Bonus Action to transform into a beast',
        'Beast options limited by CR & movement',
        'Wild Companion: spend a use for a familiar',
        'Duration: hours equal to ½ Druid level',
      ],
    },
    spell: {
      title: 'Cantrips & Prepared Spells',
      cantrips: ['Produce Flame', 'Thorn Whip'],
      spells: ['Cure Wounds', 'Entangle', 'Faerie Fire', 'Thunderwave', 'Healing Word', 'Speak with Animals'],
      lines: FULL_CASTER_LINES,
    },
    training: {light: true, shields: true, weapons: 'Simple weapons', tools: 'Herbalism Kit'},
    languages: ['Common', 'Druidic', '', ''],
    attacks: [
      ['Quarterstaff', '+1', '1d6-1 bludgeoning', 'Versatile (1d8)'],
      ['Produce Flame', '+5', '1d8 fire', '60 ft'],
      ['Thorn Whip', '+5', '1d6 piercing', '30 ft · pulls up to 10 ft'],
    ],
    equipment: ['Quarterstaff', 'Leather Armor', 'Wooden Shield', 'Druidic Focus & Sickle', 'Herbalism Kit'],
    gold: '9',
    notes: 'The old growth remembers your name. You speak for root and river, and shift your shape to match the hunt.',
  },
  {
    id: 'fighter',
    className: 'Fighter',
    accent: '#475569',
    description: 'A versatile d10 martial: Fighting Style, Second Wind, Action Surge and three Weapon Masteries.',
    hitDie: 'd10',
    saves: ['str', 'con'],
    priority: ['str', 'con', 'dex', 'wis', 'cha', 'int'],
    defense: {kind: 'armor', label: 'Chain Mail + shield', base: 16, addDex: false, shield: true},
    column: () => [
      [190, resource('Second Wind', ['Heals', '1d10+1'], ['Uses', '2'], ['Spent', '0']), resource('Action Surge', ['Uses', ''], ['Spent', ''])],
      [210, list('Weapon Masteries', ['Longsword: Sap', 'Longbow: Slow', 'Handaxe: Vex'])],
      [180, note('Additional Notes')],
    ],
    features: [
      'Fighting Style (L1)',
      'Second Wind (L1)',
      'Weapon Mastery (L1)',
      'Tactical Mind (L2)',
      'Action Surge (L2)',
      'Fighter Subclass (L3)',
    ],
    secondList: {
      title: 'Second Wind & Action Surge',
      items: [
        'Second Wind: Bonus Action, heal 1d10 + level',
        'Regain one use on a short rest, all on a long rest',
        'Action Surge: one more action (L2)',
        'Tactical Mind: add 1d10 to a failed check (L2)',
        'Swap a weapon mastery on a long rest',
      ],
    },
    training: {light: true, medium: true, heavy: true, shields: true, weapons: 'Simple and Martial weapons'},
    languages: ['Common', '', ''],
    attacks: [
      ['Longsword', '+5', '1d8+3 slashing', 'Versatile (1d10) · Sap'],
      ['Longbow', '+3', '1d8+1 piercing', 'Heavy, 150/600 · Slow'],
    ],
    equipment: ['Chain Mail', 'Longsword & Shield', 'Longbow & 20 Arrows', "Dungeoneer's Pack"],
    gold: '4',
    notes: 'Steel is a language you speak fluently. Where others see chaos in battle, you see openings.',
  },
  {
    id: 'monk',
    className: 'Monk',
    accent: '#c2410c',
    description: 'A nimble d8 martial artist: Focus Points, the Martial Arts die and Unarmored Movement.',
    hitDie: 'd8',
    saves: ['str', 'dex'],
    priority: ['dex', 'wis', 'con', 'str', 'cha', 'int'],
    defense: {kind: 'unarmored', label: '10 + DEX + WIS', second: 'wis'},
    column: (mod) => [
      [230, stacked(stat('Martial Arts Die', '1d6'), stat('Unarmored Movement', '', 'level 2')), resource('Focus Points', ['Uses', ''], ['Spent', ''], ['Martial Arts save DC', `${8 + PROFICIENCY + mod.wis}`])],
      [290, note('Additional Notes')],
    ],
    noCompanion: true,
    features: [
      'Martial Arts (L1)',
      'Unarmored Defense (L1)',
      "Monk's Focus (L2)",
      'Unarmored Movement (L2)',
      'Uncanny Metabolism (L2)',
      'Deflect Attacks (L3)',
    ],
    secondList: {
      title: 'Focus Points (Ki)',
      items: [
        'Flurry of Blows: 1 FP → 2 unarmed strikes',
        'Patient Defense: 1 FP → Disengage + Dodge',
        'Step of the Wind: 1 FP → Dash + Disengage',
        'Focus save DC = 8 + WIS + proficiency',
        'Uncanny Metabolism: refund on initiative (L2)',
      ],
    },
    training: {weapons: 'Simple weapons, Martial weapons with the Light property', tools: "One Artisan's Tools or instrument"},
    languages: ['Common', '', ''],
    attacks: [
      ['Unarmed Strike', '+5', '1d6+3 bludgeoning', 'Bonus Action strike'],
      ['Spear', '+5', '1d6+3 piercing', 'Thrown 20/60, Versatile (1d8)'],
      ['Dart', '+5', '1d4+3 piercing', 'Finesse, Thrown 20/60'],
    ],
    equipment: ['Spear', '10 Darts', "Explorer's Pack", "Artisan's Tools"],
    gold: '11',
    notes: 'Body and mind move as one. Through discipline you turn breath into force and stillness into speed.',
  },
  {
    id: 'paladin',
    className: 'Paladin',
    accent: '#a16207',
    description: 'A half-caster crusader: Lay on Hands, Divine Smite, Channel Divinity and an unbreakable oath.',
    hitDie: 'd10',
    saves: ['wis', 'cha'],
    priority: ['str', 'cha', 'con', 'wis', 'dex', 'int'],
    defense: {kind: 'armor', label: 'Chain Mail + shield', base: 16, addDex: false, shield: true},
    column: (mod) => [
      [108, stat('Weapon Masteries', '2'), stat("Paladin's Smite", '', 'level 2')],
      [206, casting('Charisma', mod.cha), resource('Channel Divinity', ['Uses', ''], ['Spent', ''])],
      [206, slots(5), resource('Lay on Hands', ['Pool', '5'], ['Spent', '0'])],
      [150, note('Additional Notes')],
    ],
    grantedSpells: subclassSpells('Oath Spells', 'Paladin', ['3rd', '5th', '9th', '13th', '17th']),
    features: [
      'Lay on Hands (L1)',
      'Spellcasting (L1)',
      'Weapon Mastery (L1)',
      'Fighting Style (L2)',
      "Paladin's Smite (L2)",
      'Channel Divinity (L3)',
      'Aura of Protection (L6)',
    ],
    secondList: {
      title: 'Divine Smite & Auras',
      items: [
        'Lay on Hands: 5 × level HP pool (Bonus Action)',
        'Cure a disease or poison for 5 HP',
        'Divine Smite: 2d8 radiant on a hit (spell)',
        '+1d8 per slot level above 1st, +1d8 vs Undead/Fiends',
        'Aura of Protection: +CHA to saves (L6)',
      ],
    },
    spell: {
      title: 'Prepared Spells',
      cantrips: [],
      spells: ['Heroism', 'Searing Smite', 'Bless', 'Command', 'Shield of Faith', 'Compelled Duel'],
      lines: HALF_CASTER_LINES,
    },
    training: {light: true, medium: true, heavy: true, shields: true, weapons: 'Simple and Martial weapons'},
    languages: ['Common', '', ''],
    attacks: [
      ['Longsword', '+5', '1d8+3 slashing', 'Versatile (1d10) · Sap'],
      ['Javelin', '+5', '1d6+3 piercing', 'Thrown 30/120 · Slow'],
    ],
    equipment: ['Chain Mail', 'Longsword & Shield', 'Holy Symbol', "Priest's Pack", '6 Javelins'],
    gold: '9',
    notes: 'Your oath is a blade against the dark. Where evil festers, you answer with radiant, righteous fury.',
  },
  {
    id: 'ranger',
    className: 'Ranger',
    accent: '#4d7c0f',
    description: "A half-caster tracker: Favored Enemy, Hunter's Mark, Weapon Mastery and wilderness lore.",
    hitDie: 'd10',
    saves: ['str', 'dex'],
    priority: ['dex', 'wis', 'con', 'str', 'int', 'cha'],
    defense: {kind: 'armor', label: 'Studded Leather + DEX', base: 12, addDex: true},
    column: (mod) => [
      [206, casting('Wisdom', mod.wis), resource('Favored Enemy', ['Uses', '2'], ['Spent', '0'])],
      [206, slots(5), list('Weapon Masteries', ['Longbow: Slow', 'Scimitar: Nick'])],
      [190, note('Additional Notes')],
    ],
    features: [
      'Spellcasting (L1)',
      'Favored Enemy (L1)',
      'Weapon Mastery (L1)',
      'Deft Explorer (L2)',
      'Fighting Style (L2)',
      'Ranger Subclass (L3)',
    ],
    secondList: {
      title: "Hunter's Mark",
      items: [
        'Always prepared · cast free ×2 per long rest',
        'Bonus Action, 90 ft, Concentration',
        '+1d6 damage to the marked target',
        'Advantage to track or find it',
        'Move the mark to a new target on a kill',
      ],
    },
    spell: {
      title: 'Prepared Spells',
      cantrips: [],
      spells: ["Hunter's Mark (always)", 'Cure Wounds', 'Ensnaring Strike', 'Hail of Thorns', 'Speak with Animals', 'Fog Cloud'],
      lines: HALF_CASTER_LINES,
    },
    training: {light: true, medium: true, shields: true, weapons: 'Simple and Martial weapons'},
    languages: ['Common', '', ''],
    attacks: [
      ['Longbow', '+5', '1d8+3 piercing', 'Heavy, 150/600 · Slow'],
      ['Scimitar', '+5', '1d6+3 slashing', 'Finesse, Light · Nick'],
    ],
    equipment: ['Studded Leather', 'Longbow & 20 Arrows', 'Scimitar ×2', "Explorer's Pack"],
    gold: '14',
    notes: 'The wilderness is your ally and your armory. No trail is too cold, no quarry beyond your reach.',
  },
  {
    id: 'rogue',
    className: 'Rogue',
    accent: '#334155',
    description: "A precision skirmisher: Sneak Attack, Expertise, Cunning Action and Thieves' Cant.",
    hitDie: 'd8',
    saves: ['dex', 'int'],
    priority: ['dex', 'con', 'int', 'wis', 'cha', 'str'],
    defense: {kind: 'armor', label: 'Leather + DEX', base: 11, addDex: true},
    column: () => [
      [190, resource('Sneak Attack', ['Damage', '1d6'], ['Per turn', '1']), list('Weapon Masteries', ['Shortbow: Vex', 'Dagger: Nick'])],
      [290, note('Additional Notes')],
    ],
    features: [
      'Expertise (L1)',
      'Sneak Attack (L1)',
      "Thieves' Cant (L1)",
      'Weapon Mastery (L1)',
      'Cunning Action (L2)',
      'Steady Aim (L3)',
    ],
    secondList: {
      title: 'Sneak Attack',
      items: [
        '1d6 extra damage · once per turn',
        'Need Advantage OR an ally within 5 ft of target',
        'Weapon must have Finesse or be ranged',
        '+1d6 at levels 3, 5, 7, 9…',
        'Cunning Action: Dash/Disengage/Hide as Bonus',
      ],
    },
    training: {light: true, weapons: 'Simple weapons, Martial weapons with Finesse or Light', tools: "Thieves' Tools"},
    languages: ['Common', "Thieves' Cant", '', ''],
    attacks: [
      ['Rapier', '+5', '1d8+3 piercing', 'Finesse'],
      ['Shortbow', '+5', '1d6+3 piercing', '80/320 · Vex'],
      ['Dagger', '+5', '1d4+3 piercing', 'Finesse, Light, Thrown 20/60 · Nick'],
    ],
    equipment: ['Leather Armor', 'Rapier', 'Shortbow & 20 Arrows', "Thieves' Tools", '2 Daggers'],
    gold: '8',
    notes: 'You are the knife in the dark and the smile that hides it. Timing is everything, and yours is perfect.',
  },
  {
    id: 'sorcerer',
    className: 'Sorcerer',
    accent: '#be123c',
    description: 'A full caster with innate power: Sorcery Points, Metamagic and Innate Sorcery.',
    hitDie: 'd6',
    saves: ['con', 'cha'],
    priority: ['cha', 'con', 'dex', 'wis', 'int', 'str'],
    defense: {kind: 'armor', label: 'Mage Armor + DEX', base: 13, addDex: true},
    column: (mod) => [
      [212, casting('Charisma', mod.cha), resource('Sorcery Points', ['Spent', ''], ['Max', ''])],
      [170, slots(9)],
      [200, subclassSpells('Subclass Spells', 'Sorcerer', ['3rd', '5th', '7th', '9th'])],
    ],
    noCompanion: true,
    features: [
      'Spellcasting (L1)',
      'Innate Sorcery (L1)',
      'Font of Magic (L2)',
      'Metamagic (L2)',
      'Sorcerer Subclass (L3)',
      'Sorcerous Restoration (L5)',
    ],
    secondList: {
      title: 'Metamagic (from L2)',
      items: [
        'Quickened: 2 SP → cast as a Bonus Action',
        'Twinned: spell level in SP → second target',
        'Subtle: 1 SP → no verbal or somatic',
        'Careful: 1 SP → allies auto-save',
        'Empowered: 1 SP → reroll damage dice',
      ],
    },
    spell: {
      title: 'Cantrips & Prepared Spells',
      cantrips: ['Fire Bolt', 'Prestidigitation', 'Mage Hand', 'Minor Illusion'],
      spells: ['Shield', 'Magic Missile', 'Chromatic Orb', 'Burning Hands'],
      lines: FULL_CASTER_LINES,
    },
    training: {weapons: 'Simple weapons'},
    languages: ['Common', '', ''],
    attacks: [
      ['Fire Bolt', '+5', '1d10 fire', '120 ft'],
      ['Chromatic Orb', '+5', '3d8, chosen type', '90 ft'],
      ['Dagger', '+3', '1d4+1 piercing', 'Finesse, Light, Thrown 20/60'],
    ],
    equipment: ['2 Daggers', 'Arcane Focus (Crystal)', "Explorer's Pack", 'Component Pouch'],
    gold: '28',
    notes: 'Magic did not find you — it was born in you. Power hums beneath your skin, eager to be spent.',
  },
  {
    id: 'warlock',
    className: 'Warlock',
    accent: '#6d28d9',
    description: 'A Pact Magic caster: Eldritch Invocations, a Pact Boon and short-rest spell slots.',
    hitDie: 'd8',
    saves: ['wis', 'cha'],
    priority: ['cha', 'con', 'dex', 'wis', 'int', 'str'],
    defense: {kind: 'armor', label: 'Leather + DEX', base: 11, addDex: true},
    column: (mod) => [
      [212, casting('Charisma', mod.cha), resource('Spell Slots', ['Level', '1'], ['Uses', '1'], ['Spent', '0'])],
      [320, note('Eldritch Invocations')],
    ],
    grantedSpells: subclassSpells('Patron Spells', 'Warlock', ['3rd', '5th', '7th', '9th']),
    features: [
      'Eldritch Invocations (L1)',
      'Pact Magic (L1)',
      'Magical Cunning (L2)',
      'Warlock Subclass (L3)',
      'Mystic Arcanum 6th (L11)',
    ],
    secondList: {
      title: 'Invocations & Pact Boon',
      items: [
        'Pact Boon is an invocation: Blade / Chain / Tome',
        'Agonizing Blast: add CHA to blast damage (L2)',
        "Devil's Sight: see in magical darkness",
        'Repelling Blast: push targets 10 ft',
        'Swap one invocation on each level up',
      ],
    },
    spell: {
      title: 'Cantrips & Prepared Spells',
      cantrips: ['Eldritch Blast', 'Prestidigitation'],
      spells: ['Hex', 'Armor of Agathys', 'Arms of Hadar', 'Witch Bolt'],
      lines: [5, 9, 6, 6, 6, 5, 1, 1, 1, 1],
    },
    training: {light: true, weapons: 'Simple weapons'},
    languages: ['Common', '', ''],
    attacks: [
      ['Eldritch Blast', '+5', '1d10 force', '120 ft'],
      ['Dagger', '+3', '1d4+1 piercing', 'Finesse, Light, Thrown 20/60'],
    ],
    equipment: ['Leather Armor', 'Sickle', 'Arcane Focus (Rod)', "Scholar's Pack", '2 Daggers'],
    gold: '15',
    notes: 'A bargain was struck, and power was given. Your patron watches always — and the debt is never quite paid.',
  },
  {
    id: 'wizard',
    className: 'Wizard',
    accent: '#1d4ed8',
    description: 'A full caster of study: a spellbook, Arcane Recovery, Ritual Adept and Memorize Spell.',
    hitDie: 'd6',
    saves: ['int', 'wis'],
    priority: ['int', 'con', 'dex', 'wis', 'cha', 'str'],
    defense: {kind: 'armor', label: 'Mage Armor + DEX', base: 13, addDex: true},
    column: (mod) => [
      [130, note('Additional Notes')],
      [212, casting('Intelligence', mod.int), stacked(stat('Cantrips Known', '3'), stat('Prepared Spells', '4'))],
      [170, slots(9)],
    ],
    features: [
      'Spellcasting (L1)',
      'Ritual Adept (L1)',
      'Arcane Recovery (L1)',
      'Scholar (L2)',
      'Wizard Subclass (L3)',
      'Memorize Spell on a long rest',
    ],
    secondList: {
      title: 'Spellbook & Recovery',
      items: [
        'Start with 6 first-level spells',
        'Add 2 spells to the book per Wizard level',
        'Copy found spells (time + gold)',
        'Arcane Recovery: some slots back on short rest',
        'Ritual Adept: cast ritual spells unprepared',
      ],
    },
    spell: {
      title: 'Cantrips & Spellbook',
      cantrips: ['Fire Bolt', 'Ray of Frost', 'Mage Hand'],
      spells: ['Shield', 'Magic Missile', 'Detect Magic', 'Sleep', 'Feather Fall', 'Mage Armor'],
      lines: FULL_CASTER_LINES,
    },
    training: {weapons: 'Simple weapons'},
    languages: ['Common', '', ''],
    attacks: [
      ['Fire Bolt', '+5', '1d10 fire', '120 ft'],
      ['Ray of Frost', '+5', '1d8 cold', '60 ft · Speed -10 ft'],
      ['Dagger', '+3', '1d4+1 piercing', 'Finesse, Light, Thrown 20/60'],
    ],
    equipment: ['Quarterstaff', 'Spellbook', 'Arcane Focus (Staff)', "Scholar's Pack", 'Component Pouch'],
    gold: '5',
    notes: 'Knowledge is the truest power. Every spell in your book is a hard-won secret, wrested from the weave itself.',
  },
];

// ── Universal sheet ─────────────────────────────────────────────────────────
/** Follows the "Modern" sheets: skills sit under their ability and one box holds the class features. */
function universalSheet(): Block[] {
  const {abilities, mod} = buildAbilities(['con', 'dex', 'str', 'wis', 'int', 'cha']);
  const accent = '#7c2d12';
  const edge = {showBorder: true, borderColor: accent};
  const at = page(0);
  const W = 212;
  const x2 = W + GAP;
  const x3 = x2 + W + GAP;
  const rightW = PAGE_W - x3;
  const lowerY = 1336;

  const card = (key: AbilityKey, x: number, y: number, height: number): Block => {
    const skills = SKILLS.filter(([, ability]) => ability.toLowerCase() === key).map(([name]) => name);
    if (key === 'dex') skills.unshift('Initiative');
    const {score} = abilities.find((ability) => ability.key === key)!;
    const bonus = sign(mod[key]);
    return mk('abilityCard', at(x, y, W, height), {
      label: ABILITY_NAMES[key],
      score: `${score}`,
      modifier: bonus,
      showSave: true,
      save: {proficient: false, bonus},
      skills: skills.map((name) => ({name, bonus, proficient: false, expertise: false})),
    }, SMALL);
  };

  const boxW = (rightW - GAP) / 2;
  const blocks: Block[] = [
    mk('characterHeader', at(0, 0, 640, 160), {...SHEET_DEFAULTS.characterHeader(), showLooks: false}, edge),
    mk('tickStat', at(654, 0, 130, 160), {label: 'Armor Class', showValue: true, value: `${10 + mod.dex}`, tickLabel: 'Shield', ticked: false}, edge),
    mk('hitPoints', at(798, 0, 306, 160), SHEET_DEFAULTS.hitPoints(), BORDER),
    mk('deathSaves', at(1118, 0, 160, 160), SHEET_DEFAULTS.deathSaves(), BORDER),

    stat('Proficiency Bonus', sign(PROFICIENCY))(at(0, 174, W, 126)),
    mk('tickStat', at(0, 314, W, 112), {label: 'Heroic Inspiration', showValue: false, value: '', tickLabel: '', ticked: false}, BORDER),
    card('str', 0, 440, 240),
    card('dex', 0, 694, 372),
    card('con', 0, 1080, 242),
    card('int', x2, 174, 382),
    card('wis', x2, 570, 382),
    card('cha', x2, 966, 356),
    mk('training', at(0, lowerY, W * 2 + GAP, PAGE_H - lowerY), {...SHEET_DEFAULTS.training(), showWeaponTicks: true}, SMALL),

    stat('Speed', '30 ft')(at(x3, 174, 150, 126)),
    mk('conditions', at(x3 + 164, 174, rightW - 164, 126), SHEET_DEFAULTS.conditions(), SMALL),
    mk('attacks', at(x3, 314, rightW, 352), {title: 'Weapons & Damage Cantrips', rows: blankAttacks(6)}, BORDER),
    note('Class Features', '', 2)(at(x3, 680, rightW, 540)),
    list('Species Traits', ['Size: Medium', '', ''])(at(x3, 1234, boxW, 270)),
    list('Languages', ['Common', '', ''])(at(x3, 1518, boxW, 142)),
    list('Feats', ['', '', ''])(at(x3 + boxW + GAP, 1234, boxW, 270)),
    list('Masteries', ['', '', ''])(at(x3 + boxW + GAP, 1518, boxW, 142)),
  ];

  const second = page(1);
  const w = (PAGE_W - GAP * 2) / 3;
  blocks.push(
    list('Attuned Magic Items', attunement(), true)(second(0, 0, w, 250)),
    list('Armor Worn & Weapons', ['', '', '', ''])(second(0, 264, w, 220)),
    mk('coins', second(w + GAP, 0, w, 484), {...SHEET_DEFAULTS.coins(), showOther: true}, BORDER),
    mk('image', second((w + GAP) * 2, 0, w, 320), {src: '', alt: 'Portrait', fit: 'cover'}, BORDER),
    note('Appearance')(second((w + GAP) * 2, 334, w, 150)),
    list('Other Gear', ['', '', '', '', '', ''])(second(0, 498, PAGE_W, 600)),
    note('Backstory & Notes')(second(0, 1112, PAGE_W, PAGE_H - 1112)),
  );

  const third = page(2);
  blocks.push(
    mk('abilityScore', third(0, 0, 280, 230), {ability: '', modifier: '', saveDc: '', attackBonus: ''}, BORDER),
    mk('spellSlots', third(294, 0, 600, 230), {rows: slotCapacity.map((count) => ({total: 0, used: Array<boolean>(count).fill(false)}))}, BORDER),
    note('Replacing Spells')(third(908, 0, PAGE_W - 908, 230)),
    spellTable(third(0, 244, PAGE_W, PAGE_H - 244), 'Spellbook', {}, [5, 6, 5, 5, 4, 4, 2, 2, 1, 1], accent),
  );
  return blocks;
}

export const GENERAL_TEMPLATE: WhiteboardTemplate = {
  id: 'general',
  name: 'Universal Character Sheet',
  description: 'Three blank pages for any character: abilities with their skills, combat, gear and a spellbook.',
  accent: '#7c2d12',
  build: universalSheet,
};

export const CLASS_TEMPLATES: WhiteboardTemplate[] = CLASS_SPECS.map((spec) => ({
  id: spec.id,
  name: spec.className,
  description: spec.description,
  accent: spec.accent,
  build: () => classSheet(spec),
}));

export const TEMPLATES: WhiteboardTemplate[] = [GENERAL_TEMPLATE, ...CLASS_TEMPLATES];

export interface TemplateGroup {
  label: string;
  templates: WhiteboardTemplate[];
}

export const TEMPLATE_GROUPS: TemplateGroup[] = [
  {label: 'General', templates: [GENERAL_TEMPLATE]},
  {label: 'D&D 2024 Classes', templates: CLASS_TEMPLATES},
];
