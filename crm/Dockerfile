FROM node:22-alpine AS build

WORKDIR /app

RUN corepack enable && corepack prepare pnpm@9.6.0 --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY crm/package.json crm/package.json

RUN --mount=type=cache,target=/root/.local/share/pnpm/store/v9 pnpm install --frozen-lockfile --filter commercial-crm...

COPY crm ./crm

ARG NEXT_PUBLIC_GATEWAY_URL
ENV NEXT_PUBLIC_GATEWAY_URL=${NEXT_PUBLIC_GATEWAY_URL}

WORKDIR /app/crm

RUN pnpm build

FROM nginx:alpine

COPY --from=build /app/crm/out/ /usr/share/nginx/html/
COPY crm/nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
