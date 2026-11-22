---
id: SPEC-0001
title: Restaurant sign-up and staff sign-in
status: done
version: 1.13
created: 2026-11-01
updated: 2026-11-22
---

# SPEC-0001: Restaurant sign-up and staff sign-in

## 1. Overview
A restaurant joins the platform on its own through sign-up on the partner's page, inside a
new company, and its Owner lands signed in on the restaurant's admin. Company staff sign
in on the partner's domain into one SSO session and reach any restaurant of their company
from it without signing in again. Built on the sign-in service of
[ADR-0017](../architecture/adr/ADR-0017-single-sign-on-identity.md), the companies and
role assignments of [ADR-0018](../architecture/adr/ADR-0018-companies-and-role-assignments.md),
the partner-domain SSO of [ADR-0019](../architecture/adr/ADR-0019-partner-sso-sign-in.md)
and the restaurant addresses of
[ADR-0016](../architecture/adr/ADR-0016-restaurant-subdomains.md). The admin shows only
who is signed in where; everything a restaurant does there comes with later specs.

## 2. Problem statement
Without sign-up a restaurant cannot join, and without sign-in nobody can reach the admin
— the main blocker to selling ([roadmap](../product/roadmap.md), items 2 and 3). The PRD
makes onboarding self-service through the partner's link, never partner-less, with the
person who signs up becoming the Owner — of a company that may run several restaurants
([PRD](../product/PRD.md) §4.2, §4.3, §5).

## 3. Goals
- A restaurant signs up on its partner's domain with four fields and is working in its
  admin seconds later, already signed in.
- Company staff sign in once on the partner's domain and reach their company's
  restaurants without typing the password again while the sign-in lives.
- A sign-in has one lifetime, in one place; signing out ends it everywhere.
- Every endpoint is closed unless it is listed as public, and a test proves it.
- Sign-up, sign-in and the admin speak Armenian, English and Russian.

## 4. Non-goals
- Inviting staff — at company level or at a restaurant. Only the company's Owner exists
  after this spec.
- Permissions per role (`role_permissions`).
- Sign-in for restaurant-only staff, on the restaurant's address — its own story later
  ([ADR-0019](../architecture/adr/ADR-0019-partner-sso-sign-in.md)).
- The restaurant list on the partner's domain, for company staff with several
  restaurants. Until it exists the oldest restaurant is chosen (FR22).
- Adding a second restaurant to a company, and renaming a company.
- Password reset and email confirmation — they wait for email sending (roadmap item 6).
- Guest sign-in.
- The Owner's name, the restaurant's details, changing the password, "sign out of one
  device".
- Showing or choosing the restaurant's address before sign-up.
- Partner staff and platform staff accounts.
- A restaurant's own domain.

## 5. User stories
- As a restaurateur with the partner's link, I can sign my restaurant up with its name,
  my email and a password, so that I can start using the platform at once.
- As an Owner, I can sign in on the partner's domain, so that I reach my restaurant's
  admin without remembering its address.
- As an Owner, when a restaurant's admin of my company asks me to sign in while I am
  still signed in on the partner's domain, I go straight in without my password.
- As an Owner, I stay signed in while I use the admin at least once a month, so that I do
  not type my password every day.
- As an Owner, I can sign out, so that nobody can use my sign-in on any device.
- As a restaurateur in Armenia, I can use these pages in Armenian, English or Russian.

## 6. Functional requirements

**Sign-up** — on the partner's domain, in the dialog of the partner's page, opened on
`/#signup` ([SPEC-0002](SPEC-0002-menu-display-and-editing.md), FR39), served by
`code/partners/` ([ADR-0014](../architecture/adr/ADR-0014-partners-signup-app.md),
[ADR-0030](../architecture/adr/ADR-0030-partner-landing-variants.md)). There is no
`/signup` page.
- FR1: The form has four fields, all required: restaurant name, email, password, password
  confirmation. Nothing else is asked.
