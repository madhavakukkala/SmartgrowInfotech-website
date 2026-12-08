/**
 * Certificate signing primitives. Each record is signed with Smart Grow
 * Infotech's Ed25519 private key (kept in ~/.sgit-certificates, never in this
 * project). Anyone can verify with the public key alone.
 *
 * Kept free of path aliases and non-erasable TypeScript so Node runs it directly.
 */
import { createHash, createPublicKey, randomInt, verify } from "node:crypto";
import { COMPANY } from "../company.ts";

export interface CertificateFields {
  /** e.g. SGIT-2026-PY-7KQ4M9 */
  id: string;
  name: string;
  /** College roll number; "" when not given. */
  roll: string;
  role: string;
  /** ISO dates, YYYY-MM-DD */
  start: string;
  end: string;
  issued: string;
  areas: string[];
}

export interface CertificateRecord extends CertificateFields {
  /** Ed25519 signature over canonicalPayload(), base64url */
  sig: string;
  /** Set when a certificate is withdrawn. Not part of the signature. */
  revoked?: { date: string; reason: string };
}

/** New version string, so SGIT signatures can never be confused with any other issuer's. */
export const PAYLOAD_VERSION = "sgit-certificate-v1";

/** Random part uses Crockford-style base32 without 0/1/I/L/O/U to avoid misreading. */
export const ID_ALPHABET = "23456789ABCDEFGHJKMNPQRSTVWXYZ";
export const ID_PATTERN = new RegExp(`^${COMPANY.prefix}-\\d{4}-[A-Z]{2,4}-[2-9A-HJKMNP-TV-Z]{6}$`);
export const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Tolerates lowercase, spaces and look-alike dashes typed by a visitor. */
export function normaliseId(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[‐-―−_]/g, "-")
    .replace(/\s+/g, "");
}

export function isValidIdFormat(id: string): boolean {
  return ID_PATTERN.test(id);
}

/** Deterministic byte string that the signature covers. Field order is fixed. */
export function canonicalPayload(f: CertificateFields): string {
  return JSON.stringify([PAYLOAD_VERSION, f.id, f.name, f.roll, f.role, f.start, f.end, f.issued, f.areas]);
}

/** Short human-checkable code printed on documents, derived from the signature. */
export function securityCode(sig: string): string {
  const digest = createHash("sha256").update(sig).digest();
  let code = "";
  for (let i = 0; i < 8; i++) code += ID_ALPHABET[digest[i] % ID_ALPHABET.length];
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

export function verifyRecord(record: CertificateRecord, publicKeyPem: string): boolean {
  try {
    return verify(null, Buffer.from(canonicalPayload(record), "utf8"), createPublicKey(publicKeyPem), Buffer.from(record.sig, "base64url"));
  } catch {
    return false;
  }
}

export type VerificationResult =
  | { state: "valid"; record: CertificateRecord; code: string }
  | { state: "revoked"; record: CertificateRecord; code: string }
  | { state: "tampered"; id: string }
  | { state: "not-found"; id: string }
  | { state: "invalid-format"; id: string };

export function verifyCertificateId(rawId: string, registry: readonly CertificateRecord[], publicKeyPem: string): VerificationResult {
  const id = normaliseId(rawId);
  if (!isValidIdFormat(id)) return { state: "invalid-format", id };
  const record = registry.find((r) => r.id === id);
  if (!record) return { state: "not-found", id };
  if (!verifyRecord(record, publicKeyPem)) return { state: "tampered", id };
  const code = securityCode(record.sig);
  return record.revoked ? { state: "revoked", record, code } : { state: "valid", record, code };
}

export function randomPart(): string {
  let rand = "";
  for (let i = 0; i < 6; i++) rand += ID_ALPHABET[randomInt(ID_ALPHABET.length)];
  return rand;
}

/** New random certificate ID, e.g. SGIT-2026-PY-7KQ4M9. `taken` guards against collisions. */
export function generateCertificateId(year: string, roleCode: string, taken: (id: string) => boolean): string {
  for (;;) {
    const id = `${COMPANY.prefix}-${year}-${roleCode}-${randomPart()}`;
    if (!taken(id)) return id;
  }
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** 2026-10-01 -> "1 October 2026" */
export function formatCertificateDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

export function isRealDate(value: unknown): value is string {
  if (typeof value !== "string" || !ISO_DATE.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}
