import {flushSync} from 'react-dom';
import {createRoot} from 'react-dom/client';
import {PrintableBlock} from '@/components/print/PrintableBoard';
import type {Block, Whiteboard} from '@/types';
import {splitSheets} from './sheets';
import {blobToDataUrl, PDF_FAMILIES} from './pdfFonts';

const PADDING = 48;
const GAP = 24;
const MIN_EXTRA_PAGE_HEIGHT = 1000;
/** Least space worth starting another card in below the previous one. */
const MIN_CARD_SPACE = 220;
/** Same as the canvas behind the board. */
export const PAGE_COLOR = '#f1f5f9';

export interface PdfPages {
  pages: HTMLElement[];
  dispose: () => void;
}

type SpellListBlock = Extract<Block, {type: 'spellList'}>;

const rowsIn = (el: Element) => [...el.querySelectorAll<HTMLElement>('[data-pdf-row]')];
const isHead = (row: HTMLElement) => row.dataset.pdfRow === 'head';

function createPage(root: HTMLElement, width: number, height: number): HTMLElement {
  const page = document.createElement('div');
  page.style.cssText = `position:relative;overflow:hidden;width:${width}px;height:${height}px;background:${PAGE_COLOR}`;
  root.append(page);
  return page;
}

/** Descriptions of spells that are collapsed on the board; paper has no button to open them. */
function collapsedSpells(block: SpellListBlock): SpellListBlock | null {
  const {content} = block;
  const groups = content.groups
    .map((group) => ({
      ...group,
      spells: group.spells
        .filter((spell) => !spell.expanded && (spell.description ?? (content.layout === 'table' ? '' : spell.notes)))
        .map((spell) => ({...spell, expanded: true})),
    }))
    .filter((group) => group.spells.length);
  if (!groups.length) return null;
  const title = [content.title, 'Spell Details'].filter(Boolean).join(' · ');
  return {...block, content: {...content, layout: 'cards' as const, title, showHeader: false, groups}};
}

/** Copies a block, keeping only the given rows, as a free-height card. */
function cloneCard(source: HTMLElement, keep: Set<number>): HTMLElement {
  const card = source.cloneNode(true) as HTMLElement;
  card.style.height = 'auto';
  card.style.transform = 'none';
  card.querySelectorAll('[data-pdf-more]').forEach((el) => el.remove());
  card.querySelectorAll<HTMLElement>('[data-canvas-wheel]').forEach((el) => {
    el.style.overflow = 'visible';
  });
  const rows = rowsIn(card);
  rows.forEach((row, i) => {
    row.style.display = '';
    if (keep.has(i)) return;
    // A level split across cards repeats its heading, without the slot counter.
    const section = isHead(row) ? row.closest('section') : null;
    if (section && rowsIn(section).some((r) => !isHead(r) && keep.has(rows.indexOf(r)))) {
      row.querySelectorAll('[data-pdf-once]').forEach((el) => el.remove());
    } else {
      row.dataset.drop = '';
    }
  });
  rows.filter((row) => row.dataset.drop === '').forEach((row) => row.remove());
  card.querySelectorAll('section').forEach((section) => {
    if (!rowsIn(section).length) section.remove();
  });
  return card;
}

function continuedCard(source: HTMLElement, keep: Set<number>): HTMLElement {
  const card = cloneCard(source, keep);
  const title = card.querySelector<HTMLElement>('[data-pdf-title]');
  if (title) {
    delete title.dataset.pdfText;
    title.append(' (continued)');
  }
  card.querySelectorAll('[data-pdf-once]').forEach((el) => {
    if (!el.closest('[data-pdf-row]')) el.remove();
  });
  return card;
}

