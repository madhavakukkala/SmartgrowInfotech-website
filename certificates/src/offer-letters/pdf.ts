import { PDFDocument, type PDFFont, type PDFImage, type PDFPage, type RGB } from "pdf-lib";
import QRCode from "qrcode";
import { BRAND, COMPANY } from "../company.ts";
import { securityCode } from "../certificates/core.ts";
import { drawSampleMark, embedFonts, hex, loadAssets, type Fonts } from "../pdf-assets.ts";
import { offerLetterContent, type Seg } from "./content.ts";
import type { OfferLetterRecord } from "./core.ts";

/**
 * Offer letter PDF: A4 portrait, vector text, laid out like the owner's Word
 * template (logo header, company footer, terms, three annexures). Added for
 * security: letter ID on every page, signature with company stamp, and a QR
 * code with the security code.
 */

const MM = 72 / 25.4;
const PT = 25.4 / 72; // 1 pt in mm
const PAGE_W = 210;
const PAGE_H = 297;
const LEFT = 20;
const RIGHT = 190;
const WIDTH = RIGHT - LEFT;
/** Content must end above this line (mm from the top), where the footer starts. */
const CONTENT_LIMIT = 262;

const C = {
  paper: hex("#FFFFFF"),
  ink: hex(BRAND.ink),
  navy: hex(BRAND.navy),
  teal: hex(BRAND.teal),
  orange: hex(BRAND.orange),
  muted: hex(BRAND.slate),
  rule: hex("#D5D9E0"),
  tableHead: hex("#D7EEF6"),
};

const BODY = 9.4;
const LINE = 1.42;

interface Token {
  text: string;
  font: PDFFont;
  space: boolean;
}

interface Ctx {
  doc: PDFDocument;
  fonts: Fonts;
  logo: PDFImage;
  record: OfferLetterRecord;
  page: PDFPage;
  pages: PDFPage[];
  /** Cursor, mm from the top of the page. */
  y: number;
}

// ---------- Drawing primitives (mm, measured from the top of the page) ----------

function drawText(ctx: Ctx, value: string, x: number, baseline: number, font: PDFFont, sizePt: number, color: RGB, page = ctx.page) {
  page.drawText(value, { x: x * MM, y: (PAGE_H - baseline) * MM, size: sizePt, font, color });
}

function widthMm(font: PDFFont, value: string, sizePt: number) {
  return font.widthOfTextAtSize(value, sizePt) * PT;
}

function fillRect(page: PDFPage, x: number, top: number, w: number, h: number, color: RGB) {
  page.drawRectangle({ x: x * MM, y: (PAGE_H - top - h) * MM, width: w * MM, height: h * MM, color });
}

function strokeRect(page: PDFPage, x: number, top: number, w: number, h: number, thickness: number, color: RGB) {
  page.drawRectangle({ x: x * MM, y: (PAGE_H - top - h) * MM, width: w * MM, height: h * MM, borderColor: color, borderWidth: thickness * MM });
}

function layout(ctx: Ctx, segs: Seg[], sizePt: number, width: number, base: PDFFont, boldFont: PDFFont): Token[][] {
  const tokens: Token[] = [];
  let pendingSpace = false;
  for (const seg of segs) {
    const [value, font] = typeof seg === "string" ? [seg, base] : [seg.b, boldFont];
    for (const part of value.split(/(\s+)/)) {
      if (!part) continue;
      if (/^\s+$/.test(part)) {
        pendingSpace = true;
        continue;
      }
      tokens.push({ text: part, font, space: pendingSpace && tokens.length > 0 });
      pendingSpace = false;
    }
  }
  const lines: Token[][] = [];
  let line: Token[] = [];
  let used = 0;
  for (const token of tokens) {
    const w = widthMm(token.font, token.text, sizePt);
    const space = token.space ? widthMm(token.font, " ", sizePt) : 0;
    if (line.length && used + space + w > width) {
      lines.push(line);
      line = [{ ...token, space: false }];
      used = w;
    } else {
      line.push(token);
      used += space + w;
    }
  }
  if (line.length) lines.push(line);
  return lines;
}

interface TextOptions {
  x?: number;
  width?: number;
  size?: number;
  color?: RGB;
  font?: PDFFont;
  after?: number;
  align?: "left" | "center";
  underline?: boolean;
  /** Keep all lines on one page. */
  keep?: boolean;
}

function lineHeight(size: number) {
  return size * LINE * PT;
}

