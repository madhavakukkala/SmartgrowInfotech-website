/** The check table as an Excel file, for the owner to review before creating. */
import ExcelJS from "exceljs";
import { readableDate } from "../certificates/dates.ts";
import type { CheckSummary } from "./check.ts";

export function docsLabel(r: { wantCertificate: boolean; wantOfferLetter: boolean }): string {
  return r.wantCertificate && r.wantOfferLetter ? "Both" : r.wantCertificate ? "Certificate" : r.wantOfferLetter ? "Offer letter" : "";
}

export function statusLabel(r: CheckSummary["rows"][number]): string {
  if (r.status === "problem") return "PROBLEM";
  if (r.status === "done") return "Already issued";
  return "OK";
}

export async function writeCheckReport(file: string, summary: CheckSummary): Promise<void> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Check");
  ws.columns = [
    { header: "Row", key: "ref", width: 18 },
    { header: "Batch", key: "batch", width: 9 },
    { header: "Name", key: "name", width: 30 },
    { header: "Roll No.", key: "roll", width: 13 },
    { header: "Role", key: "role", width: 36 },
    { header: "Start", key: "start", width: 17 },
    { header: "End", key: "end", width: 17 },
    { header: "Documents", key: "docs", width: 12 },
    { header: "Status", key: "status", width: 15 },
    { header: "Problems", key: "problems", width: 60 },
    { header: "Notes", key: "notes", width: 50 },
  ];
  ws.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1690B8" } };
  ws.views = [{ state: "frozen", ySplit: 1 }];
  ws.autoFilter = { from: "A1", to: "K1" };
  for (const r of summary.rows) {
    const row = ws.addRow({
      ref: r.ref,
      batch: r.batch,
      name: r.name,
      roll: r.roll,
      role: r.role,
      start: r.start ? readableDate(r.start) : "",
      end: r.end ? readableDate(r.end) : "",
      docs: docsLabel(r),
      status: statusLabel(r),
      problems: r.problems.join(" "),
      notes: [...r.notes, ...(r.alreadyCertificate ? [`Has certificate ${r.alreadyCertificate}`] : []), ...(r.alreadyOfferLetter ? [`Has offer letter ${r.alreadyOfferLetter}`] : [])].join(" "),
    });
    if (r.status === "problem") row.getCell("status").font = { bold: true, color: { argb: "FFC0392B" } };
  }
  const s = wb.addWorksheet("Summary");
  s.addRows([
    ["Certificates to create", summary.certificates],
    ["Offer letters to create", summary.offerLetters],
    ["Rows with problems (skipped)", summary.problemRows],
    ["Rows already issued (skipped)", summary.alreadyIssued],
    ["Rows with a note (not blocking)", summary.notes],
  ]);
  s.getColumn(1).width = 34;
  await wb.xlsx.writeFile(file);
}
