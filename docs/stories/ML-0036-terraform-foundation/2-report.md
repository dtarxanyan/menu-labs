---
story: ML-0036
started: 2026-12-25
last_updated: 2026-12-25
---

# Report: ML-0036 Terraform foundation — state, structure and the dev environment

<!-- Who writes what:
     Frontmatter, Workflow phase, the Plan steps rows, and the "Blocked on:" line
       → the `flow` skill, and nobody else
     Plan steps ticks and Step notes → `implement`
     Deviations → whichever skill deviated
     Open issues → whichever skill found the issue -->

## Workflow phase

| Phase | Status |
|-------|--------|
| Implement | ⏳ |
| Review | — |
| Test | — |
| Document | — |

_⏳ = current phase · ✅ = complete · — = not started · 🚫 = blocked (see Open issues)_

## Plan steps

| Step | Title | Implemented | Verified |
|------|-------|:-----------:|:-------:|
| 1 | Check versions and sign-in | ✅ | ✅ |
| 2 | Keep Terraform's local files out of git | ✅ | ✅ |
| 3 | Bootstrap root: the state bucket | ✅ | — |
| 4 | The `dev` environment root | — | — |
| 5 | The scripts | — | — |
| 6 | Developer runs it on AWS | — | — |
| 7 | How to run it, written down | — | — |

_Implemented = Claude completed code generation for this step._
_Verified = developer reviewed, ran checks, and confirmed the step is done._

## Step notes

### Step 1 — Check versions and sign-in
Notes: (2026-12-25) No files written; the step has no acceptance criterion, so no tests.
Checked in the scratch folder with read-only configs, nothing created in AWS, scratch
deleted afterwards.
- **Installed:** Terraform 1.14.8, AWS CLI 2.33.29. `menu-labs` profile signs in
  (`aws sts get-caller-identity`) to account 756917284381.
- **AWS provider to pin: `6.75.0`** — the newest at the time; installs and runs on
  Terraform 1.14.8.
- **Provider reads the `aws login` session: yes.** `plan` on a config with only
  `aws_caller_identity`, `AWS_PROFILE=menu-labs`, read the account ID.
- **S3 backend reads the `aws login` session: no.** `init` fails with "No valid
  credential sources found"; Terraform 1.14.8 builds in AWS SDK for Go v2 1.39.2, which
  does not know the login session.
- **Fallback works.** With `aws configure export-credentials --profile menu-labs
  --format env` evaluated into the process (`AWS_PROFILE` unset), the backend signed in
  and reached S3 ("bucket does not exist" — the expected answer before the bootstrap).
  So the scripts use the fallback for every run: environment credentials come before a
  profile for the provider too, so one path serves both.
- **The exported keys last about 15 minutes** (expiry ~14 min after export), not the
  whole 12-hour session. A run that takes longer than what is left fails part way.

### Step 2 — Keep Terraform's local files out of git
Notes: (2026-12-25) `.gitignore` gains a Terraform block: `**/.terraform/`, `*.tfstate`,
`*.tfstate.*`, `*.tfplan`, `crash.log`, `crash.*.log`, `*_override.tf`. Nothing else.
- Check (AC7), the one the plan names, since infrastructure testing is still TBD in
  `devops.md`: `git check-ignore` on sample paths under `infra/`. Ignored: a provider
  file and a state file inside `.terraform/`, `terraform.tfstate` and its `.backup`, a
  `.tfplan`, `crash.log`, a dated crash log, `backend_override.tf`. Not ignored: both
  roots' `.terraform.lock.hcl`, a `.tf` file, `terraform.tfvars`, `bootstrap.tfvars`.
- `*_override.tf` also keeps out the temporary file the bootstrap script will write for
  its first local-state run (Step 5), if it is named that way.

### Step 3 — Bootstrap root: the state bucket
Notes: (2026-12-25)
- **Files:** `infra/bootstrap/` — `versions.tf` (Terraform `~> 1.14.0`, AWS provider
  `6.75.0`), `providers.tf` (Region and allowed account from variables, the three default
  tags, no profile), `variables.tf` (five variables, no defaults), `backend.tf` (empty
  `s3`), `main.tf`, `outputs.tf` (`state_bucket_name`), `.terraform.lock.hcl` (from
  `init -backend=false`). `infra/envs/dev/terraform.tfvars` and
  `infra/envs/dev/bootstrap.tfvars`.
- **`main.tf`:** the bucket (`prevent_destroy`), versioning, AES256 encryption, all four
  public access blocks, `BucketOwnerEnforced`, a policy denying `s3:*` when
  `aws:SecureTransport` is false (applied after the public access block), one lifecycle
  rule expiring old versions and aborting unfinished uploads (applied after versioning).
- **Checks** (infrastructure testing is TBD in `devops.md`; these are the ones the ACs
  name):
  - AC4: `terraform fmt -check -recursive infra` passes; `terraform validate` passes.
  - AC5, AC6: a read-only `plan` on a scratch copy with local state (deleted afterwards)
    — 7 to add, 0 to change, 0 to destroy. Name
    `menu-labs-dev-terraform-state-756917284381`; tags `Project=menu-labs`,
    `Environment=dev`, `ManagedBy=terraform` on every taggable resource; Region
    eu-north-1; versioning, encryption, public access block, owner enforced, the TLS
    condition, 90 and 7 days all as designed.
  - AC7: no secret in `infra/` — a search for secret, password, key and token patterns
    finds only a comment.

### Step 4 — The `dev` environment root
Notes:

### Step 5 — The scripts
Notes:

### Step 6 — Developer runs it on AWS
Notes:

### Step 7 — How to run it, written down
Notes:

## Deviations
_None yet._ <!-- deviations from the plan, story, or (if any) parent spec -->

## Open issues
_None yet._
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
