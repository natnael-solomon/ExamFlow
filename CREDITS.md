# Credits

This project reuses third-party libraries, frameworks, infrastructure images, and project tooling. Each item below is used under its own licence or terms.

## Application libraries

| Component | Used for | Licence |
|---|---|---|
| NestJS (`@nestjs/common`, `@nestjs/core`, `@nestjs/platform-express`, `@nestjs/config`, `@nestjs/microservices`) | Backend service framework, HTTP servers, config, RMQ transport | MIT |
| Better Auth | Authentication, sessions, JWT/JWKS in `auth-service` | MIT |
| Prisma | ORM and migrations for each service database | Apache-2.0 |
| PostgreSQL driver (`pg`) | Database connectivity | MIT |
| amqplib | RabbitMQ publish/consume in the event bus | MIT |
| class-validator / class-transformer | Request DTO validation | MIT |
| jose | JWT/JWKS verification in service-kit | MIT |
| exceljs | XLSX report export | MIT |
| nodemailer | SMTP delivery to Mailpit | MIT |
| React, React DOM | Frontend UI | MIT |
| React Router | Frontend routing | MIT |
| TanStack Query | Server-state fetching/caching | MIT |
| Vite, `@vitejs/plugin-react` | Frontend build/dev server | MIT |
| Tailwind CSS v4 | Frontend styling | MIT |

## Testing

| Component | Used for | Licence |
|---|---|---|
| Jest, ts-jest, Supertest | Unit and HTTP tests | MIT |

## Infrastructure and tools

| Tool | Used for | Licence / terms |
|---|---|---|
| PostgreSQL 16 (`postgres:16-alpine`) | Relational database, one database per service | PostgreSQL License |
| nginx (`nginx:1.27-alpine`) | Static hosting of the SPA and API gateway | BSD-2-Clause |
| Node.js 22 LTS, pnpm | Runtime and workspace package manager | MIT |
| Docker / Docker Compose | Container packaging and local orchestration | Apache-2.0 |
| GitHub, GitHub Actions | Source control, pull requests, CI | GitHub terms |
| Trello | Visual task board (To Do / Doing / Review / Done), sprint and owner labels | Atlassian terms |

## Assets

| Asset | Used for | Source / licence |
|---|---|---|
| `apps/web/public/landing-bg.jpg` | Landing/login background image | Source/licence to be confirmed before submission. |

## Datasets

All data in this project is **synthetic** (generated/manual demo use only). No real student, staff or exam data is used.

## Notes

- Reused components are integrated through service boundaries, shared contracts, and the Docker Compose runtime described in `README.md` and `docs/P12_Project_Documentation.pdf`.
