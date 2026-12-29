output "certificate_validation_record" {
  description = "Add by hand to the domain's DNS, not proxied, and never delete it."
  value       = module.certificates.validation_record
}

output "cdn_domain_name" {
  description = "Point the partner's domain and its wildcard here with a CNAME each, not proxied."
  value       = module.cdn.distribution_domain_name
}
