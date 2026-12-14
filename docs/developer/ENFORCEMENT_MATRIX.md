# Enforcement matrix

Statuses are computed from **intent validation errors**, **infrastructure errors** (policy / file evidence), and **policy-classified tier** (highest path across changed files).

| Tier | No intent / invalid intent | Valid intent |
|------|----------------------------|--------------|
| **EP-1** | `PASS_WITH_BACKFILL` | `PASS` |
| **EP-2** | `QUARANTINE` | `PASS` |
| **EP-3** | `FAIL_CLOSED` | `PASS` |

**Infrastructure errors** (`POLICY TRUST`, `FILE EVIDENCE`) always yield **`FAIL_CLOSED`**.

| `mode` | Failed check (`QUARANTINE` / `FAIL_CLOSED`) |
|--------|-----------------------------------------------|
| `enforce` | Job exits **1** |
| `warn` | Job exits **0** (advisory) |

**Unclassifiable files** (no token): tier defaults **EP-3** (Rule 5.2). Valid intent can still `PASS`; missing intent → `FAIL_CLOSED`.

**I4 scope divergence** emits **warnings** only; it does not change status by itself.

Canon: [EPICON Tiering Spec](https://github.com/kaizencycle/Mobius-Substrate/blob/main/docs/specs/EPICON_TIERING_SPEC_v0.1.md).