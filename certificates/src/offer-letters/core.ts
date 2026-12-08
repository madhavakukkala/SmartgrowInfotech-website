/**
 * Offer letters. Like certificates, every printed field is signed with the
 * company's Ed25519 key, so a letter can be proven genuine and unaltered.
 */
import { createPublicKey, verify } from "node:crypto";
import { COMPANY } from "../company.ts";
import { normaliseId, randomPart, securityCode } from "../certificates/core.ts";
import { addDays } from "../certificates/dates.ts";

export const TITLES = ["Mr.", "Ms.", ""] as const;
export type Title = (typeof TITLES)[number];

export const WORK_MODES = ["On-site", "Hybrid", "Remote"] as const;
export type WorkMode = (typeof WORK_MODES)[number];

export interface OfferLetterFields {
  /** e.g. SGIT-OL-2026-7KQ4M9 */
  id: string;
  /** Name as entered; the letter prints it in capitals. */
  name: string;
  /** College roll number; "" when not given. */
  roll: string;
  /** "Mr.", "Ms." or "" (no title). */
  title: Title;
  /** The intern's city, printed under the name; may be empty. */
  city: string;
  role: string;
  /** ISO dates, YYYY-MM-DD. start = date of joining. The letter states the length worked out from start and end. */
  start: string;
  end: string;
  mode: WorkMode;
  /** Date printed on the letter. */
  letterDate: string;
  /** The offer expires this day (letter date + ACCEPT_DAYS). */
  acceptBy: string;
  /** Date the letter was actually created and signed. */
  issued: string;
}

export interface OfferLetterRecord extends OfferLetterFields {
  /** Ed25519 signature over offerLetterPayload(), base64url */
  sig: string;
  /** Set when a letter is withdrawn. Not part of the signature. */
  revoked?: { date: string; reason: string };
}

export const OFFER_PAYLOAD_VERSION = "sgit-offer-letter-v1";
export const OFFER_ID_PATTERN = new RegExp(`^${COMPANY.prefix}-OL-\\d{4}-[2-9A-HJKMNP-TV-Z]{6}$`);

/** "This offer will expire 2 days from the date of this letter." */
export const ACCEPT_DAYS = 2;
/** Offers are made at most this many months before the internship starts. */
export const MAX_MONTHS_AHEAD = 12;

export function isOfferLetterId(raw: string): boolean {
  return OFFER_ID_PATTERN.test(normaliseId(raw));
}

/** Deterministic byte string that the signature covers. Field order is fixed. */
export function offerLetterPayload(f: OfferLetterFields): string {
  return JSON.stringify([
    OFFER_PAYLOAD_VERSION,
    f.id,
    f.name,
    f.roll,
    f.title,
    f.city,
    f.role,
    f.start,
    f.end,
    f.mode,
    f.letterDate,
    f.acceptBy,
    f.issued,
  ]);
}

export function verifyOfferLetterRecord(record: OfferLetterRecord, publicKeyPem: string): boolean {
  try {
    return verify(null, Buffer.from(offerLetterPayload(record), "utf8"), createPublicKey(publicKeyPem), Buffer.from(record.sig, "base64url"));
  } catch {
    return false;
  }
}

export type OfferVerification =
  | { state: "valid"; record: OfferLetterRecord; code: string }
  | { state: "revoked"; record: OfferLetterRecord; code: string }
  | { state: "tampered"; id: string }
  | { state: "not-found"; id: string }
  | { state: "invalid-format"; id: string };

export function verifyOfferLetterId(rawId: string, registry: readonly OfferLetterRecord[], publicKeyPem: string): OfferVerification {
  const id = normaliseId(rawId);
  if (!OFFER_ID_PATTERN.test(id)) return { state: "invalid-format", id };
  const record = registry.find((r) => r.id === id);
  if (!record) return { state: "not-found", id };
  if (!verifyOfferLetterRecord(record, publicKeyPem)) return { state: "tampered", id };
  const code = securityCode(record.sig);
  return record.revoked ? { state: "revoked", record, code } : { state: "valid", record, code };
}

/** New random offer letter ID, e.g. SGIT-OL-2026-7KQ4M9. `taken` guards against collisions. */
export function generateOfferLetterId(year: string, taken: (id: string) => boolean): string {
  for (;;) {
    const id = `${COMPANY.prefix}-OL-${year}-${randomPart()}`;
    if (!taken(id)) return id;
  }
}

export function acceptByDate(letterDate: string): string {
  return addDays(letterDate, ACCEPT_DAYS);
}
