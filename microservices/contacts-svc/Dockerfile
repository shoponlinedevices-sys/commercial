FROM node:22-alpine

WORKDIR /app

RUN corepack enable && corepack prepare pnpm@9.6.0 --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY microservices/contacts-svc/package.json microservices/contacts-svc/package.json

RUN pnpm install --frozen-lockfile --filter contacts-svc...

COPY microservices/contacts-svc ./microservices/contacts-svc
COPY packages/contracts ./packages/contracts

WORKDIR /app/microservices/contacts-svc

RUN pnpm build

ENV NODE_ENV=production

EXPOSE 50054 3004

CMD ["node", "dist/main.js"]
