# EPICON Guard — Enforcement Trust Boundary

EPICON Guard validates intent publications and classifies pull-request consequence tiers. It runs as a **GitHub Actions check**. This document states what the Action guarantees and what **repository or organization administrators** must enforce separately.

## What the Guard guarantees

When configured with `mode: enforce`, `policy-ref: base` (default on `pull_request`), and a token with `pull-requests: read`:

1. **Intent structure** is evaluated against EPICON-02 field requirements implemented in `packages/guard-core`.
2. **Tier classification** uses tier policy loaded from the **pull request base SHA** when `policy-ref` resolves to `base`, so a proposer cannot merge a policy downgrade in the same PR to weaken their own classification.
3. **Changed paths** are collected from the GitHub Pull Files API, including **previous paths on renames**, for classification and scope divergence (I4) warnings.
4. **Policy and file-load failures** that indicate inaccessible policy or incomplete file evidence produce **non-passing** enforcement results (errors), not silent pass.
5. **Outputs** include `policy_source`, `policy_ref`, `policy_hash`, and `policy_id` for operator audit.

The Action **does not** guarantee that merged code matches the reviewed intent hash (I2 immutability after publish is a separate GitHub App / checks concern).

## What the Guard does not guarantee

The Action **cannot prevent** a proposer with write access from:

| Bypass | Mitigation (administrator) |
|--------|----------------------------|
| Removing or disabling the workflow step in the PR | **Rulesets / branch protection**: require status check from a workflow that only org admins can change |
| Setting `mode: warn` in the workflow | Same — required check must use `enforce`; restrict workflow edits |
| Pointing `uses:` at a fork or malicious Action ref | Pin `uses: kaizencycle/epicon@<immutable tag or SHA>`; restrict who can change workflows |
| Renaming or dropping the required check | Ruleset required checks list explicit check names |
| Merging without the check when protection is absent | Enable **required reviews** + **required status checks** on default branch |
| Replacing tier policy on `main` before opening PRs | CODEOWNERS + review on `.github/epicon-policy.json` and `.github/workflows/**` |

**Merge prevention** is a property of **GitHub branch protection**, not of the Action alone.

## Recommended administrator controls

1. Add EPICON Guard to a **ruleset** on the default branch with `mode: enforce` and `policy-ref: base`.
2. Mark the Guard job as a **required status check** (exact name: workflow job name, e.g. `Intent Publication Gate`).
3. Restrict **workflow** and **ruleset** changes to trusted teams (CODEOWNERS on `.github/`).
4. Commit `.github/epicon-policy.json` on the default branch; rely on base-SHA loading for PR classification.
5. Pin the Action to an **immutable tag** (`v1.2.0`) or full commit SHA for high-consequence repos.

## Token permissions

Minimum for classification:

```yaml
permissions:
  contents: read
  pull-requests: read
```

The default `GITHUB_TOKEN` satisfies this for same-repo PRs. Fork PRs from contributors may need explicit `pull_request` trigger permissions review per GitHub docs.

## Evidence limits

- **Optional absent policy file** at the trusted ref yields the built-in deny-by-default registry (recorded in `policy_source` / warnings).
- **Inaccessible or invalid** policy at a trusted ref yields errors — not a passing check.
- **Incomplete file lists** (pagination/API mismatch) yield errors — not a misleading `PASS`.
- Without a token, changed-file analysis is skipped and tier defaults to **EP-3** deny-by-default (intended fail-safe).

## Relationship to Civic Protocol Core

Local `justification_hash` output is a **content witness** for immutability workflows. It must **not** be presented as a sealed CPC ledger attestation unless a separate attestation pipeline (out of scope for standalone Guard) says so.

## References

- [SECURITY.md](../../SECURITY.md)
- [README-ACTION.md](../../README-ACTION.md)
- Mobius Substrate: [EPICON-02](https://github.com/kaizencycle/Mobius-Substrate/blob/main/docs/epicon/EPICON-02.md), [Tiering Spec](https://github.com/kaizencycle/Mobius-Substrate/blob/main/docs/specs/EPICON_TIERING_SPEC_v0.1.md)