- FR2: The restaurant name 1 to 120 characters, spaces at either end removed, of
  Armenian, Russian or Latin letters — Latin with accents too (é, ü, ñ) — digits, spaces
  and the signs
  `& ' - . , ( ) « » “ ” " ’ –`, with at least one letter or digit — so its slug is never
  empty (FR4). Any other character, or none of a letter or a digit, is refused with the
  code `invalidCharacters` on the name, shown under the field as "Use Armenian, Russian
  or Latin letters, digits and these signs: & ' - . , ( ) « » “ ” " ’ –" (hy «Օգտագործեք
  հայերեն, ռուսերեն կամ լատիներեն տառեր, թվեր և այս նշանները՝ & ' - . , ( ) « » “ ” "
  ’ –», ru «Используйте армянские, русские или латинские буквы, цифры и эти знаки: & ' -
  . , ( ) « » “ ” " ’ –»). Restaurants signed up before keep their names. Email a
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
  - a slug taken under the same partner, or reserved, gets a number: `-2`, `-3`, …;
  - reserved: `www`, `api`, `admin`, `app`, `mail`, `login`, `signup`, `auth`, `static`,
    `cdn`.

  The slug is not shown before sign-up and never changes after it.
- FR5: A successful sign-up creates, all or nothing: the identity (password hashed with
  scrypt); a **company** under the partner the domain resolves to, named after the
  restaurant; the restaurant, in that company; and a **company-level `owner` role
  assignment** for the identity. No restaurant-level assignment is created
  ([ADR-0018](../architecture/adr/ADR-0018-companies-and-role-assignments.md)). It also
  starts an SSO session and sets its cookie (FR21).
- FR6: It answers with the address to go to — the restaurant admin template (FR19),
  applied to the new restaurant — carrying a one-time code. The page sends the person
  there.

**Sign-in** — in the same dialog, opened on `/#signin`; the restaurant asking comes in the
query, `/?restaurant=<address>#signin`. "The partner's sign-in page" below is this dialog at
that address. There is no `/login` page.
- FR7: Email, password and, when the page was opened with one, the address of the
  restaurant asking. When they match an identity that holds a **company-level** role
  assignment under this partner, sign-in starts an SSO session, sets its cookie (FR21),
  and answers with the address worked out as the SSO endpoint does (FR22). The dialog always
  shows the form, even to a person who is already signed in.
- FR8: Every failure — unknown email, wrong password, no company-level assignment under
  this partner — gets the same answer: "Wrong email or password".
- FR9: After 5 failed sign-ins for one email, sign-in for that email is refused for 15
  minutes with "Too many attempts, try again later", even with the right password. A
  successful sign-in clears the count.

**Moving to the restaurant's address**
- FR10: On the restaurant's address, the admin exchanges the code for tokens. The code
  works once, for 60 seconds, and only at the restaurant it was issued for. A valid code
  sets two cookies on that restaurant's domain, both belonging to the SSO session the code
  was issued from: an access token (15 minutes) and a refresh token, which has no
  lifetime of its own and works while that SSO session does. JavaScript cannot read them,
  they are sent only to that domain, with `SameSite=Lax`, and `Secure` wherever the page
  is on HTTPS. An invalid, used or expired code is refused.

**Staying signed in**
- FR11: Every endpoint needs a valid access token and a role assignment **in the
  company of the restaurant** the request's address resolves to — at company level, or
  for this restaurant — except those on the `auth` module's list of public endpoints
  (§9), each public only on the kind of address the list names.
- FR12: When the access token is missing or has expired and the refresh token is valid,
  the guard of closed endpoints issues a new pair on the same request, replaces the old
  refresh token, and slides the SSO session (FR21). A refresh token that was already
  replaced, presented again **within 30 seconds** of its replacement, comes from the same
  browser — several requests left a page at once — and gets only a new access token.
  Presented **later**, it is a copy: it **revokes the whole SSO session** — the tokens at
  every restaurant and the partner domain's cookie. A failed refresh clears the
  restaurant's cookies and answers 401.
- FR13: A test walks every route of the API on a partner domain and on a restaurant's
  address, and fails if a route not on the public list answers without a sign-in.

**Admin** — on the restaurant's address, at `/admin`, `code/admin/`.
- FR14: Signed in, it shows the restaurant's name, the email signed in, a language
  switcher and "Sign out".
