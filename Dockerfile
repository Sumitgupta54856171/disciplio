# syntax=docker/dockerfile:1
FROM node:22-bookworm-slim AS base
WORKDIR /app
ENV NODE_ENV=production
RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

FROM base AS dependencies
COPY package.json package-lock.json ./
COPY backend/package.json backend/package.json
COPY frontend/package.json frontend/package.json
RUN npm ci --include=dev

FROM dependencies AS build
ARG API_ORIGIN=http://api:3001/v1
ENV API_ORIGIN=$API_ORIGIN
COPY backend backend
COPY frontend frontend
RUN npm run prisma:generate -w backend \
    && npm run build -w frontend \
    && npm run build -w backend

FROM base AS production-dependencies
COPY package.json package-lock.json ./
COPY backend/package.json backend/package.json
COPY frontend/package.json frontend/package.json
COPY backend/prisma backend/prisma
COPY backend/prisma.config.ts backend/prisma.config.ts
RUN npm ci --omit=dev \
    && npm run prisma:generate -w backend \
    && npm cache clean --force

FROM base AS api
COPY --from=production-dependencies /app/node_modules ./node_modules
COPY --from=production-dependencies /app/backend ./backend
COPY --from=build /app/backend/dist ./backend/dist
COPY package.json package.json
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:3001/v1/health').then(r=>{if(!r.ok)throw new Error(String(r.status))}).catch(()=>process.exit(1))"
CMD ["npm", "run", "start:production", "-w", "backend"]

FROM base AS web
COPY --from=build /app/frontend/.next/standalone ./
COPY --from=build /app/frontend/.next/static ./frontend/.next/static
ENV PORT=3000 HOSTNAME=0.0.0.0
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:3000').then(r=>{if(!r.ok)throw new Error(String(r.status))}).catch(()=>process.exit(1))"
CMD ["node", "frontend/server.js"]
