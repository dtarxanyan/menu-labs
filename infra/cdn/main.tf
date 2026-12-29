data "aws_cloudfront_cache_policy" "caching_disabled" {
  name = "Managed-CachingDisabled"
}

locals {
  placeholder_origin_id = "placeholder"
}

# The one entry point for the partner's domain and all its restaurants (ADR-0035).
resource "aws_cloudfront_distribution" "entry_point" {
  # A distribution has no name of its own; the comment is what the console lists.
  comment         = "menu-labs-${var.environment}-cdn"
  enabled         = true
  aliases         = var.domain_names
  price_class     = var.price_class
  http_version    = "http2and3"
  is_ipv6_enabled = true

  # Spreading it worldwide takes minutes; waiting would only keep the state locked.
  wait_for_deployment = false

  # An origin is required even while no app exists. This one can never be reached, so
  # visitors get the CDN's own error page and no request reaches a stranger's server.
  origin {
    origin_id   = local.placeholder_origin_id
    domain_name = var.placeholder_origin_domain

    custom_origin_config {
      http_port              = 80
      https_port             = 443
      origin_protocol_policy = "https-only"
      origin_ssl_protocols   = ["TLSv1.2"]
    }
  }

  default_cache_behavior {
    target_origin_id       = local.placeholder_origin_id
    viewer_protocol_policy = "redirect-to-https"
    allowed_methods        = ["GET", "HEAD"]
    cached_methods         = ["GET", "HEAD"]
    cache_policy_id        = data.aws_cloudfront_cache_policy.caching_disabled.id
  }

  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }

  viewer_certificate {
    acm_certificate_arn      = var.certificate_arn
    minimum_protocol_version = var.minimum_tls_version
    ssl_support_method       = "sni-only"
  }

  lifecycle {
    # A new distribution gets a new address, and the domain's records, added by hand, would
    # point at nothing.
    prevent_destroy = true

    # The record is added by hand, so a new domain always stops here once. Failing with the
    # record in the message beats waiting for it with the state locked.
    precondition {
      condition     = var.certificate_status == "ISSUED"
      error_message = <<-EOT
        The certificate is ${var.certificate_status}, not ISSUED, so it cannot be used yet.
        Add this record to the domain's DNS, not proxied:
          ${var.validation_record.type} ${var.validation_record.name} -> ${var.validation_record.value}
        When the certificate is issued, apply again.
      EOT
    }
  }
}