- FR15: Not signed in — no tokens, or the refresh token no longer valid — it sends the
  person to the partner's SSO endpoint (FR22) carrying this restaurant's address; it gets
  that address from the API, as `restaurant.signInUrl` of `GET /api/pages/links`
  ([ADR-0026](../architecture/adr/ADR-0026-pages-module.md)). With a valid SSO session the person comes straight back
  with a code; without one they sign in first, and then come back to this restaurant's
  admin.
- FR16: "Sign out" revokes **every SSO session** of the identity — and with them every
  token, at every restaurant, on every device — clears the cookies here, and sends the
  person to the partner's sign-in page.

**Language**
- FR17: Sign-up, sign-in and the admin are in Armenian by default, with a switcher for
  Armenian, English and Russian. The choice is remembered in the browser. Every text is a
  translation key, not a string in the code.

**Configuration**
- FR18: The access token's lifetime, the SSO session's lifetime, the code's lifetime,
  the number of failures, the length of the block and the refresh token's 30-second
  window are settings, not constants in code.
- FR19: Every address the API sends a person to is built by the `pages` module from the
  base address of the app that serves the page — a setting, the same for every partner —
  the page's path, and an address the API resolved and checked itself — never taken from
  the request ([ADR-0019](../architecture/adr/ADR-0019-partner-sso-sign-in.md),
  [ADR-0026](../architecture/adr/ADR-0026-pages-module.md)):
  - the restaurant's admin — `{restaurantAddress}/admin` with the environment's scheme
    and port (locally `http://{restaurantAddress}:4400/admin`);
  - the partner's sign-in page — the partner's page opened on sign-in, locally
    `http://{partnerAddress}:4200/#signin`;
  - the partner's SSO endpoint — locally `http://{partnerAddress}:3000/api/auth/sso`.

  A restaurant address given in a request is used only when it resolves to a restaurant
  of this partner; then the resolved address is used, not the given string. Anything
  else is treated as no restaurant given.
- FR20: A browser app reaches the API at a template from its settings — the page's own
  host, with a port when one is set: locally `demo.menulabs.localhost:3000/api`, on AWS
  `/api` on the same address. No proxy runs locally. Because locally the port differs,
  the API answers cross-origin requests from any origin, with credentials, only when the
  `APP_ENV` setting is `local`; with any other environment cross-origin calls are
  refused. Every call carries `X-Request-Host`
  ([ADR-0016](../architecture/adr/ADR-0016-restaurant-subdomains.md)).

**The SSO session** ([ADR-0019](../architecture/adr/ADR-0019-partner-sso-sign-in.md))
- FR21: Sign-up and sign-in start an SSO session — the one place a sign-in's lifetime
  lives — and set the `ssoToken` cookie on the partner's domain: JavaScript cannot read
  it, it is sent only to the partner's host, under `/api`, with `SameSite=Lax`, and
  `Secure` wherever the page is on HTTPS. The session lives **30 days from its last
  use**: every visit to the SSO endpoint and every refresh at a restaurant moves its end
  to 30 days from then. The `ssoToken` and `refreshToken` cookies are kept for 400 days,
  the longest browsers allow: they only point at the session, and whether it lives is
  decided by the database on every use — so sliding it on one domain never leaves a dead
  cookie on another.
- FR22: The SSO endpoint, on the partner's domain, takes an optional restaurant address
  and sends the browser on:

  | SSO session | Restaurant given | Goes to |
  |---|---|---|
  | None, expired or revoked | any | the partner's sign-in page, carrying the restaurant |
  | Valid | a restaurant of the person's company | that restaurant's admin, with a one-time code |
  | Valid | none, or not of their company | their company's only restaurant; with several, the oldest |

