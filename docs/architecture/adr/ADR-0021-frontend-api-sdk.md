# ADR-0021: One API SDK for every frontend, in `@menu-labs/shared/api`, typed by the same request and response types the API implements

- **Status:** accepted
- **Date:** 2026-11-10
- **Deciders:** <owner>

> **Note, 2026-11-14 (ML-0013, [ADR-0026](ADR-0026-pages-module.md)).** `getSignInAddress`
> and `SignInAddressData` are gone; the SDK has a `pages` group, `api.pages.getLinks()`,
> typed by `PageLinksData`. The rest stands.

> **Note, 2026-11-14 (ML-0014, [ADR-0022](ADR-0022-permissions-gates-and-policies.md)).**
> The SDK has an `rbac` group, `api.rbac.getAllowedActions()`, typed by
> `AllowedActionsData`.

> **Note, 2026-11-15 (ML-0015).** The SDK has a `menus` group — `getGuestMenus`,
> `getStaffMenus`, `getDeletedMenus`, `getTexts`, `create`, `saveTexts`, `removeTexts`,
> `move`, `publish`, `unpublish`, `delete`, `restore` — and a `restaurant` group,
> `publish` and `unpublish`; calls may be `PUT` and `DELETE`. `createApiClient` takes an
> optional `language` (`LanguageCode`), sent as `Accept-Language` so the API answers
> texts in it.

> **Note, 2026-11-15 ([ADR-0028](ADR-0028-api-paths-by-audience.md), ML-0024).** The
> menus' and the restaurant's groups are by audience, as their paths: `api.public.menus`
> (`list`), `api.staff.menus` (`list`, `listDeleted`, `getTexts`, `create`, …),
> `api.staff.restaurant`; `api.menus` and `api.restaurant` are gone. The shared groups
> `api.auth`, `api.pages`, `api.rbac` stay.

## Context

The first frontend (ML-0009, `code/partners/`) got its own API client: the API's address
from a setting, the `X-Request-Host` header, cookies sent, every answer turned into one
of three shapes, and one function per endpoint, with request and response types written
by hand ([`react-dev.md`](../../../.claude/agents/react-dev.md), API Integration).
Planning the admin (ML-0010) needed the same client, plus `GET` calls, and the guest
menu (`code/customers/`) will need it a third time — partly from the browser, partly
from its server render, which reaches the API over the internal network
([ADR-0016](ADR-0016-restaurant-subdomains.md)).

Two problems with a client per app:

- **The same code three times**, drifting apart.
- **Nothing ties the frontends to the API's contract.** The API describes its bodies
  with DTO classes; the frontends describe them again by hand. A renamed field is found
  in the browser, not at build time.

`code/shared/` was "types and the frontends' UI components" since
[ADR-0020](ADR-0020-frontend-design-system.md), with no API calls. The developer decided
on 2026-11-10 that every API call the frontends make lives in one shared SDK.

## Decision

**The SDK lives in `code/shared/`, at `@menu-labs/shared/api`.**

**What it holds:**

- **Every request and response type** of the API — request bodies (`SignUpRequestBody`,
  `SignInRequestBody`, `ExchangeRequestBody`), the `data` of each success
  (`RedirectData`, `SessionData`, `SignInAddressData`), `ApiErrorBody` and the error
  codes. One file of types per API module, beside its functions
  (`src/api/auth/auth-types.ts`).
- **The client**, `createApiClient(options)`: JSON in and out, the request-host header,
  cookies when asked, and every answer as one of three shapes — success with `data`,
  error with `statusCode`, `message`, `fields`, or no answer at all.
- **One function per endpoint**, grouped by API module: `api.auth.signUp`, `signIn`,
  `exchange`, `getSession`, `signOut`, `getSignInAddress` today.
- `apiAddressFromTemplate(template, pageHost)` — fills `{pageHost}` in the browser apps'
  `API_ADDRESS_TEMPLATE`.

