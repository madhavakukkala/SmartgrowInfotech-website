/**
 * TKRCET project fees page (/TKRCET-Projects-Fees/).
 *
 * Students pay by UPI (deep link or QR), then enter the UTR, which is saved to
 * a Google Form. Nothing here is secret: the UPI ID is shown to payers anyway
 * and the form accepts anonymous submissions.
 */
export const fees = {
  title: "TKRCET Project Fees",
  upiId: "9573823328-3@axl",
  payeeName: "SMARTGROW INFOTECH PRIVATE LIMITED",
  /** Google Form "formResponse" URL. */
  formUrl:
    "https://docs.google.com/forms/d/e/1FAIpQLSeTR014PjkzK7KhDs2VAS9xtPSkaokHDlOn0RnpifyQ3zO8VQ/formResponse",
  /** Google Form question IDs (entry.xxxx), one per field. */
  entries: {
    amount: "entry.843030998",
    email: "entry.1327815373",
    phone: "entry.491803066",
    name: "entry.238151954",
    rollNo: "entry.228642382",
    branch: "entry.780340547",
    section: "entry.1400907749",
    batch: "entry.309822641",
    utr: "entry.1211500968",
  },
} as const;
