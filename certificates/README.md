# Smart Grow Infotech: certificates and offer letters

Signed internship certificates and offer letters, issued one at a time or in bulk from Excel. Issuing runs only on the owner's computer; the public website only checks IDs (see "Public verify page").

Every document has:

- a random ID: `SGIT-2026-PY-7KQ4M9` for a certificate, `SGIT-OL-2026-7KQ4M9` for an offer letter;
- an Ed25519 signature over every printed field;
- a security code and a QR code pointing to `smartgrowinfotech.com/verify/<ID>`.

Records are kept in `data/registry.json`. A record that is changed without the private key fails verification.

## Daily use

```text
pnpm start            # local website: http://localhost:5520
```

The website has five tabs:

- **Certificate:** single issue, 3 or 6 months. The end date is worked out from the start date. Only for internships that have ended.
- **Offer letter:** single issue, 3 or 6 months.
- **Bulk upload:** upload an `.xlsx`. You see a check table, tick to confirm, and the PDFs are created.
- **Issued:** download, send mail, revoke or delete issued documents.
- **Verify:** check any ID.

Bulk upload also works from the command line:

```text
pnpm bulk check  "C:\path\file.xlsx" [--docs certificate|offer|both] [--role "..."] [--start 01-06-2026] [--months 3]
pnpm bulk create "C:\path\file.xlsx" [same options] --yes
```

- `check` creates nothing. It writes a check table to `output\checks\<date-time>\check.xlsx`.
- `create` makes the PDFs in a new folder, `output\<date-time>\certificates\`, and writes `issued-log.xlsx` next to it.
- Running `create` again skips documents that were already made.

Bulk rows can give exact dates ("20-05-2025 to 30-06-2025", up to 6 months). Single issue allows only 3 or 6 months. College sheets laid out as Batch No. | Roll No. | Student Name | Topic | Duration can be uploaded as they are.

The template is `templates\bulk-upload-template.xlsx`. To rebuild it, run `python make_template.py bulk-upload-template.xlsx` in `templates`. Keep its role list in step with `src/certificates/roles.ts`; a test checks this.

## Public verify page

QR codes point to `smartgrowinfotech.com/verify/<ID>`. That page (`app/verify` in the website) asks `api/verify.php`, which answers one exact ID at a time from a file that is **not in git**.

After every issue, revoke or delete:

```text
pnpm publish-verify    # makes output\verify\records.json and uploads it over SSH
```

It uploads to `domains/smartgrowinfotech.com/sgit-verify/records.json`, next to `public_html` (never inside it). Connection details are in `~/.sgit-certificates/hostinger.json` (not in git); the SSH key is `~/.ssh/sgit_hostinger`, added in hPanel → SSH Access. The terminal shows counts only.

`pnpm export-verify` only makes the file, for a manual upload through hPanel → File Manager to the same folder.

The file has, per ID: name, roll no., role, dates, issue date, security code, and the withdrawal date if revoked. No email, no reason, no signature. Records whose signature does not match are left out.

## Roles

`src/certificates/roles.ts` holds every role, its ID code, and its family. The family gives the 6 draft work areas printed on the certificate.

## Keep private

- `~/.sgit-certificates/` holds the signing key and the signature with the stamp. Back it up privately. Never put it in this folder, git, email or chat.
- `data/`, every `.xlsx` except the template, and every `output` folder hold personal data. They are git-ignored.
- The website listens on 127.0.0.1 only. Never run it on a public server.

## One-time setup (already done)

```text
pnpm install
pnpm keygen      # creates ~/.sgit-certificates/signing-key.pem and src/content/public-key.ts
```

## Checks

```text
pnpm test        # unit tests: signing, dates, roles, PDFs, bulk import, template
pnpm typecheck
pnpm preview     # SAMPLE certificate and offer letter (throwaway key, not registered)
```

## Settings (environment variables)

| Variable | Default | Purpose |
|---|---|---|
| `SGIT_CERT_HOME` | `~/.sgit-certificates` | Folder with the key and signature |
| `SGIT_CERT_REGISTRY` | `data/registry.json` | Registry file |
| `SGIT_CERT_OUTPUT` | `output` | Bulk output folder |
| `SGIT_ISSUER_PORT` | `5520` | Local website port |
