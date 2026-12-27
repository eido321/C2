import { DND_CLASSES } from '@/config/constants';
import { asProficiencyArray } from '@/data/phb2024EquipmentProficiencies';
import { Character, INITIAL_CHARACTER } from '@/types';
import { migrateCharacterTabDefaults, migrateWeaponAttackAbility } from '@/lib/characterMigration';

/**
 * Merge a partial save onto defaults so nested objects (hp, spell slots) stay valid.
 */
function mergeImportedCharacter(raw: Partial<Character>): Character {
  const merged: Character = {
    ...INITIAL_CHARACTER,
    ...raw,
    abilities: { ...INITIAL_CHARACTER.abilities, ...raw.abilities },
    hp: { ...INITIAL_CHARACTER.hp, ...raw.hp },
    hitDice: { ...INITIAL_CHARACTER.hitDice, ...raw.hitDice },
    deathSaves: { ...INITIAL_CHARACTER.deathSaves, ...raw.deathSaves },
    spellcasting: {
      ...INITIAL_CHARACTER.spellcasting,
      ...raw.spellcasting,
      slots: { ...INITIAL_CHARACTER.spellcasting.slots, ...raw.spellcasting?.slots },
      spells: raw.spellcasting?.spells ?? INITIAL_CHARACTER.spellcasting.spells,
    },
    skills: raw.skills ?? INITIAL_CHARACTER.skills,
    currency: { ...INITIAL_CHARACTER.currency, ...raw.currency },
  };
  return migrateWeaponAttackAbility(migrateCharacterTabDefaults(merged));
}

/**
 * Parse JSON from a C2 export (or compatible partial). Throws on failure.
 */
