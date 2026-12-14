
# Auth Service

Owns users, sessions, accounts and roles using Better Auth (email/password + role + JWT/JWKS plugins). Only service that imports better-auth. Sign-up always creates a STUDENT; instructors are seeded.

| | |
|---|---|
| Package | `@exam/auth-service` |
| Database | `exam_auth` (own database, no shared tables) |
| API | `/api/auth/*` (Better Auth basePath), `/api/users/me`, `/health` |
| Publishes | — |
| Consumes | — |
| Env vars | `DATABASE_URL` (exam_auth), `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `TRUSTED_ORIGINS` |

Contract: `packages/contracts/openapi/auth-service.yaml` (REST) and `packages/contracts/asyncapi.yaml` (events).

## Next steps

Wire Better Auth in `src/auth.ts`, mount the handler, generate the Prisma schema with `npx @better-auth/cli@latest generate --output prisma/schema.prisma`, add the shared JWT guard (JWKS via `jose`).
