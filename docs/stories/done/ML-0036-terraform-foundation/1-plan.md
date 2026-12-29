# Plan: ML-0036 Terraform foundation — state, structure and the dev environment

## Acceptance criteria

- [x] AC1 — GIVEN `/infra/` and the `dev` environment, WHEN `terraform init` runs, THEN the state is stored remotely in the AWS project, not on the developer's machine
- [x] AC2 — GIVEN one run holds the state, WHEN a second run starts on the same environment, THEN the second is refused until the first ends (locking)
- [x] AC3 — GIVEN the `dev` environment is applied, WHEN `terraform plan` runs again with no change, THEN it reports no changes
- [x] AC4 — GIVEN `/infra/`, WHEN `terraform fmt -check` and `terraform validate` run, THEN both pass
- [x] AC5 — GIVEN every resource this story creates, WHEN its name and tags are read, THEN they follow the Naming & Tagging pattern recorded in `devops.md`
- [x] AC6 — GIVEN every Regional resource this story creates, WHEN its Region is read, THEN it is eu-north-1
- [x] AC7 — GIVEN the repository and the Terraform state, WHEN they are searched, THEN no secret value is in either

## Design (LLD)

Follows the patterns decided on 2026-12-25 in [`devops.md`](../../../../.claude/agents/devops.md):
Module Structure, Environment Separation, State & Locking, Naming & Tagging, Signing in &
Running Terraform, Versions.

- **Components:**
  - `infra/bootstrap/` — new root. Creates one environment's state bucket. Backend is
    `s3` with no settings in the file; the script passes them per environment.
  - `infra/envs/dev/` — new root, the `dev` environment. S3 backend written out in full.
    No resources yet; later stories add their folders and use them from here.
  - `infra/envs/dev/terraform.tfvars` — what every folder shares:
    `environment = "dev"`, `aws_region = "eu-north-1"`, `aws_account_id`. Both roots read
    it. The account ID is not a secret.
  - `infra/envs/dev/bootstrap.tfvars` — the state bucket's settings:
    `state_noncurrent_version_retention_days = 90`,
    `state_incomplete_upload_retention_days = 7`. Only the bootstrap reads it.
  - No variable has a default in the code; every value is in these files.
  - `infra/scripts/common.sh` — the checks both scripts share.
  - `infra/scripts/bootstrap.sh <env> [--profile <name>]` — creates the env's bucket once.
  - `infra/scripts/terraform.sh <env> <command> [args…] [--profile <name>]` — every
    everyday run.
- **The state bucket** (`infra/bootstrap/main.tf`), `menu-labs-<env>-terraform-state-<account id>`:
  - versioning on;
  - encryption with S3-managed keys (free; a KMS key costs $1 a month and adds nothing
    here);
  - all public access blocked; the bucket owner owns every object (no ACLs);
  - a bucket policy that refuses any request not over TLS;
  - old versions of the state, and unfinished uploads, deleted after the days set in
    `bootstrap.tfvars` (90 and 7 for `dev`) — keeps cost flat;
  - `prevent_destroy`, so Terraform will not delete the state by accident.
- **Both roots:** `versions.tf` (Terraform `~> 1.14.0`, AWS provider exact),
  `providers.tf` (region from `aws_region`, `allowed_account_ids = [var.aws_account_id]`,
  default tags `Project=menu-labs`, `Environment=<env>`, `ManagedBy=terraform`, no
  profile), `variables.tf` (the three values above), `.terraform.lock.hcl` committed.
- **Script checks** (`common.sh`), in order, each stopping with a clear message:
  1. not running in WSL;
  2. `terraform` and `aws` are installed;
  3. `infra/envs/<env>/` exists;
  4. the profile signs in (`aws sts get-caller-identity`) and its account is the one in
     `terraform.tfvars`.
  The script then sets `AWS_PROFILE` itself — nothing is inherited from the shell.
- **Bootstrap flow** (`bootstrap.sh dev`):
  1. Run the checks.
  2. **Bucket already there** → connect to it and `apply`. Nothing changes; safe to re-run.
  Both cases read `terraform.tfvars` and `bootstrap.tfvars` from `infra/envs/<env>/`.
  3. **No bucket** → write a temporary file that makes this run use local state, `init`,
     `apply` (creates the bucket), delete that file, `init -migrate-state` to move the
     state into `bootstrap/terraform.tfstate` in the bucket, delete the local copy.
