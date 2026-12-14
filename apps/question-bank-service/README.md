
# Question Bank Service

Owns questions, options and answer keys. All endpoints are instructor-only. A question version is incremented on every content/key change.

| | |
|---|---|
| Package | `@exam/question-bank-service` |
| Database | `exam_question_bank` (own database, no shared tables) |
| API | `/api/questions`, `/api/questions/{id}`, `/health` |
| Publishes | — |
| Consumes | — |
| Env vars | `DATABASE_URL` (exam_question_bank), `AUTH_JWKS_URL` |

Contract: `packages/contracts/openapi/question-bank-service.yaml` (REST) and `packages/contracts/asyncapi.yaml` (events).

## Next steps

Run the first Prisma migration, implement the controller/service per `packages/contracts/openapi/question-bank-service.yaml` with role guard.
