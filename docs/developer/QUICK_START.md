# Five-minute quick start

**Goal:** Run EPICON Guard on every pull request in under five minutes.

## 1. Add the workflow

Create `.github/workflows/epicon-guard.yml`:

```yaml
name: EPICON Guard
on:
  pull_request:
    types: [opened, edited, synchronize, reopened]

permissions:
  contents: read
  pull-requests: read

jobs:
  epicon:
    name: Intent Publication Gate
    runs-on: ubuntu-latest
    steps:
      - uses: kaizencycle/epicon@v1.2.0   # pin immutable tag when available
        with:
          mode: enforce
          policy-ref: base
```

`policy-ref: base` loads tier policy from the **PR base SHA** (proposer cannot weaken classification in the same PR).

## 2. Publish intent in the PR body

Add a fenced `intent` block (see [INTENT_BLOCK.md](./INTENT_BLOCK.md)):

```intent
epicon_id: EPICON_C-000_DOCS_my-first-intent_v1
ledger_id: your-github-handle
scope: docs
mode: normal
issued_at: 2026-12-14T12:00:00Z
expires_at: 2026-03-14T12:00:00Z
justification:
  VALUES INVOKED: Accountability for consequential changes.
  REASONING: Document why this PR exists before merge authority.
  ANCHORS:
    - EPICON-02 intent publication
    - Team review policy
  BOUNDARIES: This PR only; no production deploy.
  COUNTERFACTUAL: Revert if intent does not match the diff.
counterfactuals:
  - Close without merge if scope diverges from declared intent.
```

## 3. Require the check (recommended)

In GitHub **Settings → Rules → Rulesets**, require the job **Intent Publication Gate** on your default branch. See [INSTALLATION.md](./INSTALLATION.md).

## 4. Read the check output

The job summary shows **tier** (EP-1 / EP-2 / EP-3), **status**, **policy provenance**, and violations.

Docs-only edits without intent may receive **PASS_WITH_BACKFILL** (EP-1 fail-open) — backfill intent before merge.

Next: [Policy configuration](./POLICY.md) · [Enforcement matrix](./ENFORCEMENT_MATRIX.md)