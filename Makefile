# ──────────────────────────────────────────────
# Local development helpers
# ──────────────────────────────────────────────

.PHONY: build-backend build-docker scan-backend scan-frontend scan-docker scan-all e2e-up e2e e2e-down

# ── Build ─────────────────────────────────────
build-backend:
	cd backend && mvn package -DskipTests --no-transfer-progress

build-docker: build-backend
	docker build -t adcca-service:latest ./backend

# ── Vulnerability Scanning ────────────────────
scan-backend:
	cd backend && mvn dependency-check:check --no-transfer-progress

scan-frontend:
	cd frontend && npm run audit

scan-docker: build-docker
	trivy image --severity CRITICAL,HIGH --exit-code 1 adcca-service:latest

scan-all: scan-backend scan-frontend scan-docker

# ── End-to-end (Playwright) ───────────────────
E2E_COMPOSE = docker compose -f backend/docker-compose.yml -f e2e/docker-compose.e2e.yml --profile full

# Rebuilds the jar from scratch: stale classes from renamed controllers break startup.
e2e-up:
	cd backend && mvn clean package -DskipTests --no-transfer-progress
	$(E2E_COMPOSE) up -d --build --wait --wait-timeout 300

e2e:
	cd e2e && npm test

e2e-down:
	$(E2E_COMPOSE) down
