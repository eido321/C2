import fontkit from '@pdf-lib/fontkit';
import {toCanvas} from 'html-to-image';
import {
  appendBezierCurve,
  beginMarkedContent,
  beginText,
  clip,
  closePath,
  concatTransformationMatrix,
  drawObject,
  endMarkedContent,
  endPath,
  endText,
  fillAndStroke,
  lineTo,
  moveTo,
  PDFDict,
  PDFDocument,
  PDFName,
  popGraphicsState,
  pushGraphicsState,
  rectangle,
  setCharacterSpacing,
  setCharacterSqueeze,
  setFillingRgbColor,
  setFontAndSize,
  setGraphicsState,
  setLineCap,
  setLineJoin,
  setLineWidth,
  setStrokingRgbColor,
  setTextMatrix,
  showText,
  stroke,
  TextAlignment,
  type PDFFont,
  type PDFObject,
  type PDFOperator,
  type PDFPage,
  type PDFRef,
} from 'pdf-lib';
import type {Whiteboard} from '@/types';
import {sanitizeFieldName} from './pdfFieldName';
import {faceFor, FALLBACK_FACE, fontBytes, fontEmbedCss, registerPdfFonts, type PdfFace} from './pdfFonts';
import {buildPdfPages, PAGE_COLOR} from './pdfPages';

/** Background sharpness, limited so very large boards stay within browser canvas limits. */
const PIXEL_RATIO = 3;
const MAX_PIXELS = 40_000_000;
const MAX_SIDE = 12_000;
/** Right-to-left scripts need shaping that PDF text drawing here does not do. */
const RTL = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff]/;

/**
 * pdf-lib only records widths for plain glyphs, so ligatures are off here and in the measured page.
 * Kerning lookups are slow and unused: words are placed and sized from the browser's own layout.
 */
const FONT_FEATURES = {liga: false, clig: false, calt: false, kern: false, mark: false, mkmk: false};

type Rgb = [number, number, number];
interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}
interface Word extends Rect {
  text: string;
  face: PdfFace;
  size: number;
  spacing: number;
  color: Rgb;
  skew: boolean;
}
interface Placement {
  /** Unrotated box on the page. */
  box: Rect;
  radians: number;
}
interface TextFieldSpec {
  name: string;
  value: string;
  rect: Rect;
  element: HTMLElement;
  words: Word[];
  image?: {canvas: HTMLCanvasElement; rect: Rect};
  strike?: Rgb;
  /** Fully behind another block: kept for re-import, but not shown. */
  hidden: boolean;
}
interface CheckSpec {
  name: string;
  checked: boolean;
  shape: string;
  rect: Rect;
  size: number;
  color: Rgb;
  opacity: number;
  hidden: boolean;
}
interface BlockSpec extends Placement {
  words: Word[];
  fields: TextFieldSpec[];
  checks: CheckSpec[];
}

const colorProbe = () => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext('2d', {willReadFrequently: true})!;
  const cache = new Map<string, Rgb>();
  /** Resolves any CSS colour, including oklch, to RGB. */
  return (css: string): Rgb => {
    let color = cache.get(css);
    if (!color) {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = css;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
      color = [r / 255, g / 255, b / 255];
      cache.set(css, color);
    }
    return color;
  };
};

/**
 * Embeds the fonts the page uses. Files go in whole: fields need every letter for typing, and
 * subsetting drops glyphs from these fonts.
 */
class Fonts {
  private fonts = new Map<PdfFace, PDFFont>();
  private characters = new Map<PdfFace, Set<number>>();

  constructor(private pdf: PDFDocument) {}

