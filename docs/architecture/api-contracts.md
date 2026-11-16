# API Contracts

_Endpoint contracts (method, path, request, response, errors)._

System context is in the HLD ([overview.md](overview.md) §5): the NestJS REST API on
ECS Fargate ([ADR-0003](adr/ADR-0003-backend-compute-ecs-fargate.md)) is the sole
authority that executes and authorizes actions; AI-planned intents are submitted here
and re-validated against partner + RBAC before execution.

Three constraints now bind every endpoint, before any contract is written:

- **Context comes from the address, then the account**
  ([ADR-0012](adr/ADR-0012-domains-and-context-resolution.md),
  [ADR-0016](adr/ADR-0016-restaurant-subdomains.md)). Every call carries the
  `X-Request-Host` header, naming the address the person has open — the partner domain,
  a restaurant's `<slug>.<partner-domain>`, or a restaurant's own domain — and that header
  resolves the partner and the restaurant. Without the header the request's own host is
  used — a browser going to a page, the SSO endpoint, cannot add one (ADR-0016, revised
  in ML-0007). An address that resolves nothing is rejected. No path or body names either. The API is reached only over the
  internal network: browser apps call `/api` on their own domain through a proxy (locally,
  their own host at the API's port), server apps call it directly. The header is a claim, not a credential — the authenticated
  account is checked against both; address and account must agree, a mismatch is
  rejected, not reconciled.
- **Restaurant-owned resources are scoped by both keys**
  ([ADR-0010](adr/ADR-0010-partner-as-tenant.md)), not by `partner_id` alone.
- **Closed by default** ([ADR-0017](adr/ADR-0017-single-sign-on-identity.md)). Every
  endpoint needs a signed-in account — access and refresh tokens in cookies, set on the
  caller's domain — unless it is on the application's list of public endpoints, read by
  the `auth` module's guard ([ADR-0027](adr/ADR-0027-management-and-plain-modules.md)), which
  names the kind of address each is public on. No valid token → **401**; a valid identity
  with no account in the request's context → **403** — at a restaurant, no role
  assignment in its company for the whole company or for this restaurant
  ([ADR-0018](adr/ADR-0018-companies-and-role-assignments.md)). A test checks every route.
  Once the gates are built, every closed route is also checked by its own policy, and a
  no is **403**; a route with no policy fails a test
  ([ADR-0022](adr/ADR-0022-permissions-gates-and-policies.md), accepted).
- **Redirects only to addresses the API builds**
  ([ADR-0019](adr/ADR-0019-partner-sso-sign-in.md)). Any address an endpoint sends a
  person to — in a 302 or in a `redirectUrl` — is built from a template setting and an
  address the API resolved itself, in the `pages` module, which builds every address
  from one base address per app ([ADR-0026](adr/ADR-0026-pages-module.md)). None is taken from
  the request.

**Response bodies** (decided 2026-11-01, planning ML-0006; patterns in
[`nest-dev.md`](../../.claude/agents/nest-dev.md), Serialization and Error Handling):

- **Success** — always `{ data, meta? }`: `data` is the result, `meta` is optional (for
  example, paging). A 204 has no body.
- **Error** — always `{ statusCode, message?, fields? }`. `message` is a `camelCase` code,
  never human text (`emailAlreadyRegistered`, `notFound`); `fields` maps each failing
  field to its codes (`{ "email": ["invalidEmail"] }`). The apps turn codes into text in
  the person's language.

**Request and response types live in `@menu-labs/shared/api`**
([ADR-0021](adr/ADR-0021-frontend-api-sdk.md), accepted): every endpoint's request body
and the `data` of its success, `ApiErrorBody` and the error codes, one file per API
module. The API's DTO classes `implements` them and its responses are
`SuccessResponse<…Data>`; the frontends call the API only through the SDK there, typed by
the same types — so a contract that drifts fails a build on either side.

**Texts come back in one language** (decided 2026-11-15, planning ML-0015;
[`nest-dev.md`](../../.claude/agents/nest-dev.md), Texts in several languages). A call
names the page's language in `Accept-Language` — the SDK sends it when the app gives
`language` — and every text in the answer is one string in that language, else in the
restaurant's. Only the edit form of one record reads every language, with no fallback.

When the partner surface is built, partner endpoints may expose only a closed list about
each restaurant — name, join date, city/address, active-or-suspended, plan — by selecting
those fields explicitly, never by returning a restaurant record.

**Paths by audience** (decided,
[ADR-0028](adr/ADR-0028-api-paths-by-audience.md), built in ML-0024): every endpoint is
under its audience's prefix — `/api/public/…` for a guest with no sign-in, `/api/staff/…`
for a restaurant's staff, later `/api/client/…` and `/api/partner/…`; sign-in, page links
and the allowed actions keep `/api/<resource>/…`. The route test holds it.

## Endpoints

Each contract — request, response and errors — is written in its feature's spec; this
list says where. Where a spec leaves the paths to the plan (SPEC-0002 §9), the shapes
built are written here. Every closed menu and restaurant route but the staff home page
has `editMenuPolicy`; every closed one answers 401, 403, and 400 naming each failing
field.

| Method and path                                     | Public on                          | Spec                                                                                                                                                                                                                                                                                |
| --------------------------------------------------- | ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/auth/sign-up`                            | partner domain                     | [SPEC-0001](../specs/SPEC-0001-restaurant-sign-up-and-staff-sign-in.md) §9 — built in ML-0006, the SSO cookie in ML-0007                                                                                                                                                            |
| `POST /api/auth/sign-in`                            | partner domain                     | SPEC-0001 §9 — built in ML-0007                                                                                                                                                                                                                                                     |
| `GET /api/auth/sso`                                 | partner domain                     | SPEC-0001 §9, FR22 — built in ML-0007                                                                                                                                                                                                                                               |
| `POST /api/auth/exchange`                           | restaurant address                 | SPEC-0001 §9 — built in ML-0007                                                                                                                                                                                                                                                     |
| `GET /api/auth/session`                             | — (closed)                         | SPEC-0001 §9 — built in ML-0007                                                                                                                                                                                                                                                     |
| `POST /api/auth/sign-out`                           | — (closed)                         | SPEC-0001 §9 — built in ML-0008                                                                                                                                                                                                                                                     |
| `GET /api/pages/links`                              | partner domain, restaurant address | SPEC-0001 §9 — built in ML-0013 ([ADR-0026](adr/ADR-0026-pages-module.md)); replaces `GET /api/auth/sign-in-address`                                                                                                                                                                |
| `GET /api/rbac/allowed-actions`                     | — (closed)                         | [SPEC-0002](../specs/SPEC-0002-menu-display-and-editing.md) §9 — built in ML-0014 ([ADR-0022](adr/ADR-0022-permissions-gates-and-policies.md)): 200 `{ data: { actions: string[] } }`, each named `<controller>.<method>` (`auth.signOut`); 401; 403 for a person with no role here |
| `GET /api/public/menus`                             | restaurant address                 | SPEC-0002 §9, guest home page — built in ML-0015, moved in ML-0024: 200 `{ restaurant: { name }, menus: [{ slug, name }] }`, published menus in order; 404 `notFound` when the restaurant is not published, as for an unknown address                                               |
| `GET /api/staff/menus`                              | — (closed)                         | SPEC-0002 §9, staff home page — built in ML-0015, moved in ML-0024: 200 `{ restaurant: { name, language, published }, menus: [{ id, slug, name, description, published, sortOrder }] }`; `readFullMenuPolicy`                                                                       |
| `GET /api/staff/menus/deleted`                      | — (closed)                         | SPEC-0002 §9 — built in ML-0015, moved in ML-0024: 200 `{ menus: [{ id, slug, name, deletedAt }] }`, the last deleted first                                                                                                                                                         |
| `GET /api/staff/menus/:id/texts`                    | — (closed)                         | SPEC-0002 §9 — built in ML-0015, moved in ML-0024: 200 `{ texts: { hy?, en?, ru? } }`, each `{ name, description }`; 404                                                                                                                                                            |
| `POST /api/staff/menus`                             | — (closed)                         | SPEC-0002 §9 — built in ML-0015, moved in ML-0024: body `{ name, description? }` in the restaurant's language; 201 `{ id, slug }`; 400; 409 `menuAddressTaken`                                                                                                                      |
| `PUT /api/staff/menus/:id/texts/:language`          | — (closed)                         | SPEC-0002 §9 — built in ML-0015, moved in ML-0024: body `{ name, description? }`; 204; 400; 404                                                                                                                                                                                     |
| `DELETE /api/staff/menus/:id/texts/:language`       | — (closed)                         | SPEC-0002 §9 — built in ML-0015, moved in ML-0024: 204; 400 `required` on `language` for the restaurant's; 404                                                                                                                                                                      |
| `PUT /api/staff/menus/:id/sort-order`               | — (closed)                         | SPEC-0002 §9 — built in ML-0015, moved in ML-0024: body `{ sortOrder }`, a whole number; 204; 400; 404                                                                                                                                                                              |
| `POST /api/staff/menus/:id/publish`, `…/unpublish`  | — (closed)                         | SPEC-0002 §9 — built in ML-0015, moved in ML-0024: 204; 404                                                                                                                                                                                                                         |
| `DELETE /api/staff/menus/:id`                       | — (closed)                         | SPEC-0002 §9 — built in ML-0015, moved in ML-0024: soft; 204; 404                                                                                                                                                                                                                   |
| `POST /api/staff/menus/:id/restore`                 | — (closed)                         | SPEC-0002 §9 — built in ML-0015, moved in ML-0024: 204; 404 unless deleted                                                                                                                                                                                                          |
| `POST /api/staff/restaurant/publish`, `…/unpublish` | — (closed)                         | SPEC-0002 §9 — built in ML-0015, moved in ML-0024: the restaurant of the address; 204                                                                                                                                                                                               |
