![ExamFlow](docs/examflow.jpg)

# ExamFlow (P12) - Online Exam and Auto-Grading System

Component-based exam system built with 7 NestJS microservices, a React web app, RabbitMQ events, and one PostgreSQL database per service.

## Quick start (Docker)

1. Create env file:

```bash
cp .env.example .env
```

2. Start the stack:

```bash
docker compose up --build -d
```

3. Seed demo data (after services are healthy):

```bash
node scripts/seed.mjs
```

### URLs

| URL | What |
|---|---|
| http://localhost:8080 | Web app (SPA + API gateway) |
| http://localhost:8025 | Mailpit (notification inbox) |
| http://localhost:15672 | RabbitMQ management (`exam` / `exam_local_password`) |

Optional PDF export backend:

```bash
docker compose --profile pdf up --build -d
```

Set `REPORT_PDF_ENABLED=true` for report-service when the pdf profile is running.

## Demo accounts

| Role | Email | Password |
|---|---|---|
| Instructor | `instructor1@exam.local` | `Instructor123!` |
| Instructor | `instructor2@exam.local` | `Instructor123!` |
| Student | `student1@exam.local` | `Student123!` |
| Student | `student2@exam.local` | `Student123!` |
| Student | `student3@exam.local` | `Student123!` |
| Student | `student4@exam.local` | `Student123!` |
| Student | `student5@exam.local` | `Student123!` |

Seed data is synthetic (2 instructors, 5 students, 8 questions covering all 4 types, 1 published exam).

## What it does

- **Instructor:** create questions, create/publish exams, view reports and exports.
- **Student:** take timed exams, autosave answers, submit (or auto-submit on timeout), view results.
- **System:** grades objective questions automatically and sends notifications.

## Architecture

```mermaid
flowchart LR
  SPA["React SPA (apps/web)"] --> GW["nginx gateway /"]
  GW --> AUTH["auth-service :3000"]
  GW --> QB["question-bank-service :3000"]
  GW --> SCHED["exam-scheduler-service :3000"]
  GW --> TAKE["exam-taking-service :3000"]
  GW --> GRADE["auto-grading-service :3000"]
  GW --> NOTIF["notification-service :3000"]
  GW --> REPORT["report-service :3000"]

  AUTH --> PG[(PostgreSQL 16)]
  QB --> PG
  SCHED --> PG
  TAKE --> PG
  GRADE --> PG
  NOTIF --> PG
  REPORT --> PG

  SCHED -- "exam.scheduled" --> MQ[[RabbitMQ topic exchange: exam.events]]
  TAKE -- "attempt.submitted" --> MQ
  GRADE -- "attempt.graded" --> MQ
  MQ -- "exam.scheduled / attempt.graded" --> NOTIF
  MQ -- "attempt.submitted" --> GRADE
  MQ -- "exam.scheduled / attempt.graded" --> REPORT

  NOTIF --> MAIL["Mailpit (SMTP sink)"]
  REPORT -. optional PDF .-> GOT["Gotenberg"]
```

### Services

| Service | Owns (database) | Main API prefix | Publishes | Consumes |
|---|---|---|---|---|
| auth-service | users, sessions, accounts, keys (`exam_auth`) | `/api/auth/*`, `/api/users/*` | - | - |
| question-bank-service | questions, options, answer keys (`exam_question_bank`) | `/api/questions` | - | - |
| exam-scheduler-service | exams, exam-question snapshots (`exam_exam_scheduler`) | `/api/exams`, internal snapshot | `exam.scheduled` | - |
| exam-taking-service | attempts, answers, deadlines (`exam_exam_taking`) | `/api/attempts` | `attempt.submitted` | - |
| auto-grading-service | grades, per-question results (`exam_auto_grading`) | `/api/results` | `attempt.graded` | `attempt.submitted` |
| notification-service | notification log (`exam_notification`) | `/api/notifications` | - | `exam.scheduled`, `attempt.graded` |
| report-service | read-model projections (`exam_report`) | `/api/reports` | - | `exam.scheduled`, `attempt.graded` |

### Event flow

1. Instructor publishes an exam -> `exam.scheduled` -> notification-service records/sends notifications, report-service stores the exam projection.
2. Student starts an attempt (deadline enforced server-side), answers autosave, submit/auto-submit emits `attempt.submitted`.
3. auto-grading-service consumes `attempt.submitted`, fetches the versioned answer-key snapshot, grades objective questions, saves the result, emits `attempt.graded`.
4. `attempt.graded` -> notification-service notifies the student; report-service updates results/question analysis.
5. The result page polls `GET /api/results/{attemptId}` until the grade is ready.

Delivery is at-least-once. Consumers deduplicate on `eventId` with a `processed_event` table.

## Repository layout

```text
P12/
  docker-compose.yml          # full stack
  CREDITS.md                  # reused components/libraries/tools
  docker/postgres/            # one database per service
  packages/contracts/         # shared types, OpenAPI, AsyncAPI
  packages/service-kit/       # shared NestJS auth/error/RabbitMQ helpers
  scripts/seed.mjs            # demo seed script
  apps/                       # 7 services + web
  docs/                       # project documentation
  .github/workflows/ci.yml
```

## Local development

```bash
pnpm install
pnpm build
pnpm test
pnpm --filter @exam/web dev
```

Run infrastructure only:

```bash
docker compose up -d postgres rabbitmq mailpit
```

## Tests

```bash
pnpm test
```

Service tests cover auth, question bank, exam scheduler, exam taking, auto-grading, notifications, and reports.

## Contracts

- OpenAPI: `packages/contracts/openapi/*.yaml`
- AsyncAPI: `packages/contracts/asyncapi.yaml`
- Shared TypeScript types: `packages/contracts/src/`

Update the contract first when an interface changes.

## Environment variables

See `.env.example`.

| Variable | Used by | Meaning |
|---|---|---|
| `PORT` | all services | Listening port inside container (default 3000) |
| `DATABASE_URL` | data services | PostgreSQL connection string for that service's own database |
| `RABBITMQ_URL` | producers/consumers | RabbitMQ connection string |
| `AUTH_JWKS_URL` | all except auth | JWKS endpoint for local JWT verification |
| `AUTH_ISSUER` / `AUTH_AUDIENCE` | services | JWT issuer/audience validation |
| `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `TRUSTED_ORIGINS` | auth-service | Better Auth configuration |
| `SMTP_HOST`, `SMTP_PORT`, `MAIL_FROM` | notification-service | SMTP delivery (Mailpit in demo) |
| `AUTH_SERVICE_URL` | notification-service | internal user lookup |
| `EXAM_SCHEDULER_URL` | exam-taking/auto-grading | internal snapshot fetch |
| `GOTENBERG_URL`, `REPORT_PDF_ENABLED` | report-service | optional PDF export backend |

## Notes

- Public sign-up creates student accounts only. Instructor accounts are seeded.
- Exam deadlines are server-authoritative (`min(startedAt + duration, windowEnd)`) with a 10-second grace period for in-flight saves.
- Autosave is idempotent per answer using `savedSeq` (highest wins).
- Auto-grading is deterministic for objective questions (MCQ single/multi, true/false, numeric tolerance). No negative marking.
- XLSX export is available; PDF export needs the optional Gotenberg profile and `REPORT_PDF_ENABLED=true`.
- Notification delivery failures are recorded in the notification log and do not block grading.

![ExamFlow full view](docs/examflowfull.jpg)
