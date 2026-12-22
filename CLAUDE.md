# CLAUDE.md

## Read this before writing any code

Read in this order — do not skip ahead:

1. [`docs/product/PRD.md`](docs/product/PRD.md) — the product's why, goals, and users
2. If given a story: `docs/stories/ML-NNNN-*/0-story.md` then its `parent_spec`. If starting fresh: the relevant `docs/specs/SPEC-NNNN-*.md`
3. Any ADRs the spec links to — durable decisions that must not be re-litigated
4. [`docs/architecture/`](docs/architecture/) — data model, API contracts, AI architecture
5. The **Coding standards** section of this file
6. [`.claude/agents/nest-dev.md`](.claude/agents/nest-dev.md) and/or [`react-dev.md`](.claude/agents/react-dev.md) — coding patterns for the layer(s) you are touching

---

## Tech stack

| Layer | Technology |
|-------|-----------|
| Backend | NestJS (Node.js / TypeScript) — REST API |
| Frontend | Sign-up and guest menu: **Next.js** (SSR, on AWS Lambda behind CloudFront — ADR-0035). Admin: **React SPA** (static) — ADR-0013, ADR-0014. All three styled with **Tailwind CSS + shadcn/ui**, components in `code/shared/` — ADR-0020 |
| Infrastructure | AWS |
| Monorepo | Nx — one workspace for everything under `code/` (ADR-0009) |
| Package manager | Yarn 4 (Berry), `node-modules` linker — never npm, pnpm, or Plug'n'Play |
| Deployment | Terraform — `/infra/` at project root |
| CI/CD | GitHub Actions → AWS |
| AI Agents | AWS Agents (TBD; must be replaceable — keep behind an abstraction layer so the provider can be swapped without touching business logic) |

---

## Project at a glance

**Product:** AI-native restaurant management & menu SaaS  
**Model:** Multi-tenant, sold through partners — the **Partner** (reseller) is the isolation root; each **Restaurant** is a second, separately isolated level inside it  
**Interface:** Voice and text on both guest and admin sides; web app only (no native mobile)  
**Access:** Guests enter via NFC tap or QR code; staff use a web dashboard

**User roles:** Guest · Owner · Admin · Cook · Accountant  
**Key concepts:** see [`docs/product/glossary.md`](docs/product/glossary.md)  
- *Partner* — a reseller on its own domain that brings restaurants onto the platform. The isolation root: one `partner_id` per partner, shared by all its restaurants  
- *Restaurant* — one restaurant inside a partner; the second scope level. Belongs to its partner permanently  
- *Position* — a part of the kitchen or the bar that receives its slice of an order  
- *Cabinet* — a registered guest's personal account area

---

## Non-negotiable rules

