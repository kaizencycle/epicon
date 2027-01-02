import { sanitizeDiagnosticLines } from './export-sanitize.mjs';

/**
 * @param {object} opts
 * @param {object} opts.result - engine result
 * @param {object} opts.meta
 * @param {boolean} [opts.detailed]
 */
export function buildExportJson({ result, meta, detailed = false }) {
  const errors = sanitizeDiagnosticLines(result.errors, detailed);
  const warnings = sanitizeDiagnosticLines(result.warnings, detailed);
  const notices = sanitizeDiagnosticLines(result.notices, detailed);

  const base = {
    format: 'epicon-guard-preview-report',
    format_version: 1,
    generated_at: new Date(meta.generatedAt).toISOString(),
    preview: {
      unsigned: true,
      local_only: true,
      policy_id: meta.policyId,
      source_revision: meta.sourceRevision,
      device_clock_ms: meta.generatedAt,
      diagnostics_redacted: !detailed,
    },
    verdict: {
      status: result.status,
      pr_tier: result.prTier,
      tier_rule: result.tierRule,
      divergent_paths: result.divergent,
      intent_block_count: result.intentBlockCount,
    },
    classification: (result.fileTiers || []).map(({ path, tier, rule }) => ({ path, tier, rule })),
    errors,
    warnings,
    notices,
    assumptions: [
      'Built-in default tier policy only',
      'User-supplied paths; no GitHub file evidence',
      'Device clock used for expiry',
      'No justification_hash in preview exports',
      'Default export omits epicon_id, ledger_id, scope labels, PR prose, and uses structured diagnostic codes only',
    ],
  };
  if (detailed) {
    base.privacy_warning =
      'Detailed export may echo form inputs. Do not share if it contains identities or proprietary prose.';
    base.diagnostics = {
      epicon_id: result.epicon_id,
      ledger_id: result.ledger_id,
      scope: result.scope,
      expires_at: result.expires_at,
      pr_body_bytes: meta.prBodyBytes,
      path_count: meta.pathCount,
    };
    base.errors = result.errors;
    base.warnings = result.warnings;
    base.notices = result.notices;
  }
  return base;
}

/** @param {object} json @param {boolean} [detailed] */
export function assertDefaultExportPrivacy(json, detailed = false) {
  const blob = JSON.stringify(json);
  const forbiddenInDefault = ['ledger_id', 'epicon_id', 'pr_body'];
  if (!detailed) {
    for (const key of forbiddenInDefault) {
      if (blob.includes(`"${key}"`)) {
        throw new Error(`default export must not contain ${key}`);
      }
    }
    if (json.verdict && 'scope' in json.verdict) {
      throw new Error('default export must not contain verdict.scope');
    }
    if (json.verdict && 'expires_at' in json.verdict) {
      throw new Error('default export must not contain verdict.expires_at');
    }
    if (!json.preview?.diagnostics_redacted) {
      throw new Error('default export must flag diagnostics_redacted');
    }
  }
}

/**
 * @param {object} json
 * @param {string[]} forbiddenSubstrings
 */
export function assertExportExcludes(json, forbiddenSubstrings) {
  const blob = JSON.stringify(json);
  for (const s of forbiddenSubstrings) {
    if (blob.includes(s)) {
      throw new Error(`export must not contain "${s}"`);
    }
  }
}