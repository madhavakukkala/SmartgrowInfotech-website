/**
 * Creating documents: give each a random ID, sign it, and render its PDF.
 * Used by the local website and by bulk upload.
 */
import { readFileSync } from "node:fs";
import { COMPANY, verifyLabel, verifyUrl } from "./company.ts";
import { paths } from "./config.ts";
import { generateCertificateId, type CertificateFields, type CertificateRecord } from "./certificates/core.ts";
import { renderCertificatePdf } from "./certificates/pdf.ts";
import { roleCode } from "./certificates/roles.ts";
import { acceptByDate, generateOfferLetterId, type OfferLetterFields, type OfferLetterRecord } from "./offer-letters/core.ts";
import { renderOfferLetterPdf } from "./offer-letters/pdf.ts";
import type { Signer } from "./signer.ts";

export type NewCertificate = Omit<CertificateFields, "id">;
export type NewOfferLetter = Omit<OfferLetterFields, "id" | "acceptBy">;

export function createCertificate(signer: Signer, f: NewCertificate, taken: (id: string) => boolean): CertificateRecord {
  const id = generateCertificateId(f.issued.slice(0, 4), roleCode(f.role), taken);
  return signer.certificate({ id, name: f.name, roll: f.roll, role: f.role, start: f.start, end: f.end, issued: f.issued, areas: f.areas });
}

export function createOfferLetter(signer: Signer, f: NewOfferLetter, taken: (id: string) => boolean): OfferLetterRecord {
  const id = generateOfferLetterId(f.issued.slice(0, 4), taken);
  return signer.offerLetter({
    id,
    name: f.name,
    roll: f.roll,
    title: f.title,
    city: f.city,
    role: f.role,
    start: f.start,
    end: f.end,
    mode: f.mode,
    letterDate: f.letterDate,
    acceptBy: acceptByDate(f.letterDate),
    issued: f.issued,
  });
}

let signaturePng: Uint8Array | null = null;
function signature(): Uint8Array {
  signaturePng ??= new Uint8Array(readFileSync(paths.signature));
  return signaturePng;
}

/** `signaturePng` defaults to the signature in ~/.sgit-certificates. */
export function certificatePdf(record: CertificateRecord, signaturePng: Uint8Array = signature()): Promise<Uint8Array> {
  return renderCertificatePdf(record, { verifyUrl: verifyUrl(record.id), verifyLabel: verifyLabel(), signaturePng });
}

export function offerLetterPdf(record: OfferLetterRecord, signaturePng: Uint8Array = signature()): Promise<Uint8Array> {
  return renderOfferLetterPdf(record, { verifyUrl: verifyUrl(record.id), verifyLabel: verifyLabel(), signaturePng });
}

/** Plain-text email for "Send mail": paste into webmail and attach the PDF. */
export function mailFor(kind: "certificate" | "offer-letter", r: { name: string; role: string; id: string }) {
  const subject =
    kind === "certificate" ? `Internship Completion Certificate – ${r.role} – ${COMPANY.short}` : `Internship Offer Letter – ${r.role} – ${COMPANY.short}`;
  const what = kind === "certificate" ? "your Internship Completion Certificate" : "your Internship Offer Letter";
  const text = [
    `Dear ${r.name},`,
    "",
    `Please find attached ${what} for the role of ${r.role} at ${COMPANY.name}.`,
    "",
    `Document ID: ${r.id}`,
    `You can check that it is genuine at ${verifyUrl(r.id)}`,
    "",
    "Warm regards,",
    `HR Team, ${COMPANY.short}`,
    `${COMPANY.hrEmail} | ${COMPANY.phone}`,
  ].join("\n");
  return { subject, text };
}
