# Known limitations

- **Not a merge gate alone** — requires GitHub rulesets / branch protection ([TRUST_BOUNDARY.md](../security/TRUST_BOUNDARY.md)).
- **PR body only** — intent is read from the pull request description, not commit messages.
- **I2 immutability** — post-publish intent mutation enforcement requires GitHub App / Checks workflows (roadmap), not the composite Action alone.
- **justification_hash** — content witness only; not CPC ledger attestation.
- **Fork PRs** — file and policy API access may be reduced; behavior is fail-safe toward EP-3 when evidence is missing.
- **No hosted Mobius service required** — standalone operation; no subscription bypass of integrity rules.