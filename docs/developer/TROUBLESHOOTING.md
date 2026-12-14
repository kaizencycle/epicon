# Troubleshooting

## Check fails with `POLICY TRUST`

- Confirm `pull_request.base.sha` exists (use `pull_request` trigger, not `pull_request_target` without payload).
- Verify `GITHUB_TOKEN` can read repository contents at the base ref.
- Fix auth / rate limits against the Contents API; malformed policy JSON must be corrected on the base branch.

## `FILE EVIDENCE` / incomplete file list

- Retry the job (transient GitHub API errors).
- For very large PRs, confirm pagination completed (`changed_files` vs files retrieved).
- Do not merge until the check reports complete evidence.

## `PASS_WITH_BACKFILL`

- EP-1 paths only. Add a valid `intent` block before merge — the pass is marked, not silent.

## `I4 DIVERGENCE` warnings

- Changed paths fall outside the declared `scope` envelope. Widen scope via new intent publication or split the PR.

## Fork PRs show no file list

- Token permissions may block fork file listing; tier may default EP-3. See [INSTALLATION.md](./INSTALLATION.md).

## Workflow bypass

- Guard cannot stop merges if branch protection does not **require** this check. See [TRUST_BOUNDARY.md](../security/TRUST_BOUNDARY.md).