**Forms**
- FR23: Every field of the sign-up and sign-in forms shows a placeholder with an example
  of what goes in it, in the page's language. A field this clear needs nothing more — no
  description under it.

  | Field | hy | en | ru |
  |---|---|---|---|
  | Restaurant name | Ռեստորան «Արարատ» | Ararat Restaurant | Ресторан «Арарат» |
  | Email (both forms) | name@example.com | name@example.com | name@example.com |
  | Password, sign-up | Առնվազն 8 նիշ | At least 8 characters | Не меньше 8 символов |
  | Password confirmation | Նույն գաղտնաբառը | The same password again | Тот же пароль ещё раз |
  | Password, sign-in | Ձեր գաղտնաբառը | Your password | Ваш пароль |

## 7. UX flow

**Sign-up**
1. The restaurateur opens `menulabs.com/` and presses the sign-up button, or opens
   `menulabs.com/#signup` — in Armenian unless they switch.
2. They enter the restaurant's name, their email, a password twice, and submit.
3. The company, the restaurant, the identity and the Owner's assignment are created, and
   the SSO session starts; the page sends them to `burger-house.menulabs.com/admin?code=…`.
4. The admin exchanges the code; cookies are set; the code leaves the address bar.
5. They see "Burger House", their email, the language switcher and "Sign out".

**Sign-in**
1. The Owner opens `menulabs.com/` and presses "Sign in", or opens `menulabs.com/#signin`
   — or is sent to `menulabs.com/?restaurant=…#signin` by the SSO endpoint, with the
   restaurant they came from.
2. They enter email and password.
3. They are sent to that restaurant's `/admin` — or, with none, to their company's — with
   a code, exchanged as above.

**Coming back to a restaurant**
1. The Owner opens a restaurant's admin of their company where they have no cookies.
2. The admin sends them to `menulabs.com/api/auth/sso?restaurant=…`.
3. Their SSO session is valid, so they are back in the admin with a code, without typing
   the password.

**Staying in and signing out**
1. Days later the access token has expired; the next request refreshes it unseen.
2. More than 30 days without use, the SSO session has ended; the admin sends them through
   the SSO endpoint to `menulabs.com/?restaurant=…#signin`.
3. "Sign out" signs them out everywhere and shows `menulabs.com/#signin`.

## 8. Data
Classes per [data-model](../architecture/data-model.md); columns are settled in the plan.

| Table | Class | New / changed | Holds |
|---|---|---|---|
| Identities | Platform-level, `auth` only | Built (ML-0006) | Email (unique on the platform, lower case), scrypt hash of the password |
| Companies | Partner-owned | New | Name; groups the partner's restaurants, not a level of isolation (ADR-0018) |
| `restaurants` | The restaurant table | Changed | Its company, required; rows created by sign-up |
| Roles | Platform-level, read-only to the API | New | The roles, global to the platform: `owner`, `admin`, `cook`, `accountant`; created by the migration, not by sign-up (ADR-0018) |
| Role assignments | Role assignments — partner-owned, narrowed by the restaurant | New, replaces Restaurant staff | Identity, company, restaurant (empty = company level), and a role from Roles — only a company-level `owner` for now (ADR-0018) |
| Restaurant staff | Restaurant-owned | Removed — replaced by role assignments | — |
| SSO sessions | Platform-level, `auth` only | New | Identity, when it ends (sliding), whether revoked |
| Tokens | Platform-level, `auth` only | New | Hashes of `sso`, access and refresh tokens, the SSO session each belongs to, expiry, whether replaced |
| One-time codes | Platform-level, `auth` only | Built (ML-0006), changed | Hash of the code, identity, the restaurant it is for, expiry, whether used; now also the SSO session it was issued from |
| Failed sign-ins | Platform-level, `auth` only | New | Failures per email, blocked until when |

## 9. API surface
All under `/api/auth/`, JSON in camelCase. Every success body is `{ data, meta? }`; every
error body is `{ statusCode, message?, fields? }`, where `message` is a code such as
`emailAlreadyRegistered` and `fields` names each failing field with its codes on 400. The
pages turn codes into text in the person's language ([api-contracts](../architecture/api-contracts.md)).

