# Decision record: `packages/github-app` vs `apps/guard-app`

**Status:** OPEN — needs human decision (C-393 items 4–5)  
**Date:** 2026-08-03  
**Epic:** EPICON Guard v2 GitHub App

---

## Problem

Two independent implementations exist for the same roadmap feature ("GitHub App"), with no canonical marker for which is current:

| Path | Stack | Deps | Role today |
|------|-------|------|------------|
| `packages/github-app` | `.mjs`, raw HTTP | **Zero** runtime npm deps | Webhook transport: verify signature, log events, `200` ack |
| `apps/guard-app` | `.js`, Probot | `probot@^13.4.1` (+ Octokit tree) | I2 immutability via Checks API, `/epicon revalidate`, PR `edited` handling |

Both ship their own `immutability` module and test suite. `README-ACTION.md` roadmap lists **v2 — GitHub App (Probot)**, which points at `guard-app`. Nothing marks `packages/github-app` as superseded, abandoned, or an intentional alternate.

---

## What each package actually does today

### `packages/github-app` (transport layer)

- `POST /api/github/webhook` — HMAC verify, event logging, no DB writes
- Documented as **transport only** — does not change validator behavior
- `render.yaml` blueprint targets this package (`autoDeploy: false`)
- `apps/guard-app/README.md` says Phase 1 **converges on** the github-app host for webhooks

### `apps/guard-app` (application layer)

- Probot handlers for `pull_request`, `issue_comment`
- Enforces **I2** (intent immutability) via Checks API
- Depends on `packages/guard-core` for shared logic
- Not deployed; manifest at `apps/guard-app/app.yml`

---

## Hypothesis (not decided)

These may be **complementary layers**, not duplicates:

1. **github-app** = minimal webhook ingress (zero-dep, any host)
2. **guard-app** = Probot business logic mounted on that ingress (or a separate Probot-managed process)

If true, the fix is documentation + naming, not deletion. If false, one should be marked superseded.

---

## Options

### A — Layered (recommended pending review)

- Keep both; document: `github-app` = transport, `guard-app` = v2 app logic
- Deploy: Probot app either embeds in github-app server or runs as sibling service behind same webhook URL
- Update `packages/github-app/README.md` header: "Phase 1 transport — see `apps/guard-app` for I2 enforcement"

### B — Probot-only (roadmap literal)

- Mark `packages/github-app` superseded except webhook route shim, or merge transport into guard-app
- Higher dependency surface (~300 packages via Probot/Octokit)

### C — Raw-webhook-only

- Mark `apps/guard-app` experimental / deferred
- Implement I2 in github-app without Probot (more manual Octokit work)

---

## Blocking questions for maintainers

1. Is `epicon-api.onrender.com` (guard-app README) the intended webhook host, distinct from `epicon.mobius-substrate.com` (static site)?
2. Should v2 ship Probot (`guard-app`) or extend zero-dep `github-app`?
3. Can both `immutability` modules converge on `packages/guard-core` only (already partially true for guard-app)?

---

## Explicit non-actions (per C-393 counterfactual)

- Do **not** delete either package without this decision closed
- Do **not** merge codebases silently
- Do **not** change guard-core validation/classification behavior as part of this decision

---

## Next step

Open a GitHub issue linking this doc, assign a decision owner, and update package README headers once A/B/C is chosen.

*Filed under C-393 — "Narrative never substitutes verification."*