/** Draws wrapped text at the cursor, breaking to a new page when needed. Returns the height used. */
function para(ctx: Ctx, segs: Seg[], opts: TextOptions = {}): number {
  const size = opts.size ?? BODY;
  const x = opts.x ?? LEFT;
  const width = opts.width ?? RIGHT - x;
  const lineH = lineHeight(size);
  const color = opts.color ?? C.ink;
  const lines = layout(ctx, segs, size, width, opts.font ?? ctx.fonts.regular, ctx.fonts.semibold);
  // Paragraphs of up to 6 lines never split across pages.
  if (opts.keep ?? lines.length <= 6) ensure(ctx, lines.length * lineH);
  for (const line of lines) {
    ensure(ctx, lineH);
    const baseline = ctx.y + lineH / 2 + size * PT * 0.35;
    const total = line.reduce((w, t) => w + (t.space ? widthMm(t.font, " ", size) : 0) + widthMm(t.font, t.text, size), 0);
    let cx = opts.align === "center" ? x + (width - total) / 2 : x;
    const startX = cx;
    for (const t of line) {
      if (t.space) cx += widthMm(t.font, " ", size);
      drawText(ctx, t.text, cx, baseline, t.font, size, color);
      cx += widthMm(t.font, t.text, size);
    }
    if (opts.underline) fillRect(ctx.page, startX, baseline + 0.8, cx - startX, 0.25, color);
    ctx.y += lineH;
  }
  ctx.y += opts.after ?? 3.2;
  return lines.length * lineH;
}

function textHeight(ctx: Ctx, segs: Seg[], width: number, size = BODY, font = ctx.fonts.regular): number {
  return layout(ctx, segs, size, width, font, ctx.fonts.semibold).length * lineHeight(size);
}

function ensure(ctx: Ctx, height: number) {
  if (ctx.y + height > CONTENT_LIMIT) newPage(ctx);
}

function bullets(ctx: Ctx, items: Seg[][], opts: { gap?: number } = {}) {
  for (const item of items) {
    ensure(ctx, lineHeight(BODY));
    const top = ctx.y;
    const pageBefore = ctx.page;
    para(ctx, item, { x: LEFT + 10, after: opts.gap ?? 0.6 });
    drawText(ctx, "•", LEFT + 5, top + lineHeight(BODY) / 2 + BODY * PT * 0.35, ctx.fonts.regular, BODY, C.ink, pageBefore);
  }
}

/** Centered annexure title, e.g. "ANNEXURE-I". */
function annexureTitle(ctx: Ctx, value: string) {
  ctx.y += 4;
  para(ctx, [{ b: value }], { size: 11.5, align: "center", font: ctx.fonts.bold, after: 5 });
}

function tealHeading(ctx: Ctx, value: string, after = 2.2) {
  para(ctx, [value], { color: C.teal, font: ctx.fonts.medium, after });
}

// ---------- Page furniture ----------

function newPage(ctx: Ctx) {
  ctx.page = ctx.doc.addPage([PAGE_W * MM, PAGE_H * MM]);
  ctx.pages.push(ctx.page);
  fillRect(ctx.page, 0, 0, PAGE_W, PAGE_H, C.paper);
  const first = ctx.pages.length === 1;
  const logoW = first ? 58 : 44;
  const logoH = (logoW * ctx.logo.height) / ctx.logo.width;
  const top = first ? 14 : 12;
  ctx.page.drawImage(ctx.logo, { x: LEFT * MM, y: (PAGE_H - top - logoH) * MM, width: logoW * MM, height: logoH * MM });
  ctx.y = top + logoH + (first ? 10 : 9);
}

function footer(ctx: Ctx, page: PDFPage, pageNo: number, total: number) {
  const f = ctx.fonts;
  const ref = `Ref ${ctx.record.id}  ·  Page ${pageNo} of ${total}`;
  drawText(ctx, ref, RIGHT - widthMm(f.regular, ref, 6.6), 266.5, f.regular, 6.6, C.muted, page);
  fillRect(page, 0, 269, PAGE_W, 0.9, C.teal);
  fillRect(page, 0, 270.4, PAGE_W, 0.3, C.orange);
  const centre = (value: string, baseline: number, font: PDFFont, size: number, color: RGB) =>
    drawText(ctx, value, (PAGE_W - widthMm(font, value, size)) / 2, baseline, font, size, color, page);
  centre(COMPANY.name.toUpperCase(), 276, f.bold, 8, C.teal);
  centre(COMPANY.address + ".", 280.4, f.regular, 7.2, C.muted);
  centre(`Email: ${COMPANY.infoEmail}  |  Web: ${COMPANY.website}  |  Ph: ${COMPANY.phone}`, 284.6, f.regular, 7.2, C.muted);
}

