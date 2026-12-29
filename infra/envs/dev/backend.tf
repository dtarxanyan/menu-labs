# Written out in full: a backend cannot read variables. The bucket is the one
# infra/bootstrap/ creates for this environment; the lock file stops two runs at once.
terraform {
  backend "s3" {
    bucket       = "menu-labs-dev-terraform-state-756917284381"
    key          = "terraform.tfstate"
    region       = "eu-north-1"
    use_lockfile = true
    encrypt      = true
  }
}
