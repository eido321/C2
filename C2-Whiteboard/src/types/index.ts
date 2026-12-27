export type BlockType =
  | 'text'
  | 'heading'
  | 'spellSlots'
  | 'abilityScore'
  | 'abilityScores'
  | 'statBlock'
  | 'image'
  | 'divider'
  | 'list'
  | 'spellList'
  | SheetBlockType;

/** Elements that mirror the boxes of a printed character sheet. */
export type SheetBlockType =
  | 'characterHeader'
  | 'abilityCard'
  | 'skillList'
  | 'tickStat'
  | 'hitPoints'
  | 'deathSaves'
  | 'conditions'
  | 'attacks'
  | 'resource'
  | 'coins'
  | 'subclassSpells'
  | 'training'
  | 'companion';

export type TextAlign = 'left' | 'center' | 'right';

export interface BlockStyle {
  fontSize?: number;
  align?: TextAlign;
  color?: string;
  background?: string;
  borderColor?: string;
  showBorder?: boolean;
}

export interface AbilityScore {
  key: string;
  label: string;
  score: number;
}

export interface TextContent {
  title?: string;
  /** Lays the text out in one column (default) or two. */
  columns?: number;
  text: string;
}

export interface HeadingContent {
  text: string;
  subtitle?: string;
}

export interface AbilityScoresContent {
  abilities: AbilityScore[];
}

export interface StatBlockContent {
  label: string;
  value: string;
  hint?: string;
}

export interface ImageContent {
  src: string;
  alt?: string;
  fit: 'cover' | 'contain';
}

export interface DividerContent {
  ornament: boolean;
}

export interface ListItemDetails {
  text: string;
  checked?: boolean;
  indent?: number;
}

export type ListItem = string | ListItemDetails;

export interface ListContent {
  title?: string;
  items: ListItem[];
  ordered: boolean;
  checklist?: boolean;
}

/** Verbal / Somatic / Material spell components. */
export interface SpellComponents {
  v: boolean;
  s: boolean;
  m: boolean;
}

/** Optional per-spell meta columns, toggleable on the block. */
export type SpellColumn =
  | 'school'
  | 'castingTime'
  | 'range'
  | 'components'
  | 'duration'
  | 'concentration'
  | 'ritual'
  | 'attackSave'
  | 'damageEffect'
  | 'source';

export interface SpellEntry {
  id: string;
  prepared: boolean;
  name: string;
  /** When set, overrides the list's visible fields for this spell. */
  columns?: SpellColumn[];
  expanded?: boolean;
  school?: string;
  castingTime?: string;
  range?: string;
  components?: SpellComponents;
  material?: string;
  duration?: string;
  concentration?: boolean;
  ritual?: boolean;
  attackSave?: string;
  damageEffect?: string;
  source?: string;
  description?: string;
  notes?: string;
}

/** One spell-level section: cantrips (level 0) or levels 1–9. */
export interface SpellLevelGroup {
  id: string;
  /** 0 = cantrips, 1–9 = spell levels. */
  level: number;
  /** Total slots for the level; ignored for cantrips (level 0). */
  slotsTotal: number;
  /** Slots already expended for the level. */
  slotsExpended: number;
  spells: SpellEntry[];
}

export interface SpellListContent {
  title?: string;
  /** Cards by default; a table has one ruled row per spell. */
  layout?: 'cards' | 'table';
  /** Spellcasting summary header, shown when `showHeader` is true. */
  showHeader: boolean;
  ability?: string;
  saveDc?: string;
  attackBonus?: string;
  /** Which optional per-spell columns are visible. */
  columns: SpellColumn[];
  groups: SpellLevelGroup[];
}

export interface CharacterHeaderContent {
  name: string;
  background: string;
  className: string;
  species: string;
  subclass: string;
  level: string;
  xp: string;
  /** Shows the age, height, eyes… half of the card. */
  showLooks: boolean;
  age: string;
  height: string;
  weight: string;
  eyes: string;
  hair: string;
  skin: string;
  features: string;
}

export interface SkillRow {
  name: string;
  bonus: string;
  proficient: boolean;
  expertise: boolean;
}