/** Closing block: signature with stamp on the left, verification on the right. */
async function signatureAndVerify(ctx: Ctx, signature: PDFImage, opts: OfferRenderOptions, code: string) {
  const blockH = 52;
  ensure(ctx, blockH);
  const top = ctx.y + 2;
  ctx.y = top;
  para(ctx, ["Warm regards,"], { after: 0.8 });
  para(ctx, [{ b: `For ${COMPANY.name}` }], { after: 0 });
  const h = 24;
  const w = Math.min((h * signature.width) / signature.height, 56);
  const drawnH = (w * signature.height) / signature.width;
  ctx.page.drawImage(signature, { x: (LEFT - 1) * MM, y: (PAGE_H - ctx.y - drawnH) * MM, width: w * MM, height: drawnH * MM });
  ctx.y += drawnH + 0.8;
  para(ctx, [{ b: COMPANY.signatory.name }], { after: 0 });
  para(ctx, [COMPANY.signatory.designation], { color: C.muted, after: 0 });
  const leftBottom = ctx.y;

  // Verification panel
  const boxX = 112;
  const boxW = RIGHT - boxX;
  const boxTop = top + 6;
  const boxH = 38;
  strokeRect(ctx.page, boxX, boxTop, boxW, boxH, 0.3, C.rule);
  fillRect(ctx.page, boxX, boxTop, 1.2, boxH, C.teal);
  const qrSize = 24;
  const qrPng = await QRCode.toBuffer(opts.verifyUrl, { type: "png", errorCorrectionLevel: "M", margin: 0, width: 360, color: { dark: "#0B1B2BFF", light: "#FFFFFFFF" } });
  const qr = await ctx.doc.embedPng(qrPng);
  ctx.page.drawImage(qr, { x: (boxX + 5) * MM, y: (PAGE_H - boxTop - 7 - qrSize) * MM, width: qrSize * MM, height: qrSize * MM });
  const tx = boxX + 5 + qrSize + 5;
  const tw = RIGHT - 4 - tx;
  ctx.y = boxTop + 6;
  para(ctx, [{ b: "Verify this letter" }], { x: tx, width: tw, size: 8.4, after: 1 });
  para(ctx, [`Scan the QR code or visit ${opts.verifyLabel}`], { x: tx, width: tw, size: 7.6, color: C.muted, after: 1.6 });
  para(ctx, ["Letter ID"], { x: tx, width: tw, size: 7.2, color: C.muted, after: 0 });
  para(ctx, [{ b: ctx.record.id }], { x: tx, width: tw, size: 8.2, after: 1.2 });
  para(ctx, ["Security code"], { x: tx, width: tw, size: 7.2, color: C.muted, after: 0 });
  para(ctx, [{ b: code }], { x: tx, width: tw, size: 8.2, after: 0 });
  ctx.y = Math.max(leftBottom, boxTop + boxH) + 4;
}

/** Two-column table with a shaded header row (Annexure I). */
function detailsTable(ctx: Ctx, rows: [string, string][]) {
  const labelW = 72;
  const pad = 2.6;
  const padY = 1.7;
  const all: [string, string][] = [["Particulars", "Details"], ...rows];
  const height = all.reduce((h, [l, v]) => h + Math.max(textHeight(ctx, [l], labelW - pad * 2), textHeight(ctx, [v], WIDTH - labelW - pad * 2)) + padY * 2, 0);
  ensure(ctx, height);
  const start = ctx.y;
  all.forEach(([label, value], i) => {
    const head = i === 0;
    const rowH = Math.max(textHeight(ctx, [label], labelW - pad * 2), textHeight(ctx, [value], WIDTH - labelW - pad * 2)) + padY * 2;
    const top = ctx.y;
    if (head) fillRect(ctx.page, LEFT, top, WIDTH, rowH, C.tableHead);
    else fillRect(ctx.page, LEFT, top, WIDTH, 0.2, C.rule);
    ctx.y = top + padY;
    para(ctx, [{ b: label }], { x: LEFT + pad, width: labelW - pad * 2, after: 0, align: head ? "center" : "left" });
    ctx.y = top + padY;
    para(ctx, head ? [{ b: value }] : [value], { x: LEFT + labelW + pad, width: WIDTH - labelW - pad * 2, after: 0, align: head ? "center" : "left" });
    ctx.y = top + rowH;
  });
  strokeRect(ctx.page, LEFT, start, WIDTH, ctx.y - start, 0.25, C.rule);
  ctx.page.drawLine({
    start: { x: (LEFT + labelW) * MM, y: (PAGE_H - start) * MM },
    end: { x: (LEFT + labelW) * MM, y: (PAGE_H - ctx.y) * MM },
    thickness: 0.25 * MM,
    color: C.rule,
  });
  ctx.y += 5;
}

// ---------- Document ----------

