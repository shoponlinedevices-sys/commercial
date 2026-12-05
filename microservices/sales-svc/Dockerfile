FROM node:22-alpine

WORKDIR /app

RUN corepack enable && corepack prepare pnpm@9.6.0 --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY microservices/sales-svc/package.json microservices/sales-svc/package.json

RUN pnpm install --frozen-lockfile --filter sales-svc...

COPY microservices/sales-svc ./microservices/sales-svc
COPY packages/contracts ./packages/contracts

WORKDIR /app/microservices/sales-svc

RUN pnpm build

ENV NODE_ENV=production

EXPOSE 50055 3001

CMD ["node", "dist/main.js"]