  async load(face: PdfFace): Promise<PDFFont> {
    let font = this.fonts.get(face);
    if (!font) {
      font = await this.pdf.embedFont(await fontBytes(face), {features: FONT_FEATURES});
      this.fonts.set(face, font);
      this.characters.set(face, new Set(font.getCharacterSet()));
    }
    return font;
  }
  get(face: PdfFace): PDFFont {
    return this.fonts.get(face)!;
  }
  /** Lists the font in the form's shared resources, where viewers look it up when a field is edited. */
  async forTyping(face: PdfFace): Promise<PDFFont> {
    const font = await this.load(face);
    const {dict} = this.pdf.getForm().acroForm;
    const resources = dict.lookupMaybe(PDFName.of('DR'), PDFDict) ?? this.pdf.context.obj({Font: {}});
    dict.set(PDFName.of('DR'), resources);
    resources.lookup(PDFName.of('Font'), PDFDict).set(PDFName.of(font.name), font.ref);
    return font;
  }
  canSpell(face: PdfFace, text: string): boolean {
    const characters = this.characters.get(face)!;
    return !RTL.test(text) && [...text].every((c) => /\s/.test(c) || characters.has(c.codePointAt(0)!));
  }
  /** Distance from the top of the browser's text box to the baseline. */
  ascent(face: PdfFace, size: number): number {
    const {font} = (this.get(face) as unknown as {embedder: {font: {ascent: number; unitsPerEm: number}}}).embedder;
    return Math.round((font.ascent / font.unitsPerEm) * size);
  }
}

function intersect(a: Rect, b: Rect): Rect {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  return {
    x,
    y,
    width: Math.min(a.x + a.width, b.x + b.width) - x,
    height: Math.min(a.y + a.height, b.y + b.height) - y,
  };
}

function union(rects: Rect[]): Rect {
  const x = Math.min(...rects.map((r) => r.x));
  const y = Math.min(...rects.map((r) => r.y));
  return {
    x,
    y,
    width: Math.max(...rects.map((r) => r.x + r.width)) - x,
    height: Math.max(...rects.map((r) => r.y + r.height)) - y,
  };
}

/** Moves a point between page space and a block's own unrotated space. */
function rotate(x: number, y: number, {box, radians}: Placement, direction: 1 | -1) {
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const cos = Math.cos(radians * direction);
  const sin = Math.sin(radians * direction);
  return {x: cx + (x - cx) * cos - (y - cy) * sin, y: cy + (x - cx) * sin + (y - cy) * cos};
}

function isCovered(rect: Rect, own: Placement, above: Placement[]): boolean {
  if (!above.length) return false;
  const point = rotate(rect.x + rect.width / 2, rect.y + rect.height / 2, own, 1);
  return above.some((other) => {
    const p = rotate(point.x, point.y, other, -1);
    return p.x > other.box.x && p.x < other.box.x + other.box.width && p.y > other.box.y && p.y < other.box.y + other.box.height;
  });
}

function isOpaque(block: HTMLElement): boolean {
  const card = block.firstElementChild as HTMLElement;
  return card.classList.contains('parchment') || !!card.style.background || !!card.querySelector('img');
}

/** Matching elements that are actually laid out; rows moved to another page are not. */
function rendered(root: HTMLElement, selector: string): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(selector)].filter((el) => el.getClientRects().length);
}

function textNodes(root: HTMLElement): Text[] {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  while (walker.nextNode()) if (walker.currentNode.nodeValue?.trim()) nodes.push(walker.currentNode as Text);
  return nodes.filter((node) => node.parentElement!.getClientRects().length);
}

/** Splits a text node into the pieces the browser laid out, one per word and line. */
function measureWords(node: Text, origin: DOMRect, base: Omit<Word, 'text' | keyof Rect>, uppercase: boolean): Word[] {
  const range = document.createRange();
  const words: Word[] = [];
  const add = (start: number, end: number) => {
    range.setStart(node, start);
    range.setEnd(node, end);
    const rects = [...range.getClientRects()].filter((r) => r.width > 0);
    if (!rects.length) return;
    if (rects.length > 1 && end - start > 1) {
      for (let i = start; i < end; ) {
        const length = String.fromCodePoint(node.data.codePointAt(i)!).length;
        add(i, Math.min(end, i + length));
        i += length;
      }
      return;
    }
    const [r] = rects;
    const text = node.data.slice(start, end);
    words.push({
      ...base,
      text: uppercase ? text.toUpperCase() : text,
      x: r.left - origin.left,
      y: r.top - origin.top,
      width: r.width,
      height: r.height,
    });
  };
  for (const match of node.data.matchAll(/\S+/g)) add(match.index, match.index + match[0].length);
  return words;
}

