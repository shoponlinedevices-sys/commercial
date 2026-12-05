FROM node:22-alpine

WORKDIR /app

RUN corepack enable && corepack prepare pnpm@9.6.0 --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY microservices/notification-svc/package.json microservices/notification-svc/package.json

RUN pnpm install --frozen-lockfile --filter notification-svc...

COPY microservices/notification-svc ./microservices/notification-svc
COPY packages/contracts ./packages/contracts

WORKDIR /app/microservices/notification-svc

RUN pnpm build

ENV NODE_ENV=production

EXPOSE 50052 3002

CMD ["node", "dist/main.js"]
