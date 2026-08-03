# C-393 tooling verification

Outputs from items 17–18 of the ATLAS C-393 handoff. Confirmed with real commands on `main` at `0118f84`, not inferred from filenames.

## Item 17 — turbo test scope vs root `test/`

**Question:** Does `npm test` (turbo) already run `test/classify.test.mjs` and `test/policy-ref.test.mjs`, making the CI re-invocation duplicate?

**Command:**

```bash
npx turbo test --dry-run
```

**Result:** Turbo only schedules workspace package tests:

| Package | Test command |
|---------|----------------|
| `@epicon-guard/github-app` | `node test/webhook.test.mjs` |
| `@epicon-guard/guard-app` | `node --test test/*.test.mjs` |
| `@epicon-guard/guard-core` | `node --test test/*.test.mjs` |

Root `test/classify.test.mjs` and `test/policy-ref.test.mjs` are **not** in any workspace `package.json` and are **not** in turbo's task graph.

**Conclusion:** The CI step that runs those two files after `npm test` is **not duplicate** — it is required. Keep both.

---

## Item 18 — guard-core test coverage

**Command:**

```bash
cd packages/guard-core && node --test --experimental-test-coverage test/*.test.mjs
```

**Result (2026-08-03):**

| File | Line % | Branch % | Funcs % | Uncovered |
|------|--------|----------|---------|-----------|
| `src/immutability.mjs` | 77.03 | 77.78 | 66.67 | 55–63, 67–74 |
| `src/index.mjs` | 30.56 | 83.33 | 28.57 | 83–94, 97–105, 121–307, 310–333, 336–337 |
| `src/intent.mjs` | 37.97 | 100.00 | 50.00 | 31–79 |
| **all files** | **47.55** | **86.84** | **68.00** | |

`envelope.test.mjs` exercises scope-envelope logic from `index.mjs` (not a separate source file). `immutability.test.mjs` covers `immutability.mjs`. **`intent.mjs` and most of `index.mjs` lack dedicated tests** — filename mismatch was misleading; coverage report is the ground truth.

**Conclusion:** Not a non-issue — real gaps exist. Follow-up: add intent parsing and Action entrypoint tests (out of C-393 EP-1 scope; needs its own intent if touching validation behavior).
