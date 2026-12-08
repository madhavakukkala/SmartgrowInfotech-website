import { COMPANY } from "../company.ts";
import { durationText, letterDate, readableDate } from "../certificates/dates.ts";
import type { OfferLetterFields } from "./core.ts";

/**
 * The offer letter wording, taken from the owner's Word template
 * (Intern Offer Letter, Smart Grow Infotech). Names print in capitals.
 * Only the person's details, duration, joining date and work mode change.
 */

/** Text run: plain or { b } bold. */
export type Seg = string | { b: string };

const CO = COMPANY.short;

export function locationText(mode: OfferLetterFields["mode"]): string {
  if (mode === "Remote") return "Remote";
  if (mode === "Hybrid") return `${COMPANY.city} (Hybrid)`;
  return COMPANY.city;
}

function basedAt(mode: OfferLetterFields["mode"]): string {
  if (mode === "Remote") return "You will work remotely";
  if (mode === "Hybrid") return `You will work in hybrid mode from ${COMPANY.city}`;
  return `You will be based at ${COMPANY.city}`;
}

export function offerLetterContent(r: Omit<OfferLetterFields, "id" | "issued">) {
  const NAME = r.name.toUpperCase();
  const length = durationText(r.start, r.end);
  const period = length.long;
  const nMonth = length.adjective;
  const role = `“${r.role}”`;
  const dated = letterDate(r.letterDate);
  const joining = readableDate(r.start);

  return {
    dated,
    addressee: [`${r.title ? `${r.title} ` : ""}${NAME},`, ...(r.roll ? [`Roll No. ${r.roll}`] : []), ...(r.city ? [`${r.city}.`] : [])],
    heading: "Internship Offer Letter",
    greeting: `Dear ${NAME},`,
    body: [
      [`Welcome to ${CO}. With reference to your application and subsequent discussions, we are pleased to offer you the position of `, { b: role }, ` at ${CO}.`],
      [
        "The internship will be for a period of ",
        { b: period },
        `. ${basedAt(r.mode)} and will report to the designated manager. Your internship will be effective from your date of joining, `,
        { b: joining },
        ".",
      ],
      ["This is an ", { b: "unpaid internship" }, `. ${CO} does not provide any stipend, salary, allowance, bonus, monetary compensation, or other financial benefits during the internship period.`],
      [
        `The internship is intended to provide practical exposure and learning opportunities in the assigned role. Upon successful completion of the ${nMonth} internship and fulfillment of the applicable internship requirements, you will be provided with an `,
        { b: "Internship Completion Certificate" },
        ` issued by ${CO}.`,
      ],
    ] as Seg[][],
    referTo: [
      [{ b: "Annexure – I:" }, " Internship Details"],
      [{ b: "Annexure – II:" }, " Onboarding Documents"],
      [{ b: "Annexure – III:" }, " Declaration Letter"],
    ] as Seg[][],
    bodyAfter: [
      ["By accepting this offer, you agree to the terms and conditions of the internship. Any request for a change in the joining date must be communicated to ", { b: COMPANY.hrEmail }, " in writing and will be subject to approval by the Company."],
      ["You are required to submit a ", { b: "signed copy of this offer letter" }, " along with the required onboarding documents on the day of joining."],
      ["The offer is subject to verification of the information provided during the recruitment process. If any information provided is found to be misleading or falsified, the Company reserves the right to withdraw the offer or terminate the internship."],
      ["We look forward to welcoming you to ", { b: CO }, " and wish you a successful and valuable learning experience with us."],
    ] as Seg[][],
    termsTitle: "Terms & Conditions of Employment",
    terms: [
      [
        { b: "Working Hours:" },
        " Being a result-oriented company, we believe in flexible timings. Though the official timings are between ",
        { b: "10:00AM to 6.00PM" },
        ", your timings are adjustable, as most of the business meetings are scheduled during these hours. We have a five-day week, but the office is open on Saturdays and Sundays in case you plan to work. Your working hours may be regulated/determined from time to time by the Management.",
      ],
      [{ b: "Leave Eligibility:" }, " You will be eligible for leave as per the applicable Company policies during the internship period. Any leave taken during the internship should be approved by the designated manager."],
      [
        { b: "Internship Period:" },
        " There is a ",
        { b: `${nMonth} internship period` },
        ", during which your performance, conduct, learning, and participation will be evaluated. The internship period may be extended at the discretion of the Management, if required.",
      ],
      [
        { b: "Termination:" },
        " We hope your association with us will be a successful one. However, either party may terminate the internship by providing reasonable written notice. In the event of willful neglect of duties, breach of trust, gross indiscipline, breach of confidentiality, or any other serious dereliction of responsibilities that may be prejudicial to the interests of the Company, the Company has the discretion to terminate the internship forthwith or with such notice as it deems fit.",
      ],
      [
        { b: "Intern Notice Period:" },
        " The intern may discontinue the internship by providing at least ",
        { b: "Thirty (30) days' prior written notice" },
        " to the Company. Upon receiving such notice, the Company may, at its discretion, accept the request and conclude the internship before completion of the notice period.",
      ],
      [{ b: "Medical Benefits:" }, " No medical insurance, medical allowance, reimbursement, or other medical benefits are provided as part of this unpaid internship."],
      [
        { b: "Transfer:" },
        " Though you have been engaged for a specific position, the Company reserves the right to determine any department, establishment, branch, or location in India or abroad to which you may be deputed, transferred, or assigned. This will be subject to the requirements of the Company and the terms applicable to the assignment.",
      ],
      [
        { b: "Salary Revisions:" },
        " As this is an unpaid internship, there is no salary or remuneration applicable during the internship period. Any future employment opportunity, if offered after successful completion of the internship, will be subject to a separate offer and applicable terms and conditions.",
      ],
      [
        { b: "Secrecy:" },
        " During the period of your internship, you will work honestly, faithfully, diligently, and efficiently for the growth of the organization. You are expected to maintain utmost secrecy with regard to the affairs of the Company and shall keep confidential any information, instruments, documents, source code, data, or other information relating to the Company that may come to your knowledge as an intern.",
      ],
      ["You will be required to sign a ", { b: "Proprietary Information and Inventions Agreement" }, " on joining."],
      [
        { b: "General:" },
        " The above terms and conditions are based on Company policies and other rules currently applicable and are subject to amendments and changes from time to time. You will also abide by all other rules and regulations of the Company as shall be in force.",
      ],
      ["In all internship matters, including those not specifically covered here, such as attendance, leave, work assignments, conduct, and other internship-related matters, you will be governed by the rules of the Company framed from time to time."],
      [{ b: CO }, " has the power to modify, alter, and delete any of the above conditions in the interest of the work."],
      ["Please sign and return a copy of this letter confirming your acceptance of the terms and conditions mentioned in this Internship Offer Letter. This offer will expire ", { b: "2 days from the date of this letter" }, "."],
      ["We look forward to welcoming you on board. We wish you a ", { b: "successful, pleasant, and valuable learning experience" }, ` as a member of Team ${CO}.`],
    ] as Seg[][],
    annexure1: [
      ["Intern Name", NAME],
      ...(r.roll ? ([["Roll No.", r.roll]] as [string, string][]) : []),
      ["Position", r.role],
      ["Internship Duration", length.short],
      ["Date of Joining", joining],
      ["Location", locationText(r.mode)],
      ["Stipend", "Nil"],
      ["Monetary Compensation", "Nil"],
      ["Internship Completion Certificate", "Provided upon successful completion"],
    ] as [string, string][],
    annexure1Text: [
      [
        "The internship will be for a period of ",
        { b: period },
        " from the date of joining. During the internship, the intern will receive practical exposure and learning opportunities related to the assigned role of ",
        { b: r.role },
        ".",
      ],
      ["This is an ", { b: "unpaid internship" }, `. ${CO} does not provide any stipend, salary, allowance, bonus, monetary compensation, or other financial benefits during the internship period.`],
      ["Upon successful completion of the internship and fulfillment of the applicable internship requirements, the intern will be provided with an ", { b: "Internship Completion Certificate" }, ` issued by ${CO}.`],
    ] as Seg[][],
    annexure2Docs: [
      "Two copies of your passport-size photograph.",
      "PAN card copy.",
      "Signed hard copy of the Internship Offer Letter.",
      "Copy of Educational Certificates (Graduation, Post Graduation Certificates, or any equivalents).",
      "Valid photo identity proof.",
      "Experience Certificate from previous employers, if applicable.",
      "Passport copy, if available.",
    ],
    annexure2Change:
      "If there is a change in the date of your joining from the date mentioned in your Internship Offer Letter, you are required to inform us in writing. If the revised joining date is accepted, you will receive a confirmation of this acceptance in writing, which you are required to produce at the time of joining.",
    declaration: [
      ["I have read and understood the terms and conditions mentioned in the Internship Offer Letter dated ", { b: dated }, ", and I hereby confirm my acceptance of the same."],
      ["I will be joining ", { b: `${COMPANY.name} – ${COMPANY.city}` }, " as a ", { b: role }, " for a period of ", { b: period }, "."],
      ["I understand and acknowledge that this is an ", { b: "unpaid internship" }, " and that no stipend, salary, allowance, bonus, monetary compensation, or other financial benefits will be provided during the internship period."],
      [
        `I further understand that upon successful completion of the ${nMonth} internship and fulfillment of the applicable internship requirements, I will be provided with an `,
        { b: "Internship Completion Certificate" },
        ` by ${CO}.`,
      ],
      [`I agree to abide by the terms and conditions, rules, policies, and guidelines of ${CO} during the internship period.`],
    ] as Seg[][],
    printName: `Print Name – ${NAME}`,
  };
}
