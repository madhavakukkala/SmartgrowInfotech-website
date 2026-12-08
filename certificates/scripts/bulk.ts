// Bulk upload from the command line.
//
//   node scripts/bulk.ts check  <file.xlsx> [options]   checks every row, writes a check table, creates nothing
//   node scripts/bulk.ts create <file.xlsx> [options] --yes   creates the documents for the OK rows
//
// Options (picked once for the whole file; a row's own value wins):
//   --role "Python Developer Intern"   --start 01-06-2026   --months 3|6
//   --docs certificate|offer|both      --mode On-site|Hybrid|Remote   --letter-date 08-12-2026
//   --proper-case                      print names in proper capitals ("RAVI KUMAR" -> "Ravi Kumar")
//
// Names and other personal details are written only to the check table
// (an .xlsx in the output folder), never to the terminal.
import { readFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { paths } from "../src/config.ts";
import { indiaToday } from "../src/certificates/dates.ts";
import { checkRows, parseDate, type BulkDefaults } from "../src/bulk/check.ts";
import { readBulkWorkbook } from "../src/bulk/read.ts";
import { writeCheckReport } from "../src/bulk/report.ts";
import { createDocuments, newRunFolder } from "../src/bulk/run.ts";
import { readRegistry } from "../src/registry.ts";
import { loadSigner } from "../src/signer.ts";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    role: { type: "string" },
    start: { type: "string" },
    months: { type: "string" },
    docs: { type: "string" },
    mode: { type: "string" },
    "letter-date": { type: "string" },
    "proper-case": { type: "boolean", default: false },
    yes: { type: "boolean", default: false },
  },
});

const [command, file] = positionals;
if (!["check", "create"].includes(command ?? "") || !file) {
  console.error("Usage: node scripts/bulk.ts check|create <file.xlsx> [--role ..] [--start DD-MM-YYYY] [--months 3|6] [--docs certificate|offer|both] [--mode ..] [--letter-date DD-MM-YYYY] [--proper-case] [--yes]");
  process.exit(1);
}

const defaults: BulkDefaults = {
  properCase: values["proper-case"],
  role: values.role,
  start: values.start ? parseDate(values.start) || values.start : undefined,
  months: values.months ? Number(values.months) : undefined,
  docs: values.docs,
  mode: values.mode,
  letterDate: values["letter-date"] ? parseDate(values["letter-date"]) || undefined : undefined,
};

const today = indiaToday();
const { rows: raw, skipped } = await readBulkWorkbook(readFileSync(path.resolve(file)));
const summary = checkRows(raw, defaults, readRegistry(paths.registry), today);

const checksFolder = path.join(paths.output, "checks");
const reportFolder = newRunFolder(checksFolder);
const report = path.join(reportFolder, "check.xlsx");
await writeCheckReport(report, summary);

const sheets = new Map<string, { rows: number; ok: number; problems: number; done: number }>();
for (const r of summary.rows) {
  const s = sheets.get(r.sheet) ?? { rows: 0, ok: 0, problems: 0, done: 0 };
  s.rows++;
  if (r.status === "ok") s.ok++;
  else if (r.status === "problem") s.problems++;
  else s.done++;
  sheets.set(r.sheet, s);
}
console.log(`Rows read: ${summary.rows.length}`);
for (const [sheet, s] of sheets) console.log(`  ${sheet.padEnd(18)} ${String(s.rows).padStart(4)} rows  ok ${s.ok}  problems ${s.problems}  already issued ${s.done}`);
for (const s of skipped) console.log(`  Skipped sheet "${s.sheet}": ${s.reason}`);
console.log(`Certificates to create: ${summary.certificates}`);
console.log(`Offer letters to create: ${summary.offerLetters}`);
console.log(`Rows with problems (skipped): ${summary.problemRows}`);
console.log(`Rows already issued (skipped): ${summary.alreadyIssued}`);
console.log(`Rows with a note (not blocking): ${summary.notes}`);
const problemCounts = new Map<string, string[]>();
for (const r of summary.rows) for (const p of r.problems) problemCounts.set(p, [...(problemCounts.get(p) ?? []), r.ref]);
if (problemCounts.size) {
  console.log("Problems:");
  for (const [p, refs] of problemCounts) console.log(`  ${p}  (${refs.length}: ${refs.slice(0, 6).join(", ")}${refs.length > 6 ? ", ..." : ""})`);
}
console.log(`Check table: ${report}`);

if (command === "create") {
  if (!values.yes) {
    console.log('\nNothing created. Review the check table, then run again with --yes to create.');
    process.exit(0);
  }
  if (!summary.certificates && !summary.offerLetters) {
    console.log("\nNothing to create.");
    process.exit(0);
  }
  const signer = loadSigner(paths.privateKey);
  const result = await createDocuments(summary.rows, {
    signer,
    registryFile: paths.registry,
    outputRoot: paths.output,
    today,
    onProgress: (done, total) => {
      if (done % 50 === 0 || done === total) console.log(`  created ${done}/${total}`);
    },
  });
  console.log(`\nCreated: ${result.created.length} PDFs`);
  console.log(`Folder: ${result.pdfFolder}`);
  console.log(`Log: ${result.log}`);
  console.log(`Not created: ${result.notCreated.length} rows (reasons in the check table)`);
  if (result.error) {
    console.error(`\n${result.error}`);
    process.exit(1);
  }
}
