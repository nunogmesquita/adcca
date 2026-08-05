# ADCCA - Associação Desportiva do Colégio das Caldinhas

Management platform for ADCCA, a sports association at Colégio das Caldinhas. Handles activities, enrollments, athletes, teams, coaches, payments, and a public website for parents to enroll children aged 3-18 in sports programs.

## Enrollment flow

1. Admin creates activities (sport + level + schedule + coach + location + price) for the active season
2. Enrollment form fetches available activities from `GET /api/v1/activities` and presents them to parents
3. Parent selects sport + level (which maps 1:1 to an existing activity) and submits the form
4. Backend resolves sport+level+season to the matching activity and auto-assigns the athlete to it
5. If no matching activity exists, enrollment is rejected with 400
6. Admin can later organize athletes into Teams within an activity (for competition rosters)

## What this does

- Public website with sport/activity pages, schedules, and online enrollment form
- Admin panel for managing the full lifecycle: activities, athletes, enrollments, teams, coaches, payments
- Multi-sport support: Futsal, Voleibol, Xadrez, Danca Criativa, Ginastica, Patinagem, Tenis, Karate, Adaptacao ao Meio Aquatico
- Two programs: Regular (sport classes) and Hoopi (after-school activity program)
- Discount engine: sibling, multi-activity, coach-child discounts with configurable cumulative rules
- Season management with activity cloning between seasons
- Team management with jersey numbers, coach assignment, athlete rosters

## Project structure

```
adcca/
├── frontend/          React 19, TypeScript 7, Vite 8, Tailwind 4, React Router 7
├── backend/           Kotlin 2.4, Spring Boot 4.1, PostgreSQL 16, Flyway
├── api/               OpenAPI 3.1 spec (contract-first)
└── infrastructure/    AWS CDK (planned)
```

## Architecture

```
                    ┌──────────────────────────────────────────────────────────────┐
                    │                         AWS Cloud                            │
                    │                                                              │
┌────────────┐     │  ┌───────────────┐    ┌──────────────────┐    ┌───────────┐  │
│            │     │  │  CloudFront   │    │  ECS Fargate /   │    │           │  │
│  Browser   │────▶│  │  + S3 Bucket  │───▶│  Spring Boot API │───▶│ RDS       │  │
│            │     │  │  (React SPA)  │    │  (port 8080)     │    │ Postgres  │  │
└────────────┘     │  └───────────────┘    └────────┬─────────┘    └───────────┘  │
                    │                               │                              │
                    │               ┌───────────────┼───────────────┐              │
                    │               │               │               │              │
                    │        ┌──────▼──────┐ ┌──────▼──────┐ ┌──────▼──────┐       │
                    │        │  Cognito    │ │  SES        │ │  ifthenpay  │       │
                    │        │  (auth)     │ │  (email)    │ │  (payments) │       │
                    │        └─────────────┘ └─────────────┘ └─────────────┘       │
                    └──────────────────────────────────────────────────────────────┘
```

### Backend layers

```
Controller (REST, DTOs, validation)
    │
Service (business logic, discount calc, enrollment flow)
    │
Repository (Spring Data JPA)
    │
PostgreSQL (Flyway-managed schema)
```

### Authentication flow

- Production: AWS Cognito OAuth2 JWT tokens
- Cognito groups mapped to Spring Security roles: `ROLE_ADMIN`, `ROLE_PARENT`
- Public endpoints (no auth): `GET /api/v1/activities`, `POST /api/v1/enrollments`
- Admin endpoints: `/api/v1/admin/**` require `ROLE_ADMIN`
- Parent endpoints: `/api/v1/me/**` require `ROLE_PARENT` or `ROLE_ADMIN`
- Local dev: all endpoints open (no auth enforced)

### API design

- REST with versioned paths (`/api/v1/...`)
- RFC 7807 ProblemDetail for errors
- OpenAPI 3.1 spec in `api/openapi.yaml`
- Grouped activity responses for enrollment form, flat list for admin/schedules

## Database schema

