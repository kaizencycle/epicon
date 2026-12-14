# Changelog

All notable changes to **EPICON Guard** (GitHub Action + `packages/guard-core`) are documented here.

Format follows [Keep a Changelog](https://keepachangelog.com/). Versioning follows [TAG_POLICY.md](docs/releases/TAG_POLICY.md).

## [Unreleased]

### Added

- Trusted policy loading with provenance outputs (`policy_source`, `policy_ref`, `policy_hash`, `policy_id`).
- Complete PR file pagination and rename path classification.
- `SECURITY.md`, developer doc set under `docs/developer/`, trust boundary doc.
- Guard-core coverage gate in CI (`scripts/check-guard-coverage.mjs`).

### Fixed

- Policy trust and file evidence errors now produce non-passing enforcement statuses.
- Missing `pull_request.base.sha` no longer falls back to workspace policy silently.

## [v1.1.0] — 2026-07-15

- `policy-ref: base` loads tier policy from PR base SHA via GitHub Contents API.

## [v1.0.0] — 2026-07-15

- First public Guard Action with shared `guard-core` validator.