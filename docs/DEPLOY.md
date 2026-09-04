# ADCCA — Deployment Runbook (MVP)

This runbook covers the **first-time bootstrap** of the ADCCA platform on AWS and
the **ongoing automated deploys**. It targets the MVP setup: served over
CloudFront (no custom domain yet), a single production database, and automated
deploys on merge to `main` via GitHub Actions.

- **AWS account:** `600696219223`
- **Region:** `eu-west-1`
- **GitHub repo:** `nunogmesquita/adcca`
- **Domain:** `adcca.pt` stays on the existing WordPress site. This deployment
  does **not** touch it. The app is reached via CloudFront `*.cloudfront.net`
  URLs until a subdomain is available.

---

## Architecture (MVP)

```
Browser ──HTTPS──> CloudFront (frontend, *.cloudfront.net) ──> S3 (SPA assets)
Browser ──HTTPS──> CloudFront (API, *.cloudfront.net) ──HTTP──> EC2 + Caddy :80 ──> app :8080 ──> RDS Postgres
Browser ──OAuth2 JWT──> Cognito user pool
```

- The **API** is fronted by CloudFront so the HTTPS SPA can call it without
  mixed-content errors. Caddy on the instance stays HTTP-only; CloudFront
  terminates TLS.
- **Migrations (Flyway)** run automatically on every backend start. There is no
  pre-migrate snapshot; recovery relies on the **7-day** RDS automated backups
  (point-in-time restore).

### CDK stacks

`AdccaNetwork`, `AdccaAuth`, `AdccaDatabase`, `AdccaStorage`, `AdccaBackend`,
`AdccaFrontend`, `AdccaBudget`, `AdccaCicd`.

---

## Prerequisites

- AWS CLI configured with credentials for account `600696219223`
  (`export AWS_PROFILE=...`; the CDK app fails fast if the account is wrong).
- Node.js 22, Java 21, Docker.
- The existing SSM parameter `/adcca/google-calendar-credentials` (used by the
  backend). It is referenced by the backend stack and must exist.

---

## First-time bootstrap

Run these once, in order. Later merges to `main` are fully automated.

### 1. Bootstrap CDK

```bash
cd infrastructure
npm ci
npx cdk bootstrap aws://600696219223/eu-west-1
```

### 2. Seed the backend image-tag SSM parameter

The backend instance reads the image tag from this parameter at boot. It must
exist **before** the backend stack is first deployed.

```bash
aws ssm put-parameter \
  --name /adcca/backend/image-tag \
  --type String \
  --value latest \
  --region eu-west-1
```

### 3. Deploy the CI/CD stack first

`AdccaCicd` creates the GitHub OIDC provider and the `adcca-github-deploy` role
that the workflow assumes. It must exist before the workflow can run.

```bash
npx cdk deploy AdccaCicd --require-approval never
```

> **If this fails with "provider already exists":** an IAM OIDC provider for
> `token.actions.githubusercontent.com` can only exist once per account. Import
> the existing one instead of creating a new one, or reuse it. Check with:
> `aws iam list-open-id-connect-providers`.

Note the `DeployRoleArn` output — it must match `AWS_ROLE_ARN` in
`.github/workflows/deploy.yml`
(`arn:aws:iam::600696219223:role/adcca-github-deploy`).

### 4. First deploy of the app stacks

The frontend stack bundles `frontend/dist`, so create a placeholder first (the
real content is uploaded by the workflow / step 8). Then deploy everything.

```bash
mkdir -p ../frontend/dist
[ -f ../frontend/dist/index.html ] || echo "<!doctype html><title>ADCCA</title>" > ../frontend/dist/index.html

npx cdk deploy --all --require-approval never
```

### 5. Capture stack outputs

```bash
out() { aws cloudformation describe-stacks --stack-name "$1" \
  --query "Stacks[0].Outputs[?OutputKey=='$2'].OutputValue" --output text; }

out AdccaFrontend DistributionUrl     # e.g. https://dxxxx.cloudfront.net  (the app URL)
out AdccaBackend  ApiDistributionUrl  # e.g. https://dyyyy.cloudfront.net  (the API URL)
out AdccaAuth     UserPoolId
out AdccaAuth     UserPoolClientId
```

### 6. Point auth + CORS at the frontend CloudFront URL

Re-deploy `AdccaAuth` and `AdccaBackend` with the frontend URL from step 5 so the
Cognito invitation email links to the app and the backend allows the SPA origin
in CORS.

```bash
FRONTEND_URL=$(out AdccaFrontend DistributionUrl)

npx cdk deploy AdccaAuth AdccaBackend \
  --require-approval never \
  -c frontendUrl="$FRONTEND_URL" \
  -c emailSender=info@adcca.pt \
  -c emailContactRecipient=info@adcca.pt
```

