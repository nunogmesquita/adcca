# Runbook: encrypt the RDS database (one-off)

> **Done.** The encrypted instance has been live since 2026-11-07 (PR #64), and the old
> unencrypted instance and its snapshots have been deleted. Kept as a record of how the
> replacement was done.
>
> Checked 2026-12-16 (read-only `describe-db-instances`, `describe-db-snapshots`,
> `describe-db-instance-automated-backups`, eu-west-1): one instance, encrypted; every manual
> snapshot and the automated backups encrypted; nothing left of the old instance.

**Why:** the production instance was created with `StorageEncrypted=false`, so the
database, its automated backups and every snapshot hold minors' and payment data
unencrypted. Encryption can't be switched on in place; the instance has to be
replaced.

**Decision (2026-10-13):** the database only holds test data, so the new instance
starts empty and Flyway rebuilds the schema. No data is copied across. An
unencrypted snapshot of the old instance is kept for reference until go-live.

**Downtime:** about 15–30 minutes. The new instance is created, then the EC2
backend is replaced (its user-data carries the new endpoint).

## What changes in the deploy

- `AdccaDatabase/PostgresInstance` is replaced by a new encrypted instance with a
  new endpoint. The credentials secret keeps the same password and is re-attached
  to the new instance.
- The old instance is **not deleted**: `RemovalPolicy.RETAIN` keeps it, and it
  keeps costing money until step 6.
- `AdccaBackend` gets a new `DB_URL` in user-data, so the EC2 instance is
  replaced and boots against the new database. Flyway applies all migrations.

The stack policy (`infrastructure/stack-policies/database.json`) denies replacing
the instance, so the deploy fails and rolls back unless the policy is lifted
first (step 2). The workflow re-applies the policy after `cdk deploy`.

## Steps

```bash
export AWS_PROFILE=adcca AWS_REGION=eu-west-1
OLD_DB=$(aws cloudformation describe-stacks --stack-name AdccaDatabase \
  --query "Stacks[0].Outputs[?OutputKey=='DbInstanceId'].OutputValue" --output text)
echo "$OLD_DB"   # expect adccadatabase-postgresinstance19cdd68a-...
```

1. **Reference snapshot of the old instance.**

   ```bash
   aws rds create-db-snapshot --db-instance-identifier "$OLD_DB" \
     --db-snapshot-identifier adcca-pre-encryption-$(date +%Y%m%d)
   aws rds wait db-snapshot-available --db-snapshot-identifier adcca-pre-encryption-$(date +%Y%m%d)
   ```

2. **Lift the stack policy** (allow everything for this one deploy).

   ```bash
   aws cloudformation set-stack-policy --stack-name AdccaDatabase --stack-policy-body \
     '{"Statement":[{"Effect":"Allow","Action":"Update:*","Principal":"*","Resource":"*"}]}'
   ```

3. **Deploy:** merge the PR. In the workflow run, check that:
   - `cdk deploy` creates a new `PostgresInstance` and replaces the EC2 instance;
   - the "Apply database stack policy" step succeeds, which restores the guard;
   - "Verify backend health" passes.

   If the run fails before the policy step, re-apply the policy by hand:

   ```bash
   aws cloudformation set-stack-policy --stack-name AdccaDatabase \
     --stack-policy-body file://infrastructure/stack-policies/database.json
   ```

4. **Verify.**

   ```bash
   NEW_DB=$(aws cloudformation describe-stacks --stack-name AdccaDatabase \
     --query "Stacks[0].Outputs[?OutputKey=='DbInstanceId'].OutputValue" --output text)
   aws rds describe-db-instances --db-instance-identifier "$NEW_DB" \
     --query 'DBInstances[0].{Encrypted:StorageEncrypted,Status:DBInstanceStatus}'
   # expect Encrypted: true, Status: available
   curl -s https://api.adcca.pt/actuator/health   # expect "UP"
   aws logs filter-log-events --log-group-name /adcca/backend --log-stream-names backend \
     --filter-pattern "Successfully applied" --query 'events[].message' --output text
   ```

5. **Recreate the admin data.** Season, activities, settings: Flyway seeds only the
   reference tables. The Cognito admin user is unaffected.

6. **Remove the old instance** once the new one is confirmed working (it costs
   ~$15/month while retained).

   ```bash
   aws rds modify-db-instance --db-instance-identifier "$OLD_DB" \
     --no-deletion-protection --apply-immediately
   aws rds delete-db-instance --db-instance-identifier "$OLD_DB" --skip-final-snapshot
   ```

7. **Before real data arrives,** delete the unencrypted manual snapshots: the
   `adcca-pre-encryption-*` one, `adcca-pre-retention-change-20261002-1729`,
   `adccadatabase-postgresinstance19cdd68a-eheewf5zow0s-snapshot` and any
   `adcca-predeploy-*` taken before the switch. Snapshots taken after the switch
   are encrypted automatically.

   ```bash
   aws rds describe-db-snapshots --snapshot-type manual \
     --query 'DBSnapshots[?Encrypted==`false`].DBSnapshotIdentifier' --output text
   ```

## Rollback

Before step 6, the old instance still exists. To go back, revert the PR, lift
the policy as in step 2 and deploy. That creates *another* unencrypted instance
and doesn't re-attach the old one, so the practical rollback is to restore
`adcca-pre-encryption-*` by hand. With test data only, simply fixing forward is
usually better.