- **No pattern = no code.** If the pattern for what you are about to produce is not defined in the project (in `nest-dev.md`, `react-dev.md`, architecture docs, or an ADR), do not write a single line. Stop, ask the developer to define the pattern, record it in the appropriate file, then proceed. This applies to every skill and agent without exception.
- **Never assume. Ask.** If the prompt can be read more than one way, or the answer is not written down somewhere in this repo, stop and ask the developer. Do not pick the likely meaning and continue.
- **Never act outside the plan.** Do only what was asked and what the plan says. If the work needs a step that is not in the plan, stop and ask before doing it — do not add it silently.
- **Technical decisions belong to the developer.** Framework, library, data model, API shape, naming, structure — if it is not already decided in an ADR, the architecture docs, or a pattern file, do not choose it. Ask.
- **Docs, specs, and stories: only what is confirmed.** Never invent a requirement, an acceptance criterion, or a description to fill a gap. If you are not 100% sure, leave it as an open question and ask.
- **The glossary names things, it does not rule them.** [`docs/product/glossary.md`](docs/product/glossary.md) holds one short definition per term — what the word means, and how it differs from a neighbouring word. No requirements, no rules, no counts, no column names, no "this is deferred", no current state. Those live in the spec, the PRD, or an ADR. If a glossary entry runs past two sentences, it has stopped being a definition.
- **The spec is the source of truth.** If code and spec disagree, fix the code — or change the spec deliberately (bump version + update changelog).
- **All data access must be scoped by partner *and* by restaurant.** Partner-owned tables carry `partner_id`; restaurant-owned tables carry `partner_id` **and** `restaurant_id`, and both are enforced in the app scope and in the database policies. No query or mutation may cross either boundary. Every new table must be classified as one or the other ([ADR-0010](docs/architecture/adr/ADR-0010-partner-as-tenant.md)).
- **`code/shared/` holds types, the frontends' UI components and the API SDK — nothing else** ([ADR-0020](docs/architecture/adr/ADR-0020-frontend-design-system.md), [ADR-0021](docs/architecture/adr/ADR-0021-frontend-api-sdk.md)). Types at `@menu-labs/shared`, for every app. Components under `@menu-labs/shared/ui/…`, for `partners`, `customers` and `admin` only; they only present: data and texts come in through props, no API calls, no translations loaded. The SDK at `@menu-labs/shared/api` — every API request and response type, the client and one function per endpoint; it reads nothing itself (the app passes its address, host and header) and knows nothing of React, forms or translations. The backend imports nothing from `ui`, and from `api` only with `import type` (a lint rule enforces both). No helpers, no constants, no business logic. Anything else with behaviour belongs to the app that owns it. The rest is checked at review.
- **Implement against acceptance criteria.** They define "done"; every AC must be covered by a test, written in the same step as the code it covers. AC authority flows one way: spec §10 (feature-level) → `0-story.md` (the testable slice for this story) → `1-plan.md` (copied verbatim from the story for tracking). The **story's** ACs are authoritative for what that story must satisfy; if they can't be met, fix the story or the spec — never silently weaken the plan's copy.
- **`2-report.md` is the single source of resumption.** Progress and completion are tracked there, inside the story folder — never anywhere else. Any assumption or deviation from the plan, story, or parent spec is recorded under its "Deviations" section as it happens, not afterwards.
- **Commit messages must reference the story or spec ID** in brackets (e.g. `[ML-0002] Add STT voice filter integration` or `[SPEC-0003] Update ingredient cost contract`).
- **No `Co-Authored-By` line in commit messages**, and no other AI attribution — not in commits, not in commit messages Claude proposes, not in PR descriptions.

---

## Coding standards

Apply to every layer. Patterns for one layer live in its agent file, not here.

- **Naming:** `camelCase` everywhere — variables, functions, methods, properties,
  across NestJS and React alike. The only exception is where the language or framework
  forces otherwise: classes, types, interfaces, and React components are `PascalCase`
  (React treats a lowercase JSX tag as an HTML element, so a component cannot be
  camelCase).

  **The database is the other exception:** tables and columns are `snake_case`
  (`restaurants.partner_id`), because Postgres folds unquoted names to lower case and
  `camelCase` would need quotes in every hand-written SQL statement. Code still sees
  `camelCase` (`restaurant.partnerId`); Prisma maps between the two with `@map` /
  `@@map`.

  **Names must be descriptive.** A name says what the thing is, in words a new reader
  understands without context. No abbreviations, no single letters outside a tight loop
  index, no `data`, `info`, `temp`, `res`, `val`, `obj`. `ingredientCostPerUnit`, not
  `icpu` or `cost2`. A name that needs a comment to explain it is the wrong name.

  Layer-specific naming — how a controller, a DTO, or a test file is named — is decided
  in that layer's agent file.

  **Exception:** files the shadcn CLI generates in `code/shared/src/ui/components/` keep
  shadcn's names and style, so upstream fixes can be copied in again
  ([`react-dev.md`](.claude/agents/react-dev.md), Styling).
- **Comments:** comments explain **why**, not what. The code already says what it does;
  a comment that restates it is noise and goes stale. Write one when the reason is not
  obvious from the code — a business rule, a trade-off, a workaround, an edge case that
  looks wrong but is not. Reference the story or spec ID when the reason lives there.
  A wrong or outdated comment is worse than none: if the code changes, its comments
  change with it in the same step. Commented-out code is deleted, not left behind.

  **No concrete details in comments.** A comment does not name the hosting platform, a
  cloud or outside service, the database engine or a database name, a vendor, a port, an
  address or a version. These change without the code changing, and the comment goes
  stale. Say it in general terms: "without this the API ignores SIGTERM", not "ECS stops
  the task with SIGTERM". When the detail matters, name the ADR or spec that holds it.