/** Reads one laid-out page, then blanks what will be drawn as text or form controls. */
async function readPage(page: HTMLElement, fonts: Fonts) {
  const rgbOf = colorProbe();
  const elements = [...page.querySelectorAll<HTMLElement>(':scope > [data-pdf-block]')];
  const transforms = elements.map((el) => el.style.transform);
  elements.forEach((el) => (el.style.transform = 'none'));
  const origin = page.getBoundingClientRect();
  const rectOf = (el: Element): Rect => {
    const r = el.getBoundingClientRect();
    return {x: r.left - origin.left, y: r.top - origin.top, width: r.width, height: r.height};
  };

  const styles = new Map<HTMLElement, {color: string; hide: boolean}>();
  const imageFaces = new Set<PdfFace>();
  const placements: Placement[] = elements.map((el, i) => ({
    box: rectOf(el),
    radians: (parseFloat(transforms[i].match(/rotate\((-?[\d.]+)deg\)/)?.[1] ?? '0') * Math.PI) / 180,
  }));

  const blocks: BlockSpec[] = [];
  for (const [index, element] of elements.entries()) {
    const own = placements[index];
    const above = placements.filter((_, i) => i > index && isOpaque(elements[i]));
    const id = element.dataset.pdfBlock!;
    const fields = new Map<HTMLElement, TextFieldSpec>();
    for (const el of rendered(element, '[data-pdf-text]')) {
      const strikes = getComputedStyle(el).textDecorationLine.includes('line-through');
      fields.set(el, {
        name: sanitizeFieldName(`${id}.${el.dataset.pdfText}`),
        value: el.dataset.pdfEmpty ? '' : (el.textContent ?? ''),
        rect: rectOf(el),
        element: el,
        words: [],
        hidden: false,
        strike: strikes ? rgbOf(getComputedStyle(el).textDecorationColor) : undefined,
      });
    }
    const words: Word[] = [];
    const unspellable = new Map<HTMLElement, PdfFace>();
    for (const node of textNodes(element)) {
      const parent = node.parentElement!;
      if (parent.closest('[data-pdf-check]')) continue;
      const style = getComputedStyle(parent);
      const face = faceFor(style);
      await fonts.load(face);
      const field = parent.closest<HTMLElement>('[data-pdf-text]');
      const spec = field ? fields.get(field) : undefined;
      const uppercase = style.textTransform === 'uppercase';
      const text = uppercase ? node.data.toUpperCase() : node.data;
      const drawable = fonts.canSpell(face, text);
      if (!styles.has(parent)) styles.set(parent, {color: style.color, hide: true});
      if (!drawable) {
        if (spec) {
          unspellable.set(field!, face);
        } else {
          imageFaces.add(face);
          styles.get(parent)!.hide = false;
        }
        continue;
      }
      const measured = measureWords(
        node,
        origin,
        {
          face,
          size: parseFloat(style.fontSize),
          spacing: parseFloat(style.letterSpacing) || 0,
          color: rgbOf(style.color),
          skew: style.fontStyle === 'italic' && !face.italic,
        },
        uppercase,
      ).filter((word) => !isCovered(word, own, above));
      (spec?.words ?? words).push(...measured);
    }
    for (const [el, face] of unspellable) {
      const spec = fields.get(el)!;
      spec.words = [];
      spec.image = {
        canvas: await toCanvas(el, {pixelRatio: PIXEL_RATIO, fontEmbedCSS: await fontEmbedCss([face])}),
        rect: spec.rect,
      };
    }

    const checks: CheckSpec[] = [];
    for (const el of rendered(element, '[data-pdf-check]')) {
      const rect = rectOf(el);
      const style = getComputedStyle(el);
      checks.push({
        name: sanitizeFieldName(`${id}.${el.dataset.pdfCheck}`),
        checked: !!el.dataset.pdfChecked,
        shape: el.dataset.pdfShape ?? 'box',
        rect,
        size: parseFloat(style.fontSize),
        color: rgbOf(style.color),
        opacity: Number(style.opacity),
        hidden: isCovered(rect, own, above),
      });
    }

    const usable = [...fields.values()].filter((spec) => {
      const strut = {...spec.rect, x: spec.rect.x - 2, width: spec.rect.width + 4};
      spec.rect = intersect(union([strut, ...spec.words]), own.box);
      spec.hidden = !spec.words.length && isCovered(spec.rect, own, above);
      return spec.rect.width > 4 && spec.rect.height > 4;
    });
    blocks.push({...own, words, fields: usable, checks});
  }

  elements.forEach((el, i) => (el.style.transform = transforms[i]));
  for (const [el, {color, hide}] of styles) {
    el.style.setProperty('color', hide ? 'transparent' : color, 'important');
  }
  page.querySelectorAll<HTMLElement>('[data-pdf-text]').forEach((el) => {
    el.style.textDecoration = 'none';
    el.style.setProperty('color', 'transparent', 'important');
  });
  page.querySelectorAll<HTMLElement>('[data-pdf-check]').forEach((el) => (el.style.visibility = 'hidden'));
  return {blocks, imageFonts: await fontEmbedCss([...imageFaces])};
}

