import { PDFDocument, degrees, type PDFFont, type PDFPage, type RGB } from "pdf-lib";
import QRCode from "qrcode";
import { BRAND, COMPANY } from "../company.ts";
import { drawSampleMark, embedFonts, hex, loadAssets } from "../pdf-assets.ts";
import { formatCertificateDate, securityCode, type CertificateRecord } from "./core.ts";

/**
 * Certificate PDF: A4 landscape, vector text. Same layout as the earlier
 * certificate design, in Smart Grow Infotech's logo, colours and wording.
 */

const MM = 72 / 25.4;
const PAGE_W = 297;
const PAGE_H = 210;

const C = {
  paper: hex("#FFFFFF"),
  ink: hex(BRAND.ink),
  navy: hex(BRAND.navy),
  teal: hex(BRAND.teal),
  orange: hex(BRAND.orange),
  muted: hex(BRAND.slate),
  rule: hex("#DADDE3"),
  footer: hex("#7A8090"),
  footerStrong: hex("#454B5C"),
  separator: hex("#B7BBC4"),
};

/** Wraps text to a width, returning lines. */
function wrap(text: string, font: PDFFont, sizePt: number, widthPt: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(next, sizePt) <= widthPt || !line) line = next;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Draws text with its baseline `baselineMm` from the top of the page. */
function text(
  page: PDFPage,
  value: string,
  xMm: number,
  baselineMm: number,
  font: PDFFont,
  sizeMm: number,
  color: RGB,
  opts: { opacity?: number; align?: "left" | "center"; widthMm?: number } = {},
) {
  const size = sizeMm * MM;
  let x = xMm * MM;
  if (opts.align === "center" && opts.widthMm) x += (opts.widthMm * MM - font.widthOfTextAtSize(value, size)) / 2;
  page.drawText(value, { x, y: (PAGE_H - baselineMm) * MM, size, font, color, opacity: opts.opacity });
}

function rect(page: PDFPage, xMm: number, topMm: number, wMm: number, hMm: number, color: RGB, opacity?: number) {
  page.drawRectangle({ x: xMm * MM, y: (PAGE_H - topMm - hMm) * MM, width: wMm * MM, height: hMm * MM, color, opacity });
}

function article(word: string) {
  return /^[aeiou]/i.test(word) ? "an" : "a";
}

export interface RenderOptions {
  verifyUrl: string;
  /** Host shown under the QR code, e.g. smartgrowinfotech.com/verify */
  verifyLabel: string;
  /** Signature and company stamp, transparent PNG. */
  signaturePng: Uint8Array;
  /** Adds a large SAMPLE mark (previews only). */
  sample?: boolean;
}

