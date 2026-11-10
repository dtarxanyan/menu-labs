# ADR-0001: Web app only (no native mobile/iOS)

- **Status:** accepted
- **Date:** 2026-07-01
- **Deciders:** <owner>

## Context

The product must be instantly accessible to guests via NFC/QR with no install
friction, and to staff via a dashboard. Native apps add install friction and
per-platform maintenance cost.

## Decision

Deliver the product as a responsive web application only, for both guest and
admin sides. No native mobile or iOS app in this phase.

## Consequences

- (+) Zero install for guests; single codebase; fast iteration.
- (+) NFC/QR opens straight into the web experience.
- (−) Constrained by web platform capabilities (e.g. some device APIs).

## Alternatives considered

- Native apps — rejected for install friction and cost.
- Hybrid/PWA wrapper — deferred; revisit if offline/device features are needed.
