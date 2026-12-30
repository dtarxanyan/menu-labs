# No defaults: the values live in the .tfvars files beside this one, so the environment's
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

variable "partner_domain" {
  description = "The partner's domain; its restaurants live one level below it."
  type        = string
}

variable "certificate_region" {
  description = "The Region the certificate is created in, which may differ from the project's."
  type        = string
}

variable "cdn_price_class" {
  description = "Which of the CDN's locations serve the site; fewer cost less."
  type        = string
}

variable "cdn_minimum_tls_version" {
  description = "The oldest TLS policy a visitor's browser may use."
  type        = string
}

variable "cdn_placeholder_origin_domain" {
  description = "Where requests go before any app is behind the domain. It must never exist."
  type        = string
}

variable "secrets_recovery_window_days" {
  description = "How many days a deleted secret can still be brought back."
  type        = number
}
