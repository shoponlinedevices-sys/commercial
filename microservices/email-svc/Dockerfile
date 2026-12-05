FROM node:22-alpine

WORKDIR /app

RUN corepack enable && corepack prepare pnpm@9.6.0 --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY microservices/email-svc/package.json microservices/email-svc/package.json

RUN pnpm install --frozen-lockfile --filter email-svc...

COPY microservices/email-svc ./microservices/email-svc
COPY packages/contracts ./packages/contracts

WORKDIR /app/microservices/email-svc

RUN pnpm build

ENV NODE_ENV=production

EXPOSE 50056 3010

CMD ["node", "dist/main.js"]
