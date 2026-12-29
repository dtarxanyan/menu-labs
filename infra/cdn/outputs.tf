output "distribution_domain_name" {
  description = "The distribution's own address, which the domain's DNS records point at."
  value       = aws_cloudfront_distribution.entry_point.domain_name
}
