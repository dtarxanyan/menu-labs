---
story: ML-0036
started: 2026-12-25
last_updated: 2026-12-29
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
| Implement | ✅ |
| Review | ✅ |
| Test | ✅ |
| Document | ✅ |

_⏳ = current phase · ✅ = complete · — = not started · 🚫 = blocked (see Open issues)_

## Plan steps

| Step | Title | Implemented | Verified |
|------|-------|:-----------:|:-------:|
| 1 | Check versions and sign-in | ✅ | ✅ |
| 2 | Keep Terraform's local files out of git | ✅ | ✅ |
| 3 | Bootstrap root: the state bucket | ✅ | ✅ |
| 4 | The `dev` environment root | ✅ | ✅ |
| 5 | The scripts | ✅ | ✅ |
| 6 | Developer runs it on AWS | ✅ | ✅ |
| 7 | How to run it, written down | ✅ | ✅ |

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
Notes: (2026-12-25)
- **Files:** `infra/envs/dev/` — `versions.tf` and `providers.tf` the same as the
  bootstrap's, `variables.tf` (the three shared values, no defaults), `backend.tf`
  (bucket `menu-labs-dev-terraform-state-756917284381`, key `terraform.tfstate`,
  eu-north-1, `use_lockfile = true`, `encrypt = true`), `.terraform.lock.hcl` (from
  `init -backend=false`, identical to the bootstrap's). No resources.
- **Checks:**
  - AC4: `terraform fmt -check -recursive infra` and `terraform validate` pass.
  - AC6: backend Region eu-north-1; provider Region from `terraform.tfvars`.
  - A read-only `plan` on a scratch copy with local state (deleted afterwards): "No
    changes", no prompt for a variable (so `terraform.tfvars` is read on its own), no
    warning about undeclared variables (so `bootstrap.tfvars` is not), and the account
    check passed.
  - AC7: no secret pattern in the `.tf` files.
  - AC1 (state in the bucket), AC2 (locking) and AC3 (clean plan after apply) need the
    bucket, so they are checked in Step 6.

### Step 5 — The scripts
Notes: (2026-12-25)
- **Files:** `infra/scripts/common.sh` (sourced), `bootstrap.sh`, `terraform.sh`. Bash,
  LF; `--profile` may come anywhere after the environment, `menu-labs` by default.
- **`common.sh`:** the four checks in the planned order — WSL (`WSL_DISTRO_NAME` or
  "microsoft" in `/proc/version`; Git Bash's says `MINGW64_NT`), `terraform` and `aws`
  on PATH, `infra/envs/<env>/terraform.tfvars` exists (and the name is only lowercase
  letters, digits and hyphens, so no path can be passed in), the profile signs in to the
  account in that file. Then it clears any AWS profile or keys from the shell, exports
  the profile's short-term keys, and prints the account and when the keys expire — never
  the keys.
- **Carriage returns:** the Windows `aws` ends its output with `\r`; without stripping it
  the account check never matches. Stripped from every `aws` output and from `.tfvars`
  reads.
- **`bootstrap.sh`:** `head-bucket` decides the branch (404 → create; any other error,
  e.g. 403 for a name another account holds, stops). Bucket there → `init -reconfigure`
  with the backend settings, `apply`. No bucket → writes `local_state_override.tf`
  (git-ignored by `*_override.tf`; removed on exit by a trap), `init`, `apply`, removes
  it, `init -migrate-state -force-copy`, deletes the local state. If a run stops after
  the bucket is created but before the move, the next run finds the bucket and a local
  `terraform.tfstate`, and finishes the move first. `apply` asks for confirmation as
  usual.
- **`terraform.sh`:** checks, then `terraform -chdir=envs/<env> <args>`.
- **Checks** (infrastructure testing is TBD in `devops.md`; run by hand, not a committed
  test): `bash -n` on all three. Each check stopped with its own message and exit 1 — no
  arguments (both scripts), no command, unknown argument, `--profile` with no name,
  unknown environment `staging`, `../dev`, `WSL_DISTRO_NAME=Ubuntu`, `terraform` and
  `aws` off PATH, profile `does-not-exist`, account mismatch (a temporary
  `infra/envs/zz-account-mismatch/`, deleted afterwards). `terraform.sh dev validate`
  passes, also with `AWS_PROFILE=does-not-exist` inherited and with `--profile` after
  the command. `shellcheck` is not installed, so it was not run.
- `bootstrap.sh` was not run: it creates the bucket — Step 6, the developer's.
- The developer marks the three scripts executable on commit:
  `git update-index --chmod=+x infra/scripts/*.sh`.

### Step 6 — Developer runs it on AWS
Notes: (2026-12-27)
- **The developer ran** (2026-12-27, reported "all good"): `bootstrap.sh dev`;
  `terraform.sh dev init` and `apply`; `terraform.sh dev plan` and `bootstrap.sh dev`
  again; the lock check.
- **The lock check differs from the plan's wording:** an empty `plan` ends too fast to
  overlap another, so terminal 1 held the lock with `terraform.sh dev console` (it holds
  the state lock while open) and terminal 2 ran `terraform.sh dev plan`.
- **Claude's read-only checks** (AWS CLI, profile `menu-labs`, 2026-12-27):
  - AC1: the bucket holds `terraform.tfstate` (181 bytes — empty, serial 1) and
    `bootstrap/terraform.tfstate` (serial 2; the bucket's 7 resources and the policy
    document). No `*.tfstate*` and no `*_override.tf` under `infra/` outside
    `.terraform/`; both `.terraform/terraform.tfstate` record the `s3` backend with no
    keys in it. No `.tflock` left in the bucket.
  - AC5: bucket `menu-labs-dev-terraform-state-756917284381`; tags `Project=menu-labs`,
    `Environment=dev`, `ManagedBy=terraform`.
  - AC6: bucket location eu-north-1.
  - Settings as designed: versioning Enabled, AES256, all four public access blocks on,
    `BucketOwnerEnforced`, the policy denying `s3:*` without TLS, lifecycle 90 days for
    old versions and 7 for unfinished uploads.
  - AC7: both state files searched for secret, password, private key, access key,
    session token and key-ID patterns — none. The repository searched for AWS key IDs
    and secret or session-token assignments — none.
  - AC2 and AC3 rest on the developer's runs: Claude cannot see a lock refusal or a
    `plan` result after the fact. In the test phase (2026-12-29) Claude saw both: a `plan`
    refused with "Error acquiring the state lock" while `console` held it, and "No
    changes" on both roots.

### Step 7 — How to run it, written down
Notes: (2026-12-27) Docs only; no acceptance criterion, so no tests.
- `.claude/local-development.md` gains a **Terraform** section after "AWS tools for
  Claude": who runs what; what to install (Terraform 1.14 and not later, with the reason;
  AWS CLI 2.32+ and `aws login`; Git Bash on Windows); running from Git Bash or Git's
  bash by full path from PowerShell, never WSL, and that a `.sh` started from PowerShell
  only opens in an editor (hit during Step 5); the two scripts, `--profile`, the checks
  they make; that `dev`'s bucket exists so a new developer starts at `init`; the
  15-minute keys.
- Its opening line said nothing in the file is deployed; reworded to mention Terraform,
  so the file does not contradict its new section.

## Deviations
- (2026-12-25, Step 5, `implement`) The plan's design says the scripts set `AWS_PROFILE`
  after the checks. They export the profile's short-term keys instead
  (`aws configure export-credentials`), because Step 1 found the S3 backend cannot read
  an `aws login` session. This is the fallback the plan and `devops.md` already named;
  the keys last about 15 minutes per run. The developer kept short-term keys over
  long-term ones (2026-12-25).
- (2026-12-27, Step 6, `implement`) The plan checks locking with two `plan`s at once.
  An empty `plan` ends before a second can start, so the lock was held with
  `terraform.sh dev console` instead, and a `plan` run against it.
- (2026-12-29, `review`) Changed after the steps were verified:
  - Step 3, `infra/bootstrap/main.tf`: the lifecycle rule also removes expired delete
    markers, which every run's lock file leaves behind. A read-only `plan` shows 0 to add,
    1 to change in place, 0 to destroy. Applied by the developer the same
    day; the next run says "No changes", and the rule is live on the bucket.
  - Step 5, `bootstrap.sh`: the first run's local state is named after its environment
    (`dev.tfstate`), and finishing an interrupted run points Terraform at that file first.
    Before, one environment's leftover state could be moved into another's bucket.
  - Step 5, `common.sh`: stops when `environment` in `terraform.tfvars` differs from the
    folder name; a failed sign-in shows the AWS error.
  - Step 5: the three scripts marked executable in git (they were committed as 100644).
  - `devops.md`, Signing in: records that the S3 backend cannot read an `aws login`
    session, so the scripts always export short-term keys.
  - `infra/.gitkeep` removed.
  - Checked: `bash -n`, `fmt`, `validate`, `terraform.sh dev validate`; every branch of
    `bootstrap.sh` on a scratch copy with stand-in `aws` and `terraform` commands. The
    interrupted-run path has not run against real AWS.
- (2026-12-29, `document`) Step 5, `bootstrap.sh`: its opening comment said a second run
  changes nothing; it applies any change to `infra/bootstrap/`. Comment only, corrected
  with the developer's OK. <!-- deviations from the plan, story, or (if any) parent spec -->

## Open issues
Found by `review` (2026-12-29), all decided by the developer; none is open:
- ~~Naming inside Terraform and bash is not in `devops.md`~~ — decided 2026-12-29:
  `snake_case`, recorded in `devops.md`, Naming & Tagging. No code changed.
- ~~Testing Infrastructure is TBD in `devops.md`~~ — decided 2026-12-29: the four checks
  this story used, recorded in `devops.md`, Testing Infrastructure. No code changed.
- ~~IAM is TBD in `devops.md`; the state bucket's policy is the first policy written~~ —
  decided 2026-12-29: the policy stays, and refusing non-TLS requests and blocking public
  access is the rule for every bucket (`devops.md`, IAM). Roles stay open until ML-0039.
  No code changed.
- ~~No roadmap item links ML-0036 to ML-0041~~ — decided 2026-12-29: item 24, "Deploy to
  `dev` on AWS", after QR codes; the AI foundation (item 13) and
  the AI waiter (item 18) moved right after it.
- ~~`.terraform.lock.hcl` holds the full checksum for Windows only~~ — decided 2026-12-29:
  Windows, macOS (Apple and Intel) and Linux x86_64, added to both lock files with
  `terraform providers lock` and recorded in `devops.md`, Versions.
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
