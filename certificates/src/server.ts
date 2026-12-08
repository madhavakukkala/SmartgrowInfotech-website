// Smart Grow Infotech document issuer: a local-only website for the owner.
//
//   node src/server.ts      ->  http://localhost:5520
//
// - Listens on 127.0.0.1 only and rejects other Host headers (DNS rebinding).
// - Every API call needs a per-run token embedded in the page plus a
//   same-origin request, so other websites open in the browser cannot issue.
// - Single issue: 3 or 6 months only. Bulk upload: rows may give exact dates.
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { COMPANY, verifyUrl } from "./company.ts";
import { paths } from "./config.ts";
import { checkRows, type BulkDefaults, type CheckSummary } from "./bulk/check.ts";
import { readBulkWorkbook } from "./bulk/read.ts";
import { docsLabel, statusLabel } from "./bulk/report.ts";
import { createDocuments } from "./bulk/run.ts";
import { normaliseId, securityCode, verifyCertificateId, verifyRecord } from "./certificates/core.ts";
import { INTERNSHIP_DURATIONS, indiaToday, internshipEnd, isInternshipMonths } from "./certificates/dates.ts";
import { certificateRoles, draftAreas, roleArea } from "./certificates/roles.ts";
import { certificatePdf, createCertificate, createOfferLetter, mailFor, offerLetterPdf } from "./documents.ts";
import { certificateFileName, offerLetterFileName } from "./file-names.ts";
import { TITLES, WORK_MODES, verifyOfferLetterId, verifyOfferLetterRecord } from "./offer-letters/core.ts";
import { findAny, findIssuedCertificate, findIssuedOfferLetter, idTaken, readRegistry, writeRegistry } from "./registry.ts";
import { loadSigner, type Signer } from "./signer.ts";
import {
  canonicalRole,
  certificateDateErrors,
  checkAreas,
  checkCity,
  checkEmail,
  checkName,
  checkRoll,
  clean,
  offerDateErrors,
  parseMode,
  parseTitle,
} from "./validate.ts";

const PORT = Number(process.env.SGIT_ISSUER_PORT || 5520);
const HOST = "127.0.0.1";

function startSigner(): Signer {
  try {
    readFileSync(paths.signature);
    return loadSigner(paths.privateKey);
  } catch (err) {
    console.error(`\n${err instanceof Error ? err.message : err}\n(Signature image expected at ${paths.signature})\n`);
    process.exit(1);
  }
}
const signer = startSigner();

const token = randomBytes(24).toString("base64url");
const page = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "ui.html"), "utf8")
  .replace('"__CONFIG__"', JSON.stringify({ token }).replace(/</g, "\\u003c"))
  .replace(/__COMPANY__/g, COMPANY.short);

// ---------- helpers ----------
type Json = Record<string, unknown>;

function send(res: http.ServerResponse, status: number, body: unknown, type = "application/json; charset=utf-8", extra: Record<string, string> = {}) {
  res.writeHead(status, {
    "Content-Type": type,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "X-Frame-Options": "DENY",
    "Content-Security-Policy":
      "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    ...extra,
  });
  res.end(body instanceof Uint8Array || typeof body === "string" ? body : JSON.stringify(body));
}

