---
id: SPEC-0001
title: Restaurant sign-up and staff sign-in
status: done
version: 1.4
created: 2026-11-01
updated: 2026-11-02
---

# SPEC-0001: Restaurant sign-up and staff sign-in

## 1. Overview
A restaurant joins the platform on its own through the partner's sign-up page, and its
Owner lands signed in on the restaurant's admin. Staff sign in on the partner's domain
and are taken to their restaurant. Built on the sign-in service of
[ADR-0017](../architecture/adr/ADR-0017-single-sign-on-identity.md) and the restaurant
addresses of [ADR-0016](../architecture/adr/ADR-0016-restaurant-subdomains.md). The admin
shows only who is signed in where; everything a restaurant does there comes with later
specs.

## 2. Problem statement
Without sign-up a restaurant cannot join, and without sign-in nobody can reach the admin
— the main blocker to selling ([roadmap](../product/roadmap.md), items 2 and 3). The PRD
makes onboarding self-service through the partner's link, never partner-less, with the
person who signs up becoming the Owner ([PRD](../product/PRD.md) §4.3, §5).

## 3. Goals
- A restaurant signs up on its partner's domain with four fields and is working in its
  admin seconds later, already signed in.
- Staff sign in on the partner's domain and arrive at their own restaurant's address.
- Every endpoint is closed unless it is listed as public, and a test proves it.
- Sign-up, sign-in and the admin speak Armenian, English and Russian.

## 4. Non-goals
- Inviting staff (Admin, Cook, Accountant). Only the Owner exists after this spec.
- Permissions per role.
- Password reset and email confirmation — they wait for email sending (roadmap item 6).
- Guest sign-in.
- The personal cabinet: the Owner's name, the restaurant's details, changing the
  password, "sign out of one device".
- Showing or choosing the restaurant's address before sign-up.
- Partner staff and platform staff accounts.
- A restaurant's own domain.

## 5. User stories
- As a restaurateur with the partner's link, I can sign my restaurant up with its name,
  my email and a password, so that I can start using the platform at once.
- As an Owner, I can sign in on the partner's domain, so that I reach my restaurant's
  admin without remembering its address.
- As an Owner, I stay signed in while I use the admin at least once a month, so that I do
  not type my password every day.
- As an Owner, I can sign out, so that nobody can use my sign-in on any device.
- As a restaurateur in Armenia, I can use these pages in Armenian, English or Russian.

## 6. Functional requirements

**Sign-up** — on the partner's domain, at `/signup`, served by `code/partners/`
([ADR-0014](../architecture/adr/ADR-0014-partners-signup-app.md)).
- FR1: The form has four fields, all required: restaurant name, email, password, password
  confirmation. Nothing else is asked.
- FR2: The restaurant name 1 to 120 characters, spaces at either end removed; email a
  valid address; the password 8 to 128 characters, any characters, with no other rule;
  the confirmation equal to the password. Each failing field is named in the response.
- FR3: An email that already belongs to an identity anywhere on the platform is refused
  with "This email is already registered". Emails are compared in lower case.
- FR4: The restaurant's slug is generated from its name:
  - transliterated into Latin letters — Russian by ICAO Doc 9303, Armenian by BGN/PCGN
    without apostrophes; accented Latin letters lose their accents;
  - lower case; anything not a letter or a digit becomes a hyphen; repeated hyphens become
    one; hyphens at either end are removed;
  - at most 63 characters, cut at a word boundary;
  - an empty result becomes `restaurant`;
  - a slug taken under the same partner, or reserved, gets a number: `-2`, `-3`, …;
  - reserved: `www`, `api`, `admin`, `app`, `mail`, `login`, `signup`, `auth`, `static`,
    `cdn`.

  The slug is not shown before sign-up and never changes after it.
- FR5: A successful sign-up creates, all or nothing: the identity (password hashed with
  scrypt), the restaurant under the partner the domain resolves to, and the Owner's
  staff account at that restaurant, linked to the identity.
- FR6: It answers with the address to go to — the redirect template for restaurant
  staff (FR19), applied to the new restaurant — carrying a one-time code. The page sends the
  person there.

**Sign-in** — on the partner's domain, at `/login`, served by `code/partners/`.
- FR7: Email and password. When they match an identity that has a staff account at a
  restaurant of this partner, the answer is the redirect template (FR19) applied to that
  restaurant, carrying a one-time code.
- FR8: Every failure — unknown email, wrong password, no restaurant of this partner —
  gets the same answer: "Wrong email or password".
- FR9: After 5 failed sign-ins for one email, sign-in for that email is refused for 15
  minutes with "Too many attempts, try again later", even with the right password. A
  successful sign-in clears the count.

