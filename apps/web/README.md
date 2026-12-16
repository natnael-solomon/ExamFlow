
# Web app (React SPA + nginx gateway)

Single React 19 + Vite + TypeScript + Tailwind CSS application with role-based routes for Instructor and Student.
In production the same container serves the built SPA and proxies `/api/*` to the services (single origin, no CORS).

| | |
|---|---|
| Package | `@exam/web` |
| Local dev | `pnpm --filter @exam/web dev` -> http://localhost:5173 (proxies `/api` to the gateway on :8080) |
| Gateway | `nginx.conf` routes `/api/auth`, `/api/users`, `/api/questions`, `/api/exams`, `/api/attempts`, `/api/results`, `/api/notifications`, `/api/reports` |
| State | TanStack Query for server state; bearer JWT in memory/localStorage |

## Next steps

Replace the placeholder routes with the Figma screens: login, instructor question bank, exam builder, reports, student exam list, timed exam with autosave, result page. Add shadcn/ui components after initialising the shared component library in Figma.
