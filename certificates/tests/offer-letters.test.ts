import { describe, expect, it } from "vitest";
import { securityCode } from "../src/certificates/core.ts";
import {
  OFFER_PAYLOAD_VERSION,
  acceptByDate,
  generateOfferLetterId,
  isOfferLetterId,
  offerLetterPayload,
  verifyOfferLetterId,
  type OfferLetterFields,
} from "../src/offer-letters/core.ts";
import { offerLetterContent } from "../src/offer-letters/content.ts";
import { offerDateErrors } from "../src/validate.ts";
import { testKeys } from "./helpers.ts";

const { publicPem, signer } = testKeys();

const fields: OfferLetterFields = {
  id: "SGIT-OL-2026-K7Q4M9",
  name: "Priya Kumari",
  roll: "TEST0001",
  title: "Ms.",
  city: "Hyderabad",
  role: "Python Developer Intern",
  start: "2026-12-15",
  end: "2027-03-14",
  mode: "On-site",
  letterDate: "2026-12-05",
  acceptBy: "2026-12-07",
  issued: "2026-12-05",
};
const record = signer.offerLetter(fields);

describe("offer letter signing", () => {
  it("uses its own payload version", () => {
    expect(OFFER_PAYLOAD_VERSION).toBe("sgit-offer-letter-v1");
    expect(JSON.parse(offerLetterPayload(fields))[0]).toBe("sgit-offer-letter-v1");
  });

  it("verifies a signed letter and reports its security code", () => {
    expect(verifyOfferLetterId(record.id, [record], publicPem)).toEqual({ state: "valid", record, code: securityCode(record.sig) });
  });

  it("detects any change to a printed field", () => {
    for (const change of [{ name: "Priya Kumar" }, { start: "2026-12-16" }, { end: "2027-06-14" }, { title: "Mr." as const }, { city: "" }, { roll: "X123" }, { mode: "Remote" as const }]) {
      expect(verifyOfferLetterId(record.id, [{ ...record, ...change }], publicPem).state).toBe("tampered");
    }
  });

  it("reports revoked and missing letters", () => {
    expect(verifyOfferLetterId(record.id, [{ ...record, revoked: { date: "2026-12-06", reason: "x" } }], publicPem).state).toBe("revoked");
    expect(verifyOfferLetterId(record.id, [], publicPem).state).toBe("not-found");
  });

  it("uses an ID format distinct from certificates", () => {
    const id = generateOfferLetterId("2026", () => false);
    expect(id).toMatch(/^SGIT-OL-2026-[23456789ABCDEFGHJKMNPQRSTVWXYZ]{6}$/);
    expect(isOfferLetterId(" sgit-ol-2026-k7q4m9 ")).toBe(true);
    expect(isOfferLetterId("SGIT-2026-AI-7KQ4M9")).toBe(false);
  });
});

describe("offer letter dates", () => {
  const today = "2026-12-05";
  it("expires 2 days after the letter date", () => {
    expect(acceptByDate("2026-12-05")).toBe("2026-12-07");
    expect(acceptByDate("2026-12-30")).toBe("2027-01-01");
  });

  it("refuses future letter dates and joining before the letter", () => {
    expect(offerDateErrors("2026-12-15", "2027-03-14", "2026-12-05", today, { flexible: false })).toEqual([]);
    expect(offerDateErrors("2026-12-15", "2027-03-14", "2026-12-06", today, { flexible: false })).toContain("Letter date cannot be in the future.");
    expect(offerDateErrors("2026-12-01", "2027-02-28", "2026-12-05", today, { flexible: false })).toContain("Joining date is before the letter date.");
    expect(offerDateErrors("2028-01-03", "2028-04-02", "2026-12-05", today, { flexible: false })[0]).toMatch(/more than 12 months/);
  });
});

describe("offer letter wording", () => {
  it("states the length from the dates and prints the roll number", () => {
    const c = offerLetterContent(fields);
    expect(JSON.stringify(c.body)).toContain("three (3) months");
    expect(c.addressee).toEqual(["Ms. PRIYA KUMARI,", "Roll No. TEST0001", "Hyderabad."]);
    expect(c.annexure1).toContainEqual(["Internship Duration", "3 Months"]);
    expect(c.annexure1).toContainEqual(["Roll No.", "TEST0001"]);
    const short = offerLetterContent({ ...fields, start: "2025-05-20", end: "2025-06-30", roll: "", title: "", city: "" });
    expect(JSON.stringify(short.body)).toContain("six (6) weeks");
    expect(short.addressee).toEqual(["PRIYA KUMARI,"]);
    expect(short.annexure1.map(([k]) => k)).not.toContain("Roll No.");
  });
});
