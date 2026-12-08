/**
 * Checks every bulk row and collects ALL problems before anything is created.
 *
 * Batch defaults (role, start date, months, documents, work mode, letter date)
 * are picked once; any row can override them with its own value.
 */
import { isRealDate } from "../certificates/core.ts";
import { internshipEnd, isInternshipMonths } from "../certificates/dates.ts";
import { draftAreas } from "../certificates/roles.ts";
import type { Title, WorkMode } from "../offer-letters/core.ts";
import { findIssuedCertificate, findIssuedOfferLetter, type Registry } from "../registry.ts";
import {
  canonicalRole,
  certificateDateErrors,
  checkAreas,
  checkCity,
  checkEmail,
  checkName,
  checkRoll,
  offerDateErrors,
  parseMode,
  parseTitle,
} from "../validate.ts";
import type { RawRow } from "./read.ts";

export interface BulkDefaults {
  /** Print names in proper capitals ("RAVI KUMAR" -> "Ravi Kumar"). The owner chooses this. */
  properCase?: boolean;
  role?: string;
  /** YYYY-MM-DD */
  start?: string;
  months?: number;
  docs?: string;
  mode?: string;
  /** YYYY-MM-DD; blank = today. */
  letterDate?: string;
}

export interface CheckedRow {
  /** "Sheet!12" */
  ref: string;
  sheet: string;
  row: number;
  batch: string;
  name: string;
  roll: string;
  email: string;
  role: string;
  start: string;
  end: string;
  wantCertificate: boolean;
  wantOfferLetter: boolean;
  title: Title;
  city: string;
  mode: WorkMode;
  letterDate: string;
  areas: string[];
  problems: string[];
  /** Not blocking, e.g. suggested capitals. */
  notes: string[];
  /** Documents this person already has (skipped on creation). */
  alreadyCertificate?: string;
  alreadyOfferLetter?: string;
  /** ok = something to create; done = all already issued; problem = skipped until fixed. */
  status: "ok" | "done" | "problem";
}

export interface CheckSummary {
  rows: CheckedRow[];
  certificates: number;
  offerLetters: number;
  problemRows: number;
  alreadyIssued: number;
  notes: number;
}

