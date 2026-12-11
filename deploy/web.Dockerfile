# The web app's image (#86). Build with the web app's folder as the context:
#   docker build -f deploy/web.Dockerfile --build-arg GIT_COMMIT=<sha> frontend
# Stage 1 installs the packages with the locked versions and runs `next build`. Stage 2 holds only
# Next.js's standalone server, its static files and public/ (the photos): no build tools, no tests,
# no sharp or libvips (register lines BE-47, BE-48).
# Node 26.13.1: 26.14.0's image was built on 1 Dec 2026, under the seven-day wait (WW-20).
FROM node:26.14.0-slim@sha256:0266f6c9d930c7e62881a56f737231ea23fc02b0e96703da0784a09032f71389 AS build
# Node 25 and later ship no corepack, so pnpm comes from npm, at frontend/package.json's packageManager version.
RUN npm install --global pnpm@12.15.0
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
RUN pnpm install --frozen-lockfile
COPY . .
# The health route is prerendered, so the commit is read here, at build time.
ARG GIT_COMMIT=unknown
ENV GIT_COMMIT=$GIT_COMMIT
RUN pnpm exec next build

FROM node:26.14.0-slim@sha256:0266f6c9d930c7e62881a56f737231ea23fc02b0e96703da0784a09032f71389

LABEL org.opencontainers.image.source="https://github.com/olaheavy-dev/vestagraph-platform"

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000

WORKDIR /app
# The standalone server serves .next/static and public/ only once they are copied in beside it.
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public

USER 10001:10001
EXPOSE 3000
CMD ["node", "server.js"]
