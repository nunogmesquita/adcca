#!/usr/bin/env bash
# Prints one CloudFormation stack output: stack-output.sh <stack> <output key>.
# Fails when it cannot be read or is empty, so an AccessDenied stops the deploy here rather than
# passing an empty value on to a later step.
set -euo pipefail

value=$(aws cloudformation describe-stacks --stack-name "$1" \
  --query "Stacks[0].Outputs[?OutputKey=='$2'].OutputValue" --output text)
if [ -z "$value" ] || [ "$value" = "None" ]; then
  echo "::error::Stack output $1.$2 is missing or empty." >&2
  exit 1
fi
echo "$value"
