# Product Requirements Document (PRD)

**Product:** AI-Native Restaurant Management & Menu Platform
**Type:** Multi-tenant SaaS
**Document scope:** Problem · Goals · Users
**Status:** Draft v0.2

---

## 1. Overview

An AI-controlled, multi-tenant SaaS platform that lets restaurants run their menu, ordering, and back-office operations through natural language. On both the guest side and the restaurant-admin side, voice and text are the primary interface: users speak or type in any language, and the AI translates intent into the actions the backend API already exposes.

The platform is delivered as a **web application** (no native mobile/iOS app), accessible to guests via NFC tap or QR code and to restaurants via a web dashboard.

The platform is sold through **Partners** — resellers who operate on their own domain and
bring restaurants onto the platform. A restaurant cannot sign up on its own; it joins
through its partner's link. A partner sees only a list of its restaurants and a closed
set of high-level fields, never their menus, orders, or money. At launch exactly one
partner exists — **MenuLabs** — created by hand; there is no partner registration.
Inside a partner, restaurants belong to a **Company** — the business that runs them; one
company may run several restaurants.
Details and consequences: [ADR-0010](../architecture/adr/ADR-0010-partner-as-tenant.md),
[ADR-0011](../architecture/adr/ADR-0011-separate-account-tables.md),
[ADR-0012](../architecture/adr/ADR-0012-domains-and-context-resolution.md),
[ADR-0018](../architecture/adr/ADR-0018-companies-and-role-assignments.md).

---

## 2. Problem

Restaurants today juggle a fragmented stack: static digital menus, separate POS systems, manual recipe/cost spreadsheets, and design agencies for branding. Guests, meanwhile, navigate rigid menu UIs that rarely account for language, dietary needs, or personalization.

The core problems this platform addresses:

- **Rigid guest experience.** Traditional digital menus force users through fixed navigation and are rarely multilingual or dietary-aware. A guest who wants "pork dishes, no gluten" has to hunt manually.
- **Language barriers.** Menus are typically offered in one or few languages, excluding travelers and diverse local populations.
- **Operational fragmentation.** Menu management, recipe costing, order routing to the kitchen, payments, and branding live in disconnected tools.
- **Costing is manual and error-prone.** Dish profitability depends on ingredient cost and usage, which restaurants often calculate by hand or not at all.
- **Branding requires specialists.** Customizing a menu's look (colors, fonts, imagery) usually needs a designer or developer.
- **High operational learning curve.** Staff must learn multiple software interfaces to perform routine tasks.

**Opportunity:** collapse this entire stack into one AI-native platform where any operation — for guests or staff — can be reached through natural conversation, removing UI complexity and lowering the skill barrier to running a modern restaurant.

---

## 3. Goals

### 3.1 Product Goals

- Deliver a **fully AI-controlled interface** where guests and staff accomplish tasks through voice or text in any language, with the AI mapping natural-language intent to existing backend API operations.
- Provide guests a **frictionless, personalized ordering experience** — accessible instantly via NFC or QR, with dietary/preference filtering, ordering in-restaurant or from home, saved payment methods, and a personal account with bonuses and offers.
- Give restaurants a **unified admin platform** covering menu/recipe/ingredient management, automated cost calculation, order routing to the kitchen, payments, and role-based access — all operable by voice or text.
- Enable **AI-assisted branding** of the guest-facing menu: staff describe a color palette or design direction and the AI applies branding (colors, fonts, images) and chooses, for each section of the menu, one of several predefined component variants — never creating or changing code or HTML.
- Make every screen and every message **exceptionally simple and clear**, so a person who has never used such a tool succeeds on the first try — above all in the admin. A field shows an example of what goes in it; a message says what is wrong and how to fix it.
- Operate as a **scalable multi-tenant SaaS sold through partners**, where each partner is an isolated account and its restaurants are a second, separately isolated level inside it — each restaurant with its own data, branding, and roles.

### 3.2 Non-Goals (for this phase)

- No native mobile or iOS application — the product is a web app only.
- Guest access is via **NFC and QR only** — no blockchain/NFT-based access.
- The AI customizes branding and chooses among predefined component variants only; it does **not** create or change code, HTML, or components of the guest menu.

*(Success metrics intentionally deferred — this version covers Problem, Goals, and Users only.)*

---

## 4. Target Users

### 4.1 Guests (Client Side)

People dining in a restaurant or ordering from home.

- **Access:** open the menu by tapping an NFC chip or scanning a QR code — no app install.
- **Interaction:** speak or type in any language; AI speech-to-text/text understands commands and runs the corresponding requests (e.g. *"show me pork dishes, no gluten"*). Any operation the backend API supports is reachable this way.
- **Ordering:** attach a payment method and place an order in-restaurant or from home.
- **Accounts:** register to receive a personal cabinet, earn bonuses, view offers/ads, and store personal info.
- **Core value:** an interactive, always-updated, personalized experience that keeps the guest informed and engaged.

**Representative needs:** order in their own language; filter by diet/preference conversationally; pay easily; be recognized and rewarded on return visits.

### 4.2 Restaurant Staff (Admin Side)

Restaurant operators working under a **multi-role system**. A person holds a role either
in a whole **company** — reaching every restaurant it runs — or in one restaurant of it
([ADR-0018](../architecture/adr/ADR-0018-companies-and-role-assignments.md)). Initial roles:

- **Owner** — top-level access to the company and every restaurant in it: accounts,
  settings, and billing. Held at company level.
- **Admin** — manages menu, recipes, branding, and day-to-day operations.
- **Cook** — kitchen-facing; sees and works orders routed to their position.
- **Accountant** — manages payments, costs, and financial reporting.

*(Roles may expand; permissions per role TBD.)*

