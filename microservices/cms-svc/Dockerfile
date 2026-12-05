FROM node:22-alpine

WORKDIR /app

RUN corepack enable && corepack prepare pnpm@9.6.0 --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY microservices/cms-svc/package.json microservices/cms-svc/package.json

RUN pnpm install --frozen-lockfile --filter cms-svc...

COPY microservices/cms-svc ./microservices/cms-svc
COPY packages/contracts ./packages/contracts

WORKDIR /app/microservices/cms-svc

RUN pnpm build

ENV NODE_ENV=production

EXPOSE 50057 3007

CMD ["node", "dist/main.js"]
