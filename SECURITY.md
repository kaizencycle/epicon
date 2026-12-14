# Security Policy

## Supported versions

| Version | Supported |
| ------- | --------- |
| `v1.2.x` | Active development (target) |
| `v1.1.x` / `v1` tag | Maintenance — upgrade recommended |
| `< v1.0.0` | Unsupported |

Release pins: see [docs/releases/TAG_POLICY.md](docs/releases/TAG_POLICY.md).

## Reporting a vulnerability

**Do not** open public GitHub issues for exploitable vulnerabilities.

Email: **security@mobius-substrate.com** (or open a private [GitHub Security Advisory](https://github.com/kaizencycle/epicon/security/advisories/new) on this repository).

Include:

- Description and impact (confidentiality / integrity / availability)
- Reproduction steps or proof-of-concept
- Affected tags or commits
- Suggested fix (optional)

We aim to acknowledge reports within **5 business days**. Coordinated disclosure preferred.

## Scope

In scope:

- `src/validate.mjs` (GitHub Action entrypoint)
- `packages/guard-core/` (validation engine)
- `action.yml` composite definition
- Policy loading and changed-file enumeration logic

Out of scope (unless chained into Guard integrity):

- `packages/github-app` webhook transport (report separately)
- `apps/guard-app` (pre-release Probot app)
- Hosted services on third-party platforms

## Security model

EPICON Guard is a **check**, not a merge gate by itself. Repository administrators must configure **branch protection / rulesets** so the Guard check cannot be bypassed by PR authors. See [docs/security/TRUST_BOUNDARY.md](docs/security/TRUST_BOUNDARY.md).

`justification_hash` is a **local witness** over the intent block. It is **not** a Civic Protocol Core ledger attestation.

## Safe harbor

We appreciate good-faith research. Do not test against repositories you do not own without permission.