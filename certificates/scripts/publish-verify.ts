// Makes records.json and uploads it to the web host over SSH, in one step.
//
//   node scripts/publish-verify.ts
//
// Connection details live OUTSIDE the project, in ~/.sgit-certificates/hostinger.json:
//   { "host": "1.2.3.4", "port": 65002, "user": "u123456789",
//     "key": "C:/Users/Admin/.ssh/sgit_hostinger",
//     "folder": "domains/smartgrowinfotech.com/sgit-verify" }
// "folder" is relative to the SSH home and must be NEXT TO public_html, never inside it.
// Prints counts only, never names.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { paths } from "../src/config.ts";

interface UploadConfig {
  host: string;
  port: number;
  user: string;
  key: string;
  folder: string;
}

const configFile = path.join(paths.home, "hostinger.json");
if (!existsSync(configFile)) {
  console.error(`Missing ${configFile}. See the comment at the top of scripts/publish-verify.ts.`);
  process.exit(1);
}
const cfg = JSON.parse(readFileSync(configFile, "utf8")) as UploadConfig;
if (!/^[\w./-]+$/.test(cfg.folder) || cfg.folder.split("/").includes("public_html") || cfg.folder.split("/").includes("..")) {
  console.error('"folder" must be a plain path next to public_html, not inside it.');
  process.exit(1);
}

// 1. Make the file (same as pnpm export-verify).
const exported = spawnSync(process.execPath, [path.join(import.meta.dirname, "export-verify.ts")], { stdio: "inherit" });
if (exported.status !== 0) process.exit(exported.status ?? 1);

// 2. Upload: write to a temp name, then rename, so visitors never see half a file.
const file = path.join(paths.output, "verify", "records.json");
const target = `${cfg.folder}/records.json`;
const remote = `mkdir -p '${cfg.folder}' && chmod 700 '${cfg.folder}' && cat > '${target}.tmp' && chmod 600 '${target}.tmp' && mv '${target}.tmp' '${target}' && wc -c < '${target}'`;
const upload = spawnSync(
  "ssh",
  ["-i", cfg.key, "-p", String(cfg.port), "-o", "BatchMode=yes", "-o", "StrictHostKeyChecking=accept-new", `${cfg.user}@${cfg.host}`, remote],
  { input: readFileSync(file), stdio: ["pipe", "pipe", "inherit"] },
);
if (upload.status !== 0) {
  console.error("Upload failed. Nothing on the website was changed.");
  process.exit(upload.status ?? 1);
}
const bytes = Number(upload.stdout.toString().trim());
const local = readFileSync(file).length;
if (bytes !== local) {
  console.error(`Upload size mismatch (sent ${local} bytes, server has ${bytes}).`);
  process.exit(1);
}
console.log(`Uploaded to the website (${bytes} bytes). The verify page now uses it.`);
