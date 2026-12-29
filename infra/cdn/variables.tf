variable "environment" {
  description = "Environment name, e.g. dev. Part of the distribution's name."
  type        = string
}

variable "domain_names" {
  description = "Every name the distribution answers for; the certificate must cover them all."
  type        = list(string)
}

variable "certificate_arn" {
  description = "The certificate shown to visitors."
  type        = string
}

variable "certificate_status" {
  description = "The certificate's status; anything but ISSUED stops the run."
  type        = string
}

variable "validation_record" {
  description = "The DNS record that proves the domain, named in the message when it is missing."
  type = object({
    name  = string
    type  = string
    value = string
  })
}

variable "price_class" {
  description = "Which of the CDN's locations serve the site; fewer cost less."
  type        = string
}

variable "minimum_tls_version" {
  description = "The oldest TLS policy a visitor's browser may use."
  type        = string
}

variable "placeholder_origin_domain" {
  description = "Where requests go before any app is behind the domain. It must never exist."
  type        = string
}
