# Product Requirements Document (PRD)

**Product:** AI-Native Restaurant Management & Menu Platform
**Type:** Multi-tenant SaaS
**Document scope:** Problem · Goals · Users
**Status:** Draft v0.1

---

## 1. Overview

An AI-controlled, multi-tenant SaaS platform that lets restaurants run their menu, ordering, and back-office operations through natural language. On both the guest side and the restaurant-admin side, voice and text are the primary interface: users speak or type in any language, and the AI translates intent into the actions the backend API already exposes.

The platform is delivered as a **web application** (no native mobile/iOS app), accessible to guests via NFC tap or QR code and to restaurants via a web dashboard.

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
- Enable **AI-assisted branding** of the guest-facing menu: staff describe a color palette or design direction and the AI applies branding (colors, fonts, images) while keeping the underlying HTML structure and components consistent.
- Operate as a **scalable multi-tenant SaaS**, where many independent restaurants onboard, each with isolated data, branding, and roles.

### 3.2 Non-Goals (for this phase)

- No native mobile or iOS application — the product is a web app only.
- Guest access is via **NFC and QR only** — no blockchain/NFT-based access.
- The AI customizes branding only; it does **not** restructure the core HTML layout or components of the guest menu.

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

Restaurant operators working under a **multi-role system**. Initial roles:

- **Owner** — top-level access to the tenant's account, settings, and billing.
- **Admin** — manages menu, recipes, branding, and day-to-day operations.
- **Cook** — kitchen-facing; sees and works orders routed to their position.
- **Accountant** — manages payments, costs, and financial reporting.

*(Roles may expand; permissions per role TBD.)*

- **Menu & recipes:** create dishes, add recipes and ingredients.
- **Cost control:** automatic cost calculation based on ingredient cost and usage amounts.
- **Branding:** specify a color palette or design direction; the AI generates and modifies the guest-side menu's branding (colors, fonts, images) while the main HTML structure and components remain unchanged.
- **Kitchen operations:** orders are routed by **position**. The kitchen works per position (e.g. hot dishes, other dishes), and each position receives its own relevant part of an order. Position setup and routing rules are **configurable by the cook/kitchen team**. Orders can be printed or shown on a display.
- **Payments & operations:** manage payments and related operational tasks.
- **Interaction:** all admin functionality is reachable through voice commands or text, just like the guest side.

**Representative needs:** manage the full operation without learning multiple tools; understand dish profitability automatically; brand the menu without a designer; route orders to the kitchen reliably.

### 4.3 Platform Tenants (SaaS Level)

Each restaurant is an independent **tenant** on the shared platform.

- Isolated data, menu, branding, users, and roles per tenant.
- **Subscription-based billing:** each tenant subscribes and is charged on a recurring basis.
- **AI features (Admin side)** are charged as an **add-on**, on top of the base subscription.
- **AI features (Client/guest side)** may be **limited according to the tenant's subscription tier** — the exact boundaries and metering need deeper investigation later.
- Shared underlying component structure across tenants, differentiated by AI-applied branding.
- Self-service onboarding for new restaurants (flow details TBD).

**Target market at launch:** Armenia — payments via a **local Armenian provider**, with **Stripe** as a possible secondary option.

---

## 5. Resolved Decisions

- **Guest access:** NFC (tap) and QR code — confirmed. No blockchain/NFT.
- **Admin roles (initial):** Owner, Admin, Cook, Accountant.
- **Payments:** launching in **Armenia** with a local provider; Stripe as a possible secondary.
- **Kitchen routing:** position-based (e.g. hot dishes, other dishes); each position gets its part of the order; configurable by the kitchen team.
- **Billing:** subscription-based per tenant; Admin AI features are a paid add-on; guest AI features may be capped by subscription tier.

## 6. Open Questions

- Which specific **local Armenian payment provider(s)** at launch?
- Detailed **permissions matrix** per role (Owner / Admin / Cook / Accountant).
- **AI metering model** — how Admin AI add-on usage is measured and priced.
- **Guest AI limits per tier** — needs deeper investigation (usage caps, throttling, feature gating).
- **Subscription tiers** — how many, and what each includes.
- **Tenant onboarding flow** — self-service steps, verification, provisioning.

---

*Next documents to follow: Success Metrics, Feature/Scope breakdown, and technical specifications for code generation.*
