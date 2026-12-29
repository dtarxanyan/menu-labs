---
story: ML-0037
started: 2026-12-29
last_updated: 2026-12-29
---

# Report: ML-0037 Domain and certificates — menulabs.codart.am on CloudFront

<!-- Who writes what:
     Frontmatter, Workflow phase, the Plan steps rows, and the "Blocked on:" line
       → the `flow` skill, and nobody else
     Plan steps ticks and Step notes → `implement`
     Deviations → whichever skill deviated
     Open issues → whichever skill found the issue -->

## Workflow phase

| Phase | Status |
|-------|--------|
| Implement | ✅ |
| Review | ✅ |
| Test | ✅ |
| Document | ✅ |

_⏳ = current phase · ✅ = complete · — = not started · 🚫 = blocked (see Open issues)_

## Plan steps

| Step | Title | Implemented | Verified |
|------|-------|:-----------:|:-------:|
| 1 | The certificate | ✅ | ✅ |
| 2 | Developer creates it and proves the domain | ✅ | ✅ |
| 3 | The CloudFront distribution | ✅ | ✅ |
| 4 | Developer creates it and points the names at it | ✅ | ✅ |
| 5 | Written down | ✅ | ✅ |

_Implemented = Claude completed code generation for this step._
_Verified = developer reviewed, ran checks, and confirmed the step is done._

## Step notes

### Step 1 — The certificate
Notes: (2026-12-29)
- **Files:** `infra/certificates/` (`versions.tf`, `variables.tf`, `main.tf`,
  `outputs.tf`); `infra/envs/dev/`: `main.tf`, `outputs.tf`,
  `certificates.auto.tfvars`, two variables added.
- The folder's `versions.tf` names the provider but no version: the environment pins it.
- The certificate's status is not printed by `dev`: it changes on its own when AWS issues
  the certificate, and a printed value that changed would stop `plan` from saying "No
  changes".
- **Checks** (`devops.md`, Testing Infrastructure), nothing created in AWS:
  - `fmt -check` and `validate` pass; the provider lock file is unchanged.
  - Read-only `plan`: 1 to add, 0 to change, 0 to destroy — `menulabs.codart.am` and
    `*.menulabs.codart.am` (AC1, AC2), us-east-1, proven by DNS, the three tags.
  - Another domain given: both names follow it. `certificate_region` left out: `plan`
    stops with "No value for required variable".
  - No domain and no Region written in the code, only in `.tfvars`.

### Step 2 — Developer creates it and proves the domain
Notes: (2026-12-29)
- Requested by the developer from CloudShell (Deviations). Checked in AWS: both names,
  DNS validation, RSA 2048, export off, the three tags.
- Import previewed in a temporary copy: 1 to import, 0 to add, 0 to change, 0 to destroy.
- Imported by the developer; `plan` says "No changes".
- The developer added the proof record in Cloudflare as "DNS only". One record proves both
  names; it is in public DNS with the value AWS asked for.
- The certificate is `ISSUED` for both names (AC4), valid until 2027-07-15. `plan` after
  that still says "No changes".
- AWS shows it as not eligible for renewal while no AWS service uses it. Check this again in
  Step 4, once CloudFront does.

### Step 3 — The CloudFront distribution
Notes: (2026-12-29)
- **Files:** `infra/cdn/` (`versions.tf`, `variables.tf`, `main.tf`, `outputs.tf`);
  `infra/envs/dev/`: `main.tf` uses it, `outputs.tf` prints its address
  (`cdn_domain_name`), `cdn.auto.tfvars`, three variables added.
- Only `GET` and `HEAD` are accepted while no app is behind it; the app stories add the
  methods their paths need.
- **Checks** (`devops.md`, Testing Infrastructure), in temporary copies, nothing created:
  - `fmt -check` and `validate` pass; the provider lock file is unchanged.
  - Read-only `plan`: 1 to add, 0 to change, 0 to destroy — both names (AC1, AC2), the
    issued certificate, HTTP redirected to HTTPS, HTTP/2 and 3, IPv6, nothing cached, the
    cheapest price class, `TLSv1.2_2021`, the three tags.
  - Certificate status set to `PENDING_VALIDATION`: `plan` stops, and the message names
    the exact DNS record to add.
  - `cdn_price_class` left out: `plan` stops with "No value for required variable".
  - No domain and no Region written in the code, only in `.tfvars`.
- Not checkable before Step 4: whether CloudFront accepts the placeholder address.

### Step 4 — Developer creates it and points the names at it
Notes: (2026-12-29)
- First `apply` refused; nothing created (Open issues).
- **The Terraform role** (Deviations) — files: `infra/bootstrap/` (`main.tf`,
  `variables.tf`, `outputs.tf`), `bootstrap.tfvars`, `common.sh`, `terraform.sh`.
  Checked before creating it:
  - Read-only `plan` of the bootstrap: 2 to add, 0 to change, 0 to destroy; only the
    full-access team role is trusted.
  - `terraform.sh` without the role: stops and names the command to run.
  - The switch, with a stand-in for the AWS CLI: Terraform gets the role's keys only.
