import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import ExcelJS from "exceljs";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { checkRows, parseDate, parseRange, type CheckedRow } from "../src/bulk/check.ts";
import { readBulkWorkbook } from "../src/bulk/read.ts";
import { createDocuments, newRunFolder } from "../src/bulk/run.ts";
import { verifyRecord } from "../src/certificates/core.ts";
import { verifyOfferLetterRecord } from "../src/offer-letters/core.ts";
import { readRegistry, writeRegistry, type Registry } from "../src/registry.ts";
import { TINY_PNG, tempDir, testKeys } from "./helpers.ts";

const TODAY = "2026-12-07";
const empty = (): Registry => ({ certificates: [], offerLetters: [] });

async function toBytes(wb: ExcelJS.Workbook): Promise<Uint8Array> {
  return new Uint8Array(await wb.xlsx.writeBuffer());
}

/** A college-style sheet: title rows, then Batch | Roll | Name | Topic | Duration, with merged batch cells. */
async function collegeSheet(): Promise<Uint8Array> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("2025-26 A SEC");
  ws.getCell("A1").value = "INTERNSHIPS";
  ws.getCell("A2").value = "III B.Tech Section A";
  ws.getRow(4).values = ["Batch No.", "Roll No.", "Name of the Student", "TOPIC", "Duration"];
  ws.getRow(5).values = ["A1", "22K91A0001", "RAVI KUMAR", "NLP Developer Intern", "20-05-2025 to 30-06-2025"];
  ws.getRow(6).values = [null, "22K91A0002", "Sita Devi"];
  ws.getRow(7).values = [null, "22K91A0003", "Arjun Rao"];
  ws.mergeCells("A5:A7");
  ws.mergeCells("D5:D6"); // merge covers only part of the batch: row 7 still gets the topic
  ws.mergeCells("E5:E6");
  // blank row, then a batch whose topic is written on its second row
  ws.getRow(9).values = ["A2", "22K91A0004", "Meena Iyer"];
  ws.getRow(10).values = [null, "22K91A0005", "John Paul", "Kubernetes Intern", "27-04-2026to 29-06-2026"];
  ws.mergeCells("A9:A10");
  const old = wb.addWorksheet("2022-2023");
  old.getRow(1).values = ["Batch No", "Roll No.", "Name of Student", "Topic", "Duration"];
  old.getRow(2).values = ["Batch 1", "20K91A0001", "k. sravan", "AI Prompt Engineering Intern", "14-05-2022to 27-05-2023"];
  return toBytes(wb);
}

/** The SGIT template layout, with one value per row (no batches). */
async function templateSheet(rows: ExcelJS.CellValue[][]): Promise<Uint8Array> {
  const wb = new ExcelJS.Workbook();
  wb.addWorksheet("Instructions").getCell("A1").value = "How to fill";
  const ws = wb.addWorksheet("Interns");
  ws.getRow(1).values = ["S.No", "Roll No.", "Full name *", "Email", "Role / Topic *", "Duration *", "Start date", "Documents *", "Title", "City", "Work mode", "Areas of work", "Letter date"];
  rows.forEach((r, i) => (ws.getRow(i + 2).values = [i + 1, ...r]));
  wb.addWorksheet("Lists").getCell("A1").value = "Role";
  return toBytes(wb);
}

const byRef = (rows: CheckedRow[], ref: string) => rows.find((r) => r.ref === ref)!;

describe("reading Excel dates", () => {
  it("accepts DD-MM-YYYY text, ISO and ranges", () => {
    expect(parseDate("01-06-2026")).toBe("2026-06-01");
    expect(parseDate("1/6/2026")).toBe("2026-06-01");
    expect(parseDate("31-02-2026")).toBe("");
    expect(parseDate("2026-06-01")).toBe("2026-06-01");
    expect(parseRange("19-05-2024 to 01-06-2024")).toEqual(["2024-05-19", "2024-06-01"]);
    expect(parseRange("14-05-2022to 27-05-2022")).toEqual(["2022-05-14", "2022-05-27"]);
    expect(parseRange("20-05-2025 – 30-06-2025")).toEqual(["2025-05-20", "2025-06-30"]);
  });

  it("accepts real Excel dates", async () => {
    const bytes = await templateSheet([["", "Ananya Rao", "", "Python Developer Intern", 3, new Date(Date.UTC(2026, 5, 1)), "Certificate"]]);
    const { rows } = await readBulkWorkbook(bytes);
    expect(rows[0].start).toBe("2026-06-01");
    const checked = checkRows(rows, {}, empty(), TODAY).rows[0];
    expect(checked.status).toBe("ok");
    expect(checked.end).toBe("2026-08-31");
  });
});

