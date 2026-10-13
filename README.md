# ADCCA - Associação Desportiva do Colégio das Caldinhas

Management platform for a youth sports association (ages 3-18). Replaces manual processes with a self-service enrollment form for parents and a back-office for administrators.

## What it does

**For parents** — browse available sports, view schedules, and enroll children online.

**For administrators** — manage the full lifecycle of a sports season: activities, athletes, teams, coaches, payments, and finances.

## Domain

### Sports programs

The association offers two programs:

- **Regular** — sport classes (Futsal, Voleibol, Xadrez, Danca Criativa, Ginastica, Patinagem, Tenis, Karate, Adaptacao ao Meio Aquatico)
- **Hoopi** — after-school activity program

Each **season**, admins create activities (sport + level + schedule + coach + location + price). Activities can be cloned between seasons.

### Enrollment

1. Parent fills the online form selecting sport + level for each child
2. System resolves the matching activity for the active season and auto-assigns the athlete
3. Each submission groups multiple selections per child into a single enrollment submission
4. Sibling relationships are tracked for discount calculation

### Teams

Within an activity, athletes can be organized into competition teams with jersey numbers and assigned coaches. Rosters are built via drag-and-drop.

### Fees and payments

- Monthly fees are calculated per enrollment, applying a discount engine (sibling, multi-activity, coach-child — configurable cumulative rules)
- Fee overrides at athlete or enrollment level
- Fee suspensions for temporary absences
- Parent credits for prepayments or adjustments
- Invoices are generated automatically on a schedule
- Payment integration via ifthenpay (Multibanco references)

### Financial management

- Income/expense tracking with categorized entries
- Recurring entries (auto-generated on schedule)
- Financial dashboard with charts and reports
- Season-based financial overview

### Equipment store

- Catalog of items and kit groups (e.g. "Futsal kit" = jersey + shorts + socks)
- Parents place orders; admins manage fulfillment

### Summer programs

- **Colonias** — summer camp editions with capacity management, enrollment, and pricing tiers
- **Ferias Desportivas** — sports holiday editions with day-based pricing tiers

### Other features

- Birthday scheduler (automated birthday emails to athletes)
- Document management with S3 storage
- PDF generation (medical exam forms, federation forms)
- Email notifications via AWS SES

## Project structure

```
adcca/
├── frontend/    React SPA (public site + admin panel)
└── backend/     REST API (Kotlin, Spring Boot)
```

The OpenAPI spec is generated from the backend's controllers (springdoc). Run the backend with the
`local` profile and open `/v3/api-docs`, or run `OpenApiSpecIT`, which writes `backend/target/openapi.json`.

## Getting started

### Prerequisites

- Node.js 20+, Java 21, Docker

### Run locally

```bash
# Frontend (http://localhost:5173)
cd frontend && npm install && npm run dev

# Backend (http://localhost:8080, profile: local)
cd backend && docker compose up -d && mvn spring-boot:run -Dspring-boot.run.profiles=local
```

### Testing the parent email-OTP flow locally

Some parent self-service pages (equipment orders, enrollment renewal/cancel) are gated behind an
email one-time code. Email delivery is disabled under the `local` profile, so the generated code is
written to the backend console instead of being sent:

1. Open a gated page (e.g. the equipment order page) in the browser and request a code using a
   seeded parent email such as `ana.santos@email.pt` (see `db/migration-local/V1000__seed_data.sql`).
2. Read the code from the backend log line: `[LOCAL DEV] OTP for <email> = <code> (valid 10 min)`.
3. Enter it in the verification step to obtain the token and continue the flow.

Notes: a new code for the same email is throttled to once per 60s, and this logging is strictly
limited to the `local` profile — codes are never logged under `prod`.

### Tests

```bash
cd frontend && npm run test
cd backend && mvn clean verify      # unit + integration (Testcontainers)
```

## Tech stack

| Layer    | Stack                                                 |
|----------|-------------------------------------------------------|
| Frontend | React 19, TypeScript, Vite, Tailwind, React Router    |
| Backend  | Kotlin, Spring Boot 4.1, Spring Security, JPA, Flyway |
| Database | PostgreSQL 16                                         |
| Auth     | AWS Cognito (OAuth2 JWT)                              |
| Cloud    | AWS via CDK (EC2 Graviton, RDS, S3, SES, Cognito, CloudFront) |
| Payments | ifthenpay (Multibanco)                                |

## Conventions

- Conventional commits (`feat:`, `fix:`, `chore:`)
- Branch naming: `feature/description`, `fix/description`
- API errors: RFC 7807 ProblemDetail
- Backend: Detekt + JaCoCo (80% min coverage)
- Frontend: Biome (lint + format)
