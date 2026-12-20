#!/usr/bin/env bash
# Bootstrap (or upgrade) this account's default CDK environment with the
# workload guardrail on the CloudFormation execution role.
#
#   scripts/bootstrap-cdk.sh <account-id> [aws-profile]
#
# Admin-only and manual: the GitHub deploy role can't create IAM roles, and
# nothing in CI runs this. Run it once after changing bootstrap/cdk-bootstrap.yaml
# (or upgrading the CDK version it was rendered from), with admin credentials for
# the account.
#
# - Default qualifier "hnb659fds" and toolkit stack "CDKToolkit": the bootstrap
#   every CDK app in this account deploys through, including the private
#   wordpress-apps repo. Re-running it upgrades the existing stack in place
#   rather than creating a second bootstrap.
# - Trusts only the same account (no --trust): the deploy role in this account
#   assumes this account's bootstrap roles. The CDK CLI keeps parameter values
#   from the previous bootstrap for anything not passed here.
# - The exec role gets AdministratorAccess, bounded by CfnExecBoundary.
# - Termination protection is on, so the toolkit stack can't be deleted by
#   accident.
#
# ORDER MATTERS. The boundary denies setting or removing LZA:* tags, so every
# stack that still carries one must have had it removed (by a deploy through
# the old, unbounded exec role) before this runs. See the PR that added this
# script and CLAUDE.md, "The CDK bootstrap".
set -euo pipefail

ACCOUNT="${1:?usage: scripts/bootstrap-cdk.sh <account-id> [aws-profile]}"
REGION="us-east-1"
PROFILE_ARGS=()
if [[ -n "${2:-}" ]]; then PROFILE_ARGS=(--profile "$2"); fi

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
# The aws-cdk CLI is a devDependency of infrastructure/ (there is no root
# package.json), so run it from there.
cd "$ROOT/infrastructure"
npx --no-install cdk bootstrap "aws://${ACCOUNT}/${REGION}" \
  --qualifier hnb659fds \
  --toolkit-stack-name CDKToolkit \
  --template "$ROOT/bootstrap/cdk-bootstrap.yaml" \
  --cloudformation-execution-policies arn:aws:iam::aws:policy/AdministratorAccess \
  --termination-protection \
  ${PROFILE_ARGS[@]+"${PROFILE_ARGS[@]}"}
