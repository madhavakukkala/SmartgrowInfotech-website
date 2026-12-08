/**
 * The registry: every issued certificate and offer letter, signed, in one JSON
 * file (data/registry.json, git-ignored: it holds personal data).
 *
 * Writes are atomic (temp file + rename), so a crash never leaves a half
 * written registry.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { CertificateRecord } from "./certificates/core.ts";
import type { OfferLetterRecord } from "./offer-letters/core.ts";

/** Email is kept next to the record for "Send mail" only. It is not signed or printed. */
export type StoredCertificate = CertificateRecord & { email?: string };
export type StoredOfferLetter = OfferLetterRecord & { email?: string };

export interface Registry {
  certificates: StoredCertificate[];
  offerLetters: StoredOfferLetter[];
}

export function readRegistry(file: string): Registry {
  if (!existsSync(file)) return { certificates: [], offerLetters: [] };
  const data = JSON.parse(readFileSync(file, "utf8")) as Partial<Registry>;
  if (!Array.isArray(data.certificates) || !Array.isArray(data.offerLetters)) throw new Error(`${file} is not a valid registry`);
  return { certificates: data.certificates, offerLetters: data.offerLetters };
}

export function writeRegistry(file: string, registry: Registry): void {
  mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(registry, null, 2)}\n`);
  renameSync(tmp, file);
}

export function idTaken(registry: Registry): (id: string) => boolean {
  return (id) => registry.certificates.some((r) => r.id === id) || registry.offerLetters.some((r) => r.id === id);
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** A live (not revoked) certificate for the same person, role and dates. */
export function findIssuedCertificate(
  registry: Registry,
  f: { name: string; roll: string; role: string; start: string; end: string },
): StoredCertificate | undefined {
  return registry.certificates.find(
    (r) => !r.revoked && same(r.name, f.name) && same(r.roll ?? "", f.roll) && r.role === f.role && r.start === f.start && r.end === f.end,
  );
}

/** A live offer letter for the same person, role and start date. */
export function findIssuedOfferLetter(
  registry: Registry,
  f: { name: string; roll: string; role: string; start: string },
): StoredOfferLetter | undefined {
  return registry.offerLetters.find((r) => !r.revoked && same(r.name, f.name) && same(r.roll ?? "", f.roll) && r.role === f.role && r.start === f.start);
}

export function findAny(registry: Registry, id: string): { kind: "certificate"; record: StoredCertificate } | { kind: "offer-letter"; record: StoredOfferLetter } | undefined {
  const c = registry.certificates.find((r) => r.id === id);
  if (c) return { kind: "certificate", record: c };
  const o = registry.offerLetters.find((r) => r.id === id);
  if (o) return { kind: "offer-letter", record: o };
  return undefined;
}
