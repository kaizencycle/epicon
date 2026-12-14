# Intent block reference

Intent publications use a Markdown fenced block tagged `intent` in the **pull request body** (EPICON-02).

## Required fields

| Field | Format |
|-------|--------|
| `epicon_id` | `EPICON_C-<cycle>_<SCOPE>_<slug>_v<N>` |
| `ledger_id` | Actor binding (GitHub handle or ledger id) |
| `scope` | `docs` · `ci` · `core` · `infra` · `sentinels` · `labs` · `specs` |
| `mode` | `normal` or `emergency` |
| `issued_at` / `expires_at` | ISO 8601; `expires_at` must be after `issued_at` |
| `justification` | `VALUES INVOKED`, `REASONING`, `ANCHORS` (≥2), `BOUNDARIES`, `COUNTERFACTUAL` |
| `counterfactuals` | Bulleted falsifiability conditions |

## Example

See [QUICK_START.md](./QUICK_START.md) and [writing-intents.md](../guides/writing-intents.md).

`justification_hash` in check output is SHA-256 of the intent block — a local witness, **not** a Civic Protocol Core seal.