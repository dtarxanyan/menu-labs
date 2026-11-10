# ADR-0004: AI pipeline runs serverless on Lambda, called directly by the client, executing through the NestJS API

- **Status:** accepted
- **Date:** 2026-07-02
- **Deciders:** <owner>

## Context

Voice/text is the primary interface on both guest and admin sides: the AI turns
natural-language intent (any language) into the API operations the backend already
exposes. The PRD requires the AI backend to be **swappable** (AWS Agents/Bedrock
today, something else tomorrow) and kept behind an abstraction layer. AI workloads
are bursty and stateless per request, so paying for always-on capacity is wasteful.
The developer prefers a **cheap, native/low-code AWS AI option** (or a **minimal
Node.js orchestrator**) and prefers clients to **call the AI directly** rather than
proxying every audio payload through the NestJS API. Actions the AI performs go
**through the NestJS API** — the Lambda does not write to the database itself.

## Decision

Run the speech→intent pipeline as a **stateless AWS Lambda**, exposed via API Gateway
/ Lambda Function URL and **invoked directly by the React clients**. The Lambda:

- performs speech-to-text and intent extraction;
- to perform an action, **calls the NestJS REST API** — the same partner- and
  RBAC-enforced endpoints the UI uses. It **does not write to the DB directly**;
- sits behind an **`AiProvider` abstraction** on both sides: clients talk to it through
  a thin client SDK, and the underlying provider (AWS Agents/Bedrock low-code, or a
  minimal Node.js orchestrator) is hidden inside the Lambda so it can be replaced
  without touching callers.

Because every AI-originated write goes through the NestJS API, **NestJS remains the
sole DB writer and the single trust boundary**: it re-resolves `partner_id` and
`restaurant_id` ([ADR-0010](ADR-0010-partner-as-tenant.md)),
enforces RBAC and the global scope ([ADR-0002](ADR-0002-multi-tenancy-shared-db.md))
for AI-driven writes exactly as for UI-driven ones. No partner-isolation logic is
duplicated into the Lambda, and no Row-Level Security is required for it. The Lambda
carries the caller's context when calling NestJS so the request is attributed to the
right partner, restaurant and role.

**Unresolved:** context is now resolved from the request address — hostname for the
partner, path for the restaurant ([ADR-0012](ADR-0012-domains-and-context-resolution.md)).
The Lambda is called directly by the client at its own URL, so it does not arrive on the
partner's domain. How it reproduces that context when calling NestJS — replaying the
origin host, or passing partner and restaurant explicitly in a verifiable way — is not
decided, and it must be, before any AI-driven write is built.

## Consequences

- (+) Pay-per-use, scales to zero, no idle AI capacity cost; bursty voice load handled
  natively.
- (+) Direct client→Lambda call keeps large audio payloads off the NestJS API and
  reduces round-trips/latency for the speech step.
- (+) Provider stays swappable; domain code never imports a provider SDK.
- (+) **Single trust boundary preserved** — every write (AI or UI) is authorized by
  NestJS; partner/RBAC isolation lives in exactly one place; no RLS or duplicated
  business rules in the Lambda.
- (−) A second runtime + auth surface (the Lambda) to secure, monitor, and rate-limit;
  the token/credential it presents to NestJS must carry verifiable partner context.
- (−) AI writes depend on the NestJS API being available (the Lambda is not autonomous).
- (neutral) If the direct client→Lambda call proves hard to secure, the Lambda can be
  moved behind the NestJS API without changing the `AiProvider` contract.

## Alternatives considered

- **Lambda writes to the DB directly** (bypassing NestJS) — avoids a hop, but makes the
  AI a _second_ partner trust boundary: it would have to enforce `partner_id` itself (RLS /
  partner-scoped credentials) and re-implement write-side business rules, risking
  cross-partner leaks and rule divergence. **Rejected** in favor of executing through the API.
- **AI orchestration inside the NestJS monolith** — one deployable and one trust
  boundary, but couples bursty AI load to the API's scaling and routes all audio
  through it; rejected in favor of independent serverless scaling and direct calls.
- **Separate always-on AI microservice (container)** — cleaner isolation but pays for
  idle capacity and adds ops burden not justified at launch.

## Open questions

- Auth/credential scheme the Lambda presents when calling NestJS so the write is
  attributed to the correct partner and role (service token + delegated user context, or
  a short-lived user JWT forwarded by the client).