**Moving to the restaurant's address**
- FR10: On the restaurant's address, the admin exchanges the code for tokens. The code
  works once, for 60 seconds, and only at the restaurant it was issued for. A valid code
  sets two cookies on that restaurant's domain: an access token (15 minutes) and a refresh
  token (30 days) — JavaScript cannot read them, they are sent only to that domain, with
  `SameSite=Lax`, and `Secure` wherever the page is on HTTPS. An invalid, used or expired
  code is refused.

**Staying signed in**
- FR11: Every endpoint needs a valid access token and a staff account at the restaurant
  the request's address resolves to, except those on the `auth` module's list of public
  endpoints (§9), each public only on the kind of address the list names.
- FR12: When the access token has expired and the refresh token is valid, a middleware
  issues a new pair on the same request and replaces the old refresh token. A refresh
  token that was already replaced, presented again, revokes every token of that sign-in.
- FR13: A test walks every route of the API on a partner domain and on a restaurant's
  address, and fails if a route not on the public list answers without a sign-in.

**Admin** — on the restaurant's address, at `/admin`, `code/admin/`.
- FR14: Signed in, it shows the restaurant's name, the email signed in, a language
  switcher and "Sign out".
- FR15: Not signed in — no tokens, or the refresh token no longer valid — it sends the
  person to the sign-in page of the restaurant's partner, whose address it gets from the
  API. After signing in there, the person comes back to this restaurant's admin.
- FR16: "Sign out" revokes every token of the identity, on every device, clears the
  cookies here, and sends the person to the partner's sign-in page.

**Language**
- FR17: Sign-up, sign-in and the admin are in Armenian by default, with a switcher for
  Armenian, English and Russian. The choice is remembered in the browser. Every text is a
  translation key, not a string in the code.

**Configuration**
- FR18: Token lifetimes, the code's lifetime, the number of failures and the length of
  the block are settings, not constants in code.
- FR19: Where restaurant staff are sent after signing in comes from one platform-wide
  setting, the same for every partner: an address template with `{restaurantAddress}`
  filled in from the restaurant — `{restaurantAddress}/admin`, with the environment's
  scheme and port (locally `http://{restaurantAddress}:4400/admin`). No address built
  any other way is ever redirected to.
- FR20: A browser app reaches the API at a template from its settings — the page's own
  host, with a port when one is set: locally `demo.menulabs.localhost:3000/api`, on AWS
  `/api` on the same address. No proxy runs locally. Because locally the port differs,
  the API answers cross-origin requests from any origin, with credentials, only when the
  `APP_ENV` setting is `local`; with any other environment cross-origin calls are
  refused. Every call carries `X-Request-Host`
  ([ADR-0016](../architecture/adr/ADR-0016-restaurant-subdomains.md)).

## 7. UX flow

**Sign-up**
1. The restaurateur opens `menulabs.com/signup` — in Armenian unless they switch.
2. They enter the restaurant's name, their email, a password twice, and submit.
3. The restaurant, the identity and the Owner's account are created; the page sends them
   to `burger-house.menulabs.com/admin?code=…`.
4. The admin exchanges the code; cookies are set; the code leaves the address bar.
5. They see "Burger House", their email, the language switcher and "Sign out".

**Sign-in**
1. The Owner opens `menulabs.com/login` — or is sent there by the admin.
2. They enter email and password.
3. They are sent to their restaurant's `/admin` with a code, exchanged as above.

**Staying in and signing out**
1. Days later the access token has expired; the next request refreshes it unseen.
2. More than 30 days without use, the admin sends them to `menulabs.com/login`.
3. "Sign out" signs them out everywhere and shows `menulabs.com/login`.

## 8. Data
Classes per [data-model](../architecture/data-model.md); columns are settled in the plan.

| Table | Class | New / changed | Holds |
|---|---|---|---|
| Identities | Platform-level, `auth` only | New | Email (unique on the platform, lower case), scrypt hash of the password |
| Restaurant staff | Restaurant-owned | New | The identity it belongs to, its role — Owner for now; at most one per identity within a partner (ADR-0011) |
| Tokens | Platform-level, `auth` only | New | Hashes of access and refresh tokens, identity, the sign-in they belong to, expiry, whether replaced or revoked |
| One-time codes | Platform-level, `auth` only | New | Hash of the code, identity, the restaurant it is for, expiry, whether used |
| Failed sign-ins | Platform-level, `auth` only | New | Failures per email, blocked until when |
| `restaurants` | The restaurant table | Rows created by sign-up | Unchanged |

## 9. API surface
All under `/api/auth/`, JSON in camelCase. Every success body is `{ data, meta? }`; every
error body is `{ statusCode, message?, fields? }`, where `message` is a code such as
`emailAlreadyRegistered` and `fields` names each failing field with its codes on 400. The
pages turn codes into text in the person's language ([api-contracts](../architecture/api-contracts.md)).

