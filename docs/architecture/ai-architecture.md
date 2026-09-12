# AI Architecture

_The speech → intent → API pipeline and the AI branding generation._

System-level placement is defined in the HLD ([overview.md](overview.md) §5.2) and
[ADR-0004](adr/ADR-0004-ai-pipeline-serverless.md): the pipeline runs as a stateless
AWS Lambda, called **directly by the client**, behind a swappable `AiProvider`
boundary. It does speech→intent, then **executes by calling the NestJS REST API**
(never the DB directly), so NestJS enforces partner + RBAC for AI-driven writes too.
Realtime updates from those writes flow over the CDC → WebSocket path
([ADR-0005](adr/ADR-0005-realtime-cdc-websocket.md)).

Detailed pipeline internals (STT model, intent schema, provider wiring, branding-token
generation) — **TBD**, to be designed via `/architecture`/`/spec` before build.
