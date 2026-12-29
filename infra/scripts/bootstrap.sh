#!/usr/bin/env bash
# Creates one environment's state bucket and its Terraform role. Run once per environment,
# before anything else in it, and again to apply a change to infra/bootstrap/ or to its
# settings.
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
# Named after the environment, so a state left by one environment's unfinished run is
# never moved into another environment's bucket.
local_state_file="$environment.tfstate"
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

# Points Terraform at this environment's local state file. The move below copies from
# whatever Terraform last used, so it is always set here first, never assumed.
use_local_state() {
  printf 'terraform {\n  backend "local" {\n    path = "%s"\n  }\n}\n' "$local_state_file" \
    >"$local_state_override"
  terraform init -input=false -reconfigure
}

move_local_state_into_bucket() {
  rm -f "$local_state_override"
  terraform init -input=false -migrate-state -force-copy "${backend_config[@]}"
  rm -f "$local_state_file" "$local_state_file.backup"
}

cd "$infra_dir/bootstrap"
trap 'rm -f "$local_state_override"' EXIT

if state_bucket_exists; then
  if [ -f "$local_state_file" ]; then
    # An earlier run created the bucket but stopped before moving its own state into it.
    echo "Finishing an earlier run: moving $local_state_file into $state_bucket."
    use_local_state
    move_local_state_into_bucket
  else
    terraform init -input=false -reconfigure "${backend_config[@]}"
  fi
  terraform apply "${var_files[@]}"
else
  # The bucket that will hold the state does not exist yet, so this one run keeps its
  # state locally, then moves it into the bucket it has just created.
  use_local_state
  terraform apply "${var_files[@]}"
  move_local_state_into_bucket
  echo "State bucket $state_bucket created; its own state is now in it."
fi
