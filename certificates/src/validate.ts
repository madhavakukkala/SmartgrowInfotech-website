/**
 * Checks shared by single issuing (local website) and bulk upload.
 *
 * - Single issue: 3 or 6 months only; the end date is calculated.
 * - Bulk: a row may give its own exact date range (any length up to 6 months),
 *   e.g. "20-05-2025 to 30-06-2025". Otherwise 3 or 6 months, as above.
 */
import { isRealDate } from "./certificates/core.ts";
import { EARLIEST_START, addMonths, durationOf, internshipEnd, isInternshipMonths } from "./certificates/dates.ts";
import { findRole } from "./certificates/roles.ts";
import { MAX_MONTHS_AHEAD, TITLES, WORK_MODES, type Title, type WorkMode } from "./offer-letters/core.ts";

export const clean = (v: unknown): string => (typeof v === "string" ? v.trim().replace(/\s+/g, " ") : typeof v === "number" ? String(v) : "");

const NAME = /^[\p{L}\p{M} .'-]{2,80}$/u;
const ROLL = /^[A-Za-z0-9/-]{3,20}$/;
const AREA = /^[\p{L}\p{N}\p{M} &/+.,:;()'"-]{3,90}$/u;
const CITY = /^[\p{L}\p{M} .,'-]{2,40}$/u;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Longest internship accepted anywhere. */
export const MAX_MONTHS = 6;

/** "PERI SAI TARUN" -> "Peri Sai Tarun", "k. sravan" -> "K. Sravan". */
export function properCase(name: string): string {
  return name.toLowerCase().replace(/(^|[\s.'-])(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toUpperCase());
}

export interface NameCheck {
  error?: string;
  /** Suggested capitals; the name is never changed without the owner's say. */
  suggestion?: string;
}

export function checkName(name: string): NameCheck {
  if (!name) return { error: "Name is empty." };
  if (!NAME.test(name)) return { error: "Name has odd characters (use letters, spaces, dots, apostrophes and hyphens; 2–80 characters)." };
  const suggestion = properCase(name);
  const allCaps = name === name.toUpperCase() && /\p{Lu}.*\p{Lu}/u.test(name);
  const lowerWord = name.split(/[\s.'-]+/).some((w) => /^\p{Ll}/u.test(w));
  if ((allCaps || lowerWord) && suggestion !== name) return { suggestion };
  return {};
}

export function checkRoll(roll: string): string | undefined {
  if (roll && !ROLL.test(roll)) return "Roll No. should be 3–20 letters and digits.";
}

export function checkEmail(email: string): string | undefined {
  if (email && !EMAIL.test(email)) return "Email does not look valid.";
}

export function checkCity(city: string): string | undefined {
  if (city && !CITY.test(city)) return "City should be 2–40 letters.";
}

export function checkAreas(areas: string[]): string | undefined {
  if (areas.length < 1 || areas.length > 8) return "Give 1–8 work areas.";
  if (!areas.every((a) => AREA.test(a))) return "Each work area must be 3–90 characters.";
}

export function canonicalRole(title: string): string | undefined {
  return findRole(title)?.title;
}

export function parseTitle(value: string): Title | undefined {
  const v = value.trim().replace(/\.?$/, ".");
  if (!value.trim()) return "";
  return TITLES.find((t) => t && t.toLowerCase() === v.toLowerCase());
}

export function parseMode(value: string): WorkMode | undefined {
  const v = value.trim().toLowerCase().replace(/[\s_-]/g, "");
  return WORK_MODES.find((m) => m.toLowerCase().replace(/[\s_-]/g, "") === v);
}

/** Errors for internship dates. `flexible` = bulk rows with their own end date. */
export function dateErrors(start: string, end: string, opts: { flexible: boolean }): string[] {
  if (!isRealDate(start) || !isRealDate(end)) return ["Start and end must be real dates."];
  const errors: string[] = [];
  if (start < EARLIEST_START) errors.push(`Start date is before ${EARLIEST_START.slice(0, 4)}, when the company was established.`);
  if (end < start) errors.push("End date is before the start date.");
  else if (opts.flexible) {
    if (end > internshipEnd(start, MAX_MONTHS)) errors.push(`Internship is longer than ${MAX_MONTHS} months. Check the dates.`);
  } else if (!durationOf(start, end)) errors.push("Internship must be 3 or 6 months.");
  return errors;
}

/** Errors for a certificate: the internship must have ended. */
export function certificateDateErrors(start: string, end: string, issued: string, today: string, opts: { flexible: boolean }): string[] {
  const errors = dateErrors(start, end, opts);
  if (errors.length) return errors;
  if (end > today) errors.push("The internship has not ended yet. A certificate can be issued on or after the end date.");
  if (!isRealDate(issued)) errors.push("Issue date must be a real date.");
  else {
    if (issued < end) errors.push("Issue date cannot be before the end date.");
    if (issued > today) errors.push("Issue date cannot be in the future.");
  }
  return errors;
}

/** Errors for an offer letter's dates. */
export function offerDateErrors(start: string, end: string, letterDate: string, today: string, opts: { flexible: boolean }): string[] {
  const errors = dateErrors(start, end, opts);
  if (!isRealDate(letterDate)) return [...errors, "Letter date must be a real date."];
  if (letterDate > today) errors.push("Letter date cannot be in the future.");
  if (isRealDate(start)) {
    if (start < letterDate) errors.push("Joining date is before the letter date.");
    if (start > addMonths(letterDate, MAX_MONTHS_AHEAD)) errors.push(`Joining date is more than ${MAX_MONTHS_AHEAD} months after the letter date.`);
  }
  return errors;
}

export { isInternshipMonths };