```
parents ──────< athletes ──────< enrollment_submissions ──────< enrollments ──< payments
                    │                                                │
                    ├──< athlete_siblings (self-referential M:M)     │
                    │                                                │
                    └──< team_athletes >── teams ──── activities ────┘
                                            │
                                         coaches

seasons     (active season drives activity visibility)
sports      (reference: Futsal, Voleibol, Xadrez, ...)
locations   (reference: Pavilhao, Ginasio Pequeno, Campo da Rampa, ...)
programs    (reference: Regular, Hoopi)
association_settings  (singleton: discounts, payment day)
```

Key relationships:
- Parent has many Athletes (children)
- Athlete enrolls via EnrollmentSubmission (groups multiple sport selections)
- Each selection becomes an Enrollment (one per sport+level per athlete)
- Enrollment is always linked to an Activity (auto-assigned on creation from sport+level+season match)
- Activity belongs to a Season, Sport, Location, Program
- Teams subdivide an Activity; athletes join teams with jersey numbers (admin-managed)
- Payments track monthly fees per enrollment

## Tech stack detail

| Layer              | Technology                                   | Version                |
|--------------------|----------------------------------------------|------------------------|
| Frontend framework | React                                        | 19                     |
| Language (FE)      | TypeScript                                   | 7                      |
| Build tool         | Vite                                         | 8                      |
| CSS                | Tailwind CSS                                 | 4                      |
| Routing            | React Router                                 | 7                      |
| Linting (FE)       | Biome                                        | 2.5                    |
| Testing (FE)       | Vitest + Testing Library                     | 4.1                    |
| Backend language   | Kotlin                                       | 2.4                    |
| Backend framework  | Spring Boot                                  | 4.1                    |
| Database           | PostgreSQL                                   | 16                     |
| Migrations         | Flyway                                       | managed by Spring Boot |
| Auth               | AWS Cognito (OAuth2 JWT)                     | -                      |
| Static analysis    | Detekt                                       | 1.23                   |
| Code coverage      | JaCoCo (80% line min)                        | -                      |
| Testing (BE)       | JUnit 5 + Mockito-Kotlin + Embedded Postgres | -                      |
| Integration tests  | Testcontainers                               | 2.0                    |
| Container          | Eclipse Temurin 21 JRE Alpine                | -                      |
| PDF generation     | jsPDF + pdf-lib                              | -                      |
| Drag-and-drop      | dnd-kit                                      | -                      |

## Getting started

### Prerequisites

- Node.js 20+
- Java 21
- Docker (for local PostgreSQL)
- Maven (or use `./mvnw` wrapper)

### Frontend

```bash
cd frontend
npm install
npm run dev          # http://localhost:5173
```

### Backend

```bash
cd backend
docker compose up -d          # Start PostgreSQL on 5432
./mvnw spring-boot:run        # Start API on 8080 (profile: local)
```

### Full stack with Docker

```bash
cd backend
docker compose --profile full up --build
# API on 8080, Postgres on 5432
```

## Running tests

```bash
# Frontend - lint + unit tests
cd frontend
npm run lint
npm run test

# Backend - unit tests
cd backend
./mvnw test

# Backend - integration tests (uses Testcontainers)
cd backend
./mvnw verify
```

## CI/CD Pipeline

The project uses GitHub Actions with a three-stage sequential pipeline that runs on every push to `main` and on pull requests:

```
Stage 1: Lint          Stage 2: Tests              Stage 3: Security
┌───────────────┐      ┌─────────────────────┐     ┌──────────────────────────┐
│ Backend:      │      │ Backend:            │     │ Backend: OWASP Dep-Check │
│   Detekt      │─────▶│   Unit + Integration│────▶│ Frontend: npm audit      │
│ Frontend:     │      │ Frontend:           │     │ Docker: Trivy            │
│   Biome       │      │   Vitest + Coverage │     │                          │
└───────────────┘      └─────────────────────┘     └──────────────────────────┘
```

Each stage only runs if the previous one passes. Vulnerability checks fail the pipeline on:
- Backend: CVSS score >= 5 (medium and above)
- Frontend: high and critical severity
- Docker: CRITICAL and HIGH severity

