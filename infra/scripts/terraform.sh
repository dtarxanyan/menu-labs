#!/usr/bin/env bash
# Every everyday Terraform run for one environment, after the sign-in checks.
#
#   ./infra/scripts/terraform.sh <env> <command> [args...] [--profile <name>]
#   e.g. ./infra/scripts/terraform.sh dev plan
set -euo pipefail

source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

usage="Usage: terraform.sh <env> <command> [args...] [--profile <name>]"

[ $# -ge 2 ] || fail "$usage"
environment="$1"
shift
profile="$default_profile"
terraform_args=()
while [ $# -gt 0 ]; do
  case "$1" in
    --profile)
      [ $# -ge 2 ] || fail "--profile needs a name. $usage"
      profile="$2"
      shift 2
      ;;
    *)
      terraform_args+=("$1")
      shift
      ;;
  esac
done
[ ${#terraform_args[@]} -gt 0 ] || fail "No Terraform command given. $usage"

run_checks "$environment" "$profile"
switch_to_terraform_role "$environment"

# terraform.tfvars in the environment's folder is read without being named.
cd "$infra_dir"
exec terraform -chdir="envs/$environment" "${terraform_args[@]}"
