# ADCCA - Associação Desportiva do Colégio das Caldinhas

Monorepo for the ADCCA website and management platform.

## Structure

- `frontend/` — React + TypeScript + Vite (public website + parent portal)
- `backend/` — Kotlin + Spring Boot (API — coming soon)
- `infrastructure/` — AWS CDK (infrastructure as code — coming soon)

## Getting Started

### Frontend

```bash
cd frontend
npm install
npm run dev
```

### Tech Stack

- **Frontend**: React 19, TypeScript, Vite, React Router, Biome
- **Backend**: Kotlin, Spring Boot, PostgreSQL (Phase 2)
- **Infrastructure**: AWS (S3 + CloudFront, ECS, RDS)
