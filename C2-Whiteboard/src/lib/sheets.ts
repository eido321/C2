import type {Block} from '@/types';

/** Space the templates leave between two sheets that sit side by side. */
export const SHEET_GAP = 100;
/** A narrower cluster of blocks is part of the same page, not a sheet of its own. */
const MIN_SHEET_WIDTH = 800;

/**
 * Splits a board into the sheets it is made of, left to right. Sheets are separated by an empty strip
 * running the full height of the board; a block placed across the strip joins both sheets again.
 */
export function splitSheets(blocks: Block[]): Block[][] {
  const sheets: {left: number; right: number; ids: Set<string>}[] = [];
  for (const block of [...blocks].sort((a, b) => a.x - b.x)) {
    const last = sheets.at(-1);
    if (last && block.x < last.right + SHEET_GAP * 0.8) {
      last.right = Math.max(last.right, block.x + block.width);
      last.ids.add(block.id);
    } else {
      sheets.push({left: block.x, right: block.x + block.width, ids: new Set([block.id])});
    }
  }
  if (sheets.some((sheet) => sheet.right - sheet.left < MIN_SHEET_WIDTH)) return [blocks];
  return sheets.map(({ids}) => blocks.filter((block) => ids.has(block.id)));
}
