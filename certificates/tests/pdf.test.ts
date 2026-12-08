import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { verifyLabel, verifyUrl } from "../src/company.ts";
import { renderCertificatePdf } from "../src/certificates/pdf.ts";
import { draftAreas } from "../src/certificates/roles.ts";
import { certificateFileName, offerLetterFileName, safeFilePart } from "../src/file-names.ts";
import { renderOfferLetterPdf } from "../src/offer-letters/pdf.ts";
import { TINY_PNG, testKeys } from "./helpers.ts";

const { signer } = testKeys();
const opts = (id: string) => ({ verifyUrl: verifyUrl(id), verifyLabel: verifyLabel(), signaturePng: TINY_PNG });

const cert = signer.certificate({
  id: "SGIT-2026-PY-7KQ4M9",
  name: "Ananya Rao",
  roll: "TEST0001",
  role: "Python Developer Intern",
  start: "2026-06-01",
  end: "2026-08-31",
  issued: "2026-12-04",
  areas: draftAreas("Python Developer Intern"),
});

const letter = signer.offerLetter({
  id: "SGIT-OL-2026-7KQ4M9",
  name: "Ananya Rao",
  roll: "TEST0001",
  title: "Ms.",
  city: "Hyderabad",
  role: "Python Developer Intern",
  start: "2026-12-15",
  end: "2027-03-14",
  mode: "On-site",
  letterDate: "2026-12-05",
  acceptBy: "2026-12-07",
  issued: "2026-12-05",
});

describe("certificate PDF", () => {
  it("renders one A4 landscape page with the verification details", async () => {
    const bytes = await renderCertificatePdf(cert, opts(cert.id));
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(1);
    const { width, height } = doc.getPage(0).getSize();
    expect([Math.round(width), Math.round(height)]).toEqual([842, 595]);
    expect(doc.getSubject()).toContain(cert.id);
    expect(doc.getAuthor()).toBe("Smart Grow Infotech Private Limited");
    expect(bytes.length).toBeLessThan(400_000);
  });

  it("fits very long names and the longest role titles on one page", async () => {
    const long = signer.certificate({ ...cert, name: "Venkata Lakshmi Narasimha Subrahmanya Prasad Varma Kukkala", role: "Retrieval-Augmented Generation (RAG) Intern" });
    expect((await PDFDocument.load(await renderCertificatePdf(long, opts(long.id)))).getPageCount()).toBe(1);
  });
});

describe("offer letter PDF", () => {
  it("renders 6 A4 portrait pages", async () => {
    const bytes = await renderOfferLetterPdf(letter, opts(letter.id));
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(6);
    const { width, height } = doc.getPage(0).getSize();
    expect([Math.round(width), Math.round(height)]).toEqual([595, 842]);
    expect(doc.getSubject()).toContain(letter.id);
    expect(bytes.length).toBeLessThan(500_000);
  });

  it("fits long names and roles", async () => {
    const long = signer.offerLetter({ ...letter, name: "Venkata Lakshmi Narasimha Subrahmanya Prasad Varma Kukkala Reddy", role: "Generative AI / LLM Application Intern" });
    expect((await PDFDocument.load(await renderOfferLetterPdf(long, opts(long.id)))).getPageCount()).toBe(6);
  });
});

describe("file names", () => {
  it("follow the naming rule", () => {
    expect(safeFilePart("Cloud & DevOps Intern")).toBe("Cloud-and-DevOps-Intern");
    expect(safeFilePart("  D'Souza, R. ")).toBe("D-Souza-R");
    expect(certificateFileName(cert)).toBe("Ananya-Rao-Python-Developer-Intern-SGIT-2026-PY-7KQ4M9.pdf");
    expect(offerLetterFileName(letter)).toBe("Ananya-Rao-Offer-Letter-SGIT-OL-2026-7KQ4M9.pdf");
    expect(certificateFileName({ name: "A. Ravi", role: "Generative AI / LLM Application Intern", id: "SGIT-2026-GLA-ABCDEF" })).toBe(
      "A-Ravi-Generative-AI-LLM-Application-Intern-SGIT-2026-GLA-ABCDEF.pdf",
    );
  });
});
