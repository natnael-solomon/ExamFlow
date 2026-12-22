
# Report Service

Report management component. Builds results and question-analysis reports from its own projection tables fed by `exam.scheduled` and `attempt.graded`. Filters: exam, date range, student search, pass/fail. Exports XLSX with exceljs; optional PDF through Gotenberg.

| | |
|---|---|
| Package | `@exam/report-service` |
| Database | `exam_report` (own database, no shared tables) |
| API | `GET /api/reports/exams/{examId}/summary`, `/students`, `/questions`, `/export?format=xlsx|pdf` |
| Publishes | — |
| Consumes | `exam.scheduled`, `attempt.graded` (queue `report-service.events`) |
| Env vars | `DATABASE_URL` (exam_report), `RABBITMQ_URL`, `GOTENBERG_URL`, `REPORT_PDF_ENABLED`, `AUTH_JWKS_URL` |

Contract: `packages/contracts/openapi/report-service.yaml` (REST) and `packages/contracts/asyncapi.yaml` (events).

## Next steps

Implement idempotent projection consumers, filtered queries, difficulty index (correct / attempts), XLSX export with two sheets, optional PDF via Gotenberg.
