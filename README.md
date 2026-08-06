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
├── backend/     REST API (Kotlin, Spring Boot)
└── api/         OpenAPI 3.1 spec (contract-first)
```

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
| Cloud    | AWS (S3, SES, Cognito, ECS Fargate planned)           |
| Payments | ifthenpay (Multibanco)                                |

## Conventions

- Conventional commits (`feat:`, `fix:`, `chore:`)
- Branch naming: `feature/description`, `fix/description`
- API errors: RFC 7807 ProblemDetail
- Backend: Detekt + JaCoCo (80% min coverage)
- Frontend: Biome (lint + format)
