# AI Architecture

_The speech → intent → API pipeline and the AI branding generation._

System-level placement is defined in the HLD ([overview.md](overview.md) §5.2) and
[ADR-0004](adr/ADR-0004-ai-pipeline-serverless.md): the pipeline runs as a stateless
AWS Lambda, called **directly by the client**, behind a swappable `AiProvider`
boundary. It does speech→intent, then **executes by calling the NestJS REST API**
(never the DB directly), so NestJS enforces partner + RBAC for AI-driven writes too.
Realtime updates from those writes reach the browser as any write's do: a database
trigger, then the API's SSE stream
([ADR-0031](adr/ADR-0031-realtime-postgres-notify-and-sse.md), proposed).

**Branding generation is choosing and configuring, never coding**
([ADR-0020](adr/ADR-0020-frontend-design-system.md)). Its output is data: values for
the theme's CSS variables, and for each section of the guest menu one of its predefined
variants. The API checks every value's form before it is stored; an unknown variant is
refused. The AI never produces a component or HTML.

Detailed pipeline internals (STT model, intent schema, provider wiring, branding
generation — including how fonts are offered and checked for Armenian, Cyrillic and
Latin) — **TBD**, to be designed via `/architecture`/`/spec` before build.