| Method and path | Public on | Request | Success | Errors |
|---|---|---|---|---|
| `POST /api/auth/sign-up` | partner domain | `restaurantName`, `email`, `password`, `passwordConfirmation` | 201 `{ data: { redirectUrl } }` | 400, 409 |
| `POST /api/auth/sign-in` | partner domain | `email`, `password` | 200 `{ data: { redirectUrl } }` | 400, 401, 429 |
| `POST /api/auth/exchange` | restaurant address | `code` | 204, cookies set | 400, 401 |
| `GET /api/auth/sign-in-address` | restaurant address | — | 200 `{ data: { signInUrl } }` | — |
| `GET /api/auth/session` | — (closed) | — | 200 `{ data: { email, restaurant: { name } } }` | 401, 403 |
| `POST /api/auth/sign-out` | — (closed) | — | 204, cookies cleared | 401, 403 |

Tokens are refreshed by a middleware on any request; there is no refresh endpoint.

## 10. Acceptance criteria
- [ ] AC1 — GIVEN the MenuLabs sign-up page, WHEN a restaurant name, a new email and a valid password twice are submitted, THEN an identity, a restaurant under MenuLabs and an Owner staff account linked to that identity exist, and the answer carries the restaurant's admin address with a one-time code (FR1, FR5, FR6)
- [ ] AC2 — GIVEN a sign-up with a missing field, an invalid email, a password shorter than 8 or longer than 128, or a confirmation that differs, WHEN it is submitted, THEN it is refused with 400 naming each failing field, and nothing is created (FR1, FR2)
- [ ] AC3 — GIVEN an email that already belongs to an identity, in any letter case, WHEN it is used to sign up, THEN it is refused with 409 and nothing is created (FR3)
- [ ] AC4 — GIVEN restaurant names "Burger House", "Ресторан Арарат", "Արարատ", "🍔🍔", "Admin" and a name whose slug would run past 63 characters, WHEN they are signed up under one partner, THEN their slugs are `burger-house`, `restoran-ararat`, `ararat`, `restaurant`, `admin-2`, and one of at most 63 characters cut at a word boundary; AND a second "Burger House" gets `burger-house-2` (FR4)
- [ ] AC5 — GIVEN an Owner's identity, WHEN they sign in on the MenuLabs domain with the right email and password, THEN the answer is their restaurant's admin address with a one-time code (FR7)
- [ ] AC6 — GIVEN an unknown email, a wrong password, or an identity with no restaurant under this partner, WHEN sign-in is tried, THEN each gets 401 with the same message (FR8)
- [ ] AC7 — GIVEN 5 failed sign-ins for one email, WHEN a 6th is tried within 15 minutes, even with the right password, THEN it gets 429; AND after a successful sign-in the count starts again (FR9)
- [ ] AC8 — GIVEN a valid code for a restaurant, WHEN the admin on that restaurant's address exchanges it, THEN the access and refresh cookies are set, HttpOnly, SameSite=Lax, on that domain only; AND the same code exchanged again, after 60 seconds, or on another restaurant's address is refused with 401 (FR10)
- [ ] AC9 — GIVEN every route of the API, WHEN each is called with no sign-in on a partner domain and on a restaurant's address, THEN only the routes on the public list, on the kind of address it names, answer without 401 (FR11, FR13)
- [ ] AC10 — GIVEN an Owner signed in at their restaurant, WHEN they call a closed endpoint on another restaurant's address with their tokens, THEN it is refused with 403 (FR11)
- [ ] AC11 — GIVEN an expired access token and a valid refresh token, WHEN any request is made, THEN it succeeds, a new pair of cookies is set, and the old refresh token no longer works; AND GIVEN a replaced refresh token presented again, THEN every token of that sign-in is revoked and the request gets 401 (FR12)
- [ ] AC12 — GIVEN a signed-in Owner, WHEN the admin opens, THEN it shows the restaurant's name, the email, the language switcher and "Sign out" (FR14)
- [ ] AC13 — GIVEN no valid sign-in, WHEN the admin of a restaurant opens, THEN it sends the person to its partner's sign-in page, and after signing in there they are back in that restaurant's admin (FR15)
- [ ] AC14 — GIVEN an Owner signed in on two devices, WHEN they sign out on one, THEN neither device's tokens work and the first is on the partner's sign-in page (FR16)
- [ ] AC15 — GIVEN the sign-up, sign-in and admin pages, WHEN opened for the first time, THEN they are in Armenian; AND WHEN English or Russian is chosen, THEN the page switches and stays in that language on the next visit (FR17)
- [ ] AC16 — GIVEN a sign-up or sign-in request that also carries an address of its own (in the body or a query string), WHEN the answer is built, THEN its `redirectUrl` is still the redirect template applied to the restaurant, and the address from the request is ignored (FR19)