export function parseCharacterFromJsonText(text: string): Character {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('The file is not valid JSON.');
  }
  if (typeof parsed !== 'object' || parsed === null) {
    throw new Error('Character data must be a JSON object.');
  }
  const o = parsed as Record<string, unknown>;
  if (typeof o.name !== 'string') {
    throw new Error('Missing character name — not a valid C2 export.');
  }
  for (const key of ['armorProficiencies', 'weaponProficiencies', 'toolProficiencies']) {
    if (typeof o[key] === 'string' || o[key] === null) o[key] = asProficiencyArray(o[key]);
  }
  const invalid = (key: string): never => { throw new Error('Invalid character field: ' + key); };
  const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
  for (const [key, value] of Object.entries(INITIAL_CHARACTER)) {
    if (!(key in o) || value == null) continue;
    if (Array.isArray(value)) {
      if (!Array.isArray(o[key])) invalid(key);
    } else if (record(value)) {
      const row = o[key];
      if (!record(row)) throw Error('Invalid ' + key);
      for (const [field, example] of Object.entries(value)) {
        if (field in row && example != null && typeof row[field] !== typeof example) invalid(key + '.' + field);
      }
    } else if (typeof o[key] !== typeof value) invalid(key);
  }
  if ('level' in o && (!Number.isInteger(o.level) || Number(o.level) < 1 || Number(o.level) > 20)) invalid('level');
  for (const key of ['proficiencies','armorProficiencies','toolProficiencies','weaponProficiencies','hiddenTabs','conditions','damageResistances','damageVulnerabilities','damageImmunities']) {
    const values = o[key];
    if (key in o && (!Array.isArray(values) || values.some(v => typeof v !== 'string'))) invalid(key);
  }
  if (o.abilities && Object.keys(o.abilities).some(key => !Object.hasOwn(INITIAL_CHARACTER.abilities, key))) invalid('abilities');
  if ('relentlessAttempts' in o && (!Number.isSafeInteger(o.relentlessAttempts)||Number(o.relentlessAttempts)<0))invalid('relentlessAttempts');
  if ('invocations' in o && (!Array.isArray(o.invocations)||o.invocations.length>10||o.invocations.some(p=>!record(p)||typeof p.name!=='string'||typeof p.choice!=='string')))invalid('invocations');
  if ('depthsSpent' in o && typeof o.depthsSpent!=='boolean')invalid('depthsSpent');
  if ('luckSpent' in o && (!Number.isSafeInteger(o.luckSpent)||Number(o.luckSpent)<0||Number(o.luckSpent)>6))invalid('luckSpent');
  if ('freeSmiteSpent' in o && typeof o.freeSmiteSpent!=='boolean')invalid('freeSmiteSpent');
  if ('encounter' in o) {
    const e=o.encounter;
    if(!record(e)||('form' in e&&!['Sea','Dragon','Chalice','Archer'].includes(String(e.form)))||('formEnd' in e&&!Number.isInteger(e.formEnd))||typeof e.notice!=='string'||['round','used','rageEnd','rageStart','dc'].some(k=>!Number.isSafeInteger(e[k])||Number(e[k])<0)||
      ['bonus','sneak','first','surge','reckless','concentrating'].some(k=>typeof e[k]!=='boolean')||
      ['beast','focus'].some(k=>k in e&&typeof e[k]!=='string')||
      ['sacredEnd','innateEnd'].some(k=>k in e&&!Number.isSafeInteger(e[k]))||
      ['savage','magic','slotCast','reaction','bear','dread','slayer','firstStrength','pactMode','drain','eldritch'].some(k=>k in e&&typeof e[k]!=='boolean'))invalid('encounter');
  }
  if ('subclassSelections' in o && (!record(o.subclassSelections)||Object.values(o.subclassSelections).some(s=>typeof s!=='string')))invalid('subclassSelections');
  if ('arcaneWard' in o && (!Number.isInteger(o.arcaneWard)||Number(o.arcaneWard)<0))invalid('arcaneWard');
  if ('land' in o && !['Arid','Polar','Temperate','Tropical'].includes(String(o.land))) invalid('land');
  if ('armorModel' in o && !['','Guardian','Dreadnaught','Infiltrator'].includes(String(o.armorModel))) invalid('armorModel');
  if ('portent' in o && (!Array.isArray(o.portent)||o.portent.length>3||o.portent.some(d=>!Number.isInteger(d)||d<1||d>20)))invalid('portent');
  if ('itemPlans' in o && (!Array.isArray(o.itemPlans)||o.itemPlans.some(p=>!record(p)||typeof p.name!=='string'||typeof p.active!=='boolean')))invalid('itemPlans');
  if ('attunedItems' in o && (!Number.isInteger(o.attunedItems)||Number(o.attunedItems)<0||Number(o.attunedItems)>6))invalid('attunedItems');
  if ('classes' in o) {
    if (!Array.isArray(o.classes) || o.classes.length < 2 ||
      o.classes.some(t=>!record(t) || !DND_CLASSES.some(n=>n===t.name) || typeof t.subclass!=='string' ||
        !Number.isInteger(t.level) || Number(t.level)<1) ||
      o.classes[0].name!==o.class || o.classes[0].subclass!==o.subclass ||
      new Set(o.classes.map(t=>t.name)).size!==o.classes.length ||
      o.classes.reduce((n,t)=>n+t.level,0)!==o.level) invalid('classes');
  }
  if ('diceSpent' in o && (!record(o.diceSpent) || Object.values(o.diceSpent).some(n=>!Number.isInteger(n)||Number(n)<0))) invalid('diceSpent');
  if ('pactSlots' in o && (!record(o.pactSlots)||Object.values(o.pactSlots).some(s=>!record(s)||
    !Number.isInteger(s.total)||Number(s.total)>4||Number(s.total)<0||!Number.isInteger(s.expended))))invalid('pactSlots');
  const casting = o.spellcasting as Partial<Character['spellcasting']> | undefined;
  if (casting && 'slots' in casting && (!record(casting.slots) || Object.values(casting.slots!).some(s =>
    !record(s) || !Number.isInteger(s.total) || !Number.isInteger(s.expended)))) invalid('slots');
  for (const key of ['skills','specialInventoryItems','classFeatures','subclassFeatures','racialTraits','weapons','abilityUses','companions','spells']) {
    const rows = key === 'spells' ? casting?.spells : o[key];
    if (rows === undefined) continue;
    if (!Array.isArray(rows) || rows.some(row => !record(row) ||
      ((['skills','classFeatures','subclassFeatures','racialTraits','weapons','spells'].includes(key) || 'name' in row) && typeof row.name !== 'string') ||
      (key === 'skills' && !Object.hasOwn(INITIAL_CHARACTER.abilities, String(row.ability))) ||
      (key === 'spells' && (typeof row.name !== 'string' || !Number.isInteger(row.level))))) invalid(key);
  }
  const result=mergeImportedCharacter(parsed as Partial<Character>);
  if(!result.subclassSelections?.prey && result.classFeatures.some(f=>/^Hunter['’]s Prey$/.test(f.name)&&/^Chosen: Colossus Slayer\b/.test(f.description))){
    result.subclassSelections={...result.subclassSelections,prey:'Colossus Slayer'};
  }
  return result;
}