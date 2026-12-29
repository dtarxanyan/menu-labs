#!/usr/bin/env bash
# Creates one environment's state bucket. Run once per environment, before anything else
# in it; safe to run again, when it changes nothing.
#
#   ./infra/scripts/bootstrap.sh <env> [--profile <name>]
set -euo pipefail

source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

usage="Usage: bootstrap.sh <env> [--profile <name>]"

[ $# -ge 1 ] || fail "$usage"
environment="$1"
shift
profile="$default_profile"
while [ $# -gt 0 ]; do
  case "$1" in
    --profile)
      [ $# -ge 2 ] || fail "--profile needs a name. $usage"
      profile="$2"
      shift 2
      ;;
    *) fail "Unknown argument '$1'. $usage" ;;
  esac
done

run_checks "$environment" "$profile"

state_bucket="menu-labs-$environment-terraform-state-$aws_account_id"
# The name ends in _override.tf, so git ignores it if a run is cut short.
local_state_override="local_state_override.tf"
var_files=(
  -var-file="../envs/$environment/terraform.tfvars"
  -var-file="../envs/$environment/bootstrap.tfvars"
)
backend_config=(
  -backend-config="bucket=$state_bucket"
  -backend-config="key=bootstrap/terraform.tfstate"
  -backend-config="region=$aws_region"
  -backend-config="use_lockfile=true"
  -backend-config="encrypt=true"
)

state_bucket_exists() {
  local head_bucket_output
  if head_bucket_output="$(aws s3api head-bucket --bucket "$state_bucket" \
    --region "$aws_region" 2>&1)"; then
    return 0
  fi
  case "$head_bucket_output" in
    *404* | *"Not Found"*) return 1 ;;
    *) fail "Cannot check bucket $state_bucket: $head_bucket_output" ;;
  esac
}

cd "$infra_dir/bootstrap"

if state_bucket_exists; then
  if [ -f terraform.tfstate ]; then
    # An earlier run created the bucket but stopped before moving its own state into it.
    echo "Finishing an earlier run: moving the local state into $state_bucket."
    terraform init -input=false -migrate-state -force-copy "${backend_config[@]}"
    rm -f terraform.tfstate terraform.tfstate.backup
  else
    terraform init -input=false -reconfigure "${backend_config[@]}"
  fi
  terraform apply "${var_files[@]}"
else
  # The bucket that will hold the state does not exist yet, so this one run keeps its
  # state locally, then moves it into the bucket it has just created.
  trap 'rm -f "$local_state_override"' EXIT
  printf 'terraform {\n  backend "local" {}\n}\n' >"$local_state_override"
  terraform init -input=false -reconfigure
  terraform apply "${var_files[@]}"
  rm -f "$local_state_override"
  terraform init -input=false -migrate-state -force-copy "${backend_config[@]}"
  rm -f terraform.tfstate terraform.tfstate.backup
  echo "State bucket $state_bucket created; its own state is now in it."
fi
