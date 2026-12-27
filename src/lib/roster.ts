import { INITIAL_CHARACTER, type Character } from '@/types';
import { parseCharacterFromJsonText } from './importCharacterJSON';

export const rosterKey = 'mythic_characters';
export function preference(key: string) {
  try { return localStorage.getItem(key); } catch { return null; }
}
export function remember(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch { /* Preferences are optional. */ }
}

export function readRoster() {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(rosterKey);
    if (raw === null) return { raw, list: [INITIAL_CHARACTER], error: '' };
    const rows: unknown = JSON.parse(raw);
    if (!Array.isArray(rows)) throw Error();
    const ids = new Set<string>();
    const list = rows.map(row => {
      const character = parseCharacterFromJsonText(JSON.stringify(row));
      if (!row.id || ids.has(row.id)) character.id = crypto.randomUUID();
      ids.add(character.id);
      return character;
    });
    return { raw, list, error: '' };
  } catch {
    return { raw, list: [] as Character[], error: 'Could not open local characters. Original storage is untouched.' };
  }
}

export function saveRoster(previous: string | null, list: Character[]) {
  if (localStorage.getItem(rosterKey) !== previous) {
    throw Error('Characters changed in another tab. Export your edits here before reloading.');
  }
  const raw = JSON.stringify(list);
  localStorage.setItem(rosterKey, raw);
  return raw;
}

export function downloadRoster(raw: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([raw], { type: 'application/json' }));
  link.download = 'C2-roster-backup.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
