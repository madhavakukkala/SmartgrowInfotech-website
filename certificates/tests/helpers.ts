import { generateKeyPairSync } from "node:crypto";
import { mkdtempSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { signerFromKey } from "../src/signer.ts";

/** 1x1 transparent PNG, standing in for the real signature. */
export const TINY_PNG = new Uint8Array(
  Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64"),
);

/** A throwaway key pair: tests never touch the company key. */
export function testKeys() {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const publicPem = publicKey.export({ type: "spki", format: "pem" }).toString().trim();
  return { publicPem, privateKey, signer: signerFromKey(privateKey, publicPem) };
}

export function tempDir(): string {
  return mkdtempSync(path.join(os.tmpdir(), "sgit-test-"));
}