### GitHub Secrets required

| Secret | Purpose | How to get |
|--------|---------|------------|
| `NVD_API_KEY` | OWASP Dependency-Check NVD downloads | Free: https://nvd.nist.gov/developers/request-an-api-key |

Add via: GitHub repo → Settings → Secrets and variables → Actions → New repository secret

## Security Scanning

### Local commands

```bash
# Backend - OWASP Dependency-Check (requires NVD_API_KEY env var)
cd backend
mvn dependency-check:check

# Frontend - npm audit (fails on high/critical)
cd frontend
npm run audit

# Docker image - Trivy (requires trivy installed)
make scan-docker

# Run all scans at once
make scan-all
```

### Installing Trivy locally

```bash
# macOS
brew install trivy

# Linux (Debian/Ubuntu)
sudo apt-get install -y trivy
```

### Setting up NVD API key locally

```bash
# Add to ~/.zshrc or ~/.bashrc
export NVD_API_KEY=your-key-here
```

### Suppressing false positives

**Backend (OWASP):** Edit `backend/vulnerability-suppressions.xml`:
```xml
<suppress>
    <notes><![CDATA[Accepted risk: not exploitable in our context]]></notes>
    <cve>CVE-2024-XXXXX</cve>
</suppress>
```

**Frontend (npm):** Edit `frontend/.nsprc`:
```json
{
  "1234567": {
    "active": true,
    "notes": "Not exploitable: we don't use affected method",
    "expiry": "2025-06-01"
  }
}
```

### Future improvements

- Infrastructure deployment stage (Terraform/CDK plan on PRs, apply on merge)
- Scheduled weekly vulnerability scans (cron) to catch newly disclosed CVEs
- GitHub Dependabot or Renovate for automated dependency update PRs
- SARIF upload to GitHub Security tab for integrated vulnerability tracking

## API overview

Public:
- `GET  /api/v1/activities` - grouped activities for enrollment form
- `GET  /api/v1/activities/all` - flat list for schedules page
- `POST /api/v1/enrollments` - submit enrollment (no auth)

Admin (requires ROLE_ADMIN):
- Activities CRUD, Athletes CRUD, Coaches CRUD, Parents CRUD
- Enrollments management (create, update, delete — auto-assigns to activity)
- Teams management (create, roster, jersey numbers, coach assignment)
- Seasons management (create, activate, clone activities)
- Settings (discounts, payment day)
- Payments overview with fee breakdown and discount engine
- Fee overrides (per athlete or per enrollment)

## Features by phase

### Phase 1 - Public website (done)
- Homepage, sport pages (Futsal, Voleibol, Xadrez, Danca)
- Activity pages (Hoopi, Prolongamento, Ferias, Festas de Aniversario)
- Filterable schedules page (by birth year, school year, sport)
- Online enrollment form (replaces Google Forms)
- Contacts page with maps
- Responsive, mobile-first

### Phase 2 - Backend + Admin (done)
- Full REST API with Cognito JWT auth
- Admin panel: activities, athletes, enrollments, coaches, parents, teams, seasons, settings
- Enrollment auto-assigns athlete to activity on submission (no manual step)
- Discount engine (sibling, multi-activity, coach-child with cumulative config)
- Fee overrides at athlete and enrollment level
- PDF generation (medical exam forms, federation forms)
- Team management with drag-and-drop roster building

### Phase 3 - Parent portal + Payments (planned)
- Parent login via Cognito
- View children, schedules, payment status
- ifthenpay integration (Multibanco references)
- Automated monthly payment emails via AWS SES

## Conventions

- Conventional commits (`feat:`, `fix:`, `chore:`)
- Branch naming: `feature/description`, `fix/description`
- Backend tests: Given/When/Then structure
- Kotlin: named arguments for 3+ params
- API errors: RFC 7807 ProblemDetail
- Frontend: Biome for linting + formatting
- Backend: Detekt for static analysis, JaCoCo for coverage enforcement
