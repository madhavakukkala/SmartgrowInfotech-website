import { describe, expect, it } from "vitest";
import { durationOf, durationText, internshipEnd, letterDate, numberWords, readableDate } from "../src/certificates/dates.ts";
import { certificateRoles, draftAreas, findRole, roleCode, roleFamilies } from "../src/certificates/roles.ts";
import { checkName, dateErrors, properCase } from "../src/validate.ts";

describe("internship end date", () => {
  it.each([
    ["2026-06-01", 3, "2026-08-31"],
    ["2026-06-15", 3, "2026-09-14"],
    ["2026-01-01", 6, "2026-06-30"],
    ["2026-08-31", 6, "2027-02-28"],
    ["2027-08-31", 6, "2028-02-29"],
    ["2026-01-31", 1, "2026-02-28"],
  ])("%s + %i months ends %s", (start, months, end) => {
    expect(internshipEnd(start, months)).toBe(end);
  });

  it("recognises 3 and 6 month internships only", () => {
    expect(durationOf("2026-06-01", "2026-08-31")).toBe(3);
    expect(durationOf("2026-06-01", "2026-11-30")).toBe(6);
    expect(durationOf("2026-06-01", "2026-09-01")).toBe(null);
  });
});

describe("duration in words", () => {
  it("uses months, then weeks, then days", () => {
    expect(durationText("2026-06-01", "2026-08-31").long).toBe("three (3) months");
    expect(durationText("2026-06-01", "2026-08-31").adjective).toBe("three-month");
    expect(durationText("2025-05-20", "2025-06-30").long).toBe("six (6) weeks");
    expect(durationText("2024-05-19", "2024-06-01").short).toBe("2 Weeks");
    expect(durationText("2026-04-27", "2026-06-29").long).toBe("sixty-four (64) days");
    expect(durationText("2026-06-01", "2026-06-01").long).toBe("one (1) day");
  });

  it("writes numbers", () => {
    expect(numberWords(42)).toBe("forty-two");
    expect(numberWords(20)).toBe("twenty");
    expect(numberWords(105)).toBe("one hundred and five");
  });

  it("formats dates", () => {
    expect(readableDate("2026-10-01")).toBe("1 October 2026");
    expect(letterDate("2026-09-08")).toBe("08TH SEPTEMBER 2026");
    expect(letterDate("2026-09-22")).toBe("22ND SEPTEMBER 2026");
    expect(letterDate("2026-09-11")).toBe("11TH SEPTEMBER 2026");
  });
});

describe("date rules", () => {
  it("single issue: only 3 or 6 months", () => {
    expect(dateErrors("2026-06-01", "2026-08-31", { flexible: false })).toEqual([]);
    expect(dateErrors("2025-05-20", "2025-06-30", { flexible: false })).toEqual(["Internship must be 3 or 6 months."]);
  });

  it("bulk: any range up to 6 months", () => {
    expect(dateErrors("2025-05-20", "2025-06-30", { flexible: true })).toEqual([]);
    expect(dateErrors("2022-05-14", "2023-05-27", { flexible: true })[0]).toMatch(/longer than 6 months/);
    expect(dateErrors("2025-06-30", "2025-05-20", { flexible: true })[0]).toMatch(/before the start/);
    expect(dateErrors("2019-05-01", "2019-06-01", { flexible: true })[0]).toMatch(/established/);
  });
});

describe("roles", () => {
  it("has unique titles and codes of 2–4 capital letters", () => {
    const codes = certificateRoles.map((r) => r.code);
    expect(new Set(codes).size).toBe(codes.length);
    expect(new Set(certificateRoles.map((r) => r.title.toLowerCase())).size).toBe(certificateRoles.length);
    for (const c of codes) expect(c).toMatch(/^[A-Z]{2,4}$/);
    expect(codes).not.toContain("INT");
  });

  it("gives every role a family with 6 work areas", () => {
    const keys = new Set(roleFamilies.map((f) => f.key));
    for (const r of certificateRoles) {
      expect(keys.has(r.family), r.title).toBe(true);
      expect(draftAreas(r.title)).toHaveLength(6);
    }
  });

  it("keeps the original five roles and codes", () => {
    expect(roleCode("Python Developer Intern")).toBe("PY");
    expect(roleCode("AI Engineer Intern")).toBe("AI");
    expect(roleCode("Machine Learning Intern")).toBe("ML");
    expect(roleCode("Cloud & DevOps Intern")).toBe("CLD");
    expect(roleCode("Data Analyst Intern")).toBe("DA");
  });

  it("finds sheet topics despite case, spaces and a trailing full stop", () => {
    expect(findRole("python Application Developer Intern")?.title).toBe("Python Application Developer Intern");
    expect(findRole("Generative AI / LLM Application Intern.")?.code).toBe("GLA");
    expect(findRole("  kubernetes   intern ")?.code).toBe("KUB");
    expect(findRole("Astronaut Intern")).toBeUndefined();
  });
});

describe("names", () => {
  it("keeps names as written but suggests capitals", () => {
    expect(checkName("PERI RAVI TEJA")).toEqual({ suggestion: "Peri Ravi Teja" });
    expect(checkName("A. ravi")).toEqual({ suggestion: "A. Ravi" });
    expect(checkName("Ananya Rao")).toEqual({});
    expect(checkName("Ananya Rao 2").error).toMatch(/odd characters/);
    expect(checkName("").error).toMatch(/empty/);
    expect(properCase("K.SAI D'SOUZA-RAO")).toBe("K.Sai D'Souza-Rao");
  });
});