/** Text operators in a space whose origin is the bottom-left of `area`. */
function textOperators(words: Word[], area: Rect, fonts: Fonts, fontKey: (font: PDFFont) => PDFName): PDFOperator[] {
  return words.flatMap((word) => {
    const font = fonts.get(word.face);
    const natural = font.widthOfTextAtSize(word.text, word.size) + word.spacing * [...word.text].length;
    const squeeze = natural > 0 ? Math.min(1.25, Math.max(0.8, word.width / natural)) : 1;
    const baseline = area.y + area.height - (word.y + fonts.ascent(word.face, word.size));
    return [
      beginText(),
      setFillingRgbColor(...word.color),
      setFontAndSize(fontKey(font), word.size),
      setCharacterSpacing(word.spacing),
      setCharacterSqueeze(squeeze * 100),
      setTextMatrix(1, 0, word.skew ? 0.25 : 0, 1, word.x - area.x, baseline),
      showText(font.encodeText(word.text)),
      endText(),
    ];
  });
}

function strikeOperators(words: Word[], area: Rect, fonts: Fonts, color: Rgb): PDFOperator[] {
  const lines = new Map<number, Word[]>();
  for (const word of words) lines.set(Math.round(word.y), [...(lines.get(Math.round(word.y)) ?? []), word]);
  return [...lines.values()].flatMap((line) => {
    const {x, width} = union(line);
    const [word] = line;
    const y = area.y + area.height - (word.y + fonts.ascent(word.face, word.size)) + word.size * 0.25;
    return [
      setStrokingRgbColor(...color),
      setLineWidth(1),
      moveTo(x - area.x, y),
      lineTo(x - area.x + width, y),
      stroke(),
    ];
  });
}

const ACCENT: Rgb = [0.486, 0.176, 0.071];
const GOLD: Rgb = [0.78, 0.67, 0.51];
const PAPER: Rgb = [0.98, 0.965, 0.93];

function checkOperators({rect: {width: w, height: h}, shape, size, color}: CheckSpec, on: boolean): PDFOperator[] {
  const round = shape === 'circle';
  if (round || shape === 'diamond') {
    const r = size * 0.3;
    const [cx, cy] = [w / 2, h / 2];
    const bend = r * 0.552;
    const side = (x1: number, y1: number, x2: number, y2: number) => {
      if (!round) return lineTo(cx + x2 * r, cy + y2 * r);
      // Quarter circle: leave and arrive along the tangents.
      return appendBezierCurve(
        cx + x1 * r + x2 * bend, cy + y1 * r + y2 * bend,
        cx + x2 * r + x1 * bend, cy + y2 * r + y1 * bend,
        cx + x2 * r, cy + y2 * r,
      );
    };
    return [
      setFillingRgbColor(...color),
      setStrokingRgbColor(...color),
      setLineWidth(Math.max(0.6, size * 0.06)),
      moveTo(cx, cy + r),
      side(0, 1, 1, 0),
      side(1, 0, 0, -1),
      side(0, -1, -1, 0),
      side(-1, 0, 0, 1),
      closePath(),
      on ? fillAndStroke() : stroke(),
    ];
  }
  const [a, b, r] = [0.5, 0.5, 3.5];
  const [c, d] = [w - 0.5, h - 0.5];
  const k = r * 0.448;
  const box = [
    setFillingRgbColor(...(on ? ACCENT : PAPER)),
    setStrokingRgbColor(...(on ? ACCENT : GOLD)),
    setLineWidth(1),
    moveTo(a + r, b),
    lineTo(c - r, b),
    appendBezierCurve(c - k, b, c, b + k, c, b + r),
    lineTo(c, d - r),
    appendBezierCurve(c, d - k, c - k, d, c - r, d),
    lineTo(a + r, d),
    appendBezierCurve(a + k, d, a, d - k, a, d - r),
    lineTo(a, b + r),
    appendBezierCurve(a, b + k, a + k, b, a + r, b),
    closePath(),
    fillAndStroke(),
  ];
  if (!on) return box;
  return [
    ...box,
    setStrokingRgbColor(...PAPER),
    setLineWidth(w * 0.09),
    setLineCap(1),
    setLineJoin(1),
    moveTo(w * 0.29, h * 0.49),
    lineTo(w * 0.43, h * 0.35),
    lineTo(w * 0.71, h * 0.65),
    stroke(),
  ];
}

