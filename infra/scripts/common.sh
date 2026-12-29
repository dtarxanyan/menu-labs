#!/usr/bin/env bash
# The checks bootstrap.sh and terraform.sh share. Sourced by them, never run on its own.
# Uses only commands macOS, Linux and Git Bash all have (devops.md, Signing in & Running
# Terraform).

readonly default_profile="menu-labs"

infra_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

fail() {
  printf 'Error: %s\n' "$*" >&2
  exit 1
}

# WSL's bash has its own home folder, without the AWS sign-in, and none of the Windows
# variables, so a run from it signs in as nobody or as someone else.
check_not_wsl() {
  if [ -n "${WSL_DISTRO_NAME:-}" ] || grep -qi microsoft /proc/version 2>/dev/null; then
    fail "This is WSL's bash. On Windows, run the script from Git Bash."
  fi
}

check_tools_installed() {
  local tool
  for tool in terraform aws; do
    command -v "$tool" >/dev/null 2>&1 || fail "'$tool' is not installed, or not on PATH."
  done
}

# Prints one quoted value from a .tfvars file. Carriage returns are dropped because
# programs built for Windows end their lines with one.
read_tfvars_value() {
  local tfvars_file="$1" variable_name="$2"
  sed -n "s/^[[:space:]]*${variable_name}[[:space:]]*=[[:space:]]*\"\([^\"]*\)\".*/\1/p" \
    "$tfvars_file" | tr -d '\r' | head -n 1
}

# Sets environment_dir, aws_account_id and aws_region for the environment named. The
# bootstrap names the bucket after the folder and Terraform after the `environment` value;
# if they differ, each would work on a different bucket.
check_environment_exists() {
  local environment="$1"
  case "$environment" in
    '' | *[!a-z0-9-]*) fail "Unknown environment '$environment'. Use a folder name from infra/envs/." ;;
  esac
  environment_dir="$infra_dir/envs/$environment"
  [ -f "$environment_dir/terraform.tfvars" ] ||
    fail "Unknown environment '$environment': infra/envs/$environment/terraform.tfvars does not exist."

  aws_account_id="$(read_tfvars_value "$environment_dir/terraform.tfvars" aws_account_id)"
  aws_region="$(read_tfvars_value "$environment_dir/terraform.tfvars" aws_region)"
  local environment_value
  environment_value="$(read_tfvars_value "$environment_dir/terraform.tfvars" environment)"
  [ "$environment_value" = "$environment" ] ||
    fail "infra/envs/$environment/terraform.tfvars says environment = \"$environment_value\"; it must match the folder name."
  [ -n "$aws_account_id" ] || fail "infra/envs/$environment/terraform.tfvars has no aws_account_id."
  [ -n "$aws_region" ] || fail "infra/envs/$environment/terraform.tfvars has no aws_region."
}

# Terraform's state backend cannot read an `aws login` session, though the provider can;
# short-term keys in the environment serve both (ML-0036, Step 1). Anything the shell
# already set is cleared first, so the run uses this profile and nothing else.
sign_in() {
  local environment="$1" profile="$2"
  unset AWS_PROFILE AWS_DEFAULT_PROFILE AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY \
    AWS_SESSION_TOKEN AWS_CREDENTIAL_EXPIRATION

  # The error is shown, so an ended session and a network failure do not look the same.
  local signed_in_account
  signed_in_account="$(aws sts get-caller-identity --profile "$profile" \
    --query Account --output text 2>&1 | tr -d '\r')" ||
    fail "Profile '$profile' cannot sign in. If the session ended, sign in with: aws login --profile $profile
$signed_in_account"
  [ "$signed_in_account" = "$aws_account_id" ] ||
    fail "Profile '$profile' signs in to account $signed_in_account, but infra/envs/$environment/ belongs to account $aws_account_id."

  local exported_keys
  exported_keys="$(aws configure export-credentials --profile "$profile" --format env |
    tr -d '\r')" || fail "Could not get short-term keys for profile '$profile'."
  eval "$exported_keys"

  printf 'Signed in to account %s with profile %s. Keys valid until %s.\n' \
    "$aws_account_id" "$profile" "${AWS_CREDENTIAL_EXPIRATION:-unknown}"
}

# Replaces the sign-in keys with the Terraform role's. Some services refuse the sign-in keys
# when they need an encryption key on the caller's behalf (devops.md, IAM). The session
# carries the person's sign-in ID, so the audit log can still be traced to who ran Terraform.
switch_to_terraform_role() {
  local environment="$1"
  local role_arn="arn:aws:iam::$aws_account_id:role/menu-labs-$environment-terraform"

  local signed_in_arn
  signed_in_arn="$(aws sts get-caller-identity --query Arn --output text | tr -d '\r')" ||
    fail "Could not read who is signed in."

  # Errors go straight to the screen: mixed into the output, a mere warning would be read as
  # the keys.
  local role_keys
  role_keys="$(aws sts assume-role --role-arn "$role_arn" \
    --role-session-name "${signed_in_arn##*/}" \
    --query 'Credentials.[AccessKeyId,SecretAccessKey,SessionToken,Expiration]' \
    --output text | tr -d '\r')" ||
    fail "Cannot switch to the Terraform role; the reason is above. If this environment has none yet, run: ./infra/scripts/bootstrap.sh $environment"

  read -r AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY AWS_SESSION_TOKEN \
    AWS_CREDENTIAL_EXPIRATION <<<"$role_keys"
  # The last of the four is empty if any is missing.
  [ -n "$AWS_CREDENTIAL_EXPIRATION" ] ||
    fail "Switching to the Terraform role returned incomplete keys. Run the command again."
  export AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY AWS_SESSION_TOKEN AWS_CREDENTIAL_EXPIRATION

  printf 'Working as role %s. Keys valid until %s.\n' \
    "${role_arn##*/}" "$AWS_CREDENTIAL_EXPIRATION"
}

# In this order: each check needs the one before it to have passed.
run_checks() {
  local environment="$1" profile="$2"
  check_not_wsl
  check_tools_installed
  check_environment_exists "$environment"
  sign_in "$environment" "$profile"
}