describe("college sheets", () => {
  it("finds the header, skips title rows and gives every student the batch's topic and dates", async () => {
    const { rows } = await readBulkWorkbook(await collegeSheet());
    expect(rows).toHaveLength(6);
    const a = rows.filter((r) => r.batch === "A1");
    expect(a).toHaveLength(3);
    for (const r of a) {
      expect(r.role).toBe("NLP Developer Intern");
      expect(r.duration).toBe("20-05-2025 to 30-06-2025");
    }
    const b = rows.filter((r) => r.batch === "A2");
    expect(b.map((r) => r.role)).toEqual(["Kubernetes Intern", "Kubernetes Intern"]);
  });

  it("ignores empty rows inside merged Topic cells when there is no Batch column", async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("2023-24 A SEC");
    ws.getRow(1).values = ["Sl. No", "Roll No.", "Name of the Student", "Topic", "Duration"];
    ws.getRow(2).values = ["A1", "21K91A0001", "Ravi Kumar", "Video Processing Intern", "19-05-2024 to 01-06-2024"];
    ws.getRow(3).values = ["", "21K91A0002", "Sita Devi"];
    ws.mergeCells("D2:D4"); // batch of 2 inside a 3-row merge
    ws.mergeCells("E2:E4");
    const { rows } = await readBulkWorkbook(await toBytes(wb));
    expect(rows.map((r) => [r.row, r.role])).toEqual([
      [2, "Video Processing Intern"],
      [3, "Video Processing Intern"],
    ]);
  });

  it("checks rows with exact date ranges, keeps capitals and flags impossible ranges", async () => {
    const { rows } = await readBulkWorkbook(await collegeSheet());
    const s = checkRows(rows, { docs: "certificate" }, empty(), TODAY);
    const ravi = byRef(s.rows, "2025-26 A SEC!5");
    expect(ravi.status).toBe("ok");
    expect([ravi.start, ravi.end, ravi.roll]).toEqual(["2025-05-20", "2025-06-30", "22K91A0001"]);
    expect(ravi.name).toBe("RAVI KUMAR"); // never changed
    expect(ravi.notes[0]).toContain('"Ravi Kumar"');
    expect(ravi.areas).toHaveLength(6);
    expect(byRef(s.rows, "2025-26 A SEC!10").end).toBe("2026-06-29");
    const old = byRef(s.rows, "2022-2023!2");
    expect(old.status).toBe("problem");
    expect(old.problems.join(" ")).toMatch(/longer than 6 months/);
    expect(s.certificates).toBe(5);
    expect(s.problemRows).toBe(1);
  });
});