export interface AbilityCardContent {
  label: string;
  score: string;
  modifier: string;
  showSave: boolean;
  save: {proficient: boolean; bonus: string};
  skills: SkillRow[];
}

export interface SkillListContent {
  title: string;
  showExpertise: boolean;
  rows: (SkillRow & {ability: string})[];
}

export interface TickStatContent {
  label: string;
  showValue: boolean;
  value: string;
  tickLabel: string;
  ticked: boolean;
}

export interface HitPointsContent {
  current: string;
  temp: string;
  max: string;
  diceSpent: string;
  diceMax: string;
}

export interface DeathSavesContent {
  successes: boolean[];
  failures: boolean[];
}

export interface ConditionsContent {
  exhaustion: string;
  conditions: {name: string; active: boolean}[];
}

export interface AttackRow {
  name: string;
  bonus: string;
  damage: string;
  notes: string;
}

export interface AttacksContent {
  title: string;
  rows: AttackRow[];
}

export interface ResourceContent {
  title: string;
  rows: {label: string; value: string}[];
}

export interface CoinsContent {
  cp: string;
  sp: string;
  ep: string;
  gp: string;
  pp: string;
  showOther: boolean;
  other: string;
}

export interface SubclassSpellsContent {
  title: string;
  levelLabel: string;
  rows: {level: string; spells: string}[];
}

export interface TrainingContent {
  light: boolean;
  medium: boolean;
  heavy: boolean;
  shields: boolean;
  showWeaponTicks: boolean;
  simple: boolean;
  martial: boolean;
  improvised: boolean;
  weapons: string;
  tools: string;
}

export interface CompanionContent extends HitPointsContent {
  name: string;
  size: string;
  type: string;
  ac: string;
  initiative: string;
  speed: string;
  abilities: {label: string; score: string; modifier: string; save: string}[];
  senses: string;
  traits: string;
  attacks: AttackRow[];
}

export type BlockContentMap = {
  characterHeader: CharacterHeaderContent;
  abilityCard: AbilityCardContent;
  skillList: SkillListContent;
  tickStat: TickStatContent;
  hitPoints: HitPointsContent;
  deathSaves: DeathSavesContent;
  conditions: ConditionsContent;
  attacks: AttacksContent;
  resource: ResourceContent;
  coins: CoinsContent;
  subclassSpells: SubclassSpellsContent;
  training: TrainingContent;
  companion: CompanionContent;
  text: TextContent;
  heading: HeadingContent;
  spellSlots: {rows:import('../lib/slotRows').SlotRow[]; /** 5 shows only levels 1–5, for half casters. */ levels?: number};
  abilityScore: {ability:string; modifier:string; saveDc:string; attackBonus:string};
  abilityScores: AbilityScoresContent;
  statBlock: StatBlockContent;
  image: ImageContent;
  divider: DividerContent;
  list: ListContent;
  spellList: SpellListContent;
};

export interface BlockBase<T extends BlockType = BlockType> {
  id: string;
  type: T;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
  style?: BlockStyle;
  content: BlockContentMap[T];
  /** Optional custom layer name; falls back to a derived label when empty. */
  name?: string;
  /** When true the block is not rendered on the canvas. */
  hidden?: boolean;
  /** When true the block cannot be moved/resized/selected on the canvas. */
  locked?: boolean;
  /** Id of the group this block belongs to, if any. */
  groupId?: string | null;
}

export type Block = {
  [K in BlockType]: BlockBase<K>;
}[BlockType];

export interface Group {
  id: string;
  name: string;
  /** Child block ids in z-order (backmost first, matching the blocks array). */
  childIds: string[];
  collapsed?: boolean;
}

export interface Viewport {
  pan: {x: number; y: number};
  zoom: number;
}

export const WHITEBOARD_SCHEMA_VERSION = 2;

export interface Whiteboard {
  id: string;
  name: string;
  blocks: Block[];
  groups: Group[];
  viewport: Viewport;
  updatedAt: number;
  version?: number;
}

export interface WhiteboardTemplate {
  id: string;
  name: string;
  description: string;
  accent: string;
  build: () => Block[];
}




