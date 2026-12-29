# The wildcard covers every restaurant, present and future, so nothing is created per
# restaurant (ADR-0016). It reaches one level only, so the partner's own domain is named
# beside it.
resource "aws_acm_certificate" "partner_domain" {
  region                    = var.certificate_region
  domain_name               = var.partner_domain
  subject_alternative_names = ["*.${var.partner_domain}"]
  validation_method         = "DNS"

  # A certificate in use cannot be deleted, so a replacement has to exist first.
  lifecycle {
    create_before_destroy = true
  }
}
