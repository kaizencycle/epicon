# EPICON Guard — Market Readiness Baseline

**Audit date:** 2026-12-13  
**Repository:** [kaizencycle/epicon](https://github.com/kaizencycle/epicon)  
**Handoff:** Commercial Productization / Public Developer Beta (proposed **v1.2.0**)  
**Auditor:** Cursor Cloud Agent (Phase 0 — verified baseline)  
**Custodian:** Michael Judan / Kaizen  

---

## 1. Executive summary

EPICON Guard is a **working, open-source GitHub Action** with a shared validation engine (`packages/guard-core/`), self-enforcement on `pull_request`, documented releases through **v1.0.0**, and a live GitHub Pages site at **https://epicon.mobius-substrate.com**. The product thesis (“commits = WHAT, EPICON = WHY”) is reflected in shipped code and docs.

**Market readiness is not complete.** Independent inspection confirms **P0 security gaps** called out in the handoff (policy retrieval weakness, incomplete changed-file enumeration, thin adversarial test coverage, no documented trust boundary for org admins). Release engineering, developer docs, public demo repo, Marketplace listing, and commercial validation artifacts are largely **not started**.

**Recommendation:** Treat **v1.2.0** as a **security + testing + release-hardening** milestone—not a marketing launch—until Gates A and B have evidence. No GitHub release or Marketplace publication should proceed without **human authorization** recorded on the PR(s) that close P0 findings.

---

## 2. Verified repository state

| Item | Verified value |
|------|----------------|
| Default branch | `main` |
| Baseline commit (workspace + remote `main`) | `4d4ea0df8f709e3f82ee7cb07d3cb71bd6e1bf0a` |
| Latest commit message | Merge PR #29 — C-393 github-app vs guard-app decision record |
| Open pull requests | **0** |
| Open issues | **0** |
| Root `package.json` version | `0.9.0` (does not match release tags) |
| Shipped Action entrypoint | `action.yml` → `src/validate.mjs` |
| Validation engine | `packages/guard-core/src/{index,intent,immutability}.mjs` |
| Runtime npm dependencies (Action path) | **Zero** (composite Action + Node built-ins only) |

### 2.1 AGENTS.md accuracy

`AGENTS.md` states `packages/*` are README-only stubs. **That is outdated.** As of this baseline:

- **`packages/guard-core/`** — production validation engine (used by Action and `apps/guard-app`).
- **`packages/github-app/`** — zero-dep webhook transport (29/29 local webhook tests).
- **`apps/guard-app/`** — Probot-based I2 checks (not deployed; decision record OPEN).
- Stub README-only packages may still exist (`packages/api`, `cli`, etc.) but turbo runs real tests on the workspaces above.

---

## 3. Releases, tags, and consumer pin drift

| Tag / release | Points to (git) | Notes |
|---------------|-----------------|-------|
| `v1.0.0` (GitHub Release) | `1f9090df20d9d7c53bea713a5623ea678fa79226` | Documented immutable release; Release notes cite classify 11/11, policy-ref 9/9 |
| `v1.1` (GitHub Release **and** tag) | `8af925208733aaf9668aaedc15bf2a65aab47f21` | Release title says “v1.0.0” but tag is `v1.1` — naming inconsistency |
| `v1` (floating major) | `4b5849fdacc1ee98befca83f8eaad793d2d3b34e` | **Behind `main`** by multiple merges (through `4d4ea0d`) |
| Proposed handoff target | **v1.2.0** | **No tag, no release, no changelog entry** exists yet |

**Risk:** Consumers pinning `kaizencycle/epicon@v1` do not receive C-393 hygiene, CI fixes, or decision-record updates on `main`. **`main` is ahead of all published action pins** as of this audit.

**Policy file:** `.github/epicon-policy.json` is **not present** in `kaizencycle/epicon` (GitHub API 404 under `.github/`). Tier classification for this repo relies on **`DEFAULT_POLICY` built into guard-core** when remote/workspace policy is absent.

---

## 4. CI and workflow evidence

### 4.1 Latest CI on `main` @ `4d4ea0d`

- Workflow: [CI run #81](https://github.com/kaizencycle/epicon/actions/runs/30827358512) — **conclusion: success** (lint, type-check, test, build).

### 4.2 Workflows in repo

| Workflow | Purpose |
|----------|---------|
| `.github/workflows/ci.yml` | lint, type-check, turbo test + root `test/*.test.mjs`, build |
| `.github/workflows/epicon-guard.yml` | Self-enforcement on PRs (`uses: ./`, `policy-ref: base`) |
| `.github/workflows/deploy-pages.yml` | `website/` → GitHub Pages |

### 4.3 CI gaps vs handoff EP-G007

- No automated **branch coverage** gate (experimental coverage: guard-core **`index.mjs` ~31% lines**).
- No **license** or **Action packaging** validation jobs beyond implicit checkout.
- No **integration tests** against mocked GitHub API responses in CI (fixtures exist for events only).
- `npm test` (turbo) does **not** include root `test/classify.test.mjs` / `test/policy-ref.test.mjs` (CI runs them explicitly — see `docs/cycles/C-393/verification.md`).

---

## 5. Test execution (this audit)

Commands run from repo root on 2026-12-13 after `npm install`:

```text
node test/classify.test.mjs     → 11/11 pass
node test/policy-ref.test.mjs   → 9/9 pass
npm test (turbo)                → 3 tasks successful
  @epicon-guard/guard-core      → 8/8 node:test pass
  @epicon-guard/github-app      → 29/29 webhook checks pass
  @epicon-guard/guard-app       → (turbo test OK)
```

Guard-core coverage (`node --test --experimental-test-coverage`):

```text
index.mjs      line ~31%   branch ~83%
intent.mjs     line ~38%
immutability.mjs line ~77%
```

Local Action fixtures (no `GITHUB_TOKEN` — tier defaults EP-3):

```text
test/fixtures/event-nointent.json   → FAIL_CLOSED (tier EP-3, 1 error)
test/fixtures/event-valid.json      → FAIL_CLOSED (tier EP-3, 1 error)  # no token → unclassifiable
test/fixtures/event-violations.json → FAIL_CLOSED (tier EP-3, 10 errors)
```

**EP-G005 confirmed:** `test/classify.test.mjs` and `test/policy-ref.test.mjs` **duplicate** production logic instead of importing `packages/guard-core` / exporting helpers from `validate.mjs`.

**EP-G006 gap:** No automated matrix for EP-1/EP-2/EP-3 × intent × policy failure × warn mode × incomplete files.

---

## 6. Implementation architecture (guard-core + Action)

```mermaid
flowchart LR
  subgraph action [GitHub Action]
    A[action.yml] --> V[src/validate.mjs]
  end
  V --> G[packages/guard-core]
  V --> GH[GitHub REST API]
  GH -->|policy-ref base| P[Contents API policy JSON]
  GH -->|PR files| F[Changed files list]
  G --> R[validatePullRequest]
  R --> O[status tier outputs summary]
```

### 6.1 Canon references (authoritative specs — Mobius Substrate)

EPICON Guard **implements**; canon lives primarily in [Mobius-Substrate](https://github.com/kaizencycle/Mobius-Substrate):

- `docs/epicon/EPICON-02.md`, `EPICON-02-INVARIANTS.md`
- `docs/specs/EPICON_TIERING_SPEC_v0.1.md`

This repo’s validator cites EPICON-02 §§ and tiering Rule 5.1 / 5.2 in error strings and summaries.

### 6.2 Enforcement status matrix (as implemented)

| Status | When | `enforce` exit code |
|--------|------|---------------------|
| `PASS` | Valid intent, no blocking errors | 0 |
| `PASS_WITH_BACKFILL` | Intent errors but **EP-1** tier only | 0 |
| `QUARANTINE` | Intent errors + **EP-2** tier | 1 |
| `FAIL_CLOSED` | Intent errors + **EP-3** (or unclassifiable files) | 1 |
| `warn` mode | Same statuses | **Always 0** (advisory) |

**I4 scope divergence** is emitted as **warning only**; it does not flip status to QUARANTINE/FAIL_CLOSED by itself (aligned with “divergence is a state condition” messaging; confirm against tiering spec for market messaging).

**justification_hash** is SHA-256 of the intent block — **not** a Civic Protocol Core sealed attestation (handoff §2 constitutional boundary is respected in code comments/docs but should be explicit in security model doc).

---

## 7. P0 security findings (confirmed against `src/validate.mjs`)

### EP-G001 — Trusted policy retrieval — **OPEN (P0)**

| Handoff requirement | Current behavior | Risk |
|----------------------|------------------|------|
| Distinguish absent vs inaccessible policy | 404 → `null`; other errors → warn + `null`; parse error → `DEFAULT_POLICY` | Inaccessible/malformed **converges on built-in registry** |
| Invalid required policy → non-pass | Falls back to `DEFAULT_POLICY` (often **more lenient** than org policy) | **Silent weakening** |
| Missing `base.sha` → not untrusted workspace | `resolvePolicyRef` → **`workspace`** | Proposer-edited checkout policy |
| Record effective policy source/ref/hash | **Not recorded** in outputs or summary | No audit trail |

Relevant code path: `loadPolicy()` / `fetchPolicyFromGitHub()` / `loadPolicyFromWorkspace()` in `src/validate.mjs`.

**Partial mitigation already shipped:** `policy-ref: base` (default when input empty on PR) loads policy from **base SHA** via Contents API — closes **same-PR policy self-downgrade** when API succeeds.

### EP-G002 — Complete changed-file coverage — **OPEN (P0)**

| Issue | Evidence |
|-------|----------|
| Pagination ceiling | `while (page <= 10)` × `per_page=100` → **max 1000 files** |
| Truncation detection | **None** — if page 10 is full, loop ends without error |
| API failure (no token) | `changedFiles: null` → tier **EP-3**; missing intent → `FAIL_CLOSED`, valid intent → `PASS` (no `PASS_WITH_BACKFILL` from unclassifiable files alone) |
| Renames | Only `f.filename` collected — **`previous_filename` ignored** |
| PR metadata cross-check | **Not implemented** |

### EP-G003 — Intent validation security — **PARTIAL (P0)**

**Covered in guard-core today (non-exhaustive):** missing/malformed block, duplicate blocks (warn), epicon_id/ledger_id/scope, expiry, justification sections, counterfactuals, invalid mode (warn), MEC citation format.

**Gaps vs handoff audit list:**

| Topic | Status |
|-------|--------|
| Future-dated `issued_at` | **Not rejected** (only expiry and ordering checked) |
| Oversized PR description / intent | **No size cap** |
| Workflow command injection via annotations | Uses `console.log(\`::${level}::${msg}\`)` — **unescaped user-derived strings** could inject `::` sequences |
| Unsupported `INPUT_MODE` | Unknown modes fall through `shouldFailCheck` as non-enforce — **de facto warn** |
| Full schema validation vs `epicon-ej.schema.json` | **Not wired** |

Dedicated tests for adversarial intent are **sparse** (most logic untested per coverage).

### EP-G004 — Enforcement trust boundary — **DOCUMENTATION GAP (P0)**

The Action alone **cannot** prevent:

- PR authors changing workflow to `mode: warn` or removing the Guard step (without branch protection / rulesets).
- Replacing `uses: kaizencycle/epicon@…` with a fork or local path.
- Disabling required checks if not org-enforced.

**Required deliverable:** `docs/security/TRUST_BOUNDARY.md` (or equivalent) listing **GitHub org/repo admin controls** vs **Guard guarantees**. Not present in repo; `SECURITY.md` **missing**.

---

## 8. Constitutional alignment (handoff §2)

| Principle | Baseline assessment |
|-----------|---------------------|
| Guard validates, does not authorize merges | ✅ Check fails in `enforce` only; merge is GitHub’s |
| Proposer must not control evaluation policy | ⚠️ **Partial** — `policy-ref: base` helps; fallbacks weaken |
| Missing evidence ≠ verified evidence | ✅ Warnings when token/policy/files missing; EP-3 default when files null |
| Valid intent ≠ truthful content | ✅ Validator checks structure, not truth |
| No paid bypass of integrity | ✅ No payment path in Action |
| No auto merge/release without human | ✅ No automation merges; releases require human tags |
| justification_hash ≠ CPC seal | ⚠️ Documented in places; needs **Security model** doc for external developers |

---

## 9. Licensing and dependencies

| Artifact | License / deps |
|----------|----------------|
| Root / guard-core | **CC0-1.0** (`LICENSE`) |
| Action runtime | Node ≥20 (composite); **no npm runtime deps** on hot path |
| Dev tooling | turbo, prettier, typescript |
| guard-app | **probot** (+ transitive Octokit) — separate deployable, not Action |
| Lockfile | `package-lock.json` committed; CI uses `npm ci` |

---

## 10. Distribution and public surfaces

| Surface | Status | Evidence |
|---------|--------|----------|
| GitHub Pages landing | **Live HTTP 200** | `https://epicon.mobius-substrate.com`, CNAME in `website/CNAME` |
| GitHub Marketplace (`/marketplace/actions/epicon-guard`) | **404** — not published | HTTP check 2026-12-13 |
| Demo repo `kaizencyycle/epicon-guard-demo` | **Not found** | Not in workspace; creation requires human approval per handoff |
| `SECURITY.md` | **Missing** | Phase 5 requirement |
| Developer doc set (handoff Phase 4) | **Partial** | `README.md`, `README-ACTION.md`, `docs/guides/writing-intents.md`, `docs/getting-started/` — no troubleshooting, enforcement matrix, migration, FAQ bundle |

---

## 11. Existing work mapped to handoff phases

| Phase | Already satisfied (evidence) | Not satisfied |
|-------|------------------------------|---------------|
| **0 Baseline** | This document | — |
| **1 Security** | `policy-ref: base`, deny-by-default on null files | EP-G001–G004 in [PR #31](https://github.com/kaizencycle/epicon/pull/31) (open) |
| **2 Testing** | Classify + policy-ref smoke tests; guard-core unit tests | Import production in tests; matrix; API fixtures; e2e Action |
| **3 Demo** | Examples under `examples/` | No public demo repo with check-run links |
| **4 DX** | README quick start, writing-intents guide | Full doc + template pack; local linter |
| **5 Release** | TAG_POLICY, v1.0.0 notes | v1.2.0, CHANGELOG, SECURITY.md, pin `v1`/`v1.2` to hardened SHA |
| **6 Marketplace** | — | Listing, verified install evidence |
| **7 Landing** | Static site live | Interactive demo, early-access flow per handoff |
| **8–9 Commercial** | PRODUCT_SPEC truth-only scope | No pilot customers, pricing ops, or architecture proposal doc |

---

## 12. Launch gates (evidence-only)

### Gate A — Technical readiness

| Criterion | Status |
|-----------|--------|
| P0 security findings resolved | ❌ |
| Production tests pass | ✅ on `main` CI |
| Trusted policy resolution verified | ⚠️ partial |
| Complete changed-file handling | ❌ |
| Canonical alignment reviewed | ⚠️ informal only |
| Known limitations documented | ❌ |

### Gate B — Developer readiness

| Criterion | Status |
|-----------|--------|
| Stable release prepared | ❌ (v1.2.0 not cut) |
| Public demo verified | ❌ |
| Installation guide complete | ⚠️ partial |
| External install success | ❌ not recorded |
| Security reporting channel | ❌ |

### Gate C — Distribution

| Criterion | Status |
|-----------|--------|
| Marketplace | ❌ |
| Landing operational | ✅ |
| Public documentation | ⚠️ partial |
| Human release authorization | ❌ |

### Gate D — Commercial

| Criterion | Status |
|-----------|--------|
| Five independent teams | ❌ |
| Willingness to pay | ❌ |

---

## 13. Proposed P0 remediation plan (small, reviewable PRs)

**Ordering:** security and tests before release tags or Marketplace. Each PR should include an EPICON intent block (EP-3 for workflow/policy changes).

| PR | Scope | Handoff IDs | Acceptance sketch |
|----|--------|-------------|-------------------|
| **PR-1** | Policy loader refactor: states `absent` \| `loaded` \| `error`; schema validate policy JSON; **fail closed** when `policy-ref` expects remote policy but load fails; emit `policy_source`, `policy_ref`, `policy_hash` outputs; block missing `base.sha` with workspace fallback on PR events | EP-G001 | Tests: 401/403/429/500, malformed JSON, missing file vs invalid file |
| **PR-2** | PR files: paginate until empty; detect **truncation**; classify `previous_filename` + `filename`; optional compare `changed_files` count from PR payload; incomplete → treat as unclassifiable (no misleading PASS) | EP-G002 | Fixture with 101+ files; rename EP-3 evasion case |
| **PR-3** | Intent hardening: future `issued_at`, max body size, sanitize annotation payloads; reject unknown `mode` input; optional JSON schema hook | EP-G003 | Adversarial test file per bullet |
| **PR-4** | `docs/security/TRUST_BOUNDARY.md` + root `SECURITY.md` + link from README | EP-G004, Phase 5 partial | Explicit non-claims about merge prevention |
| **PR-5** | Replace mirrored root tests; add `validatePullRequest` matrix tests; mock `fetch` for Action integration tests; wire coverage threshold in CI for guard-core | EP-G005, EP-G006, EP-G007 | Matrix rows from handoff §5 |
| **PR-6** | Release engineering: CHANGELOG, v1.2.0 notes, retag `v1` / publish release **after** PR-1–5 merged — **human approval required** | Phase 5 | Immutable v1.2.0 + updated floating `v1` |

**Out of scope for P0 PRs (later phases):** demo repo creation, Marketplace submission, landing redesign, commercial pilots — each needs separate human approval per handoff.

---

## 14. Version recommendation

- **Do not** publish **v1.2.0** until PR-1–5 merge and CI is green on the release SHA.
- Reconcile naming: GitHub has both **`v1.1` release** and **v1.0.0 naming** in titles — v1.2.0 release notes should explicitly document consumer migration from `@v1`, `@v1.1`, and commit pins.
- Align `package.json` version field with release policy or document that only **git tags** are consumer-facing versions.

---

## 15. Human authorization requests

The following require explicit maintainer approval before execution:

1. **Merge** of P0 remediation PR(s).
2. **Git tag / GitHub Release** `v1.2.0` and movement of floating `v1`.
3. **Creation** of `kaizencycle/epicon-guard-demo` repository.
4. **GitHub Marketplace** listing submission.
5. **Commercial** design-partner outreach (Phase 8).

---

## 16. Audit metadata

| Field | Value |
|-------|--------|
| Workspace path | `/agent/repos/epicon` |
| Branch at audit start | `main` @ `4d4ea0df8f709e3f82ee7cb07d3cb71bd6e1bf0a` |
| Baseline doc branch | `cursor/market-readiness-baseline-c06f` |
| CI reference | https://github.com/kaizencycle/epicon/actions/runs/30827358512 |
| Landing | https://epicon.mobius-substrate.com (HTTP 200) |

*Integrity before scale. Evidence before claims. Intent before authority.*