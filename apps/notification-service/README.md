
# Notification Service

Event-triggered notification component. Consumes `exam.scheduled` (e-mails all student accounts that a new exam is published) and `attempt.graded` (e-mails the student that the result is ready). Logs every notification and exposes in-app notifications. Failures are logged and never block grading.

| | |
|---|---|
| Package | `@exam/notification-service` |
| Database | `exam_notification` (own database, no shared tables) |
| API | `GET /api/notifications`, `PATCH /api/notifications/{id}/read`, `/health` |
| Publishes | — |
| Consumes | `exam.scheduled`, `attempt.graded` (queue `notification-service.events`) |
| Env vars | `DATABASE_URL` (exam_notification), `RABBITMQ_URL`, `SMTP_HOST`, `SMTP_PORT`, `MAIL_FROM`, `AUTH_JWKS_URL` |

Contract: `packages/contracts/openapi/notification-service.yaml` (REST) and `packages/contracts/asyncapi.yaml` (events).

## Next steps

Implement RabbitMQ consumers, nodemailer transport to Mailpit, template strings for the two e-mails, in-app notification endpoints.
