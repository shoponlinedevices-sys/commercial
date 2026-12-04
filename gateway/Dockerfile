FROM node:22-alpine

WORKDIR /app

RUN corepack enable && corepack prepare pnpm@9.6.0 --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY gateway/package.json gateway/package.json
COPY packages/contracts/package.json packages/contracts/package.json

RUN pnpm install --frozen-lockfile --filter gateway...

COPY gateway ./gateway
COPY packages/contracts ./packages/contracts

RUN pnpm --filter gateway build

ENV NODE_ENV=production

EXPOSE 4000

CMD ["node", "gateway/dist/gateway/src/main.js"]
