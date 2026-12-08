import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { checkRows } from "../src/bulk/check.ts";
import { readBulkWorkbook } from "../src/bulk/read.ts";
import { certificateRoles, draftAreas, roleArea } from "../src/certificates/roles.ts";
import { projectRoot } from "../src/config.ts";

const TEMPLATE = path.join(projectRoot, "templates", "bulk-upload-template.xlsx");

describe.runIf(existsSync(TEMPLATE))("bulk-upload-template.xlsx", () => {
  it("lists exactly the roles, codes and areas of roles.ts", async () => {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.readFile(TEMPLATE);
    const ls = wb.getWorksheet("Lists")!;
    const listed: string[][] = [];
    for (let r = 2; r <= ls.rowCount; r++) {
      const title = ls.getCell(r, 1).value;
      if (title) listed.push([String(title), String(ls.getCell(r, 2).value), String(ls.getCell(r, 3).value)]);
    }
    expect(listed).toEqual(certificateRoles.map((r) => [r.title, r.code, roleArea(r.title)]));
    const wa = wb.getWorksheet("Work areas")!;
    const items = new Set<string>();
    wa.eachRow((row, n) => n > 1 && row.getCell(2).value && items.add(String(row.getCell(2).value)));
    for (const r of certificateRoles) for (const a of draftAreas(r.title)) expect(items.has(a), a).toBe(true);
  });

  it("reads as empty when blank, and reads filled rows", async () => {
    const bytes = readFileSync(TEMPLATE);
    expect((await readBulkWorkbook(bytes)).rows).toHaveLength(0);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(new Uint8Array(bytes).buffer);
    const ws = wb.getWorksheet("Interns")!;
    ws.getRow(2).values = [1, "A1", "22K91A0001", "Ananya Rao", "", "NLP Developer Intern", "20-05-2025 to 30-06-2025", null, "Certificate"];
    ws.getRow(3).values = [2, "A1", "22K91A0002", "Ravi Kumar"];
    ws.getRow(4).values = [3, "", "", "Sita Devi", "", "Python Developer Intern", 3, new Date(Date.UTC(2026, 5, 1)), "Certificate"];
    const { rows } = await readBulkWorkbook(new Uint8Array(await wb.xlsx.writeBuffer()));
    const s = checkRows(rows, {}, { certificates: [], offerLetters: [] }, "2026-12-07");
    expect(s.rows.map((r) => [r.name, r.role, r.start, r.end, r.status])).toEqual([
      ["Ananya Rao", "NLP Developer Intern", "2025-05-20", "2025-06-30", "ok"],
      ["Ravi Kumar", "NLP Developer Intern", "2025-05-20", "2025-06-30", "ok"],
      ["Sita Devi", "Python Developer Intern", "2026-06-01", "2026-08-31", "ok"],
    ]);
  });
});