class PageWriter {
  constructor(
    private pdf: PDFDocument,
    private page: PDFPage,
    private fonts: Fonts,
    private height: number,
  ) {}

  /** The upright rectangle a widget needs, plus the matrix that turns its appearance inside it. */
  private frame(rect: Rect, place: Placement) {
    const corners = [
      [rect.x, rect.y],
      [rect.x + rect.width, rect.y],
      [rect.x, rect.y + rect.height],
      [rect.x + rect.width, rect.y + rect.height],
    ].map(([x, y]) => ({...rotate(x, y, place, 1), width: 0, height: 0}));
    const bounds = union(corners);
    const cos = Math.cos(place.radians);
    const sin = Math.sin(place.radians);
    return {
      options: {x: bounds.x, y: this.height - bounds.y - bounds.height, width: bounds.width, height: bounds.height, borderWidth: 0},
      matrix: [cos, -sin, sin, cos, 0, 0],
    };
  }

  private appearance(rect: Rect, matrix: number[], operators: PDFOperator[], resources: Record<string, PDFObject>): PDFRef {
    const {context} = this.pdf;
    return context.register(
      context.formXObject(operators, {
        BBox: context.obj([0, 0, rect.width, rect.height]),
        Matrix: context.obj(matrix),
        Resources: context.obj(resources),
      }),
    );
  }

  drawWords(block: BlockSpec): void {
    if (!block.words.length) return;
    const {box, radians} = block;
    const cos = Math.cos(radians);
    const sin = Math.sin(radians);
    const cx = box.x + box.width / 2;
    const cy = this.height - (box.y + box.height / 2);
    const keys = new Map<PDFFont, PDFName>();
    const fontKey = (font: PDFFont) => {
      let key = keys.get(font);
      if (!key) {
        key = this.page.node.newFontDictionary(font.name, font.ref);
        keys.set(font, key);
      }
      return key;
    };
    this.page.pushOperators(
      pushGraphicsState(),
      concatTransformationMatrix(cos, -sin, sin, cos, cx, cy),
      concatTransformationMatrix(1, 0, 0, 1, -box.width / 2, -box.height / 2),
      rectangle(0, 0, box.width, box.height),
      clip(),
      endPath(),
      ...textOperators(block.words, box, this.fonts, fontKey),
      popGraphicsState(),
    );
  }

  async addTextField(spec: TextFieldSpec, place: Placement): Promise<void> {
    const {rect, element, words} = spec;
    const style = getComputedStyle(element);
    const face = faceFor(style);
    await this.fonts.load(face);
    const typing = await this.fonts.forTyping(this.fonts.canSpell(face, spec.value) ? face : FALLBACK_FACE);
    const field = this.pdf.getForm().createTextField(spec.name);
    const lines = new Set(words.map((word) => Math.round(word.y))).size;
    if (lines > 1 || style.whiteSpaceCollapse === 'preserve' || style.whiteSpace.startsWith('pre')) field.enableMultiline();
    if (style.textAlign === 'center') field.setAlignment(TextAlignment.Center);
    if (style.textAlign === 'right') field.setAlignment(TextAlignment.Right);
    field.setText(spec.value);
    const {options, matrix} = this.frame(rect, place);
    field.addToPage(this.page, {...options, hidden: spec.hidden, font: typing, backgroundColor: undefined, borderColor: undefined});

    const fontDict = this.pdf.context.obj({});
    const operators = [beginMarkedContent('Tx'), pushGraphicsState()];
    const resources: Record<string, PDFObject> = {Font: fontDict};
    if (spec.image) {
      const image = await this.pdf.embedPng(spec.image.canvas.toDataURL('image/png'));
      const at = spec.image.rect;
      resources.XObject = this.pdf.context.obj({Img: image.ref});
      operators.push(
        concatTransformationMatrix(at.width, 0, 0, at.height, at.x - rect.x, rect.y + rect.height - at.y - at.height),
        drawObject('Img'),
      );
    } else {
      operators.push(
        ...textOperators(words, rect, this.fonts, (font) => {
          fontDict.set(PDFName.of(font.name), font.ref);
          return PDFName.of(font.name);
        }),
      );
      if (spec.strike && words.length) operators.push(...strikeOperators(words, rect, this.fonts, spec.strike));
    }
    operators.push(popGraphicsState(), endMarkedContent());

    // Viewers use this font, size and colour once someone edits the field.
    const color = (words[0]?.color ?? [0.165, 0.129, 0.094]).map((c) => c.toFixed(3)).join(' ');
    const defaults = `${color} rg /${typing.name} ${parseFloat(style.fontSize)} Tf`;
    field.acroField.setDefaultAppearance(defaults);
    const [widget] = field.acroField.getWidgets();
    widget.setDefaultAppearance(defaults);
    widget.setNormalAppearance(this.appearance(rect, matrix, operators, resources));
  }

