/**
 * Browser / Hugging Face Space entry — same enforcement semantics, no Node digest.
 */
export {
  EPICON_ID_REGEX,
  MEC_CONSTITUTIONAL_REGEX,
  SCOPE_ENVELOPES,
  VALID_MODES,
  VALID_SCOPES,
  extractIntentBlocks,
  parseIntent,
} from './intent.mjs';

export { DEFAULT_POLICY } from './default-policy.mjs';
export { globMatch, classifyFile, inEnvelope } from './classify.mjs';
export { resolveEnforcementStatus, shouldFailCheck } from './enforcement.mjs';
export { validatePullRequest } from './validate-pull-request.mjs';

import { validatePullRequest as validateCore } from './validate-pull-request.mjs';

/** Preview validation — never emits a justification_hash (unsigned local witness). */
export function validatePreviewRequest(opts) {
  return validateCore({ ...opts, intentDigest: null });
}

export function formatSummary(result) {
  const icon = { PASS: '✅', PASS_WITH_BACKFILL: '🟡', QUARANTINE: '🟠', FAIL_CLOSED: '⛔' }[result.status];
  return [
    `## ${icon} EPICON Guard — ${result.status}`,
    '',
    '| Field | Value |',
    '|---|---|',
    `| **EPICON tier** | ${result.prTier} (policy-classified — Rule 5.1; rule: \`${result.tierRule}\`) |`,
    `| **Intent** | ${result.epicon_id ? `\`${result.epicon_id}\`` : '— none published —'} |`,
    `| **Actor** | ${result.ledger_id || '—'} |`,
    `| **Scope envelope** | ${result.scope || '—'} |`,
    `| **Authority window** | ${result.issued_at || '—'} → ${result.expires_at || '—'} |`,
    `| **justification_hash** | — (preview; unsigned) |`,
    `| **Divergent paths (I4)** | ${result.divergent.length} |`,
    `| **Errors / warnings** | ${result.errors.length} / ${result.warnings.length} |`,
    '',
    result.errors.length ? '### Violations\n' + result.errors.map((e) => `- ⛔ ${e}`).join('\n') : '',
    result.warnings.length ? '### Flags (non-blocking)\n' + result.warnings.map((w) => `- ⚠️ ${w}`).join('\n') : '',
    '',
    '> *No consequential action without recorded intent. Mobius is the witness, not the actor.*',
  ]
    .filter(Boolean)
    .join('\n');
}