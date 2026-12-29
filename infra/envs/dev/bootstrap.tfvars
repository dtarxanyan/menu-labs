# Settings of the state bucket and the Terraform role. Read only by infra/bootstrap/,
# through bootstrap.sh.
state_noncurrent_version_retention_days = 90
state_incomplete_upload_retention_days  = 7

# The role AWS gives every team member with full access to the project.
terraform_role_trusted_role = "managed/AccountFullAccessRole"
