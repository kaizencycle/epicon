# EPICON ledger identity — who issues `ledger_id`?

EPICON Guard validates **structure** of intent blocks (including that a `ledger_id` field is present). It does **not** by itself prove that a `ledger_id` is a legitimate Mobius ledger attestation. That distinction matters for Hugging Face users, external contributors, and anyone running Guard outside the Mobius civic stack.

## What `ledger_id` means

- **Purpose:** Bind a declared intent to an **actor** (human, role, or service account) that Mobius or your organization recognizes as able to publish authority.
- **Not a substitute for:** Cycle verification (`epicon_id`), scope envelopes, expiry, or repository gate policy.

## Mobius civic stack (recommended path)

| Question | Current practice |
|----------|------------------|
| **Who can issue?** | Operators holding a **Terminal-verified cycle** and an **authorized ledger identity** from Mobius governance — not automation, not the HF preview app. |
| **How is it verified?** | Against Mobius **ledger / attestation** flows (Substrate facts), Terminal snapshot receipts, and human custodian review before merge. Structural PASS in Guard ≠ legitimacy. |
| **What permissions does it carry?** | Scoped by `scope`, tier policy, and repository gates; expiry at `expires_at`; no silent renewal. |
| **Expiry / revocation** | Authority ends at `expires_at`; superseded intents require version bump; compromised identities are revoked at ledger layer (follow Mobius operator runbooks). |

When `ledger_id` is **pending** for a release (as in PR #33), **do not fabricate** a placeholder that looks valid — document `PENDING` and block execution-authorized merge until Terminal supplies the real value.

## Using EPICON Guard without Mobius membership

External teams can run Guard **independently**:

1. **GitHub Action** (`src/validate.mjs`) — enforce intent structure and tiers on PRs using your repo’s policy.
2. **HF / browser preview** — unsigned local witness; default exports omit identities; use your own naming convention for `ledger_id` (e.g. `org:team:role`) documented in your CONTRIBUTING or PULL_REQUEST_TEMPLATE.
3. **Ledger trust (optional)** — Future `guard-core` follow-up: allowlist, attestation API, or your org’s IdP mapping ([placeholder-ledger-receipt.md](./guard-core-followups/placeholder-ledger-receipt.md)).

Document locally:

- Who in **your** org may sign intents.
- How reviewers check that `ledger_id` matches your identity system.
- That **HF preview PASS** is not a Mobius attestation unless you operate the full stack.

## Open work

- Automated **placeholder detection** (`PENDING`, `INCOMPLETE`, `C-000`) as warnings (core issue, not HF-only).
- Operator-facing Terminal workflow for issuing and displaying authorized `ledger_id` for a cycle.

*Last updated: round 4, C-543, epicon PR #33.*