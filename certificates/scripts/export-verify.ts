// Writes output/verify/records.json for the public verify page.
//
//   node scripts/export-verify.ts
//
// Upload the file to the web host OUTSIDE public_html (see README, "Public
// verify page"). Run it again after every issue, revoke or delete.
// Prints counts only, never names.
import { mkdirSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { paths } from "../src/config.ts";
import { CERTIFICATE_PUBLIC_KEY } from "../src/content/public-key.ts";
import { indiaToday } from "../src/certificates/dates.ts";
import { readRegistry } from "../src/registry.ts";
import { buildVerifyFile } from "../src/verify-export.ts";

const { file, skipped } = buildVerifyFile(readRegistry(paths.registry), CERTIFICATE_PUBLIC_KEY, indiaToday());
const folder = path.join(paths.output, "verify");
mkdirSync(folder, { recursive: true });
const target = path.join(folder, "records.json");
writeFileSync(`${target}.tmp`, JSON.stringify(file));
renameSync(`${target}.tmp`, target);

const all = Object.values(file.records);
console.log(`Certificates: ${all.filter((r) => r.kind === "certificate").length}`);
console.log(`Offer letters: ${all.filter((r) => r.kind === "offer-letter").length}`);
console.log(`Revoked (shown as withdrawn): ${all.filter((r) => r.revoked).length}`);
if (skipped) console.log(`Left out, signature does not match: ${skipped}`);
console.log(`File: ${target}`);
console.log("Upload it to the sgit-verify folder next to public_html (not inside it).");
