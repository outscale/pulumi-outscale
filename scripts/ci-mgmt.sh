#!/usr/bin/env bash
set -euo pipefail

if ! which yq > /dev/null; then
    go install github.com/mikefarah/yq/v4@v4.54.3
fi

generator="github.com/pulumiverse/projen-pulumi-providers/provider-ci@main"
go run "$generator" generate

# Add OIDC permission to each file getting credentials from vault
for workflow in .github/workflows/{test,main,prerelease,release,run-acceptance-tests}.yml; do
    yq -i '.jobs.test.permissions."id-token" = "write"' "$workflow"
done

# Generator will overwrite the patch usage, replace after generation
sed -i "s|go run $generator generate|bash scripts/ci-mgmt.sh|" Makefile