**What it never holds:** React, Next or anything of a form — no hooks, no form-error
handling, no translations, no navigation; no reading of settings, `window` or the
environment; no retries, no cache.

**It is given everything it needs** when an app creates it:

```ts
const api = createApiClient({
  apiAddress,         // ready-made: a browser app fills the template with its host
  requestHostHeader,  // the setting REQUEST_HOST_HEADER
  requestHost,        // the address the person has open
  sendCookies,        // a browser app: true; a server render: false
});
```

A browser app builds `apiAddress` from `API_ADDRESS_TEMPLATE` and
`window.location.hostname`, and passes its own host and `sendCookies: true`. The guest
menu's server will pass the internal address and the host the guest opened; how a
guest's sign-in reaches the API from there stays the open question of
[ADR-0013](ADR-0013-nextjs-guest-menu-ssr.md). Each app creates its client once and
hands it to its components (a React context) — app code, not SDK.

**The API implements the same types.** Its DTO classes keep their validation
([`nest-dev.md`](../../../.claude/agents/nest-dev.md), Request Handling & Validation) and
declare the shared type: `class SignUpRequest implements SignUpRequestBody`; a response
is `SuccessResponse<RedirectData>`. A field that drifts from the shared type fails the
API's build; one that drifts in the SDK fails the frontend's.

**The backend imports only types from it.** `import type` from `@menu-labs/shared/api`
vanishes at build, so not a line of the client reaches `main.js`; any other import from
it is refused by the lint rule (`allowTypeImports`). `@menu-labs/shared/ui` stays closed
to the backend entirely. Why: the client is browser code, which would be bundled into
the API, and the API would depend on its own client.

**The SDK has its own tests**, `code/shared/tests/unit/api/`, on Vitest — the first
tests `shared` has.

**Built in ML-0010** (the developer's decision): the SDK, the backend's DTOs on the shared
types, `partners` moved onto it — its own client removed — and then the admin.

### What this changes in earlier decisions

- **[ADR-0020](ADR-0020-frontend-design-system.md)** and
  **[ADR-0009](ADR-0009-monorepo-nx.md)** — `shared` holds types, the frontends' UI
  components **and the API SDK**. "No API calls" in `shared` no longer holds for
  `@menu-labs/shared/api`; it still holds for the UI components, which only present.
- **`react-dev.md`, API Integration** (ML-0009) — the client and the per-endpoint
  functions move from each app into the SDK. Calls still go from the browser straight
  to the API; the app still builds the address and owns the React context.

## Consequences

**Positive**

- One client for every frontend; the guest menu starts with it.
- The contract is checked at build time on both sides of it.
- The SDK runs in a browser and on a server alike, because it reads nothing itself.

**Negative**

- **`shared` grows again** — runtime code for the frontends, beside the types and the
  UI. Its rule now has three parts to hold at review.
- **A change to an endpoint touches `shared`** as well as the API, and rebuilds every
  frontend.
- **The backend's DTOs carry an extra `implements`** for every body, and response
  classes a type parameter.
- **ML-0010 grows**: it changes the backend, `shared`, `partners` and the admin.

**Neutral**

- Error *codes* are shared as types; what a code means to a person stays in each app's
  texts.

## Alternatives considered

**A client copied into each app.** Recommended while planning ML-0010 for its size;
rejected by the developer — three copies drift, and nothing checks them against the API.

**Its own package, `code/sdk/` (`@menu-labs/sdk`).** Keeps `shared` to types and UI.
Rejected: the developer keeps what the frontends share in `shared`, behind its own
entry, as for the UI.

**Types shared, client per app.** Catches drift at build time but keeps three clients.
Rejected with the copies.

**Generating the SDK from an OpenAPI description of the API.** No OpenAPI description
exists; hand-written types the DTOs implement give the same check without a generator.

**A separate story for the SDK before the admin.** Recommended; the developer put it in
ML-0010.

## Open questions

- How the guest menu's server passes a signed-in guest to the API — ADR-0013's open
  question; the SDK leaves room for either answer.
