module "certificates" {
  source = "../../certificates"

  partner_domain     = var.partner_domain
  certificate_region = var.certificate_region
}

module "cdn" {
  source = "../../cdn"

  environment               = var.environment
  domain_names              = module.certificates.domain_names
  certificate_arn           = module.certificates.certificate_arn
  certificate_status        = module.certificates.certificate_status
  validation_record         = module.certificates.validation_record
  price_class               = var.cdn_price_class
  minimum_tls_version       = var.cdn_minimum_tls_version
  placeholder_origin_domain = var.cdn_placeholder_origin_domain
}

module "secrets" {
  source = "../../secrets"

  environment          = var.environment
  recovery_window_days = var.secrets_recovery_window_days
}
