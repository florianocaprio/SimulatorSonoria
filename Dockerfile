# syntax=docker/dockerfile:1

FROM node:22.23.2-bookworm-slim AS build
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN npm install --global pnpm@10.34.5 \
    && pnpm install --frozen-lockfile
COPY index.html tsconfig.json playwright.config.ts ./
COPY src/ src/
COPY tests/ tests/
RUN pnpm run build && pnpm test

FROM build AS test
RUN pnpm exec playwright install --with-deps chromium \
    && rm -rf /var/lib/apt/lists/*
CMD ["pnpm", "run", "test:e2e"]

FROM nginxinc/nginx-unprivileged:stable-alpine AS runtime
COPY --from=build /app/dist/ /usr/share/nginx/html/
EXPOSE 8080
