import spells from '@/data/spellListPhb2024.json';
import feats from '@/data/phb2024FeatsFromRules.json';
import details from '@/data/spellDetails.json';

export const categories = {
  spell: 'Spells', feat: 'Feats', invocation: 'Invocations',
  'magic-item': 'Magic items', monster: 'Monsters',
};
export type Kind = keyof typeof categories;
export const normalizeName = (s:string) => s.toLowerCase().replaceAll('’', "'").trim();
export function referenceUrl(kind:Kind, name = '') {
  const base = 'https://www.aidedd.org/' + kind + '/';
  const label = name.replace(/^Magic Initiate \(.*\)$/, 'Magic Initiate')
    .replace(/^Mask of Many Faces$/, 'Mask of the Many Faces');
  return base + normalizeName(label).replace(/['/]/g,'-').replace(/[^a-z0-9 -]/g,'').trim().replace(/\s+/g,'-');
}
export const spellInfo:Record<string,{school:string;components:string;range:string}> = details;
export const spellLookup = new Map(spells.map(s=>[normalizeName(s.name),s]));
export const featLookup = new Map(feats.map(f=>[normalizeName(f.name),f]));

