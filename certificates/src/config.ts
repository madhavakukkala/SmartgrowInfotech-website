import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** Private material lives OUTSIDE the project so it is never committed or shared. */
const home = process.env.SGIT_CERT_HOME || path.join(os.homedir(), ".sgit-certificates");

export const paths = {
  home,
  privateKey: path.join(home, "signing-key.pem"),
  /** Signature with the company stamp, transparent PNG. */
  signature: path.join(home, "signature.png"),
  publicKeyModule: path.join(projectRoot, "src/content/public-key.ts"),
  /** Signed records of every issued document (personal data: git-ignored). */
  registry: process.env.SGIT_CERT_REGISTRY || path.join(projectRoot, "data/registry.json"),
  /** Bulk runs write here: <output>/<date-time>/certificates/ */
  output: process.env.SGIT_CERT_OUTPUT || path.join(projectRoot, "output"),
};
