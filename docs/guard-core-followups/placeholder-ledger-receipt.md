# Follow-up: placeholder ledger / cycle receipt detection

**Status:** Proposed core enhancement (not in HF Space PR #33)  
**Observed:** EPICON Guard validates **structure** of `epicon_id` and `ledger_id` but does not establish whether values are legitimate Mobius receipts.

## Evidence

PR #33 initially used placeholder cycle `C-000` (structural pass only). **Corrected** to Terminal-verified **`EPICON_C-543_CORE_hf-guard-preview_v1`** (2027-01-01 snapshot-lite); `ledger_id` remains pending human verification.

Illustrative placeholder example that still demonstrates the gap:

- `ledger_id: INCOMPLETE — replace with authorized ledger identity`

The GitHub Action **passed structural checks** while the receipt content was explicitly a placeholder.

## Proposal

1. Add optional **ledger trust** policy (out of scope for browser preview): verify `ledger_id` against an allowlist, attestation API, or Terminal-published receipt registry.
2. Warn or quarantine when `epicon_id` cycle is `C-000` or `ledger_id` matches known placeholder patterns (`INCOMPLETE`, `TODO`, `TBD`, etc.).
3. Document that **structural PASS ≠ authority legitimacy** in operator docs and Action summary.

## Non-goals

- Do not weaken EP-1/EP-2/EP-3 enforcement for missing intent in this follow-up.
- Do not fabricate cycle numbers or ledger identities in automation.

Track as a separate GitHub issue when authorized.

## Guard Space round-3 note (2027-01-02)

The HF intent **builder** briefly manufactured `anchor-a` / `anchor-b` when fewer than two anchors were supplied; fixed in `8090d4b` — builder now requires complete user evidence and never injects synthetic anchors or counterfactuals. Shared `guard-core` semantics unchanged.