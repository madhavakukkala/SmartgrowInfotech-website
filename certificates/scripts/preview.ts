// Builds ONE sample certificate and ONE sample offer letter for "Sample Student",
// marked SAMPLE, for the owner to approve the design.
//   node scripts/preview.ts [outDir]
//
// Samples are signed with a throwaway key (not the company key) and are never
// added to the registry, so they can never verify as genuine.
import { generateKeyPairSync, sign } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { COMPANY, verifyLabel, verifyUrl } from "../src/company.ts";
import { paths } from "../src/config.ts";
import { canonicalPayload, type CertificateRecord } from "../src/certificates/core.ts";
import { addDays, indiaToday, internshipEnd } from "../src/certificates/dates.ts";
import { renderCertificatePdf } from "../src/certificates/pdf.ts";
import { draftAreas } from "../src/certificates/roles.ts";
import { certificateFileName, offerLetterFileName } from "../src/file-names.ts";
import { acceptByDate, offerLetterPayload, type OfferLetterRecord } from "../src/offer-letters/core.ts";
import { renderOfferLetterPdf } from "../src/offer-letters/pdf.ts";

const out = path.resolve(process.argv[2] || path.join(paths.output, "preview"));
mkdirSync(out, { recursive: true });

const { privateKey } = generateKeyPairSync("ed25519");
const sig = (payload: string) => sign(null, Buffer.from(payload, "utf8"), privateKey).toString("base64url");
const signaturePng = readFileSync(paths.signature);
const today = indiaToday();
const year = today.slice(0, 4);

// Certificate: a 3-month internship that has already ended.
const certStart = "2026-06-01";
const certFields = {
  id: `${COMPANY.prefix}-${year}-PY-7KQ4M9`,
  name: "Sample Student",
  roll: "SAMPLE0001",
  role: "Python Developer Intern",
  start: certStart,
  end: internshipEnd(certStart, 3),
  issued: today,
  areas: draftAreas("Python Developer Intern"),
};
const cert: CertificateRecord = { ...certFields, sig: sig(canonicalPayload(certFields)) };

// Offer letter: dated today, joining in two weeks.
const olStart = addDays(today, 14);
const olFields = {
  id: `${COMPANY.prefix}-OL-${year}-7KQ4M9`,
  name: "Sample Student",
  roll: "SAMPLE0001",
  title: "" as const,
  city: "Hyderabad",
  role: "Python Developer Intern",
  start: olStart,
  end: internshipEnd(olStart, 3),
  mode: "On-site" as const,
  letterDate: today,
  acceptBy: acceptByDate(today),
  issued: today,
};
const letter: OfferLetterRecord = { ...olFields, sig: sig(offerLetterPayload(olFields)) };

const certFile = path.join(out, `SAMPLE-${certificateFileName(cert)}`);
writeFileSync(certFile, await renderCertificatePdf(cert, { verifyUrl: verifyUrl(cert.id), verifyLabel: verifyLabel(), signaturePng, sample: true }));
const olFile = path.join(out, `SAMPLE-${offerLetterFileName(letter)}`);
writeFileSync(olFile, await renderOfferLetterPdf(letter, { verifyUrl: verifyUrl(letter.id), verifyLabel: verifyLabel(), signaturePng, sample: true }));
console.log(certFile);
console.log(olFile);
