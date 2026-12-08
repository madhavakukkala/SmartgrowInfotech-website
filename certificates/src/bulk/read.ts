/**
 * Reads a bulk-upload Excel file with exceljs.
 *
 * Works with the SGIT template (Interns sheet) and with college sheets laid
 * out like "Batch No. | Roll No. | Student Name | Topic | Duration", on any
 * number of sheets. Columns are found by their header text, so their order
 * does not matter. Merged cells are read from their first cell. In college
 * sheets, Topic and Duration written once per batch apply to every student
 * of that batch.
 */
import ExcelJS from "exceljs";

export interface RawRow {
  sheet: string;
  /** Excel row number (1-based). */
  row: number;
  batch: string;
  roll: string;
  name: string;
  role: string;
  /** "3", "6", or a range like "20-05-2025 to 30-06-2025". */
  duration: string;
  start: string;
  end: string;
  docs: string;
  email: string;
  title: string;
  city: string;
  mode: string;
  areas: string;
  letterDate: string;
}

type Field = Exclude<keyof RawRow, "sheet" | "row">;

/** Header text -> field. First match wins, so order matters. */
const HEADERS: Array<[RegExp, Field]> = [
  [/^batch/i, "batch"],
  [/^roll/i, "roll"],
  [/e-?mail/i, "email"],
  [/letter\s*date/i, "letterDate"],
  [/^start/i, "start"],
  [/^end/i, "end"],
  [/^(duration|period|months)/i, "duration"],
  [/^(role|topic|position|internship role)/i, "role"],
  [/^document/i, "docs"],
  [/^title/i, "title"],
  [/^(city|address)/i, "city"],
  [/mode/i, "mode"],
  [/areas?\b/i, "areas"],
  [/name/i, "name"],
];

/** Sheets of the template that hold no interns. */
const SKIP_SHEETS = /^(instructions|lists|work areas|roles)$/i;

const pad = (n: number) => String(n).padStart(2, "0");

/** Cell value as plain text. Excel dates become YYYY-MM-DD. */
export function cellText(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return `${value.getUTCFullYear()}-${pad(value.getUTCMonth() + 1)}-${pad(value.getUTCDate())}`;
  if (typeof value === "object") {
    if ("richText" in value) return value.richText.map((t) => t.text).join("").trim();
    if ("result" in value) return cellText(value.result as ExcelJS.CellValue);
    if ("text" in value) return cellText(value.text as ExcelJS.CellValue);
    if ("error" in value) return "";
    return "";
  }
  return String(value).replace(/\s+/g, " ").trim();
}

function headerMap(ws: ExcelJS.Worksheet): { headerRow: number; cols: Partial<Record<Field, number>> } | null {
  const last = Math.min(ws.rowCount, 15);
  for (let r = 1; r <= last; r++) {
    const cols: Partial<Record<Field, number>> = {};
    const row = ws.getRow(r);
    for (let c = 1; c <= ws.columnCount; c++) {
      const text = cellText(row.getCell(c).value).replace(/[*:]/g, "").trim();
      if (!text) continue;
      const hit = HEADERS.find(([re]) => re.test(text));
      if (hit && cols[hit[1]] === undefined) cols[hit[1]] = c;
    }
    if (cols.roll === undefined && cols.name === undefined) continue;
    // A college sheet may leave the name header blank: the name is then next to the roll number.
    if (cols.name === undefined && cols.roll !== undefined) cols.name = cols.roll + 1;
    return { headerRow: r, cols };
  }
  return null;
}

export interface ReadResult {
  rows: RawRow[];
  /** Sheets that were skipped and why. */
  skipped: Array<{ sheet: string; reason: string }>;
}

