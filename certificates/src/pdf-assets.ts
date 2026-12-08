import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import fontkit from "@pdf-lib/fontkit";
import { degrees, rgb, type PDFDocument, type PDFFont, type PDFPage, type RGB } from "pdf-lib";

/** Fonts (Inter, Newsreader: SIL OFL) and logos shipped with the project. */
const ASSET_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "assets");

const FILES = {
  regular: "fonts/inter-400.ttf",
  medium: "fonts/inter-500.ttf",
  semibold: "fonts/inter-600.ttf",
  bold: "fonts/inter-700.ttf",
  serif: "fonts/newsreader-400.ttf",
  logo: "brand/logo-primary.png",
  logoReverse: "brand/logo-reverse.png",
} as const;

type AssetName = keyof typeof FILES;
let cache: Promise<Record<AssetName, Uint8Array>> | null = null;

export function loadAssets(): Promise<Record<AssetName, Uint8Array>> {
  if (!cache) {
    const names = Object.keys(FILES) as AssetName[];
    cache = Promise.all(names.map((n) => readFile(path.join(ASSET_DIR, FILES[n])))).then(
      (buffers) => Object.fromEntries(names.map((n, i) => [n, new Uint8Array(buffers[i])])) as Record<AssetName, Uint8Array>,
    );
    cache.catch(() => (cache = null));
  }
  return cache;
}

export interface Fonts {
  regular: PDFFont;
  medium: PDFFont;
  semibold: PDFFont;
  bold: PDFFont;
  serif: PDFFont;
}

export async function embedFonts(doc: PDFDocument, a: Record<AssetName, Uint8Array>): Promise<Fonts> {
  doc.registerFontkit(fontkit);
  return {
    regular: await doc.embedFont(a.regular, { subset: true }),
    medium: await doc.embedFont(a.medium, { subset: true }),
    semibold: await doc.embedFont(a.semibold, { subset: true }),
    bold: await doc.embedFont(a.bold, { subset: true }),
    serif: await doc.embedFont(a.serif, { subset: true }),
  };
}

export function hex(value: string): RGB {
  const n = parseInt(value.slice(1), 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

/** Large diagonal "SAMPLE" mark for preview documents. Never used on real ones. */
export function drawSampleMark(page: PDFPage, font: PDFFont, color: RGB) {
  const { width, height } = page.getSize();
  const label = "SAMPLE";
  const size = Math.min(width, height) * 0.26;
  const w = font.widthOfTextAtSize(label, size);
  const angle = Math.atan2(height, width);
  const cx = width / 2;
  const cy = height / 2;
  page.drawText(label, {
    x: cx - (Math.cos(angle) * w) / 2 + (Math.sin(angle) * size * 0.35),
    y: cy - (Math.sin(angle) * w) / 2 - (Math.cos(angle) * size * 0.35),
    size,
    font,
    color,
    opacity: 0.13,
    rotate: degrees((angle * 180) / Math.PI),
  });
}
