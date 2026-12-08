import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createCertificate, createOfferLetter } from "../src/documents.ts";
import { projectRoot } from "../src/config.ts";
import { securityCode } from "../src/certificates/core.ts";
import { buildVerifyFile } from "../src/verify-export.ts";
import type { Registry } from "../src/registry.ts";
import { testKeys } from "./helpers.ts";

const { publicPem, signer } = testKeys();

function sampleRegistry(): Registry {
  const registry: Registry = { certificates: [], offerLetters: [] };
  const taken = () => false;
  const cert = createCertificate(
    signer,
    { name: "Test Intern", roll: "TEST0001", role: "Python Developer Intern", start: "2026-01-01", end: "2026-03-31", issued: "2026-12-08", areas: ["Python"] },
    taken,
  );
  const offer = createOfferLetter(
    signer,
    { name: "Test Intern", roll: "TEST0001", title: "", city: "", role: "Python Developer Intern", start: "2027-01-01", end: "2027-03-31", mode: "On-site", letterDate: "2026-12-08", issued: "2026-12-08" },
    taken,
  );
  registry.certificates.push({ ...cert, email: "intern@example.com" });
  registry.offerLetters.push(offer);
  return registry;
}

describe("verify export for the website", () => {
  it("keeps only what a visitor needs, with the printed security code", () => {
    const registry = sampleRegistry();
    const { file, skipped } = buildVerifyFile(registry, publicPem, "2026-12-08");
    expect(skipped).toBe(0);
    const cert = registry.certificates[0];
    const entry = file.records[cert.id];
    expect(entry).toEqual({
      kind: "certificate",
      name: "Test Intern",
      roll: "TEST0001",
      role: "Python Developer Intern",
      start: "2026-01-01",
      end: "2026-03-31",
      issued: "2026-12-08",
      code: securityCode(cert.sig),
    });
    expect(JSON.stringify(file)).not.toContain("example.com");
    expect(JSON.stringify(file)).not.toContain(cert.sig);
    expect(file.records[registry.offerLetters[0].id].kind).toBe("offer-letter");
  });

  it("marks withdrawn documents without the reason", () => {
    const registry = sampleRegistry();
    registry.certificates[0].revoked = { date: "2026-12-09", reason: "private reason" };
    const { file } = buildVerifyFile(registry, publicPem, "2026-12-09");
    expect(file.records[registry.certificates[0].id].revoked).toBe("2026-12-09");
    expect(JSON.stringify(file)).not.toContain("private reason");
  });

  it("leaves out records whose signature does not match", () => {
    const registry = sampleRegistry();
    registry.certificates[0].name = "Someone Else";
    const { file, skipped } = buildVerifyFile(registry, publicPem, "2026-12-08");
    expect(skipped).toBe(1);
    expect(file.records[registry.certificates[0].id]).toBeUndefined();
  });

  it("uses the ID pattern that api/verify.php accepts", () => {
    const php = readFileSync(path.join(projectRoot, "..", "public", "api", "verify.php"), "utf8");
    const pattern = /preg_match\('(\/.+\/)'/.exec(php)?.[1];
    expect(pattern).toBeDefined();
    const re = new RegExp(pattern!.slice(1, -1));
    const registry = sampleRegistry();
    expect(re.test(registry.certificates[0].id)).toBe(true);
    expect(re.test(registry.offerLetters[0].id)).toBe(true);
    expect(re.test("SGIT-2026-AI-7KQ4M0")).toBe(false);
  });
});