describe("checking rows", () => {
  it("collects every problem before stopping", async () => {
    const bytes = await templateSheet([
      ["", "", "", "Python Developer Intern", 3, "01-06-2026", "Certificate"], // name empty
      ["", "Ravi Kumar", "", "Astronaut Intern", 3, "01-06-2026", "Certificate"], // unknown role
      ["", "Ravi Kumar", "", "Python Developer Intern", 4, "01-06-2026", "Certificate"], // duration not allowed
      ["", "Ravi Kumar", "", "Python Developer Intern", 3, "31-02-2026", "Certificate"], // bad date
      ["", "Ravi Kumar", "", "Python Developer Intern", 3, "01-11-2026", "Certificate"], // not ended
      ["", "Ananya Rao", "", "Python Developer Intern", 3, "01-06-2026", "Certificate"],
      ["", "ananya rao", "", "Python Developer Intern", 3, "01-06-2026", "Certificate"], // duplicate
      ["", "Ravi K2", "bad-email", "Python Developer Intern", 3, "01-06-2026", "Both", "Dr."], // odd name, email, title
      ["", "Sita Devi", "", "", "", "", ""], // role, start and duration empty, no defaults
    ]);
    const { rows } = await readBulkWorkbook(bytes);
    const s = checkRows(rows, {}, empty(), TODAY);
    const p = (n: number) => byRef(s.rows, `Interns!${n}`).problems.join(" | ");
    expect(p(2)).toMatch(/Name is empty/);
    expect(p(3)).toMatch(/not in the list/);
    expect(p(4)).toMatch(/Duration "4" is not allowed/);
    expect(p(5)).toMatch(/not a valid date/);
    expect(p(6)).toMatch(/has not ended yet/);
    expect(byRef(s.rows, "Interns!7").status).toBe("ok");
    expect(p(8)).toMatch(/Duplicate of row Interns!7/);
    expect(p(9)).toMatch(/odd characters/);
    expect(p(9)).toMatch(/Email does not look valid/);
    expect(p(9)).toMatch(/Title "Dr\." must be/);
    expect(p(10)).toMatch(/Role is empty.*Start date is empty/);
    expect(s.problemRows).toBe(8);
    expect(s.certificates).toBe(1);
  });

  it("uses batch defaults picked once, and a row's own value wins", async () => {
    const bytes = await templateSheet([
      ["", "Ananya Rao", "", "", "", "", ""],
      ["", "Ravi Kumar", "", "Kubernetes Intern", 6, "01-01-2026", ""],
    ]);
    const { rows } = await readBulkWorkbook(bytes);
    const s = checkRows(rows, { role: "Data Analyst Intern", start: "2026-06-01", months: 3, docs: "certificate" }, empty(), TODAY);
    expect([s.rows[0].role, s.rows[0].start, s.rows[0].end]).toEqual(["Data Analyst Intern", "2026-06-01", "2026-08-31"]);
    expect([s.rows[1].role, s.rows[1].start, s.rows[1].end]).toEqual(["Kubernetes Intern", "2026-01-01", "2026-06-30"]);
  });

  it("checks offer letters: future joining dates are fine, joining before the letter is not", async () => {
    const bytes = await templateSheet([
      ["", "Ananya Rao", "a@example.com", "Python Developer Intern", 3, "04-01-2027", "Offer letter", "Ms.", "Hyderabad", "Hybrid"],
      ["", "Ravi Kumar", "", "Python Developer Intern", 3, "01-06-2026", "Offer letter"],
    ]);
    const { rows } = await readBulkWorkbook(bytes);
    const s = checkRows(rows, {}, empty(), TODAY);
    expect(s.rows[0].status).toBe("ok");
    expect([s.rows[0].title, s.rows[0].city, s.rows[0].mode]).toEqual(["Ms.", "Hyderabad", "Hybrid"]);
    expect(s.rows[1].problems).toContain("Joining date is before the letter date.");
    expect(s.offerLetters).toBe(1);
  });
});

