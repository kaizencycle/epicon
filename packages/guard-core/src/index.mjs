/**
 * Shared EPICON Guard validation engine (Node — GitHub Action + tests).
 */

import { sha256HexUtf8 } from './digest.mjs';

export {
  EPICON_ID_REGEX,
  MEC_CONSTITUTIONAL_REGEX,
  SCOPE_ENVELOPES,
  VALID_MODES,
  VALID_SCOPES,
  extractIntentBlocks,
  parseIntent,
} from './intent.mjs';

export {
  I2_VIOLATION_MESSAGE,
  compareIntentMutation,
  epiconVersion,
  formatCheckState,
  hashFromPrBody,
  justificationHash,
  parseCheckState,
} from './immutability.mjs';

export { DEFAULT_POLICY } from './default-policy.mjs';

export {
  hashPolicyObject,
  loadTierPolicy,
  parsePolicyJson,
  resolvePolicyRef,
  validatePolicyStructure,
} from './policy.mjs';

export {
  finalizeEvidence,
  listPullRequestChangedPaths,
  listPullRequestChangedPathsBounded,
  pathsFromFileBatch,
} from './pr-files.mjs';

export { escapeWorkflowMessage, workflowAnnotation } from './workflow-log.mjs';

export { globMatch, classifyFile, inEnvelope } from './classify.mjs';
export { resolveEnforcementStatus, shouldFailCheck } from './enforcement.mjs';
export { validatePullRequest as validatePullRequestCore } from './validate-pull-request.mjs';

import { validatePullRequest as validatePullRequestCore } from './validate-pull-request.mjs';

export function validatePullRequest(opts) {
  return validatePullRequestCore({
    ...opts,
    intentDigest: (raw) => sha256HexUtf8(raw),
  });
}

export function formatSummary(result) {
  const icon = { PASS: '✅', PASS_WITH_BACKFILL: '🟡', QUARANTINE: '🟠', FAIL_CLOSED: '⛔' }[result.status];
  const hash = result.justification_hash;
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
    `| **justification_hash** | \`${hash ? hash.slice(0, 16) + '…' : '—'}\` |`,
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