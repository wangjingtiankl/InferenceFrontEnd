# Multi-stage: build then nginx
FROM node:22-alpine AS build
WORKDIR /app
# pnpm-workspace.yaml must be present at install time: its allowBuilds
# approves esbuild's build script, and pnpm ≥11 hard-errors on ignored builds
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# prepare script target — runs during install; must exist in the image (it
# no-ops here: no .git in context, no git binary in alpine)
COPY scripts/install-hooks.mjs scripts/
RUN corepack enable && pnpm install --frozen-lockfile
COPY . .
ARG VITE_API_BASE=""
ENV VITE_API_BASE=$VITE_API_BASE
# Build identity — baked into the bundle via vite define __BUILD_ID__ (console
# footer + client-event reports). Pass the git sha at image build.
ARG SOURCE_COMMIT=dev
ENV SOURCE_COMMIT=$SOURCE_COMMIT
RUN pnpm build

FROM nginx:alpine AS runtime
COPY --from=build /app/dist /usr/share/nginx/html
# Entrypoint envsubst's /etc/nginx/templates/*.template → conf.d/.
# ${BACKEND_UPSTREAM} is substituted; nginx's own $vars stay literal.
COPY nginx.conf /etc/nginx/templates/default.conf.template
ENV BACKEND_UPSTREAM=backend:3000
# envsubst only substitutes vars defined in the container — without this default,
# a literal "${CSP_CONNECT_SRC}" would leak into the CSP header. Empty = same-origin only.
ENV CSP_CONNECT_SRC=""
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