describe("creating documents", () => {
  it("writes PDFs to a new folder with the right names, logs them and skips them on a re-run", async () => {
    const { signer, publicPem } = testKeys();
    const dir = tempDir();
    const registryFile = path.join(dir, "registry.json");
    const outputRoot = path.join(dir, "output");
    const bytes = await templateSheet([
      ["", "Ananya Rao", "ananya@example.com", "Python Developer Intern", 3, "01-06-2026", "Both", "", "", "", "", "04-12-2026"],
      ["", "Ravi Kumar", "", "Cloud & DevOps Intern", 3, "01-06-2026", "Certificate"],
      ["", "Bad Row 1", "", "Python Developer Intern", 3, "01-06-2026", "Certificate"],
    ]);
    // Offer letter joining 01-06-2026 with a letter dated 04-12-2026 would be refused, so give it its own start.
    const { rows } = await readBulkWorkbook(bytes);
    rows[0].docs = "Certificate";
    const s = checkRows(rows, {}, readRegistry(registryFile), TODAY);
    expect(s.certificates).toBe(2);
    expect(s.problemRows).toBe(1);

    const run = await createDocuments(s.rows, { signer, registryFile, outputRoot, today: TODAY, signaturePng: TINY_PNG });
    expect(run.error).toBeUndefined();
    expect(path.basename(run.pdfFolder)).toBe("certificates");
    const files = readdirSync(run.pdfFolder).sort();
    expect(files).toHaveLength(2);
    expect(files[0]).toMatch(/^Ananya-Rao-Python-Developer-Intern-SGIT-2026-PY-[2-9A-HJKMNP-TV-Z]{6}\.pdf$/);
    expect(files[1]).toMatch(/^Ravi-Kumar-Cloud-and-DevOps-Intern-SGIT-2026-CLD-[2-9A-HJKMNP-TV-Z]{6}\.pdf$/);
    expect((await PDFDocument.load(readFileSync(path.join(run.pdfFolder, files[0])))).getPageCount()).toBe(1);
    expect(run.notCreated).toEqual([{ ref: "Interns!4", reason: expect.stringMatching(/odd characters/) }]);

    // Registered and signed
    const registry = readRegistry(registryFile);
    expect(registry.certificates).toHaveLength(2);
    for (const r of registry.certificates) expect(verifyRecord(r, publicPem)).toBe(true);
    expect(registry.certificates[0].email).toBe("ananya@example.com");

    // issued-log.xlsx next to the certificates folder
    expect(existsSync(run.log)).toBe(true);
    expect(path.dirname(run.log)).toBe(run.folder);
    const log = new ExcelJS.Workbook();
    await log.xlsx.readFile(run.log);
    const ws = log.getWorksheet("Issued")!;
    expect(ws.getRow(1).values).toEqual([undefined, "Row", "Name", "Roll No.", "Email", "Role", "Document", "ID", "Security code", "File name", "Verify link", "Created at"]);
    expect(ws.rowCount).toBe(3);
    expect(String(ws.getRow(2).getCell(10).value)).toMatch(/^https:\/\/www\.smartgrowinfotech\.com\/verify\/SGIT-2026-PY-/);

    // Re-run: nothing is created twice, and a new folder is used.
    const again = checkRows(rows, {}, readRegistry(registryFile), TODAY);
    expect(again.certificates).toBe(0);
    expect(again.alreadyIssued).toBe(2);
    expect(again.rows[0].status).toBe("done");
    const run2 = await createDocuments(again.rows, { signer, registryFile, outputRoot, today: TODAY, signaturePng: TINY_PNG });
    expect(run2.folder).not.toBe(run.folder);
    expect(run2.created).toHaveLength(0);
    expect(readRegistry(registryFile).certificates).toHaveLength(2);
  });

  it("stops cleanly when something fails halfway, and the re-run creates only the rest", async () => {
    const { signer } = testKeys();
    const dir = tempDir();
    const registryFile = path.join(dir, "registry.json");
    const outputRoot = path.join(dir, "output");
    const bytes = await templateSheet([
      ["", "Ananya Rao", "", "Python Developer Intern", 3, "01-06-2026", "Certificate"],
      ["", "Ravi Kumar", "", "Python Developer Intern", 3, "01-06-2026", "Certificate"],
      ["", "Sita Devi", "", "Python Developer Intern", 3, "01-06-2026", "Certificate"],
    ]);
    const { rows } = await readBulkWorkbook(bytes);
    let calls = 0;
    const flaky = {
      ...signer,
      certificate: (f: Parameters<typeof signer.certificate>[0]) => {
        if (++calls === 2) throw new Error("disk full");
        return signer.certificate(f);
      },
    };
    const run = await createDocuments(checkRows(rows, {}, readRegistry(registryFile), TODAY).rows, { signer: flaky, registryFile, outputRoot, today: TODAY, signaturePng: TINY_PNG });
    expect(run.error).toMatch(/Stopped at row Interns!3: disk full/);
    expect(run.created.map((e) => e.ref)).toEqual(["Interns!2"]);
    expect(run.notCreated.map((e) => e.ref)).toEqual(["Interns!3", "Interns!4"]);
    expect(existsSync(run.log)).toBe(true);

    const rerun = checkRows(rows, {}, readRegistry(registryFile), TODAY);
    expect(rerun.certificates).toBe(2);
    const run2 = await createDocuments(rerun.rows, { signer, registryFile, outputRoot, today: TODAY, signaturePng: TINY_PNG });
    expect(run2.created.map((e) => e.ref)).toEqual(["Interns!3", "Interns!4"]);
    expect(readRegistry(registryFile).certificates).toHaveLength(3);
  });

  it("never reuses a run folder", () => {
    const root = tempDir();
    const now = new Date(2026, 11, 7, 15, 4, 9);
    const a = newRunFolder(root, now);
    const b = newRunFolder(root, now);
    expect(path.basename(a)).toBe("2026-12-07_15-04-09");
    expect(path.basename(b)).toBe("2026-12-07_15-04-09-2");
  });

  it("refuses a person who already has the document", () => {
    const { signer } = testKeys();
    const registry = empty();
    registry.certificates.push(
      signer.certificate({ id: "SGIT-2026-PY-ABCDEF", name: "Ananya Rao", roll: "", role: "Python Developer Intern", start: "2026-06-01", end: "2026-08-31", issued: TODAY, areas: ["Python"] }),
    );
    const dir = tempDir();
    writeRegistry(path.join(dir, "r.json"), registry);
    const s = checkRows(
      [{ sheet: "Interns", row: 2, batch: "", roll: "", name: "ANANYA RAO", role: "Python Developer Intern", duration: "3", start: "01-06-2026", end: "", docs: "", email: "", title: "", city: "", mode: "", areas: "", letterDate: "" }],
      {},
      readRegistry(path.join(dir, "r.json")),
      TODAY,
    );
    expect(s.rows[0].status).toBe("done");
    expect(s.rows[0].alreadyCertificate).toBe("SGIT-2026-PY-ABCDEF");
  });
});