async function readBody(req: http.IncomingMessage, limit: number): Promise<Buffer> {
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new HttpError(413, "File too large.");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function readJson(req: http.IncomingMessage): Promise<Json> {
  if (!String(req.headers["content-type"] || "").startsWith("application/json")) throw new HttpError(415, "Expected JSON.");
  return JSON.parse((await readBody(req, 64 * 1024)).toString("utf8")) as Json;
}

const allowedHosts = new Set([`127.0.0.1:${PORT}`, `localhost:${PORT}`]);
function authorised(req: http.IncomingMessage): boolean {
  const origin = req.headers.origin;
  const sameOrigin = !origin || origin === `http://${req.headers.host}`;
  return sameOrigin && req.headers["x-sgit-token"] === token;
}

const str = (v: unknown) => clean(v);

// ---------- single issue (3 or 6 months) ----------
function issueCertificate(body: Json) {
  const today = indiaToday();
  const errors: string[] = [];
  const name = str(body.name);
  const roll = str(body.roll).toUpperCase();
  const email = str(body.email);
  const role = canonicalRole(str(body.role));
  const start = str(body.start);
  const months = body.months;
  const issued = str(body.issued) || today;
  const areas = Array.isArray(body.areas) ? body.areas.map(str).filter(Boolean) : [];
  const n = checkName(name);
  if (n.error) errors.push(n.error);
  const rollError = checkRoll(roll);
  if (rollError) errors.push(rollError);
  const emailError = checkEmail(email);
  if (emailError) errors.push(emailError);
  if (!role) errors.push("Pick a role from the list.");
  if (!isInternshipMonths(months)) errors.push("Duration must be 3 or 6 months.");
  const end = isInternshipMonths(months) && /^\d{4}-\d{2}-\d{2}$/.test(start) ? internshipEnd(start, Number(months)) : "";
  if (end) errors.push(...certificateDateErrors(start, end, issued, today, { flexible: false }));
  else errors.push("Enter a valid start date.");
  const areaError = checkAreas(areas);
  if (areaError) errors.push(areaError);
  if (body.confirm !== true) errors.push("Tick the box to confirm you have checked every detail.");
  if (errors.length) throw new HttpError(400, errors.join("\n"));

  const registry = readRegistry(paths.registry);
  const dup = findIssuedCertificate(registry, { name, roll, role: role!, start, end });
  if (dup) throw new HttpError(409, `Already issued as ${dup.id}. Download it again from the Issued list.`);
  const record = createCertificate(signer, { name, roll, role: role!, start, end, issued, areas }, idTaken(registry));
  registry.certificates.push(email ? { ...record, email } : record);
  writeRegistry(paths.registry, registry);
  console.log(`Issued ${record.id}`);
  return { id: record.id, file: certificateFileName(record) };
}

function issueOfferLetter(body: Json) {
  const today = indiaToday();
  const errors: string[] = [];
  const name = str(body.name);
  const roll = str(body.roll).toUpperCase();
  const email = str(body.email);
  const role = canonicalRole(str(body.role));
  const title = parseTitle(str(body.title));
  const city = str(body.city);
  const mode = parseMode(str(body.mode));
  const start = str(body.start);
  const months = body.months;
  const letterDate = str(body.letterDate) || today;
  const n = checkName(name);
  if (n.error) errors.push(n.error);
  for (const e of [checkRoll(roll), checkEmail(email), checkCity(city)]) if (e) errors.push(e);
  if (!role) errors.push("Pick a role from the list.");
  if (title === undefined) errors.push("Title must be Mr., Ms. or blank.");
  if (!mode) errors.push("Pick the work mode.");
  if (!isInternshipMonths(months)) errors.push("Duration must be 3 or 6 months.");
  const end = isInternshipMonths(months) && /^\d{4}-\d{2}-\d{2}$/.test(start) ? internshipEnd(start, Number(months)) : "";
  if (end) errors.push(...offerDateErrors(start, end, letterDate, today, { flexible: false }));
  else errors.push("Enter a valid joining date.");
  if (body.confirm !== true) errors.push("Tick the box to confirm you have checked every detail.");
  if (errors.length) throw new HttpError(400, errors.join("\n"));

  const registry = readRegistry(paths.registry);
  const dup = findIssuedOfferLetter(registry, { name, roll, role: role!, start });
  if (dup) throw new HttpError(409, `Already issued as ${dup.id}. Download it again from the Issued list.`);
  const record = createOfferLetter(signer, { name, roll, title: title!, city, role: role!, start, end, mode: mode!, letterDate, issued: today }, idTaken(registry));
  registry.offerLetters.push(email ? { ...record, email } : record);
  writeRegistry(paths.registry, registry);
  console.log(`Issued ${record.id}`);
  return { id: record.id, file: offerLetterFileName(record) };
}

function listDocuments() {
  const registry = readRegistry(paths.registry);
  const certs = registry.certificates.map((r) => ({
    kind: "certificate",
    id: r.id,
    name: r.name,
    roll: r.roll ?? "",
    role: r.role,
    start: r.start,
    end: r.end,
    issued: r.issued,
    email: r.email ?? "",
    code: securityCode(r.sig),
    revoked: r.revoked ?? null,
    signatureOk: verifyRecord(r, signer.publicKey),
  }));
  const letters = registry.offerLetters.map((r) => ({
    kind: "offer-letter",
    id: r.id,
    name: r.name,
    roll: r.roll ?? "",
    role: r.role,
    start: r.start,
    end: r.end,
    issued: r.issued,
    email: r.email ?? "",
    code: securityCode(r.sig),
    revoked: r.revoked ?? null,
    signatureOk: verifyOfferLetterRecord(r, signer.publicKey),
  }));
  return [...certs, ...letters].sort((a, b) => (a.issued < b.issued ? 1 : a.issued > b.issued ? -1 : 0));
}

// ---------- bulk ----------
const checks = new Map<string, { file: Buffer; defaults: BulkDefaults; at: number }>();

function bulkView(summary: CheckSummary, skipped: Array<{ sheet: string; reason: string }>) {
  return {
    counts: {
      rows: summary.rows.length,
      certificates: summary.certificates,
      offerLetters: summary.offerLetters,
      problemRows: summary.problemRows,
      alreadyIssued: summary.alreadyIssued,
      notes: summary.notes,
    },
    skipped,
    rows: summary.rows.map((r) => ({
      ref: r.ref,
      name: r.name,
      roll: r.roll,
      role: r.role,
      start: r.start,
      end: r.end,
      docs: docsLabel(r),
      status: statusLabel(r),
      problems: r.problems,
      notes: [...r.notes, ...(r.alreadyCertificate ? [`Has ${r.alreadyCertificate}`] : []), ...(r.alreadyOfferLetter ? [`Has ${r.alreadyOfferLetter}`] : [])],
    })),
  };
}

async function bulkCheck(file: Buffer, defaults: BulkDefaults) {
  const { rows, skipped } = await readBulkWorkbook(file);
  return { summary: checkRows(rows, defaults, readRegistry(paths.registry), indiaToday()), skipped };
}

// ---------- server ----------
const server = http.createServer(async (req, res) => {
  try {
    if (!allowedHosts.has(req.headers.host || "")) return send(res, 421, { error: "Wrong host" });
    const url = new URL(req.url || "/", `http://${req.headers.host}`);
    if (req.method === "GET" && url.pathname === "/") return send(res, 200, page, "text/html; charset=utf-8");
    if (!url.pathname.startsWith("/api/")) return send(res, 404, { error: "Not found" });
    if (!authorised(req)) return send(res, 403, { error: "Forbidden" });
    const route = `${req.method} ${url.pathname}`;

    if (route === "GET /api/meta") {
      return send(res, 200, {
        company: COMPANY.short,
        today: indiaToday(),
        months: INTERNSHIP_DURATIONS,
        modes: WORK_MODES,
        titles: TITLES,
        roles: certificateRoles.map((r) => ({ title: r.title, code: r.code, area: roleArea(r.title), areas: draftAreas(r.title) })),
        output: paths.output,
      });
    }
    if (route === "GET /api/documents") return send(res, 200, { documents: listDocuments() });
    if (route === "POST /api/certificates") return send(res, 201, issueCertificate(await readJson(req)));
    if (route === "POST /api/offer-letters") return send(res, 201, issueOfferLetter(await readJson(req)));

    if (req.method === "GET" && url.pathname.startsWith("/api/pdf/")) {
      const id = normaliseId(decodeURIComponent(url.pathname.slice(9)));
      const found = findAny(readRegistry(paths.registry), id);
      if (!found) throw new HttpError(404, "No such document.");
      const pdf = found.kind === "certificate" ? await certificatePdf(found.record) : await offerLetterPdf(found.record);
      const file = found.kind === "certificate" ? certificateFileName(found.record) : offerLetterFileName(found.record);
      return send(res, 200, pdf, "application/pdf", { "Content-Disposition": `attachment; filename="${file}"` });
    }

    if (req.method === "GET" && url.pathname.startsWith("/api/verify/")) {
      const raw = decodeURIComponent(url.pathname.slice(12));
      const registry = readRegistry(paths.registry);
      const id = normaliseId(raw);
      const result = /-OL-/.test(id) ? verifyOfferLetterId(raw, registry.offerLetters, signer.publicKey) : verifyCertificateId(raw, registry.certificates, signer.publicKey);
      if (result.state === "valid" || result.state === "revoked") {
        const r = result.record;
        return send(res, 200, { state: result.state, id: r.id, code: result.code, name: r.name, roll: r.roll, role: r.role, start: r.start, end: r.end, issued: r.issued, revoked: r.revoked ?? null });
      }
      return send(res, 200, result);
    }

    if (req.method === "GET" && url.pathname.startsWith("/api/mail/")) {
      const found = findAny(readRegistry(paths.registry), normaliseId(decodeURIComponent(url.pathname.slice(10))));
      if (!found) throw new HttpError(404, "No such document.");
      const mail = mailFor(found.kind, found.record);
      return send(res, 200, { to: found.record.email ?? "", ...mail, verify: verifyUrl(found.record.id) });
    }

    if (route === "POST /api/revoke") {
      const body = await readJson(req);
      const reason = str(body.reason).slice(0, 200);
      if (!reason) throw new HttpError(400, "Give a reason for revoking.");
      const registry = readRegistry(paths.registry);
      const found = findAny(registry, str(body.id));
      if (!found) throw new HttpError(404, "No such document.");
      if (found.record.revoked) throw new HttpError(409, "Already revoked.");
      found.record.revoked = { date: indiaToday(), reason };
      writeRegistry(paths.registry, registry);
      console.log(`Revoked ${found.record.id}`);
      return send(res, 200, { ok: true });
    }

    if (route === "POST /api/delete") {
      const body = await readJson(req);
      const id = str(body.id);
      if (str(body.confirmId) !== id) throw new HttpError(400, "Type the document ID to confirm.");
      const registry = readRegistry(paths.registry);
      const before = registry.certificates.length + registry.offerLetters.length;
      registry.certificates = registry.certificates.filter((r) => r.id !== id);
      registry.offerLetters = registry.offerLetters.filter((r) => r.id !== id);
      if (registry.certificates.length + registry.offerLetters.length === before) throw new HttpError(404, "No such document.");
      writeRegistry(paths.registry, registry);
      console.log(`Deleted ${id}`);
      return send(res, 200, { ok: true });
    }

    if (route === "POST /api/bulk/check") {
      const file = await readBody(req, 15 * 1024 * 1024);
      let defaults: BulkDefaults = {};
      try {
        defaults = JSON.parse(String(req.headers["x-bulk-defaults"] || "{}")) as BulkDefaults;
      } catch {
        throw new HttpError(400, "Bad defaults.");
      }
      const { summary, skipped } = await bulkCheck(file, defaults);
      const checkId = randomBytes(12).toString("base64url");
      for (const [k, v] of checks) if (Date.now() - v.at > 3_600_000) checks.delete(k);
      checks.set(checkId, { file, defaults, at: Date.now() });
      return send(res, 200, { checkId, ...bulkView(summary, skipped) });
    }

    if (route === "POST /api/bulk/create") {
      const body = await readJson(req);
      const saved = checks.get(str(body.checkId));
      if (!saved) throw new HttpError(404, "Check the file again first.");
      if (body.confirm !== true) throw new HttpError(400, "Tick the box to confirm.");
      // Check again against the current registry, so nothing is created twice.
      const { summary } = await bulkCheck(saved.file, saved.defaults);
      if (!summary.certificates && !summary.offerLetters) throw new HttpError(400, "Nothing to create: every row has a problem or is already issued.");
      const result = await createDocuments(summary.rows, { signer, registryFile: paths.registry, outputRoot: paths.output, today: indiaToday() });
      checks.delete(str(body.checkId));
      console.log(`Bulk: created ${result.created.length} PDFs in ${result.pdfFolder}`);
      return send(res, result.error ? 500 : 200, {
        created: result.created.length,
        certificates: result.created.filter((e) => e.type === "Certificate").length,
        offerLetters: result.created.filter((e) => e.type === "Offer letter").length,
        notCreated: result.notCreated.length,
        folder: result.pdfFolder,
        log: result.log,
        error: result.error ?? null,
      });
    }

    return send(res, 404, { error: "Not found" });
  } catch (err) {
    if (err instanceof HttpError) return send(res, err.status, { error: err.message });
    console.error(err instanceof Error ? err.message : err);
    return send(res, 500, { error: "Something went wrong. Check the terminal running the issuer." });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`${COMPANY.short} document issuer: http://localhost:${PORT}`);
  console.log(`Registry: ${paths.registry}`);
  console.log(`Bulk output: ${paths.output}`);
});