/** "20-05-2025", "20/05/2025", "20.05.2025", "2025-05-20" -> "2025-05-20"; else "". */
export function parseDate(text: string): string {
  const t = text.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return isRealDate(t) ? t : "";
  const m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(t);
  if (!m) return "";
  const iso = `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return isRealDate(iso) ? iso : "";
}

/** "19-05-2024 to 01-06-2024" (also "–", "-" with spaces, or a missing space) -> [start, end]. */
export function parseRange(text: string): [string, string] | null {
  const m = /^\s*(\S+?)\s*(?:to|–|—|\s-\s)\s*(\S+)\s*$/i.exec(text);
  if (!m) return null;
  return [parseDate(m[1]), parseDate(m[2])];
}

export function parseDocs(text: string): { certificate: boolean; offer: boolean } | null {
  const t = text.trim().toLowerCase();
  if (!t || t.startsWith("cert")) return { certificate: true, offer: false };
  if (t.startsWith("offer")) return { certificate: false, offer: true };
  if (t === "both") return { certificate: true, offer: true };
  return null;
}

const key = (...parts: string[]) => parts.map((p) => p.trim().toLowerCase()).join("|");

export function checkRows(raw: RawRow[], defaults: BulkDefaults, registry: Registry, today: string): CheckSummary {
  const seenName = new Map<string, string>();
  const seenRoll = new Map<string, string>();
  const rows: CheckedRow[] = raw.map((r) => {
    const problems: string[] = [];
    const notes: string[] = [];
    const ref = `${r.sheet}!${r.row}`;

    const nameCheck = checkName(r.name);
    const name = defaults.properCase && nameCheck.suggestion ? nameCheck.suggestion : r.name;
    if (nameCheck.error) problems.push(nameCheck.error);
    if (nameCheck.suggestion) {
      notes.push(defaults.properCase ? `Capitals fixed: "${r.name}" is printed as "${name}"` : `Capitals: kept as written. Suggested: "${nameCheck.suggestion}"`);
    }
    const roll = r.roll;
    const rollError = checkRoll(roll);
    if (rollError) problems.push(rollError);
    const email = r.email.trim();
    const emailError = checkEmail(email);
    if (emailError) problems.push(emailError);

    const roleText = r.role || defaults.role || "";
    const role = canonicalRole(roleText) ?? "";
    if (!roleText) problems.push("Role is empty.");
    else if (!role) problems.push(`Role "${roleText}" is not in the list.`);

    const docs = parseDocs(r.docs || defaults.docs || "");
    if (!docs) problems.push(`Documents "${r.docs}" must be Certificate, Offer letter or Both.`);

    // Dates: a row's own range wins (bulk is flexible); else start + 3/6 months.
    let start = "";
    let end = "";
    let flexible = false;
    const range = r.duration && /\d.*(to|–|—|\s-\s).*\d/i.test(r.duration) ? parseRange(r.duration) : null;
    if (range) {
      [start, end] = range;
      flexible = true;
      if (!start || !end) problems.push(`Duration "${r.duration}" is not a valid date range (use DD-MM-YYYY to DD-MM-YYYY).`);
    } else {
      const startText = r.start || defaults.start || "";
      start = parseDate(startText);
      if (!startText) problems.push("Start date is empty.");
      else if (!start) problems.push(`Start date "${startText}" is not a valid date (use DD-MM-YYYY).`);
      if (r.end) {
        end = parseDate(r.end);
        flexible = true;
        if (!end) problems.push(`End date "${r.end}" is not a valid date (use DD-MM-YYYY).`);
      } else {
        const months = r.duration || (defaults.months ? String(defaults.months) : "");
        if (!months) problems.push("Duration is empty (3 or 6 months, or a date range).");
        else if (!isInternshipMonths(months)) problems.push(`Duration "${months}" is not allowed (3 or 6 months, or a date range).`);
        else if (start) end = internshipEnd(start, Number(months));
      }
    }

    const letterDate = parseDate(r.letterDate) || defaults.letterDate || today;
    if (r.letterDate && !parseDate(r.letterDate)) problems.push(`Letter date "${r.letterDate}" is not a valid date.`);
    const mode = parseMode(r.mode || defaults.mode || "On-site");
    if (!mode) problems.push(`Work mode "${r.mode}" must be On-site, Hybrid or Remote.`);
    const title = parseTitle(r.title);
    if (title === undefined) problems.push(`Title "${r.title}" must be Mr., Ms. or blank.`);
    const city = r.city;
    const cityError = checkCity(city);
    if (cityError) problems.push(cityError);
    const areas = r.areas ? r.areas.split(";").map((a) => a.trim().replace(/\s+/g, " ")).filter(Boolean) : draftAreas(role);
    if (role) {
      const areaError = checkAreas(areas);
      if (areaError) problems.push(areaError);
    }

    if (start && end && docs) {
      if (docs.certificate) problems.push(...certificateDateErrors(start, end, today, today, { flexible }));
      if (docs.offer) problems.push(...offerDateErrors(start, end, letterDate, today, { flexible }).filter((e) => !problems.includes(e)));
    }

    // Duplicates inside the file: same name + role + start, or same roll + role + start.
    if (name && role && start) {
      const k = key(name, role, start);
      const first = seenName.get(k) ?? (roll ? seenRoll.get(key(roll, role, start)) : undefined);
      if (first) problems.push(`Duplicate of row ${first}.`);
      else {
        seenName.set(k, ref);
        if (roll) seenRoll.set(key(roll, role, start), ref);
      }
    }

    const row: CheckedRow = {
      ref,
      sheet: r.sheet,
      row: r.row,
      batch: r.batch,
      name,
      roll,
      email,
      role,
      start,
      end,
      wantCertificate: Boolean(docs?.certificate),
      wantOfferLetter: Boolean(docs?.offer),
      title: title ?? "",
      city,
      mode: mode ?? "On-site",
      letterDate,
      areas,
      problems,
      notes,
      status: "ok",
    };

    // Already issued: never create the same document twice.
    if (!problems.length) {
      if (row.wantCertificate) row.alreadyCertificate = findIssuedCertificate(registry, row)?.id;
      if (row.wantOfferLetter) row.alreadyOfferLetter = findIssuedOfferLetter(registry, row)?.id;
    }
    const toCreate = (row.wantCertificate && !row.alreadyCertificate ? 1 : 0) + (row.wantOfferLetter && !row.alreadyOfferLetter ? 1 : 0);
    row.status = problems.length ? "problem" : toCreate ? "ok" : "done";
    return row;
  });

  const ok = rows.filter((r) => r.status === "ok");
  return {
    rows,
    certificates: ok.filter((r) => r.wantCertificate && !r.alreadyCertificate).length,
    offerLetters: ok.filter((r) => r.wantOfferLetter && !r.alreadyOfferLetter).length,
    problemRows: rows.filter((r) => r.status === "problem").length,
    alreadyIssued: rows.filter((r) => r.alreadyCertificate || r.alreadyOfferLetter).length,
    notes: rows.filter((r) => r.notes.length).length,
  };
}
