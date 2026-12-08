/**
 * Creates the documents for every OK row of a checked bulk file.
 *
 * - PDFs go into a NEW folder <output>/<date-time>/certificates/. A folder is
 *   never reused and a file is never overwritten.
 * - Each document is signed and added to the registry right after its PDF is
 *   written, so a re-run after a failure skips what was already created.
 * - issued-log.xlsx (next to the certificates folder) lists every document made.
 */
import { mkdirSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import ExcelJS from "exceljs";
import { verifyUrl } from "../company.ts";
import { securityCode } from "../certificates/core.ts";
import { certificatePdf, createCertificate, createOfferLetter, offerLetterPdf } from "../documents.ts";
import { certificateFileName, offerLetterFileName } from "../file-names.ts";
import { idTaken, readRegistry, writeRegistry } from "../registry.ts";
import type { Signer } from "../signer.ts";
import type { CheckedRow } from "./check.ts";

export interface LogEntry {
  ref: string;
  name: string;
  roll: string;
  email: string;
  role: string;
  type: "Certificate" | "Offer letter";
  id: string;
  code: string;
  file: string;
  verify: string;
  createdAt: string;
}

export interface RunResult {
  folder: string;
  pdfFolder: string;
  log: string;
  created: LogEntry[];
  /** Rows not done, with the reason. */
  notCreated: Array<{ ref: string; reason: string }>;
  error?: string;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** A new, unused run folder: <output>/2026-12-07_15-04-09 (with -2, -3 ... if taken). */
export function newRunFolder(outputRoot: string, now: Date = new Date()): string {
  mkdirSync(outputRoot, { recursive: true });
  const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`;
  for (let i = 1; ; i++) {
    const folder = path.join(outputRoot, i === 1 ? stamp : `${stamp}-${i}`);
    try {
      mkdirSync(folder); // fails if it exists: never reuse a folder
      return folder;
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "EEXIST") throw err;
    }
  }
}

export async function writeIssuedLog(file: string, entries: LogEntry[]): Promise<void> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Issued");
  ws.columns = [
    { header: "Row", key: "ref", width: 18 },
    { header: "Name", key: "name", width: 30 },
    { header: "Roll No.", key: "roll", width: 14 },
    { header: "Email", key: "email", width: 28 },
    { header: "Role", key: "role", width: 34 },
    { header: "Document", key: "type", width: 13 },
    { header: "ID", key: "id", width: 24 },
    { header: "Security code", key: "code", width: 13 },
    { header: "File name", key: "file", width: 60 },
    { header: "Verify link", key: "verify", width: 52 },
    { header: "Created at", key: "createdAt", width: 20 },
  ];
  ws.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1690B8" } };
  ws.views = [{ state: "frozen", ySplit: 1 }];
  for (const e of entries) ws.addRow(e);
  await wb.xlsx.writeFile(file);
}

export interface RunOptions {
  signer: Signer;
  registryFile: string;
  outputRoot: string;
  today: string;
  /** Signature image; defaults to the one in ~/.sgit-certificates. */
  signaturePng?: Uint8Array;
  /** Called after each document, for progress. */
  onProgress?: (done: number, total: number) => void;
}

export async function createDocuments(rows: CheckedRow[], opts: RunOptions): Promise<RunResult> {
  const folder = newRunFolder(opts.outputRoot);
  const pdfFolder = path.join(folder, "certificates");
  mkdirSync(pdfFolder);
  const log = path.join(folder, "issued-log.xlsx");
  const created: LogEntry[] = [];
  const notCreated: RunResult["notCreated"] = [];
  const registry = readRegistry(opts.registryFile);
  const taken = idTaken(registry);
  const todo = rows.filter((r) => r.status === "ok");
  const total = todo.reduce((n, r) => n + (r.wantCertificate && !r.alreadyCertificate ? 1 : 0) + (r.wantOfferLetter && !r.alreadyOfferLetter ? 1 : 0), 0);

  for (const r of rows) {
    if (r.status === "problem") notCreated.push({ ref: r.ref, reason: r.problems.join(" ") });
    else if (r.status === "done") notCreated.push({ ref: r.ref, reason: `Already issued: ${[r.alreadyCertificate, r.alreadyOfferLetter].filter(Boolean).join(", ")}` });
  }

  /** Writes the PDF (never overwriting), then registers the record. */
  async function save(row: CheckedRow, type: LogEntry["type"], id: string, sig: string, file: string, pdf: Uint8Array, register: () => void) {
    const full = path.join(pdfFolder, file);
    writeFileSync(full, pdf, { flag: "wx" });
    try {
      register();
      writeRegistry(opts.registryFile, registry);
    } catch (err) {
      unlinkSync(full); // no PDF without a registry record
      throw err;
    }
    created.push({
      ref: row.ref,
      name: row.name,
      roll: row.roll,
      email: row.email,
      role: row.role,
      type,
      id,
      code: securityCode(sig),
      file,
      verify: verifyUrl(id),
      createdAt: new Date().toISOString().replace("T", " ").slice(0, 19),
    });
    opts.onProgress?.(created.length, total);
  }

  let error: string | undefined;
  let index = 0;
  try {
    for (; index < todo.length; index++) {
      const row = todo[index];
      if (row.wantCertificate && !row.alreadyCertificate) {
        const record = createCertificate(opts.signer, { name: row.name, roll: row.roll, role: row.role, start: row.start, end: row.end, issued: opts.today, areas: row.areas }, taken);
        await save(row, "Certificate", record.id, record.sig, certificateFileName(record), await certificatePdf(record, opts.signaturePng), () =>
          registry.certificates.push(row.email ? { ...record, email: row.email } : record),
        );
      }
      if (row.wantOfferLetter && !row.alreadyOfferLetter) {
        const record = createOfferLetter(
          opts.signer,
          { name: row.name, roll: row.roll, title: row.title, city: row.city, role: row.role, start: row.start, end: row.end, mode: row.mode, letterDate: row.letterDate, issued: opts.today },
          taken,
        );
        await save(row, "Offer letter", record.id, record.sig, offerLetterFileName(record), await offerLetterPdf(record, opts.signaturePng), () =>
          registry.offerLetters.push(row.email ? { ...record, email: row.email } : record),
        );
      }
    }
  } catch (err) {
    error = `Stopped at row ${todo[index]?.ref}: ${err instanceof Error ? err.message : String(err)}`;
    for (const r of todo.slice(index)) notCreated.push({ ref: r.ref, reason: "Not created: the run stopped. Run again to create the rest." });
  } finally {
    await writeIssuedLog(log, created);
  }
  return { folder, pdfFolder, log, created, notCreated, error };
}
