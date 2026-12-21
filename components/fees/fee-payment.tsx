"use client";

import * as React from "react";
import { QRCodeSVG } from "qrcode.react";
import { ArrowLeft, CheckCircle2, Loader2, Smartphone } from "lucide-react";
import { fees } from "@/lib/fees";
import { site } from "@/lib/site";

/**
 * Three steps in one page: details -> pay by UPI -> enter UTR.
 * The UTR step saves everything to a Google Form (no backend needed).
 * Details are kept in localStorage so a reload after the UPI app still works.
 */

const STORAGE_KEY = "tkrcet-fee-pending";

type Details = {
  amount: string;
  email: string;
  phone: string;
  name: string;
  rollNo: string;
  branch: string;
  section: string;
  batch: string;
};

type Step = "details" | "pay" | "utr" | "done";

const EMPTY: Details = {
  amount: "",
  email: "",
  phone: "",
  name: "",
  rollNo: "",
  branch: "",
  section: "",
  batch: "",
};

const inputCls =
  "h-11 w-full rounded-xl border border-border bg-background px-3.5 text-sm text-foreground placeholder:text-muted-foreground transition-[border-color,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const primaryBtn =
  "inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-primary px-8 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60";

const outlineBtn =
  "inline-flex h-11 items-center justify-center gap-2 rounded-full border border-border bg-background px-6 text-sm font-medium transition-colors hover:bg-secondary";

function money(v: string): string {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n.toFixed(2) : "0.00";
}

function upiQuery(d: Details, ref: string): string {
  const p = new URLSearchParams({
    pa: fees.upiId,
    pn: fees.payeeName,
    am: money(d.amount),
    cu: "INR",
    tn: `TKRCET Fees ${d.rollNo}`,
    tr: ref,
  });
  return p.toString();
}

function Field({
  label,
  children,
  full,
}: {
  label: string;
  children: React.ReactNode;
  full?: boolean;
}) {
  return (
    <label className={`flex flex-col gap-1.5 text-sm font-medium ${full ? "sm:col-span-2" : ""}`}>
      <span>
        {label} <span className="text-accent">*</span>
      </span>
      {children}
    </label>
  );
}