/** Hides rows that do not fit inside the block on the board and returns their indexes. */
function takeOverflow(block: HTMLElement): number[] {
  const area = block.querySelector<HTMLElement>('[data-canvas-wheel]');
  if (!area) return [];
  // A row whose last few pixels run into the card's padding still reads as visible on the board.
  const bottom = area.getBoundingClientRect().bottom + 6;
  area.style.overflow = 'visible';
  const rows = rowsIn(area);
  let first = rows.findIndex((row) => row.getBoundingClientRect().bottom > bottom);
  if (first < 0) return [];
  if (first > 0 && isHead(rows[first - 1])) first -= 1;
  rows.slice(first).forEach((row) => {
    row.style.display = 'none';
  });
  return rows.slice(first).map((_, i) => first + i);
}

/** Pours cards into columns on as many extra pages as they need. */
class ExtraPages {
  readonly pages: HTMLElement[] = [];
  private x = PADDING;
  private y = PADDING;
  private columnWidth = 0;

  constructor(
    private root: HTMLElement,
    private width: number,
    private height: number,
  ) {}

  /** Returns the index of the extra page the first card landed on. */
  add(source: HTMLElement, indexes: number[], makeCard: (source: HTMLElement, keep: Set<number>) => HTMLElement): number {
    let rest = indexes;
    let start = -1;
    while (rest.length) {
      const card = makeCard(source, new Set(rest));
      const cardWidth = parseFloat(source.style.width);
      if (this.columnWidth && (cardWidth > this.columnWidth + 0.5 || this.y + MIN_CARD_SPACE > this.height - PADDING)) {
        this.x += this.columnWidth + GAP;
        this.y = PADDING;
        this.columnWidth = 0;
      }
      if (!this.pages.length || this.x + cardWidth > this.width - PADDING + 0.5) {
        this.pages.push(createPage(this.root, this.width, this.height));
        this.x = PADDING;
        this.y = PADDING;
      }
      this.columnWidth = Math.max(this.columnWidth, cardWidth);
      const page = this.pages[this.pages.length - 1];
      card.style.left = `${this.x}px`;
      card.style.top = `${this.y}px`;
      page.append(card);
      if (start < 0) start = this.pages.length - 1;

      const limit = page.getBoundingClientRect().top + this.height - PADDING - 16;
      const all = rowsIn(card);
      const repeated = all.length - rest.length;
      let fit = all.findIndex((row) => row.getBoundingClientRect().bottom > limit);
      if (fit < 0) fit = all.length;
      while (fit > 0 && fit < all.length && isHead(all[fit - 1])) fit -= 1;
      if (fit <= 0) fit = Math.min(all.length, all.findIndex((row) => !isHead(row)) + 1 || 1);
      const kept = Math.max(1, fit - repeated);
      let placed = card;
      if (kept < rest.length) {
        placed = makeCard(source, new Set(rest.slice(0, kept)));
        placed.style.left = card.style.left;
        placed.style.top = card.style.top;
        card.replaceWith(placed);
      }
      this.y += placed.offsetHeight + GAP;
      // A single row can be taller than a page; let that page grow.
      page.style.height = `${Math.max(page.offsetHeight, this.y - GAP + PADDING)}px`;
      rest = rest.slice(kept);
    }
    return start;
  }
}

async function inlineImages(root: HTMLElement): Promise<void> {
  await Promise.all(
    [...root.querySelectorAll('img')].map(async (img) => {
      try {
        const response = await fetch(img.src);
        if (!response.ok) throw new Error(response.statusText);
        img.src = await blobToDataUrl(await response.blob());
        await img.decode();
      } catch {
        throw new Error('Could not load the portrait for export. Upload the image file and try again.');
      }
    }),
  );
}

/**
 * Lays the board out off screen with its real components. The first pages are the board as arranged, one per sheet;
 * content that is scrolled out of view or collapsed there follows on extra pages.
 */
