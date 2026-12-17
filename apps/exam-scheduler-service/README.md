
# Exam Scheduler Service

Owns exams and versioned exam-question snapshots (with answer keys). Publishing freezes the snapshot and emits `exam.scheduled`. Serves the internal snapshot endpoint to the grading service.

| | |
|---|---|
| Package | `@exam/exam-scheduler-service` |
| Database | `exam_exam_scheduler` (own database, no shared tables) |
| API | `/api/exams`, `/api/exams/{id}`, `/api/exams/{id}/publish`, internal `GET /internal/exams/{examId}/versions/{version}/snapshot` |
| Publishes | `exam.scheduled` (routing key `exam.scheduled`, exchange `exam.events`) |
| Consumes | — |
| Env vars | `DATABASE_URL` (exam_exam_scheduler), `RABBITMQ_URL`, `AUTH_JWKS_URL` |

Contract: `packages/contracts/openapi/exam-scheduler-service.yaml` (REST) and `packages/contracts/asyncapi.yaml` (events).

## Next steps

Implement exam CRUD per OpenAPI, snapshot questions via question-bank-service, publish emits `exam.scheduled` through the RabbitMQ client.
