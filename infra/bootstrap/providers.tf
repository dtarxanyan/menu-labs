# No profile here: the scripts sign in, so CI can sign in its own way with no code
# change. allowed_account_ids stops a wrong sign-in before anything changes.
provider "aws" {
  region              = var.aws_region
  allowed_account_ids = [var.aws_account_id]

  default_tags {
    tags = {
      Project     = "menu-labs"
      Environment = var.environment
      ManagedBy   = "terraform"
    }
  }
}
