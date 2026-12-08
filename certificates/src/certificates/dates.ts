/**
 * Internship dates. An internship lasts 3 or 6 months. The end date is the day
 * before the same date N months later (1 June + 3 months ends 31 August). A
 * certificate can only be issued once the internship has ended.
 */

export const INTERNSHIP_DURATIONS = [3, 6] as const;
export type InternshipMonths = (typeof INTERNSHIP_DURATIONS)[number];

/** The company was established in 2021; no internship starts before that. */
export const EARLIEST_START = "2021-01-01";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (dt: Date) => `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;

/** Today's date in India (YYYY-MM-DD), whatever the computer's time zone. */
export function indiaToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** True for 3 or 6, as a number or a string ("3"). */
export function isInternshipMonths(value: unknown): value is InternshipMonths {
  return (typeof value === "number" || (typeof value === "string" && value.trim() !== "")) && INTERNSHIP_DURATIONS.includes(Number(value) as InternshipMonths);
}

/** Adds calendar months to YYYY-MM-DD, clamping the day (31 Aug + 6 months = 28/29 Feb). */
export function addMonths(date: string, months: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const total = y * 12 + (m - 1) + months;
  const year = Math.floor(total / 12);
  const month = total - year * 12;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return `${year}-${pad(month + 1)}-${pad(Math.min(d, lastDay))}`;
}

export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return iso(new Date(Date.UTC(y, m - 1, d + days)));
}

/**
 * Last day of an internship of `months` starting on `start`: the day before the
 * same date `months` later, or that month's last day when the date does not
 * exist (31 January + 1 month ends 28 February).
 */
export function internshipEnd(start: string, months: number): string {
  const [y, m, d] = start.split("-").map(Number);
  const total = y * 12 + (m - 1) + Number(months);
  const year = Math.floor(total / 12);
  const month = total - year * 12;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  if (d > lastDay) return `${year}-${pad(month + 1)}-${pad(lastDay)}`;
  return iso(new Date(Date.UTC(year, month, d - 1)));
}

/** 3 or 6 when start/end are exactly that long, else null. */
export function durationOf(start: string, end: string): InternshipMonths | null {
  return INTERNSHIP_DURATIONS.find((n) => internshipEnd(start, n) === end) ?? null;
}

/** 2026-10-01 -> "1 October 2026" */
export function readableDate(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** 2026-09-08 -> "08TH SEPTEMBER 2026" (the offer letter's date style). */
export function letterDate(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const suffix = d % 10 === 1 && d !== 11 ? "ST" : d % 10 === 2 && d !== 12 ? "ND" : d % 10 === 3 && d !== 13 ? "RD" : "TH";
  return `${pad(d)}${suffix} ${MONTHS[m - 1].toUpperCase()} ${y}`;
}

/** Number of days from start to end, both included. */
export function daysInclusive(start: string, end: string): number {
  const t = (d: string) => {
    const [y, m, dd] = d.split("-").map(Number);
    return Date.UTC(y, m - 1, dd);
  };
  return Math.round((t(end) - t(start)) / 86_400_000) + 1;
}

const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

/** 42 -> "forty-two" (below one thousand). */
export function numberWords(n: number): string {
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : "");
  return `${ONES[Math.floor(n / 100)]} hundred${n % 100 ? ` and ${numberWords(n % 100)}` : ""}`;
}

export interface DurationText {
  /** "three (3) months", "six (6) weeks", "sixty-four (64) days" */
  long: string;
  /** "3 Months", "6 Weeks", "64 Days" */
  short: string;
  /** "three-month", "six-week", "sixty-four-day" */
  adjective: string;
}

/**
 * How long an internship is, in words: whole months when the dates follow the
 * month rule, else whole weeks, else days.
 */
export function durationText(start: string, end: string): DurationText {
  let n = 0;
  let unit = "day";
  for (let m = 1; m <= 24 && !n; m++) if (internshipEnd(start, m) === end) [n, unit] = [m, "month"];
  if (!n) {
    const days = daysInclusive(start, end);
    [n, unit] = days % 7 === 0 ? [days / 7, "week"] : [days, "day"];
  }
  const plural = n === 1 ? unit : `${unit}s`;
  const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
  return { long: `${numberWords(n)} (${n}) ${plural}`, short: `${n} ${cap(plural)}`, adjective: `${numberWords(n)}-${unit}` };
}