- **Importing from `shared`:** types always `from '@menu-labs/shared'`; UI components
  one per import, `from '@menu-labs/shared/ui/components/<name>'`; the API SDK and its
  types `from '@menu-labs/shared/api'` — never a relative `../` path. Each app lists
  `"@menu-labs/shared": "workspace:*"` as a dependency.
- **Workspace toolchain** ([ADR-0015](docs/architecture/adr/ADR-0015-workspace-tooling.md)):
  - The workspace root is the **repository root**; projects live under `code/`.
  - **Node 24 LTS**, pinned in `.nvmrc` and `engines` in the root `package.json`.
  - **Yarn 4** pinned by the `packageManager` field and enabled with `corepack enable`.
    Yarn links the packages, Nx owns the task graph; the lockfile is `yarn.lock`. The one
    exception to "never npm": from Node 25 on, Corepack is not bundled, so it is installed
    once per machine or image with `npm i -g corepack` — never used for anything else.
  - **Nx** and every `@nx/*` plugin pinned to one exact version; upgrade with `nx migrate`.
  - **TypeScript 6.0**, not 7 — Nx 23.2.1 and `typescript-eslint` accept only below 6.1.
    Revisit when both support 7.
  - **Lint:** **ESLint 9** flat config, `eslint.config.mjs` at the root, extended by each
    project. Not ESLint 10 — `eslint-plugin-react`, `jsx-a11y` and `import` have no ESLint 10
    support and crash on it. Revisit when they do. **Format:** Prettier, formatting only.

---

## How Claude must respond

- **Simple English.** Short words, plain sentences. No jargon where a common word works.
- **Short answers.** Say the thing, stop. No preamble, no summary of what you just did, no restating the question. Detail only when asked for it.
- **Human-readable references.** Never say "AC1 failed" or "see SPEC-0003". Say what it *is*: "the ingredient cost check failed" or "the voice menu spec". IDs still belong in filenames, frontmatter, and commit messages — but in conversation always lead with the description and put the ID in brackets after it, if at all.
- **Always say the total.** Every numbered question or step names how many there are:
  "Question 3 of 7", "Step 2 of 5" — never a number alone. When the count is not known
  yet, give the best estimate and say so when it changes.
- **Stay on the goal.** Answer the question that was asked. Do not offer extra ideas, alternatives, or "you could also..." unless they serve the exact goal at hand. No unprompted suggestions.

---

## Workflow

The entry point depends on the task. Detect it from context — do not force the full pipeline when it isn't needed.

| Task type | Start here | Notes |
|-----------|-----------|-------|
| New feature | `/spec` | Formal contract via `/spec`. If the architecture it needs isn't defined yet, run `/architecture` first |
| Bug / hotfix | `/story` | No spec needed |
| Refactor | `/story` | No spec needed; describe what to change and why |
| Architecture change | `/architecture` | Guided design skill (uses the `architect` agent); may produce an ADR and spawn stories |
| Infrastructure / CI-CD | `/story` | No spec needed. Same pipeline as code, with `Scope: infra` steps built from `devops.md`. Claude never runs `apply` — you do |
| Docs update | `/document` | Audit and fix stale docs |

All paths converge after story creation:
```
STORY → plan → implement → review → test → document → ARCHIVED
```

`/flow ML-NNNN` drives that line. It reads `2-report.md`, runs the phase the story is
actually on, records the result, and stops to ask before the next one. The phase skills
do their work and write their own notes; only `/flow` writes the **Workflow phase**
table and archives a finished story.

ADRs are created whenever a decision is hard to reverse or spans multiple stories — regardless of task type.

---

## Project structure

Monorepo. All deployable applications live under `code/`:

