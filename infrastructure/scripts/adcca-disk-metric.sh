#!/usr/bin/env bash
#
# adcca-disk-metric — publish the root volume's used percentage to CloudWatch.
#
# The 20 GB root volume holds the Docker images (pruned on every deploy), the Caddy
# volumes and the journal. CloudWatch has no built-in disk metric, and installing the
# CloudWatch agent for one number would add a package, a config and an IAM grant for
# every metric. One `put-metric-data` call every five minutes (adcca-disk-metric.timer)
# is the whole feature, and costs nothing: custom metrics are free up to 10.
#
# Region and instance id come from IMDSv2 (the instance requires session tokens), so the
# script needs no deploy-time substitution.
set -euo pipefail

imds() {
  curl -sf -H "X-aws-ec2-metadata-token: $TOKEN" "http://169.254.169.254/latest/meta-data/$1"
}

TOKEN=$(curl -sf -X PUT "http://169.254.169.254/latest/api/token" \
  -H "X-aws-ec2-metadata-token-ttl-seconds: 60")
INSTANCE_ID=$(imds instance-id)
REGION=$(imds placement/region)

# `df --output=pcent /` prints a header line, then e.g. " 37%".
USED=$(df --output=pcent / | tail -n 1 | tr -dc '0-9')

aws cloudwatch put-metric-data \
  --region "$REGION" \
  --namespace "Adcca/Host" \
  --metric-name "DiskUsedPercent" \
  --dimensions "InstanceId=$INSTANCE_ID" \
  --unit Percent \
  --value "$USED"
