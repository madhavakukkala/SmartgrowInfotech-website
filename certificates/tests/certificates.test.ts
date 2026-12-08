import { generateKeyPairSync, sign } from "node:crypto";
import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { paths } from "../src/config.ts";
import { CERTIFICATE_PUBLIC_KEY } from "../src/content/public-key.ts";
import {
  PAYLOAD_VERSION,
  canonicalPayload,
  generateCertificateId,
  isValidIdFormat,
  normaliseId,
  securityCode,
  verifyCertificateId,
  verifyRecord,
  type CertificateFields,
  type CertificateRecord,
} from "../src/certificates/core.ts";
import { verifyOfferLetterRecord } from "../src/offer-letters/core.ts";
import { readRegistry } from "../src/registry.ts";
import { testKeys } from "./helpers.ts";

const { publicPem, privateKey } = testKeys();

const fields: CertificateFields = {
  id: "SGIT-2026-AI-7KQ4M9",
  name: "Test Intern",
  roll: "TEST0001",
  role: "AI Engineer Intern",
  start: "2026-06-01",
  end: "2026-08-31",
  issued: "2026-12-04",
  areas: ["Prompt engineering", "Data preprocessing"],
};
const signed = (f: CertificateFields): CertificateRecord => ({ ...f, sig: sign(null, Buffer.from(canonicalPayload(f)), privateKey).toString("base64url") });
const record = signed(fields);

describe("certificate IDs", () => {
  it("accepts the issued format and rejects look-alikes", () => {
    expect(isValidIdFormat("SGIT-2026-AI-7KQ4M9")).toBe(true);
    expect(isValidIdFormat("SGIT-2026-CLD-ABCDEF")).toBe(true);
    expect(isValidIdFormat("SGIT-2026-AIPE-ABCDEF")).toBe(true);
    expect(isValidIdFormat("SGIT/INT/2026/AI/001")).toBe(false);
    expect(isValidIdFormat("SGIT-2026-AI-7KQ4M0")).toBe(false); // 0 is not in the alphabet
    expect(isValidIdFormat("SGIT-2026-AI-7KQ4M9X")).toBe(false);
    expect(isValidIdFormat("ABC-2026-AI-7KQ4M9")).toBe(false);
  });

  it("generates random IDs in the format, avoiding taken ones", () => {
    const taken = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const id = generateCertificateId("2026", "PY", (x) => taken.has(x));
      expect(id).toMatch(/^SGIT-2026-PY-[23456789ABCDEFGHJKMNPQRSTVWXYZ]{6}$/);
      expect(taken.has(id)).toBe(false);
      taken.add(id);
    }
  });

  it("normalises what visitors type", () => {
    expect(normaliseId("  sgit–2026–ai–7kq4m9 ")).toBe("SGIT-2026-AI-7KQ4M9");
  });
});

describe("signatures", () => {
  it("uses the SGIT payload version", () => {
    expect(PAYLOAD_VERSION).toBe("sgit-certificate-v1");
    expect(JSON.parse(canonicalPayload(fields))[0]).toBe("sgit-certificate-v1");
  });

  it("verifies an untouched record", () => {
    expect(verifyRecord(record, publicPem)).toBe(true);
  });

  it.each([
    ["name", { name: "Someone Else" }],
    ["roll number", { roll: "TEST0002" }],
    ["role", { role: "Machine Learning Intern" }],
    ["dates", { end: "2026-09-30" }],
    ["work areas", { areas: ["Invented work"] }],
    ["id", { id: "SGIT-2026-AI-7KQ4MA" }],
  ])("rejects a record whose %s was edited", (_label, change) => {
    expect(verifyRecord({ ...record, ...change }, publicPem)).toBe(false);
  });

  it("rejects a record signed with a different key", () => {
    const other = generateKeyPairSync("ed25519");
    const forged = { ...fields, sig: sign(null, Buffer.from(canonicalPayload(fields)), other.privateKey).toString("base64url") };
    expect(verifyRecord(forged, publicPem)).toBe(false);
  });

  it("rejects garbage signatures without throwing", () => {
    expect(verifyRecord({ ...record, sig: "not-a-signature" }, publicPem)).toBe(false);
  });

  it("derives a stable XXXX-XXXX security code", () => {
    expect(securityCode(record.sig)).toMatch(/^[2-9A-HJKMNP-TV-Z]{4}-[2-9A-HJKMNP-TV-Z]{4}$/);
    expect(securityCode(record.sig)).toBe(securityCode(record.sig));
  });
});

describe("verifyCertificateId", () => {
  const revoked: CertificateRecord = { ...signed({ ...fields, id: "SGIT-2026-ML-ABCDEF" }), revoked: { date: "2026-12-10", reason: "Issued in error" } };
  const tampered: CertificateRecord = { ...signed({ ...fields, id: "SGIT-2026-PY-HJKMNP" }), name: "Changed" };
  const list = [record, revoked, tampered];

  it.each([
    ["sgit-2026-ai-7kq4m9", "valid"],
    ["SGIT-2026-ML-ABCDEF", "revoked"],
    ["SGIT-2026-PY-HJKMNP", "tampered"],
    ["SGIT-2026-AI-ZZZZZZ", "not-found"],
    ["hello", "invalid-format"],
  ])("%s is %s", (id, state) => {
    expect(verifyCertificateId(id, list, publicPem).state).toBe(state);
  });
});

describe("company registry", () => {
  it.runIf(existsSync(paths.registry))("holds only records signed with the company key, with unique IDs", () => {
    const registry = readRegistry(paths.registry);
    const ids = [...registry.certificates, ...registry.offerLetters].map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const r of registry.certificates) {
      expect(isValidIdFormat(r.id), r.id).toBe(true);
      expect(verifyRecord(r, CERTIFICATE_PUBLIC_KEY), r.id).toBe(true);
    }
    for (const r of registry.offerLetters) expect(verifyOfferLetterRecord(r, CERTIFICATE_PUBLIC_KEY), r.id).toBe(true);
  });
});
