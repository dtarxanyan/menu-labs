# The entry point's settings, read by infra/cdn/.

# North America, Europe and Israel: the cheapest class.
cdn_price_class = "PriceClass_100"

cdn_minimum_tls_version = "TLSv1.2_2021"

# .invalid is reserved and can never exist. Replaced when the frontends come (ML-0040).
cdn_placeholder_origin_domain = "placeholder.invalid"
