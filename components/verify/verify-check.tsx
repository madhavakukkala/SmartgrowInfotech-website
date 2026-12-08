"use client";

import * as React from "react";
import { CheckCircle2, Loader2, SearchX, ShieldAlert, XCircle } from "lucide-react";
import { site } from "@/lib/site";

/**
 * Checks a certificate or offer letter ID against /api/verify.php, which
 * answers one exact ID at a time. QR codes on the documents link to
 * /verify/<ID>; .htaccess serves this page for those links.
 */

const ID_PATTERN = /^SGIT-(\d{4}-[A-Z]{2,4}|OL-\d{4})-[2-9A-HJKMNP-TV-Z]{6}$/;

type Found = {
  state: "valid" | "revoked";
  id: string;
  kind: "certificate" | "offer-letter";
  name: string;
  roll?: string;
  role: string;
  start: string;
  end: string;
  issued: string;
  code: string;
  revoked?: string;
};

type Result =
  | Found
  | { state: "not-found" | "invalid-format"; id: string }
  | { state: "unavailable" };

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** "2026-06-01" -> "1 June 2026" */
function readable(iso: string | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? "");
  if (!m) return iso ?? "";
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}`;
}

/** Tolerates lowercase, spaces and look-alike dashes. */
function normalise(raw: string): string {
  return raw.trim().toUpperCase().replace(/[‐-―−_]/g, "-").replace(/\s+/g, "");
}

/** ID from /verify/<ID>/ or /verify/?id=<ID>. */
function idFromLocation(): string {
  const query = new URLSearchParams(window.location.search).get("id");
  if (query) return query;
  const m = /\/verify\/([^/?#]+)\/?$/i.exec(window.location.pathname);
  return m ? decodeURIComponent(m[1]) : "";
}

async function lookUp(id: string): Promise<Result> {
  if (!ID_PATTERN.test(id)) return { state: "invalid-format", id };
  try {
    const res = await fetch(`/api/verify.php?id=${encodeURIComponent(id)}`, {
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !type.includes("application/json")) return { state: "unavailable" };
    const data = (await res.json()) as Result;
    return data && typeof data === "object" && "state" in data ? data : { state: "unavailable" };
  } catch {
    return { state: "unavailable" };
  }
}

export function VerifyCheck() {
  const [value, setValue] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [result, setResult] = React.useState<Result | null>(null);

  const check = React.useCallback(async (raw: string) => {
    const id = normalise(raw);
    if (!id) return;
    setValue(id);
    setBusy(true);
    setResult(await lookUp(id));
    setBusy(false);
  }, []);

  React.useEffect(() => {
    const id = idFromLocation();
    if (id) void check(id);
  }, [check]);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const id = normalise(value);
    if (!id) return;
    window.history.replaceState(null, "", `/verify/?id=${encodeURIComponent(id)}`);
    void check(id);
  }

  return (
    <div className="mx-auto w-full max-w-2xl">
      <form onSubmit={onSubmit} className="flex flex-col gap-3 sm:flex-row">
        <label htmlFor="verify-id" className="sr-only">
          Certificate or offer letter ID
        </label>
        <input
          id="verify-id"
          name="id"
          type="text"
          inputMode="text"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="e.g. SGIT-2026-PY-7KQ4M9"
          className="h-12 w-full rounded-xl border border-border bg-background px-4 font-mono text-sm uppercase tracking-wide text-foreground placeholder:normal-case placeholder:tracking-normal placeholder:text-muted-foreground transition-[border-color,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <button
          type="submit"
          disabled={busy || !value.trim()}
          className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-primary px-8 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60"
        >
          {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          Verify
        </button>
      </form>

      <div aria-live="polite" className="mt-8">
        {result && !busy && <ResultCard result={result} />}
      </div>
    </div>
  );
}

function ResultCard({ result }: { result: Result }) {
  if (result.state === "valid" || result.state === "revoked") return <FoundCard r={result} />;

  if (result.state === "not-found") {
    return (
      <Notice icon={SearchX} title="No document found with this ID">
        <p>
          <span className="font-mono">{result.id}</span> is not in our records. Check that you typed it
          exactly as printed. If it is correct and still not found, the document was not issued by{" "}
          {site.name}. Questions: <a className="underline underline-offset-4" href={`mailto:${site.email}`}>{site.email}</a>.
        </p>
      </Notice>
    );
  }

  if (result.state === "invalid-format") {
    return (
      <Notice icon={SearchX} title="That is not a valid ID">
        <p>
          IDs look like <span className="font-mono">SGIT-2026-PY-7KQ4M9</span> (certificate) or{" "}
          <span className="font-mono">SGIT-OL-2026-7KQ4M9</span> (offer letter). You can find it on the document,
          or scan its QR code.
        </p>
      </Notice>
    );
  }

  return (
    <Notice icon={ShieldAlert} title="The check is not available right now">
      <p>Please try again in a few minutes.</p>
    </Notice>
  );
}

function FoundCard({ r }: { r: Found }) {
  const valid = r.state === "valid";
  const doc = r.kind === "offer-letter" ? "offer letter" : "certificate";
  const rows: [string, string][] = [
    ["Name", r.name],
    ...(r.roll ? ([["Roll No.", r.roll]] as [string, string][]) : []),
    [r.kind === "offer-letter" ? "Position" : "Role", r.role],
    ["Internship", `${readable(r.start)} to ${readable(r.end)}`],
    [r.kind === "offer-letter" ? "Letter date" : "Issued on", readable(r.issued)],
    ["Document ID", r.id],
  ];

  return (
    <div
      className={
        valid
          ? "rounded-2xl border border-emerald-500/40 bg-emerald-500/5 p-6"
          : "rounded-2xl border border-red-500/40 bg-red-500/5 p-6"
      }
    >
      <div className="flex items-start gap-3">
        {valid ? (
          <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
        ) : (
          <XCircle className="mt-0.5 h-6 w-6 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
        )}
        <div>
          <h2 className="text-lg font-semibold">
            {valid ? `Genuine ${doc}` : `This ${doc} was withdrawn`}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {valid
              ? `This ${doc} was issued by ${site.name}.`
              : `It was issued by ${site.name} but withdrawn on ${readable(r.revoked)}. It is no longer valid.`}
          </p>
        </div>
      </div>

      <dl className="mt-6 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-[max-content_1fr]">
        {rows.map(([label, text]) => (
          <React.Fragment key={label}>
            <dt className="text-muted-foreground">{label}</dt>
            <dd className={label === "Document ID" ? "font-mono" : "font-medium"}>{text}</dd>
          </React.Fragment>
        ))}
      </dl>

      <div className="mt-6 rounded-xl border border-border bg-background p-4 text-sm">
        <p className="text-muted-foreground">Security code</p>
        <p className="mt-1 font-mono text-lg font-semibold tracking-widest">{r.code}</p>
        <p className="mt-2 text-muted-foreground">
          This must match the security code printed on the document. If the name or the code is
          different, the document has been changed.
        </p>
      </div>
    </div>
  );
}

function Notice({
  icon: Icon,
  title,
  children,
}: {
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" }>;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-amber-500/40 bg-amber-500/5 p-6">
      <div className="flex items-start gap-3">
        <Icon className="mt-0.5 h-6 w-6 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
        <div className="text-sm leading-relaxed text-muted-foreground">
          <h2 className="mb-1 text-lg font-semibold text-foreground">{title}</h2>
          {children}
        </div>
      </div>
    </div>
  );
}
