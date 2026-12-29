# Plan: ML-0037 Domain and certificates — menulabs.codart.am on CloudFront

## Acceptance criteria

- [x] AC1 — GIVEN the `dev` environment is applied, WHEN `https://menulabs.codart.am` is opened, THEN it is answered by the `dev` CloudFront distribution with a valid certificate for that name
- [x] AC2 — GIVEN the same, WHEN `https://demo.menulabs.codart.am` (or any `<slug>.menulabs.codart.am`) is opened, THEN it is answered by the same distribution with a valid certificate
- [x] AC3 — GIVEN the Cloudflare zone, WHEN the two records are read, THEN both are "DNS only", not proxied by Cloudflare
- [x] AC4 — GIVEN the certificate, WHEN its renewal status is read, THEN it can renew by itself — the validation record stays in place
- [x] AC5 — GIVEN `terraform plan` on `dev` with no change, WHEN it runs, THEN it reports no changes

## Design (LLD)

Follows [`devops.md`](../../../../.claude/agents/devops.md): Module Structure, Environment
Separation, Naming & Tagging, Domains & Certificates, Testing Infrastructure.

**Decided by the developer (2026-12-29):**
- The three DNS records are added in Cloudflare **by hand**; Terraform prints them.
- Before the apps exist the site shows **nothing of ours** — CloudFront's own error page.
- CloudFront's access logs and AWS WAF stay **off**; recorded as open in
  [infrastructure.md](../../../architecture/infrastructure.md) §3.
- The certificate's Region is a **setting in a `.tfvars` file**, not written in the code.

**Components:**
- `infra/certificates/` — new. One certificate for `<partner domain>` and
  `*.<partner domain>`, proven by DNS, in the Region it is given. A replacement is created
  before the old one is deleted, because CloudFront refuses to lose the one it uses.
  - Takes: `partner_domain`, `certificate_region`.
  - Gives: `certificate_arn`, `certificate_status`, `domain_names`, `validation_record`
    (name, type, value). Both names share one validation record.
- `infra/cdn/` — new. One CloudFront distribution answering for both names.
  - Takes: `environment`, `domain_names`, `certificate_arn`, `certificate_status`,
    `validation_record`, `price_class`, `minimum_tls_version`,
    `placeholder_origin_domain`.
  - Gives: `distribution_id`, `distribution_domain_name`.
- `infra/envs/dev/` — changed. `main.tf` uses the two folders; `outputs.tf` prints the
  records to add; `variables.tf` declares the new settings, with no defaults.
- **Settings**, all in `infra/envs/dev/`:

  | File | Setting | Value |
  |---|---|---|
  | `certificates.auto.tfvars` | `partner_domain` | `menulabs.codart.am` |
  | | `certificate_region` | `us-east-1` |
  | `cdn.auto.tfvars` | `cdn_price_class` | `PriceClass_100` — North America, Europe and Israel, the cheapest |
  | | `cdn_minimum_tls_version` | `TLSv1.2_2021` — what AWS recommends for public sites |
  | | `cdn_placeholder_origin_domain` | `placeholder.invalid` |

