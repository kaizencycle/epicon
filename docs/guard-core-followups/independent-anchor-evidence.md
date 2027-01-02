# Follow-up: independent epistemic anchors (non-blocking)

**Status:** Proposed enhancement — **out of scope for HF Space RC #33**  
**Observed (2027-01-02):** The Guard Space intent builder requires **two non-empty** anchor lines but does not verify that they are **distinct** or **independently sourced**. Duplicate text can satisfy the minimum count and still yield structural PASS.

## Product stance for RC

- **Structural preview** checks count and substance (non-empty, non-dash-only), not epistemic independence.
- UI and docs should state that **PASS does not certify independent witnesses** — only that the declaration includes the minimum structured evidence fields.

## Proposal (future release)

1. **Builder warning** when normalized anchor texts are identical (case-folded trim), or when Levenshtein similarity exceeds a threshold.
2. **Optional engine warning** in `validatePullRequest` when `ANCHORS_LIST` has duplicate entries (non-blocking for EP-1/EP-2 unless policy tightens).
3. Operator copy in Space: “Two anchors must be independent sources — duplicates are flagged, not accepted as two witnesses.”

## Non-goals

- Do not auto-fail PASS for duplicates in this follow-up without custodian policy review.
- Do not infer independence from external APIs in the browser preview.

Track as a separate issue when authorized.