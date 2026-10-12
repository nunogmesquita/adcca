# ADCCA — Infrastructure Handover

Written 2 October 2026 at the end of a cost-and-deployment review session. This is a
handover to a fresh agent with no prior context. It describes what is deployed, what is
left, and the non-obvious traps already discovered the hard way.

Everything here was verified against the live AWS account, not inferred from the code.

---

## 1. Headline state

**The application runs in production for the first time as of this session.** Before it,
an EC2 instance had been running since 14 July 2026 serving nothing, because three
separate defects each independently prevented the container from starting (see
[§5 Landmines](#5-landmines)).

| | Status |
|---|---|
| Backend | Running. `/actuator/health` returns `{"status":"UP"}` |
| Database | PostgreSQL 16.13, schema at Flyway **v12** (all 12 migrations applied) |
| Frontend | Stale July build in S3. Needs a rebuild + redeploy |
| HTTPS on the API | Via Cloudflare only: `api.adcca.pt` exists but is **proxied (orange cloud)**, so Cloudflare terminates TLS and reaches Caddy over plain HTTP. See §4b |
| CI/CD pipeline | Can now run, but **has never completed a real run** |
| SES | **Production access GRANTED**. 50,000/day, 14/sec |
| AWS account plan | **Paid** (upgraded this session from the Free plan) |

All 8 CDK stacks are deployed: `AdccaNetwork`, `AdccaAuth`, `AdccaDatabase`,
`AdccaStorage`, `AdccaBackend`, `AdccaFrontend`, `AdccaBudget`, `AdccaCicd`.

Git: branch `feat/improve-ec2-instance`. Follow-up work (12 October 2026) is on the same
branch; see the PR into `main`.

---

## 2. Environment facts

```
AWS account    600696219223
Region         eu-west-1
CLI profile    adcca          (export AWS_PROFILE=adcca)
IAM user       arn:aws:iam::600696219223:user/nuno  (AdministratorAccess)
GitHub repo    nunogmesquita/adcca
```

| Resource | Identifier |
|---|---|
| EC2 instance | `i-0ae37aadfb0da22d7` — `t4g.small`, **arm64** |
| Elastic IP | `34.248.165.117` — allocation `eipalloc-05a5e1e610a6b1313` |
| RDS instance | `adccadatabase-postgresinstance19cdd68a-s8eor91jqbmo` — `db.t4g.micro`, single-AZ, 7-day backups |
| DB credentials | Secrets Manager `adcca/db-credentials` |
| Manual DB snapshot | `adcca-pre-retention-change-20261002-1729` (pre-migration restore point — keep) |
| ECR repository | `adccabackend-backendrepo7ffbad06-tzeums2sryuo` (immutable tags, keeps last 5) |
| Frontend URL | `https://d202ndkvgr2ql2.cloudfront.net` |
| Frontend bucket | `adcca-frontend-600696219223` |
| Documents bucket | `adcca-documents-600696219223` (CORS `*`, see landmine 12) |
| Cognito pool | `eu-west-1_aNKBNRWaP`, SPA client `rj8gnmiq225jusmhernakn3m4` |
| Log group | `/adcca/backend`, stream `backend`, 14-day retention |
| Deploy role | `arn:aws:iam::600696219223:role/adcca-github-deploy` (GitHub OIDC) |
| SSM parameters | `/adcca/notification-email`, `/adcca/backend/image-tag` |
| Budgets | `My Zero-Spend Budget` ($1, AWS-created), `adcca-account-monthly` ($50) |
| SES sender | `info@adcca.pt` — verified. Domain DKIM **not started** |

**Cost:** real usage is **$36.82/month**, currently absorbed by promotional credits
(~$97 of the $100–200 allowance already consumed). When credits run out the bill becomes
real. Budget alerts go to `info@adcca.pt`.

---

## 3. Decisions already made — do not relitigate

These were worked through deliberately. Reopening them wastes time.

- **No ECS.** Fargate costs 60–80% more than the current EC2 setup and forces an ALB
  (~$16.50/month) because Fargate task IPs change on every deployment. ECS-on-EC2 is
  cost-neutral but solves problems already addressed more cheaply by the container
  HEALTHCHECK plus the host watchdog. The README's "ECS Fargate planned" line was stale
  and has been corrected.
- **Compute and database stay on AWS.** Hetzner would be ~€5/month cheaper but means
  managing long-lived IAM access keys on a non-AWS host instead of using the instance
  role.
- **Managed RDS stays.** Self-hosting Postgres on the same box saves ~$15/month but trades
  away point-in-time recovery for an application holding invoices and payment records.
- **Deploy downtime is accepted.** Each deploy is ~30–60s of 502s (`docker rm -f` then a
  cold Spring Boot start). Zero-downtime needs two JVMs, so ~4 GB, so `t4g.medium` at
  +$13/month. Not worth it at this traffic. Deploy outside enrollment peaks.
- **The five `@Scheduled` jobs stay in-process.** Moving them to EventBridge would unlock
  scale-to-zero compute worth ~$12/month, for a week of engineering. The existing ShedLock
  setup is already multi-instance safe.
- **Google Calendar is removed from scope.** `app.google-calendar.enabled` defaults to
  `false` and the SSM parameter reference was deleted from the backend stack. The Kotlin
  code still exists but is inert. Re-enabling is documented in `backend-stack.ts`.

---

## 4. Outstanding work

### 4a. Ready now, nothing blocking

**1. ~~Retain the Elastic IP~~** — *done 12 Oct 2026, pending deploy*

`CfnEIP` in `infrastructure/lib/backend-stack.ts` has no removal policy, so it defaults to
`Delete`. A `cdk destroy AdccaBackend` would permanently release `34.248.165.117` — the
address DNS is about to depend on, and which cannot be recovered once released. Add
`removalPolicy: cdk.RemovalPolicy.RETAIN`.

**2. ~~Cognito invitation emails via SES~~** — *done 12 Oct 2026, pending deploy*

`infrastructure/lib/auth-stack.ts` sets no `email` property on the user pool, so it uses
`COGNITO_DEFAULT`, which is **hard-capped at 50 emails/day**. That is fine in testing and
fails exactly when parents are bulk-invited at season start. Switch to
`cognito.UserPoolEmail.withSES({ fromEmail: "info@adcca.pt", ... })`.

**3. SES domain verification with DKIM for `adcca.pt`**

Currently only the single address `info@adcca.pt` is verified and `DkimAttributes.Status`
is `NOT_STARTED`. Not required to send, but it materially improves deliverability. Needs a
TXT record plus three DKIM CNAMEs in Cloudflare — batch this with the DNS work in §4b
rather than making a separate request. It does **not** affect the existing Google
Workspace MX records.

**4. Purchase an EC2 Compute Savings Plan** *(user action, console)*

Worth ~$3.70/month. It was impossible on the Free account plan (Savings Plans and Reserved
Instances are excluded there) and became available with the upgrade. Use a **Compute**
Savings Plan, 1 year, no upfront, at the `t4g.small` rate — it stays valid across instance
resizes, unlike an EC2 Instance Savings Plan. Hold off on an RDS Reserved Instance until
after the first real enrollment season, since `db.t4g.micro` is the component most likely
to be outgrown.

**5. SOPS + age for the ifthenpay secrets**

`backend/src/main/kotlin/pt/adcca/config/IfthenpayProperties.kt` carries an open TODO and
defaults its three keys to `CHANGE_ME`. These are externally issued by the payment
provider and are backed up nowhere — losing them means phoning ifthenpay.

Scope this to externally-issued secrets only. Do **not** put `adcca/db-credentials` in
git: RDS generates and can rotate it, so a committed copy becomes a second source of truth
that silently drifts. Use **age**, not KMS — a customer-managed KMS key costs ~$1/month
against a ~$36 bill, whereas an age private key stored as a GitHub Actions secret is free.
Keep the flow strictly one-way: git → SSM, never the reverse.

**6. ~~Add a pre-migrate database snapshot to the deploy pipeline~~** — *done 12 Oct 2026:
`adcca-predeploy-*` snapshots, newest 3 kept, pending deploy*

Flyway runs automatically on every container start with no snapshot beforehand. Recovery
today means RDS point-in-time restore within the 7-day window. An `aws rds
create-db-snapshot` step before the backend refresh turns that into restoring one named
snapshot.

**7. Exercise the deploy pipeline end to end**

`.github/workflows/deploy.yml` has never completed a successful run — the
`adcca-github-deploy` role did not exist until this session. Expect to find problems. Note
the new **Verify backend health** step gates the frontend publish, and the SSM refresh step
now fails the job on any status other than `Success`.

### 4b. Blocked on DNS — `api.adcca.pt` → `34.248.165.117` (A record, proxy OFF)

A request has been sent to Alexandre, who manages the Cloudflare zone for `adcca.pt`. The
record must be **DNS-only (grey cloud)**; Cloudflare proxying would interfere with the
ACME HTTP-01 challenge.

**Update 12 Oct 2026:** the record now exists but is **proxied (orange cloud)** — it resolves
to Cloudflare IPs and responses carry `Server: cloudflare`. `https://api.adcca.pt` works
today because Cloudflare terminates TLS and forwards to Caddy on `:80`, so the frontend can
already use it. Before step 1 below, ask for it to be switched to DNS-only; confirm with
`dig +short api.adcca.pt` returning `34.248.165.117`. Until then the Cloudflare → EC2 hop
is unencrypted.

Once it resolves, do all of this in **one pass**:

1. **Caddyfile → `api.adcca.pt`** in the `backend-stack.ts` user-data, replacing the
   current `:80` block, so Caddy obtains a Let's Encrypt certificate automatically. The
   named volumes `adcca_caddy_data` and `adcca_caddy_config` already exist for cert
   storage.
2. **Fix CORS.** This is the one that breaks silently. `corsAllowedOrigins` currently
   defaults to `https://adcca.pt,https://www.adcca.pt`, so the backend rejects requests
   from the actual frontend origin with nothing but a browser console message.
3. ~~**Wire a `FRONTEND_URL` repository variable**~~ *(done 12 Oct 2026 — this and item 2
   are handled by setting the variable)* passed as `-c frontendUrl=...` in the
   deploy workflow. `bin/app.ts` already derives both the CORS origins and the Cognito
   invitation email login link from that context value, but nothing passes it, so both
   fall back to `adcca.pt`. Set it to `https://d202ndkvgr2ql2.cloudfront.net` for now.
   This matches the `API_URL` variable already added for the frontend build and makes the
   later `app.adcca.pt` and apex moves configuration changes rather than code changes.
4. **Rebuild and redeploy the frontend.** `VITE_*` values are compiled into the bundle, so
   the stale July build has an obsolete API URL baked in.
5. **Click through it.** Admin login, submit an enrollment as a parent, confirm it appears
   in the back office, and confirm no CORS or mixed-content errors in the browser console.

A frontend custom domain is **not** required for this — the SPA is already served over
HTTPS from CloudFront, so once the API is HTTPS too there is no mixed content.
`app.adcca.pt` is cosmetic.

### 4c. Later, and decisions for the owner

- **ifthenpay is not production-ready.** Beyond the missing keys, `IfthenpayProperties`
  defaults the success, error and cancel URLs to `localhost:5173`, so payment redirects
  would send parents to a dead address. There is also an inbound webhook at
  `GET /api/v1/webhooks/ifthenpay` that becomes internet-reachable once enabled.
- **`app.adcca.pt`, then the apex.** Pointing a custom domain at CloudFront needs an ACM
  certificate in **`us-east-1`** specifically (a CloudFront requirement, independent of the
  `eu-west-1` region) plus the alias on the distribution. `adcca.pt` currently serves the
  WordPress site at `194.5.156.199`; cutting it over to the SPA is a go-live decision, not
  a technical step. Cloudflare's CNAME flattening makes an apex CNAME possible.
  **The apex must point at CloudFront, never at the EC2 IP** — that IP is the API.
- **The deploy role is assumable from any pull request.** Its trust policy includes
  `repo:nunogmesquita/adcca:pull_request`, and it is the same role the deploy job uses, so
  anyone able to push a branch can obtain deploy credentials by opening a PR. Harmless on a
  solo repo; the moment a collaborator is added, give the `cdk-diff` job its own read-only
  role.
- **Optional cleanup:** replace CDK's `OpenIdConnectProvider` with `iam.CfnOIDCProvider`.
  The construct provisions a Lambda-backed custom resource whose role holds
  `iam:CreateOpenIDConnectProvider` on `*`. Unnecessary for a static provider.

---

## 5. Landmines

Each of these cost real debugging time. Please do not rediscover them.

1. **SSM parameter references resolve at deploy time.** Both
   `StringParameter.fromStringParameterName` and `valueForStringParameter` compile to a
   CloudFormation `AWS::SSM::Parameter::Value<String>` parameter. If the parameter does not
   exist, **the entire stack deploy fails** — it is not a lazy ARN reference. This blocked
   `AdccaBackend` on `/adcca/google-calendar-credentials` and would have blocked
   `AdccaBudget` on `/adcca/notification-email`.
2. **CloudFront cannot use an IP address as an origin.** *"The parameter origin name cannot
   be an IP address."* The old API distribution fronting the Elastic IP was therefore
   uncreatable and has been removed. Do not try to reinstate it — use Caddy with a real
   hostname.
3. **`awslogs-stream-prefix` is an ECS option, not a Docker one.** Docker's awslogs driver
   takes `awslogs-stream`. The wrong option made `docker run` fail with "unknown log opt",
   which is the actual reason the application never started for nearly three months.
4. **User-data runs only once per instance.** CloudFormation will happily attach new
   user-data and stop/start the instance while cloud-init never re-executes it, leaving the
   machine on an old bootstrap while the template claims otherwise. This drift hid landmine
   3 through a complete deploy cycle. `userDataCausesReplacement: true` is now set on the
   instance — **do not remove it.** The refresh script, Caddy and the watchdog all live in
   user-data, and auto-recovery depends on that bootstrap being correct.
5. **Never point Caddy at a hostname that does not resolve yet.** The ACME HTTP-01
   challenge fails in a loop and can exhaust Let's Encrypt rate limits.
6. **Do not reintroduce `BucketDeployment` in `frontend-stack.ts`.** It defaulted to
   `prune: true` against a placeholder `index.html` that the workflow created before
   `cdk deploy`, so **every deploy deleted the live site** and served a stub for several
   minutes until the real build synced back. The workflow's explicit `aws s3 sync` is the
   only publish path, and the only one that can bake the `VITE_*` values from stack
   outputs.
7. **AWS Budgets gives only two free budgets per account**, and AWS already auto-created
   `My Zero-Spend Budget`. A third bills at $0.02/day. Keep the zero-spend one — it fires
   on the first real charge, which is the earliest warning that credits have run out.
8. **`VITE_*` values are baked in at build time.** Any API URL change requires a full
   frontend rebuild and redeploy, which is why they should come from repository variables.
9. **`AdccaDatabase` has a stack policy denying `Update:Replace`** on the DB instance. A
   deploy that would replace the database **fails and rolls back** instead. This is
   deliberate — keep it. It is a guardrail on a stack deployed automatically from CI.
10. **Flyway runs on every container start**, against the live database, with
    `baseline-on-migrate: true`. The deploy workflow now snapshots first
    (`adcca-predeploy-*`); manual deploys outside the workflow do not.
11. **The Billing console is gated by an account-level switch**, independent of IAM. Even
    `AdministratorAccess` is denied until the root user activates *"IAM user and role access
    to Billing information"* under Account settings. The CLI is unaffected, which makes the
    asymmetry confusing.
12. **The documents bucket CORS is `allowedOrigins: ["*"]`** because `bin/app.ts` never
    passes `frontendDomain`. Not a hole on its own — document access is via presigned URLs,
    which are the real authorization — but it should be tightened during the domain cutover.

---

## 6. Verification commands

```bash
export AWS_PROFILE=adcca

# Is the backend alive?
curl -s http://34.248.165.117/actuator/health
# expect {"groups":["liveness","readiness"],"status":"UP"}

# Current Elastic IP (canonical source: the stack output)
aws cloudformation describe-stacks --stack-name AdccaBackend \
  --query "Stacks[0].Outputs[?OutputKey=='InstancePublicIp'].OutputValue" --output text

# Containers, health and watchdog on the box (no SSH needed)
aws ssm send-command --instance-ids i-0ae37aadfb0da22d7 \
  --document-name AWS-RunShellScript \
  --parameters 'commands=["docker ps --format \"{{.Names}} | {{.Status}}\"","systemctl is-active adcca-watchdog.timer"]'
# then: aws ssm get-command-invocation --command-id <id> --instance-id i-0ae37aadfb0da22d7

# Startup errors
aws logs filter-log-events --log-group-name /adcca/backend --log-stream-names backend \
  --filter-pattern ERROR --max-items 20 --query 'events[].message' --output text

# Migration state
aws logs filter-log-events --log-group-name /adcca/backend --log-stream-names backend \
  --filter-pattern "Successfully applied" --query 'events[].message' --output text

# Real spend vs credits (usage is NOT zero; credits are hiding it)
aws ce get-cost-and-usage --time-period Start=2026-09-01,End=2026-10-01 \
  --granularity MONTHLY --metrics UnblendedCost \
  --group-by Type=DIMENSION,Key=RECORD_TYPE --output json

# SES posture
aws sesv2 get-account --query '{Prod:ProductionAccessEnabled,Quota:SendQuota}' --output json

# Local checks before any deploy
cd infrastructure && npx tsc --noEmit && npx cdk diff AdccaBackend
cd backend && mvn clean verify        # 350 tests, 80% coverage gate
```

**Always run `cdk diff` before deploying.** `cdk deploy <Stack>` pulls in dependency
stacks unless `--exclusively` is passed, so a backend deploy can touch the database stack.
That is how the Free-plan backup-retention conflict was found.
