# syntax=docker/dockerfile:1
# Build from the repository root: docker compose build exam-scheduler-service
FROM node:22-alpine AS build
RUN apk add --no-cache openssl && npm install -g pnpm@12.3.4
WORKDIR /repo
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY packages/contracts/package.json packages/contracts/package.json
COPY packages/service-kit/package.json packages/service-kit/package.json
COPY apps/auth-service/package.json apps/auth-service/package.json
COPY apps/question-bank-service/package.json apps/question-bank-service/package.json
COPY apps/exam-scheduler-service/package.json apps/exam-scheduler-service/package.json
COPY apps/exam-taking-service/package.json apps/exam-taking-service/package.json
COPY apps/auto-grading-service/package.json apps/auto-grading-service/package.json
COPY apps/notification-service/package.json apps/notification-service/package.json
COPY apps/report-service/package.json apps/report-service/package.json
COPY apps/web/package.json apps/web/package.json
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm config set store-dir /pnpm/store && \
    pnpm config set fetch-retries 5 && \
    pnpm config set fetch-retry-mintimeout 20000 && \
    pnpm config set fetch-retry-maxtimeout 120000 && \
    pnpm install --filter @exam/exam-scheduler-service... --frozen-lockfile
COPY tsconfig.base.json ./
COPY packages/contracts packages/contracts
COPY packages/service-kit packages/service-kit
COPY apps/exam-scheduler-service apps/exam-scheduler-service
RUN pnpm --filter @exam/contracts build \
 && pnpm --filter @exam/service-kit build \
 && pnpm --filter @exam/exam-scheduler-service prisma:generate \
 && pnpm --filter @exam/exam-scheduler-service build

FROM node:22-alpine AS runtime
RUN apk add --no-cache openssl
ENV NODE_ENV=production
WORKDIR /repo
COPY --from=build /repo /repo
WORKDIR /repo/apps/exam-scheduler-service
EXPOSE 3000
CMD ["node", "dist/main.js"]