export async function readBulkWorkbook(data: Uint8Array | ArrayBuffer): Promise<ReadResult> {
  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(data as ArrayBuffer);
  } catch (err) {
    throw new Error(`Could not read the Excel file (${err instanceof Error ? err.message : err}). Open it in Excel and save it again as .xlsx.`);
  }
  const rows: RawRow[] = [];
  const skipped: ReadResult["skipped"] = [];

  for (const ws of wb.worksheets) {
    if (SKIP_SHEETS.test(ws.name.trim())) continue;
    if (ws.state !== "visible") {
      skipped.push({ sheet: ws.name, reason: "hidden sheet" });
      continue;
    }
    const map = headerMap(ws);
    if (!map) {
      if (ws.actualRowCount > 0) skipped.push({ sheet: ws.name, reason: "no Name or Roll No. header found" });
      continue;
    }
    const { headerRow, cols } = map;
    const get = (row: ExcelJS.Row, f: Field) => (cols[f] ? cellText(row.getCell(cols[f]!).value) : "");
    // Batch mode (college sheets) only when the Batch column is actually used.
    if (cols.batch !== undefined) {
      let used = false;
      for (let r = headerRow + 1; r <= ws.rowCount && !used; r++) used = Boolean(get(ws.getRow(r), "batch"));
      if (!used) delete cols.batch;
    }
    const headerText = (f: Field) => get(ws.getRow(headerRow), f).toLowerCase();
    const sheetRows: RawRow[] = [];
    let previous: RawRow | null = null;

    for (let r = headerRow + 1; r <= ws.rowCount; r++) {
      const row = ws.getRow(r);
      const raw: RawRow = {
        sheet: ws.name.trim(),
        row: r,
        batch: get(row, "batch"),
        roll: get(row, "roll").toUpperCase(),
        name: get(row, "name"),
        role: get(row, "role"),
        duration: get(row, "duration"),
        start: get(row, "start"),
        end: get(row, "end"),
        docs: get(row, "docs"),
        email: get(row, "email"),
        title: get(row, "title"),
        city: get(row, "city"),
        mode: get(row, "mode"),
        areas: get(row, "areas"),
        letterDate: get(row, "letterDate"),
      };
      if (!raw.name && !raw.roll) {
        // In the template, a row with data but no name is reported ("Name is empty").
        // Values that only spill over from a merged cell above do not count.
        const own = (f: Field) => {
          const cell = cols[f] ? row.getCell(cols[f]!) : null;
          return cell && !(cell.isMerged && cell.master.address !== cell.address) ? cellText(cell.value) : "";
        };
        const other = (["role", "duration", "start", "end", "docs", "email", "title", "city", "mode", "areas", "letterDate"] as const).map(own);
        if (cols.batch !== undefined || !other.some(Boolean)) {
          // A blank line ends a batch.
          if (!raw.batch && !raw.role) previous = null;
          continue;
        }
      }
      // A header spread over two rows (merged cells) repeats the header text.
      if ((raw.roll && raw.roll.toLowerCase() === headerText("roll")) || (raw.name && raw.name.toLowerCase() === headerText("name"))) continue;
      // College sheets: a batch number written once covers the rows below it.
      if (cols.batch !== undefined && previous && !raw.batch) raw.batch = previous.batch;
      sheetRows.push(raw);
      previous = raw;
    }

    // College sheets: Topic and Duration are written once per batch (sometimes
    // not on its first row), so every student of the batch gets them.
    if (cols.batch !== undefined) {
      for (let i = 0; i < sheetRows.length; ) {
        let j = i;
        while (j < sheetRows.length && sheetRows[j].batch === sheetRows[i].batch && sheetRows[j].row - sheetRows[Math.max(j - 1, i)].row <= 2) j++;
        const group = sheetRows.slice(i, j);
        if (sheetRows[i].batch) {
          for (const f of ["role", "duration", "start", "end"] as const) {
            const value = group.find((g) => g[f])?.[f] ?? "";
            for (const g of group) g[f] ||= value;
          }
        }
        i = j;
      }
    }
    rows.push(...sheetRows);
  }
  return { rows, skipped };
}