| Method and path | Public on | Request | Success | Errors |
|---|---|---|---|---|
| `POST /api/auth/sign-up` | partner domain | `restaurantName`, `email`, `password`, `passwordConfirmation` | 201 `{ data: { redirectUrl } }`, `ssoToken` cookie set | 400, 409 |
| `POST /api/auth/sign-in` | partner domain | `email`, `password`, `restaurant` (optional, a restaurant address) | 200 `{ data: { redirectUrl } }`, `ssoToken` cookie set | 400, 401, 429 |
| `GET /api/auth/sso` | partner domain | query `restaurant` (optional, a restaurant address) | 302 to an address from FR22 | — |
| `POST /api/auth/exchange` | restaurant address | `code` | 204, cookies set | 400, 401 |
| `GET /api/pages/links` | partner domain, restaurant address | — | 200 `{ data: { partner: { name, homeUrl, signUpUrl, signInUrl }, restaurant?: { homeUrl, adminUrl, signInUrl } } }` — `partner.signUpUrl` and `partner.signInUrl` are the partner's page opened on `#signup` and `#signin`; `restaurant.signInUrl` is the SSO endpoint carrying this restaurant's address (ADR-0026, ADR-0030) | — |
| `GET /api/auth/session` | — (closed) | — | 200 `{ data: { email, restaurant: { name } } }` | 401, 403 |
| `POST /api/auth/sign-out` | — (closed) | — | 204, cookies cleared | 401, 403 |

Tokens are refreshed by the guard on any closed request; there is no refresh endpoint.

