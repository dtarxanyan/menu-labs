output "certificate_arn" {
  description = "The certificate, for whatever serves the domain."
  value       = aws_acm_certificate.partner_domain.arn
}

output "certificate_status" {
  description = "ISSUED once the validation record is found; it cannot be used before."
  value       = aws_acm_certificate.partner_domain.status
}

output "domain_names" {
  description = "Every name the certificate covers."
  value       = [var.partner_domain, "*.${var.partner_domain}"]
}

# A domain and its wildcard are proven by the same record, listed once for each.
output "validation_record" {
  description = "The DNS record that proves the domain. It stays for good: renewal needs it."
  value = one(distinct([
    for option in aws_acm_certificate.partner_domain.domain_validation_options : {
      name  = option.resource_record_name
      type  = option.resource_record_type
      value = option.resource_record_value
    }
  ]))
}
