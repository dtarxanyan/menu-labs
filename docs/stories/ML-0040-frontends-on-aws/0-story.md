---
id: ML-0040
title: Frontends on AWS — admin on S3, both Next apps on Lambda, routed by host
depends_on: [ML-0039]
linked_stories: []
created: 2026-12-25
---

# ML-0040: Frontends on AWS — admin on S3, both Next apps on Lambda, routed by host

**Scope:** infra, plus code in the two Next apps

## What to build
The three frontends in `dev`, behind the CloudFront distribution of ML-0037, as
[ADR-0035](../../architecture/adr/ADR-0035-lowest-cost-hosting-on-lambda.md) decided:

| Address | Serves | Runs on |
|---|---|---|
| `menulabs.codart.am/` | `code/partners/` — landing, sign-up, sign-in | Lambda through the Lambda Web Adapter |
| `<slug>.menulabs.codart.am/` | `code/customers/` — the guest menu | Lambda through the Lambda Web Adapter |
| `<slug>.menulabs.codart.am/admin` | `code/admin/` — the staff dashboard | Static on S3 |
| `/api` on any of these | the API (ML-0039) | — |

- The Next apps keep server-side rendering; their unchanging files (`_next/static`) are
  served from S3, so the Lambdas only render pages.
- **Code:** the Next servers **sign** their calls to the API — there is no internal
  network ([ADR-0035](../../architecture/adr/ADR-0035-lowest-cost-hosting-on-lambda.md)).
- The deploy writes the admin's `/admin/config.json` for `dev` (ML-0010).

## Acceptance criteria
- [ ] AC1 — GIVEN `dev` is deployed, WHEN `https://menulabs.codart.am/` is opened, THEN the MenuLabs landing page arrives rendered by the server
- [ ] AC2 — GIVEN the same, WHEN `https://demo.menulabs.codart.am/` is opened, THEN the demo restaurant's menu arrives rendered by the server, with data from the API
- [ ] AC3 — GIVEN the same, WHEN `https://demo.menulabs.codart.am/admin/` is opened, THEN the admin loads and reads its `dev` settings from `/admin/config.json`
- [ ] AC4 — GIVEN the same, WHEN `https://demo.menulabs.codart.am/admin` (no trailing slash) is opened, THEN it reaches the admin as `/admin/` does (ML-0010)
- [ ] AC5 — GIVEN a Next server rendering a page, WHEN it calls the API, THEN the call is signed and answered; the same call unsigned is refused
- [ ] AC6 — GIVEN a page is loaded, WHEN its `_next/static` files are requested, THEN they come from S3, not from the Lambda
- [ ] AC7 — GIVEN a staff member signed in, WHEN they make an edit from the browser (edit mode on the guest page, or the admin), THEN it is saved through `/api` on the page's own host
- [ ] AC8 — GIVEN the Next servers' signing change, WHEN the apps run locally, THEN they work as before
- [ ] AC9 — GIVEN each Next app has been idle, WHEN the first page is opened, THEN the cold-start time is measured and written in `2-report.md`

## References
- Depends on: ML-0039 — API on Lambda (and through it ML-0037, ML-0038)
- Architecture: [ADR-0035](../../architecture/adr/ADR-0035-lowest-cost-hosting-on-lambda.md) — hosting, signed calls
- Architecture: [ADR-0013](../../architecture/adr/ADR-0013-nextjs-guest-menu-ssr.md), [ADR-0014](../../architecture/adr/ADR-0014-partners-signup-app.md) — the Next apps
- Architecture: [ADR-0016](../../architecture/adr/ADR-0016-restaurant-subdomains.md) — addresses
- Architecture: [infrastructure.md](../../architecture/infrastructure.md) §3 — Rendering services, Runtime
- Patterns: [`devops.md`](../../../.claude/agents/devops.md); [`react-dev.md`](../../../.claude/agents/react-dev.md)

## Notes

### Known catch — the browser's host may not reach the Next servers
The same as ML-0039: a Lambda function URL behind CloudFront does not normally get the
browser's `Host`, and both Next apps resolve the partner or the restaurant from it
(`proxy.ts`, the server API clients). Whatever ML-0039 decides for the API should serve
here too. To verify before planning on it.

### Decisions this story needs, and that nobody has made yet
1. **Routing by host in CloudFront** — the partner domain to `partners`, each
   `*.menulabs.codart.am` to `customers`, `/admin*` to S3, `/api*` to the API.
2. **How the Next servers sign their calls** — AWS's signing library in the two server
   API clients, and what `INTERNAL_API_ADDRESS` holds.
3. **Page caching** — none, or keyed per host; and what invalidates it when a menu
   changes.
4. **How the end user's cookies reach the API through the Next server** (ADR-0013's open
   question).
5. **Memory and timeout** of each Next Lambda; the image-or-zip and CPU answers of
   ML-0039 apply.

### Rules that already apply
- No code changes for hosting beyond signing the API calls; server rendering stays
  ([ADR-0013](../../architecture/adr/ADR-0013-nextjs-guest-menu-ssr.md)).
- One admin build serves every environment; only `config.json` differs (ML-0010).
- Claude writes the Terraform; the developer runs `apply`.