## 10. Acceptance criteria
- [ ] AC1 — GIVEN the MenuLabs sign-up page, WHEN a restaurant name, a new email and a valid password twice are submitted, THEN an identity, a company named after the restaurant under MenuLabs, the restaurant in that company and a company-level `owner` role assignment for that identity exist, with no restaurant-level assignment; AND an SSO session exists and the `ssoToken` cookie is set; AND the answer carries the restaurant's admin address with a one-time code (FR1, FR5, FR6, FR21)
- [ ] AC2 — GIVEN a sign-up with a missing field, an invalid email, a password shorter than 8 or longer than 128, or a confirmation that differs, WHEN it is submitted, THEN it is refused with 400 naming each failing field, and nothing is created (FR1, FR2)
- [ ] AC3 — GIVEN an email that already belongs to an identity, in any letter case, WHEN it is used to sign up, THEN it is refused with 409 and nothing is created (FR3)
- [ ] AC4 — GIVEN restaurant names "Burger House", "Ресторан «Арарат»", "Արարատ", "Admin" and a name whose slug would run past 63 characters, WHEN they are signed up under one partner, THEN their slugs are `burger-house`, `restoran-ararat`, `ararat`, `admin-2`, and one of at most 63 characters cut at a word boundary; AND a second "Burger House" gets `burger-house-2`; AND GIVEN the names "🍔🍔" and "!!!", WHEN they are signed up, THEN each is refused with 400 and the code `invalidCharacters` on the name, in the browser and by the API, and nothing is created (FR2, FR4)
- [ ] AC5 — GIVEN an Owner's identity, WHEN they sign in on the MenuLabs domain with the right email and password, THEN an SSO session starts, the `ssoToken` cookie is set, and the answer is their restaurant's admin address with a one-time code; AND WHEN they also give the address of a restaurant of their company, THEN the answer is that restaurant's (FR7, FR21, FR22)
- [ ] AC6 — GIVEN an unknown email, a wrong password, or an identity with no company-level role assignment under this partner, WHEN sign-in is tried, THEN each gets 401 with the same message (FR8)
- [ ] AC7 — GIVEN 5 failed sign-ins for one email, WHEN a 6th is tried within 15 minutes, even with the right password, THEN it gets 429; AND after a successful sign-in the count starts again (FR9)
- [ ] AC8 — GIVEN a valid code for a restaurant, WHEN the admin on that restaurant's address exchanges it, THEN the access and refresh cookies are set, HttpOnly, SameSite=Lax, on that domain only, belonging to the SSO session the code came from; AND the same code exchanged again, after 60 seconds, or on another restaurant's address is refused with 401 (FR10)
- [ ] AC9 — GIVEN every route of the API, WHEN each is called with no sign-in on a partner domain and on a restaurant's address, THEN only the routes on the public list, on the kind of address it names, answer without 401 (FR11, FR13)
- [ ] AC10 — GIVEN two companies under one partner, and the Owner of the first signed in, WHEN the Owner calls a closed endpoint at a restaurant of the second company with their tokens, THEN it is refused with 403; AND at another restaurant of their own company, reached through the SSO endpoint, it succeeds (FR11)
- [ ] AC11 — GIVEN an expired access token and a valid refresh token, WHEN any request is made, THEN it succeeds, a new pair of cookies is set, the old refresh token no longer works, and the SSO session ends 30 days from now; AND GIVEN a replaced refresh token presented again within 30 seconds of its replacement, THEN the request succeeds with a new access token only; AND GIVEN one presented later, THEN the whole SSO session is revoked — the request gets 401, the tokens at the person's other restaurants and the `ssoToken` of that session no longer work (FR12, FR21)
- [ ] AC12 — GIVEN a signed-in Owner, WHEN the admin opens, THEN it shows the restaurant's name, the email, the language switcher and "Sign out" (FR14)
- [ ] AC13 — GIVEN no valid sign-in at a restaurant, WHEN its admin opens, THEN it sends the person to the partner's SSO endpoint carrying its address; AND with a valid SSO session they are back in that admin without typing a password; AND without one they reach the partner's sign-in page, and after signing in there they are back in that restaurant's admin (FR15, FR22)
- [ ] AC14 — GIVEN an Owner signed in on two devices, WHEN they sign out on one, THEN neither device's tokens nor SSO sessions work and the first is on the partner's sign-in page (FR16)
- [ ] AC15 — GIVEN the partner's page with its sign-up and sign-in, and the admin, WHEN opened for the first time, THEN they are in Armenian; AND WHEN English or Russian is chosen, THEN the page switches and stays in that language on the next visit (FR17)
- [ ] AC16 — GIVEN a sign-up, sign-in or SSO request that carries an address of its own (in the body or a query string), or a restaurant address of another partner or one that resolves to nothing, WHEN the answer is built, THEN every address in it is built from the templates and the addresses the API resolved, and the given address is ignored (FR19)
- [ ] AC17 — GIVEN the SSO endpoint, WHEN it is called with no valid SSO session, THEN it sends the browser to the partner's sign-in page carrying the checked restaurant address; AND WHEN called with a valid session and a restaurant of the person's company, THEN to that restaurant's admin with a one-time code; AND WHEN called with a valid session and no restaurant, or one outside their company, THEN to their company's restaurant (FR22)
- [ ] AC18 — GIVEN a company with two restaurants and a valid SSO session of its Owner, WHEN the SSO endpoint or sign-in is reached with no restaurant given, THEN the person goes to the older restaurant (FR22)
- [ ] AC19 — GIVEN an SSO session last used 29 days ago, WHEN the SSO endpoint is visited, THEN it is valid and now ends 30 days from this visit; AND GIVEN one last used more than 30 days ago, THEN it is treated as no session (FR21)
- [ ] AC20 — GIVEN the sign-up and sign-in forms, WHEN opened in Armenian, English or Russian, THEN every field shows its placeholder from FR23 in that language (FR23)

## 11. Edge cases & error states
- Two sign-ups with the same restaurant name at the same moment — the first gets the
  slug; the second is refused with 409 `restaurantAddressTaken`, not retried, and
  nothing of it is created.
- Two sign-ups with the same email at the same moment — one succeeds, the other gets 409.
- A sign-up that fails half-way creates nothing: no identity without a company, no
  company without its restaurant and Owner.
- The code is used after the person waited more than 60 seconds on a slow redirect —
  refused; the admin sends them to the SSO endpoint again.