## 11. Edge cases & error states
- Two sign-ups with the same restaurant name at the same moment — the first gets the
  slug; the second is refused with 409 `restaurantAddressTaken`, not retried, and
  nothing of it is created.
- Two sign-ups with the same email at the same moment — one succeeds, the other gets 409.
- A sign-up that fails half-way creates nothing: no identity without a restaurant, no
  restaurant without an Owner.
- The code is used after the person waited more than 60 seconds on a slow redirect —
  refused; they sign in again.
- Sign-in on a domain that is not a partner domain (a restaurant's address) — the
  sign-in endpoint is not public there, so it gets 401.
- The refresh token expires while the admin is open — the next request gets 401 and the
  admin sends the person to sign in.
- An email with capital letters signs up, then signs in in lower case — the same identity.
- A name that transliterates to exactly 63 characters, or to a reserved word plus a
  number past 63 — still at most 63, the number kept.

## 12. Security & permissions
- Role required: none for the public endpoints; any staff account at the restaurant in
  context for the closed ones — only the Owner exists.
- Partner scoping: the identity tables are platform-level and touched only by the `auth`
  module; restaurant staff are restaurant-owned and found only in the request's
  restaurant scope, so a token from one restaurant gets 403 at another. Sign-up creates
  the restaurant under the partner the domain resolves to, never one named in the body.
- Passwords are hashed with scrypt; tokens and codes are stored only as hashes.
- Cookies: HttpOnly, SameSite=Lax, host-only, Secure on HTTPS. Every call also carries
  `X-Request-Host`, which a cross-site form cannot send.
- Redirects only to addresses built from the redirect template — never to one taken from
  the request.
- Cross-origin requests are allowed only when `APP_ENV` is `local` — a developer's
  machine; never on AWS.
- The same answer for every sign-in failure; 5 failures per email block sign-in for 15
  minutes.

## 13. Dependencies
- Specs: none.
- Stories: ML-0003 (database, scoping), ML-0004 (context from `X-Request-Host`).
- ADRs: [ADR-0010](../architecture/adr/ADR-0010-partner-as-tenant.md),
  [ADR-0011](../architecture/adr/ADR-0011-separate-account-tables.md),
  [ADR-0014](../architecture/adr/ADR-0014-partners-signup-app.md),
  [ADR-0016](../architecture/adr/ADR-0016-restaurant-subdomains.md),
  [ADR-0017](../architecture/adr/ADR-0017-single-sign-on-identity.md).
- Patterns still TBD that building this needs, decided in planning: in `nest-dev.md` —
  permissions per role; in `react-dev.md` — routing, forms, translations, how the apps
  call the API. Request validation, controllers, serialization, errors and work across
  several statements were decided while planning ML-0006.

## 14. Open questions
None. The longest restaurant name and the transliteration tables were settled while
planning ML-0006 (FR2, FR4).

## 15. References

### Architecture
- Data model: Accounts, Sign-in, `restaurants` — [data-model](../architecture/data-model.md)
- API contracts: the three constraints on every endpoint — [api-contracts](../architecture/api-contracts.md)
- ADRs: ADR-0010, ADR-0011, ADR-0014, ADR-0016, ADR-0017

### Product
- PRD goals: self-service onboarding through the partner's link; the Owner is whoever
  signs up; roles ([PRD](../product/PRD.md) §4.3, §5)
- Glossary terms: Partner, Restaurant, Domain, Slug, Identity, User, Role, Admin Interface

## Changelog
| Version | Date | Change |
|---------|------|--------|
| 1.0 | 2026-11-01 | Initial draft |
| 1.1 | 2026-11-01 | FR20: cross-origin calls allowed from any origin when `APP_ENV` is `local`, instead of a list of origins (developer's decision while planning ML-0005) |
| 1.2 | 2026-11-01 | FR6, FR7, FR19, AC16: the redirect after sign-in is one platform-wide setting instead of a table of rules per partner; the sign-in redirects table and the open question about a partner without a rule are removed (developer's decision while planning ML-0006; ADR-0017 revised) |
| 1.3 | 2026-11-01 | §9: success bodies are `{ data, meta? }`, error bodies `{ statusCode, message?, fields? }` with codes; §11: two sign-ups with the same name at once — the second gets 409 `restaurantAddressTaken` instead of a distinct slug (developer's decisions while planning ML-0006) |
| 1.4 | 2026-11-02 | FR2: the restaurant name is 1–120 characters, trimmed; FR4: the transliteration tables (ICAO Doc 9303, BGN/PCGN); §13: the backend patterns decided in ML-0006; §14: both open questions closed (documentation audit of ML-0006) |
