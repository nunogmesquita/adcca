# ADCCA

The website and management platform of Associação Desportiva do Colégio das Caldinhas, a youth sports club. One app with four parts:

- **Public site:** sports, schedules, news, results, shop and online enrolment
- **Parent portal:** enrolments, invoices, agenda, equipment and holiday camps; sign-in by emailed one-time code
- **Coach portal:** teams, attendance, training plans, games and physical monitoring
- **Admin:** seasons, athletes, teams, fees, finances and content

## Structure

| Folder | What | Stack |
|---|---|---|
| `frontend/` | The four parts above, as one SPA | React, TypeScript, Vite, Tailwind |
| `backend/` | REST API | Kotlin, Spring Boot, PostgreSQL, Flyway |
| `e2e/` | Smoke tests across the whole stack | Playwright |
| `infrastructure/` | Hosting on AWS | CDK (TypeScript) |

## Getting started

You need Node.js 26, Java 21, Maven and Docker.

Each command starts at the root of the repository, in its own terminal.

```bash
# Backend on http://localhost:8080, with sample data
cd backend && docker compose up -d && mvn spring-boot:run -Dspring-boot.run.profiles=local

# Frontend on http://localhost:5173
cd frontend && npm install && npm run dev
```

- **Parent sign-in:** no email is sent locally. Use a sample parent such as `ana.santos@email.pt` and read the code from the backend log (`[LOCAL DEV] OTP for ...`).
- **API docs:** `mvn verify` writes the OpenAPI spec to `backend/target/openapi.json`

## Tests

```bash
cd frontend && npm run lint && npm run typecheck && npm test
cd backend && mvn clean verify    # needs Docker
```

End to end (stop `npm run dev` first, it uses the same port):

```bash
cd e2e && npm install && npx playwright install chromium    # once
make e2e-up
make e2e
make e2e-down
```

## Conventions

- Conventional commits (`feat:`, `fix:`, `chore:`), one concern per commit
- Text shown to users lives in `frontend/src/i18n/pt.ts`
- A schema change is a new Flyway migration; never edit one that has been deployed

## Production

Every push to `main` deploys. Architecture, monitoring, runbooks and past decisions are in [docs/production.md](docs/production.md).
