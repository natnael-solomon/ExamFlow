
# Exam Taking Service

Owns attempts, autosaved answers and the server-authoritative deadline. deadlineAt = min(startedAt + duration, windowEnd). Autosave is an idempotent PUT keyed by savedSeq. Submit (or auto-submit at deadline) emits `attempt.submitted`.

| | |
|---|---|
| Package | `@exam/exam-taking-service` |
| Database | `exam_exam_taking` (own database, no shared tables) |
| API | `POST /api/attempts`, `GET /api/attempts/{id}`, `PUT /api/attempts/{id}/answers/{questionId}`, `POST /api/attempts/{id}/submit` |
| Publishes | `attempt.submitted` |
| Consumes | — |
| Env vars | `DATABASE_URL` (exam_exam_taking), `RABBITMQ_URL`, `EXAM_SCHEDULER_URL`, `AUTH_JWKS_URL` |

Contract: `packages/contracts/openapi/exam-taking-service.yaml` (REST) and `packages/contracts/asyncapi.yaml` (events).

## Next steps

Implement start/snapshot download (paper without keys), deadline calculation, idempotent autosave, grace period (10 s) and submit event.