export async function renderCertificatePdf(record: CertificateRecord, opts: RenderOptions): Promise<Uint8Array> {
  const a = await loadAssets();
  const doc = await PDFDocument.create();
  const fonts = await embedFonts(doc, a);
  const logo = await doc.embedPng(a.logo);
  const logoReverse = await doc.embedPng(a.logoReverse);
  const signature = await doc.embedPng(opts.signaturePng);
  const code = securityCode(record.sig);

  const page = doc.addPage([PAGE_W * MM, PAGE_H * MM]);
  rect(page, 0, 0, PAGE_W, PAGE_H, C.paper);

  // Security layer: diagonal tiles of the certificate ID and security code.
  {
    const label = `SMART GROW INFOTECH  ·  ${record.id}  ·  ${code}      `;
    const size = 3.4 * MM;
    const step = fonts.semibold.widthOfTextAtSize(label, size);
    const angle = Math.PI / 7;
    const dir = { x: Math.cos(angle), y: Math.sin(angle) };
    const perp = { x: -Math.sin(angle), y: Math.cos(angle) };
    const cx = (PAGE_W / 2) * MM;
    const cy = (PAGE_H / 2) * MM;
    const reach = 200 * MM;
    for (let row = -16; row <= 16; row++) {
      const v = row * 14 * MM;
      const shift = (Math.abs(row) % 2) * (step / 2);
      for (let u = -reach - shift; u < reach; u += step) {
        page.drawText(label, {
          x: cx + u * dir.x + v * perp.x,
          y: cy + u * dir.y + v * perp.y,
          size,
          font: fonts.semibold,
          color: C.teal,
          opacity: 0.055,
          rotate: degrees((angle * 180) / Math.PI),
        });
      }
    }
  }

  // Frame: navy side bars with a thin orange inner line.
  rect(page, 0, 0, 9, PAGE_H, C.navy);
  rect(page, 9, 0, 0.8, PAGE_H, C.orange);
  rect(page, PAGE_W - 9, 0, 9, PAGE_H, C.navy);
  rect(page, PAGE_W - 9.8, 0, 0.8, PAGE_H, C.orange);

  // Header logo and rule
  const logoW = 58;
  const logoH = (logoW * logo.height) / logo.width;
  page.drawImage(logo, { x: 25 * MM, y: (PAGE_H - 17 - logoH) * MM, width: logoW * MM, height: logoH * MM });
  rect(page, 25, 44, 150, 0.3, C.rule);

  // Navy panel with pointer
  const panelX = PAGE_W - 9.8 - 14 - 66;
  rect(page, panelX, 0, 66, 58, C.navy);
  page.drawSvgPath(`M 0 0 L ${66 * MM} 0 L ${33 * MM} ${7 * MM} Z`, { x: panelX * MM, y: (PAGE_H - 58) * MM, color: C.navy });
  const revW = 48;
  const revH = (revW * logoReverse.height) / logoReverse.width;
  page.drawImage(logoReverse, { x: (panelX + 9) * MM, y: (PAGE_H - 9 - revH) * MM, width: revW * MM, height: revH * MM });
  const panelRuleTop = 9 + revH + 5.5;
  rect(page, panelX + 10, panelRuleTop, 46, 0.3, C.orange);
  text(page, "Internship Programme", panelX, panelRuleTop + 6.6, fonts.regular, 3.1, C.paper, { align: "center", widthMm: 66 });
  text(page, `${COMPANY.city} · ${record.end.slice(0, 4)}`, panelX, panelRuleTop + 11.1, fonts.regular, 3.1, C.paper, { align: "center", widthMm: 66 });

  // Title block
  const titleWidth = 200; // keeps clear of the QR code
  let nameSize = 12.5;
  while (fonts.bold.widthOfTextAtSize(record.name, nameSize * MM) > titleWidth * MM && nameSize > 6.5) nameSize -= 0.25;
  text(page, record.name, 25, 70 + nameSize * 0.95, fonts.bold, nameSize, C.navy);
  // Long role titles shrink to fit before the QR code.
  const roleWidth = 200;
  let roleSize = 8.2;
  while (fonts.semibold.widthOfTextAtSize(record.role, roleSize * MM) > roleWidth * MM && roleSize > 4.5) roleSize -= 0.1;
  text(page, record.role, 25, 93.4, fonts.semibold, roleSize, C.teal);
  text(page, "Certificate of Completion", 25, 109.2, fonts.serif, 8, C.ink);
  text(page, `${formatCertificateDate(record.start)} – ${formatCertificateDate(record.end)}`, 25, 117.6, fonts.regular, 4.6, C.muted);
  if (record.roll) {
    const label = "Roll No.  ";
    text(page, label, 25, 125.4, fonts.regular, 3.6, C.muted);
    text(page, record.roll, 25 + fonts.regular.widthOfTextAtSize(label, 3.6 * MM) / MM, 125.4, fonts.semibold, 3.6, C.ink);
  }

  // QR code (vector modules)
  {
    const qr = QRCode.create(opts.verifyUrl, { errorCorrectionLevel: "M" });
    const n = qr.modules.size;
    const box = 26;
    const cell = box / n;
    const qrX = PAGE_W - 9.8 - 22 - 30 + 2;
    const qrTop = 80;
    rect(page, qrX - 1.5, qrTop - 1.5, box + 3, box + 3, C.paper);
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (qr.modules.get(r, c)) rect(page, qrX + c * cell, qrTop + r * cell, cell + 0.02, cell + 0.02, C.navy);
      }
    }
    text(page, "Scan to verify", qrX - 2, qrTop + box + 3.8, fonts.semibold, 2.5, C.ink, { align: "center", widthMm: 30 });
    text(page, opts.verifyLabel, qrX - 2, qrTop + box + 7, fonts.regular, 2.3, C.muted, { align: "center", widthMm: 30 });
  }

  // Lower section
  const left = 25;
  const right = PAGE_W - 25;
  rect(page, left, 141, right - left, 0.3, C.rule);
  const textWidth = right - left - 14 - 72;
  const statement =
    `From ${formatCertificateDate(record.start)} to ${formatCertificateDate(record.end)}, ${record.name} successfully completed ` +
    `an internship with ${COMPANY.name} as ${article(record.role)} ${record.role} and contributed to work in the following areas:`;
  let baseline = 150.2;
  for (const line of wrap(statement, fonts.regular, 3.2 * MM, textWidth * MM)) {
    text(page, line, left, baseline, fonts.regular, 3.2, C.ink);
    baseline += 4.8;
  }
  {
    const colW = (textWidth - 8) / 2;
    const lineH = 3.05 * 1.4;
    let rowTop = baseline - 4.8 + 1.6 + 3;
    for (let i = 0; i < record.areas.length; i += 2) {
      let rowHeight = 0;
      for (let col = 0; col < 2; col++) {
        const area = record.areas[i + col];
        if (!area) continue;
        const x = left + col * (colW + 8);
        rect(page, x, rowTop + 1.5, 1.3, 1.3, C.orange);
        const lines = wrap(area, fonts.regular, 3.05 * MM, (colW - 3.2) * MM);
        lines.forEach((line, j) => text(page, line, x + 3.2, rowTop + 3.05 + j * lineH, fonts.regular, 3.05, C.ink));
        rowHeight = Math.max(rowHeight, lines.length * lineH);
      }
      rowTop += rowHeight + 1.2;
    }
  }

  // Signature block: signature with company stamp, rule, name and designation.
  const signX = right - 72;
  const sigH = 24;
  const sigW = Math.min((sigH * signature.width) / signature.height, 60);
  const drawnH = (sigW * signature.height) / signature.width;
  page.drawImage(signature, { x: (signX + 2) * MM, y: (PAGE_H - 167.8) * MM, width: sigW * MM, height: drawnH * MM });
  rect(page, signX, 168.3, 60, 0.3, C.ink);
  text(page, COMPANY.signatory.name, signX, 174.6, fonts.semibold, 3.4, C.ink);
  text(page, COMPANY.signatory.designation, signX, 179.4, fonts.regular, 3.05, C.muted);
  text(page, COMPANY.name, signX, 183.7, fonts.regular, 3.05, C.muted);

  // Footer
  {
    const size = 2.45;
    const parts: Array<[string, PDFFont, RGB]> = [
      ["Certificate ID ", fonts.regular, C.footer],
      [record.id, fonts.semibold, C.footerStrong],
      ["|", fonts.regular, C.separator],
      ["Security code ", fonts.regular, C.footer],
      [code, fonts.semibold, C.footerStrong],
      ["|", fonts.regular, C.separator],
      [`Issued ${formatCertificateDate(record.issued)}`, fonts.regular, C.footer],
      ["|", fonts.regular, C.separator],
      [COMPANY.locality, fonts.regular, C.footer],
      ["|", fonts.regular, C.separator],
      [COMPANY.phone, fonts.regular, C.footer],
    ];
    let x = left;
    for (const [value, font, color] of parts) {
      const isSep = value === "|";
      if (isSep) x += 1.8;
      text(page, value, x, PAGE_H - 8.6, font, size, color);
      x += font.widthOfTextAtSize(value, size * MM) / MM + (isSep ? 1.8 : 0);
    }
  }

  // Microtext line near the bottom edge
  {
    const micro = `SMART GROW INFOTECH CERTIFICATE ${record.id} SECURITY CODE ${code} VERIFY ${opts.verifyLabel}   `;
    const size = 1.05;
    const w = fonts.regular.widthOfTextAtSize(micro, size * MM) / MM;
    for (let x = left; x + w < right; x += w) text(page, micro, x, 204.5, fonts.regular, size, C.ink, { opacity: 0.42 });
  }

  if (opts.sample) drawSampleMark(page, fonts.bold, C.orange);

  doc.setTitle(`Certificate of Completion: ${record.name}, ${record.role}`);
  doc.setAuthor(COMPANY.name);
  doc.setSubject(`Certificate ID ${record.id}. Verify at ${opts.verifyUrl}`);
  doc.setKeywords([record.id, code]);
  doc.setCreator(COMPANY.name);
  doc.setProducer(COMPANY.name);
  return doc.save();
}
