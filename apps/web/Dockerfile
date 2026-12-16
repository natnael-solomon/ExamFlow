# syntax=docker/dockerfile:1

# Build from the repository root: docker compose build web
FROM node:22-alpine AS build
RUN npm install -g pnpm@12.3.4
WORKDIR /repo
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY packages/contracts/package.json packages/contracts/package.json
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
    pnpm install --filter @exam/web... --frozen-lockfile
COPY tsconfig.base.json ./
COPY packages/contracts packages/contracts
COPY apps/web apps/web
RUN pnpm --filter @exam/contracts build \
 && pnpm --filter @exam/web build

FROM nginx:1.27-alpine
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/apps/web/dist /usr/share/nginx/html
EXPOSE 80
