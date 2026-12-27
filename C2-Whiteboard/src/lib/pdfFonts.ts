import cinzelBold from '@expo-google-fonts/cinzel/700Bold/Cinzel_700Bold.ttf?url';
import garamond from '@expo-google-fonts/eb-garamond/400Regular/EBGaramond_400Regular.ttf?url';
import garamondItalic from '@expo-google-fonts/eb-garamond/400Regular_Italic/EBGaramond_400Regular_Italic.ttf?url';
import garamondSemiBold from '@expo-google-fonts/eb-garamond/600SemiBold/EBGaramond_600SemiBold.ttf?url';
import inter from '@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf?url';
import interSemiBold from '@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf?url';
import interBold from '@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf?url';
import dejaVu from 'dejavu-fonts-ttf/ttf/DejaVuSans.ttf?url';

/** The board is measured and drawn with these exact files, so text lands where the browser put it. */
export const PDF_FAMILIES = {display: 'C2 PDF Cinzel', serif: 'C2 PDF Garamond', sans: 'C2 PDF Inter'};

export interface PdfFace {
  family: string;
  weight: number;
  italic: boolean;
  url: string;
}

const FACES: PdfFace[] = [
  {family: PDF_FAMILIES.display, weight: 700, italic: false, url: cinzelBold},
  {family: PDF_FAMILIES.serif, weight: 400, italic: false, url: garamond},
  {family: PDF_FAMILIES.serif, weight: 400, italic: true, url: garamondItalic},
  {family: PDF_FAMILIES.serif, weight: 600, italic: false, url: garamondSemiBold},
  {family: PDF_FAMILIES.sans, weight: 400, italic: false, url: inter},
  {family: PDF_FAMILIES.sans, weight: 600, italic: false, url: interSemiBold},
  {family: PDF_FAMILIES.sans, weight: 700, italic: false, url: interBold},
];
/** Used for typing into a field whose value the board's own font cannot spell. */
export const FALLBACK_FACE: PdfFace = {family: 'C2 PDF Fallback', weight: 400, italic: false, url: dejaVu};

const files = new Map<string, Promise<ArrayBuffer>>();

export function fontBytes(face: PdfFace): Promise<ArrayBuffer> {
  let file = files.get(face.url);
  if (!file) {
    file = fetch(face.url).then((response) => {
      if (!response.ok) throw new Error('Could not load the PDF fonts. Please retry.');
      return response.arrayBuffer();
    });
    file.catch(() => files.delete(face.url));
    files.set(face.url, file);
  }
  return file;
}

let registered: Promise<void> | undefined;

/** Makes the faces available to the page under their PDF-only family names. */
export function registerPdfFonts(): Promise<void> {
  registered ??= Promise.all(
    FACES.map(async (face) => {
      const font = new FontFace(face.family, await fontBytes(face), {
        weight: String(face.weight),
        style: face.italic ? 'italic' : 'normal',
      });
      document.fonts.add(await font.load());
    }),
  ).then(
    () => undefined,
    (error) => {
      registered = undefined;
      throw error;
    },
  );
  return registered;
}

/** Picks the same face the browser picks for a computed style. */
export function faceFor(style: CSSStyleDeclaration): PdfFace {
  const family = Object.values(PDF_FAMILIES).find((name) => style.fontFamily.includes(name)) ?? PDF_FAMILIES.sans;
  const italic = style.fontStyle === 'italic';
  const matches = FACES.filter((face) => face.family === family);
  const styled = matches.filter((face) => face.italic === italic);
  const pool = styled.length ? styled : matches;
  const weight = Number(style.fontWeight);
  if (weight <= 500) return pool[0];
  return pool.find((face) => face.weight >= weight) ?? pool[pool.length - 1];
}

/** @font-face rules with inlined files, for text that has to be captured as an image. */
export async function fontEmbedCss(faces: PdfFace[]): Promise<string> {
  const rules = await Promise.all(
    faces.map(async (face) => {
      const url = await blobToDataUrl(new Blob([await fontBytes(face)], {type: 'font/ttf'}));
      return `@font-face{font-family:'${face.family}';font-weight:${face.weight};font-style:${face.italic ? 'italic' : 'normal'};src:url(${url}) format('truetype');}`;
    }),
  );
  return rules.join('\n');
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
