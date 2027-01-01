/**
 * @param {object} opts
 * @param {object} opts.result - engine result
 * @param {object} opts.meta
 * @param {boolean} [opts.detailed]
 */
export function buildExportJson({ result, meta, detailed = false }) {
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
    },
    verdict: {
      status: result.status,
      pr_tier: result.prTier,
      tier_rule: result.tierRule,
      scope: result.scope,
      expires_at: result.expires_at,
      divergent_paths: result.divergent,
      intent_block_count: result.intentBlockCount,
    },
    classification: result.fileTiers || [],
    errors: result.errors,
    warnings: result.warnings,
    notices: result.notices,
    assumptions: [
      'Built-in default tier policy only',
      'User-supplied paths; no GitHub file evidence',
      'Device clock used for expiry',
      'No justification_hash in preview exports',
    ],
  };
  if (detailed) {
    base.privacy_warning =
      'Detailed export may echo form inputs. Do not share if it contains identities or proprietary prose.';
    base.diagnostics = {
      epicon_id: result.epicon_id,
      ledger_id: result.ledger_id,
      pr_body_bytes: meta.prBodyBytes,
      path_count: meta.pathCount,
    };
  }
  return base;
}