- **Everyday flow** (`terraform.sh dev plan`): run the checks, then
  `terraform -chdir=infra/envs/dev <command> [args]`. `plan` and `apply` get
  `-var-file` automatically (the file sits in that folder).
- **Data:** none.
- **Who runs what:** Claude writes the files and runs `fmt`, `validate`, and read-only
  checks. **The developer runs `bootstrap.sh`, `plan` and `apply`.**

## Steps

### Step 1 — Check versions and sign-in
- Scope: infra
- What: find the current AWS provider version to pin. In the scratch folder, with a
  read-only config (`aws_caller_identity`, no resources, no state in AWS), check that
  Terraform 1.14 and that provider both read the `menu-labs` profile's `aws login`
  session — the provider and the S3 backend separately. If either cannot, the scripts get
  the fallback (`aws configure export-credentials`), already decided.
- Verify: the result and the pinned version written in the step notes.
- AC: — (makes AC1 possible)

### Step 2 — Keep Terraform's local files out of git
- Scope: infra
- What: add to `.gitignore`: `.terraform/` folders, `*.tfstate`, `*.tfstate.*`,
  `*.tfplan`, `crash.log`, `crash.*.log`, `*_override.tf`. `.terraform.lock.hcl` stays
  committed.
- Verify: `git check-ignore` matches each of them; the lock file is not ignored.
- AC: AC7

### Step 3 — Bootstrap root: the state bucket
- Scope: infra
- What: `infra/bootstrap/` — `versions.tf`, `providers.tf`, `variables.tf`, `backend.tf`
  (empty `s3` backend), `main.tf` (the bucket and its settings above), `outputs.tf` (the
  bucket name). `infra/envs/dev/terraform.tfvars` with `dev`'s three shared values, and
  `infra/envs/dev/bootstrap.tfvars` with the bucket's two settings.
- Verify: `terraform fmt -check` and `terraform validate` (after `init -backend=false`)
  pass.
- AC: AC4, AC5, AC6, AC7

### Step 4 — The `dev` environment root
- Scope: infra
- What: `infra/envs/dev/` — `versions.tf`, `providers.tf`, `variables.tf`, `backend.tf`
  (bucket `menu-labs-dev-terraform-state-<account id>`, key `terraform.tfstate`,
  `use_lockfile = true`, `encrypt = true`, eu-north-1).
- Verify: `terraform fmt -check` and `terraform validate` pass.
- AC: AC1, AC3, AC4, AC6

### Step 5 — The scripts
- Scope: infra
- What: `infra/scripts/common.sh`, `bootstrap.sh`, `terraform.sh`, as designed above.
  Bash, only commands macOS, Linux and Git Bash all have; LF line endings (already set by
  `.gitattributes`).
- Verify: each check fails with its message when its condition is broken (unknown env,
  wrong profile, account mismatch, a WSL marker); `terraform.sh dev validate` passes.
  The developer marks the scripts executable in git on commit (`git update-index --chmod=+x`).
- AC: AC1, AC2

### Step 6 — Developer runs it on AWS
- Scope: infra (the developer runs; Claude checks)
- What, run from Git Bash:
  1. `./infra/scripts/bootstrap.sh dev`
  2. `./infra/scripts/terraform.sh dev init`, then `./infra/scripts/terraform.sh dev apply`
  3. `./infra/scripts/terraform.sh dev plan` → "No changes"; `bootstrap.sh dev` again →
     no changes
  4. Two `plan`s at once in two terminals → the second refused with a lock error
- Verify (Claude, read-only): the two state files are in the bucket and none on disk
  (AC1); the bucket's name, tags, Region, versioning, encryption, public access block and
  TLS policy match (AC5, AC6); the repository and both state files searched for secrets —
  none (AC7).
- AC: AC1, AC2, AC3, AC5, AC6, AC7

### Step 7 — How to run it, written down
- Scope: docs
- What: a Terraform section in [`.claude/local-development.md`](../../../../.claude/local-development.md):
  what to install (Terraform 1.14, AWS CLI v2, Git Bash on Windows), the two scripts,
  and the WSL warning.
- Verify: the developer reads it and confirms it matches what they ran in Step 6.
- AC: —

## Risks
- **Infrastructure test rules are still TBD** in `devops.md` (Testing Infrastructure).
  This story uses the checks its own acceptance criteria name — `fmt`, `validate`, a
  clean `plan` — and adds no lint tools.
- If the `aws login` session is not readable (Step 1), every run goes through the
  fallback. It works, but the sign-in lasts only as long as the session.