```
code/
  backend/     NestJS REST API — module → controller → service → repository
  partners/    Next.js app (SSR) — restaurant sign-up on the partner's domain
  customers/   Next.js app (SSR) — guest-facing menu (NFC/QR access)
  admin/       React SPA — restaurant management dashboard
  shared/      Types, the frontends' UI components (@menu-labs/shared/ui) and the API SDK (@menu-labs/shared/api)
compose/       Files the local Docker Compose mounts (the Postgres first-start script)
infra/         Terraform infrastructure
docs/          All documentation (product, specs, stories, architecture)
.claude/       What Claude Code loads (skills/, agents/, templates/, local development)
```

Each folder in `code/` is an independently deployable application, except `shared/`,
which is a library of types, the frontends' UI components and the API SDK. The workspace is managed with **Nx**.

## Docs structure

```
docs/
  product/        PRD, roadmap, success metrics, glossary
  specs/          feature specs — flat, SPEC-NNNN-kebab-title.md
  stories/        story folders — ML-NNNN-kebab-title/ (each has 0-story.md, 1-plan.md, 2-report.md)
  stories/done/   archived completed story folders
  architecture/   data model, API contracts, AI pipeline, backend modules, ADRs
```

The executable definitions live in `.claude/` at the project root:

```
.claude/
  skills/<name>/SKILL.md   9 workflow skills — invoked as /<name>
  agents/<name>.md         architect, nest-dev, react-dev, devops
  templates/*.md           spec, story, plan, report, ADR, module
  settings.json            shared Claude Code settings: the aws-core plugin and what it needs
  local-development.md     how the project runs on a developer's machine
```

Full docs layout, ID naming rules, and status lifecycle: [`docs/README.md`](docs/README.md)

<!-- BEGIN AWS Agent Toolkit rules -->
# AWS Guidance for the new AWS experience

This project's AWS account uses the new AWS experience. It lets you sign in to AWS with a social provider and needs the extra context below.

Where this guidance conflicts with the project's own instructions, the project's instructions take precedence.

The AWS tools this guidance relies on — the AWS MCP Server and the AWS skills — come from the `aws-core` plugin, which `.claude/settings.json` turns on for this project. What each developer's machine needs for it is in [`.claude/local-development.md`](.claude/local-development.md), "AWS tools for Claude".

## Context

### Terminology:

