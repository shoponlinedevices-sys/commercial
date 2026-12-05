FROM node:22-alpine

WORKDIR /app

RUN corepack enable && corepack prepare pnpm@9.6.0 --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY microservices/products-svc/package.json microservices/products-svc/package.json
COPY packages/contracts/package.json packages/contracts/package.json

RUN pnpm install --frozen-lockfile --filter products-svc...

COPY microservices/products-svc ./microservices/products-svc
COPY packages/contracts ./packages/contracts

WORKDIR /app/microservices/products-svc

RUN pnpm build

ENV NODE_ENV=production

EXPOSE 50053 3003

CMD ["node", "dist/microservices/products-svc/src/main.js"]