- Sign-in on a domain that is not a partner domain (a restaurant's address) — the
  sign-in and SSO endpoints are not public there, so they get 401.
- A signed-in person opens `/#signin` again — the form is shown; signing in again starts
  another SSO session beside the first.
- A sign-up in a browser that already holds an `ssoToken` — the new session's cookie
  replaces it.
- The SSO session ends while the admin is open — the next refresh fails with 401 and the
  admin sends the person to the SSO endpoint, which shows the sign-in page.
- An email with capital letters signs up, then signs in in lower case — the same identity.
- A name that transliterates to exactly 63 characters, or to a reserved word plus a
  number past 63 — still at most 63, the number kept.

## 12. Security & permissions
- Role required: none for the public endpoints; for the closed ones, a role assignment in
  the restaurant's company, at company level or for this restaurant — only the company's
  Owner exists.
- Partner scoping: the identity and sign-in tables are platform-level and touched only by
  the `auth` module. Role assignments are partner-owned and, at a restaurant's address,
  narrowed to those with no restaurant or this one; the company is compared by the
  application, so an Owner of one company gets 403 at another company's restaurant under
  the same partner. Sign-up creates the company and the restaurant under the partner the
  domain resolves to, never one named in the body.
- Passwords are hashed with scrypt; tokens and codes are stored only as hashes.
- Cookies: HttpOnly, SameSite=Lax, host-only, Secure on HTTPS. Every call that is not a
  `GET` also carries `X-Request-Host`, which a cross-site form cannot send; without it the
  call is refused. A `GET` with no header — a page the browser goes to, the SSO endpoint
  — is resolved from its own host, and no `GET` changes anything an outside link could
  abuse ([ADR-0016](../architecture/adr/ADR-0016-restaurant-subdomains.md)).
- Redirects only to addresses built from the templates and addresses the API resolved —
  never to one taken from the request (FR19).
- One sign-in lifetime, in the SSO session; a copied refresh token ends the whole
  session, and signing out ends every session of the person.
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
  [ADR-0017](../architecture/adr/ADR-0017-single-sign-on-identity.md),
  [ADR-0018](../architecture/adr/ADR-0018-companies-and-role-assignments.md),
  [ADR-0019](../architecture/adr/ADR-0019-partner-sso-sign-in.md),
  [ADR-0020](../architecture/adr/ADR-0020-frontend-design-system.md),
  [ADR-0021](../architecture/adr/ADR-0021-frontend-api-sdk.md),
  [ADR-0026](../architecture/adr/ADR-0026-pages-module.md),
  [ADR-0030](../architecture/adr/ADR-0030-partner-landing-variants.md).
- Patterns: in `nest-dev.md`, permissions per role are still TBD. Request validation,
  controllers, serialization, errors and work across several statements were decided
  while planning ML-0006; redirects, and how the signed-in person reaches a handler,
  while planning ML-0007. In `react-dev.md`, what the sign-up and sign-in pages need —
  components, settings, calling the API, forms, translations, errors, styling, tests —
  was decided while planning ML-0009, on the design system of ADR-0020; the admin's —
  no router yet, its settings from `config.json`, its translations — while planning
  ML-0010, every app calling the API through the SDK of ADR-0021.

## 14. Open questions
None. How long the browser keeps the `ssoToken` and `refreshToken` cookies was settled
while planning ML-0007 (FR21).

## 15. References

### Architecture
- Data model: Accounts, Sign-in, `companies`, `restaurants` — [data-model](../architecture/data-model.md)
- API contracts: the three constraints on every endpoint — [api-contracts](../architecture/api-contracts.md)
- ADRs: ADR-0010, ADR-0011, ADR-0014, ADR-0016, ADR-0017, ADR-0018, ADR-0019, ADR-0020, ADR-0021, ADR-0026, ADR-0030

### Product
- PRD goals: self-service onboarding through the partner's link; the Owner is whoever
  signs up; roles ([PRD](../product/PRD.md) §4.3, §5)
- Glossary terms: Partner, Company, Restaurant, Domain, Slug, Identity, SSO session,
  One-time code, User, Role, Role assignment, Admin Interface

## Changelog
| Version | Date | Change |
|---------|------|--------|
| 1.0 | 2026-11-01 | Initial draft |
| 1.1 | 2026-11-01 | FR20: cross-origin calls allowed from any origin when `APP_ENV` is `local`, instead of a list of origins (developer's decision while planning ML-0005) |
| 1.2 | 2026-11-01 | FR6, FR7, FR19, AC16: the redirect after sign-in is one platform-wide setting instead of a table of rules per partner; the sign-in redirects table and the open question about a partner without a rule are removed (developer's decision while planning ML-0006; ADR-0017 revised) |
| 1.3 | 2026-11-01 | §9: success bodies are `{ data, meta? }`, error bodies `{ statusCode, message?, fields? }` with codes; §11: two sign-ups with the same name at once — the second gets 409 `restaurantAddressTaken` instead of a distinct slug (developer's decisions while planning ML-0006) |
| 1.4 | 2026-11-02 | FR2: the restaurant name is 1–120 characters, trimmed; FR4: the transliteration tables (ICAO Doc 9303, BGN/PCGN); §13: the backend patterns decided in ML-0006; §14: both open questions closed (documentation audit of ML-0006) |
| 1.5 | 2026-11-08 | Companies and partner-domain SSO (ADR-0018, ADR-0019): sign-up creates a company and a company-level Owner assignment instead of a restaurant staff account, and starts an SSO session; sign-in only for company-level assignments, takes an optional restaurant, starts an SSO session; new SSO endpoint (FR22); restaurant tokens belong to the session, which has one sliding 30-day lifetime (FR21); a reused refresh token revokes the whole session; sign-out revokes every session; access needs an assignment in the restaurant's company; redirects from three templates; AC1, AC5, AC6, AC8, AC10, AC11, AC13, AC14, AC16 changed, AC17–AC19 added; status back to draft (developer's decisions, `/architecture` and `/spec` 2026-11-08) |
| 1.6 | 2026-11-10 | §8: the Roles table — platform-level, global roles created by the migration — and role assignments take their role from it, instead of a role column of their own (developer's decision while planning ML-0011; ADR-0018 revised) |
| 1.7 | 2026-11-10 | FR21: the `ssoToken` and `refreshToken` cookies are kept 400 days and the database decides whether the session lives — §14's question closed (developer's decision while planning ML-0007); §12: a `GET` with no header is resolved from its own host, every other call still needs `X-Request-Host` (developer's decisions reviewing ML-0007; ADR-0016 revised) |
| 1.8 | 2026-11-10 | FR12, AC11, §9: the guard refreshes, not a middleware; a replaced refresh token presented again within 30 seconds gets a new access token only, later it revokes the session; a failed refresh clears the restaurant's cookies; FR18: the window is a setting (developer's decisions while planning ML-0008) |
| 1.9 | 2026-11-10 | §13: the frontend patterns the sign-up and sign-in pages need are decided (planning ML-0009), on the design system of ADR-0020, added to §13 and §15; no requirement or acceptance criterion changed (documentation audit of ML-0009) |
| 1.10 | 2026-11-11 | §13: the admin's patterns are decided (planning ML-0010) — no router yet — and every app calls the API through the SDK of ADR-0021, added to §13 and §15; no requirement or acceptance criterion changed (documentation audit of ML-0010) |
| 1.11 | 2026-11-14 | FR15, FR19, §9, §13, §15: addresses are built by the `pages` module from one base address per app; `GET /api/auth/sign-in-address` is replaced by `GET /api/pages/links`, whose `restaurant.signInUrl` the admin uses; the addresses themselves do not change (ADR-0026, `/architecture` 2026-11-14) |
| 1.12 | 2026-11-15 | FR2: the restaurant name allows only Armenian, Russian and Latin letters (with accents too), digits, spaces and `& ' - . , ( ) « » “ ” " ’ –`, with at least one letter or digit, refused otherwise with `invalidCharacters`; FR4: no `restaurant` for an empty slug, which can no longer happen; AC4 changed; FR23 and AC20: every field of sign-up and sign-in shows a placeholder with an example (developer's decisions while implementing ML-0015) |
| 1.13 | 2026-11-22 | Sign-up and sign-in leave `/signup` and `/login` for a dialog on the partner's page (SPEC-0002, FR39), opened on `/#signup` and `/#signin`, the restaurant asking as `/?restaurant=<address>#signin`; FR7, FR19, §7, §9 (`partner.name`), AC15, AC20, §11 follow. The forms, their checks and what happens after them do not change (ADR-0030; developer's decisions, ML-0021 planning) |