export interface OfferRenderOptions {
  verifyUrl: string;
  /** Host shown next to the QR code, e.g. smartgrowinfotech.com/verify */
  verifyLabel: string;
  /** Signature and company stamp, transparent PNG. */
  signaturePng: Uint8Array;
  /** Adds a large SAMPLE mark on every page (previews only). */
  sample?: boolean;
}

export async function renderOfferLetterPdf(record: OfferLetterRecord, opts: OfferRenderOptions): Promise<Uint8Array> {
  const a = await loadAssets();
  const doc = await PDFDocument.create();
  const fonts = await embedFonts(doc, a);
  const ctx: Ctx = {
    doc,
    fonts,
    logo: await doc.embedPng(a.logo),
    record,
    page: undefined as unknown as PDFPage,
    pages: [],
    y: 0,
  };
  const signature = await doc.embedPng(opts.signaturePng);
  const r = record;
  const c = offerLetterContent(r);
  const code = securityCode(r.sig);

  doc.setTitle(`Internship Offer Letter: ${r.name.toUpperCase()}, ${r.role}`);
  doc.setSubject(`Offer letter ${r.id}. Verify at ${opts.verifyUrl}`);
  doc.setKeywords([r.id, code]);
  doc.setAuthor(COMPANY.name);
  doc.setCreator(COMPANY.name);
  doc.setProducer(COMPANY.name);
  doc.setCreationDate(new Date(`${r.issued}T00:00:00+05:30`));

  // Page 1: the offer
  newPage(ctx);
  {
    const refLabel = "Letter ID ";
    const refW = widthMm(fonts.regular, refLabel, 8) + widthMm(fonts.semibold, r.id, 8);
    drawText(ctx, refLabel, RIGHT - refW, 24, fonts.regular, 8, C.muted);
    drawText(ctx, r.id, RIGHT - widthMm(fonts.semibold, r.id, 8), 24, fonts.semibold, 8, C.ink);

    para(ctx, [{ b: `Date: ${c.dated}` }], { after: 4 });
    c.addressee.forEach((line, i) => para(ctx, [{ b: line }], { after: i === c.addressee.length - 1 ? 4 : 0 }));
    para(ctx, [c.heading], { color: C.teal, font: fonts.medium, size: 10.4, after: 3.2 });
    para(ctx, [c.greeting]);
    for (const p of c.body) para(ctx, p);
    para(ctx, ["Please refer to:"], { after: 1.4 });
    bullets(ctx, c.referTo);
    ctx.y += 2.6;
    for (const p of c.bodyAfter) para(ctx, p);
  }

  // Terms and conditions, then the signature
  newPage(ctx);
  para(ctx, [{ b: c.termsTitle }], { align: "center", underline: true, size: 10, after: 6 });
  for (const p of c.terms) para(ctx, p, { after: 3.6 });
  await signatureAndVerify(ctx, signature, opts, code);

  // Annexure I
  newPage(ctx);
  annexureTitle(ctx, "ANNEXURE-I");
  tealHeading(ctx, "INTERNSHIP DETAILS", 2.6);
  detailsTable(ctx, c.annexure1);
  para(ctx, [{ b: "Internship Details:" }], { after: 2.6 });
  for (const p of c.annexure1Text) para(ctx, p);

  // Annexure II
  newPage(ctx);
  annexureTitle(ctx, "ANNEXURE-II");
  tealHeading(ctx, "ONBOARDING DETAILS", 0.6);
  tealHeading(ctx, "Required Documentation:");
  bullets(ctx, c.annexure2Docs.map((d) => [d]));
  ctx.y += 3;
  tealHeading(ctx, "Change in Joining Date:");
  para(ctx, [c.annexure2Change]);

  // Annexure III
  newPage(ctx);
  annexureTitle(ctx, "ANNEXURE-III");
  tealHeading(ctx, "DECLARATION", 4);
  para(ctx, [{ b: "Date: __________________" }], { after: 4 });
  para(ctx, [{ b: "To" }], { after: 1.2 });
  para(ctx, [{ b: `${COMPANY.name},` }], { after: 1.2 });
  para(ctx, [`${COMPANY.address}.`], { after: 4 });
  para(ctx, [{ b: "From" }], { after: 1.2 });
  para(ctx, [{ b: r.name.toUpperCase() }], { after: 4 });
  for (const p of c.declaration) para(ctx, p);
  ctx.y += 2;
  para(ctx, [{ b: c.printName }], { after: 6 });
  para(ctx, [{ b: "Signature – __________________________________" }], { after: 0 });

  const total = ctx.pages.length;
  ctx.pages.forEach((page, i) => {
    footer(ctx, page, i + 1, total);
    if (opts.sample) drawSampleMark(page, fonts.bold, C.orange);
  });
  return doc.save();
}
