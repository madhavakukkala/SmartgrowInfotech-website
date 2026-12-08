/**
 * Signs records with the company's private key (~/.sgit-certificates). The key
 * must match the public key in src/content/public-key.ts, or nothing is signed.
 */
import { createPrivateKey, createPublicKey, sign, type KeyObject } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { canonicalPayload, verifyRecord, type CertificateFields, type CertificateRecord } from "./certificates/core.ts";
import { CERTIFICATE_PUBLIC_KEY } from "./content/public-key.ts";
import { offerLetterPayload, verifyOfferLetterRecord, type OfferLetterFields, type OfferLetterRecord } from "./offer-letters/core.ts";

export interface Signer {
  publicKey: string;
  certificate(fields: CertificateFields): CertificateRecord;
  offerLetter(fields: OfferLetterFields): OfferLetterRecord;
}

export function signerFromKey(privateKey: KeyObject, publicKey: string = CERTIFICATE_PUBLIC_KEY): Signer {
  const derived = createPublicKey(privateKey).export({ type: "spki", format: "pem" }).toString().trim();
  if (derived !== publicKey.trim()) throw new Error("The private key does not match the public key in src/content/public-key.ts. Nothing was signed.");
  const sig = (payload: string) => sign(null, Buffer.from(payload, "utf8"), privateKey).toString("base64url");
  return {
    publicKey,
    certificate(fields) {
      const record: CertificateRecord = { ...fields, sig: sig(canonicalPayload(fields)) };
      if (!verifyRecord(record, publicKey)) throw new Error("Signature self-check failed");
      return record;
    },
    offerLetter(fields) {
      const record: OfferLetterRecord = { ...fields, sig: sig(offerLetterPayload(fields)) };
      if (!verifyOfferLetterRecord(record, publicKey)) throw new Error("Signature self-check failed");
      return record;
    },
  };
}

export function loadSigner(privateKeyFile: string): Signer {
  if (!existsSync(privateKeyFile)) throw new Error(`No signing key at ${privateKeyFile}. Run: pnpm keygen`);
  return signerFromKey(createPrivateKey(readFileSync(privateKeyFile)));
}
