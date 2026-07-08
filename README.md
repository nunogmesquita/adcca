# ADCCA - Associação Desportiva do Colégio das Caldinhas

Website and management platform for ADCCA, a sports association based at the Colégio das Caldinhas (Caldas de Vizela, Portugal). The association manages activities across multiple sports (Futsal, Voleibol, Xadrez, Dança Criativa, Ginástica, Natação) for children aged 3-18.

## Project overview

This is a monorepo containing:

| Folder | Description | Stack |
|--------|-------------|-------|
| `frontend/` | Public website + Parent portal | React 19, TypeScript, Vite, React Router |
| `backend/` | REST API | Kotlin 2.4, Spring Boot 4.1, PostgreSQL, Flyway |
| `infrastructure/` | Cloud infrastructure (coming soon) | AWS CDK (TypeScript) |

## Architecture

```
┌─────────────────────┐     ┌────────────────────────┐     ┌──────────────┐
│   React Frontend    │────▶│  Spring Boot API        │────▶│  PostgreSQL  │
│   (S3 + CloudFront) │     │  (ECS Fargate / EC2)    │     │  (RDS)       │
└─────────────────────┘     └────────────────────────┘     └──────────────┘
                                     │
                            ┌────────┴────────┐
                            │                 │
                      ┌─────▼─────┐   ┌──────▼──────┐
                      │ ifthenpay  │   │  AWS SES    │
                      │ (payments) │   │  (emails)   │
                      └───────────┘   └─────────────┘
```

## Features

### Phase 1 — Public website (current)
- Homepage with enrollment CTAs
- Sport pages (Futsal, Voleibol, Xadrez, Dança)
- Activity pages (Hoopi, Prolongamento, Férias, Festas)
- Filterable schedules page (by birth year, school year, sport)
- Contacts page with maps
- Responsive design, mobile-first

### Phase 2 — Backend + Admin (in progress)
- REST API with JWT authentication
- Domain model: Parents, Children, Activities, Enrollments, Payments
- Admin panel: manage activities, athletes, view enrollments
- Enrollment flow replacing Google Forms

### Phase 3 — Parent portal + Payments (planned)
- Parent login (credentials sent on enrollment)
- View children, schedules, payment status
- ifthenpay integration (Multibanco references)
- Automated monthly payment emails via AWS SES

## Getting started

### Prerequisites

- Node.js 20+
- Java 21
- Docker (for local PostgreSQL)
- Maven (or use the included `./mvnw` wrapper)

### Frontend

```bash
cd frontend
npm install
npm run dev
# → http://localhost:5173
```

### Backend

```bash
cd backend
docker compose up -d          # Start PostgreSQL
./mvnw spring-boot:run        # Start API on port 8080
```

### Running tests

```bash
# Frontend
cd frontend
npm run lint

# Backend — unit tests
cd backend
./mvnw test

# Backend — integration tests
cd backend
./mvnw verify -P integration-test
```

## Tech stack details

### Frontend
- **React 19** with TypeScript
- **Vite** for build/dev server
- **React Router 7** for client-side routing
- **Biome** for linting and formatting
- CSS Modules with CSS custom properties (design tokens)

### Backend
- **Kotlin 2.4** with coroutines-ready
- **Spring Boot 4.1** (Spring Framework 7)
- **Spring Security** with JWT (jjwt 0.13)
- **Spring Data JPA** with Hibernate
- **Flyway** for database migrations
- **PostgreSQL 16**
- **Jackson** with Kotlin module for JSON
- **JaCoCo** for code coverage
- **Embedded Postgres** (Zonky) for integration tests

### Testing strategy
- **Unit tests** (`*Test.kt`): Fast, isolated, mockito-kotlin. Run with `mvn test`.
- **Integration tests** (`*IT.kt`): Full Spring context, embedded Postgres, real HTTP. Run with `mvn verify`.
- **Frontend**: Biome lint checks. (Vitest to be added)

## Domain model

```
Parent (name, email, password, phone, nif)
  └── Child (name, birth_year, school_year)
       └── Enrollment (activity, status, enrolled_at)
            └── Payment (month, amount, mb_reference, status)

Activity (sport, level, season, days, schedule, coach, price, location)
```

## Project conventions

- Commit messages follow conventional commits format
- Branch names: feature/description, fix/description
- Backend tests use Given/When/Then structure
- Kotlin named arguments for 3+ parameters
- API follows REST conventions with ProblemDetail (RFC 7807) for errors
