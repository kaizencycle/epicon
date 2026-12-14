# Policy configuration

Tier policy is JSON at `.github/epicon-policy.json` (override path via `policy-path` input).

## Schema

- `policy_id` (string, recommended)
- `EP-1`, `EP-2`, `EP-3`: arrays of glob patterns (`**`, `*`)

Classification order: **EP-3 → EP-2 → EP-1** (first match wins). Unmatched paths → **EP-3** (Rule 5.2).

PR tier = **max** tier across changed paths (and rename previous paths).

## Trusted loading

Default `policy-ref: base` loads policy from the **pull request base commit**, not the PR branch checkout.

## Templates

- [policy/epicon-policy.example.json](../../policy/epicon-policy.example.json)
- Federation example: [Mobius-Substrate `.github/epicon-policy.json`](https://github.com/kaizencycle/Mobius-Substrate/blob/main/.github/epicon-policy.json)

Outputs: `policy_id`, `policy_source`, `policy_ref`, `policy_hash` on each run.