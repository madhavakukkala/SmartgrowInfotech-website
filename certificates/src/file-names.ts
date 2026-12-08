/**
 * PDF file names, exactly the same rule as the earlier system:
 * "&" becomes "and", every run of characters other than A-Z a-z 0-9 becomes "-",
 * no leading or trailing "-".
 */
export function safeFilePart(text: string): string {
  return text.replace(/&/g, "and").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

/** e.g. Ananya-Rao-Python-Developer-Intern-SGIT-2026-PY-7KQ4M9.pdf */
export function certificateFileName(record: { name: string; role: string; id: string }): string {
  return `${safeFilePart(record.name)}-${safeFilePart(record.role)}-${record.id}.pdf`;
}

/** e.g. Ananya-Rao-Offer-Letter-SGIT-OL-2026-7KQ4M9.pdf */
export function offerLetterFileName(letter: { name: string; id: string }): string {
  return `${safeFilePart(letter.name)}-Offer-Letter-${letter.id}.pdf`;
}
