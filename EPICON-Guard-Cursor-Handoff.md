# EPICON Guard for Hugging Face Spaces

Canonical handoff for Cursor / Cloud Agent implementation. **Operational source:** this file plus `docs/guard-space.md` and `apps/guard-space/` in the repository.

Repository: `kaizencycle/epicon` · Branch: `feat/hf-guard-preview`

See the user-provided 1 January 2027 handoff for full product, acceptance, and release-runbook requirements. Implementation artifacts:

| Deliverable | Location |
|-------------|----------|
| UI + Space card | `apps/guard-space/` |
| Shared engine | `packages/guard-core/src/` (`browser.mjs` preview entry) |
| Build | `scripts/build-guard-space.mjs` → `dist/guard-space/` |
| Parity | `checks/parity.mjs` + `test/fixtures/guard-space-parity.json` |
| Browser smoke | `checks/browser.py` |
| Release zip | `npm run package:guard-space` → `dist/EPICON-Guard-HF-<sha>.zip` |

**Do not publish** the Space or merge without separate authorization.