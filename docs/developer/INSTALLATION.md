# Installation guide

## Requirements

- GitHub repository with Actions enabled
- Node **20+** on `ubuntu-latest` runners (Action composite; no install step required)
- `pull_request` workflow trigger with `pull_request` object in the event payload

## Pinning the Action

| Pin style | Example | Use when |
|-----------|---------|----------|
| Immutable release | `kaizencycle/epicon@v1.2.0` | Production (recommended) |
| Major float | `kaizencycle/epicon@v1` | Convenience; review [TAG_POLICY.md](../releases/TAG_POLICY.md) |
| Commit SHA | `kaizencycle/epicon@<full-sha>` | Maximum supply-chain rigidity |

See [releases](../releases/README.md) for current tags.

## Inputs

| Input | Default | Notes |
|-------|---------|-------|
| `mode` | `enforce` | `warn` reports only (exit 0) |
| `policy-ref` | `base` on PR events | `workspace` reads checkout; explicit SHA/ref supported |
| `policy-path` | `.github/epicon-policy.json` | Tier glob registry |
| `github-token` | `${{ github.token }}` | Needs `pull-requests: read` |

## Tier policy file

Copy [policy/epicon-policy.example.json](../../policy/epicon-policy.example.json) to `.github/epicon-policy.json` on the default branch. Guard loads it from the **base** ref on each PR.

## Branch protection / rulesets

The Action **does not** block merge by itself. Administrators must:

1. Add a ruleset on the default branch targeting pull requests.
2. Require status check **Intent Publication Gate** (or your job `name:`).
3. Restrict who can edit `.github/workflows/**` and `.github/epicon-policy.json`.

Details: [TRUST_BOUNDARY.md](../security/TRUST_BOUNDARY.md).

## Fork pull requests

Confirm `GITHUB_TOKEN` permissions for fork PRs per [GitHub docs](https://docs.github.com/en/actions/security-for-github-actions/security-guides/automatic-token-authentication#permissions-for-the-github_token). Fork workflows may need explicit `pull_request` permissions review.