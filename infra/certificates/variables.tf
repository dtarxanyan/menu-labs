variable "partner_domain" {
  description = "The partner's domain; its restaurants live one level below it."
  type        = string
}

variable "certificate_region" {
  description = "The Region the certificate is created in, which may differ from the project's."
  type        = string
}
