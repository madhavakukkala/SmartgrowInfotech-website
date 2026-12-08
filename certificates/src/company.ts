/**
 * Everything printed about the company lives here, so documents never drift
 * apart. Confirmed by the owner on 7 December 2026. Do not add facts that the
 * owner has not given (registration numbers, awards, clients).
 */
export const COMPANY = {
  /** Legal name, as on the stamp and the offer letter. */
  name: "Smart Grow Infotech Private Limited",
  /** Short name used inside sentences of the offer letter. */
  short: "Smart Grow Infotech",
  /** ID prefix: SGIT-2026-PY-7KQ4M9, SGIT-OL-2026-7KQ4M9. */
  prefix: "SGIT",
  website: "www.smartgrowinfotech.com",
  /** Origin used in QR codes: <origin>/verify/<id>. */
  origin: "https://www.smartgrowinfotech.com",
  address: "Metro Pillar No. 1725, Near Bata Showroom, Madhapur, Hyderabad, Telangana - 500081",
  /** Short location for footers. */
  locality: "Madhapur, Hyderabad",
  city: "Hyderabad",
  phone: "+91 99087 87055",
  hrEmail: "hr@smartgrowinfotech.com",
  infoEmail: "info@smartgrowinfotech.com",
  established: 2021,
  signatory: { name: "Kishore Udatha", designation: "Founder & CEO" },
} as const;

/** Brand colours from smartgrowinfotech.com/brand. */
export const BRAND = {
  teal: "#1690B8",
  orange: "#F18A21",
  navy: "#0B1B2B",
  slate: "#50576B",
  ink: "#212121",
  white: "#FFFFFF",
} as const;

/** Host shown under QR codes, e.g. smartgrowinfotech.com/verify */
export function verifyLabel(origin: string = COMPANY.origin): string {
  return `${origin.replace(/^https?:\/\/(www\.)?/, "").replace(/\/+$/, "")}/verify`;
}

export function verifyUrl(id: string, origin: string = COMPANY.origin): string {
  return `${origin.replace(/\/+$/, "")}/verify/${id}`;
}
