# EPICON Guard — Hugging Face Space preview

**Product:** EPICON Guard · Pull request intent preview  
**Tagline:** Check the reason, scope and expiry of a proposed change before review.

The Space is a **static, unsigned** browser preview. It reuses `packages/guard-core` enforcement semantics without Node-only digest hashing or GitHub evidence collection.

## Local development

```bash
npm install
npm run build:guard-space
python3 -m http.server 8080 --directory dist/guard-space
# open http://localhost:8080/
```

## Verification

```bash
npm run build:guard-space
npm run test:guard-space
npm run test:guard-space:parity
node scripts/check-guard-coverage.mjs   # existing Action engine gate
python3 -m pip install playwright
python3 -m playwright install chromium webkit
python3 checks/browser.py
npm run package:guard-space             # dist/EPICON-Guard-HF-<sha>.zip
```

Parity compares the Node Action validator with the browser preview entry on shared fixtures (`test/fixtures/guard-space-parity.json`, digest excluded). Policy ID: `epicon-guard-default-v0`.

## Deploy (authorized humans only)

1. Build and package at a tagged revision.
2. Upload **only** `dist/guard-space/` contents (README front matter + `index.html` at root).
3. Use a private staging Space when available; smoke-test iframe, downloads, four sample outcomes.
4. Do not commit zip artifacts unless release policy requires it.

## Known core follow-up

Structural validation does not prove ledger legitimacy. See [placeholder-ledger-receipt.md](./guard-core-followups/placeholder-ledger-receipt.md) and [guard-ledger-identity.md](./guard-ledger-identity.md) (who issues `ledger_id`, Mobius vs independent use).

## Limits

- Built-in default policy only (no `policy-ref` overrides).
- User-supplied paths; no token, no GitHub file pagination checks.
- Device clock drives expiry.
- No `justification_hash` in preview exports.
- **Anchor count ≠ independence:** the builder requires two non-empty anchors but does **not** verify they are distinct witnesses ([independent-anchor-evidence.md](./guard-core-followups/independent-anchor-evidence.md)).

## Rollback

Restore the last reviewed zip as a new Space commit and repeat browser smoke checks. For first release, restrict Space visibility until smoke passes.

## Feedback

Use the GitHub issue template **Guard Space feedback** with a minimal synthetic reproduction, expected vs actual verdict, and build revision from `build-info.json`.