export async function buildPdfPages(board: Whiteboard): Promise<PdfPages> {
  const blocks = board.blocks.filter((block) => !block.hidden);
  if (!blocks.length) throw new Error('The whiteboard has no printable content.');

  const sheets = splitSheets(blocks).map((sheet) => {
    const minX = Math.min(...sheet.map((b) => b.x));
    const minY = Math.min(...sheet.map((b) => b.y));
    return {
      blocks: sheet,
      minX,
      minY,
      width: Math.max(...sheet.map((b) => b.x + b.width)) - minX + PADDING * 2,
      height: Math.max(...sheet.map((b) => b.y + b.height)) - minY + PADDING * 2,
    };
  });
  const width = Math.max(...sheets.map((sheet) => sheet.width));
  const height = Math.max(...sheets.map((sheet) => sheet.height));

  const root = document.createElement('div');
  root.setAttribute('aria-hidden', 'true');
  root.inert = true;
  root.style.cssText = `position:fixed;left:-100000px;top:0;font-variant-ligatures:none;font-family:'${PDF_FAMILIES.sans}'`;
  root.style.setProperty('--font-display', `'${PDF_FAMILIES.display}'`);
  root.style.setProperty('--font-serif', `'${PDF_FAMILIES.serif}'`);
  root.style.setProperty('--font-sans', `'${PDF_FAMILIES.sans}'`);
  document.body.append(root);

  const boardPages = sheets.map((sheet) => createPage(root, sheet.width, sheet.height));
  const staging = document.createElement('div');
  root.append(staging);
  const boardRoots = boardPages.map((page) => createRoot(page));
  const stagingRoot = createRoot(staging);
  const dispose = () => {
    boardRoots.forEach((boardRoot) => boardRoot.unmount());
    stagingRoot.unmount();
    root.remove();
  };

  try {
    const details = blocks.flatMap((block) => (block.type === 'spellList' ? (collapsedSpells(block) ?? []) : []));
    flushSync(() => {
      sheets.forEach((sheet, i) =>
        boardRoots[i].render(
          sheet.blocks.map((block) => <PrintableBlock key={block.id} block={block} originX={sheet.minX} originY={sheet.minY} />),
        ),
      );
      stagingRoot.render(details.map((block) => <PrintableBlock key={block.id} block={block} originX={0} originY={0} />));
    });
    root.querySelectorAll('[data-pdf-skip]').forEach((el) => ((el as HTMLElement).style.display = 'none'));
    root.querySelectorAll<HTMLElement>('[data-canvas-wheel]').forEach((el) => (el.style.overflow = 'hidden'));
    await inlineImages(root);

    const cards = boardPages.flatMap((page) => [...page.children] as HTMLElement[]);
    const widest = Math.max(...blocks.map((b) => b.width));
    const extra = new ExtraPages(root, Math.max(width, widest + PADDING * 2), Math.max(height, MIN_EXTRA_PAGE_HEIGHT));
    // Rotation would skew the fit test, so rows are measured upright.
    const transforms = cards.map((card) => card.style.transform);
    cards.forEach((card) => (card.style.transform = 'none'));
    for (const card of cards) {
      const overflow = takeOverflow(card);
      if (!overflow.length) continue;
      const pageNumber = extra.add(card, overflow, continuedCard) + boardPages.length + 1;
      const note = document.createElement('div');
      note.dataset.pdfMore = '';
      note.textContent = `More on page ${pageNumber}`;
      note.style.cssText = 'position:absolute;right:14px;bottom:2px;font-size:8px;line-height:10px;color:#7c2d12';
      card.append(note);
    }
    cards.forEach((card, i) => (card.style.transform = transforms[i]));

    for (const card of [...staging.children] as HTMLElement[]) {
      // Everything but the description already has its field on the board.
      card.querySelectorAll('[data-pdf-once], [data-pdf-check]').forEach((el) => el.remove());
      card.querySelectorAll<HTMLElement>('[data-pdf-text]').forEach((el) => {
        if (!el.dataset.pdfText?.endsWith('.description')) delete el.dataset.pdfText;
      });
      extra.add(card, rowsIn(card).map((_, i) => i), cloneCard);
    }
    staging.style.display = 'none';
    return {pages: [...boardPages, ...extra.pages], dispose};
  } catch (error) {
    dispose();
    throw error;
  }
}
