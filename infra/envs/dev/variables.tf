# No defaults: the values live in terraform.tfvars beside this file, so the environment's
# settings are read in one place.

variable "environment" {
  description = "Environment name, e.g. dev. Part of every name and tag."
  type        = string
}

variable "aws_region" {
  description = "The project's Region; every Regional resource is created in it."
  type        = string
}

variable "aws_account_id" {
  description = "The only account Terraform may change."
  type        = string
}
