FROM scratch AS npm_cache

FROM node:24-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
ARG SKILLNOVA_NPM_OFFLINE=false
RUN --mount=type=bind,from=npm_cache,target=/root/.npm/_cacache,rw \
    --mount=type=secret,id=npm_ca \
    if [ -f /run/secrets/npm_ca ]; then \
      export NPM_CONFIG_CAFILE=/run/secrets/npm_ca; \
    fi; \
    npm ci --offline="$SKILLNOVA_NPM_OFFLINE" --no-audit --no-fund

FROM node:24-bookworm-slim AS build
WORKDIR /app
ARG SITE_URL=http://localhost:3000
ARG SITE_INDEXABLE=false
ENV SITE_URL=$SITE_URL SITE_INDEXABLE=$SITE_INDEXABLE NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:24-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000 NEXT_TELEMETRY_DISABLED=1
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