> These context values are also the defaults the deploy workflow should pass.
> If you want the automated deploys to keep this configuration, wire the same
> `-c` flags into the `cdk deploy` step of `.github/workflows/deploy.yml`, or set
> them as repo variables. (For the MVP, `corsAllowedOrigins` defaults to
> `frontendUrl`.)

### 7. Verify SES identities (sandbox)

SES starts in **sandbox** mode: it can only send **from** and **to** verified
addresses. Verify the sender and any test recipient:

```bash
aws ses verify-email-identity --email-address info@adcca.pt --region eu-west-1
# Verify each test recipient too (e.g. the test parent's email):
aws ses verify-email-identity --email-address <test-parent-email> --region eu-west-1
```

Click the confirmation link sent to each address. To email arbitrary parents at
launch, request production access (sandbox exit) for SES — not required for the
MVP test.

### 8. Create the ADMIN user

Create the admin in Cognito and add them to the `ADMIN` group. Replace the
placeholders.

```bash
USER_POOL_ID=$(out AdccaAuth UserPoolId)

aws cognito-idp admin-create-user \
  --user-pool-id "$USER_POOL_ID" \
  --username admin@example.com \
  --user-attributes Name=email,Value=admin@example.com Name=email_verified,Value=true \
                    Name=given_name,Value=Admin Name=family_name,Value=ADCCA \
  --region eu-west-1

aws cognito-idp admin-add-user-to-group \
  --user-pool-id "$USER_POOL_ID" \
  --username admin@example.com \
  --group-name ADMIN \
  --region eu-west-1
```

Cognito emails a temporary password; the admin sets a new one on first login at
`<FRONTEND_URL>/login`.

### 9. Trigger the first full deploy

Everything is in place. Push to `main` (or run the **Deploy** workflow via
`workflow_dispatch`) to build and push the backend image, refresh the instance,
and publish the frontend with the correct API/Cognito values baked in.

---

## Ongoing deploys (automated)

- **Open a PR:** the workflow runs `cdk diff --all` and posts the infra diff as a
  PR comment — review it before merging (this is the infra gate).
- **Merge to `main`:** the **Deploy** workflow runs end to end:
  1. `cdk deploy --all` (infra)
  2. build + push the backend image tagged with the commit SHA to ECR
  3. update `/adcca/backend/image-tag` and refresh the running container via SSM
     (`/usr/local/bin/adcca-refresh.sh`)
  4. build the frontend with the deployed API/Cognito values and sync it to S3,
     then invalidate CloudFront
- **Manual:** run the **Deploy** workflow with `workflow_dispatch` (e.g. to roll
  back by re-running an older commit).

Branch protection requiring CI (`ci.yml`) to pass before merge is the quality
gate; the deploy workflow itself does not re-run the tests.

---

## End-to-end smoke test

After the first deploy, verify (all must pass):

1. **API health:** `curl https://<ApiDistributionUrl>/actuator/health` returns
   `{"status":"UP"}`.
2. **Frontend loads:** open `<FrontendUrl>` over HTTPS — the public site renders.
3. **Public enrollment:** as a test parent, submit an enrollment for a child via
   the public form. It should succeed with no errors.
4. **No CORS / mixed-content errors:** with the browser dev tools Network/Console
   open during the enrollment, confirm API calls go to `https://<ApiDistributionUrl>`
   and there are no CORS or mixed-content errors.
5. **Admin login:** log in at `<FrontendUrl>/login` as the ADMIN user (set the new
   password on first login).
6. **Admin sees the enrollment:** the enrollment submitted in step 3 appears in
   the admin back office.
7. **Version stamp:** `view-source:<FrontendUrl>` shows a
   `<!-- version: <sha>, date: ... -->` marker at the end of `index.html`.

If all pass, the MVP is live on CloudFront with automated deploys, and the
WordPress `adcca.pt` site is untouched.

---

## Troubleshooting

- **Backend container didn't update after a deploy:** check the SSM command
  output in the workflow's "Trigger backend refresh" step, or on the instance run
  `/usr/local/bin/adcca-refresh.sh` and inspect `docker logs adcca-backend`.
- **CORS errors in the browser:** the frontend origin must be in
  `APP_CORS_ALLOWED_ORIGINS`. Re-run step 6 with the correct `frontendUrl`.
- **Emails not sending:** confirm the sender and recipient are verified in SES
  (sandbox). Check the backend logs for SES errors.
- **`cdk deploy` wrong-account error:** the app guards against deploying to the
  wrong account. Check `AWS_PROFILE` / `CDK_DEFAULT_ACCOUNT`.
- **Recover from a bad migration:** use RDS point-in-time restore (7-day window)
  from the AWS console, then repoint the backend at the restored instance.