  addCheck(spec: CheckSpec, place: Placement): void {
    const field = this.pdf.getForm().createCheckBox(spec.name);
    const {options, matrix} = this.frame(spec.rect, place);
    field.addToPage(this.page, {...options, hidden: spec.hidden, backgroundColor: undefined, borderColor: undefined});
    if (spec.checked) field.check();
    const {context} = this.pdf;
    const resources = {ExtGState: context.obj({GS: {ca: spec.opacity, CA: spec.opacity}})};
    const draw = (on: boolean) =>
      this.appearance(
        spec.rect,
        matrix,
        [pushGraphicsState(), setGraphicsState('GS'), ...checkOperators(spec, on), popGraphicsState()],
        resources,
      );
    const [widget] = field.acroField.getWidgets();
    const states = context.obj({Off: draw(false)});
    states.set(field.acroField.getOnValue() ?? PDFName.of('Yes'), draw(true));
    widget.setNormalAppearance(states);
    widget.removeDownAppearance();
  }
}

/** Exports the board as it looks on screen, with form fields laid invisibly over its editable text. */
export async function buildInteractivePdf(
  board: Whiteboard,
  options?: {encodedBoard?: string; boardJson?: string},
): Promise<Uint8Array> {
  await registerPdfFonts();
  const {pages, dispose} = await buildPdfPages(board);
  try {
    const pdf = await PDFDocument.create();
    pdf.registerFontkit(fontkit);
    pdf.setTitle(board.name, {showInWindowTitleBar: true});
    if (options?.encodedBoard) pdf.setSubject(options.encodedBoard);
    pdf.setCreator('C2 Whiteboard');
    pdf.setProducer('C2 Whiteboard');
    pdf.setCreationDate(new Date(board.updatedAt));
    pdf.setModificationDate(new Date());
    if (options?.boardJson) {
      await pdf.attach(new TextEncoder().encode(options.boardJson), 'c2-whiteboard.json', {
        mimeType: 'application/json',
        description: 'Editable C2 Whiteboard data for re-import into C2 Whiteboard',
        creationDate: new Date(board.updatedAt),
        modificationDate: new Date(),
      });
    }

    const fonts = new Fonts(pdf);
    for (const element of pages) {
      const width = element.offsetWidth;
      const height = element.offsetHeight;
      const {blocks, imageFonts} = await readPage(element, fonts);
      const pixelRatio = Math.min(PIXEL_RATIO, Math.sqrt(MAX_PIXELS / (width * height)), MAX_SIDE / Math.max(width, height));
      const background = await toCanvas(element, {
        pixelRatio,
        backgroundColor: PAGE_COLOR,
        fontEmbedCSS: imageFonts,
        skipFonts: !imageFonts,
      });
      const page = pdf.addPage([width, height]);
      const image = await pdf.embedJpg(background.toDataURL('image/jpeg', 0.92));
      page.drawImage(image, {x: 0, y: 0, width, height});
      const writer = new PageWriter(pdf, page, fonts, height);
      for (const block of blocks) {
        writer.drawWords(block);
        for (const field of block.fields) await writer.addTextField(field, block);
        for (const check of block.checks) writer.addCheck(check, block);
      }
    }
    // Every widget already carries an appearance that matches the board.
    return await pdf.save({updateFieldAppearances: false});
  } finally {
    dispose();
  }
}