- The developer created the role, then the distribution as that role: `E2ZZSTDCPCWZ8I`,
  `d1q7ovqyqrwk6k.cloudfront.net`. CloudFront accepted the placeholder address.
- The developer added the two records in Cloudflare. `*.menulabs` was first saved as
  proxied, and restaurant addresses failed; switched to "DNS only", they work.
- **Checked by Claude, read-only**, on `menulabs`, `demo.menulabs` and a made-up name:
  - Each is answered by CloudFront with its own error page (502), over a valid certificate
    from Amazon; the serial number matches the one in AWS (AC1, AC2).
  - Each resolves to the distribution's address, not Cloudflare's: "DNS only" (AC3).
  - The certificate is in use and AWS marks it eligible for renewal (AC4).
  - `plan` says "No changes" (AC5).
  - `http://` is redirected to `https://`.
- The developer opened both addresses on a phone, with Wi-Fi and VPN off: no certificate
  warning.

### Step 5 — Written down
Notes: (2026-12-29)
- [infrastructure.md](../../../architecture/infrastructure.md): what is built for `dev` (§1),
  the answered domain questions struck through, and what stays open: automating more
  partners, a restaurant's own domain, a second partner's certificate (§3).
- [local-development.md](../../../../.claude/local-development.md), Terraform: the Terraform
  role and its keys, the four-step flow for a domain.
- [devops.md](../../../../.claude/agents/devops.md): `infra/bootstrap/` also creates the role.
- The four-step flow has not been run from start to finish: `dev`'s certificate was
  requested before the Terraform role existed.

## Deviations
<!-- deviations from the plan, story, or (if any) parent spec -->
- **Step 2, a key created by a check (2026-12-29).** While looking into the refused
  certificate request, Claude looked up the AWS-managed key `aws/acm` in us-east-1 and
  eu-north-1. The lookup was meant to be read-only, but AWS creates that key on its first
  lookup, so both now exist. AWS owns them; they are not in Terraform.
- **Step 2, the certificate is requested outside Terraform and imported (2026-12-29).**
  The plan had `apply` create it; AWS refuses that with `aws login` keys (Open issues).
  The developer chose this way. The console's certificate page is closed for us-east-1 in
  this project, so the developer requested it from CloudShell, which uses the console
  sign-in; that worked the first time. Terraform manages the certificate from the import on.
- **Step 4, a Terraform role added (2026-12-29).** Not in the approved plan; the developer
  approved it after `aws login` keys were refused (Open issues). `infra/bootstrap/` creates
  `menu-labs-dev-terraform`; `terraform.sh` switches to it on every run. The rule is in
  `devops.md`, IAM.
- **Review fixes (2026-12-29)**, after the steps were verified; nothing changes in AWS:
  - Step 4, `common.sh`: a warning from the AWS CLI could be read as the role's keys, and an
    empty answer was accepted. Errors now go to the screen, and incomplete keys stop the run.
  - Step 3, `infra/cdn/`: `prevent_destroy` on the distribution; the unused output
    `distribution_id` removed; the comment on not waiting corrected.
  - Step 5, docs: `bootstrap.sh` also creates the role; the session carries a sign-in ID, not
    a name; the cause under Open issues made exact.
- **Document phase (2026-12-29)**, agreed with the developer: ADR-0016 asked for automated
  domains, and for restaurants' own, before the first deploy; its timing is revised. The
  comment in `cdn.auto.tfvars` (Step 3) now names the right later story.

## Open issues
_None open._ Solved, kept for the record:
- **`aws login` keys cannot use the certificate (2026-12-29).** Solved the same day: the
  distribution was created on the first try with the Terraform role. `apply` was refused twice in
  Step 2 (certificate: "Caller is not authorized to perform action in KMS") and once in
  Step 4 (distribution: "InvalidViewerCertificate", though the certificate is `ISSUED`).
  Nothing was created by any of them.
  - **Cause, from this project's own AWS log:** every refused call carries an `aws login`
    session (`signInSessionArn`). The certificate request that worked used the same role
    from CloudShell, without one, and AWS's follow-up calls to KMS then succeeded.
    The session mark alone is not the cause: the distribution created as the Terraform role
    carries the same mark and was accepted. What is known: keys taken directly from
    `aws login` are refused, the role's keys work. AWS does not document why.
  - **Ruled out:** the `aws/acm` key, the role (AdministratorAccess), the certificate, and an
    AWS-managed policy against `kms:CreateGrant` in us-east-1.
  - **Same in public reports:** hashicorp/terraform-provider-aws#52055 and
    L0nelyG0d/collab-editor#11.
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