describe("signed offer letters from bulk", () => {
  it("creates a 6-page offer letter that verifies", async () => {
    const { signer, publicPem } = testKeys();
    const dir = tempDir();
    const bytes = await templateSheet([["", "Ananya Rao", "", "Python Developer Intern", 3, "04-01-2027", "Offer letter", "Ms.", "Hyderabad", "Remote"]]);
    const { rows } = await readBulkWorkbook(bytes);
    const run = await createDocuments(checkRows(rows, {}, empty(), TODAY).rows, {
      signer,
      registryFile: path.join(dir, "r.json"),
      outputRoot: path.join(dir, "out"),
      today: TODAY,
      signaturePng: TINY_PNG,
    });
    expect(run.created[0].file).toMatch(/^Ananya-Rao-Offer-Letter-SGIT-OL-2026-[2-9A-HJKMNP-TV-Z]{6}\.pdf$/);
    const letter = readRegistry(path.join(dir, "r.json")).offerLetters[0];
    expect(verifyOfferLetterRecord(letter, publicPem)).toBe(true);
    expect([letter.mode, letter.end, letter.acceptBy]).toEqual(["Remote", "2027-04-03", "2026-12-09"]);
    expect((await PDFDocument.load(readFileSync(path.join(run.pdfFolder, run.created[0].file)))).getPageCount()).toBe(6);
  });
});

describe("proper capitals", () => {
  it("prints names in proper capitals only when asked, and notes the change", () => {
    const raw = { sheet: "S", row: 2, batch: "", roll: "", role: "Python Developer Intern", duration: "3", start: "01-06-2026", end: "", docs: "", email: "", title: "", city: "", mode: "", areas: "", letterDate: "" };
    const rows = [{ ...raw, name: "PERI RAVI TEJA" }, { ...raw, row: 3, name: "k. sravan" }, { ...raw, row: 4, name: "Ananya Rao" }];
    const kept = checkRows(rows, {}, { certificates: [], offerLetters: [] }, TODAY).rows;
    expect(kept.map((r) => r.name)).toEqual(["PERI RAVI TEJA", "k. sravan", "Ananya Rao"]);
    const fixed = checkRows(rows, { properCase: true }, { certificates: [], offerLetters: [] }, TODAY).rows;
    expect(fixed.map((r) => r.name)).toEqual(["Peri Ravi Teja", "K. Sravan", "Ananya Rao"]);
    expect(fixed[0].notes[0]).toBe('Capitals fixed: "PERI RAVI TEJA" is printed as "Peri Ravi Teja"');
    expect(fixed[2].notes).toEqual([]);
  });
});
