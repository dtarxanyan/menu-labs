# syntax=docker/dockerfile:1
# Built from the repository root after `yarn nx build backend`
# (.claude/agents/devops.md, Container Images).

FROM node:24-trixie-slim AS dependencies
WORKDIR /app

# Manifests only, so a code change anywhere reuses the install layer. Yarn needs every
# package's manifest to read the workspace lockfile; without .yarnrc.yml it falls back
# to Plug'n'Play. COPY with a wildcard would flatten the folders, so each package under
# code/ is listed by hand — a new package is added here.
COPY package.json yarn.lock .yarnrc.yml ./
COPY code/admin/package.json code/admin/
COPY code/backend/package.json code/backend/
COPY code/customers/package.json code/customers/
COPY code/partners/package.json code/partners/
COPY code/shared/package.json code/shared/

RUN corepack enable
RUN --mount=type=cache,target=/root/.yarn/berry/cache \
  yarn workspaces focus backend --production

FROM node:24-trixie-slim AS runtime
ENV NODE_ENV=production
ENV PORT=3000
WORKDIR /app

# The app never needs a package manager, and an attacker could use one to install code.
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
  /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
  /usr/local/bin/yarn /usr/local/bin/yarnpkg /opt/yarn-v*

COPY --from=dependencies /app/node_modules ./node_modules
COPY code/backend/dist/main.js ./

USER node
EXPOSE 3000
CMD ["node", "main.js"]