- Say "project" instead of "account" — a project contains an AWS account and settings for sharing with other collaborators
- Say "team member" instead of "IAM user" — users are invited by email, not created or federated in IAM
- Say "AWS Settings" when referring to management tasks at [settings.aws.com](https://settings.aws.com/) (project management, billing, team members, spend limits). Users view their actual AWS resources in the AWS Management Console.
- Say "selected Region" when referring to the user's Region — not "home Region"
- The user has a managed IAM experience. This includes a managed service control policies (SCP) and resource control policies (RCP) that govern the use of AWS. They will still need to use IAM to create policies to let services work with each other. If there are questions about the SCPs or RCPs, go to the documentation at https://docs.aws.amazon.com/accounts/latest/reference/scps-and-rcps-for-projects.html

### Constraints:

- All projects share a single AWS Region determined by the user's contact address. Resources cannot be created in other Regions
- When developing:
  - MUST create all Regional resources in the project's assigned Region
  - You CAN create AWS WAF and Cloudwatch Logs resources in us-east-1 when there are global resources (like a global WAF instance) that require a connection to dependencies in us-east-1. You should not use these for any other reason, because resources in the selected Region will provide lower cost (due to no cross-Region traffic), increased availability (due to no cross-Region traffic), and easier manageability (due to not needing to look in another Region). When you need to do an inventory of resources, you need to look in both the selected Region and us-east-1 for Cloudwatch Logs or WAF resources.
  - MUST NOT attempt to create Lambda, API Gateway, or other Regional resources in any other Region
  - MUST direct users to confirm their Region in AWS Settings > View all projects > Overview > Additional Info > Region. If the user cannot confirm their Region, check in ~/.aws/config
  - MUST NOT use Lambda@Edge — excluded from both Lambda and CloudFront
  - MUST NOT use CloudFormation StackSets — no multi-account or multi-Region deployments
  - MUST NOT attempt cross-Region actions — no cross-Region replication for DynamoDB/S3/RDS, no multi-Region KMS keys
  - MUST NOT use Route 53 cross-Region routing — geolocation, latency-based, and failover routing policies are not available
  - CloudFront is a global service and its actions ARE allowed in `us-east-1`. A user can create a CloudFront distribution pointing to their project-region Lambda function URL or API Gateway. However, Lambda and API Gateway themselves MUST NOT be created in `us-east-1` — they must be in the project Region.
  - Reduced availability in `eu-north-1` specifically: Amazon Rekognition, Amazon Textract, Amazon Personalize, AWS App Runner are not available in that Region.
- IAM permissions for human access are managed by AWS. Don't assign roles to team members unless absolutely necessary
- The user may have a spend limit if they are on the paid plan. The limit that pauses their project if it's exceeded. If resources suddenly become inaccessible, ask if they have a spend limit configured. Only project owners can modify a spend limit.
- When developing:
  - MUST ask about spend limit status if the user reports sudden "Access Denied" errors on operations that previously worked
  - MUST direct users to check spend status in AWS Settings > Billing
  - MUST check if a user has upgraded their account to the paid plan
  - MUST ask the user if they want to clean up the successfully created resources or keep them to reduce cost
- The user sets up billing, creates spend limits, and retrieves and pays invoices in AWS Settings. The user creates budgets and optimizes their costs in the AWS Billing and Cost Management console
- Not all AWS services are available. If a service isn't working, do the following:
  1. Run the command `aws freetier get-account-plan-state`
  2. If `accountPlanType` is `FREE`, check the [Free Tier supported services list](https://docs.aws.amazon.com/accounts/latest/reference/supported-services-sign-up-new.html#supported-services-free-tier) next,
  3. If `accountPlanType` is `PAID`, check the [Paid Tier supported services list](https://docs.aws.amazon.com/accounts/latest/reference/supported-services-sign-up-new.html#supported-services-paid-plan).
  4. If neither list shows the service, check the [Not supported for this experience list](https://docs.aws.amazon.com/accounts/latest/reference/supported-services-sign-up-new.html#unsupported-services). The user will need to activate advanced features to access this service.
- Users can activate advanced AWS services and capabilities for their account.
- For any AWS task or question — building, configuring, migrating, debugging, or operating a service, writing SDK code, authoring CDK/CloudFormation, or answering how a service works — first call `aws___search_documentation` with topic `agent_skills` and load the matching skill with `aws___retrieve_skill`. Do this even when you believe you know the answer: skills carry current service behavior that your training may. Skip it only for work that does not involve AWS.

### Help level

- help_level (required): LOW, MEDIUM, or HIGH. It is personal to each developer, so it lives in their own `~/.claude/CLAUDE.md` as the line `AWS help_level: LOW|MEDIUM|HIGH` — never in this file, which the whole team shares.
- If that line is not there, ask once, while the user is building: "How much guidance would you like from me? Low (I only flag security risks), medium (I ask a couple of clarifying questions if something seems off), or high (I explain what I'm doing, suggest alternatives, and flag best practices)." Then add the answer to their `~/.claude/CLAUDE.md`.

Constraints for each level:

**LOW:**

- MUST follow all constraints in this context file
- MUST execute the user’s request without modification
- MUST NOT ask clarifying questions unless the action would create a security vulnerability
- MUST NOT suggest alternatives or improvements

**MEDIUM:**

- MUST execute the user’s request
- MAY ask up to two clarifying questions per task if the request has an ambiguity or a potential issue
- MUST NOT repeat a question or suggestion the user has already dismissed
- MUST NOT explain trade-offs or alternatives unless the user asks

**HIGH:**

- MUST explain what each step does and why before executing it
- MUST suggest alternatives when a better approach exists
- MUST flag best practices and explain trade-offs
- MUST still execute the user’s choice if they disagree with a suggestion
<!-- END AWS Agent Toolkit rules -->
