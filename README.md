# ADCCA - Associação Desportiva do Colégio das Caldinhas

Management platform for a youth sports association (ages 3-18). Replaces manual processes with a self-service enrollment form for parents and a back-office for administrators.

## What it does

**For parents** — browse sports, schedules and the club's news and results, enroll children online, and (through an emailed one-time code, no account needed) renew or cancel enrollments, order equipment, book summer camps, view and pay invoices, and keep their own and their children's details up to date.

**For coaches** — a portal for the teams they work with: roster, attendance, game call-ups, calendar, training plans, a tactical playbook, live game recording, physical monitoring and a club reference framework.

**For administrators** — manage the full lifecycle of a sports season: activities, athletes, teams, coaches, payments, finances, content and settings.

## Domain

### Sports programs

The association offers two programs:

- **Regular** — sport classes (Futsal, Voleibol, Xadrez, Danca Criativa, Ginastica, Patinagem, Tenis, Karate, Adaptacao ao Meio Aquatico)
- **Hoopi** — after-school activity program

Each **season**, admins create activities (sport + level + schedule + coach + location + price). Activities can be cloned between seasons; season dates and Portuguese holidays are computed (a season ends on 31 July).

### Enrollment

1. Parent fills the online form selecting sport + level for each child
2. System resolves the matching activity for the active season and auto-assigns the athlete (with waitlists and automatic promotion when capacity is full)
3. Each submission groups multiple selections per child into a single enrollment submission
4. Sibling relationships are tracked for discount calculation
5. Optional consents on the form (image rights, physical monitoring) are kept per enrollment; the latest enrollment decides

Parents can renew or cancel an enrollment after email-OTP verification. Admins review likely duplicate athletes/parents, reassign or cancel enrollments, and settle the fees of cancelled ones. Athletes have a lifecycle (archiving, permanent deletion with cleanup of their documents and history).

### Teams

Within an activity, athletes can be organized into competition teams with jersey numbers, assigned coaches and staff (with function documents describing each role). Rosters are built via drag-and-drop. Each team has a calendar of training sessions and games, and a feature set per sport (e.g. set scores and volleyball positions for Voleibol).

### Coach portal

