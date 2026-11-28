
FROM node:22-alpine AS build
WORKDIR /app


COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./


COPY scripts/install-hooks.mjs scripts/
RUN corepack enable && pnpm install --frozen-lockfile
COPY . .
ARG VITE_API_BASE=""
ENV VITE_API_BASE=$VITE_API_BASE


ARG SOURCE_COMMIT=dev
ENV SOURCE_COMMIT=$SOURCE_COMMIT
RUN pnpm build

FROM nginx:alpine AS runtime
COPY --from=build /app/dist /usr/share/nginx/html


COPY nginx.conf /etc/nginx/templates/default.conf.template
ENV BACKEND_UPSTREAM=backend:3000


ENV CSP_CONNECT_SRC=""
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
