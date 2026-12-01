# Stage 1: Build all monorepo workspaces (protocol, game-core, server, web)
FROM node:22-alpine AS builder

WORKDIR /app

ARG VITE_SERVER_URL=https://boardgames.hostbynor.id.vn
ENV VITE_SERVER_URL=${VITE_SERVER_URL}

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/protocol/package.json packages/protocol/package.json
COPY packages/game-core/package.json packages/game-core/package.json
COPY apps/server/package.json apps/server/package.json
COPY apps/web/package.json apps/web/package.json

RUN npm ci --no-audit --no-fund

COPY packages/ packages/
COPY apps/ apps/

RUN npm run build

# Stage 2: Production runtime (Node server + built static web bundle)
FROM node:22-alpine AS runner

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=2567
ENV STATIC_DIR=/app/apps/web/dist

COPY --from=builder /app/package.json /app/package-lock.json ./
COPY --from=builder /app/packages/protocol/package.json packages/protocol/package.json
COPY --from=builder /app/packages/game-core/package.json packages/game-core/package.json
COPY --from=builder /app/apps/server/package.json apps/server/package.json
COPY --from=builder /app/apps/web/package.json apps/web/package.json

RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

COPY --from=builder /app/packages/protocol/dist packages/protocol/dist
COPY --from=builder /app/packages/game-core/dist packages/game-core/dist
COPY --from=builder /app/apps/server/dist apps/server/dist
COPY --from=builder /app/apps/web/dist apps/web/dist

USER node
EXPOSE 2567

CMD ["node", "apps/server/dist/index.js"]
