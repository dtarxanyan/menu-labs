---
id: ML-0037
title: Domain and certificates — menulabs.codart.am on CloudFront
depends_on: [ML-0036]
linked_stories: [ML-0039, ML-0040]
created: 2026-12-25
---

# ML-0037: Domain and certificates — menulabs.codart.am on CloudFront

**Scope:** infra

## What to build
The address the platform is reached at in `dev`, and the CloudFront distribution that
every later story adds its origins to.

- **Partner domain:** `menulabs.codart.am` — MenuLabs, the one partner today.
- **Restaurants:** `<slug>.menulabs.codart.am` — the demo at `demo.menulabs.codart.am`,
  its admin at `demo.menulabs.codart.am/admin`
  ([ADR-0016](../../../architecture/adr/ADR-0016-restaurant-subdomains.md)).
- **DNS stays on Cloudflare**, where the developer's `codart.am` zone is (2026-12-25).
  Two records point at CloudFront: `menulabs.codart.am` and `*.menulabs.codart.am`.
- **One AWS certificate** covers `menulabs.codart.am` and `*.menulabs.codart.am`,
  proven by a DNS record in Cloudflare.
- **One CloudFront distribution** for both names. It serves nothing of the apps yet;
  ML-0039 and ML-0040 add the API, the admin and the Next apps behind it.

The apps resolve the partner and the restaurant from the host name, so they cannot be
tested on CloudFront's default address — that is why this story comes before them.

## Acceptance criteria
- [ ] AC1 — GIVEN the `dev` environment is applied, WHEN `https://menulabs.codart.am` is opened, THEN it is answered by the `dev` CloudFront distribution with a valid certificate for that name
- [ ] AC2 — GIVEN the same, WHEN `https://demo.menulabs.codart.am` (or any `<slug>.menulabs.codart.am`) is opened, THEN it is answered by the same distribution with a valid certificate
- [ ] AC3 — GIVEN the Cloudflare zone, WHEN the two records are read, THEN both are "DNS only", not proxied by Cloudflare
- [ ] AC4 — GIVEN the certificate, WHEN its renewal status is read, THEN it can renew by itself — the validation record stays in place
- [ ] AC5 — GIVEN `terraform plan` on `dev` with no change, WHEN it runs, THEN it reports no changes

## References
- Depends on: ML-0036 — Terraform foundation
- Related: ML-0039, ML-0040 — add their origins to this distribution
- Architecture: [ADR-0016](../../../architecture/adr/ADR-0016-restaurant-subdomains.md) — every restaurant on its own subdomain
- Architecture: [ADR-0035](../../../architecture/adr/ADR-0035-lowest-cost-hosting-on-lambda.md) — CloudFront the one entry point
- Architecture: [infrastructure.md](../../../architecture/infrastructure.md) §3 — Domains and certificates

## Notes

### Decisions this story needs, and that nobody has made yet
1. **Who writes the Cloudflare records** — Terraform, with the Cloudflare provider and a
   token limited to the `codart.am` zone (the token is a secret: never in git or state),
   or the developer by hand.
2. **What the distribution answers before any app is behind it** — needed to check AC1
   and AC2.

### Rules that already apply
- The certificate CloudFront uses lives in **us-east-1** — the one place it can; the AWS
  project allows us-east-1 for exactly this.
- Cloudflare must **not** proxy these names: with the orange cloud on, Cloudflare sits
  in front of CloudFront and the certificates and host names break.
- Cost: the certificate and the DNS are free; CloudFront is inside its free allowance.

### Out of scope
- Attaching more partner domains or a restaurant's own domain, and automating it —
  there is one partner, seeded by hand ([infrastructure.md](../../../architecture/infrastructure.md) §3).