**The distribution:**
- HTTP is redirected to HTTPS; HTTP/2 and HTTP/3; IPv6 on.
- Nothing is cached (AWS's `CachingDisabled` policy, looked up by name). ML-0039 and
  ML-0040 choose caching for each path.
- CloudFront must have somewhere to send requests. The placeholder is a name under
  `.invalid`, which is reserved and can never exist, so CloudFront answers with its own
  error page and no request reaches a stranger's server. ML-0039 and ML-0040 replace it.
- Named by its comment, `menu-labs-dev-cdn` — a distribution has no name of its own — and
  by the default tags.
- Terraform does not wait for CloudFront to spread it worldwide, which takes minutes and
  could outlast the 15-minute sign-in keys.

**Certificate before CloudFront.** CloudFront refuses a certificate that is not issued yet,
and issuing waits for a record added by hand. The distribution therefore checks the
certificate's status first, and otherwise stops with a message that names the record to
add and says to apply again. Terraform never sits waiting with the state locked.

**Flow, on a new environment:**
1. `apply` creates the certificate, then stops and prints the validation record.
2. The developer adds that record in Cloudflare; AWS issues the certificate.
3. `apply` again creates the distribution and prints its address.
4. The developer adds two `CNAME` records to that address: `menulabs` and `*.menulabs`.

For `dev` the two halves are separate steps below, so the first `apply` ends cleanly.

**The existing website on `codart.am` is not touched:** only three new records under
`menulabs` are added. Its certificate covers `codart.am` and `*.codart.am`, one level only,
so it could not serve `demo.menulabs.codart.am`.

**Data:** none. **Secrets:** none.

## Steps

### Step 1 — The certificate
- Scope: infra
- What: `infra/certificates/` (`versions.tf`, `variables.tf`, `main.tf`, `outputs.tf`);
  `infra/envs/dev/`: `main.tf`, `outputs.tf`, `certificates.auto.tfvars`, two more
  variables.
- Verify: `fmt -check` and `validate` pass; a read-only `plan` shows 1 to add — the
  certificate, both names, us-east-1, the three tags.
- AC: AC1, AC2

### Step 2 — Developer creates it and proves the domain
- Scope: infra (the developer runs; Claude checks)
- What:
  1. `./infra/scripts/terraform.sh dev init`, then `dev apply`.
  2. In Cloudflare, zone `codart.am`: add the printed validation record as "DNS only".
- Verify (Claude, read-only): the record is in public DNS; the certificate is `ISSUED` for
  both names. A second `plan` says "No changes".
- AC: AC4

### Step 3 — The CloudFront distribution
- Scope: infra
- What: `infra/cdn/` (`versions.tf`, `variables.tf`, `main.tf`, `outputs.tf`);
  `infra/envs/dev/`: use it in `main.tf`, print its address, `cdn.auto.tfvars`, three more
  variables.
- Verify: `fmt -check` and `validate` pass; a read-only `plan` shows 1 to add with the
  settings above; the certificate check stops a `plan` made with a status that is not
  `ISSUED`.
- AC: AC1, AC2

### Step 4 — Developer creates it and points the names at it
- Scope: infra (the developer runs; Claude checks)
- **Added 2026-12-29, approved by the developer — the Terraform role, first:** `aws login`
  keys cannot create the distribution. `infra/bootstrap/` gets a role for Terraform, and
  `terraform.sh` switches to it (`devops.md`, IAM). The developer runs
  `./infra/scripts/bootstrap.sh dev` before the steps below. If the role does not help, the
  distribution is created from CloudShell and imported, as the certificate was.
- What:
  1. `./infra/scripts/terraform.sh dev init`, then `dev apply`.
  2. In Cloudflare: add `menulabs` and `*.menulabs` as `CNAME` to the printed address, both
     "DNS only".
  3. `dev plan` → "No changes".
- Verify (Claude, read-only):
  - `https://menulabs.codart.am`, `https://demo.menulabs.codart.am` and one made-up
    restaurant name: a valid certificate, and CloudFront's own error page (AC1, AC2).
  - The two names resolve to CloudFront's address, not to Cloudflare's — which is what
    "DNS only" means (AC3).
  - The certificate is in use and AWS marks it eligible for renewal (AC4).
  - `http://` is redirected to `https://`.
  - The developer opens both addresses on a phone with Wi-Fi and VPN off: no certificate
    warning, and the certificate is issued by Amazon. The office network cannot show this
    (see Risks).
- AC: AC1, AC2, AC3, AC4, AC5

### Step 5 — Written down
- Scope: docs
- What:
  - [infrastructure.md](../../../architecture/infrastructure.md): what now exists (the
    certificate, the distribution, the domain), and which "Domains and certificates"
    questions this answers.
  - [`.claude/local-development.md`](../../../../.claude/local-development.md), Terraform: the
    four-step flow for a domain, and that the validation record must never be deleted; the
    Terraform role, and how long its keys last (added 2026-12-29).
- Verify: the developer reads both.
- AC: —

## Risks
- **CloudFront may refuse the placeholder address.** It cannot be checked without creating
  the distribution. If it does, nothing is created and we choose another in Step 4.
- **Office DNS may remember that the names did not exist** for a while after the records
  are added. The checks also ask a public DNS server.
- **The office firewall replaces certificates.** It opens HTTPS to `codart.am` and shows
  its own certificate (found 2026-12-29), and likely does the same for
  `menulabs.codart.am`. The real certificate is checked from outside that network.
- **Changing or replacing the distribution's address** would break the two hand-made
  records. An ordinary change keeps the address; a `plan` that says "destroy" or "replace"
  on the distribution must not be applied.
- **From Step 4 on, the addresses are public.** They show only an error page until ML-0039
  and ML-0040.

## Cost
$0 a month: the certificate is free, and CloudFront's always-free allowance is 1 TB and 10
million requests a month.
