/**
 * Builds the file the public website uses to verify a document by its ID.
 *
 * Only what a visitor needs to check a document goes in: no email, no
 * revocation reason, no signature. Records whose signature does not verify
 * are left out, so a changed registry can never publish a false record.
 *
 * The file holds personal data. It is uploaded to the web host OUTSIDE
 * public_html and is served one record at a time by api/verify.php.
 */
import { securityCode, verifyRecord } from "./certificates/core.ts";
import { verifyOfferLetterRecord } from "./offer-letters/core.ts";
import type { Registry } from "./registry.ts";

export interface VerifyEntry {
  kind: "certificate" | "offer-letter";
  name: string;
  roll: string;
  role: string;
  /** YYYY-MM-DD */
  start: string;
  end: string;
  issued: string;
  /** Security code printed on the document. */
  code: string;
  /** YYYY-MM-DD, only when the document was withdrawn. */
  revoked?: string;
}

export interface VerifyFile {
  version: 1;
  generated: string;
  records: Record<string, VerifyEntry>;
}

export function buildVerifyFile(registry: Registry, publicKeyPem: string, generated: string): { file: VerifyFile; skipped: number } {
  const records: Record<string, VerifyEntry> = {};
  let skipped = 0;
  for (const r of registry.certificates) {
    if (!verifyRecord(r, publicKeyPem)) {
      skipped++;
      continue;
    }
    records[r.id] = {
      kind: "certificate",
      name: r.name,
      roll: r.roll,
      role: r.role,
      start: r.start,
      end: r.end,
      issued: r.issued,
      code: securityCode(r.sig),
      ...(r.revoked ? { revoked: r.revoked.date } : {}),
    };
  }
  for (const r of registry.offerLetters) {
    if (!verifyOfferLetterRecord(r, publicKeyPem)) {
      skipped++;
      continue;
    }
    records[r.id] = {
      kind: "offer-letter",
      name: r.name,
      roll: r.roll,
      role: r.role,
      start: r.start,
      end: r.end,
      issued: r.letterDate,
      code: securityCode(r.sig),
      ...(r.revoked ? { revoked: r.revoked.date } : {}),
    };
  }
  return { file: { version: 1, generated, records }, skipped };
}
