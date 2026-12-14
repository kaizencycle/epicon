# Upgrade guide

## From `@v1` or `@v1.1` to `v1.2.x`

1. Pin `uses: kaizencycle/epicon@v1.2.0` (or current immutable tag from [releases](../releases/README.md)).
2. No new required inputs; optional outputs added: `policy_*` provenance fields.
3. **Behavior changes:**
   - Policy load failures → **non-passing** (no silent fallback to builtin registry on 403/invalid JSON).
   - Missing `base.sha` → error (no workspace fallback).
   - Large PRs: full file pagination; incomplete lists → `FAIL_CLOSED`.
4. Re-run a test PR in `warn` mode first if you rely on custom policy files.

## Rolling back

Pin the previous immutable tag (e.g. `v1.0.0`) documented in [TAG_POLICY.md](../releases/TAG_POLICY.md).