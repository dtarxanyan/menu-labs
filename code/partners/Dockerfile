# syntax=docker/dockerfile:1
# Built from the repository root after `yarn nx build partners`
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

# Standalone output mirrors the workspace layout, so the server sits under code/partners.
COPY code/partners/.next/standalone ./
COPY code/partners/.next/static ./code/partners/.next/static
COPY code/partners/public ./code/partners/public
# Everything else stays root-owned and read-only; Next writes its page and image cache here.
RUN mkdir code/partners/.next/cache && chown node:node code/partners/.next/cache

USER node
EXPOSE 3000
CMD ["node", "code/partners/server.js"]
