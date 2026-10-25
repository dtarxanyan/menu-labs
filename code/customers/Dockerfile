# syntax=docker/dockerfile:1
# Built from the repository root after `yarn nx build customers`
# (.claude/agents/devops.md, Container Images).

FROM node:24-trixie-slim
ENV NODE_ENV=production
ENV PORT=3000
# Next's standalone server otherwise listens on the container's own name only.
ENV HOSTNAME=0.0.0.0
WORKDIR /app

# The app never needs a package manager, and an attacker could use one to install code.
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
  /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
  /usr/local/bin/yarn /usr/local/bin/yarnpkg /opt/yarn-v*

# Standalone output mirrors the workspace layout, so the server sits under code/customers.
COPY code/customers/.next/standalone ./
COPY code/customers/.next/static ./code/customers/.next/static
COPY code/customers/public ./code/customers/public
# Everything else stays root-owned and read-only; Next writes its page and image cache here.
RUN mkdir code/customers/.next/cache && chown node:node code/customers/.next/cache

USER node
EXPOSE 3000
CMD ["node", "code/customers/server.js"]
