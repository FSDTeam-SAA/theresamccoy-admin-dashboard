# syntax=docker/dockerfile:1
# Admin dashboard: production image (Next.js standalone output).
#
#   docker build -t theresamccoy-admin \
#     --build-arg NEXT_PUBLIC_BACKEND_API_URL=...  \
#     --build-arg NEXT_PUBLIC_WEBSITE_URL=... \
#     .
#
# NEXT_PUBLIC_* values are compiled into the browser bundle, so they are build
# arguments and must be the PRODUCTION values. Secrets (NEXTAUTH_SECRET, NEXTAUTH_URL) are
# runtime-only environment variables and are never baked into the image.

FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
# --ignore-scripts: dependency lifecycle scripts never run during image builds.
RUN npm ci --ignore-scripts

FROM node:22-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ARG NEXT_PUBLIC_BACKEND_API_URL
ENV NEXT_PUBLIC_BACKEND_API_URL=$NEXT_PUBLIC_BACKEND_API_URL
ARG NEXT_PUBLIC_WEBSITE_URL
ENV NEXT_PUBLIC_WEBSITE_URL=$NEXT_PUBLIC_WEBSITE_URL
# Call next directly rather than an npm script, so only the framework's own build runs.
RUN npx next build --turbopack

FROM node:22-alpine AS run
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3003 \
    HOSTNAME=0.0.0.0
RUN addgroup -S nextjs -g 1001 && adduser -S nextjs -u 1001 -G nextjs
COPY --from=build --chown=nextjs:nextjs /app/.next/standalone ./
COPY --from=build --chown=nextjs:nextjs /app/.next/static ./.next/static
COPY --from=build --chown=nextjs:nextjs /app/public ./public
USER nextjs
EXPOSE 3003
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3003/api/auth/csrf >/dev/null || exit 1
CMD ["node", "server.js"]
