# No defaults: every value lives in infra/envs/<env>/, so an environment's settings are
# read in one place.

variable "environment" {
  description = "Environment name, e.g. dev. Part of every name and tag."
  type        = string
}

variable "aws_region" {
  description = "The project's Region; every Regional resource is created in it."
  type        = string
}

variable "aws_account_id" {
  description = "The only account Terraform may change; also makes the bucket name unique."
  type        = string
}

variable "state_noncurrent_version_retention_days" {
  description = "Days an old version of the state is kept before it is deleted."
  type        = number
}

variable "state_incomplete_upload_retention_days" {
  description = "Days an unfinished upload to the state bucket is kept before it is deleted."
  type        = number
}

variable "terraform_role_trusted_role" {
  description = "The only role that may become the Terraform role: its path and name."
  type        = string
}