export function FeePayment() {
  const [step, setStep] = React.useState<Step>("details");
  const [d, setD] = React.useState<Details>(EMPTY);
  const [ref, setRef] = React.useState("");
  const [utr, setUtr] = React.useState("");
  const [error, setError] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [mobile, setMobile] = React.useState<"android" | "ios" | null>(null);

  React.useEffect(() => {
    const ua = navigator.userAgent;
    setMobile(/Android/i.test(ua) ? "android" : /iPhone|iPad|iPod/i.test(ua) ? "ios" : null);
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") as
        | { d: Details; ref: string }
        | null;
      if (saved?.d && saved.ref) {
        setD(saved.d);
        setRef(saved.ref);
        setStep("pay");
      }
    } catch {
      /* ignore corrupt storage */
    }
  }, []);

  const set = (k: keyof Details) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setD((prev) => ({ ...prev, [k]: e.target.value }));

  function startPayment(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const t = Object.fromEntries(
      Object.entries(d).map(([k, v]) => [k, v.trim()]),
    ) as Details;
    if (!(parseFloat(t.amount) >= 1)) return setError("Enter a valid amount.");
    if (!/^\S+@\S+\.\S+$/.test(t.email)) return setError("Enter a valid email address.");
    if (!/^[6-9]\d{9}$/.test(t.phone)) return setError("Enter a valid 10-digit mobile number.");
    setError("");
    const r = `TKR${Date.now()}`;
    setD(t);
    setRef(r);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ d: t, ref: r }));
    setStep("pay");
    if (mobile === "android") {
      window.location.href = `intent://pay?${upiQuery(t, r)}#Intent;scheme=upi;end`;
    }
  }

  async function submitUtr(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const id = utr.trim();
    if (!/^\d{12}$/.test(id)) return setError("UTR must be exactly 12 digits.");
    setError("");
    setBusy(true);
    const E = fees.entries;
    const body = new URLSearchParams();
    body.append(E.amount, d.amount);
    body.append(E.email, d.email);
    body.append(E.phone, d.phone);
    body.append(E.name, d.name);
    body.append(E.rollNo, d.rollNo);
    body.append(E.branch, d.branch);
    body.append(E.section, d.section);
    body.append(E.batch, d.batch);
    body.append(E.utr, id);
    try {
      // no-cors: the response is opaque, but Google Forms still records the entry.
      await fetch(fees.formUrl, { method: "POST", mode: "no-cors", body });
      localStorage.removeItem(STORAGE_KEY);
      setStep("done");
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  function startOver() {
    localStorage.removeItem(STORAGE_KEY);
    setD(EMPTY);
    setUtr("");
    setError("");
    setStep("details");
  }

  const card = "mx-auto w-full max-w-2xl rounded-2xl border border-border bg-card p-6 sm:p-8";

  return (
    <div className="mx-auto w-full max-w-2xl">
      {step === "details" && (
        <form onSubmit={startPayment} noValidate className={card}>
          <h2 className="text-lg font-semibold">Payment details</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <Field label="Amount (₹)" full>
              <input
                required
                type="number"
                inputMode="decimal"
                min={1}
                step="0.01"
                placeholder="Enter amount"
                value={d.amount}
                onChange={set("amount")}
                className={inputCls}
              />
            </Field>
            <Field label="Name">
              <input required value={d.name} onChange={set("name")} placeholder="Your name" className={inputCls} />
            </Field>
            <Field label="Roll No">
              <input required value={d.rollNo} onChange={set("rollNo")} placeholder="Roll number" className={inputCls} />
            </Field>
            <Field label="Email">
              <input
                required
                type="email"
                value={d.email}
                onChange={set("email")}
                placeholder="you@example.com"
                className={inputCls}
              />
            </Field>
            <Field label="Phone">
              <span className="flex">
                <span className="inline-flex h-11 items-center rounded-l-xl border border-r-0 border-border bg-secondary px-3 text-sm text-muted-foreground">
                  +91
                </span>
                <input
                  required
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={d.phone}
                  onChange={set("phone")}
                  placeholder="10-digit mobile"
                  className={`${inputCls} rounded-l-none`}
                />
              </span>
            </Field>
            <Field label="Branch">
              <input required value={d.branch} onChange={set("branch")} placeholder="e.g. CSE" className={inputCls} />
            </Field>
            <Field label="Section">
              <input required value={d.section} onChange={set("section")} placeholder="e.g. A" className={inputCls} />
            </Field>
            <Field label="Batch" full>
              <input required value={d.batch} onChange={set("batch")} placeholder="e.g. 2022-2026" className={inputCls} />
            </Field>
          </div>

          <p className="mt-4 min-h-5 text-sm text-destructive" role="alert">
            {error}
          </p>
          <button
            type="submit"
            className={primaryBtn}
            onClick={(e) => {
              const form = e.currentTarget.form;
              if (form && !form.checkValidity()) {
                e.preventDefault();
                form.reportValidity();
              }
            }}
          >
            Pay ₹ {money(d.amount)}
          </button>
          <p className="mt-4 text-center text-xs text-muted-foreground">
            You will pay with any UPI app (GPay, PhonePe, Paytm, BHIM…). By continuing you agree to share
            these details with {site.name}.
          </p>
        </form>
      )}

      {step === "pay" && (
        <div className={card}>
          <h2 className="text-lg font-semibold">Pay ₹ {money(d.amount)} by UPI</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {d.name} · {d.rollNo} · paying to {fees.payeeName}
          </p>

          {mobile ? (
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {(mobile === "android"
                ? [
                    ["Choose UPI app", `intent://pay?${upiQuery(d, ref)}#Intent;scheme=upi;end`],
                    ["Google Pay", `tez://upi/pay?${upiQuery(d, ref)}`],
                    ["PhonePe", `phonepe://pay?${upiQuery(d, ref)}`],
                    ["Paytm", `paytmmp://pay?${upiQuery(d, ref)}`],
                  ]
                : [
                    ["Google Pay", `gpay://upi/pay?${upiQuery(d, ref)}`],
                    ["PhonePe", `phonepe://pay?${upiQuery(d, ref)}`],
                    ["Paytm", `paytmmp://pay?${upiQuery(d, ref)}`],
                    ["Other UPI app", `upi://pay?${upiQuery(d, ref)}`],
                  ]
              ).map(([label, href]) => (
                <a key={label} href={href} className={outlineBtn}>
                  <Smartphone className="h-4 w-4" aria-hidden="true" />
                  {label}
                </a>
              ))}
            </div>
          ) : (
            <div className="mt-6 flex flex-col items-center gap-3 rounded-xl border border-border bg-background p-6">
              <QRCodeSVG value={`upi://pay?${upiQuery(d, ref)}`} size={192} marginSize={2} />
              <p className="text-center text-sm text-muted-foreground">
                Scan this QR with any UPI app on your phone and pay ₹ {money(d.amount)}.
              </p>
            </div>
          )}

          <p className="mt-4 text-center text-xs text-muted-foreground">
            UPI ID: <span className="font-mono">{fees.upiId}</span>
          </p>

          <div className="mt-6 flex flex-col gap-3">
            <button type="button" className={primaryBtn} onClick={() => setStep("utr")}>
              I have paid — enter UTR ID
            </button>
            <button
              type="button"
              onClick={() => setStep("details")}
              className="inline-flex items-center justify-center gap-2 text-sm text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Edit details
            </button>
          </div>
        </div>
      )}

      {step === "utr" && (
        <form onSubmit={submitUtr} noValidate className={card}>
          <h2 className="text-lg font-semibold">Thank you! Please enter your UTR ID</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            The UTR is the 12-digit UPI transaction / reference number of your payment of ₹{" "}
            {money(d.amount)}. Find it in your UPI app under the payment details (Google Pay: “UPI
            transaction ID”, PhonePe: “UTR”, Paytm: “UPI Ref No”).
          </p>
          <label className="mt-6 flex flex-col gap-1.5 text-sm font-medium">
            <span>
              UTR ID <span className="text-accent">*</span>
            </span>
            <input
              required
              inputMode="numeric"
              autoComplete="off"
              maxLength={12}
              value={utr}
              onChange={(e) => setUtr(e.target.value.replace(/\D/g, ""))}
              placeholder="e.g. 412345678901"
              className={`${inputCls} h-12 font-mono tracking-widest`}
            />
          </label>
          <p className="mt-4 min-h-5 text-sm text-destructive" role="alert">
            {error}
          </p>
          <button type="submit" disabled={busy} className={primaryBtn}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Submit
          </button>
          <button
            type="button"
            onClick={() => setStep("pay")}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to payment
          </button>
        </form>
      )}

      {step === "done" && (
        <div className="mx-auto w-full max-w-2xl rounded-2xl border border-emerald-500/40 bg-emerald-500/5 p-6 sm:p-8">
          <div className="flex items-start gap-3">
            <CheckCircle2
              className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
            <div>
              <h2 className="text-lg font-semibold">Submitted</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Your UTR ID has been recorded. Our team will verify your payment. If you have any
                question, write to{" "}
                <a className="underline underline-offset-4" href={`mailto:${site.email}`}>
                  {site.email}
                </a>{" "}
                or call{" "}
                <a className="underline underline-offset-4" href={site.phoneHref}>
                  {site.phone}
                </a>
                .
              </p>
              <button type="button" onClick={startOver} className={`${outlineBtn} mt-5`}>
                Make another payment
              </button>
            </div>
          </div>
        </div>
      )}

      {step !== "done" && (
        <p className="mt-6 text-center text-sm text-muted-foreground">
          Need help? {site.email} · {site.phone}
        </p>
      )}
    </div>
  );
}