- **Menu & recipes:** create dishes, add recipes and ingredients.
- **Cost control:** automatic cost calculation based on ingredient cost and usage amounts.
- **Branding:** specify a color palette or design direction; the AI generates and modifies the guest-side menu's branding (colors, fonts, images) and picks, for each section, one of several predefined component variants; it never writes or changes code or HTML.
- **Kitchen operations:** orders are routed by **position**. The kitchen works per position (e.g. hot dishes, other dishes), and each position receives its own relevant part of an order. Position setup and routing rules are **configurable by the cook/kitchen team**. Orders can be printed or shown on a display.
- **Payments & operations:** manage payments and related operational tasks.
- **Interaction:** all admin functionality is reachable through voice commands or text, just like the guest side.

**Representative needs:** manage the full operation without learning multiple tools; understand dish profitability automatically; brand the menu without a designer; route orders to the kitchen reliably.

### 4.3 Partners (SaaS Level)

Each **partner** is an independent account on the shared platform — the unit of
isolation. Restaurants live inside a partner and are isolated from each other as well.

- Isolated data, menu, branding, users, and roles per restaurant, inside a partner.
- A partner operates on its own domain and brings restaurants on through its sign-up
  link. Restaurants cannot join any other way.
- A partner sees only its restaurant list: name, join date, city/address, active or
  suspended, plan. Nothing internal.
- **What a restaurant pays** (decided 2026-11-23, building the partner's page, ML-0021):
  the platform — menu, orders, kitchen, marketing — free for the first 3 months, then
  **9 999 AMD a month**; **AI is paid apart, from day one**: the restaurant sets a limit
  (from 999 AMD) and pays only what AI used, never more; at the limit the AI waiter is
  hidden from guests until a new limit. 0% commission on orders.
- **Who bills whom — still open.** Whether restaurants pay the partner and the partner
  pays the platform a fee, or the platform bills restaurants and pays the partner a
  commission, is an open question.
- **AI features (Admin side)** are charged as an **add-on**, on top of the base subscription.
- **AI features (Client/guest side)** may be **limited according to the subscription tier** — whose tier, and who is billed for it, is part of the open billing question. The exact boundaries and metering need deeper investigation later.
- One shared set of components across all restaurants — each section with several predefined variants — differentiated by AI-applied branding and the variants chosen.
- Onboarding for new restaurants is **self-service through a partner's link** — open to
  anyone who has the link, but never partner-less.

**Target market at launch:** Armenia — payments via a **local Armenian provider**, with **Stripe** as a possible secondary option.

---

## 5. Resolved Decisions

- **Sold through partners:** the partner is the isolation root; restaurants live inside it
  and are isolated from each other. One partner at launch (MenuLabs), seeded by hand, no
  partner registration. A partner operates on its own domain; restaurants are addressed
  under it and may add their own domain later
  ([ADR-0010](../architecture/adr/ADR-0010-partner-as-tenant.md),
  [ADR-0012](../architecture/adr/ADR-0012-domains-and-context-resolution.md)).
- **Restaurant onboarding:** self-service through the partner's permanent link. Signing
  up creates a company and its first restaurant, and whoever signs up becomes the
  company's Owner. A restaurant never moves to another partner.
- **Companies:** a company groups restaurants inside a partner and runs one or more of
  them; one company per person within a partner, for now. Staff hold a role in the whole
  company or in one of its restaurants
  ([ADR-0018](../architecture/adr/ADR-0018-companies-and-role-assignments.md)).
- **Accounts:** a separate table per kind of person
  ([ADR-0011](../architecture/adr/ADR-0011-separate-account-tables.md)); staff of a company
  and of its restaurants are one table of role assignments (ADR-0018).
- **Staff sign-in:** company-level staff sign in on the partner's domain and move between
  their restaurants without signing in again; restaurant-only staff will sign in on the
  restaurant's address. Signing out signs out everywhere
  ([ADR-0019](../architecture/adr/ADR-0019-partner-sso-sign-in.md)).
- **Guest access:** NFC (tap) and QR code — confirmed. No blockchain/NFT.
- **Admin roles (initial):** Owner, Admin, Cook, Accountant.
- **Payments:** launching in **Armenia** with a local provider; Stripe as a possible secondary.
- **Kitchen routing:** position-based (e.g. hot dishes, other dishes); each position gets its part of the order; configurable by the kitchen team.
- **Billing:** the platform 3 months free, then 9 999 AMD a month; AI paid apart on a
  limit the restaurant sets, from 999 AMD, only as used (2026-11-23). **Who pays whom is
  reopened** by the partner layer — see open questions.

## 6. Open Questions

- **Who pays whom.** Restaurants pay the partner and the partner pays a platform fee, or
  the platform bills restaurants and pays the partner a commission. Everything about
  billing depends on this.
- **How far a guest account reaches** — one restaurant, one partner, or the whole
  platform. Blocks modelling anything a guest owns.
- **When partners get their own app**, and when platform staff get accounts. Both are
  deferred; until then, creating a partner and setting its domain is manual database work.
- Which specific **local Armenian payment provider(s)** at launch?
- Detailed **permissions matrix** per role (Owner / Admin / Cook / Accountant).
- **AI metering model** — how Admin AI add-on usage is measured and priced.
- **Guest AI limits per tier** — needs deeper investigation (usage caps, throttling, feature gating).
- **Subscription tiers** — how many, and what each includes.
- **Adding a second restaurant to a company** — sign-up refuses an email that is already
  registered, so it needs a way to add a restaurant while signed in.
- **The restaurant list on the partner's domain**, where a company's staff see their
  restaurants — what it shows and when it is built.

---

*Next documents to follow: Success Metrics, Feature/Scope breakdown, and technical specifications for code generation.*
