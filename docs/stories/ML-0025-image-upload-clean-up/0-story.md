---
id: ML-0025
title: Clean-up of image uploads never confirmed
depends_on: [ML-0017]
linked_stories: []
created: 2026-11-18
---

# ML-0025: Clean-up of image uploads never confirmed

## What to build
The background job of [ADR-0024](../../architecture/adr/ADR-0024-image-service.md): it
removes images that stayed pending after their upload address ran out — from the images
table and from Cloudflare. Taken out of ML-0017 by the developer (2026-11-18), so the
image service could be built before background jobs are designed.

The project has no background job yet. Before this story is planned, `/architecture`
decides how one works, and records it in an ADR and in `nest-dev.md` (Events & Async
Side Effects, TBD today):
- where it runs — the API runs on Lambda, where nothing stays running between requests,
  so a schedule cannot live inside it
  ([ADR-0035](../../architecture/adr/ADR-0035-lowest-cost-hosting-on-lambda.md));
- how it reaches the rows of every restaurant past the scoping and Row-Level Security,
  which let a request see one partner and one restaurant;
- its place in the code, and how it is tested.

## Acceptance criteria
- [ ] AC1 — GIVEN a pending image older than its upload address, WHEN the clean-up runs, THEN it is gone from the table and from Cloudflare

## References
- Depends on: ML-0017 — the images table, the upload address and the images disk
- Architecture: [ADR-0024](../../architecture/adr/ADR-0024-image-service.md),
  [ADR-0010](../../architecture/adr/ADR-0010-partner-as-tenant.md)

## Notes

### Explicitly out of scope
- Deleting images nothing points at (replaced ones) — ADR-0024 open question, with
  the history's retention.