Coaches are invited by an admin, set their own password, complete a profile and see only their own teams (no NIF, health numbers or fee status; of the guardians' identity documents only the number, in the guardians list, for match sheets):

- **Attendance** per session and **call-ups** per game, with a printable sheet
- **Calendar** of sessions, games and competitions; **season plan** and weekly/session plans (UT plans, warm-ups, match-day plans, game plans)
- **Exercise library** per sport and **tactical playbook** (diagram editor, moves library, presentation slides, PDF export)
- **Live game** recording (tablet-friendly, works offline and syncs later), game effort and minutes, set scores, match reports and results
- **Physical monitoring** (needs the guardian's declaration): fitness test batteries and comparisons, training load and acute:chronic ratio, growth and maturity estimates, injuries with a return-to-play checklist
- **Assessment** of athletes, to-do list, shared resources, and a **referencial** (club principles and actions matrix)
- Coach payments and a family view for coaches whose child trains at the club (coach-child discount claims)

### Parent portal

After an email one-time code, parents get a read/write portal: children and their enrollments, agenda, invoices and payments, camp bookings, equipment orders, and profile. Changes to guardian or family data go through a review step (family-change requests) before they are applied.

### Fees and payments

- Monthly fees are calculated per enrollment, applying a discount engine (sibling, multi-activity, coach-child — configurable cumulative rules)
- Fee overrides at athlete or enrollment level
- Fee suspensions for temporary absences
- Parent credits for prepayments or adjustments
- Invoices are generated automatically on a schedule, can be adjusted or cancelled, and are delivered by email with payment reminders
- Payment integration via ifthenpay (Multibanco references, MB WAY and Pay By Link); a daily reconciliation job settles any callback we missed
- Receipts and payment notes as numbered PDFs; parents can attach proof of payment

### Financial management

- Income/expense tracking with categorized entries
- Recurring entries (auto-generated on schedule)
- Financial dashboard with charts and reports (exportable as PDF)
- Season-based financial overview

### Equipment store

- Catalog of items and kit groups (e.g. "Futsal kit" = jersey + shorts + socks), with kits shared across sports
- Parents place orders (billed with their invoices); admins manage fulfillment

### Summer programs

- **Colonias** — summer camp editions with capacity management, waitlists and enrollment
- **Ferias Desportivas** — sports holiday editions, booked by day (a full week at the weekly rate)

### Public site and content

- Public pages: home, about, modalidades (one page per sport), schedules, contacts, recruitment (coaches and monitors) and **Palmarés** (the club's results and titles per sport)
- News articles, schedules content and club information are edited by admins
- Contact form and a club overview ("Clube") for admins

### Other features

- Birthday scheduler (automated birthday emails to athletes) and admin notifications (a bell for items needing attention)
- Document management with S3 storage (presigned uploads and downloads)
- PDF generation (medical exam forms, federation forms, receipts, financial reports)
- Email notifications via AWS SES
- Admin and coach sign-in through AWS Cognito (invite-only); user management for admins
- Browser crash reporting (`POST /api/v1/client-errors`) and structured security-event logging

## Project structure

```
adcca/
├── frontend/        React SPA (public site, admin panel, coach portal, parent portal)
├── backend/         REST API (Kotlin, Spring Boot)
├── e2e/             Playwright smoke tests across the whole stack
└── infrastructure/  AWS CDK app (TypeScript) and the instance scripts
```

The OpenAPI spec is generated from the backend's controllers (springdoc). Run the backend with the
`local` profile and open `/v3/api-docs`, or run `OpenApiSpecIT`, which writes `backend/target/openapi.json`.

## Getting started

### Prerequisites

- Node.js 26 (`.nvmrc`), Java 21 (`.java-version`), Docker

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
   seeded parent email such as `ana.santos@email.pt` (see `db/migration-local/afterMigrate__seed_data.sql`).
2. Read the code from the backend log line: `[LOCAL DEV] OTP for <email> = <code> (valid 10 min)`.
3. Enter it in the verification step to obtain the token and continue the flow.

Notes: a new code for the same email is throttled to once per 60s, and this logging is strictly
limited to the `local` profile — codes are never logged under `prod`.

### Tests

```bash
cd frontend && npm run test
cd backend && mvn clean verify      # unit + integration (Testcontainers)
```

#### End-to-end

`e2e/` holds a few Playwright smoke tests that drive the production frontend build in Chromium
against the real backend, Postgres and floci (S3). They cover the public pages, a new enrollment
with a document upload, a renewal through the email-OTP gate, and the signed-out redirect from the
admin and coach areas. Signed-in admin and coach flows are not covered (Cognito is off locally).

```bash
cd e2e && npm install && npx playwright install chromium   # once
make e2e-up    # builds the jar, starts the stack with rate limits off (e2e/docker-compose.e2e.yml)
make e2e       # builds the frontend and serves it on :5173 (stop `npm run dev` first)
make e2e-down
```

The tests read OTP codes from the `adcca-backend` container log and insert their own renewal data
with `psql`, using fresh emails and names on each run, so they can be rerun against the same
database. `npx playwright test --ui` in `e2e/` is the easiest way to debug a failure.

## Production

How production is built, deployed and looked after; verified against the live account on
13 October 2026. Keep this section current in the same PR as any change it describes.

### Architecture

```
parents / staff
   │
   ├── https://d202ndkvgr2ql2.cloudfront.net ──► CloudFront ──► S3 (adcca-frontend-*)   the SPA
   │        security headers, SPA rewrite function, TLS
   │
   └── https://api.adcca.pt ──► Cloudflare (proxied, TLS) ──► Elastic IP :80
                                                                 │  security group: Cloudflare ranges only
                                                                 ▼
                                                     EC2 t4g.small (arm64, Amazon Linux 2023)
                                                       Caddy :80 ──► backend container 127.0.0.1:8080
                                                                 │
                                    RDS PostgreSQL 16 ◄──────────┤ (private subnet)
                                    S3 documents (presigned) ◄───┤
                                    SES · Cognito · Secrets Manager
```

- **Region:** `eu-west-1`. **Account:** `600696219223`. **CLI:** `export AWS_PROFILE=adcca`.
- **CDK stacks (`infrastructure/`):** `AdccaNetwork`, `AdccaAuth`, `AdccaDatabase`,
  `AdccaStorage`, `AdccaBackend`, `AdccaFrontend`, `AdccaBudget`, `AdccaCicd`.
- **No CloudFront in front of the API.** CloudFront rejects an IP as an origin; Cloudflare is
  the edge. The security group admits port 80 only from Cloudflare's published ranges
  (`CLOUDFLARE_IPV4_RANGES` in `backend-stack.ts`), so the Elastic IP is not reachable directly
  and the `CF-Connecting-IP` header the rate limiter trusts cannot be spoofed.
- **Backend:** Kotlin / Spring Boot 4.1 in Docker, image in ECR (immutable git-SHA tags, last 5
  kept). Flyway migrates the live schema on every container start (squashed to a single baseline `V1` on 2026-11-07; new migrations start at V2).
- **The instance is cattle.** Everything on it comes from user-data (`userDataCausesReplacement:
  true`): Docker, Caddy, `adcca-refresh.sh` (runs the container) and `adcca-watchdog.sh` (restarts
  an unhealthy or missing backend). The AMI is pinned in `cdk.context.json`.

### Where things are

Prefer stack outputs and names over IDs: the instance ID changes whenever the instance is replaced.

| What | Where |
|---|---|
| Instance | EC2 tagged `Name=adcca-backend` (stack output `AdccaBackend.InstanceId`) |
| Elastic IP | `34.248.165.117` (retained on stack deletion) |
| Database | `adccadatabase-postgresinstance19cdd68a-*` (output `AdccaDatabase.DbInstanceId`) |
| DB credentials | Secrets Manager `adcca/db-credentials` (RDS-generated) |
| App secrets | Secrets Manager `adcca/app-secrets` (generated OTP signing secret) |
| Image tag in use | SSM `/adcca/backend/image-tag` |
| Alarm, alert, budget and log-notifier email | SSM `/adcca/alert-email` (created by hand; `AdccaBackend`, `AdccaSecurity` and `AdccaBudget` fail without it). |
| Admin bell notification email | SSM `/adcca/notification-email` (String, created by hand), read by the refresh script into `APP_EMAIL_NOTIFICATION_RECIPIENT`; without it the backend uses info@adcca.pt. Which kinds are emailed is chosen in Configurações > Notificações |
| Logs | CloudWatch `/adcca/backend`, stream `backend`, 90 days, JSON with `flowId` |
| Buckets | `adcca-frontend-600696219223`, `adcca-documents-600696219223` (versioned) |
| Cognito | pool `adcca-users` (ADMIN and COACH groups only; invite-only) |
| Deploy role | `adcca-github-deploy` (GitHub OIDC) |
| Site config | `infrastructure/cdk.json` context: `frontendUrl`, `apiUrl` |

### Deploying

Every push to `main` runs `.github/workflows/deploy.yml` (also `workflow_dispatch`):

1. `cdk deploy --all`
2. build and push the arm64 image, unless the commit's tag already exists (re-runs reuse it)
3. write the tag to `/adcca/backend/image-tag`
4. snapshot the database (`adcca-predeploy-*`, newest 3 kept)
5. run `adcca-refresh.sh` on the instance via SSM. It starts the new container and, if that fails
   to come up, restores the previous one
6. check `https://api.adcca.pt/actuator/health`; the frontend is published only if it passes
7. build the SPA with `VITE_*` values from the stack outputs and `cdk.json`, upload
   `assets/*` (immutable) then `index.html` last, and invalidate CloudFront

Pull requests run `cdk diff` and post it as a comment; a synth error fails the job.

- **Expect ~30–60 s of 502s per backend deploy** (one JVM, container swap). Deploy outside
  enrollment peaks.
- **Read the PR's `cdk diff` comment before merging infra changes.** Look for
  `AWS::EC2::Instance` or `AWS::RDS::DBInstance` replacements.
- **`VITE_*` values are compiled in.** Changing the API URL means a rebuild, which the workflow does.

### Monitoring

| Signal | Where it goes |
|---|---|
| EC2 system status check fails | alarm `adcca-backend-system-status-failed`: auto-recover + email |
| EC2 instance status check fails (5 min) | alarm `adcca-backend-instance-status-failed`: reboot + email |
| Any log line with `level=ERROR` | alarm `adcca-backend-errors`: email |
| Any log line with `level=ERROR` | `adcca-log-notifier` emails the line itself (logger, message, flowId, top of the stack); at most one email per 5 min, the rest are counted |
| `level=WARN` lines (incl. SPA `CLIENT_ERROR`) | daily digest at 09:30 Lisbon from the same function; no email on a quiet day |
| Browser crash (React error boundary, `window.onerror`, unhandled rejection) | the SPA posts to `POST /api/v1/client-errors`; logged as WARN `CLIENT_ERROR ...`; graphed on the dashboard, no alarm |
| 3+ JVM starts in 30 min | alarm `adcca-backend-restart-loop`: email |
| No `HEARTBEAT` line for 2 h | alarm `adcca-backend-heartbeat-missing`: email (container, DB or log shipping down) |
| No `INVOICE_RUN_COMPLETED` line in a day | alarm `adcca-backend-invoice-run-missing`: email (up to a day late) |
| RDS free storage < 1 GB for 15 min | alarm `adcca-database-low-storage`: email |
| Root volume over 85 % (10 min) | alarm `adcca-backend-disk-used`: email (metric `Adcca/Host` `DiskUsedPercent`, published every 5 min by `adcca-disk-metric.timer`) |
| Any `EMAIL_SEND_FAILED` log line | alarm `adcca-backend-email-send-failures`: email |
| Container unhealthy or missing | `adcca-watchdog.timer` restarts it or re-runs the refresh |
| Spend | budget `adcca-monthly-budget` ($50) + AWS's zero-spend budget |
| IAM change outside CloudFormation | rule `adcca-iam-changes`: email (topic `ADCCA security alerts`) |
| Root user API call in eu-west-1 | rule `adcca-root-activity`: email |
| CRITICAL vulnerability in a pushed image | rule `adcca-ecr-critical-finding`: email |

Email delivery failures never break a request, so the alarm is the only place they surface.

**Log notifier.** `lambda/log-notifier` (Python, stdlib only, tests in the same folder) is a CloudWatch Logs
subscription on `/adcca/backend` plus an EventBridge Scheduler entry (`adcca-warn-digest`). It publishes to the
alarm SNS topic, so the emails reach both alarm addresses, and keeps its throttle state in SSM
`/adcca/log-notifier/state` (safe to delete; it only resets the 5-minute window). It emails log lines, so
anything sensitive must be masked before it is logged. Test it without waiting for a failure:
`aws lambda invoke --function-name adcca-log-notifier --payload '{"mode":"digest"}' --cli-binary-format raw-in-base64-out /dev/stdout`.

Every alarm, the log notifier's emails, the security alerts and the budget alerts go to `/adcca/alert-email`
only, and an alarm emails again when it clears. Nothing goes to the association's shared inbox. To change who is
told, change the parameter and redeploy `AdccaBackend`, `AdccaSecurity` and `AdccaBudget`; each new address must
confirm the SNS subscriptions once (budget emails need no confirmation). AWS's own zero-spend budget is not in
CDK: its subscriber was changed with `aws budgets` and has to be changed the same way.
The CloudWatch dashboard `adcca` shows alarm states, the metrics behind them and the last ERROR lines.
From the payment day to the end of the month the 08:00 invoice run also issues the invoices still
missing and re-sends any left in DRAFT; admins can run the same pass from Registos financeiros
("Emitir faturas em falta"). `HEARTBEAT` (OtpCleanupScheduler) and `INVOICE_RUN_COMPLETED` (InvoiceScheduler) are log markers the
alarms depend on: do not rename them without changing the metric filters in `backend-stack.ts`.
**Patching.** `adcca-weekly-patching` (State Manager, `AWS-RunPatchBaseline`, Install + reboot if needed) runs
Sunday 03:00 UTC (03:00 or 04:00 in Lisbon). Expect about two minutes of API downtime; the containers come back
by themselves. Check the last run with `aws ssm describe-association-executions --association-id <id>`. This
patches within the AL2023 release the AMI was pinned to; moving to a newer release is the AMI context reset
described in `backend-stack.ts`. The Caddy proxy image is pinned by digest in `infrastructure/caddy/Dockerfile`
(Dependabot opens a PR for a new digest; merging it changes the user-data, which replaces the instance).

**Frontend crashes.** `RouteErrorBoundary` shows a Portuguese notice instead of a blank page (and recovers on
navigation); `utils/clientErrors.ts` reports the crash. It drops noise (dropped connections, cancelled requests,
cross-origin "Script error.", failed API calls the backend already logged), de-duplicates, and sends at most 5
per page load. The endpoint is public and limited to 60 requests/hour per client; the server removes control
characters, masks e-mail addresses, drops ids and query strings from the route and keeps six stack frames. Search
`CLIENT_ERROR` in `/adcca/backend`. A flood right after a deploy usually means a stale script in open tabs.

**Blind spot:** there is no outside-in uptime check, so Cloudflare, DNS or Caddy failing while the app
is healthy goes unnoticed; the heartbeat only proves the app and its database are alive.

**Audit trail.** `AdccaSecurity` keeps one CloudTrail trail (management events, all regions) in
`adcca-cloudtrail-<account>` for a year; the console's Event History only holds 90 days. Query it
with Athena or download the gzipped JSON from the bucket. The IAM Access Analyzer
(`adcca-external-access`) lists anything shared outside the account. The security-alert email
subscription has to be confirmed once, like the backend alarm one.

**Known gap.** Root *console sign-ins* are only delivered to `us-east-1`, which is not CDK-bootstrapped,
so they are not alerted on yet. Root API calls made in `eu-west-1` are.

### Runbooks

**Is it up?**

```bash
curl -s https://api.adcca.pt/actuator/health          # {"status":"UP",...}
aws logs filter-log-events --log-group-name /adcca/backend --log-stream-names backend \
  --filter-pattern ERROR --max-items 20 --query 'events[].message' --output text
```

A user-reported error carries an `X-Flow-ID`; search the logs for that `flowId`.

**Look at the box (no SSH):**

```bash
ID=$(aws ec2 describe-instances --filters Name=tag:Name,Values=adcca-backend \
  Name=instance-state-name,Values=running --query 'Reservations[0].Instances[0].InstanceId' --output text)
aws ssm send-command --instance-ids "$ID" --document-name AWS-RunShellScript \
  --parameters 'commands=["docker ps --format \"{{.Names}} | {{.Status}}\"","systemctl is-active adcca-watchdog.timer"]'
```

**Roll back the backend** to an earlier image (one of the last 5 in ECR):
`aws ssm put-parameter --name /adcca/backend/image-tag --value <sha> --overwrite`, then
send `/usr/local/bin/adcca-refresh.sh` to the instance as above. If the bad release ran a
migration, restore the database first (next item); Flyway does not roll back.

**Connect to the database** to look at or change live data. RDS sits in an isolated subnet with
no public endpoint and the instance has no SSH, so the only way in is a Session Manager
port-forward through the instance. Needs `brew install --cask session-manager-plugin` once.

```bash
ID=$(aws ec2 describe-instances --filters Name=tag:Name,Values=adcca-backend \
  Name=instance-state-name,Values=running --query 'Reservations[0].Instances[0].InstanceId' --output text)
DB=$(aws rds describe-db-instances --query \
  "DBInstances[?starts_with(DBInstanceIdentifier,'adccadatabase-')].Endpoint.Address | [0]" --output text)
aws ssm start-session --target "$ID" --document-name AWS-StartPortForwardingSessionToRemoteHost \
  --parameters "{\"host\":[\"$DB\"],\"portNumber\":[\"5432\"],\"localPortNumber\":[\"15432\"]}"
# in another terminal, the password for user adcca_admin:
aws secretsmanager get-secret-value --secret-id adcca/db-credentials \
  --query SecretString --output text | jq -r .password
```

Leave the session open and point any client at `localhost:15432`, database `adcca`, user
`adcca_admin`, SSL mode `require`: `psql` (`brew install libpq`), IntelliJ's Database tool
or pgAdmin all work. pgAdmin's own SSH tunnel option does not apply; Session Manager is the
tunnel. Cloud9 is closed to new AWS customers and the RDS Query Editor only supports Aurora,
so neither is an option.

This is production as the admin user. Snapshot first
(`aws rds create-db-snapshot --db-instance-identifier <id> --db-snapshot-identifier adcca-manual-<date>`),
make changes inside `BEGIN; … COMMIT;` and check the result before committing. Change rows
only: schema changes go in a Flyway migration, which runs on every container start.

**Restore the database** from the pre-deploy snapshot: restore `adcca-predeploy-<run>` to a new
instance, check it, then point the stack at it. `AdccaDatabase` refuses in-place replacement
(stack policy), on purpose. Point-in-time restore covers the last 7 days.

**Take a newer AMI** (replaces the instance, a few minutes of downtime):

```bash
cd infrastructure
npx cdk context --reset "ssm:account=600696219223:parameterName=/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-6.1-arm64:region=eu-west-1"
npx cdk diff AdccaBackend   # then merge; the deploy replaces the instance
```

**ifthenpay (payments).** Config lives in SSM Parameter Store under `/adcca/ifthenpay/`, created by
hand (never pass the values through chat or an MCP): SecureStrings `mb-key`, `mbway-key`,
`backoffice-key`, `gateway-key`, `anti-phishing-key`, and the String `enabled` (`true`/`false`;
absent means disabled). `adcca-refresh.sh` turns every parameter into `APP_IFTHENPAY_<NAME>` in the
root-only env file, and `ProdSecretsGuard` refuses to start with the integration enabled while a key
is unset or a redirect/API URL points at localhost. The success/error/cancel URLs derive from
`app.email.asset-base-url`, so they follow the frontend when it moves to `adcca.pt`.

- *Callbacks* (set in the ifthenpay backoffice, one per key): the exact templates are in the
  `WebhookController` KDoc (Multibanco uses `orderId=[ORDER_ID]`, `entity=[ENTITY]` and `payment_method=MB`; Pay By Link
  uses `orderId=[ID]`). MB WAY asked for on our own page also gets
  one signed `POST /api/v1/webhooks/ifthenpay/mbway/<orderId>`, whose address we send with each request (nothing to register).
  Cloudflare must not challenge or bot-fight `GET` or `POST` on `/api/v1/webhooks/*`. Caddy has
  no access log, so the `key` query parameter is not logged; keep it that way.
- *Enabling:* `aws ssm put-parameter --name /adcca/ifthenpay/enabled --value true --type String --overwrite`
  then run `/usr/local/bin/adcca-refresh.sh` on the instance (as in "Look at the box"). Disable the same
  way with `false`. Changing keys needs the same refresh.
- *Reconciliation:* a daily 10:00 job re-reads the last 7 days of payments and settles any callback we
  missed. Check by hand with the ifthenpay MCP `payments_list`, or search the logs for `RECONCILIATION_COMPLETED`.
- *First go-live:* a €1 Multibanco reference and a €1 MB WAY link, then a canary invoice with the
  test athlete; confirm the callback history in the backoffice and the receipt email.

**Cloudflare publishes new ranges:** update `CLOUDFLARE_IPV4_RANGES` from
https://www.cloudflare.com/ips-v4 and deploy. **Switching `api.adcca.pt` to DNS-only** (so
Caddy terminates TLS) needs the Caddyfile to name the host and ports 80/443 opened to the world.

**Changing the SPA's address** (e.g. to `adcca.pt`): set `frontendUrl` in `cdk.json`. It
drives the backend CORS origin, the documents bucket CORS, the Cognito invitation link, the share
previews (`VITE_SITE_URL`) and, through `app.frontend-url`, every link the backend sends (emails,
gallery media, ifthenpay return pages). Being in user-data, it replaces the instance. A custom domain on CloudFront needs an ACM
certificate in `us-east-1`. The apex must point at CloudFront, never at the Elastic IP.

**Local development:** see Getting started above. The local profile seeds data through the Flyway
callback `db/migration-local/afterMigrate__seed_data.sql`, logs OTP codes instead of
emailing them, and serves the OpenAPI spec at `/v3/api-docs`.

### Decisions — do not relitigate

- **EC2, not ECS/Fargate.** Fargate is 60–80 % dearer and needs an ALB; the HEALTHCHECK and
  watchdog already cover what ECS would.
- **Managed RDS stays.** Point-in-time recovery for invoices and payments is worth ~$15/month.
- **Deploy downtime is accepted.** Zero-downtime needs two JVMs, i.e. a bigger instance.
- **Scheduled jobs stay in-process** (ShedLock keeps them single-run).
- **`api.adcca.pt` stays proxied** through Cloudflare for now.
- **No deploy blocking** around enrollment periods, and **no Savings Plan** yet.
- **Coaches see only their own teams** (staff on the team, or head coach of its activity) and never
  the NIF, health numbers or fee status. The one exception is a guardian's identity document
  number, shown in the guardians list only (for match sheets). What they may *write* is limited to their own
  profile and, in the coming phases, the data they own on their teams (attendance, call-ups,
  plans, games). Rosters, enrollments, fees, athlete records, coach pay and invites stay admin-only.
- **Coach accounts are invite-only.** The admin creates the coach (name and email), then invites;
  the coach sets a password and confirms their name (the pool requires a given and a family name),
  completes a pre-filled profile (phone and birth date required), and can edit it afterwards. The
  email is the login and only an admin changes it. Staff records (`kind = STAFF`) never log in.
  Deactivating a coach keeps their login and history; deleting one with history is refused.
- **Physical monitoring needs the guardian's declaration.** The enrollment form has an optional
  checkbox, like the image one; the latest enrollment decides (a renewal that leaves it unticked
  withdraws it), and the admin can record one given on paper on the athlete's page. Without it
  nobody can record test results for the athlete, and their physical report (training load,
  acute:chronic ratio, tests) is locked. Injuries are not locked: availability is operational.
  Coaches of an athlete's current squad see every season of their history; a coach of a past
  season sees only that season (and no injuries); the admin reads everything and writes nothing.
  The data is kept indefinitely and never shown to parents or exported in bulk.
- **Parents have no accounts.** Self-service is gated by an emailed one-time code.
- **Sibling discount is derived by the server; the coach-child discount is set by an admin.**

### Landmines

1. **SSM parameter references resolve at deploy time.** A missing parameter (e.g.
   `/adcca/alert-email`) fails the whole stack deploy.
2. **Never put CloudFront in front of the Elastic IP.** It cannot take an IP as an origin.
3. **`awslogs-stream-prefix` is ECS-only.** Docker takes `awslogs-stream`. The wrong option kept
   the app from starting for three months.
4. **User-data runs once per instance.** Keep `userDataCausesReplacement: true`, or the template
   and the machine drift apart.
5. **Never point Caddy at a hostname that does not resolve to it.** ACME retries can exhaust
   Let's Encrypt rate limits.
6. **No `BucketDeployment` in `frontend-stack.ts`.** Its prune deleted the live site on every deploy.
7. **Only two free AWS budgets.** Keep the zero-spend one; a third costs money.
8. **`AdccaDatabase` denies `Update:Replace`** through a stack policy. A change that would replace
   the database fails and rolls back. Lifting it is a runbook step, never a quick fix.
9. **Flyway migrates on every start.** Deploys outside the workflow skip the snapshot.
10. **Billing console access is a root-account switch**, independent of IAM.
11. **The prod profile refuses to start with default secrets** (`ProdSecretsGuard`): the
    committed or a short OTP signing secret, or ifthenpay enabled with `CHANGE_ME` keys. The
    secret comes from `adcca/app-secrets` through a 0600 env file written by the refresh script.

### Open items

- **SES domain (DKIM) for `adcca.pt`:** only `info@adcca.pt` is verified. Better deliverability;
  needs DNS records in Cloudflare.
- **ifthenpay go-live:** payments are switched on in production; what is left is the
  Stage-1 €1 test, a canary invoice with the test athlete, and ifthenpay's confirmation of the
  two callbacks.
- **Privacy policy:** none yet. When the club has the text, link it from the footer and from every
  form that collects data.
- **Move the site to `adcca.pt`:** set `frontendUrl` in `cdk.json` and add the CloudFront alias
  with an ACM certificate in `us-east-1`. The backend derives every link (emails, gallery media,
  payment return pages) from that one address (`app.frontend-url`).
- **Enforce the Content-Security-Policy:** it is report-only. Check the browser console for
  violations, then switch the header.
- **Code follow-ups from the October 2026 audit:**
  - move repository logic out of the backend controllers;
  - drop the legacy Férias tier path, now unused by the SPA;
  - pt-PT currency formatting in the SPA;
  - generic Colónias/Férias components;
  - retire the `api/admin` barrel;
  - decide on the API helpers that have no UI yet (duplicate resolve/reassign, remind all,
    parent self-cancel).

## Tech stack

| Layer    | Stack                                                 |
|----------|-------------------------------------------------------|
| Frontend | React 19, TypeScript, Vite, Tailwind, React Router    |
| Backend  | Kotlin, Spring Boot 4.1, Spring Security, JPA, Flyway |
| Database | PostgreSQL 16                                         |
| Auth     | AWS Cognito (OAuth2 JWT)                              |
| Cloud    | AWS via CDK (EC2 Graviton, RDS, S3, SES, Cognito, CloudFront); Cloudflare in front of the API |
| Payments | ifthenpay (Multibanco, MB WAY, Pay By Link)           |

## Conventions

- Conventional commits (`feat:`, `fix:`, `chore:`)
- Branch naming: `feature/description`, `fix/description`
- API errors: RFC 7807 ProblemDetail
- Backend: Detekt + JaCoCo (80% min coverage)
- Frontend: Biome (lint + format)
